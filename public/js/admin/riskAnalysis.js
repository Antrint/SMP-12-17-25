// Risk Analysis Tab Logic (Admin Only)

let agingAnalysisChartInstance = null;
let lossTrendChartInstance = null;
let riskByAmountChartInstance = null;
let geographicRiskChartInstance = null;

// Assumes `allLoans` is available.
// Assumes utility functions like `formatCurrency`, `formatPercent`, `createOptimizedChart`, `getCurrentTheme` are available.

/**
 * Main function to generate and display risk analysis.
 */
function generateRiskAnalysis() {
    const loansToAnalyze = (typeof allLoans !== 'undefined' && Array.isArray(allLoans)) ? allLoans : [];
    if (loansToAnalyze.length === 0) {
        if(typeof showMessage === 'function') showMessage("No loan data available for risk analysis.", "info");
        // Destroy charts if they exist
        if (agingAnalysisChartInstance) agingAnalysisChartInstance.destroy();
        if (lossTrendChartInstance) lossTrendChartInstance.destroy();
        if (riskByAmountChartInstance) riskByAmountChartInstance.destroy();
        if (geographicRiskChartInstance) geographicRiskChartInstance.destroy();
        // Reset KPIs
        document.getElementById('loansAtRisk').textContent = '0';
        document.getElementById('amountAtRisk').textContent = '$0.00';
        const lossRateEl = document.getElementById('lossRate'); // Ensure unique ID or specific selector
        if (lossRateEl) lossRateEl.textContent = '0.00%';
        const recoveryRateEl = document.getElementById('recoveryRate'); // Ensure unique ID
        if (recoveryRateEl) recoveryRateEl.textContent = '0.00%';
        return;
    }

    const currentDate = new Date();
    const riskMetrics = calculateRiskMetrics(loansToAnalyze, currentDate);

    // Update KPI display
    document.getElementById('loansAtRisk').textContent = riskMetrics.loansAtRisk;
    document.getElementById('amountAtRisk').textContent = formatCurrency(riskMetrics.amountAtRisk);
    const lossRateEl = document.getElementById('lossRate');
    if (lossRateEl) lossRateEl.textContent = formatPercent(riskMetrics.lossRate);
    const recoveryRateEl = document.getElementById('recoveryRate');
    if (recoveryRateEl) recoveryRateEl.textContent = formatPercent(riskMetrics.recoveryRate);

    generateRiskCharts(loansToAnalyze, riskMetrics);
}

/**
 * Calculates key risk metrics from a list of loans.
 * @param {Array} loans - Array of all loans.
 * @param {Date} currentDate - The current date for aging calculations.
 * @returns {object} Object containing calculated risk metrics.
 */
function calculateRiskMetrics(loans, currentDate) {
    let loansAtRiskCount = 0; // Loans older than 30 days, not closed
    let amountAtRiskSum = 0;  // Sum of loanAmount for loansAtRiskCount
    let totalLossesNet = 0;   // Sum of (payoffAtDefault - recoveredAmount) for defaulted loans
    let totalPrincipalOfDefaulted = 0;
    let totalRecoveredFromDefaults = 0;
    let activeLoansForLossRate = 0; // Count of loans that could potentially default (active or became default)

    loans.forEach(loan => {
        const principal = parseFloat(loan.loanAmount) || 0;
        const loanDate = new Date(loan.loanDate + "T00:00:00");
        const daysSinceLoan = Math.floor((currentDate - loanDate) / (1000 * 60 * 60 * 24));

        if (!loan.isPaid && !loan.isRefinanced) { // Consider only active or defaulted
            activeLoansForLossRate++;
            if (daysSinceLoan > 30 && !loan.isDefaulted) { // Arbitrary "at risk" definition: active & >30 days old
                loansAtRiskCount++;
                amountAtRiskSum += principal;
            }
        }

        if (loan.isDefaulted) {
            totalPrincipalOfDefaulted += principal;
            const recovered = parseFloat(loan.recoveredAmount) || 0;
            totalRecoveredFromDefaults += recovered;
            // Loss is principal minus recovered for defaulted loans for a simpler loss rate.
            // Or, more accurately, payoff at default date minus recovered.
            const payoffAtDefault = typeof calculateFullLoanDetails === 'function' ?
                calculateFullLoanDetails(loan, loan.defaultDate || currentDate.toISOString().split('T')[0], false, false, null, true, loan.defaultDate).totalPayoff : principal;
            totalLossesNet += (payoffAtDefault - recovered);
        }
    });

    // Loss Rate: Net losses from defaults / Total principal of loans that defaulted or are still active
    const lossRate = activeLoansForLossRate > 0 ? totalLossesNet / (totalPrincipalAllActiveOrDefaulted(loans, currentDate)) : 0;
    // Recovery Rate: Total recovered from defaults / Total payoff amount at default for those loans
    const totalDefaultedPayoffSum = loans.filter(l => l.isDefaulted).reduce((sum, l) => sum + (typeof calculateFullLoanDetails === 'function' ? calculateFullLoanDetails(l, l.defaultDate, false, false, null, true, l.defaultDate).totalPayoff : (parseFloat(l.loanAmount) || 0)), 0);
    const recoveryRate = totalDefaultedPayoffSum > 0 ? totalRecoveredFromDefaults / totalDefaultedPayoffSum : 0;


    return {
        loansAtRisk: loansAtRiskCount,
        amountAtRisk: amountAtRiskSum,
        lossRate: lossRate < 0 ? 0 : lossRate, // Loss rate shouldn't be negative
        recoveryRate: recoveryRate,
    };
}

function totalPrincipalAllActiveOrDefaulted(loans, currentDate){
    let total = 0;
    loans.forEach(loan => {
        if (!loan.isPaid && !loan.isRefinanced) {
            total += parseFloat(loan.loanAmount) || 0;
        }
    });
    return total;
}


/**
 * Generates and updates charts for the Risk Analysis tab.
 * @param {Array} loans - Array of all loans.
 * @param {object} riskMetrics - Calculated risk metrics.
 */
function generateRiskCharts(loans, riskMetrics) {
    const currentTheme = typeof getCurrentTheme === 'function' ? getCurrentTheme() : 'light';
    const chartTextColor = currentTheme === 'dark' ? '#cbd5e1' : '#6b7280';
    const chartGridColor = currentTheme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';
    const baseChartOptions = {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: chartTextColor, usePointStyle: true } } },
        scales: { x: { ticks: { color: chartTextColor }, grid: { color: chartGridColor } }, y: { ticks: { color: chartTextColor }, grid: { color: chartGridColor }, beginAtZero: true } }
    };
     const pieDoughnutOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: chartTextColor, usePointStyle: true }, position: 'bottom' } } };

    // Aging Analysis
    const agingData = calculateAgingAnalysis(loans);
    agingAnalysisChartInstance = createOptimizedChart('agingAnalysisChart', {
        type: 'bar',
        data: {
            labels: ['0-30 days', '31-60 days', '61-90 days', '91-180 days', '180+ days'],
            datasets: [{ label: 'Number of Active Loans by Age', data: [agingData.current, agingData.days30, agingData.days60, agingData.days90, agingData.days180], backgroundColor: ['#10b981', '#f59e0b', '#f97316', '#ef4444', '#7f1d1d'] }]
        },
        options: baseChartOptions
    });

    // Loss Trend Analysis
    const lossTrendData = calculateLossTrend(loans);
    lossTrendChartInstance = createOptimizedChart('lossTrendChart', {
        type: 'line',
        data: {
            labels: lossTrendData.labels,
            datasets: [{ label: 'Cumulative Net Losses ($)', data: lossTrendData.losses, borderColor: '#ef4444', tension: 0.1, fill: false }]
        },
        options: {...baseChartOptions, scales: {...baseChartOptions.scales, y: {...baseChartOptions.scales.y, ticks: {callback: (val) => formatCurrency(val)}}}}
    });

    // Risk by Loan Amount (Default Rate per Amount Bin)
    const riskByAmountData = calculateRiskByAmount(loans); // Corrected function name
    riskByAmountChartInstance = createOptimizedChart('riskByAmountChart', {
        type: 'bar',
        data: {
            labels: riskByAmountData.labels,
            datasets: [{ label: 'Default Rate (%) by Loan Amount', data: riskByAmountData.rates, backgroundColor: '#f97316' }]
        },
        options: {...baseChartOptions, scales: {...baseChartOptions.scales, y: {...baseChartOptions.scales.y, ticks: {callback: (val) => val.toFixed(1) + '%'}}}}
    });

    // Geographic Risk Distribution (Amount at Risk by State)
    const geoRiskData = calculateGeographicRisk(loans);
    geographicRiskChartInstance = createOptimizedChart('geographicRiskChart', {
        type: 'doughnut',
        data: {
            labels: Object.keys(geoRiskData),
            datasets: [{ data: Object.values(geoRiskData), backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#6366f1', '#f43f5e', '#0ea5e9'] }] // Added more colors
        },
        options: {...pieDoughnutOptions, plugins: {...pieDoughnutOptions.plugins, tooltip: {callbacks: {label: (c) => `${c.label}: ${formatCurrency(c.raw)}`}}}}
    });
}


// Helper functions for Risk Analysis charts
function calculateAgingAnalysis(loans) {
    const currentDate = new Date();
    const aging = { current: 0, days30: 0, days60: 0, days90: 0, days180: 0 };
    loans.forEach(loan => {
        if (!loan.isPaid && !loan.isRefinanced && !loan.isDefaulted) { // Only active loans
            const loanDate = new Date(loan.loanDate + "T00:00:00");
            const daysPast = Math.floor((currentDate - loanDate) / (1000 * 60 * 60 * 24));
            if (daysPast <= 30) aging.current++;
            else if (daysPast <= 60) aging.days30++;
            else if (daysPast <= 90) aging.days60++;
            else if (daysPast <= 180) aging.days90++;
            else aging.days180++;
        }
    });
    return aging;
}

function calculateLossTrend(loans) {
    const monthlyLosses = {};
    const sortedDefaultedLoans = loans.filter(l => l.isDefaulted).sort((a,b) => new Date(a.defaultDate) - new Date(b.defaultDate));

    sortedDefaultedLoans.forEach(loan => {
        if (loan.defaultDate) {
            const defaultDate = new Date(loan.defaultDate + "T00:00:00");
            const monthKey = `${defaultDate.getFullYear()}-${(defaultDate.getMonth() + 1).toString().padStart(2, '0')}`;
            const principal = parseFloat(loan.loanAmount) || 0;
            const recovered = parseFloat(loan.recoveredAmount) || 0;
            const payoffAtDefault = typeof calculateFullLoanDetails === 'function' ?
                calculateFullLoanDetails(loan, loan.defaultDate, false, false, null, true, loan.defaultDate).totalPayoff : principal;
            const netLoss = payoffAtDefault - recovered;

            monthlyLosses[monthKey] = (monthlyLosses[monthKey] || 0) + (netLoss > 0 ? netLoss : 0);
        }
    });
    const labels = Object.keys(monthlyLosses).sort();
    let cumulative = 0;
    const losses = labels.map(month => {
        cumulative += monthlyLosses[month];
        return cumulative;
    });
    return { labels, losses };
}

function calculateRiskByAmount(loans) { // Corrected name
    const amountBins = {
        '<$500': { total: 0, defaulted: 0 }, '$500-1K': { total: 0, defaulted: 0 },
        '$1K-2K': { total: 0, defaulted: 0 }, '$2K-3K': { total: 0, defaulted: 0 },
        '$3K-5K': { total: 0, defaulted: 0 }, '>$5K': { total: 0, defaulted: 0 }
    };
    loans.forEach(loan => {
        const amount = parseFloat(loan.loanAmount) || 0;
        let bin;
        if (amount < 500) bin = '<$500';
        else if (amount <= 1000) bin = '$500-1K';
        else if (amount <= 2000) bin = '$1K-2K';
        else if (amount <= 3000) bin = '$2K-$3K';
        else if (amount <= 5000) bin = '$3K-$5K';
        else bin = '>$5K';

        amountBins[bin].total++;
        if (loan.isDefaulted) {
            amountBins[bin].defaulted++;
        }
    });
    const labels = Object.keys(amountBins);
    const rates = labels.map(label => amountBins[label].total > 0 ? (amountBins[label].defaulted / amountBins[label].total * 100) : 0);
    return { labels, rates };
}

function calculateGeographicRisk(loans) {
    const stateRiskAmount = {}; // Sum of loanAmount for active, at-risk loans by state
    const currentDate = new Date();
    loans.forEach(loan => {
        if (!loan.isPaid && !loan.isRefinanced && !loan.isDefaulted) {
            const loanDate = new Date(loan.loanDate + "T00:00:00");
            const daysSinceLoan = Math.floor((currentDate - loanDate) / (1000 * 60 * 60 * 24));
            if (daysSinceLoan > 30) { // Considered "at risk" if active and > 30 days old
                stateRiskAmount[loan.state] = (stateRiskAmount[loan.state] || 0) + (parseFloat(loan.loanAmount) || 0);
            }
        }
    });
    return stateRiskAmount;
}

// Initialize this tab if/when it becomes active
document.addEventListener('DOMContentLoaded', () => {
    // generateRiskAnalysis(); // Call this when tab becomes active or data is ready
});
