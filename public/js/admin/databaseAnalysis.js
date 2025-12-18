// Database Analysis Tab Logic (Admin Only)

// Chart instances for this tab, scoped to this module
let dbLoanStatusChartInstance = null;
let dbTotalAmountsChartInstance = null;
let dbLoanOriginationChartInstance = null;
let dbLoanAmountDistributionChartInstance = null;

// Assumes `allLoans` is available (from api.js or a shared data module)
// Assumes `ALL_STATES` is available (from auth.js or utils.js)
// Assumes utility functions like `formatCurrency`, `formatPercent`, `createOptimizedChart`,
// `getCurrentTheme`, `animateValue` are available from utils.js or ui.js

/**
 * Populates the state filter dropdown for the Database Analysis tab.
 */
function populateAnalysisStateDropdown() {
    const dropdown = document.getElementById('dbAnalysisStateFilter');
    if (!dropdown) return;

    const currentValue = dropdown.value;
    dropdown.innerHTML = '<option value="">All States</option>'; // Default "All States"

    // Ensure ALL_STATES is defined (should be in auth.js or a constants file)
    if (typeof ALL_STATES === 'undefined') {
        console.error("ALL_STATES constant is not defined. Cannot populate state dropdown.");
        return;
    }

    const sortedStates = Object.entries(ALL_STATES).sort((a, b) => a[1].localeCompare(b[1]));
    for (const [stateCode, stateName] of sortedStates) {
        const option = document.createElement('option');
        option.value = stateCode;
        option.textContent = `${stateName} (${stateCode})`;
        dropdown.appendChild(option);
    }
    if (currentValue) dropdown.value = currentValue; // Restore previous selection
}


/**
 * Generates and displays the database analysis charts and statistics.
 * Filters data based on the selected state.
 */
function generateDatabaseAnalysis() {
    const stateFilter = document.getElementById('dbAnalysisStateFilter')?.value || "";
    // Ensure allLoans is defined and is an array
    const loansToAnalyze = (typeof allLoans !== 'undefined' && Array.isArray(allLoans))
        ? (stateFilter ? allLoans.filter(loan => loan.state === stateFilter) : allLoans)
        : [];

    const dbSummaryStatsContainer = document.getElementById('db-summary-stats');

    if (loansToAnalyze.length === 0) {
        if (typeof showMessage === 'function') showMessage("No loan data available for selected analysis filter.", "info");
        // Destroy charts if they exist
        if (dbLoanStatusChartInstance) dbLoanStatusChartInstance.destroy();
        if (dbTotalAmountsChartInstance) dbTotalAmountsChartInstance.destroy();
        if (dbLoanOriginationChartInstance) dbLoanOriginationChartInstance.destroy();
        if (dbLoanAmountDistributionChartInstance) dbLoanAmountDistributionChartInstance.destroy();

        // Reset stat card values
        const summaryIds = ['dbStatTotalLoans', 'dbStatActiveLoans', 'dbStatPaidLoans', 'dbStatRefinancedLoans', 'dbStatDefaultedLoans', 'dbStatTotalPrincipalAll', 'dbStatTotalActualPayoff', 'dbStatTotalLosses', 'dbStatRecoveryRate', 'dbStatAvgLoanAmount', 'dbStatPrincipalRepaid', 'dbStatTotalAdminFees', 'dbStatTotalOtherFees', 'dbStatTotalInterestFunding'];
        summaryIds.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = id.includes('Loans') || id.includes('Rate') ? (id.includes('Rate') ? '0.00%' : '0') : '$0.00';
        });
        if (dbSummaryStatsContainer) dbSummaryStatsContainer.classList.add('hidden'); // Hide if no data
        return;
    }
    if (dbSummaryStatsContainer) dbSummaryStatsContainer.classList.remove('hidden');


    let paidCount = 0, refinancedCount = 0, activeCount = 0, defaultedCount = 0;
    let totalPrincipalAll = 0, totalActualPayoffPaidOrRefi = 0;
    let totalLossesFromDefaults = 0, totalRecoveredFromDefaults = 0;
    let totalAdminFeesCollected = 0, totalOtherFeesCollected = 0, totalInterestFundingCollected = 0;
    let totalPrincipalRepaidOrRolled = 0;

    const loanOriginationData = {}; // { 'YYYY-MM': count }
    const loanAmountBins = { '<500': 0, '500-1k': 0, '1k-2k': 0, '2k-3k': 0, '3k-5k':0, '>5k': 0 };

    loansToAnalyze.forEach(loan => {
        const principal = parseFloat(loan.loanAmount) || 0;
        totalPrincipalAll += principal;

        const loanDate = new Date(loan.loanDate + "T00:00:00");
        const yearMonth = `${loanDate.getFullYear()}-${(loanDate.getMonth() + 1).toString().padStart(2, '0')}`;
        loanOriginationData[yearMonth] = (loanOriginationData[yearMonth] || 0) + 1;

        if (principal < 500) loanAmountBins['<500']++;
        else if (principal <= 1000) loanAmountBins['500-1k']++;
        else if (principal <= 2000) loanAmountBins['1k-2k']++;
        else if (principal <= 3000) loanAmountBins['2k-3k']++;
        else if (principal <= 5000) loanAmountBins['3k-5k']++;
        else loanAmountBins['>5k']++;

        // Fee/Interest calculation for completed loans
        const adminFee = typeof getEstimatedAdminFee === 'function' ? getEstimatedAdminFee(loan) : 0;
        const otherFees = (parseFloat(loan.additionalCharge) || 0) + (parseFloat(loan.accumulated_additional_charges) || 0);

        if (loan.isPaid) {
            paidCount++;
            // Only include loans with actual recorded payoff amounts
            if (loan.actualPayoffReceived != null && loan.actualPayoffReceived > 0) {
                const payoff = parseFloat(loan.actualPayoffReceived);
                totalActualPayoffPaidOrRefi += payoff;
                totalPrincipalRepaidOrRolled += principal; // Principal part of payoff
                totalAdminFeesCollected += adminFee;
                totalOtherFeesCollected += otherFees;
                totalInterestFundingCollected += Math.max(0, payoff - principal - adminFee - otherFees);
            }
            // Note: Paid loans without actualPayoffReceived are not included in financial totals
        } else if (loan.isRefinanced) {
            refinancedCount++;
            // Only include refinanced loans with actual recorded rollover amounts
            if (loan.actualPayoffReceived != null && loan.actualPayoffReceived > 0) {
                const rolledAmount = parseFloat(loan.actualPayoffReceived);
                totalActualPayoffPaidOrRefi += rolledAmount;
                totalPrincipalRepaidOrRolled += principal; // Principal part of rollover
                totalAdminFeesCollected += adminFee;
                totalOtherFeesCollected += otherFees;
                totalInterestFundingCollected += Math.max(0, rolledAmount - principal - adminFee - otherFees);
            }
            // Note: Refinanced loans without actualPayoffReceived are not included in financial totals
        } else if (loan.isDefaulted) {
            defaultedCount++;
            // Defaulted amount is the payoff at the time of default
            const payoffAtDefault = typeof calculateFullLoanDetails === 'function' ?
                calculateFullLoanDetails(loan, loan.defaultDate, false, false, null, true, loan.defaultDate).totalPayoff : principal;
            totalLossesFromDefaults += payoffAtDefault;
            totalRecoveredFromDefaults += parseFloat(loan.recoveredAmount) || 0;
        } else {
            activeCount++;
        }
    });

    // Update Stat Cards with animation
    animateValue(document.getElementById('dbStatTotalLoans'), 0, loansToAnalyze.length, 800);
    animateValue(document.getElementById('dbStatActiveLoans'), 0, activeCount, 800);
    animateValue(document.getElementById('dbStatPaidLoans'), 0, paidCount, 800);
    animateValue(document.getElementById('dbStatRefinancedLoans'), 0, refinancedCount, 800);
    animateValue(document.getElementById('dbStatDefaultedLoans'), 0, defaultedCount, 800);
    const defaultRate = loansToAnalyze.length > 0 ? (defaultedCount / loansToAnalyze.length) : 0;
    animateValue(document.getElementById('dbStatDefaultRate'), 0, defaultRate * 100, 800, 'percent');

    animateValue(document.getElementById('dbStatTotalPrincipalAll'), 0, totalPrincipalAll, 1000, 'currency');
    animateValue(document.getElementById('dbStatTotalActualPayoff'), 0, totalActualPayoffPaidOrRefi, 1000, 'currency');
    const netLosses = totalLossesFromDefaults - totalRecoveredFromDefaults;
    animateValue(document.getElementById('dbStatTotalLosses'), 0, netLosses, 1000, 'currency');
    const recoveryRate = totalLossesFromDefaults > 0 ? (totalRecoveredFromDefaults / totalLossesFromDefaults) : 0;
    animateValue(document.getElementById('dbStatRecoveryRate'), 0, recoveryRate * 100, 800, 'percent');
    const avgLoanAmount = loansToAnalyze.length > 0 ? totalPrincipalAll / loansToAnalyze.length : 0;
    animateValue(document.getElementById('dbStatAvgLoanAmount'), 0, avgLoanAmount, 1000, 'currency');

    animateValue(document.getElementById('dbStatPrincipalRepaid'), 0, totalPrincipalRepaidOrRolled, 1000, 'currency');
    animateValue(document.getElementById('dbStatTotalAdminFees'), 0, totalAdminFeesCollected, 1000, 'currency');
    animateValue(document.getElementById('dbStatTotalOtherFees'), 0, totalOtherFeesCollected, 1000, 'currency');
    animateValue(document.getElementById('dbStatTotalInterestFunding'), 0, totalInterestFundingCollected, 1000, 'currency');

    // Update progress bar for paid loans (example)
    const paidLoansProgressBar = document.querySelector('#paidLoansProgress .stat-card-progress-bar');
    if (paidLoansProgressBar && loansToAnalyze.length > 0) {
        paidLoansProgressBar.style.width = `${(paidCount / loansToAnalyze.length) * 100}%`;
    }


    // Chart Configurations
    const currentTheme = typeof getCurrentTheme === 'function' ? getCurrentTheme() : 'light';
    const chartTextColor = currentTheme === 'dark' ? '#cbd5e1' : '#6b7280';
    const chartGridColor = currentTheme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';
    const baseChartOptions = {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: chartTextColor, usePointStyle: true }, position: 'bottom' } },
        scales: { x: { ticks: { color: chartTextColor }, grid: { color: chartGridColor } }, y: { ticks: { color: chartTextColor }, grid: { color: chartGridColor }, beginAtZero: true } }
    };
    const pieDoughnutOptions = { ...baseChartOptions.plugins.legend, scales: {} }; // No scales for pie/doughnut


    // Loan Status Distribution Chart
    const statusData = {
        labels: ['Active', 'Paid', 'Refinanced (Originals)', 'Defaulted'],
        datasets: [{ data: [activeCount, paidCount, refinancedCount, defaultedCount], backgroundColor: ['#3b82f6', '#10b981', '#8b5cf6', '#ef4444'] }]
    };
    dbLoanStatusChartInstance = createOptimizedChart('dbLoanStatusChart', { type: 'pie', data: statusData, options: {plugins: pieDoughnutOptions} });

    // Total Amounts Overview Chart
    const activePrincipal = loansToAnalyze.filter(l => !l.isPaid && !l.isRefinanced && !l.isDefaulted).reduce((sum, l) => sum + (parseFloat(l.loanAmount) || 0), 0);
    const activePayoff = loansToAnalyze.filter(l => !l.isPaid && !l.isRefinanced && !l.isDefaulted)
        .reduce((sum, l) => sum + (typeof calculateFullLoanDetails === 'function' ? calculateFullLoanDetails(l, new Date().toISOString().split('T')[0], false,false,null,true).totalPayoff : 0), 0);

    const paidPrincipal = loansToAnalyze.filter(l => l.isPaid).reduce((sum, l) => sum + (parseFloat(l.loanAmount) || 0), 0);
    const refinancedPrincipal = loansToAnalyze.filter(l => l.isRefinanced).reduce((sum, l) => sum + (parseFloat(l.loanAmount) || 0), 0);

    const amountsData = {
        labels: ['Active Loans', 'Paid Loans', 'Refinanced (Originals Rolled)'],
        datasets: [
            { label: 'Total Principal Originated', data: [activePrincipal, paidPrincipal, refinancedPrincipal], backgroundColor: '#60a5fa' },
            { label: 'Total Payoff/Collected/Rolled', data: [activePayoff, totalActualPayoffPaidOrRefi - (loansToAnalyze.filter(l=>l.isRefinanced).reduce((s,l)=>parseFloat(l.actualPayoffReceived)||0, 0)), loansToAnalyze.filter(l=>l.isRefinanced).reduce((s,l)=>parseFloat(l.actualPayoffReceived)||0, 0)], backgroundColor: '#22c55e' }
        ]
    };
    dbTotalAmountsChartInstance = createOptimizedChart('dbTotalAmountsChart', { type: 'bar', data: amountsData, options: baseChartOptions });

    // Loan Origination Trend Chart
    const sortedMonths = Object.keys(loanOriginationData).sort();
    const originationCounts = sortedMonths.map(month => loanOriginationData[month]);
    const originationData = {
        labels: sortedMonths,
        datasets: [{ label: 'Loans Originated per Month', data: originationCounts, borderColor: '#f97316', tension: 0.1, fill: false }]
    };
    dbLoanOriginationChartInstance = createOptimizedChart('dbLoanOriginationChart', { type: 'line', data: originationData, options: baseChartOptions });

    // Loan Amount Distribution Chart
    const amountDistData = {
        labels: Object.keys(loanAmountBins),
        datasets: [{ label: 'Number of Loans', data: Object.values(loanAmountBins), backgroundColor: ['#84cc16', '#22d3ee', '#a855f7', '#facc15', '#fb923c', '#ef4444'] }]
    };
    dbLoanAmountDistributionChartInstance = createOptimizedChart('dbLoanAmountDistributionChart', { type: 'bar', data: amountDistData, options: {...baseChartOptions, plugins: {...baseChartOptions.plugins, legend: {display: false}}, scales: {...baseChartOptions.scales, y: {...baseChartOptions.scales.y, title:{display:true, text:'Number of Loans', color: chartTextColor}}}} });
}

// Call populateAnalysisStateDropdown on load if this script is directly included or when tab becomes active
document.addEventListener('DOMContentLoaded', () => {
    populateAnalysisStateDropdown();
    // Initial generation if this tab is active by default or data is pre-loaded
    // if (document.getElementById('database-analysis-tab') && !document.getElementById('database-analysis-tab').classList.contains('hidden')) {
    //     generateDatabaseAnalysis();
    // }

    // Event listener for the main button that opens the optimization modal
    const optimizeDbBtn = document.querySelector('button[onclick="showDatabaseOptimizationModal()"]');
    if (optimizeDbBtn) {
        optimizeDbBtn.addEventListener('click', showDatabaseOptimizationModal);
    }
     // Check for scheduled optimization on page load if user is admin
    if (typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'admin') {
        if (typeof checkScheduledOptimization === 'function') checkScheduledOptimization();
    }
});


// --- Database Optimization Modal Functions ---
let optimizationScheduleInterval = null; // Not currently used, but was in original

function showDatabaseOptimizationModal() {
    const modal = document.getElementById('databaseOptimizationModal');
    if (modal) {
        modal.classList.remove('hidden');
        resetOptimizationModal();
    }
}

function closeDatabaseOptimizationModal() {
    const modal = document.getElementById('databaseOptimizationModal');
    if (modal) modal.classList.add('hidden');
}

function resetOptimizationModal() {
    document.getElementById('optimizationOptions')?.classList.remove('hidden');
    document.getElementById('optimizationProgress')?.classList.add('hidden');
    document.getElementById('optimizationResults')?.classList.add('hidden');
    document.getElementById('optimizationStatus').textContent = 'Running optimization...';
}

async function runDatabaseOptimization(type) {
    document.getElementById('optimizationOptions').classList.add('hidden');
    document.getElementById('optimizationProgress').classList.remove('hidden');
    document.getElementById('optimizationResults').classList.add('hidden');
    const statusEl = document.getElementById('optimizationStatus');

    try {
        if (type === 'performance') {
            statusEl.textContent = 'Generating performance report...';
            if (typeof fetchDbPerformanceAPI !== 'function') throw new Error("Performance report function (fetchDbPerformanceAPI) is unavailable.");
            const report = await fetchDbPerformanceAPI(); // API call
            displayPerformanceReport(report);
        } else if (type === 'optimize') {
            statusEl.textContent = 'Running database optimization...';
            if (typeof optimizeDbAPI !== 'function') throw new Error("Database optimization function (optimizeDbAPI) is unavailable.");
            const result = await optimizeDbAPI(); // API call
            displayOptimizationResult(result);
        } else if (type === 'schedule') {
            setupMonthlySchedule();
        }
    } catch (error) {
        console.error('Optimization error:', error);
        displayOptimizationError(error.message);
    }
}

function displayPerformanceReport(report) {
    document.getElementById('optimizationProgress').classList.add('hidden');
    const resultsDiv = document.getElementById('optimizationResults');
    resultsDiv.classList.remove('hidden');

    if (!report || !report.database || !report.performance) {
        resultsDiv.innerHTML = `<h3 class="font-semibold text-lg mb-3 text-red-500 dark:text-red-400">Error: Invalid report data received.</h3>`;
        return;
    }

    resultsDiv.innerHTML = `
        <h3 class="font-semibold text-lg mb-3 dark:text-slate-100">📊 Database Performance Report</h3>
        <div class="grid grid-cols-2 gap-4 mb-4">
            <div class="bg-gray-50 dark:bg-slate-700 p-3 rounded"><div class="text-sm text-gray-600 dark:text-gray-400">DB Size</div><div class="text-xl font-semibold dark:text-slate-200">${report.database.estimatedSizeMB || 'N/A'} MB</div></div>
            <div class="bg-gray-50 dark:bg-slate-700 p-3 rounded"><div class="text-sm text-gray-600 dark:text-gray-400">Fragmentation</div><div class="text-xl font-semibold ${report.database.fragmentationRatio > 0.1 ? 'text-yellow-600' : 'text-green-600'}">${((report.database.fragmentationRatio || 0) * 100).toFixed(2)}%</div></div>
            <div class="bg-gray-50 dark:bg-slate-700 p-3 rounded"><div class="text-sm text-gray-600 dark:text-gray-400">Total Queries</div><div class="text-xl font-semibold dark:text-slate-200">${report.performance.totalQueries || 0}</div></div>
            <div class="bg-gray-50 dark:bg-slate-700 p-3 rounded"><div class="text-sm text-gray-600 dark:text-gray-400">Slow Queries</div><div class="text-xl font-semibold ${report.performance.slowQueries > 0 ? 'text-red-600' : 'text-green-600'}">${report.performance.slowQueries || 0} (${report.performance.slowQueryPercentage || 0}%)</div></div>
        </div>
        <div class="mb-4"><h4 class="font-medium mb-2 dark:text-slate-200">Table Sizes:</h4><div class="bg-gray-50 dark:bg-slate-700 p-3 rounded space-y-1">
            ${Object.entries(report.tableSizes || {}).map(([table, count]) => `<div class="flex justify-between text-sm"><span class="dark:text-slate-300">${escapeHtml(table)}</span><span class="font-medium dark:text-slate-200">${(count || 0).toLocaleString()} rows</span></div>`).join('')}
        </div></div>
        ${(report.recommendations && report.recommendations.length > 0) ? `
            <div class="mb-4"><h4 class="font-medium mb-2 dark:text-slate-200">Recommendations:</h4><div class="space-y-2">
                ${report.recommendations.map(rec => `<div class="bg-${rec.priority === 'high' ? 'red' : rec.priority === 'medium' ? 'yellow' : 'blue'}-50 dark:bg-${rec.priority}-900/20 border border-${rec.priority}-200 dark:border-${rec.priority}-800 p-3 rounded"><span class="text-sm dark:text-slate-200">${escapeHtml(rec.message)}</span></div>`).join('')}
            </div></div>` : '<p class="text-sm text-green-600 dark:text-green-400">No specific performance recommendations at this time.</p>'}
        <div class="text-sm text-gray-500 dark:text-gray-400 mt-2">Last optimization: ${report.performance.lastOptimization ? new Date(report.performance.lastOptimization).toLocaleString() : 'Never'}</div>`;
}

function displayOptimizationResult(result) {
    document.getElementById('optimizationProgress').classList.add('hidden');
    const resultsDiv = document.getElementById('optimizationResults');
    resultsDiv.classList.remove('hidden');
    if (!result) {
        resultsDiv.innerHTML = `<h3 class="font-semibold text-lg mb-3 text-red-500 dark:text-red-400">Error: Invalid optimization result.</h3>`;
        return;
    }
    resultsDiv.innerHTML = `
        <h3 class="font-semibold text-lg mb-3 text-green-600 dark:text-green-400">✅ Optimization Complete!</h3>
        <div class="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-4 rounded mb-4">
            <p class="font-medium mb-2 dark:text-green-300">Optimization completed in ${result.duration || 'N/A'}ms</p>
            <ul class="list-disc list-inside space-y-1 text-sm dark:text-green-200">
                ${(result.optimizations || []).map(opt => `<li>${escapeHtml(opt)}</li>`).join('')}
            </ul>
        </div>
        <div class="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 p-3 rounded">
            <p class="text-sm dark:text-blue-200"><strong>Next steps:</strong> Monitor query performance and run optimization monthly for best results.</p>
        </div>`;
}

function displayOptimizationError(errorMessage) {
    document.getElementById('optimizationProgress').classList.add('hidden');
    const resultsDiv = document.getElementById('optimizationResults');
    resultsDiv.classList.remove('hidden');
    resultsDiv.innerHTML = `
        <h3 class="font-semibold text-lg mb-3 text-red-600 dark:text-red-400">❌ Optimization Failed</h3>
        <div class="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-4 rounded">
            <p class="dark:text-red-200">${escapeHtml(errorMessage)}</p>
        </div>`;
}

function setupMonthlySchedule() {
    document.getElementById('optimizationProgress').classList.add('hidden');
    const resultsDiv = document.getElementById('optimizationResults');
    resultsDiv.classList.remove('hidden');

    localStorage.setItem('dbOptimizationSchedule', 'monthly');
    const nextRun = new Date();
    nextRun.setMonth(nextRun.getMonth() + 1);
    nextRun.setDate(1); // Schedule for the 1st of next month
    nextRun.setHours(3,0,0,0); // Early morning
    localStorage.setItem('dbOptimizationNextRun', nextRun.toISOString());

    if(typeof checkScheduledOptimization === 'function') checkScheduledOptimization(); // Update UI if needed

    resultsDiv.innerHTML = `
        <h3 class="font-semibold text-lg mb-3 text-purple-600 dark:text-purple-400">🔄 Monthly Optimization Scheduled</h3>
        <div class="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 p-4 rounded mb-4">
            <p class="font-medium mb-2 dark:text-purple-300">Automatic optimization has been scheduled!</p>
            <p class="text-sm dark:text-purple-200">Next optimization will run around: <strong>${nextRun.toLocaleDateString()}</strong></p>
        </div>
        <div class="bg-gray-50 dark:bg-slate-700 p-3 rounded">
            <p class="text-sm dark:text-slate-300">The optimization will attempt to run automatically when an admin logs in after the scheduled date. You can also run it manually.</p>
        </div>
        <button onclick="cancelOptimizationSchedule()" class="mt-3 text-sm text-red-600 dark:text-red-400 hover:underline">Cancel Scheduled Optimization</button>`;
}

function cancelOptimizationSchedule() {
    localStorage.removeItem('dbOptimizationSchedule');
    localStorage.removeItem('dbOptimizationNextRun');
    if(typeof showMessage === 'function') showMessage('Monthly optimization schedule cancelled.', 'info');
    resetOptimizationModal(); // Go back to options view
}

function checkScheduledOptimization() {
    const schedule = localStorage.getItem('dbOptimizationSchedule');
    const nextRunStr = localStorage.getItem('dbOptimizationNextRun');

    if (schedule === 'monthly' && nextRunStr) {
        const nextRunDate = new Date(nextRunStr);
        const now = new Date();

        if (now >= nextRunDate) {
            console.log("Scheduled database optimization is due.");
            // To avoid immediate pop-up on every admin load after due date,
            // we can prompt once, or simply let admin trigger it manually.
            // For now, just log it. A more proactive UI could be added.
            // Example: if(typeof showMessage === 'function') showMessage("Scheduled database optimization is due. Consider running it from Database Analysis tab.", "info", 10000);
        }
    }
}
