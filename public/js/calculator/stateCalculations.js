// State-Specific and Core Loan Calculation Logic

/**
 * Calculates tiered interest for Colorado loans based on the principal amount.
 * This is a simplified client-side version.
 * @param {number} amount - The principal amount.
 * @returns {number} The calculated annual interest amount.
 */
function calculateTieredInterestClient(amount) {
    let interest = 0;
    if (amount <= 0) return 0;

    if (amount > 0) interest += Math.min(amount, 1000) * 0.36;
    if (amount > 1000) interest += Math.min(amount - 1000, 2000) * 0.21;
    if (amount > 3000) interest += (amount - 3000) * 0.15;
    return interest;
}

/**
 * Calculates payments and charges for a full 6-month period for Colorado loans.
 * This is a simplified client-side version.
 * @param {number} loanAmt - The loan amount at the start of the period.
 * @param {number} monthlyRate - The monthly interest rate (decimal).
 * @returns {object} An object containing the payment schedule, totals, and monthly payment.
 */
function calculateFullPeriodClient(loanAmt, monthlyRate) {
    let payment;
    if (monthlyRate === 0 || loanAmt === 0) {
        payment = loanAmt > 0 ? loanAmt / 6 : 0;
    } else {
        payment = loanAmt * monthlyRate * Math.pow(1 + monthlyRate, 6) / (Math.pow(1 + monthlyRate, 6) - 1);
    }

    let balance = loanAmt;
    const schedule = [];
    let totalInterestForPeriod = 0;
    let totalDCForPeriod = 0;

    for (let month = 1; month <= 6; month++) {
        const interestForMonth = balance * monthlyRate;
        const principalPayment = payment - interestForMonth;
        const dcForMonth = (month > 1 && payment > 0 && monthlyRate > 0) ? (payment * monthlyRate * (month - 1)) : 0;

        schedule.push({
            month: month,
            interest: interestForMonth,
            principal: principalPayment,
            dc: dcForMonth,
            totalFinanceChargeForMonth: interestForMonth + dcForMonth
        });
        totalInterestForPeriod += interestForMonth;
        totalDCForPeriod += dcForMonth;
        balance -= principalPayment;
    }
    return { schedule, totalInterest: totalInterestForPeriod, totalDC: totalDCForPeriod, totalAmount: totalInterestForPeriod + totalDCForPeriod, payment };
}

/**
 * Calculates interest and deferred charges for a partial period for Colorado loans.
 * This is a simplified client-side version.
 * @param {number} loanAmt - Loan amount at the start of the partial period.
 * @param {number} monthlyRate - The monthly interest rate (decimal).
 * @param {Date} periodStartDt - The start date of the full period this partial period falls into.
 * @param {Date} periodEndTargetDt - The target end date for the calculation (e.g., payoff date).
 * @param {boolean} [includePerDiem=false] - Whether to calculate and include the per diem rate.
 * @returns {object} An object with total interest, DC, combined total, and per diem rate.
 */
function calculatePartialPeriodClient(loanAmt, monthlyRate, periodStartDt, periodEndTargetDt, includePerDiem = false) {
    const fullPeriod = calculateFullPeriodClient(loanAmt, monthlyRate);
    const monthlySchedule = fullPeriod.schedule;
    let totalInterestAndDC = 0;
    let totalInterestOnly = 0;
    let totalDCOnly = 0;
    let perDiemRate = 0;
    const msPerDay = 86400000;
    const monthBoundaries = [];

    for (let i = 0; i <= 6; i++) { // Create 7 boundaries for 6 months
        const boundaryDate = new Date(periodStartDt);
        boundaryDate.setMonth(periodStartDt.getMonth() + i);
        // Handle month end variations (e.g. Jan 31 to Feb 28/29)
        if (boundaryDate.getDate() !== periodStartDt.getDate() && i > 0 && periodStartDt.getDate() > 28) {
            const tempDate = new Date(periodStartDt);
            tempDate.setMonth(periodStartDt.getMonth() + i + 1); // Go to next month
            tempDate.setDate(0); // Get last day of current month
            boundaryDate.setTime(tempDate.getTime());
        }
        monthBoundaries.push(boundaryDate);
    }

    for (let i = 0; i < 6; i++) { // Iterate through each of the 6 months in the period
        const monthStartDate = monthBoundaries[i];
        const monthEndDate = monthBoundaries[i+1];

        if (periodEndTargetDt < monthStartDate) break; // Target date is before this month starts

        const scheduledFinanceChargeForMonth = monthlySchedule[i].totalFinanceChargeForMonth;
        const scheduledInterestForMonth = monthlySchedule[i].interest;
        const scheduledDCForMonth = monthlySchedule[i].dc;

        if (periodEndTargetDt >= monthEndDate) { // Full month is included
            totalInterestAndDC += scheduledFinanceChargeForMonth;
            totalInterestOnly += scheduledInterestForMonth;
            totalDCOnly += scheduledDCForMonth;
        } else { // Partial month
            const daysInMonth = Math.max(1, Math.floor((monthEndDate.getTime() - monthStartDate.getTime()) / msPerDay));
            const dailyRateForMonthFinanceCharge = daysInMonth > 0 ? scheduledFinanceChargeForMonth / daysInMonth : 0;
            const dailyRateForMonthInterest = daysInMonth > 0 ? scheduledInterestForMonth / daysInMonth : 0;
            const dailyRateForMonthDC = daysInMonth > 0 ? scheduledDCForMonth / daysInMonth : 0;

            const daysToPayoffInThisMonth = Math.max(0, Math.floor((periodEndTargetDt.getTime() - monthStartDate.getTime()) / msPerDay));

            if (daysToPayoffInThisMonth > 0) {
                totalInterestAndDC += dailyRateForMonthFinanceCharge * daysToPayoffInThisMonth;
                totalInterestOnly += dailyRateForMonthInterest * daysToPayoffInThisMonth;
                totalDCOnly += dailyRateForMonthDC * daysToPayoffInThisMonth;
            }
            if (includePerDiem) {
                perDiemRate = dailyRateForMonthFinanceCharge;
            }
            break; // Calculation ends in this partial month
        }
    }
    return { totalInterestAndDC, totalInterest: totalInterestOnly, totalDC: totalDCOnly, perDiem: perDiemRate };
}


/**
 * Main calculation engine for all loan states.
 * @param {object} loanDetailsObj - Object containing all necessary loan details.
 * @param {string} payoffDateInput - The target payoff date string (YYYY-MM-DD).
 * @param {boolean} isLoanPaid - Whether the loan is marked as paid.
 * @param {boolean} isLoanRefinanced - Whether the loan is marked as refinanced.
 * @param {number|null} actualPayoffOverride - If paid/refinanced, the actual amount received/rolled.
 * @param {boolean} [isForTableCalc=false] - True if calculation is for database table display (minor behavior changes).
 * @param {string|null} [dateClosedInput=null] - The actual date the loan was closed (paid/refinanced).
 * @returns {object} Detailed calculation results.
 */
function calculateFullLoanDetails(loanDetailsObj, payoffDateInput, isLoanPaid, isLoanRefinanced, actualPayoffOverride, isForTableCalc = false, dateClosedInput = null) {
    console.log(`DEBUG: calculateFullLoanDetails called for state: ${loanDetailsObj?.state}, isForTableCalc: ${isForTableCalc}, additionalCharge: ${loanDetailsObj?.additionalCharge}`);
    const loanState = loanDetailsObj.state || 'CO';
    let results = {
        principal: 0, totalInterest: 0, totalDC: 0, totalPayoff: 0, periods: [],
        numberofPeriods: 0, perDiemRate: 0, isPaid: isLoanPaid, isRefinanced: isLoanRefinanced,
        actualPayoffOverride: actualPayoffOverride, dateClosed: dateClosedInput,
        finalBalanceAtEndOfInterestCalc: 0, exceedsMaxPeriodCap: false, totalDays: 0,
        apr: 0, monthlyRate: 0, dailyRate: 0, ilAdminFeeCharged: 0, additionalCharges: 0,
        currentAdditionalCharge: 0, accumulatedAdditionalCharges: 0
    };

    results.principal = parseFloat(loanDetailsObj.loanAmount);
    if (isNaN(results.principal) || results.principal <= 0 || !loanDetailsObj.loanDate || !payoffDateInput) return results;

    const loanDate = new Date(loanDetailsObj.loanDate + 'T00:00:00');
    let effectivePayoffDateStr = payoffDateInput;
    if (isLoanPaid && dateClosedInput) effectivePayoffDateStr = dateClosedInput;
    else if (isLoanRefinanced && dateClosedInput) effectivePayoffDateStr = dateClosedInput;
    else if (loanDetailsObj.isDefaulted && loanDetailsObj.defaultDate) effectivePayoffDateStr = loanDetailsObj.defaultDate;

    const effectivePayoffDate = new Date(effectivePayoffDateStr + 'T00:00:00');

    if (isNaN(loanDate.getTime()) || isNaN(effectivePayoffDate.getTime())) return results;

    const msPerDay = 86400000;
    results.totalDays = Math.max(0, Math.floor((effectivePayoffDate.getTime() - loanDate.getTime()) / msPerDay));

    // Max period/cap date logic (CO and IL have 42-month, TN has 36-month)
    let maxMonths = 42;
    if (loanState === 'TN') maxMonths = 36;
    else if (loanState === 'OH' || loanState === 'KY' || (loanDetailsObj.use_oh_style_calc && !['CO','IL','TN'].includes(loanState))) maxMonths = Infinity; // No cap for OH/KY/Other(OH-Style)

    const maxPeriodEndDateCap = new Date(loanDate);
    if (maxMonths !== Infinity) {
        maxPeriodEndDateCap.setMonth(maxPeriodEndDateCap.getMonth() + maxMonths);
        results.exceedsMaxPeriodCap = effectivePayoffDate > maxPeriodEndDateCap;
    } else {
        results.exceedsMaxPeriodCap = false; // No cap
    }

    // Current and accumulated additional charges
    results.currentAdditionalCharge = parseFloat(loanDetailsObj.additionalCharge) || 0;
    results.accumulatedAdditionalCharges = parseFloat(loanDetailsObj.accumulated_additional_charges) || 0;
    results.additionalCharges = results.currentAdditionalCharge + results.accumulatedAdditionalCharges;


    if (loanState === 'CO') {
        let currentBalance = results.principal;
        let cumulativeTotalInterestAndDC = 0;
        let currentPeriodStartDate = new Date(loanDate);
        let lastAPR = 0, lastMonthlyRate = 0, lastDailyRate = 0;
        let period = 0;
        let perDiemFromFinalSegment = 0;
        let cumulativeInterestForChart = 0, cumulativeDCForChart = 0;

        while (currentPeriodStartDate < effectivePayoffDate && period < 7 && currentPeriodStartDate < maxPeriodEndDateCap) {
            period++;
            const currentPeriodEndDate = new Date(currentPeriodStartDate); currentPeriodEndDate.setMonth(currentPeriodStartDate.getMonth() + 6);
            if (currentPeriodEndDate.getDate() !== currentPeriodStartDate.getDate() && currentPeriodStartDate.getDate() > 28) { const t=new Date(currentPeriodStartDate);t.setMonth(currentPeriodStartDate.getMonth()+7);t.setDate(0);currentPeriodEndDate.setTime(t.getTime());}

            const annualInterestValue = calculateTieredInterestClient(currentBalance);
            lastAPR = currentBalance > 0 ? annualInterestValue / currentBalance : 0;
            lastMonthlyRate = lastAPR / 12; lastDailyRate = lastAPR / 365.25;

            let periodInterestComponent = 0, periodInterestOnly = 0, periodDCOnly = 0;
            let periodEndingBalance = currentBalance;

            let calcEndDateThisPeriod = new Date(effectivePayoffDate);
            if (calcEndDateThisPeriod > currentPeriodEndDate) calcEndDateThisPeriod = new Date(currentPeriodEndDate);
            if (calcEndDateThisPeriod > maxPeriodEndDateCap) calcEndDateThisPeriod = new Date(maxPeriodEndDateCap);

            let partialPeriodResult = { totalInterestAndDC: 0, totalInterest: 0, totalDC: 0, perDiem: 0 };
            if (currentPeriodStartDate < calcEndDateThisPeriod) {
                partialPeriodResult = calculatePartialPeriodClient(currentBalance, lastMonthlyRate, currentPeriodStartDate, calcEndDateThisPeriod, true);
                periodInterestComponent = partialPeriodResult.totalInterestAndDC;
                periodInterestOnly = partialPeriodResult.totalInterest;
                periodDCOnly = partialPeriodResult.totalDC;
                if (!isLoanPaid && !isLoanRefinanced && !results.exceedsMaxPeriodCap && !loanDetailsObj.isDefaulted) perDiemFromFinalSegment = partialPeriodResult.perDiem;
            }
            cumulativeTotalInterestAndDC += periodInterestComponent;
            periodEndingBalance = currentBalance + periodInterestComponent;
            cumulativeInterestForChart += periodInterestOnly; cumulativeDCForChart += periodDCOnly;

            results.periods.push({ period, startDate: new Date(currentPeriodStartDate).toLocaleDateString(), endDate: new Date(currentPeriodEndDate).toLocaleDateString(), startingBalance: currentBalance, interest: periodInterestOnly, dc: periodDCOnly, endingBalance: periodEndingBalance, cumulativeInterest: cumulativeInterestForChart, cumulativeDC: cumulativeDCForChart });

            if (calcEndDateThisPeriod >= effectivePayoffDate || calcEndDateThisPeriod >= maxPeriodEndDateCap) { if (effectivePayoffDate > maxPeriodEndDateCap || isLoanPaid || isLoanRefinanced || loanDetailsObj.isDefaulted) perDiemFromFinalSegment = 0; break; }

            const fullCurrentPeriodFinanceChargeResult = calculatePartialPeriodClient(currentBalance, lastMonthlyRate, currentPeriodStartDate, currentPeriodEndDate, false);
            currentBalance += fullCurrentPeriodFinanceChargeResult.totalInterestAndDC;
            currentPeriodStartDate = new Date(currentPeriodEndDate);
        }
        results.perDiemRate = (isLoanPaid || isLoanRefinanced || results.exceedsMaxPeriodCap || isForTableCalc || loanDetailsObj.isDefaulted) ? 0 : Math.round(perDiemFromFinalSegment * 100) / 100;
        results.totalInterest = results.periods.reduce((sum, p) => sum + p.interest, 0);
        results.totalDC = results.periods.reduce((sum, p) => sum + p.dc, 0);
        results.totalPayoff = results.principal + cumulativeTotalInterestAndDC; // Base payoff before other charges
        results.numberofPeriods = period;

        let tilaRate = 0;
        if (results.principal > 0) {
            const annualInterestValueTILA = calculateTieredInterestClient(results.principal);
            const monthlyRateTILA = (results.principal > 0 ? annualInterestValueTILA / results.principal : 0) / 12;
            const fullPeriodResultTILA = calculateFullPeriodClient(results.principal, monthlyRateTILA);
            tilaRate = ((fullPeriodResultTILA.totalInterest + fullPeriodResultTILA.totalDC) / results.principal) * 2;
        }
        results.tilaRate = tilaRate;
        results.apr = lastAPR; results.monthlyRate = lastMonthlyRate; results.dailyRate = lastDailyRate;
        if (effectivePayoffDate < loanDate) results.totalPayoff = results.principal;

    } else if (loanState === 'TX') {
        console.log('DEBUG: Entering TX calculation block');
        // TX uses IL-style calculation WITH admin fees when checked
        results.ilAdminFeeCharged = parseFloat(loanDetailsObj.il_admin_fee) || 0;
        const useSimpleInterest = loanDetailsObj.il_use_simple_interest || false;
        const useAnnualCompound = loanDetailsObj.il_use_annual_compound || false;
        const baseForInterest = results.principal + results.ilAdminFeeCharged; // Admin fee added to principal for interest calculation
        let interestPerPeriod;
        let calculationTypeNote = "6-month periods";

        if (useSimpleInterest) {
            calculationTypeNote = "Simple Annual Interest";
            const simpleInterestRate = parseFloat(loanDetailsObj.il_simple_interest_rate) || 0.36; // Default 36%
            const days = results.totalDays;
            const years = days / 365;
            results.totalInterest = baseForInterest * simpleInterestRate * years;
            results.numberofPeriods = Math.ceil(years); // Display as years
            results.perDiemRate = (baseForInterest * simpleInterestRate) / 365;
        } else if (useAnnualCompound) {
            calculationTypeNote = "Annual Compound Interest";
            const annualRate = parseFloat(loanDetailsObj.il_annual_compound_rate) || 0.36; // Default 36%
            const years = results.totalDays / 365;
            results.totalPayoff = baseForInterest * Math.pow(1 + annualRate, years);
            results.totalInterest = results.totalPayoff - baseForInterest;
            results.numberofPeriods = Math.ceil(years);
            results.perDiemRate = results.totalDays > 0 ? results.totalInterest / results.totalDays : 0;
        } else { // Default TX: 6-month periods like IL but no admin fee
            interestPerPeriod = baseForInterest * (parseFloat(loanDetailsObj.il_interest_rate) || 0.18);
            let numPeriods = 0;
            let tempDate = new Date(loanDate);
            while(tempDate <= effectivePayoffDate && numPeriods < 7 && tempDate < maxPeriodEndDateCap) {
                numPeriods++;
                tempDate.setMonth(tempDate.getMonth() + 6);
                if (tempDate.getDate() !== loanDate.getDate() && numPeriods > 0 && loanDate.getDate() > 28) {
                     const adj = new Date(loanDate); adj.setMonth(loanDate.getMonth() + (numPeriods * 6) + 1); adj.setDate(0);
                     if (tempDate > adj) tempDate = adj;
                }
            }
            results.totalInterest = numPeriods * interestPerPeriod;
            results.numberofPeriods = numPeriods;
            results.perDiemRate = 0; // No per-diem for block interest
        }

        results.totalPayoff = baseForInterest + results.totalInterest;
        if (effectivePayoffDate < loanDate) results.totalPayoff = baseForInterest;

        // Populate periods for display (same logic as IL but no admin fee)
        results.periods = [];
        let runningTotalOwed = baseForInterest;
        let currentPeriodStartingBalance = baseForInterest;
        const displayPeriods = useSimpleInterest || useAnnualCompound ? results.numberofPeriods : 7;

        for (let i = 1; i <= displayPeriods; i++) {
            const pStartDate = new Date(loanDate);
            if (useSimpleInterest || useAnnualCompound) {
                pStartDate.setFullYear(pStartDate.getFullYear() + (i - 1));
            } else {
                pStartDate.setMonth(pStartDate.getMonth() + (i - 1) * 6);
            }

            const pEndDate = new Date(pStartDate);
            if (useSimpleInterest || useAnnualCompound) {
                pEndDate.setFullYear(pEndDate.getFullYear() + 1);
            } else {
                pEndDate.setMonth(pEndDate.getMonth() + 6);
            }

            let pInterest = 0;
            if (useSimpleInterest) {
                pInterest = baseForInterest * (parseFloat(loanDetailsObj.il_simple_interest_rate) || 0.36) / results.numberofPeriods;
            } else if (useAnnualCompound) {
                pInterest = results.totalInterest / results.numberofPeriods;
            } else {
                pInterest = interestPerPeriod;
            }

            results.periods.push({
                period: i,
                startDate: pStartDate.toLocaleDateString(),
                endDate: pEndDate.toLocaleDateString(),
                startingBalance: currentPeriodStartingBalance,
                interest: pInterest,
                dc: 0,
                endingBalance: currentPeriodStartingBalance + pInterest,
                cumulativeInterest: runningTotalOwed - baseForInterest + pInterest,
                cumulativeDC: 0
            });
            currentPeriodStartingBalance += pInterest;
            runningTotalOwed += pInterest;
        }

    } else if (loanState === 'IL' || (!['CO', 'TN', 'OH', 'KY'].includes(loanState) && !loanDetailsObj.use_oh_style_calc)) {
        // IL and "Other" States using IL-style (6-month period) calculation
        results.ilAdminFeeCharged = parseFloat(loanDetailsObj.il_admin_fee) || 0;
        const useSimpleInterest = loanDetailsObj.il_use_simple_interest || false;
        const useAnnualCompound = loanDetailsObj.il_use_annual_compound || false;
        const baseForInterest = results.principal + results.ilAdminFeeCharged;
        let interestPerPeriod;
        let calculationTypeNote = "6-month periods";

        if (useSimpleInterest) {
            calculationTypeNote = "Simple Annual Interest";
            const simpleInterestRate = parseFloat(loanDetailsObj.il_simple_interest_rate) || 0.36; // Default 36%
            const days = results.totalDays;
            const years = days / 365;
            results.totalInterest = baseForInterest * simpleInterestRate * years;
            results.numberofPeriods = Math.ceil(years); // Display as years
            results.perDiemRate = (baseForInterest * simpleInterestRate) / 365;
        } else if (useAnnualCompound) {
            calculationTypeNote = "Annual Compound Interest";
            const annualRate = parseFloat(loanDetailsObj.il_annual_compound_rate) || 0.36; // Default 36%
            const years = results.totalDays / 365;
            results.totalPayoff = baseForInterest * Math.pow(1 + annualRate, years);
            results.totalInterest = results.totalPayoff - baseForInterest;
            results.numberofPeriods = Math.ceil(years);
            results.perDiemRate = results.totalDays > 0 ? results.totalInterest / results.totalDays : 0;
        } else { // Default IL: 6-month periods
            interestPerPeriod = baseForInterest * (parseFloat(loanDetailsObj.il_interest_rate) || 0.18);
            let numPeriods = 0;
            let tempDate = new Date(loanDate);
            while(tempDate <= effectivePayoffDate && numPeriods < 7 && tempDate < maxPeriodEndDateCap) {
                numPeriods++;
                tempDate.setMonth(tempDate.getMonth() + 6);
                if (tempDate.getDate() !== loanDate.getDate() && numPeriods > 0 && loanDate.getDate() > 28) {
                     const adj = new Date(loanDate); adj.setMonth(loanDate.getMonth() + (numPeriods * 6) + 1); adj.setDate(0);
                     if (tempDate > adj) tempDate = adj;
                }
            }
            results.totalInterest = numPeriods * interestPerPeriod;
            results.numberofPeriods = numPeriods;
            results.perDiemRate = 0; // No per-diem for block interest
        }

        results.totalPayoff = baseForInterest + results.totalInterest;
        if (effectivePayoffDate < loanDate) results.totalPayoff = baseForInterest;

        // Populate periods for display (simplified for non-CO in this client version)
        results.periods = [];
        let runningTotalOwed = baseForInterest;
        let currentPeriodStartingBalance = baseForInterest;
        const displayPeriods = useSimpleInterest || useAnnualCompound ? results.numberofPeriods : 7; // Show 7 for block, actual for others

        for (let i = 1; i <= displayPeriods; i++) {
            const pStartDate = new Date(loanDate);
            const pEndDate = new Date(loanDate);
            let periodInterestThisIteration = 0;

            if (useSimpleInterest || useAnnualCompound) { // Yearly periods for these
                pStartDate.setFullYear(loanDate.getFullYear() + (i-1));
                pEndDate.setFullYear(loanDate.getFullYear() + i); pEndDate.setDate(pEndDate.getDate()-1);
                if(i <= results.numberofPeriods) { // Only calculate interest within actual term
                    if(useSimpleInterest){
                        periodInterestThisIteration = baseForInterest * (parseFloat(loanDetailsObj.il_simple_interest_rate) || 0.36);
                    } else { // Annual Compound
                        periodInterestThisIteration = currentPeriodStartingBalance * (parseFloat(loanDetailsObj.il_annual_compound_rate) || 0.36);
                    }
                }
            } else { // 6-month periods
                pStartDate.setMonth(loanDate.getMonth() + (i-1)*6);
                pEndDate.setMonth(loanDate.getMonth() + i*6); pEndDate.setDate(pEndDate.getDate()-1);
                if (i <= results.numberofPeriods) periodInterestThisIteration = interestPerPeriod;
            }

            runningTotalOwed += periodInterestThisIteration;
            results.periods.push({
                period: i,
                startDate: pStartDate.toLocaleDateString(),
                endDate: pEndDate.toLocaleDateString(),
                startingBalance: currentPeriodStartingBalance,
                interest: periodInterestThisIteration,
                dc: 0,
                endingBalance: currentPeriodStartingBalance + periodInterestThisIteration,
                cumulativeInterest: results.periods.reduce((s,p)=>s+p.interest,0) + periodInterestThisIteration,
                cumulativeDC: 0
            });
            currentPeriodStartingBalance += periodInterestThisIteration;
        }


    } else if (loanState === 'TN') {
        const tnInterestRatePerPeriod = parseFloat(loanDetailsObj.tn_interest_rate) || 0.18;
        const tnAnnualFeeRatePercent = (parseFloat(loanDetailsObj.tn_annual_fee_rate) || 10); // Keep as percent for display
        const tnAnnualFeeRateDecimal = tnAnnualFeeRatePercent / 100;

        let periodsPassedCount = 0;
        let tempIterationDate = new Date(loanDate);
        while(tempIterationDate <= effectivePayoffDate && periodsPassedCount < 6 && tempIterationDate < maxPeriodEndDateCap) { // Max 36 months for TN
            periodsPassedCount++;
            tempIterationDate.setMonth(tempIterationDate.getMonth() + 6);
             if (tempIterationDate.getDate() !== loanDate.getDate() && periodsPassedCount > 0 && loanDate.getDate() > 28) {
                 const adj = new Date(loanDate); adj.setMonth(loanDate.getMonth() + (periodsPassedCount * 6) + 1); adj.setDate(0);
                 if (tempIterationDate > adj) tempIterationDate = adj;
            }
        }
        const numPeriods = periodsPassedCount;
        results.totalInterest = results.principal * tnInterestRatePerPeriod * numPeriods;

        let totalAnnualFees = 0;
        if (tnAnnualFeeRateDecimal > 0) {
            for (let year = 0; year < 3; year++) { // Max 3 annual fees
                const feeYearStartDate = new Date(loanDate); feeYearStartDate.setFullYear(loanDate.getFullYear() + year);
                if (effectivePayoffDate >= feeYearStartDate && feeYearStartDate < maxPeriodEndDateCap) { // Ensure fee date is within loan term and cap
                    totalAnnualFees += results.principal * tnAnnualFeeRateDecimal;
                } else { break; }
            }
        }
        results.ilAdminFeeCharged = totalAnnualFees; // Store annual fees here for summary display
        results.totalPayoff = results.principal + results.totalInterest + totalAnnualFees;
        results.numberofPeriods = numPeriods;
        results.perDiemRate = 0;

        results.periods = [];
        for (let i = 1; i <= 6; i++) { // Display full 6 periods for schedule
            const pStartDate = new Date(loanDate); pStartDate.setMonth(loanDate.getMonth() + (i-1)*6);
            const pEndDate = new Date(loanDate); pEndDate.setMonth(loanDate.getMonth() + i*6); pEndDate.setDate(pEndDate.getDate()-1);

            const interestThisPeriod = (i <= numPeriods) ? results.principal * tnInterestRatePerPeriod : 0;
            let annualFeesForThisPeriodCalc = 0;
            if (tnAnnualFeeRateDecimal > 0) {
                if (i === 1) annualFeesForThisPeriodCalc += results.principal * tnAnnualFeeRateDecimal; // Year 1
                if (i === 3) annualFeesForThisPeriodCalc += results.principal * tnAnnualFeeRateDecimal; // Year 2 (start of 3rd 6m period)
                if (i === 5) annualFeesForThisPeriodCalc += results.principal * tnAnnualFeeRateDecimal; // Year 3 (start of 5th 6m period)
            }
            // Cumulative fees up to this period
            let cumulativeAnnualFees = 0;
            if (tnAnnualFeeRateDecimal > 0) {
                if (i >= 1) cumulativeAnnualFees += results.principal * tnAnnualFeeRateDecimal;
                if (i >= 3) cumulativeAnnualFees += results.principal * tnAnnualFeeRateDecimal;
                if (i >= 5) cumulativeAnnualFees += results.principal * tnAnnualFeeRateDecimal;
            }

            const cumulativeInterestForPeriod = (i <= numPeriods) ? results.principal * tnInterestRatePerPeriod * i : results.totalInterest;

            results.periods.push({
                period: i, startDate: pStartDate.toLocaleDateString(), endDate: pEndDate.toLocaleDateString(),
                startingBalance: results.principal, interest: cumulativeInterestForPeriod, dc: 0,
                annualFees: cumulativeAnnualFees, // Show cumulative fees for the period ending balance
                endingBalance: results.principal + cumulativeInterestForPeriod + cumulativeAnnualFees,
                cumulativeInterest: cumulativeInterestForPeriod, cumulativeDC: 0
            });
        }
         if (effectivePayoffDate < loanDate) results.totalPayoff = results.principal;


    } else if (loanState === 'OH' || loanState === 'KY' || loanState === 'IN' || (!['CO','IL','TN'].includes(loanState) && loanDetailsObj.use_oh_style_calc)) {
        // OH, KY, IN, and "Other" states using OH-style
        let annualRate, processingFee;
        let useSixMonthPeriods = false;
        let sixMonthInterestRate = 0.18; // Default 18% per 6-month period

        if(loanState === 'OH'){
            // Check if OH should use 6-month periods
            useSixMonthPeriods = loanDetailsObj.oh_use_six_month_periods || false;
            if (useSixMonthPeriods) {
                sixMonthInterestRate = parseFloat(loanDetailsObj.oh_six_month_interest_rate) || 0.18;
            } else {
                annualRate = parseFloat(loanDetailsObj.oh_annual_interest_rate) || 0.45;
            }
            processingFee = parseFloat(loanDetailsObj.oh_processing_fee) || 0;
        } else if (loanState === 'KY'){
            annualRate = parseFloat(loanDetailsObj.ky_annual_interest_rate) || 0.45;
            processingFee = parseFloat(loanDetailsObj.ky_processing_fee) || 0;
        } else if (loanState === 'IN'){
            // Indiana: 39% annual compound, $100 processing fee, 10% minimum return
            annualRate = parseFloat(loanDetailsObj.in_annual_interest_rate) || 0.39;
            processingFee = parseFloat(loanDetailsObj.in_processing_fee) || 100;
        } else { // Other state using OH style
            annualRate = parseFloat(loanDetailsObj.other_state_annual_rate) || 0.45;
            processingFee = parseFloat(loanDetailsObj.other_state_processing_fee) || 0;
        }

        const loanAmountBeforeProcessingFee = results.principal;
        const combinedPrincipal = loanAmountBeforeProcessingFee + processingFee;
        results.principal = combinedPrincipal; // For display, principal includes fee
        results.ilAdminFeeCharged = processingFee; // Store fee for summary

        let calculatedPayoff;
        const minimumReturn = combinedPrincipal * 1.10;
        
        if (loanState === 'OH' && useSixMonthPeriods) {
            // Ohio 6-month period calculation (similar to IL 6-month)
            const maxPeriods = 7;
            const interestPerPeriod = combinedPrincipal * sixMonthInterestRate;
            
            // Calculate number of 6-month periods
            let periods = 0;
            let tempLoanDate = new Date(loanDate);
            
            while (tempLoanDate < effectivePayoffDate && periods < maxPeriods) {
                tempLoanDate.setMonth(tempLoanDate.getMonth() + 6);
                periods++;
            }
            
            periods = Math.min(periods, maxPeriods);
            const totalInterest = periods * interestPerPeriod;
            
            calculatedPayoff = combinedPrincipal + totalInterest;
            results.numberofPeriods = periods;
            results.interestPerPeriod = interestPerPeriod;
        } else {
            // Standard annual compound calculation
            const years = results.totalDays / 365;
            calculatedPayoff = combinedPrincipal * Math.pow(1 + annualRate, years);
            results.numberofPeriods = Math.ceil(years); // For display as years
        }
        
        // Apply minimum return
        if (calculatedPayoff < minimumReturn) {
            calculatedPayoff = minimumReturn;
        }
        
        results.totalPayoff = calculatedPayoff;
        results.totalInterest = results.totalPayoff - combinedPrincipal; // This is the "Funding Charge"
        results.perDiemRate = 0; // No per-diem concept like CO

        // Period display for OH/KY/Other states
        results.periods = [];
        
        if (loanState === 'OH' && useSixMonthPeriods) {
            // For 6-month periods, show each period similar to IL
            for (let period = 1; period <= 7; period++) {
                const periodEndDate = new Date(loanDate);
                periodEndDate.setMonth(loanDate.getMonth() + (period * 6));
                
                const periodInterest = period * interestPerPeriod;
                let periodPayoff = combinedPrincipal + periodInterest;
                
                if (periodPayoff < minimumReturn) periodPayoff = minimumReturn;
                
                results.periods.push({
                    period: `Period ${period}`,
                    startDate: period === 1 ? loanDate.toLocaleDateString() : 
                              new Date(loanDate.getTime() + ((period - 1) * 6 * 30 * msPerDay)).toLocaleDateString(),
                    endDate: periodEndDate.toLocaleDateString(),
                    startingBalance: combinedPrincipal,
                    interest: periodInterest,
                    dc: 0,
                    additionalCharges: results.additionalCharges,
                    endingBalance: periodPayoff + results.additionalCharges,
                    cumulativeInterest: periodInterest,
                    cumulativeDC: 0
                });
            }
        } else {
            // Standard display intervals for annual compound
            const displayIntervals = [1, 6, 12, 18, 24, 30, 36, 42, 48, 60]; // Months
            displayIntervals.forEach(months => {
                const intervalEndDate = new Date(loanDate);
                intervalEndDate.setMonth(loanDate.getMonth() + months);
                const intervalYears = (Math.max(0, Math.floor((intervalEndDate.getTime() - loanDate.getTime()) / msPerDay))) / 365;
                let intervalPayoff = combinedPrincipal * Math.pow(1 + annualRate, intervalYears);
                if (intervalPayoff < minimumReturn) intervalPayoff = minimumReturn;

                results.periods.push({
                    period: `${months} mo`,
                    startDate: loanDate.toLocaleDateString(),
                    endDate: intervalEndDate.toLocaleDateString(),
                    startingBalance: combinedPrincipal,
                    interest: intervalPayoff - combinedPrincipal,
                    dc: 0,
                    additionalCharges: results.additionalCharges,
                    endingBalance: intervalPayoff + results.additionalCharges,
                    cumulativeInterest: intervalPayoff - combinedPrincipal,
                    cumulativeDC: 0
                });
            });
        }
        if (effectivePayoffDate < loanDate) results.totalPayoff = combinedPrincipal;
    }

    // Final payoff adjustments
    if (actualPayoffOverride != null && (isLoanPaid || isLoanRefinanced || (loanDetailsObj.isDefaulted && loanDetailsObj.defaultType === 'partial'))) {
        results.totalPayoff = actualPayoffOverride;
        if(loanState !== 'CO' && results.principal > 0) { // Avoid division by zero or incorrect interest calc if principal is 0
             // Recalculate totalInterest based on the override.
             // This ensures that if a loan is paid off for less/more than calculated, the interest reflects that.
             // The `ilAdminFeeCharged` (which holds admin/processing/annual fees) and `additionalCharges` (like FedEx) are considered fixed costs.
            results.totalInterest = actualPayoffOverride - results.principal - results.ilAdminFeeCharged;
            if (!isForTableCalc) { // If not for table calc, additional charges are part of the displayed payoff
                results.totalInterest -= results.additionalCharges;
            }
            results.totalInterest = Math.max(0, results.totalInterest); // Interest cannot be negative
        }
        // For CO, totalInterest and totalDC are calculated based on periods and don't change with actualPayoffOverride.
        // The override directly sets the totalPayoff.
    } else if (loanDetailsObj.isDefaulted && loanDetailsObj.defaultType === 'full') {
        results.totalPayoff = 0;
        results.totalInterest = 0;
        results.totalDC = 0;
        results.perDiemRate = 0;
    }
    // If not paid/refinanced/defaulted with override, results.totalPayoff already holds P+I+DC+StructuralFees.
    // Now, add other non-structural additional charges if this calculation is NOT for the table's main payoff column.
    console.log(`DEBUG: TX Calculation - isForTableCalc: ${isForTableCalc}, additionalCharges: ${results.additionalCharges}, totalPayoff before: ${results.totalPayoff}`);
    if (!isForTableCalc) {
        results.totalPayoff += results.additionalCharges;
        console.log(`DEBUG: TX Calculation - totalPayoff after adding charges: ${results.totalPayoff}`);
    }

    // finalBalanceAtEndOfInterestCalc is intended to be the full amount including everything.
    results.finalBalanceAtEndOfInterestCalc = results.principal + results.totalInterest + results.totalDC + results.ilAdminFeeCharged + results.additionalCharges;
    if (actualPayoffOverride != null && (isLoanPaid || isLoanRefinanced || (loanDetailsObj.isDefaulted && loanDetailsObj.defaultType === 'partial'))) {
      results.finalBalanceAtEndOfInterestCalc = actualPayoffOverride; // If there's an override, that's the final amount.
    } else if (loanDetailsObj.isDefaulted && loanDetailsObj.defaultType === 'full') {
      results.finalBalanceAtEndOfInterestCalc = 0;
    }


    return results;
}
