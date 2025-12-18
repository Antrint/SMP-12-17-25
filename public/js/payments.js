// Logic for the Payments Schedule Tab

/**
 * Updates the content of the "Payments Schedule" tab based on the current loan's
 * calculation results and state.
 * Relies on global `calculationResults` and `currentLoadedLoanForCalc` (from app.js or main calculator scope).
 * Also uses `ALL_STATES` (from auth.js or a constants file).
 */
function updatePaymentsSchedule() {
    const loanState = document.getElementById('loanState')?.value;
    const paymentsTabMessage = document.getElementById('paymentsTabMessage');
    const periodSummaryEl = document.getElementById('periodSummary');
    const paymentsTableBodyCO = document.getElementById('paymentsTableBody'); // Original table for CO amortization
    const paymentsTableBodyTN = document.getElementById('tnPaymentsTableBody'); // Table for TN-style schedule
    const paymentsTotalsEl = document.getElementById('paymentsTotals');
    const paymentsScheduleHeading = document.getElementById('paymentsScheduleHeading');
    const coPaymentsTableEl = document.getElementById('coPaymentsTable');
    const tnPaymentsTableEl = document.getElementById('tnPaymentsTable');

    if (!paymentsScheduleHeading || !paymentsTabMessage || !periodSummaryEl || !paymentsTableBodyCO || !paymentsTableBodyTN || !paymentsTotalsEl || !coPaymentsTableEl || !tnPaymentsTableEl) {
        console.error("One or more payment schedule elements are missing from the DOM.");
        return;
    }

    // Default visibility
    paymentsTabMessage.classList.add('hidden');
    periodSummaryEl.classList.add('hidden');
    paymentsTotalsEl.classList.add('hidden');
    coPaymentsTableEl.style.display = 'none';
    tnPaymentsTableEl.style.display = 'none';


    const firstName = document.getElementById('firstName')?.value || '';
    const lastName = document.getElementById('lastName')?.value || '';
    const loanNumber = document.getElementById('loanNumber')?.value || '';
    const borrowerInfo = (firstName || lastName) && loanNumber ?
        ` - <span class="dark:text-slate-300 text-gray-700">${firstName} ${lastName} - Loan #${loanNumber}</span>` : '';

    if (!calculationResults || calculationResults.principal <= 0 || !calculationResults.periods || calculationResults.periods.length === 0) {
        paymentsScheduleHeading.innerHTML = `Schedule Details ${borrowerInfo}`;
        paymentsTabMessage.textContent = 'Enter valid loan details in the Calculator tab to see the payment schedule.';
        paymentsTabMessage.classList.remove('hidden');
        paymentsTableBodyCO.innerHTML = '<tr><td colspan="9" class="text-center p-4 dark:text-slate-300">No schedule to display.</td></tr>';
        paymentsTableBodyTN.innerHTML = '<tr><td colspan="6" class="text-center p-4 dark:text-slate-300">No schedule to display.</td></tr>';
        return;
    }

    const { loanAmount } = currentLoadedLoanForCalc || { loanAmount: calculationResults.principal };


    if (loanState === 'CO') {
        paymentsScheduleHeading.innerHTML = `Interest/Deferral/Payments Per Month (CO Loans)${borrowerInfo}`;
        periodSummaryEl.classList.remove('hidden');
        paymentsTotalsEl.classList.remove('hidden');
        coPaymentsTableEl.style.display = 'table'; // Show CO table

        document.getElementById('annualPercent').textContent = formatPercent(calculationResults.apr);
        document.getElementById('monthlyPercent').textContent = formatPercent(calculationResults.monthlyRate);
        document.getElementById('periodPrincipal').textContent = formatCurrency(loanAmount); // Original loan amount
        document.getElementById('tilaRateDisplay').textContent = formatPercent(calculationResults.tilaRate || 0);

        paymentsTableBodyCO.innerHTML = ''; // Clear existing CO rows
        // CO uses a detailed monthly amortization schedule if available from fullPeriodClient (not directly in calculationResults.periods)
        // For now, we'll display the 6-month period summary from calculationResults.periods as the "Renewal Schedule"
        // This part needs alignment if a true monthly amortization is needed vs. period summary.
        // The current `calculationResults.periods` is for the 6-month renewal blocks.
        // If `calculateFullPeriodClient`'s detailed monthly schedule is desired here, it needs to be generated and passed.
        // For simplicity, let's assume `calculationResults.periods` is what we show here for CO too.
        if (calculationResults.periods.length > 0) {
            calculationResults.periods.forEach((period) => {
                const row = paymentsTableBodyCO.insertRow();
                // This matches the Renewal Schedule headers on Calculator Tab for CO
                row.innerHTML = `
                    <td class="border dark:border-slate-600 p-2">${period.period}</td>
                    <td class="border dark:border-slate-600 p-2">${period.startDate} - ${period.endDate}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(period.startingBalance)}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(period.interest)}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(period.dc)}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(period.endingBalance)}</td>
                `;
            });
        } else {
             paymentsTableBodyCO.innerHTML = '<tr><td colspan="6" class="text-center p-4 dark:text-slate-300">No CO schedule details available.</td></tr>';
        }


        const totalInterest = calculationResults.periods.reduce((sum, p) => sum + p.interest, 0);
        const totalDC = calculationResults.periods.reduce((sum, p) => sum + p.dc, 0);
        document.getElementById('totalInterestSum').textContent = formatCurrency(totalInterest);
        document.getElementById('totalPrincipalPaymentsSum').textContent = formatCurrency(loanAmount); // Original Principal
        document.getElementById('totalPaymentsSum').textContent = formatCurrency(loanAmount + totalInterest + totalDC);
        document.getElementById('totalDCSum').textContent = formatCurrency(totalDC);
        document.getElementById('monthlyPayment').textContent = 'N/A (Renewal Schedule)';


    } else if (loanState === 'IL' || (!['CO', 'TN', 'OH', 'KY'].includes(loanState) && !calculationResults.use_oh_style_calc)) {
        paymentsScheduleHeading.innerHTML = `Schedule Payment Details (${ALL_STATES[loanState] || loanState} Loans)${borrowerInfo}`;
        tnPaymentsTableEl.style.display = 'table'; // Use the TN-style table for IL and "Other"
        paymentsTabMessage.textContent = `${ALL_STATES[loanState] || loanState} loans typically have interest assessed in blocks. This table shows the total owed at the end of each period.`;
        paymentsTabMessage.classList.remove('hidden');

        paymentsTableBodyTN.innerHTML = ''; // Clear existing TN/Other rows
        if (calculationResults.periods.length > 0) {
            calculationResults.periods.forEach((period) => {
                const row = paymentsTableBodyTN.insertRow();
                row.innerHTML = `
                    <td class="border dark:border-slate-600 p-2">${period.period}</td>
                    <td class="border dark:border-slate-600 p-2">${period.startDate} - ${period.endDate}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(period.startingBalance)}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(period.interest)}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(period.adminFee || calculationResults.ilAdminFeeCharged || 0)}</td> {/* Show Admin Fee */}
                    <td class="border dark:border-slate-600 p-2 text-right font-semibold">${formatCurrency(period.endingBalance)}</td>
                `;
            });
        } else {
            paymentsTableBodyTN.innerHTML = '<tr><td colspan="6" class="text-center p-4 dark:text-slate-300">No schedule details available.</td></tr>';
        }

    } else if (loanState === 'TN') {
        paymentsScheduleHeading.innerHTML = `Schedule Details (TN Loans)${borrowerInfo}`;
        tnPaymentsTableEl.style.display = 'table';
        paymentsTabMessage.textContent = `TN loans have interest assessed in 6-month blocks and may include annual fees.`;
        paymentsTabMessage.classList.remove('hidden');

        paymentsTableBodyTN.innerHTML = '';
        if (calculationResults.periods.length > 0) {
            calculationResults.periods.forEach(detail => {
                const row = paymentsTableBodyTN.insertRow();
                row.innerHTML = `
                    <td class="border dark:border-slate-600 p-2">${detail.period}</td>
                    <td class="border dark:border-slate-600 p-2">${detail.startDate} - ${detail.endDate}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(detail.startingBalance)}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(detail.interest)}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(detail.annualFees || 0)}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(detail.endingBalance)}</td>`;
            });
        } else {
            paymentsTableBodyTN.innerHTML = '<tr><td colspan="6" class="text-center p-4 dark:text-slate-300">No TN schedule details available.</td></tr>';
        }
    } else if (loanState === 'OH' || loanState === 'KY' || (!['CO','IL','TN'].includes(loanState) && calculationResults.use_oh_style_calc)) {
        paymentsScheduleHeading.innerHTML = `Total Amount to be Repaid (${ALL_STATES[loanState] || loanState} Loans - Example Intervals)${borrowerInfo}`;
        tnPaymentsTableEl.style.display = 'table'; // Use the same table structure
        paymentsTabMessage.textContent = `${ALL_STATES[loanState] || loanState} loans use compound interest. This table shows example payoff amounts at different intervals.`;
        paymentsTabMessage.classList.remove('hidden');

        paymentsTableBodyTN.innerHTML = '';
        if (calculationResults.periods.length > 0) {
            calculationResults.periods.forEach((period) => {
                const row = paymentsTableBodyTN.insertRow();
                row.innerHTML = `
                    <td class="border dark:border-slate-600 p-2">${period.period}</td> {/* e.g. "6 mo" */}
                    <td class="border dark:border-slate-600 p-2">${period.endDate}</td> {/* Date at end of interval */}
                    <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(period.startingBalance)}</td> {/* Combined Principal */}
                    <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(period.interest)}</td> {/* Funding Charge */}
                    <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(period.additionalCharges || 0)}</td> {/* Other User Charges */}
                    <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(period.endingBalance)}</td> {/* Total Owed */}
                `;
            });
        } else {
            paymentsTableBodyTN.innerHTML = '<tr><td colspan="6" class="text-center p-4 dark:text-slate-300">No OH/KY schedule details available.</td></tr>';
        }
    }
}
