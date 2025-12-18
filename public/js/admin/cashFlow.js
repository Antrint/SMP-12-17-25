// Cash Flow Forecasting Tab Logic (Admin Only)

let dailyCashFlowChartInstance = null;
let cumulativeCashChartInstance = null;
let cashFlowByStateChartInstance = null;
let collectionProbabilityChartInstance = null;

// Assumes `allLoans` is available.
// Assumes utility functions are available.

/**
 * Updates the cash flow forecast display based on the selected timeframe.
 */
function updateCashFlowForecast() {
    generateCashFlowReport(); // Re-generate report when timeframe changes
}

/**
 * Main function to generate and display the cash flow forecast report.
 */
function generateCashFlowReport() {
    const loansToAnalyze = (typeof allLoans !== 'undefined' && Array.isArray(allLoans)) ? allLoans : [];
    if (loansToAnalyze.length === 0) {
        if(typeof showMessage === 'function') showMessage("No loan data available for cash flow forecasting.", "info");
        // Destroy charts
        if(dailyCashFlowChartInstance) dailyCashFlowChartInstance.destroy();
        if(cumulativeCashChartInstance) cumulativeCashChartInstance.destroy();
        if(cashFlowByStateChartInstance) cashFlowByStateChartInstance.destroy();
        if(collectionProbabilityChartInstance) collectionProbabilityChartInstance.destroy();
        // Reset KPIs
        document.getElementById('expectedInflows').textContent = '$0.00';
        document.getElementById('projectedCollections').textContent = '$0.00';
        document.getElementById('cashFlowAtRisk').textContent = '$0.00';
        document.getElementById('netCashPosition').textContent = '$0.00';
        const tableBody = document.getElementById('cashFlowTableBody');
        if(tableBody) tableBody.innerHTML = '<tr><td colspan="6" class="text-center p-4 dark:text-slate-300">Select timeframe and run report.</td></tr>';
        return;
    }

    const timeframeSelect = document.getElementById('cashFlowTimeframe');
    const days = timeframeSelect ? parseInt(timeframeSelect.value) : 90; // Default to 90 days

    const forecast = calculateCashFlowForecast(loansToAnalyze, days);

    // Update summary KPIs
    document.getElementById('expectedInflows').textContent = formatCurrency(forecast.expectedInflows);
    document.getElementById('projectedCollections').textContent = formatCurrency(forecast.projectedCollections);
    document.getElementById('cashFlowAtRisk').textContent = formatCurrency(forecast.atRiskAmount); // Corrected from forecast.atRisk
    document.getElementById('netCashPosition').textContent = formatCurrency(forecast.projectedCollections - forecast.atRiskAmount); // Net position

    updateCashFlowTable(forecast.periods);
    generateCashFlowCharts(forecast);

    if(typeof showMessage === 'function') showMessage("Cash flow forecast generated.", "success");
}

/**
 * Calculates cash flow forecast data.
 * @param {Array} loans - Array of all loans.
 * @param {number} days - Number of days to forecast.
 * @returns {object} Forecast data including daily flows, summaries, and period breakdowns.
 */
function calculateCashFlowForecast(loans, days) {
    const currentDate = new Date();
    const forecast = {
        expectedInflows: 0,      // Sum of current payoffs of active loans projected to close in timeframe
        projectedCollections: 0, // Sum of (payoff * probability) for those loans
        atRiskAmount: 0,         // Sum of payoffs for loans with low collection probability
        dailyFlows: {},          // { 'YYYY-MM-DD': projectedAmount }
        byState: {},             // { 'State': projectedAmount }
        periods: [],             // For table display: [{ period, total, highConfidence, ... }]
        collectionProbabilities: [] // For chart: [{ loan, probability, amount }]
    };

    // Initialize dailyFlows for the forecast period
    for (let d = 0; d < days; d++) {
        const date = new Date(currentDate.getTime() + (d * 24 * 60 * 60 * 1000));
        forecast.dailyFlows[date.toISOString().split('T')[0]] = 0;
    }

    const activeLoans = loans.filter(loan => !loan.isPaid && !loan.isRefinanced && !loan.isDefaulted);

    activeLoans.forEach(loan => {
        const loanDate = new Date(loan.loanDate + "T00:00:00");
        // Estimate when this loan *might* close within the forecast period
        // This is a very simplified estimation; a real model would be complex.
        // For now, let's assume loans close linearly over an average term (e.g., 180 days)
        // or use a more sophisticated expected closing date if available.
        const estimatedAvgTermDays = 180;
        const estimatedClosingDate = new Date(loanDate.getTime() + (estimatedAvgTermDays * 24 * 60 * 60 * 1000));

        if (estimatedClosingDate <= (new Date(currentDate.getTime() + (days * 24 * 60 * 60 * 1000)))) {
            // This loan is projected to potentially close within the forecast window
            const payoffInfo = typeof calculateFullLoanDetails === 'function' ?
                calculateFullLoanDetails(loan, estimatedClosingDate.toISOString().split('T')[0], false, false, null, true, null) :
                { totalPayoff: parseFloat(loan.loanAmount) || 0 };

            forecast.expectedInflows += payoffInfo.totalPayoff;

            let collectionProbability = 0.75; // Base probability
            const daysOutstanding = Math.floor((currentDate - loanDate) / (1000 * 60 * 60 * 24));
            if (daysOutstanding > 365) collectionProbability *= 0.6; // Older, less likely
            else if (daysOutstanding > 180) collectionProbability *= 0.8;
            // Add more factors: state, loan amount, etc. (Simplified for now)

            const projectedCollectionForThisLoan = payoffInfo.totalPayoff * collectionProbability;
            forecast.projectedCollections += projectedCollectionForThisLoan;

            if (collectionProbability < 0.5) {
                forecast.atRiskAmount += payoffInfo.totalPayoff; // Full payoff amount is at risk
            }

            // Distribute this loan's projected collection somewhat evenly over its remaining estimated term within the window
            const remainingDaysInWindowForLoan = Math.max(1, Math.floor((estimatedClosingDate - currentDate) / (1000 * 60 * 60 * 24)));
            const daysToDistributeOver = Math.min(remainingDaysInWindowForLoan, days);

            if (daysToDistributeOver > 0) {
                const dailyPortion = projectedCollectionForThisLoan / daysToDistributeOver;
                for (let d = 0; d < daysToDistributeOver; d++) {
                    const targetDate = new Date(currentDate.getTime() + (d * 24 * 60 * 60 * 1000));
                    const dateStr = targetDate.toISOString().split('T')[0];
                    if (forecast.dailyFlows.hasOwnProperty(dateStr)) {
                        forecast.dailyFlows[dateStr] += dailyPortion;
                    }
                }
            }

            if (!forecast.byState[loan.state]) forecast.byState[loan.state] = 0;
            forecast.byState[loan.state] += projectedCollectionForThisLoan;
            forecast.collectionProbabilities.push({ loanId: loan.id, probability: collectionProbability, amount: payoffInfo.totalPayoff });
        }
    });

    // Create period summaries (e.g., 6 periods for the table)
    const numTablePeriods = 6;
    const periodLengthDays = Math.ceil(days / numTablePeriods);
    for (let p = 0; p < numTablePeriods; p++) {
        const periodStartDateNum = p * periodLengthDays;
        const periodEndDateNum = Math.min((p + 1) * periodLengthDays, days);
        let periodTotalProjected = 0;

        for(let d = periodStartDateNum; d < periodEndDateNum; d++){
            const date = new Date(currentDate.getTime() + (d * 24 * 60 * 60 * 1000));
            const dateStr = date.toISOString().split('T')[0];
            periodTotalProjected += (forecast.dailyFlows[dateStr] || 0);
        }
        // Simplified confidence buckets for display
        forecast.periods.push({
            period: `Days ${periodStartDateNum + 1}-${periodEndDateNum}`,
            total: periodTotalProjected,
            highConfidence: periodTotalProjected * 0.6, // Placeholder
            mediumConfidence: periodTotalProjected * 0.25, // Placeholder
            lowConfidence: periodTotalProjected * 0.1,  // Placeholder
            atRisk: periodTotalProjected * 0.05 // Placeholder for portion of projected that's at risk
        });
    }
    return forecast;
}


/**
 * Updates the detailed cash flow table in the UI.
 * @param {Array} periodsData - Array of period objects from `calculateCashFlowForecast`.
 */
function updateCashFlowTable(periodsData) {
    const tbody = document.getElementById('cashFlowTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (!periodsData || periodsData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center p-4 dark:text-slate-300">No cash flow data to display.</td></tr>';
        return;
    }

    periodsData.forEach(period => {
        const row = tbody.insertRow();
        row.className = 'border-b dark:border-slate-700';
        row.innerHTML = `
            <td class="border dark:border-slate-600 p-2">${period.period}</td>
            <td class="border dark:border-slate-600 p-2 font-semibold">${formatCurrency(period.total)}</td>
            <td class="border dark:border-slate-600 p-2 text-green-600 dark:text-green-400">${formatCurrency(period.highConfidence)}</td>
            <td class="border dark:border-slate-600 p-2 text-yellow-600 dark:text-yellow-400">${formatCurrency(period.mediumConfidence)}</td>
            <td class="border dark:border-slate-600 p-2 text-orange-600 dark:text-orange-400">${formatCurrency(period.lowConfidence)}</td>
            <td class="border dark:border-slate-600 p-2 text-red-600 dark:text-red-400">${formatCurrency(period.atRisk)}</td>
        `;
    });
}

/**
 * Generates and updates charts for the Cash Flow Forecasting tab.
 * @param {object} forecast - Forecast data from `calculateCashFlowForecast`.
 */
function generateCashFlowCharts(forecast) {
    const currentTheme = typeof getCurrentTheme === 'function' ? getCurrentTheme() : 'light';
    const chartTextColor = currentTheme === 'dark' ? '#cbd5e1' : '#6b7280';
    const chartGridColor = currentTheme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';
    const baseChartOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: chartTextColor, usePointStyle: true } } }, scales: { x: { ticks: { color: chartTextColor }, grid: { color: chartGridColor } }, y: { ticks: { color: chartTextColor, callback: (val) => formatCurrency(val) }, grid: { color: chartGridColor }, beginAtZero: true } } };
    const pieDoughnutOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: chartTextColor, usePointStyle: true }, position: 'bottom' }, tooltip: {callbacks:{label: (c) => `${c.label}: ${formatCurrency(c.raw)}`}} } };

    // Daily (or Weekly) Cash Flow Projection
    const dailyFlowLabels = Object.keys(forecast.dailyFlows);
    // Sample if too many days, e.g., show weekly for longer forecasts
    const displayLabels = dailyFlowLabels.length > 60 ? dailyFlowLabels.filter((_,i)=> i % 7 === 0) : dailyFlowLabels;
    const displayData = displayLabels.map(label => {
        if (dailyFlowLabels.length > 60) { // Sum for week if showing weekly
            let weekSum = 0;
            const weekStartDate = new Date(label);
            for(let i=0; i<7; i++){
                const dayDate = new Date(weekStartDate);
                dayDate.setDate(weekStartDate.getDate() + i);
                weekSum += forecast.dailyFlows[dayDate.toISOString().split('T')[0]] || 0;
            }
            return weekSum;
        }
        return forecast.dailyFlows[label];
    });

    dailyCashFlowChartInstance = createOptimizedChart('dailyCashFlowChart', {
        type: 'line',
        data: {
            labels: displayLabels.map(d => new Date(d+"T00:00:00").toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
            datasets: [{ label: dailyFlowLabels.length > 60 ? 'Projected Weekly Collections' : 'Projected Daily Collections', data: displayData, borderColor: '#10b981', backgroundColor: 'rgba(16, 185, 129, 0.1)', tension: 0.3, fill: true }]
        },
        options: baseChartOptions
    });

    // Cumulative Cash Position
    let cumulativeAmount = 0;
    const cumulativeValues = displayLabels.map(label => {
        cumulativeAmount += displayData[displayLabels.indexOf(label)]; // Use already sampled/summed data
        return cumulativeAmount;
    });
    cumulativeCashChartInstance = createOptimizedChart('cumulativeCashChart', {
        type: 'line',
        data: {
            labels: displayLabels.map(d => new Date(d+"T00:00:00").toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
            datasets: [{ label: 'Cumulative Projected Collections', data: cumulativeValues, borderColor: '#3b82f6', backgroundColor: 'rgba(59, 130, 246, 0.1)', tension: 0.3, fill: true }]
        },
        options: baseChartOptions
    });

    // Cash Flow by State
    cashFlowByStateChartInstance = createOptimizedChart('cashFlowByStateChart', {
        type: 'pie',
        data: {
            labels: Object.keys(forecast.byState),
            datasets: [{ data: Object.values(forecast.byState), backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#f43f5e'] }]
        },
        options: pieDoughnutOptions
    });

    // Collection Probability Distribution (Number of loans in probability buckets)
    const probBuckets = { '0-20%':0, '21-40%':0, '41-60%':0, '61-80%':0, '81-100%':0 };
    forecast.collectionProbabilities.forEach(item => {
        if (item.probability <= 0.2) probBuckets['0-20%']++;
        else if (item.probability <= 0.4) probBuckets['21-40%']++;
        else if (item.probability <= 0.6) probBuckets['41-60%']++;
        else if (item.probability <= 0.8) probBuckets['61-80%']++;
        else probBuckets['81-100%']++;
    });
    collectionProbabilityChartInstance = createOptimizedChart('collectionProbabilityChart', {
        type: 'bar',
        data: {
            labels: Object.keys(probBuckets),
            datasets: [{ label: 'Number of Loans by Collection Probability', data: Object.values(probBuckets), backgroundColor: ['#ef4444', '#f97316', '#f59e0b', '#22c55e', '#10b981'] }]
        },
        options: {...baseChartOptions, plugins: {...baseChartOptions.plugins, legend:{display:false}}, scales: {...baseChartOptions.scales, y:{...baseChartOptions.scales.y, ticks:{callback: (val) => val}}}}
    });
}

// Initialize this tab if/when it becomes active
document.addEventListener('DOMContentLoaded', () => {
    // generateCashFlowReport(); // Call this when tab becomes active or data is ready
});
