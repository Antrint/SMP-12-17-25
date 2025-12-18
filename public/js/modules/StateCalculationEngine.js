/**
 * State Calculation Engine Module
 * Handles loan calculations for different states (CO, IL, TN, OH, KY)
 */

// Constants and Configuration
export const STATE_DEFAULTS = {
    CO: {
        usesMonthlyRate: true,
        maxPeriods: 7,
        periodLengthMonths: 6
    },
    IL: {
        interestRate: 0.18,
        adminFeePercentage: 0.15,
        maxPeriods: 7,
        periodLengthMonths: 6,
        supportsSimpleInterest: true,
        supportsAnnualCompound: true
    },
    TN: {
        interestRate: 0.18,
        annualFeeRate: 0.10,
        maxPeriods: 6,
        periodLengthMonths: 6
    },
    OH: {
        annualRate: 0.45,
        processingFee: 100,
        minimumReturnRate: 0.10,
        usesAnnualCompound: true
    },
    KY: {
        annualRate: 0.45,
        processingFee: 100,
        minimumReturnRate: 0.10,
        usesAnnualCompound: true
    },
    IN: {
        annualRate: 0.39,
        processingFee: 100,
        minimumReturnRate: 0.10,
        usesAnnualCompound: true
    }
};

export const CALCULATION_CONSTANTS = {
    MS_PER_DAY: 864e5,
    DAYS_PER_YEAR: 365,
    MAX_PERIOD_MONTHS: 42
};

// Utility Functions
export function formatCurrency(value) {
    if (value == null || isNaN(parseFloat(value))) return '$0.00';
    const num = parseFloat(value);
    const isNegative = num < 0;
    const absNum = Math.abs(num);
    const formatted = absNum.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return isNegative ? '-$' + formatted : '$' + formatted;
}

export function formatPercent(value) {
    return (value != null && !isNaN(parseFloat(value))) ? 
        (parseFloat(value) * 100).toFixed(2) + '%' : '0.00%';
}

export function unformatCurrency(value) {
    if (!value || value === '') return '';
    return value.toString().replace(/[^0-9.-]/g, '');
}

// Colorado-specific Calculation Functions
export function calculateTieredInterestClient(amount) {
    let interest = 0;
    if (amount <= 0) return 0;
    
    // Tier 1: 0-1000 at 36%
    if (amount > 0) interest += Math.min(amount, 1000) * 0.36;
    
    // Tier 2: 1001-3000 at 21%
    if (amount > 1000) interest += Math.min(amount - 1000, 2000) * 0.21;
    
    // Tier 3: 3001+ at 15%
    if (amount > 3000) interest += (amount - 3000) * 0.15;
    
    return interest;
}

export function calculateFullPeriodClient(loanAmount, monthlyRate) {
    if (monthlyRate === 0 || loanAmount === 0) {
        return {
            schedule: [],
            totalInterest: 0,
            totalDC: 0,
            totalAmount: 0,
            payment: loanAmount > 0 ? loanAmount / 6 : 0
        };
    }
    
    const payment = loanAmount * monthlyRate * Math.pow(1 + monthlyRate, 6) / 
                   (Math.pow(1 + monthlyRate, 6) - 1);
    
    let balance = loanAmount;
    const schedule = [];
    let totalInterest = 0;
    let totalDC = 0;
    
    for (let month = 1; month <= 6; month++) {
        const interestPayment = balance * monthlyRate;
        const principalPayment = payment - interestPayment;
        const dcCharge = month > 1 && payment > 0 && monthlyRate > 0 ? 
                        payment * monthlyRate * (month - 1) : 0;
        
        schedule.push({
            month: month,
            interest: interestPayment,
            principal: principalPayment,
            dc: dcCharge,
            totalFinanceChargeForMonth: interestPayment + dcCharge
        });
        
        totalInterest += interestPayment;
        totalDC += dcCharge;
        balance -= principalPayment;
    }
    
    return {
        schedule: schedule,
        totalInterest: totalInterest,
        totalDC: totalDC,
        totalAmount: totalInterest + totalDC,
        payment: payment
    };
}

export function calculatePartialPeriodClient(loanAmount, monthlyRate, periodStartDate, periodEndTargetDate, includePerDiem = false) {
    const fullPeriod = calculateFullPeriodClient(loanAmount, monthlyRate);
    const monthlySchedule = fullPeriod.schedule;
    
    let totalInterestAndDC = 0;
    let totalInterest = 0;
    let totalDC = 0;
    let perDiemRate = 0;
    
    const msPerDay = CALCULATION_CONSTANTS.MS_PER_DAY;
    const monthBoundaries = [];
    
    // Calculate month boundaries
    for (let i = 0; i <= 6; i++) {
        const boundary = new Date(periodStartDate);
        boundary.setMonth(periodStartDate.getMonth() + i);
        
        // Handle end-of-month adjustments
        if (boundary.getDate() !== periodStartDate.getDate() && i > 0 && periodStartDate.getDate() > 28) {
            const temp = new Date(periodStartDate);
            temp.setMonth(periodStartDate.getMonth() + i + 1);
            temp.setDate(0);
            boundary.setTime(temp.getTime());
        }
        monthBoundaries.push(boundary);
    }
    
    // Calculate charges for each month up to payoff date
    for (let i = 0; i < 6; i++) {
        const monthStartBoundary = monthBoundaries[i];
        const monthEndBoundary = monthBoundaries[i + 1];
        
        if (periodEndTargetDate < monthStartBoundary) break;
        
        const scheduleFinanceCharge = monthlySchedule[i].totalFinanceChargeForMonth;
        const scheduleInterest = monthlySchedule[i].interest;
        const scheduleDC = monthlySchedule[i].dc;
        
        if (periodEndTargetDate >= monthEndBoundary) {
            // Full month
            totalInterestAndDC += scheduleFinanceCharge;
            totalInterest += scheduleInterest;
            totalDC += scheduleDC;
        } else {
            // Partial month
            const daysInMonth = Math.max(1, Math.floor((monthEndBoundary.getTime() - monthStartBoundary.getTime()) / msPerDay));
            const dailyFinanceRate = daysInMonth > 0 ? scheduleFinanceCharge / daysInMonth : 0;
            const dailyInterestRate = daysInMonth > 0 ? scheduleInterest / daysInMonth : 0;
            const dailyDCRate = daysInMonth > 0 ? scheduleDC / daysInMonth : 0;
            
            const daysToPayoff = Math.max(0, Math.floor((periodEndTargetDate.getTime() - monthStartBoundary.getTime()) / msPerDay));
            
            if (daysToPayoff > 0) {
                totalInterestAndDC += dailyFinanceRate * daysToPayoff;
                totalInterest += dailyInterestRate * daysToPayoff;
                totalDC += dailyDCRate * daysToPayoff;
            }
            
            if (includePerDiem) perDiemRate = dailyFinanceRate;
            break;
        }
    }
    
    return {
        totalInterestAndDC: totalInterestAndDC,
        totalInterest: totalInterest,
        totalDC: totalDC,
        perDiem: perDiemRate
    };
}

// Illinois Calculation Functions
function calculateIllinoisStandard(principal, adminFee, loanDate, payoffDate, interestRate = 0.18) {
    const baseForInterest = principal + adminFee;
    const interestPerSixMonthPeriod = baseForInterest * interestRate;
    
    let periodsPassedCount = 0;
    let tempIterationDate = new Date(loanDate);
    const maxPeriodEndDateCap = new Date(loanDate);
    maxPeriodEndDateCap.setMonth(maxPeriodEndDateCap.getMonth() + 42);
    
    while (tempIterationDate <= payoffDate && periodsPassedCount < 7 && tempIterationDate < maxPeriodEndDateCap) {
        periodsPassedCount++;
        tempIterationDate.setMonth(tempIterationDate.getMonth() + 6);
        
        // Adjust for month-end issues
        if (tempIterationDate.getDate() !== loanDate.getDate() && periodsPassedCount > 0 && loanDate.getDate() > 28) {
            const tempAdjust = new Date(loanDate);
            tempAdjust.setMonth(loanDate.getMonth() + (periodsPassedCount * 6) + 1);
            tempAdjust.setDate(0);
            if (tempIterationDate > tempAdjust) tempIterationDate = tempAdjust;
        }
    }
    
    const totalInterest = periodsPassedCount * interestPerSixMonthPeriod;
    const periods = [];
    
    for (let i = 1; i <= 7; i++) {
        const pStartDate = new Date(loanDate);
        pStartDate.setMonth(loanDate.getMonth() + (i-1) * 6);
        
        const pEndDate = new Date(loanDate);
        pEndDate.setMonth(loanDate.getMonth() + i * 6);
        pEndDate.setDate(pEndDate.getDate() - 1);
        
        periods.push({
            period: i,
            startDate: pStartDate.toLocaleDateString(),
            endDate: pEndDate.toLocaleDateString(),
            startingBalance: baseForInterest,
            interest: interestPerSixMonthPeriod,
            dc: 0,
            endingBalance: baseForInterest + (i * interestPerSixMonthPeriod),
            cumulativeInterest: i * interestPerSixMonthPeriod,
            cumulativeDC: 0
        });
    }
    
    return {
        totalInterest: totalInterest,
        periods: periods,
        numberofPeriods: periodsPassedCount,
        perDiemRate: 0
    };
}

function calculateIllinoisSimpleInterest(principal, adminFee, loanDate, payoffDate, rate = 0.36) {
    const totalDays = Math.floor((payoffDate.getTime() - loanDate.getTime()) / (24 * 60 * 60 * 1000));
    const interestDays = Math.max(0, totalDays);
    const exactYears = interestDays / 365;
    
    const simpleInterest = principal * rate * exactYears;
    
    return {
        totalInterest: simpleInterest,
        periods: [{
            period: 1,
            startDate: loanDate.toLocaleDateString(),
            endDate: payoffDate.toLocaleDateString(),
            startingBalance: principal + adminFee,
            interest: simpleInterest,
            dc: 0,
            endingBalance: principal + adminFee + simpleInterest,
            cumulativeInterest: simpleInterest,
            cumulativeDC: 0
        }],
        numberofPeriods: Math.ceil(exactYears),
        perDiemRate: (principal * rate) / 365.25
    };
}

function calculateIllinoisAnnualCompound(principal, adminFee, loanDate, payoffDate, rate = 0.36) {
    const baseAmount = principal + adminFee;
    
    // Calculate complete years and fractional year using anniversary logic
    const loanDay = loanDate.getDate();
    const loanMonth = loanDate.getMonth();
    const payoffDay = payoffDate.getDate();
    const payoffMonth = payoffDate.getMonth();
    
    let completeYears = payoffDate.getFullYear() - loanDate.getFullYear();
    let fractionalYear = 0;
    
    if (payoffMonth < loanMonth || (payoffMonth === loanMonth && payoffDay < loanDay)) {
        completeYears--;
        const lastAnniversary = new Date(loanDate);
        lastAnniversary.setFullYear(lastAnniversary.getFullYear() + completeYears);
        const daysIntoYear = Math.floor((payoffDate.getTime() - lastAnniversary.getTime()) / (24 * 60 * 60 * 1000));
        const interestDaysIntoYear = Math.max(0, daysIntoYear);
        fractionalYear = interestDaysIntoYear / 365;
    } else if (payoffMonth > loanMonth || (payoffMonth === loanMonth && payoffDay > loanDay)) {
        const thisAnniversary = new Date(loanDate);
        thisAnniversary.setFullYear(thisAnniversary.getFullYear() + completeYears);
        const daysPastAnniversary = Math.floor((payoffDate.getTime() - thisAnniversary.getTime()) / (24 * 60 * 60 * 1000));
        const interestDaysPastAnniversary = Math.max(0, daysPastAnniversary);
        fractionalYear = interestDaysPastAnniversary / 365;
    }
    
    const exactYears = completeYears + fractionalYear;
    
    // Compound annually for complete years
    let compoundAmount = baseAmount * Math.pow(1 + rate, completeYears);
    
    // Add simple interest for fractional year
    if (fractionalYear > 0) {
        compoundAmount = compoundAmount * (1 + (rate * fractionalYear));
    }
    
    const compoundInterest = compoundAmount - baseAmount;
    
    // Generate annual periods
    const periods = [];
    const numYears = Math.min(Math.ceil(exactYears), 7);
    
    for (let i = 1; i <= numYears; i++) {
        const periodStartDate = new Date(loanDate);
        periodStartDate.setFullYear(periodStartDate.getFullYear() + (i - 1));
        
        const periodEndDate = new Date(loanDate);
        periodEndDate.setFullYear(periodEndDate.getFullYear() + i);
        periodEndDate.setDate(periodEndDate.getDate() - 1);
        
        let newBalance;
        if (i <= completeYears) {
            newBalance = baseAmount * Math.pow(1 + rate, i);
        } else {
            newBalance = baseAmount * Math.pow(1 + rate, completeYears);
            if (fractionalYear > 0) {
                newBalance = newBalance * (1 + (rate * fractionalYear));
            }
        }
        
        const currentBalance = i === 1 ? baseAmount : baseAmount * Math.pow(1 + rate, i - 1);
        const periodInterest = newBalance - currentBalance;
        
        periods.push({
            period: i,
            startDate: periodStartDate.toLocaleDateString(),
            endDate: periodEndDate.toLocaleDateString(),
            startingBalance: currentBalance,
            interest: periodInterest,
            dc: 0,
            endingBalance: newBalance,
            cumulativeInterest: newBalance - baseAmount,
            cumulativeDC: 0
        });
    }
    
    return {
        totalInterest: compoundInterest,
        periods: periods,
        numberofPeriods: Math.ceil(exactYears),
        perDiemRate: compoundInterest / Math.floor((payoffDate.getTime() - loanDate.getTime()) / (24 * 60 * 60 * 1000))
    };
}

// Tennessee Calculation Functions
function calculateTennessee(principal, loanDate, payoffDate, interestRate = 0.18, annualFeeRate = 0.10) {
    // Calculate number of 6-month periods (max 6 periods = 36 months)
    let periodsPassedCount = 0;
    let tempIterationDate = new Date(loanDate);
    
    while (tempIterationDate <= payoffDate && periodsPassedCount < 6) {
        periodsPassedCount++;
        tempIterationDate.setMonth(tempIterationDate.getMonth() + 6);
        
        if (tempIterationDate.getDate() !== loanDate.getDate() && periodsPassedCount > 0 && loanDate.getDate() > 28) {
            const tempAdjust = new Date(loanDate);
            tempAdjust.setMonth(loanDate.getMonth() + (periodsPassedCount * 6) + 1);
            tempAdjust.setDate(0);
            if (tempIterationDate > tempAdjust) tempIterationDate = tempAdjust;
        }
    }
    
    // Calculate annual fees
    let totalAnnualFees = 0;
    if (annualFeeRate > 0) {
        // Year 1 fee at beginning
        totalAnnualFees += principal * annualFeeRate;
        
        // Year 2 fee at 12 months
        const year2Start = new Date(loanDate);
        year2Start.setFullYear(loanDate.getFullYear() + 1);
        if (payoffDate >= year2Start) {
            totalAnnualFees += principal * annualFeeRate;
        }
        
        // Year 3 fee at 24 months
        const year3Start = new Date(loanDate);
        year3Start.setFullYear(loanDate.getFullYear() + 2);
        if (payoffDate >= year3Start) {
            totalAnnualFees += principal * annualFeeRate;
        }
    }
    
    const totalInterest = principal * interestRate * periodsPassedCount;
    
    // Build periods array
    const periods = [];
    for (let i = 1; i <= 6; i++) {
        const pStartDate = new Date(loanDate);
        pStartDate.setMonth(loanDate.getMonth() + (i-1) * 6);
        
        const pEndDate = new Date(loanDate);
        pEndDate.setMonth(loanDate.getMonth() + i * 6);
        pEndDate.setDate(pEndDate.getDate() - 1);
        
        const cumulativeInterest = i <= periodsPassedCount ? principal * interestRate * i : principal * interestRate * periodsPassedCount;
        
        // Calculate annual fees accrued by this period
        let feesAccruedByPeriod = 0;
        if (annualFeeRate > 0) {
            feesAccruedByPeriod += principal * annualFeeRate; // Year 1 fee
            if (i >= 3) feesAccruedByPeriod += principal * annualFeeRate; // Year 2 fee
            if (i >= 5) feesAccruedByPeriod += principal * annualFeeRate; // Year 3 fee
        }
        
        const endingBalance = principal + cumulativeInterest + feesAccruedByPeriod;
        
        periods.push({
            period: i,
            startDate: pStartDate.toLocaleDateString(),
            endDate: pEndDate.toLocaleDateString(),
            startingBalance: principal,
            interest: cumulativeInterest,
            dc: 0,
            annualFees: feesAccruedByPeriod,
            endingBalance: endingBalance,
            cumulativeInterest: cumulativeInterest,
            cumulativeDC: 0
        });
    }
    
    return {
        totalInterest: totalInterest,
        totalAnnualFees: totalAnnualFees,
        periods: periods,
        numberofPeriods: periodsPassedCount,
        perDiemRate: 0
    };
}

// Ohio/Kentucky Calculation Functions
function calculateOhioKentucky(principal, loanDate, payoffDate, annualRate = 0.45, processingFee = 100, minimumReturnRate = 0.10) {
    const combinedPrincipal = principal + processingFee;
    
    // Calculate time in years using anniversary date logic
    const loanDay = loanDate.getDate();
    const loanMonth = loanDate.getMonth();
    const payoffDay = payoffDate.getDate();
    const payoffMonth = payoffDate.getMonth();
    
    let completeYears = payoffDate.getFullYear() - loanDate.getFullYear();
    let fractionalYear = 0;
    
    if (payoffMonth < loanMonth || (payoffMonth === loanMonth && payoffDay < loanDay)) {
        completeYears--;
        const lastAnniversary = new Date(loanDate);
        lastAnniversary.setFullYear(lastAnniversary.getFullYear() + completeYears);
        const daysIntoYear = Math.floor((payoffDate.getTime() - lastAnniversary.getTime()) / (24 * 60 * 60 * 1000));
        fractionalYear = (daysIntoYear + 1) / 365;
    } else if (payoffMonth > loanMonth || (payoffMonth === loanMonth && payoffDay > loanDay)) {
        const thisAnniversary = new Date(loanDate);
        thisAnniversary.setFullYear(thisAnniversary.getFullYear() + completeYears);
        const daysPastAnniversary = Math.floor((payoffDate.getTime() - thisAnniversary.getTime()) / (24 * 60 * 60 * 1000));
        fractionalYear = (daysPastAnniversary + 1) / 365;
    }
    
    const timeInYears = completeYears + fractionalYear;
    
    // Calculate compound interest
    let totalPayoff;
    if (timeInYears < 1) {
        const simpleInterest = combinedPrincipal * annualRate * timeInYears;
        totalPayoff = combinedPrincipal + simpleInterest;
    } else {
        const fullYears = Math.floor(timeInYears);
        const partialYear = timeInYears - fullYears;
        
        let amount = combinedPrincipal * Math.pow(1 + annualRate, fullYears);
        
        if (partialYear > 0) {
            const partialInterest = amount * annualRate * partialYear;
            amount += partialInterest;
        }
        
        totalPayoff = amount;
    }
    
    // Apply minimum return rule
    const minimumReturn = combinedPrincipal * (1 + minimumReturnRate);
    if (totalPayoff < minimumReturn) {
        totalPayoff = minimumReturn;
    }
    
    const fundingCharge = totalPayoff - combinedPrincipal;
    
    // Generate periods for display (1, 6, 12, 18, 24, 30, 36 months)
    const monthsToShow = [1, 6, 12, 18, 24, 30, 36];
    const periods = [];
    
    monthsToShow.forEach((months, index) => {
        const periodEndDate = new Date(loanDate);
        periodEndDate.setMonth(loanDate.getMonth() + months);
        
        // Calculate period values using the same logic
        let periodPayoff = combinedPrincipal;
        const periodYears = months / 12;
        
        if (periodYears < 1) {
            const simpleInterest = combinedPrincipal * annualRate * periodYears;
            periodPayoff = combinedPrincipal + simpleInterest;
        } else {
            const fullYears = Math.floor(periodYears);
            const partialYear = periodYears - fullYears;
            
            let amount = combinedPrincipal * Math.pow(1 + annualRate, fullYears);
            
            if (partialYear > 0) {
                const partialInterest = amount * annualRate * partialYear;
                amount += partialInterest;
            }
            
            periodPayoff = amount;
        }
        
        const minimumReturn = combinedPrincipal * (1 + minimumReturnRate);
        if (periodPayoff < minimumReturn) {
            periodPayoff = minimumReturn;
        }
        
        const periodInterest = periodPayoff - combinedPrincipal;
        
        periods.push({
            period: index + 1,
            months: months,
            startDate: loanDate.toLocaleDateString(),
            endDate: periodEndDate.toLocaleDateString(),
            startingBalance: combinedPrincipal,
            interest: periodInterest,
            dc: 0,
            endingBalance: periodPayoff,
            cumulativeInterest: periodInterest,
            cumulativeDC: 0
        });
    });
    
    return {
        totalInterest: fundingCharge,
        periods: periods,
        numberofPeriods: 0,
        perDiemRate: 0,
        processingFee: processingFee
    };
}

// Main Calculation Engine
export function calculateFullLoanDetails(loanDetailsObj, payoffDateInput, isLoanPaid, isLoanRefinanced, actualPayoffOverride, isForTableCalc = false, dateClosedInput = null) {
    console.log(`DEBUG: StateCalculationEngine.calculateFullLoanDetails called for state: ${loanDetailsObj?.state}, isForTableCalc: ${isForTableCalc}, additionalCharge: ${loanDetailsObj?.additionalCharge}`);
    const loanState = loanDetailsObj.state || 'CO';
    let results = {
        principal: 0,
        totalInterest: 0,
        totalDC: 0,
        totalPayoff: 0,
        periods: [],
        numberofPeriods: 0,
        perDiemRate: 0,
        isPaid: isLoanPaid,
        isRefinanced: isLoanRefinanced,
        actualPayoffOverride: actualPayoffOverride,
        dateClosed: dateClosedInput,
        finalBalanceAtEndOfInterestCalc: 0,
        exceedsMaxPeriodCap: false,
        totalDays: 0,
        apr: 0,
        monthlyRate: 0,
        dailyRate: 0,
        ilAdminFeeCharged: 0
    };
    
    results.principal = parseFloat(loanDetailsObj.loanAmount);
    if (isNaN(results.principal) || results.principal <= 0 || !loanDetailsObj.loanDate || !payoffDateInput) {
        return results;
    }
    
    const loanDate = new Date(loanDetailsObj.loanDate + 'T00:00:00');
    let effectivePayoffDateStr = payoffDateInput;
    
    if (isLoanPaid && dateClosedInput) effectivePayoffDateStr = dateClosedInput;
    else if (isLoanRefinanced && dateClosedInput) effectivePayoffDateStr = dateClosedInput;
    
    const effectivePayoffDate = new Date(effectivePayoffDateStr + 'T00:00:00');
    
    if (isNaN(loanDate.getTime()) || isNaN(effectivePayoffDate.getTime())) {
        return results;
    }
    
    results.totalDays = Math.max(0, Math.floor((effectivePayoffDate.getTime() - loanDate.getTime()) / CALCULATION_CONSTANTS.MS_PER_DAY));
    
    const maxPeriodEndDateCap = new Date(loanDate);
    maxPeriodEndDateCap.setMonth(maxPeriodEndDateCap.getMonth() + CALCULATION_CONSTANTS.MAX_PERIOD_MONTHS);
    results.exceedsMaxPeriodCap = effectivePayoffDate > maxPeriodEndDateCap;
    
    // State-specific calculations
    switch (loanState) {
        case 'IL': {
            results.ilAdminFeeCharged = parseFloat(loanDetailsObj.il_admin_fee) || 0;
            const useSimpleInterest = loanDetailsObj.il_use_simple_interest || false;
            const useAnnualCompound = loanDetailsObj.il_use_annual_compound || false;
            
            let calcResult;
            if (useSimpleInterest) {
                const simpleInterestRate = parseFloat(loanDetailsObj.il_simple_interest_rate) || 0.36;
                calcResult = calculateIllinoisSimpleInterest(results.principal, results.ilAdminFeeCharged, loanDate, effectivePayoffDate, simpleInterestRate);
            } else if (useAnnualCompound) {
                const annualRate = parseFloat(loanDetailsObj.il_annual_compound_rate) || 0.36;
                calcResult = calculateIllinoisAnnualCompound(results.principal, results.ilAdminFeeCharged, loanDate, effectivePayoffDate, annualRate);
            } else {
                const ilInterestRatePerPeriod = parseFloat(loanDetailsObj.il_interest_rate) || 0.18;
                calcResult = calculateIllinoisStandard(results.principal, results.ilAdminFeeCharged, loanDate, effectivePayoffDate, ilInterestRatePerPeriod);
            }
            
            results.totalInterest = calcResult.totalInterest;
            results.totalPayoff = results.principal + results.ilAdminFeeCharged + calcResult.totalInterest;
            results.periods = calcResult.periods;
            results.numberofPeriods = calcResult.numberofPeriods;
            results.perDiemRate = calcResult.perDiemRate;
            break;
        }
        
        case 'TN': {
            const tnInterestRatePerPeriod = parseFloat(loanDetailsObj.tn_interest_rate) || 0.18;
            const tnAnnualFeeRate = (parseFloat(loanDetailsObj.tn_annual_fee_rate) || 10) / 100;
            
            const calcResult = calculateTennessee(results.principal, loanDate, effectivePayoffDate, tnInterestRatePerPeriod, tnAnnualFeeRate);
            
            results.totalInterest = calcResult.totalInterest;
            results.totalPayoff = results.principal + calcResult.totalAnnualFees + calcResult.totalInterest;
            results.periods = calcResult.periods;
            results.numberofPeriods = calcResult.numberofPeriods;
            results.perDiemRate = calcResult.perDiemRate;
            results.ilAdminFeeCharged = calcResult.totalAnnualFees; // Store annual fees for display
            break;
        }
        
        case 'OH':
        case 'KY':
        case 'IN': {
            // Determine which fields to read based on state
            const isKY = loanDetailsObj.state === 'KY';
            const isIN = loanDetailsObj.state === 'IN';
            let rateField, feeField, defaultRate;

            if (isIN) {
                rateField = 'in_annual_interest_rate';
                feeField = 'in_processing_fee';
                defaultRate = 39; // Indiana default 39%
            } else if (isKY) {
                rateField = 'ky_annual_interest_rate';
                feeField = 'ky_processing_fee';
                defaultRate = 45; // Kentucky default 45%
            } else {
                rateField = 'oh_annual_interest_rate';
                feeField = 'oh_processing_fee';
                defaultRate = 45; // Ohio default 45%
            }

            let annualRate = parseFloat(loanDetailsObj[rateField]);
            if (isNaN(annualRate) || annualRate === 0) {
                annualRate = defaultRate;
            }
            annualRate = annualRate / 100;

            let processingFee = parseFloat(loanDetailsObj[feeField]);
            if (isNaN(processingFee)) {
                processingFee = 100; // Default $100
            }

            const calcResult = calculateOhioKentucky(results.principal, loanDate, effectivePayoffDate, annualRate, processingFee, 0.10);
            
            results.principal = results.principal + processingFee; // Include processing fee in principal display
            results.totalInterest = calcResult.totalInterest;
            results.totalPayoff = results.principal + calcResult.totalInterest;
            results.periods = calcResult.periods;
            results.numberofPeriods = calcResult.numberofPeriods;
            results.perDiemRate = calcResult.perDiemRate;
            results.ilAdminFeeCharged = processingFee; // Store processing fee for display
            break;
        }
        
        case 'CO':
        default: {
            // Colorado calculation using existing logic
            const monthlyRate = parseFloat(loanDetailsObj.monthlyRate) || 0;
            
            if (monthlyRate > 0) {
                const partialResult = calculatePartialPeriodClient(results.principal, monthlyRate, loanDate, effectivePayoffDate, true);
                results.totalInterest = partialResult.totalInterest;
                results.totalDC = partialResult.totalDC;
                results.totalPayoff = results.principal + partialResult.totalInterestAndDC;
                results.perDiemRate = partialResult.perDiem;
            } else {
                // Fallback for CO without monthly rate
                results.totalPayoff = results.principal;
            }
            break;
        }
    }
    
    // Handle additional charges
    if (loanDetailsObj.additionalCharge) {
        const additionalCharge = parseFloat(loanDetailsObj.additionalCharge) || 0;
        results.totalPayoff += additionalCharge;
    }
    
    // Handle actual payoff override
    if (actualPayoffOverride && !isNaN(parseFloat(actualPayoffOverride))) {
        results.totalPayoff = parseFloat(actualPayoffOverride);
    }
    
    // Handle early payoff (before loan date)
    if (effectivePayoffDate < loanDate) {
        results.totalPayoff = results.principal + (results.ilAdminFeeCharged || 0);
        results.totalInterest = 0;
        results.totalDC = 0;
    }
    
    return results;
}

// Export as default for easy importing
export default {
    calculateFullLoanDetails,
    formatCurrency,
    formatPercent,
    unformatCurrency,
    calculateTieredInterestClient,
    calculateFullPeriodClient,
    calculatePartialPeriodClient,
    STATE_DEFAULTS,
    CALCULATION_CONSTANTS
};