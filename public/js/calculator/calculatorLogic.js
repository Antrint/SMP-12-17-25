// public/js/calculator/calculatorLogic.js
// Contains the core loan calculation logic for different states.

(function(AppUtils) {
    'use strict';

    window.CalculatorLogic = {

        // CO Tiered Interest Calculation (Client-side simplified version)
        _calculateTieredInterestCO: function(amount) {
            let interest = 0;
            if (amount <= 0) return 0;
            if (amount > 0) interest += Math.min(amount, 1000) * 0.36;
            if (amount > 1000) interest += Math.min(amount - 1000, 2000) * 0.21;
            if (amount > 3000) interest += (amount - 3000) * 0.15;
            return interest;
        },

        // CO Full 6-month Period Calculation (Client-side simplified version)
        _calculateFullPeriodCO: function(loanAmt, monthlyRate) {
            let payment;
            if (monthlyRate === 0 || loanAmt === 0) {
                payment = loanAmt > 0 ? loanAmt / 6 : 0;
            } else {
                payment = loanAmt * monthlyRate * Math.pow(1 + monthlyRate, 6) / (Math.pow(1 + monthlyRate, 6) - 1);
            }
            let balance = loanAmt;
            const schedule = [];
            let totalInterest = 0;
            let totalDC = 0;

            for (let m = 1; m <= 6; m++) {
                const interestForMonth = balance * monthlyRate;
                const principalPayment = payment - interestForMonth;
                const dcForMonth = (m > 1 && payment > 0 && monthlyRate > 0) ? (payment * monthlyRate * (m - 1)) : 0;
                schedule.push({ month: m, interest: interestForMonth, principal: principalPayment, dc: dcForMonth, totalFinanceChargeForMonth: interestForMonth + dcForMonth });
                totalInterest += interestForMonth;
                totalDC += dcForMonth;
                balance -= principalPayment;
            }
            return { schedule: schedule, totalInterest: totalInterest, totalDC: totalDC, totalAmount: totalInterest + totalDC, payment: payment };
        },

        // CO Partial Period Calculation (Client-side simplified version)
        _calculatePartialPeriodCO: function(loanAmt, monthlyRate, periodStartDate, periodEndTargetDate, includePerDiem = false) {
            const fullPeriod = this._calculateFullPeriodCO(loanAmt, monthlyRate);
            const monthlySchedule = fullPeriod.schedule;
            let totalInterestAndDCForPartial = 0;
            let totalInterestOnlyForPartial = 0;
            let totalDCOnlyForPartial = 0;
            let perDiemRateForSegment = 0;

            const monthBoundaries = [];
            for (let i = 0; i <= 6; i++) { // 7 boundaries for 6 months
                const boundaryDate = new Date(periodStartDate);
                boundaryDate.setMonth(periodStartDate.getMonth() + i);
                // Handle end of month issues (e.g. Jan 31 + 1 month should be Feb 28/29)
                if (boundaryDate.getDate() !== periodStartDate.getDate() && i > 0 && periodStartDate.getDate() > 28) {
                    const tempDate = new Date(periodStartDate);
                    tempDate.setMonth(periodStartDate.getMonth() + i + 1); // Go to "next" month
                    tempDate.setDate(0); // Get last day of current month block
                    boundaryDate.setTime(tempDate.getTime());
                }
                monthBoundaries.push(boundaryDate);
            }

            for (let i = 0; i < 6; i++) { // Iterate through each of the 6 months in the period
                const monthStartDate = monthBoundaries[i];
                const monthEndDate = monthBoundaries[i+1];

                if (periodEndTargetDate < monthStartDate) break; // Target date is before this month starts

                const scheduleFinanceCharge = monthlySchedule[i].totalFinanceChargeForMonth;
                const scheduleInterest = monthlySchedule[i].interest;
                const scheduleDC = monthlySchedule[i].dc;

                if (periodEndTargetDate >= monthEndDate) { // Full month is included
                    totalInterestAndDCForPartial += scheduleFinanceCharge;
                    totalInterestOnlyForPartial += scheduleInterest;
                    totalDCOnlyForPartial += scheduleDC;
                } else { // Partial month
                    const daysInMonth = Math.max(1, Math.floor((monthEndDate.getTime() - monthStartDate.getTime()) / 86400000));
                    const dailyFinanceRate = daysInMonth > 0 ? scheduleFinanceCharge / daysInMonth : 0;
                    const dailyInterestRate = daysInMonth > 0 ? scheduleInterest / daysInMonth : 0;
                    const dailyDCRate = daysInMonth > 0 ? scheduleDC / daysInMonth : 0;

                    const daysToPayoffThisMonth = Math.max(0, Math.floor((periodEndTargetDate.getTime() - monthStartDate.getTime()) / 86400000));

                    if (daysToPayoffThisMonth > 0) {
                        totalInterestAndDCForPartial += dailyFinanceRate * daysToPayoffThisMonth;
                        totalInterestOnlyForPartial += dailyInterestRate * daysToPayoffThisMonth;
                        totalDCOnlyForPartial += dailyDCRate * daysToPayoffThisMonth;
                    }
                    if (includePerDiem) perDiemRateForSegment = dailyFinanceRate;
                    break;
                }
            }
            return { totalInterestAndDC: totalInterestAndDCForPartial, totalInterest: totalInterestOnlyForPartial, totalDC: totalDCOnlyForPartial, perDiem: perDiemRateForSegment };
        },

        /**
         * Main calculation function.
         * @param {object} loanDetails - Object containing loan parameters.
         * @param {string} payoffDateInput - YYYY-MM-DD string.
         * @param {boolean} isLoanPaid - If the loan is marked as paid.
         * @param {boolean} isLoanRefinanced - If the loan is marked as refinanced.
         * @param {number|null} actualPayoffOverride - If paid/refinanced, the actual amount received.
         * @param {boolean} isForTableCalc - True if calculation is for the database table display (affects per-diem).
         * @param {string|null} dateClosedInput - YYYY-MM-DD if paid/refinanced.
         * @returns {object} Detailed calculation results.
         */
        calculateFullLoanDetails: function(loanDetails, payoffDateInput, isLoanPaid, isLoanRefinanced, actualPayoffOverride, isForTableCalc = false, dateClosedInput = null) {
            const loanState = loanDetails.state || 'CO';
            let results = {
                principal: parseFloat(AppUtils.unformatCurrency(loanDetails.loanAmount)) || 0,
                totalInterest: 0,
                totalDC: 0, // Deferred Charges for CO
                totalPayoff: 0,
                periods: [],
                numberofPeriods: 0,
                perDiemRate: 0,
                isPaid: isLoanPaid,
                isRefinanced: isLoanRefinanced,
                actualPayoffOverride: actualPayoffOverride,
                dateClosed: dateClosedInput,
                exceedsMaxPeriodCap: false,
                totalDays: 0,
                apr: 0,
                monthlyRate: 0,
                dailyRate: 0,
                tilaRate: 0,
                ilAdminFeeCharged: 0, // For IL, TN (annual fees), OH (processing fee), KY (processing fee)
                additionalCharges: 0, // Sum of current and accumulated additional charges
                currentAdditionalCharge: 0,
                accumulatedAdditionalCharges: 0,
            };

            if (isNaN(results.principal) || results.principal <= 0 || !loanDetails.loanDate || !payoffDateInput) {
                return results;
            }

            const loanDate = new Date(loanDetails.loanDate + "T00:00:00");
            let effectivePayoffDateStr = payoffDateInput;
            if (isLoanPaid && dateClosedInput) effectivePayoffDateStr = dateClosedInput;
            else if (isLoanRefinanced && dateClosedInput) effectivePayoffDateStr = dateClosedInput;
            const effectivePayoffDate = new Date(effectivePayoffDateStr + "T00:00:00");

            if (isNaN(loanDate.getTime()) || isNaN(effectivePayoffDate.getTime())) return results;

            const msPerDay = 86400000;
            results.totalDays = Math.max(0, Math.floor((effectivePayoffDate.getTime() - loanDate.getTime()) / msPerDay));

            // Max period cap date (42 months for CO/IL, 36 for TN, none for OH/KY)
            let maxPeriodCapMonths;
            switch (loanState) {
                case 'CO':
                case 'IL':
                case 'AZ': // Assuming new states follow IL's 42-month cap initially
                case 'FL':
                    maxPeriodCapMonths = 42;
                    break;
                case 'TN':
                    maxPeriodCapMonths = 36;
                    break;
                case 'OH':
                case 'KY':
                    maxPeriodCapMonths = null; // No cap
                    break;
                default: // Fallback for other new states
                    maxPeriodCapMonths = loanDetails.use_oh_style_calc ? null : 42;
                    break;
            }

            let maxPeriodEndDateCap = null;
            if (maxPeriodCapMonths) {
                maxPeriodEndDateCap = new Date(loanDate);
                maxPeriodEndDateCap.setMonth(maxPeriodEndDateCap.getMonth() + maxPeriodCapMonths);
                results.exceedsMaxPeriodCap = effectivePayoffDate > maxPeriodEndDateCap;
            }


            // --- State-Specific Logic ---
            if (loanState === 'CO') {
                let currentBalance = results.principal;
                let cumulativeTotalInterestAndDC = 0;
                let currentPeriodStartDate = new Date(loanDate);
                let lastAPR = 0, lastMonthlyRate = 0, lastDailyRate = 0, lastTilaRate = 0;
                let period = 0;
                let perDiemFromFinalSegment = 0;
                let cumulativeInterestForChart = 0, cumulativeDCForChart = 0;

                while (currentPeriodStartDate < effectivePayoffDate && period < 7 && (!maxPeriodEndDateCap || currentPeriodStartDate < maxPeriodEndDateCap)) {
                    period++;
                    const currentPeriodEndDate = new Date(currentPeriodStartDate);
                    currentPeriodEndDate.setMonth(currentPeriodStartDate.getMonth() + 6);
                    if (currentPeriodEndDate.getDate() !== currentPeriodStartDate.getDate() && currentPeriodStartDate.getDate() > 28) {
                        const tempDate = new Date(currentPeriodStartDate);
                        tempDate.setMonth(currentPeriodStartDate.getMonth() + 7);
                        tempDate.setDate(0);
                        currentPeriodEndDate.setTime(tempDate.getTime());
                    }

                    const annualInterestValue = this._calculateTieredInterestCO(currentBalance);
                    lastAPR = currentBalance > 0 ? annualInterestValue / currentBalance : 0;
                    lastMonthlyRate = lastAPR / 12;
                    lastDailyRate = lastAPR / 365.25; // Using 365.25 for TILA consistency

                    // Calculate TILA for the first period based on initial principal
                    if (period === 1) {
                        const firstPeriodAnnualInterest = this._calculateTieredInterestCO(results.principal);
                        const firstPeriodMonthlyRate = (results.principal > 0 ? firstPeriodAnnualInterest / results.principal : 0) / 12;
                        const firstFullPeriodResult = this._calculateFullPeriodCO(results.principal, firstPeriodMonthlyRate);
                        lastTilaRate = results.principal > 0 ? ((firstFullPeriodResult.totalInterest + firstFullPeriodResult.totalDC) / results.principal) * 2 : 0;
                    }

                    let periodInterestComponent = 0, periodInterestOnly = 0, periodDCOnly = 0;
                    let periodEndingBalance = currentBalance;

                    let calcEndDateThisPeriod = new Date(effectivePayoffDate);
                    if (calcEndDateThisPeriod > currentPeriodEndDate) calcEndDateThisPeriod = new Date(currentPeriodEndDate);
                    if (maxPeriodEndDateCap && calcEndDateThisPeriod > maxPeriodEndDateCap) calcEndDateThisPeriod = new Date(maxPeriodEndDateCap);

                    let partialPeriodResult = { totalInterestAndDC: 0, totalInterest: 0, totalDC: 0, perDiem: 0 };
                    if (currentPeriodStartDate < calcEndDateThisPeriod) {
                        partialPeriodResult = this._calculatePartialPeriodCO(currentBalance, lastMonthlyRate, currentPeriodStartDate, calcEndDateThisPeriod, true);
                        periodInterestComponent = partialPeriodResult.totalInterestAndDC;
                        periodInterestOnly = partialPeriodResult.totalInterest;
                        periodDCOnly = partialPeriodResult.totalDC;
                        if (!isLoanPaid && !isLoanRefinanced && !results.exceedsMaxPeriodCap) {
                             perDiemFromFinalSegment = partialPeriodResult.perDiem;
                        }
                    }
                    cumulativeTotalInterestAndDC += periodInterestComponent;
                    periodEndingBalance = currentBalance + periodInterestComponent;
                    cumulativeInterestForChart += periodInterestOnly;
                    cumulativeDCForChart += periodDCOnly;

                    results.periods.push({ period, startDate: AppUtils.formatDateForInput(currentPeriodStartDate), endDate: AppUtils.formatDateForInput(currentPeriodEndDate), startingBalance: currentBalance, interest: periodInterestOnly, dc: periodDCOnly, endingBalance: periodEndingBalance, cumulativeInterest: cumulativeInterestForChart, cumulativeDC: cumulativeDCForChart });

                    if (calcEndDateThisPeriod >= effectivePayoffDate || (maxPeriodEndDateCap && calcEndDateThisPeriod >= maxPeriodEndDateCap)) {
                        if (results.exceedsMaxPeriodCap || isLoanPaid || isLoanRefinanced) perDiemFromFinalSegment = 0;
                        break;
                    }

                    const fullCurrentPeriodFinanceChargeResult = this._calculatePartialPeriodCO(currentBalance, lastMonthlyRate, currentPeriodStartDate, currentPeriodEndDate, false);
                    currentBalance += fullCurrentPeriodFinanceChargeResult.totalInterestAndDC;
                    currentPeriodStartDate = new Date(currentPeriodEndDate);
                }
                results.perDiemRate = (isLoanPaid || isLoanRefinanced || results.exceedsMaxPeriodCap || isForTableCalc) ? 0 : Math.round(perDiemFromFinalSegment * 100) / 100;
                results.totalInterest = results.periods.reduce((sum, p) => sum + p.interest, 0);
                results.totalDC = results.periods.reduce((sum, p) => sum + p.dc, 0);
                results.totalPayoff = results.principal + cumulativeTotalInterestAndDC;
                results.numberofPeriods = period;
                results.apr = lastAPR;
                results.monthlyRate = lastMonthlyRate;
                results.dailyRate = lastDailyRate;
                results.tilaRate = lastTilaRate;
                if (effectivePayoffDate < loanDate) results.totalPayoff = results.principal;

            } else if (loanState === 'TX') {
                // TX uses IL-style calculation WITH admin fees when checked
                results.ilAdminFeeCharged = parseFloat(loanDetails.il_admin_fee) || 0;
                const useSimpleInterest = loanDetails.il_use_simple_interest;
                const useAnnualCompound = loanDetails.il_use_annual_compound;

                if (useSimpleInterest) {
                    let simpleInterestRate = parseFloat(loanDetails.il_simple_interest_rate);
                    simpleInterestRate = isNaN(simpleInterestRate) ? 0.36 : simpleInterestRate; // Default to 36%

                    const interestDays = Math.max(0, results.totalDays);
                    const exactYears = interestDays / 365.0; // Use 365 for simple interest as per some conventions

                    // For TX simple interest, calculate on principal plus admin fee
                    const baseForInterest = results.principal + results.ilAdminFeeCharged;
                    const simpleInterest = baseForInterest * simpleInterestRate * exactYears;

                    results.totalInterest = simpleInterest;
                    results.totalPayoff = results.principal + results.ilAdminFeeCharged + simpleInterest;
                    results.numberofPeriods = Math.ceil(exactYears * 2); // Approx 6-month periods for display
                    results.perDiemRate = (baseForInterest * simpleInterestRate) / 365.0;
                } else if (useAnnualCompound) {
                    let annualRate = parseFloat(loanDetails.il_annual_compound_rate);
                    annualRate = isNaN(annualRate) ? 0.36 : annualRate;
                    const baseAmount = results.principal; // No admin fee for TX
                    const exactYears = results.totalDays / 365.0;

                    let compoundAmount = baseAmount * Math.pow(1 + annualRate, Math.floor(exactYears));
                    const fractionalYear = exactYears - Math.floor(exactYears);
                    if (fractionalYear > 0) {
                        compoundAmount = compoundAmount * (1 + (annualRate * fractionalYear)); // Simple interest for partial year
                    }

                    results.totalInterest = compoundAmount - baseAmount;
                    results.totalPayoff = results.principal + results.ilAdminFeeCharged + results.totalInterest;
                    results.numberofPeriods = Math.ceil(exactYears * 2);
                    results.perDiemRate = results.totalDays > 0 ? results.totalInterest / results.totalDays : 0;
                } else {
                    // Standard TX 6-month period calculation (same as IL with admin fee)
                    const ilInterestRatePerPeriod = parseFloat(loanDetails.il_interest_rate) || 0.18;
                    const baseForInterest = results.principal + results.ilAdminFeeCharged; // Admin fee added to principal for interest calculation
                    const interestPerSixMonthPeriod = baseForInterest * ilInterestRatePerPeriod;

                    let numPeriodsPassed = 0;
                    let tempIterationDate = new Date(loanDate);
                    while(tempIterationDate <= effectivePayoffDate && numPeriodsPassed < 7 && (!maxPeriodEndDateCap || tempIterationDate < maxPeriodEndDateCap)) {
                        numPeriodsPassed++;
                        tempIterationDate.setMonth(tempIterationDate.getMonth() + 6);
                        // Adjust for end of month issues
                        if (tempIterationDate.getDate() !== loanDate.getDate() && numPeriodsPassed > 0 && loanDate.getDate() > 28) {
                             const tempAdjust = new Date(loanDate);
                             tempAdjust.setMonth(loanDate.getMonth() + (numPeriodsPassed * 6) + 1);
                             tempAdjust.setDate(0);
                             if (tempIterationDate > tempAdjust) tempIterationDate = tempAdjust;
                        }
                    }
                    results.numberofPeriods = numPeriodsPassed;
                    results.totalInterest = results.numberofPeriods * interestPerSixMonthPeriod;
                    results.totalPayoff = results.principal + results.ilAdminFeeCharged + results.totalInterest;
                    results.perDiemRate = 0; // No per-diem for TX block interest
                }
                 // Populate periods for display (same as IL but no admin fee)
                const displayPeriods = 7;
                let runningTotalOwedForTX = results.principal; // No admin fee for TX
                const interestPerDisplayPeriod = results.principal * (parseFloat(loanDetails.il_interest_rate) || 0.18);

                for (let i = 1; i <= displayPeriods; i++) {
                    const pStartDate = new Date(loanDate); pStartDate.setMonth(loanDate.getMonth() + (i-1)*6);
                    if (pStartDate.getDate() !== loanDate.getDate() && i > 1 && loanDate.getDate() > 28) { const t=new Date(loanDate); t.setMonth(loanDate.getMonth()+(i-1)*6+1); t.setDate(0); pStartDate.setTime(t.getTime());}
                    const pEndDate = new Date(pStartDate); pEndDate.setMonth(pStartDate.getMonth() + 6); pEndDate.setDate(pEndDate.getDate()-1);
                     if (pEndDate.getDate() !== (new Date(loanDate.getFullYear(), loanDate.getMonth() + i*6, loanDate.getDate()-1)).getDate() && loanDate.getDate() > 28 && pStartDate.getMonth() !== pEndDate.getMonth() ) {
                        const t = new Date(pStartDate); t.setMonth(pStartDate.getMonth()+6); t.setDate(0); pEndDate.setTime(t.getTime());
                    }

                    runningTotalOwedForTX += interestPerDisplayPeriod;
                    results.periods.push({ period: i, startDate: AppUtils.formatDateForInput(pStartDate), endDate: AppUtils.formatDateForInput(pEndDate), startingBalance: runningTotalOwedForTX - interestPerDisplayPeriod, interest: interestPerDisplayPeriod, dc: 0, endingBalance: runningTotalOwedForTX, cumulativeInterest: i * interestPerDisplayPeriod, cumulativeDC: 0 });
                }
                if (effectivePayoffDate < loanDate) results.totalPayoff = results.principal;

            } else if (loanState === 'IL' || (!['CO', 'TN', 'OH', 'KY'].includes(loanState) && !loanDetails.use_oh_style_calc)) {
                // IL and "Other" states using 6-month periods
                results.ilAdminFeeCharged = parseFloat(loanDetails.il_admin_fee) || 0;
                const useSimpleInterest = loanDetails.il_use_simple_interest;
                const useAnnualCompound = loanDetails.il_use_annual_compound;

                if (useSimpleInterest) {
                    let simpleInterestRate = parseFloat(loanDetails.il_simple_interest_rate);
                    simpleInterestRate = isNaN(simpleInterestRate) ? 0.36 : simpleInterestRate; // Default to 36%

                    const interestDays = Math.max(0, results.totalDays);
                    const exactYears = interestDays / 365.0; // Use 365 for simple interest as per some conventions

                    // For simple interest, calculate on principal + admin fee
                    const baseForInterest = results.principal + results.ilAdminFeeCharged;
                    const simpleInterest = baseForInterest * simpleInterestRate * exactYears;

                    results.totalInterest = simpleInterest;
                    results.totalPayoff = results.principal + results.ilAdminFeeCharged + simpleInterest;
                    results.numberofPeriods = Math.ceil(exactYears * 2); // Approx 6-month periods for display
                    results.perDiemRate = (baseForInterest * simpleInterestRate) / 365.0;
                } else if (useAnnualCompound) {
                    let annualRate = parseFloat(loanDetails.il_annual_compound_rate);
                    annualRate = isNaN(annualRate) ? 0.36 : annualRate;
                    const baseAmount = results.principal + results.ilAdminFeeCharged;
                    const exactYears = results.totalDays / 365.0;

                    let compoundAmount = baseAmount * Math.pow(1 + annualRate, Math.floor(exactYears));
                    const fractionalYear = exactYears - Math.floor(exactYears);
                    if (fractionalYear > 0) {
                        compoundAmount = compoundAmount * (1 + (annualRate * fractionalYear)); // Simple interest for partial year
                    }

                    results.totalInterest = compoundAmount - baseAmount;
                    results.totalPayoff = results.principal + results.ilAdminFeeCharged + results.totalInterest;
                    results.numberofPeriods = Math.ceil(exactYears * 2);
                    results.perDiemRate = results.totalDays > 0 ? results.totalInterest / results.totalDays : 0;
                } else {
                    // Standard IL 6-month period calculation
                    const ilInterestRatePerPeriod = parseFloat(loanDetails.il_interest_rate) || 0.18;
                    const baseForInterest = results.principal + results.ilAdminFeeCharged;
                    const interestPerSixMonthPeriod = baseForInterest * ilInterestRatePerPeriod;

                    let numPeriodsPassed = 0;
                    let tempIterationDate = new Date(loanDate);
                    while(tempIterationDate <= effectivePayoffDate && numPeriodsPassed < 7 && (!maxPeriodEndDateCap || tempIterationDate < maxPeriodEndDateCap)) {
                        numPeriodsPassed++;
                        tempIterationDate.setMonth(tempIterationDate.getMonth() + 6);
                        // Adjust for end of month issues
                        if (tempIterationDate.getDate() !== loanDate.getDate() && numPeriodsPassed > 0 && loanDate.getDate() > 28) {
                             const tempAdjust = new Date(loanDate);
                             tempAdjust.setMonth(loanDate.getMonth() + (numPeriodsPassed * 6) + 1);
                             tempAdjust.setDate(0);
                             if (tempIterationDate > tempAdjust) tempIterationDate = tempAdjust;
                        }
                    }
                    results.numberofPeriods = numPeriodsPassed;
                    results.totalInterest = results.numberofPeriods * interestPerSixMonthPeriod;
                    results.totalPayoff = results.principal + results.ilAdminFeeCharged + results.totalInterest;
                    results.perDiemRate = 0; // No per-diem for IL block interest
                }
                 // Populate periods for display (always show full 7 periods for IL schedule)
                const displayPeriods = 7;
                let runningTotalOwedForIL = results.principal + results.ilAdminFeeCharged;
                const interestPerDisplayPeriod = (results.principal + results.ilAdminFeeCharged) * (parseFloat(loanDetails.il_interest_rate) || 0.18);

                for (let i = 1; i <= displayPeriods; i++) {
                    const pStartDate = new Date(loanDate); pStartDate.setMonth(loanDate.getMonth() + (i-1)*6);
                    if (pStartDate.getDate() !== loanDate.getDate() && i > 1 && loanDate.getDate() > 28) { const t=new Date(loanDate); t.setMonth(loanDate.getMonth()+(i-1)*6+1); t.setDate(0); pStartDate.setTime(t.getTime());}
                    const pEndDate = new Date(pStartDate); pEndDate.setMonth(pStartDate.getMonth() + 6); pEndDate.setDate(pEndDate.getDate()-1);
                     if (pEndDate.getDate() !== (new Date(loanDate.getFullYear(), loanDate.getMonth() + i*6, loanDate.getDate()-1)).getDate() && loanDate.getDate() > 28 && pStartDate.getMonth() !== pEndDate.getMonth() ) {
                        const t = new Date(pStartDate); t.setMonth(pStartDate.getMonth()+6); t.setDate(0); pEndDate.setTime(t.getTime());
                    }

                    runningTotalOwedForIL += interestPerDisplayPeriod;
                    results.periods.push({ period: i, startDate: AppUtils.formatDateForInput(pStartDate), endDate: AppUtils.formatDateForInput(pEndDate), startingBalance: runningTotalOwedForIL - interestPerDisplayPeriod, interest: interestPerDisplayPeriod, dc: 0, endingBalance: runningTotalOwedForIL, cumulativeInterest: i * interestPerDisplayPeriod, cumulativeDC: 0 });
                }
                if (effectivePayoffDate < loanDate) results.totalPayoff = results.principal + results.ilAdminFeeCharged;


            } else if (loanState === 'TN') {
                const tnInterestRatePerPeriod = parseFloat(loanDetails.tn_interest_rate) || 0.18;
                const tnAnnualFeeRate = (parseFloat(loanDetails.tn_annual_fee_rate) || 0) / 100; // tn_annual_fee_rate is stored as %, convert to decimal

                let numPeriodsPassed = 0;
                let tempIterationDate = new Date(loanDate);
                while(tempIterationDate <= effectivePayoffDate && numPeriodsPassed < 6 && (!maxPeriodEndDateCap || tempIterationDate < maxPeriodEndDateCap)) {
                    numPeriodsPassed++;
                    tempIterationDate.setMonth(tempIterationDate.getMonth() + 6);
                     if (tempIterationDate.getDate() !== loanDate.getDate() && numPeriodsPassed > 0 && loanDate.getDate() > 28) {
                         const tempAdjust = new Date(loanDate);
                         tempAdjust.setMonth(loanDate.getMonth() + (numPeriodsPassed * 6) + 1);
                         tempAdjust.setDate(0);
                         if (tempIterationDate > tempAdjust) tempIterationDate = tempAdjust;
                    }
                }
                results.numberofPeriods = numPeriodsPassed;
                results.totalInterest = results.principal * tnInterestRatePerPeriod * results.numberofPeriods;

                let totalAnnualFees = 0;
                if (tnAnnualFeeRate > 0) {
                    const yearsElapsed = results.totalDays / 365.25;
                    if (yearsElapsed >= 0) totalAnnualFees += results.principal * tnAnnualFeeRate; // Year 1
                    if (yearsElapsed >= 1) totalAnnualFees += results.principal * tnAnnualFeeRate; // Year 2
                    if (yearsElapsed >= 2) totalAnnualFees += results.principal * tnAnnualFeeRate; // Year 3
                }
                results.ilAdminFeeCharged = totalAnnualFees; // Store annual fees here for summary display
                results.totalPayoff = results.principal + results.totalInterest + totalAnnualFees;
                results.perDiemRate = 0;

                // Populate periods for display (up to 6 periods for TN)
                for (let i = 1; i <= 6; i++) {
                    const pStartDate = new Date(loanDate); pStartDate.setMonth(loanDate.getMonth() + (i-1)*6);
                     if (pStartDate.getDate() !== loanDate.getDate() && i > 1 && loanDate.getDate() > 28) { const t=new Date(loanDate); t.setMonth(loanDate.getMonth()+(i-1)*6+1); t.setDate(0); pStartDate.setTime(t.getTime());}
                    const pEndDate = new Date(pStartDate); pEndDate.setMonth(pStartDate.getMonth() + 6); pEndDate.setDate(pEndDate.getDate()-1);
                    if (pEndDate.getDate() !== (new Date(loanDate.getFullYear(), loanDate.getMonth() + i*6, loanDate.getDate()-1)).getDate() && loanDate.getDate() > 28 && pStartDate.getMonth() !== pEndDate.getMonth() ) {
                        const t = new Date(pStartDate); t.setMonth(pStartDate.getMonth()+6); t.setDate(0); pEndDate.setTime(t.getTime());
                    }

                    const interestThisPeriodCalc = (i <= results.numberofPeriods) ? results.principal * tnInterestRatePerPeriod : 0;
                    let feesThisPeriod = 0;
                    if (tnAnnualFeeRate > 0) {
                        if (i === 1) feesThisPeriod += results.principal * tnAnnualFeeRate; // Year 1 fee at period 1
                        if (i === 3) feesThisPeriod += results.principal * tnAnnualFeeRate; // Year 2 fee at period 3 (start of 12 months)
                        if (i === 5) feesThisPeriod += results.principal * tnAnnualFeeRate; // Year 3 fee at period 5 (start of 24 months)
                    }
                    const currentCumulativeInterest = results.principal * tnInterestRatePerPeriod * Math.min(i, results.numberofPeriods);
                    const currentCumulativeFees = results.periods.reduce((sum,p)=> sum + (p.annualFees || 0),0) + feesThisPeriod;

                    results.periods.push({ period: i, startDate: AppUtils.formatDateForInput(pStartDate), endDate: AppUtils.formatDateForInput(pEndDate), startingBalance: results.principal, interest: interestThisPeriodCalc, annualFees: feesThisPeriod, endingBalance: results.principal + currentCumulativeInterest + currentCumulativeFees, cumulativeInterest: currentCumulativeInterest, cumulativeDC: 0 });
                }
                 if (effectivePayoffDate < loanDate) results.totalPayoff = results.principal;


            } else if (loanState === 'OH' || loanState === 'KY' || (!['CO', 'IL', 'TN'].includes(loanState) && loanDetails.use_oh_style_calc)) {
                // OH, KY, and "Other" states using OH-style (annual compound)
                let annualRate, processingFee;
                if (loanState === 'OH') {
                    annualRate = (parseFloat(loanDetails.oh_annual_interest_rate) || 0.45);
                    processingFee = parseFloat(loanDetails.oh_processing_fee) || 0;
                } else if (loanState === 'KY') {
                    annualRate = (parseFloat(loanDetails.ky_annual_interest_rate) || 0.45);
                    processingFee = parseFloat(loanDetails.ky_processing_fee) || 0;
                } else { // Other state using OH style
                    annualRate = (parseFloat(loanDetails.other_state_annual_rate) || 0.45);
                    processingFee = parseFloat(loanDetails.other_state_processing_fee) || 0;
                }
                results.ilAdminFeeCharged = processingFee; // Store processing fee for summary

                const combinedPrincipal = results.principal + processingFee;
                const timeInYears = results.totalDays / 365.0; // Use 365 for OH/KY type calculations

                let calculatedPayoff;
                if (timeInYears <= 0) {
                    calculatedPayoff = combinedPrincipal;
                } else {
                    calculatedPayoff = combinedPrincipal * Math.pow(1 + annualRate, timeInYears);
                }

                const minimumReturn = combinedPrincipal * 1.10;
                results.totalPayoff = Math.max(calculatedPayoff, minimumReturn);
                results.totalInterest = results.totalPayoff - combinedPrincipal;
                results.principal = combinedPrincipal; // For OH/KY, principal in display includes fee
                results.perDiemRate = 0; // No simple per-diem for compound interest

                // Populate periods for display (example intervals)
                const ohIntervals = [1, 6, 12, 18, 24, 30, 36];
                ohIntervals.forEach(months => {
                    const intervalEndDate = new Date(loanDate);
                    intervalEndDate.setMonth(loanDate.getMonth() + months);
                    const intervalDays = Math.max(0, Math.floor((intervalEndDate.getTime() - loanDate.getTime()) / msPerDay));
                    const intervalYears = intervalDays / 365.0;
                    let intervalPayoff = combinedPrincipal * Math.pow(1 + annualRate, intervalYears);
                    intervalPayoff = Math.max(intervalPayoff, minimumReturn);
                    results.periods.push({
                        period: `${months} month${months > 1 ? 's':''}`,
                        startDate: AppUtils.formatDateForInput(loanDate),
                        endDate: AppUtils.formatDateForInput(intervalEndDate),
                        startingBalance: combinedPrincipal, // Base for calculation
                        interest: intervalPayoff - combinedPrincipal, // Interest for this specific interval
                        dc: 0,
                        endingBalance: intervalPayoff,
                        additionalCharges: 0 // OH/KY additional charges handled below
                    });
                });
                 if (effectivePayoffDate < loanDate) results.totalPayoff = combinedPrincipal;
            }
            // --- End State-Specific Logic ---

            // Add additional charges (current + accumulated) to the final payoff
            // These do not compound and are added at the end.
            results.currentAdditionalCharge = parseFloat(loanDetails.additionalCharge) || 0;
            results.accumulatedAdditionalCharges = parseFloat(loanDetails.accumulated_additional_charges) || 0;
            results.additionalCharges = results.currentAdditionalCharge + results.accumulatedAdditionalCharges;

            if (!(actualPayoffOverride != null && (isLoanPaid || isLoanRefinanced))) {
                 results.totalPayoff += results.additionalCharges;
            }


            // If paid or refinanced with an override, use that amount.
            if (actualPayoffOverride != null && (isLoanPaid || isLoanRefinanced)) {
                results.totalPayoff = actualPayoffOverride;
                // If actual payoff is less than principal + fees, interest could be negative. Cap at 0.
                let baseAmount = results.principal;
                if (loanState === 'IL' || (loanState !== 'CO' && loanState !== 'TN' && loanState !== 'OH' && loanState !== 'KY' && !loanDetails.use_oh_style_calc)) baseAmount += results.ilAdminFeeCharged;
                else if (loanState === 'OH' || loanState === 'KY' || (loanState !== 'CO' && loanState !== 'IL' && loanState !== 'TN' && loanDetails.use_oh_style_calc)) baseAmount = results.principal; // results.principal already includes fee for OH/KY
                else if (loanState === 'TN') baseAmount += results.ilAdminFeeCharged; // Annual fees

                baseAmount += results.additionalCharges;
                results.totalInterest = Math.max(0, results.totalPayoff - baseAmount);
                results.totalDC = 0; // Assume DC is part of override if applicable
            }

            // Ensure per diem is zero if loan is closed or capped
            if (isLoanPaid || isLoanRefinanced || results.exceedsMaxPeriodCap) {
                results.perDiemRate = 0;
            }

            return results;
        }
    };

    console.log('calculatorLogic.js loaded');
})(window.AppUtils);
