// Predictive Default Modeling Tab Logic (Admin Only)

let defaultProbabilityChartInstance = null;
let predictedDefaultsTimelineChartInstance = null;
let riskFactorAnalysisModelChartInstance = null; // Renamed to avoid conflict
let modelPerformanceChartInstance = null;

// Assumes `allLoans` is available.
// Assumes utility functions are available.

/**
 * Main function to run the predictive default model and display results.
 */
function runPredictiveModel() {
    const loansToAnalyze = (typeof allLoans !== 'undefined' && Array.isArray(allLoans)) ? allLoans : [];
    if (loansToAnalyze.length === 0) {
        if(typeof showMessage === 'function') showMessage("No loan data available for predictive modeling.", "info");
        // Destroy charts
        if (defaultProbabilityChartInstance) defaultProbabilityChartInstance.destroy();
        if (predictedDefaultsTimelineChartInstance) predictedDefaultsTimelineChartInstance.destroy();
        if (riskFactorAnalysisModelChartInstance) riskFactorAnalysisModelChartInstance.destroy();
        if (modelPerformanceChartInstance) modelPerformanceChartInstance.destroy();
        // Reset KPIs
        document.getElementById('modelAccuracy').textContent = '0.00%';
        document.getElementById('predictedDefaults').textContent = '0';
        document.getElementById('predictedAtRiskAmount').textContent = '$0.00';
        document.getElementById('modelConfidence').textContent = '0.00%';
        const highRiskTableBody = document.getElementById('highRiskLoansTableBody');
        if(highRiskTableBody) highRiskTableBody.innerHTML = '<tr><td colspan="6" class="text-center p-4 text-gray-500 dark:text-slate-400">Run model to see high-risk loans.</td></tr>';
        return;
    }

    // Simulate model run with realistic parameters
    const modelResults = calculatePredictiveModel(loansToAnalyze);

    // Update metrics display
    document.getElementById('modelAccuracy').textContent = formatPercent(modelResults.accuracy);
    document.getElementById('predictedDefaults').textContent = modelResults.predictedDefaults.toLocaleString();
    document.getElementById('predictedAtRiskAmount').textContent = formatCurrency(modelResults.atRiskAmount);
    document.getElementById('modelConfidence').textContent = formatPercent(modelResults.confidence);

    updateHighRiskLoansTable(modelResults.highRiskLoans);
    generatePredictiveModelCharts(modelResults);

    if(typeof showMessage === 'function') showMessage("Predictive model analysis completed.", "success");
}

/**
 * Simulates a predictive model calculation.
 * In a real scenario, this would involve more complex logic or an API call.
 * @param {Array} loans - Array of all loans.
 * @returns {object} Simulated model results.
 */
function calculatePredictiveModel(loans) {
    const currentDate = new Date();
    const results = {
        accuracy: 0.87 + (Math.random() * 0.06 - 0.03), // Simulated accuracy +/- 3%
        confidence: 0.82 + (Math.random() * 0.1 - 0.05), // Simulated confidence +/- 5%
        predictedDefaults: 0,
        atRiskAmount: 0,
        highRiskLoans: [],
        probabilityDistribution: {}, // For chart: {bucket_percentage: count}
        allAnalyzedLoans: [] // To pass to chart generation for factor analysis
    };

    const activeLoans = loans.filter(loan => !loan.isPaid && !loan.isRefinanced && !loan.isDefaulted);
    results.allAnalyzedLoans = activeLoans;

    activeLoans.forEach(loan => {
        const loanDate = new Date(loan.loanDate + "T00:00:00");
        const daysOutstanding = Math.floor((currentDate - loanDate) / (1000 * 60 * 60 * 24));
        const payoffInfo = typeof calculateFullLoanDetails === 'function' ?
            calculateFullLoanDetails(loan, currentDate.toISOString().split('T')[0], false, false, null, true, null) :
            { totalPayoff: parseFloat(loan.loanAmount) || 0 };

        let defaultProbability = Math.random() * 0.2; // Base random factor
        const riskFactors = [];

        if (daysOutstanding > 730) { defaultProbability += 0.3; riskFactors.push('Age >2yrs'); }
        else if (daysOutstanding > 365) { defaultProbability += 0.15; riskFactors.push('Age >1yr'); }

        if (parseFloat(loan.loanAmount) > 5000) { defaultProbability += 0.25; riskFactors.push('High Amt'); }
        else if (parseFloat(loan.loanAmount) < 500) { defaultProbability -= 0.05; } // Slightly lower risk for very small amounts

        const interestRatio = (payoffInfo.totalPayoff - parseFloat(loan.loanAmount)) / (parseFloat(loan.loanAmount) || 1);
        if (interestRatio > 1.5) { defaultProbability += 0.2; riskFactors.push('Int.Ratio >1.5'); }
        else if (interestRatio > 0.8) { defaultProbability += 0.1; }

        // Include all states with appropriate risk factors
        const stateRiskFactors = {'OH': 0.05, 'TN': 0.03, 'KY': 0.04, 'IL': 0.02, 'CO': 0.02}; 
        // Default risk factor for new states not yet configured
        const riskAdjustment = stateRiskFactors[loan.state] || 0.01;
        defaultProbability += riskAdjustment;
        if(riskAdjustment > 0) riskFactors.push(`${loan.state} Risk Adj.`);

        defaultProbability = Math.max(0.01, Math.min(defaultProbability, 0.99)); // Clamp between 1% and 99%

        if (defaultProbability > 0.5) { // Threshold for "predicted default"
            results.predictedDefaults++;
            results.atRiskAmount += payoffInfo.totalPayoff;
        }
        if (defaultProbability > 0.7) {
            results.highRiskLoans.push({
                loan: loan,
                probability: defaultProbability,
                riskFactors: riskFactors.length > 0 ? riskFactors : ['General Risk'],
                daysOutstanding: daysOutstanding,
                currentPayoff: payoffInfo.totalPayoff
            });
        }
        const probBucket = Math.floor(defaultProbability * 10) * 10; // e.g., 70 for 70-79%
        results.probabilityDistribution[probBucket] = (results.probabilityDistribution[probBucket] || 0) + 1;
    });

    results.highRiskLoans.sort((a, b) => b.probability - a.probability);
    return results;
}

/**
 * Updates the table displaying high-risk loans.
 * @param {Array} highRiskLoans - Array of high-risk loan objects.
 */
function updateHighRiskLoansTable(highRiskLoans) {
    const tbody = document.getElementById('highRiskLoansTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (highRiskLoans.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center p-4 text-gray-500 dark:text-slate-400">No high-risk loans identified (probability > 70%).</td></tr>';
        return;
    }

    highRiskLoans.slice(0, 20).forEach(item => { // Display top 20
        const row = tbody.insertRow();
        row.className = 'border-b dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700/50';
        row.innerHTML = `
            <td class="border dark:border-slate-600 p-2">${item.loan.loanNumber || 'N/A'}</td>
            <td class="border dark:border-slate-600 p-2">${item.loan.borrowerName || `${item.loan.firstName} ${item.loan.lastName}`}</td>
            <td class="border dark:border-slate-600 p-2">${item.daysOutstanding} days</td>
            <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(item.currentPayoff)}</td>
            <td class="border dark:border-slate-600 p-2 text-center">
                <span class="px-2 py-1 rounded text-xs font-medium ${item.probability > 0.8 ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' : 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400'}">
                    ${formatPercent(item.probability)}
                </span>
            </td>
            <td class="border dark:border-slate-600 p-2 text-sm">${item.riskFactors.join(', ')}</td>
        `;
    });
}


/**
 * Generates and updates charts for the Predictive Default Modeling tab.
 * @param {object} modelResults - The results from the predictive model.
 */
function generatePredictiveModelCharts(modelResults) {
    const currentTheme = typeof getCurrentTheme === 'function' ? getCurrentTheme() : 'light';
    const chartTextColor = currentTheme === 'dark' ? '#cbd5e1' : '#6b7280';
    const chartGridColor = currentTheme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';
    const baseChartOptions = {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: chartTextColor, usePointStyle: true } } },
        scales: { x: { ticks: { color: chartTextColor }, grid: { color: chartGridColor } }, y: { ticks: { color: chartTextColor }, grid: { color: chartGridColor }, beginAtZero: true } }
    };
     const pieDoughnutOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: chartTextColor, usePointStyle: true }, position: 'bottom' } } };

    // Default Probability Distribution
    const probLabels = ['0-10%', '10-20%', '20-30%', '30-40%', '40-50%', '50-60%', '60-70%', '70-80%', '80-90%', '90-100%'];
    const probData = probLabels.map((_, i) => modelResults.probabilityDistribution[i * 10] || 0);
    const probColors = ['#10b981', '#10b981', '#22d3ee', '#3b82f6', '#f59e0b', '#f97316', '#ef4444', '#ef4444', '#dc2626', '#b91c1c'];
    defaultProbabilityChartInstance = createOptimizedChart('defaultProbabilityChart', {
        type: 'bar',
        data: { labels: probLabels, datasets: [{ label: 'Number of Loans', data: probData, backgroundColor: probColors }] },
        options: { ...baseChartOptions, plugins: { ...baseChartOptions.plugins, legend: { display: false } } }
    });

    // Predicted Defaults Timeline
    const timelineLabels = ['Next 30d', 'Next 60d', 'Next 90d', 'Next 120d', 'Next 150d', 'Next 180d'];
    const timelineData = timelineLabels.map((_, i) => Math.floor(modelResults.predictedDefaults * Math.min((i + 1) * 0.18, 1.0))); // Smoother ramp-up
    predictedDefaultsTimelineChartInstance = createOptimizedChart('predictedDefaultsTimelineChart', {
        type: 'line',
        data: {
            labels: timelineLabels,
            datasets: [{ label: 'Cumulative Predicted Defaults', data: timelineData, borderColor: '#ef4444', backgroundColor: 'rgba(239, 68, 68, 0.1)', tension: 0.3, fill: true }]
        },
        options: baseChartOptions
    });

    // Risk Factor Analysis (Top N factors contributing to high-risk loans)
    const factorCounts = {};
    modelResults.highRiskLoans.forEach(item => {
        item.riskFactors.forEach(factor => {
            factorCounts[factor] = (factorCounts[factor] || 0) + 1;
        });
    });
    const sortedFactors = Object.entries(factorCounts).sort((a,b) => b[1] - a[1]).slice(0, 5); // Top 5
    riskFactorAnalysisModelChartInstance = createOptimizedChart('riskFactorAnalysisChart', { // Ensure unique ID
        type: 'doughnut',
        data: {
            labels: sortedFactors.map(entry => entry[0]),
            datasets: [{ data: sortedFactors.map(entry => entry[1]), backgroundColor: ['#ef4444', '#f97316', '#f59e0b', '#3b82f6', '#8b5cf6'] }]
        },
        options: pieDoughnutOptions
    });

    // Model Performance History (Simulated)
    const perfLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug']; // Extended
    const accuracyHistory = perfLabels.map((_, i) => modelResults.accuracy - (0.05 - Math.random() * 0.02 * (perfLabels.length - 1 - i))); // Simulate slight variations
    const precisionHistory = perfLabels.map((_, i) => modelResults.confidence - (0.06 - Math.random() * 0.02 * (perfLabels.length - 1 - i)));
    modelPerformanceChartInstance = createOptimizedChart('modelPerformanceChart', {
        type: 'line',
        data: {
            labels: perfLabels,
            datasets: [
                { label: 'Model Accuracy', data: accuracyHistory, borderColor: '#10b981', tension: 0.3, fill: false },
                { label: 'Model Precision', data: precisionHistory, borderColor: '#3b82f6', tension: 0.3, fill: false }
            ]
        },
        options: {...baseChartOptions, scales: {...baseChartOptions.scales, y: {...baseChartOptions.scales.y, ticks: {callback: (val) => formatPercent(val)}}}}
    });
}


// Initialize this tab if/when it becomes active
document.addEventListener('DOMContentLoaded', () => {
    // runPredictiveModel(); // Call this when tab becomes active or data is ready
});
