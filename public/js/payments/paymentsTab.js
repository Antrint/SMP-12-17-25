// public/js/payments/paymentsTab.js
// Handles logic for the Payments Schedule tab.

(function(App, AppUtils, CalculatorLogic) {
    'use strict';

    window.PaymentsTab = {
        dom: {},

        initialize: function() {
            this.cacheDOMElements();
            // Event listeners for this tab, if any, would be set up here or in app.js
        },

        cacheDOMElements: function() {
            const ids = [
                'paymentsScheduleHeading', 'paymentsTabMessage', 'periodSummary',
                'annualPercent', 'monthlyPercent', 'periodPrincipal', 'monthlyPayment', 'tilaRatePaymentSchedule',
                'coPaymentsTable', 'tnPaymentsTable', // The two different table structures
                'paymentsTableHeader', // The header for CO style table
                'paymentsTableBody',   // Body for CO style table
                'tnPaymentsTableBody', // Body for TN style table (might reuse renewal schedule structure)
                'paymentsTotals', 'totalInterestSum', 'totalPrincipalPaymentsSum',
                'totalPaymentsSum', 'totalDCSum'
            ];
            ids.forEach(id => {
                const el = document.getElementById(id);
                if (el) this.dom[id] = el;
            });
        },

        updatePaymentsSchedule: function(calculationResults, currentLoadedLoan) {
            if (!this.dom.paymentsScheduleHeading) this.initialize(); // Ensure DOM is cached

            const loanState = currentLoadedLoan ? currentLoadedLoan.state : (CalculatorState ? CalculatorState.formData.loanState : 'CO');

            // Default to CO-style display
            if(this.dom.coPaymentsTable) this.dom.coPaymentsTable.style.display = 'block';
            if(this.dom.tnPaymentsTable) this.dom.tnPaymentsTable.style.display = 'none';
            if(this.dom.paymentsTabMessage) this.dom.paymentsTabMessage.classList.add('hidden');
            if(this.dom.periodSummary) this.dom.periodSummary.classList.remove('hidden');
            if(this.dom.paymentsTotals) this.dom.paymentsTotals.classList.remove('hidden');

            let headingText = `Interest/Deferral/Payments Per Month (CO Loans)`;
            const borrowerName = CalculatorState.formData.firstName || (currentLoadedLoan ? currentLoadedLoan.firstName : '');
            const borrowerLastName = CalculatorState.formData.lastName || (currentLoadedLoan ? currentLoadedLoan.lastName : '');
            const loanNumber = CalculatorState.formData.loanNumber || (currentLoadedLoan ? currentLoadedLoan.loanNumber : '');
            const borrowerInfo = (borrowerName || borrowerLastName) && loanNumber ? ` - <span class="text-gray-300 dark:text-gray-400">${borrowerName} ${borrowerLastName} - Loan #${loanNumber}</span>` : '';


            if (!calculationResults || calculationResults.principal <= 0 || calculationResults.periods.length === 0) {
                if (this.dom.paymentsTableBody) this.dom.paymentsTableBody.innerHTML = '<tr><td colspan="9" class="text-center p-4 dark:text-slate-300">Enter loan details in Calculator tab to see payment schedule.</td></tr>';
                if (this.dom.tnPaymentsTableBody) this.dom.tnPaymentsTableBody.innerHTML = '<tr><td colspan="6" class="text-center p-4 dark:text-slate-300">Enter loan details in Calculator tab to see payment schedule.</td></tr>';
                if (this.dom.paymentsScheduleHeading) this.dom.paymentsScheduleHeading.innerHTML = `Schedule Details ${borrowerInfo}`;
                if (this.dom.periodSummary) this.dom.periodSummary.classList.add('hidden');
                if (this.dom.paymentsTotals) this.dom.paymentsTotals.classList.add('hidden');
                if (this.dom.paymentsTabMessage && (loanState === 'IL' || loanState === 'TN' || (!['CO', 'OH', 'KY'].includes(loanState)))) {
                    this.dom.paymentsTabMessage.textContent = `For ${loanState} loans, interest is assessed in 6-month blocks. This detailed monthly schedule is primarily for CO loans. Refer to Renewal Schedule in Calculator tab for ${loanState} specifics.`;
                    this.dom.paymentsTabMessage.classList.remove('hidden');
                }
                return;
            }

            if (loanState === 'OH' || loanState === 'KY' || (!['CO', 'IL', 'TN'].includes(loanState) && CalculatorState.formData.useOHStyleCalcForOther)) {
                headingText = `Total Amount to be Repaid (Example for ${loanState} Loans)`;
                 if (this.dom.paymentsScheduleHeading) this.dom.paymentsScheduleHeading.innerHTML = `${headingText} ${borrowerInfo}`;
                if (this.dom.paymentsTabMessage) this.dom.paymentsTabMessage.classList.add('hidden');
                if (this.dom.periodSummary) this.dom.periodSummary.classList.add('hidden');
                if (this.dom.paymentsTotals) this.dom.paymentsTotals.classList.add('hidden');

                if(this.dom.paymentsTableHeader) {
                    this.dom.paymentsTableHeader.innerHTML = `
                        <tr class="bg-gray-100 dark:bg-slate-700">
                            <th class="border dark:border-slate-600 p-2 text-left dark:text-slate-300">Period</th>
                            <th class="border dark:border-slate-600 p-2 text-left dark:text-slate-300">Date</th>
                            <th class="border dark:border-slate-600 p-2 text-right dark:text-slate-300">Principal</th>
                            <th class="border dark:border-slate-600 p-2 text-right dark:text-slate-300">Interest</th>
                            <th class="border dark:border-slate-600 p-2 text-right dark:text-slate-300">Other Charges</th>
                            <th class="border dark:border-slate-600 p-2 text-right dark:text-slate-300">Total Payments</th>
                        </tr>`;
                }
                if(this.dom.paymentsTableBody) {
                    this.dom.paymentsTableBody.innerHTML = '';
                    calculationResults.periods.forEach((period) => {
                        const row = this.dom.paymentsTableBody.insertRow();
                        row.innerHTML = `
                            <td class="border dark:border-slate-600 p-2">${period.period}</td>
                            <td class="border dark:border-slate-600 p-2">${period.endDate}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(period.startingBalance)}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(period.interest)}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(period.additionalCharges || 0)}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(period.endingBalance)}</td>`;
                    });
                }
                return;
            } else if (loanState === 'IL' || (!['CO', 'TN', 'OH', 'KY'].includes(loanState) && !CalculatorState.formData.useOHStyleCalcForOther)) {
                headingText = `Schedule Payment Details (${App.ALL_STATES ? (App.ALL_STATES[loanState] || loanState) : loanState} Loans)`;
                if (this.dom.paymentsScheduleHeading) this.dom.paymentsScheduleHeading.innerHTML = `${headingText} ${borrowerInfo}`;
                if (this.dom.paymentsTabMessage) {
                    this.dom.paymentsTabMessage.textContent = `For ${loanState} loans, interest is assessed in 6-month blocks. This table shows the breakdown per period. Per diem does not apply.`;
                    this.dom.paymentsTabMessage.classList.remove('hidden');
                }
                if (this.dom.periodSummary) this.dom.periodSummary.classList.add('hidden');
                if (this.dom.paymentsTotals) this.dom.paymentsTotals.classList.add('hidden');
                if(this.dom.paymentsTableHeader) {
                     this.dom.paymentsTableHeader.innerHTML = `
                        <tr class="bg-gray-100 dark:bg-slate-700">
                            <th class="border dark:border-slate-600 p-2 dark:text-slate-300">Period</th>
                            <th class="border dark:border-slate-600 p-2 dark:text-slate-300">Date Range</th>
                            <th class="border dark:border-slate-600 p-2 dark:text-slate-300 text-right">Starting Balance</th>
                            <th class="border dark:border-slate-600 p-2 dark:text-slate-300 text-right">Interest Per Period</th>
                            <th class="border dark:border-slate-600 p-2 dark:text-slate-300 text-right">Total of Payments</th>
                        </tr>`;
                }
                 if(this.dom.paymentsTableBody) {
                    this.dom.paymentsTableBody.innerHTML = '';
                    calculationResults.periods.forEach((period) => {
                        const row = this.dom.paymentsTableBody.insertRow();
                        row.innerHTML = `
                            <td class="border dark:border-slate-600 p-2">${period.period}</td>
                            <td class="border dark:border-slate-600 p-2">${period.startDate} - ${period.endDate}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(period.startingBalance)}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(period.interest)}</td>
                            <td class="border dark:border-slate-600 p-2 text-right font-semibold">${AppUtils.formatCurrency(period.endingBalance)}</td>`;
                    });
                }
                return;
            } else if (loanState === 'TN') {
                headingText = `Schedule Details (TN Loans)`;
                 if (this.dom.paymentsScheduleHeading) this.dom.paymentsScheduleHeading.innerHTML = `${headingText} ${borrowerInfo}`;
                if (this.dom.paymentsTabMessage) {
                    this.dom.paymentsTabMessage.textContent = `For TN loans, interest and annual fees are assessed per period as shown.`;
                    this.dom.paymentsTabMessage.classList.remove('hidden');
                }
                if (this.dom.periodSummary) this.dom.periodSummary.classList.add('hidden');
                if (this.dom.paymentsTotals) this.dom.paymentsTotals.classList.add('hidden');

                if(this.dom.coPaymentsTable) this.dom.coPaymentsTable.style.display = 'none';
                if(this.dom.tnPaymentsTable) this.dom.tnPaymentsTable.style.display = 'block'; // Show TN specific table structure

                if(this.dom.tnPaymentsTableBody) {
                    this.dom.tnPaymentsTableBody.innerHTML = '';
                     calculationResults.periods.forEach(detail => {
                        const row = this.dom.tnPaymentsTableBody.insertRow();
                        row.innerHTML = `
                            <td class="border dark:border-slate-600 p-2">${detail.period}</td>
                            <td class="border dark:border-slate-600 p-2">${detail.startDate} - ${detail.endDate}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(detail.startingBalance)}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(detail.interest)}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(detail.annualFees || 0)}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(detail.endingBalance)}</td>`;
                    });
                }
                return;
            }

            // Default CO Style
             if (this.dom.paymentsScheduleHeading) this.dom.paymentsScheduleHeading.innerHTML = `${headingText} ${borrowerInfo}`;
             if(this.dom.paymentsTableHeader) { // Restore CO header
                this.dom.paymentsTableHeader.innerHTML = `<tr class="bg-gray-100 dark:bg-slate-700"><th class="border dark:border-slate-600 p-2 dark:text-slate-300">Payment #</th> <th class="border dark:border-slate-600 p-2 dark:text-slate-300">Due Date</th> <th class="border dark:border-slate-600 p-2 dark:text-slate-300 text-right">Balance Due</th><th class="border dark:border-slate-600 p-2 dark:text-slate-300 text-right">Interest</th> <th class="border dark:border-slate-600 p-2 dark:text-slate-300 text-right">Principal Amount</th> <th class="border dark:border-slate-600 p-2 dark:text-slate-300 text-right">Total Payment</th><th class="border dark:border-slate-600 p-2 dark:text-slate-300 text-right">New Balance</th> <th class="border dark:border-slate-600 p-2 dark:text-slate-300 text-right">DC Charge</th> <th class="border dark:border-slate-600 p-2 dark:text-slate-300 text-right">Total Payment with Deferral</th></tr>`;
            }

            const loanDateObj = new Date(CalculatorState.formData.loanDate + "T00:00:00");
            if(this.dom.annualPercent) this.dom.annualPercent.textContent = AppUtils.formatPercent(calculationResults.apr);
            if(this.dom.monthlyPercent) this.dom.monthlyPercent.textContent = AppUtils.formatPercent(calculationResults.monthlyRate);
            if(this.dom.periodPrincipal) this.dom.periodPrincipal.textContent = AppUtils.formatCurrency(calculationResults.principal);
            if(this.dom.tilaRatePaymentSchedule) this.dom.tilaRatePaymentSchedule.querySelector('div:last-child').textContent = AppUtils.formatPercent(calculationResults.tilaRate || 0);

            if(this.dom.paymentsTableBody) this.dom.paymentsTableBody.innerHTML = ''; // Clear existing CO-style rows

            let cumulativePrincipalPaid = 0;
            let cumulativeInterestPaid = 0;
            let cumulativeDCPaid = 0;
            let currentBalanceForSchedule = calculationResults.principal;

            if (calculationResults.periods.length > 0 && calculationResults.periods[0].schedule) { // CO uses nested schedule
                 // This is for the detailed monthly CO schedule from original code
                let paymentNumber = 0;
                calculationResults.periods.forEach(periodData => {
                    periodData.schedule.forEach(monthDetail => {
                        paymentNumber++;
                        const dueDate = new Date(loanDateObj);
                        dueDate.setMonth(loanDateObj.getMonth() + paymentNumber);
                         // Adjust for end of month
                        if (dueDate.getDate() !== loanDateObj.getDate() && loanDateObj.getDate() > 28) {
                            const tempDate = new Date(loanDateObj);
                            tempDate.setMonth(loanDateObj.getMonth() + paymentNumber + 1);
                            tempDate.setDate(0);
                            dueDate.setTime(tempDate.getTime());
                        }

                        const row = this.dom.paymentsTableBody.insertRow();
                        row.innerHTML = `
                            <td class="border dark:border-slate-600 p-2">${paymentNumber}</td>
                            <td class="border dark:border-slate-600 p-2">${dueDate.toLocaleDateString()}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(currentBalanceForSchedule)}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(monthDetail.interest)}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(monthDetail.principal)}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(monthDetail.interest + monthDetail.principal)}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(currentBalanceForSchedule - monthDetail.principal)}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(monthDetail.dc)}</td>
                            <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(monthDetail.interest + monthDetail.principal + monthDetail.dc)}</td>
                        `;
                        currentBalanceForSchedule -= monthDetail.principal;
                        cumulativeInterestPaid += monthDetail.interest;
                        cumulativeDCPaid += monthDetail.dc;
                        cumulativePrincipalPaid += monthDetail.principal;
                    });
                    // After each 6-month period, the balance for the next period starts with accrued interest & DC.
                    // However, for this display, we just show the amortization of the *initial* principal.
                    // The Renewal Schedule shows how the balance grows.
                });
                 if(this.dom.monthlyPayment) this.dom.monthlyPayment.textContent = calculationResults.periods[0].payment ? AppUtils.formatCurrency(calculationResults.periods[0].payment) : 'N/A';

            } else { // Non-CO states or CO loans without detailed monthly schedule (e.g., if calculation changed)
                 if(this.dom.monthlyPayment) this.dom.monthlyPayment.textContent = 'N/A';
                 if (this.dom.paymentsTableBody) this.dom.paymentsTableBody.innerHTML = '<tr><td colspan="9" class="text-center p-4 dark:text-slate-300">Detailed monthly schedule not applicable for this loan type or state. See Renewal Schedule.</td></tr>';
                 cumulativeInterestPaid = calculationResults.totalInterest;
                 cumulativeDCPaid = calculationResults.totalDC;
                 cumulativePrincipalPaid = calculationResults.principal;
            }


            if(this.dom.totalInterestSum) this.dom.totalInterestSum.textContent = AppUtils.formatCurrency(cumulativeInterestPaid);
            if(this.dom.totalPrincipalPaymentsSum) this.dom.totalPrincipalPaymentsSum.textContent = AppUtils.formatCurrency(cumulativePrincipalPaid);
            if(this.dom.totalPaymentsSum) this.dom.totalPaymentsSum.textContent = AppUtils.formatCurrency(cumulativeInterestPaid + cumulativePrincipalPaid + cumulativeDCPaid);
            if(this.dom.totalDCSum) this.dom.totalDCSum.textContent = AppUtils.formatCurrency(cumulativeDCPaid);
        }
    };

    console.log('paymentsTab.js loaded');

})(window.App, window.AppUtils, window.CalculatorLogic);
