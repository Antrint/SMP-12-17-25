// Portfolio Analytics Tab Logic (Admin Only)

// Chart instances for this tab
let portfolioYieldChartInstance = null;
let performanceTimelineChartInstance = null;
let riskDistributionPortfolioChartInstance = null; // Renamed to avoid conflict
let originationCollectionChartInstance = null;

// Assumes `allLoans` is available (from api.js or shared data module)
// Assumes `ALL_STATES` is available (from auth.js or utils.js)
// Assumes utility functions like `formatCurrency`, `formatPercent`, `createOptimizedChart`, `getCurrentTheme` are available.

/**
 * Populates the state filter dropdown for the Portfolio Analytics tab.
 */
function populatePortfolioStateDropdown() {
    const dropdown = document.getElementById('portfolioStateFilter');
    if (!dropdown) return;

    const currentValue = dropdown.value;
    dropdown.innerHTML = '<option value="">All States</option>';

    if (typeof ALL_STATES === 'undefined') {
        console.error("ALL_STATES constant is not defined. Cannot populate portfolio state dropdown.");
        return;
    }

    const sortedStates = Object.entries(ALL_STATES).sort((a, b) => a[1].localeCompare(b[1]));
    for (const [stateCode, stateName] of sortedStates) {
        const option = document.createElement('option');
        option.value = stateCode;
        option.textContent = `${stateName} (${stateCode})`;
        dropdown.appendChild(option);
    }
    if (currentValue) dropdown.value = currentValue;
}


/**
 * Main function to generate and display portfolio analytics.
 * Fetches/filters data and updates KPIs and charts.
 */
function generatePortfolioAnalytics() {
    const stateFilter = document.getElementById('portfolioStateFilter')?.value || "";
    const timeFilter = document.getElementById('portfolioTimeFilter')?.value || "all";

    const filteredLoans = (typeof allLoans !== 'undefined' && Array.isArray(allLoans))
        ? filterLoansByStateAndTime(allLoans, stateFilter, timeFilter)
        : [];

    if (filteredLoans.length === 0) {
        if(typeof showMessage === 'function') showMessage("No loan data available for selected portfolio filters.", "info");
        // Destroy charts if they exist
        if (portfolioYieldChartInstance) portfolioYieldChartInstance.destroy();
        if (performanceTimelineChartInstance) performanceTimelineChartInstance.destroy();
        if (riskDistributionPortfolioChartInstance) riskDistributionPortfolioChartInstance.destroy();
        if (originationCollectionChartInstance) originationCollectionChartInstance.destroy();
        // Reset KPIs
        document.getElementById('portfolioYield').textContent = '0.00%';
        document.getElementById('defaultRate').textContent = '0.00%'; // Note: This ID might conflict if reused; ensure unique IDs or pass element
        document.getElementById('avgLoanTerm').textContent = '0 days';
        document.getElementById('collectionRate').textContent = '0.00%';
        document.getElementById('portfolioROI').textContent = '0.00%';
        return;
    }

    const portfolioMetrics = calculatePortfolioMetrics(filteredLoans);

    // Update KPI display
    document.getElementById('portfolioYield').textContent = formatPercent(portfolioMetrics.yield);
    // Ensure 'defaultRate' ID is unique or handled carefully if used on multiple tabs
    const defaultRateKPIEl = document.querySelector('#portfolio-analytics-tab #defaultRate'); // More specific selector
    if (defaultRateKPIEl) defaultRateKPIEl.textContent = formatPercent(portfolioMetrics.defaultRate);

    document.getElementById('avgLoanTerm').textContent = `${Math.round(portfolioMetrics.avgTerm)} days`;
    document.getElementById('collectionRate').textContent = formatPercent(portfolioMetrics.collectionRate);
    document.getElementById('portfolioROI').textContent = formatPercent(portfolioMetrics.roi);

    generatePortfolioCharts(filteredLoans, portfolioMetrics);
}


/**
 * Filters loans based on selected state and time period.
 * @param {Array} loans - The array of all loans.
 * @param {string} stateFilter - The state code to filter by (or empty for all).
 * @param {string} timeFilter - The time period to filter by ('all', 'ytd', 'last12', etc.).
 * @returns {Array} The filtered array of loans.
 */
function filterLoansByStateAndTime(loans, stateFilter, timeFilter) {
    let filtered = loans;
    if (stateFilter) {
        filtered = filtered.filter(loan => loan.state === stateFilter);
    }

    if (timeFilter && timeFilter !== 'all') {
        const currentDate = new Date();
        let cutoffDate;
        switch (timeFilter) {
            case 'ytd': cutoffDate = new Date(currentDate.getFullYear(), 0, 1); break;
            case 'last12': cutoffDate = new Date(currentDate.getFullYear() - 1, currentDate.getMonth(), currentDate.getDate()); break;
            case 'last6': cutoffDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 6, currentDate.getDate()); break;
            case 'last3': cutoffDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 3, currentDate.getDate()); break;
        }
        if (cutoffDate) {
            filtered = filtered.filter(loan => new Date(loan.loanDate + "T00:00:00") >= cutoffDate);
        }
    }
    return filtered;
}

/**
 * Calculates key portfolio metrics from a list of loans.
 * @param {Array} loans - Filtered list of loans to analyze.
 * @returns {object} Object containing calculated metrics.
 */
function calculatePortfolioMetrics(loans) {
    const currentDate = new Date();
    // Ensure bulkPayoffDate is fetched from the correct input if it exists, otherwise default.
    const bulkPayoffDateEl = document.getElementById('bulkPayoffDate');
    const bulkPayoffDate = bulkPayoffDateEl?.value || currentDate.toISOString().split('T')[0];

    let totalPrincipal = 0;
    let totalInterestEarned = 0; // More accurate term
    let totalCollectedOrRolled = 0;
    let totalDaysToClose = 0; // For paid/refinanced loans
    let closedLoansCount = 0; // Paid or Refinanced
    let defaultedLoansCount = 0;

    loans.forEach(loan => {
        const principal = parseFloat(loan.loanAmount) || 0;
        totalPrincipal += principal;
        let loanEndDate;
        let payoffAmount;

        if (loan.isPaid) {
            closedLoansCount++;
            loanEndDate = new Date(loan.datePaid + "T00:00:00");
            payoffAmount = parseFloat(loan.actualPayoffReceived) || (typeof calculateFullLoanDetails === 'function' ? calculateFullLoanDetails(loan, loan.datePaid, true, false, null, true, loan.datePaid).totalPayoff : principal);
            totalCollectedOrRolled += payoffAmount;
            totalInterestEarned += (payoffAmount - principal);
        } else if (loan.isRefinanced) {
            closedLoansCount++;
            loanEndDate = new Date(loan.dateRefinanced + "T00:00:00");
            // 'actualPayoffReceived' stores the rolled amount for refinanced loans
            payoffAmount = parseFloat(loan.actualPayoffReceived) || (typeof calculateFullLoanDetails === 'function' ? calculateFullLoanDetails(loan, loan.dateRefinanced, false, true, null, true, loan.dateRefinanced).totalPayoff : principal);
            totalCollectedOrRolled += payoffAmount;
            totalInterestEarned += (payoffAmount - principal);
        } else if (loan.isDefaulted) {
            defaultedLoansCount++;
            // For defaults, interest earned is complex. Consider it 0 for this KPI or use potential recovery.
            // totalCollectedOrRolled might include recoveredAmount if that's how it's defined.
            totalCollectedOrRolled += parseFloat(loan.recoveredAmount) || 0;
            // Interest earned from defaulted loans is typically negative or zero from a portfolio yield perspective after write-off.
        } else { // Active loans
            // For active loans, interest earned up to bulkPayoffDate
            const activePayoffInfo = typeof calculateFullLoanDetails === 'function' ? calculateFullLoanDetails(loan, bulkPayoffDate, false, false, null, true, null) : { totalPayoff: principal };
            totalInterestEarned += (activePayoffInfo.totalPayoff - principal);
            // totalCollectedOrRolled does not include projected payoffs of active loans for ROI/Yield based on actuals
        }

        if(loanEndDate) {
            const loanStartDate = new Date(loan.loanDate + "T00:00:00");
            totalDaysToClose += Math.floor((loanEndDate - loanStartDate) / (1000 * 60 * 60 * 24));
        }
    });

    const yieldVal = totalPrincipal > 0 ? totalInterestEarned / totalPrincipal : 0;
    const defaultRateVal = loans.length > 0 ? defaultedLoansCount / loans.length : 0;
    const avgTermVal = closedLoansCount > 0 ? totalDaysToClose / closedLoansCount : 0;
    // Collection rate: (Paid + Refinanced) / (Paid + Refinanced + Defaulted + Active that should have closed)
    // This is a simplified version for now: (Paid + Refinanced) / Total
    const collectionRateVal = loans.length > 0 ? closedLoansCount / loans.length : 0;
    const roiVal = totalPrincipal > 0 ? (totalCollectedOrRolled - totalPrincipal) / totalPrincipal : 0;

    return {
        yield: yieldVal, defaultRate: defaultRateVal, avgTerm: avgTermVal,
        collectionRate: collectionRateVal, roi: roiVal,
        totalPrincipal, totalInterest: totalInterestEarned, totalCollected: totalCollectedOrRolled,
        closedLoans: closedLoansCount, defaultedLoans: defaultedLoansCount, totalLoans: loans.length
    };
}

/**
 * Generates and updates charts for the Portfolio Analytics tab.
 * @param {Array} loans - Filtered list of loans.
 * @param {object} metrics - Calculated portfolio metrics.
 */
function generatePortfolioCharts(loans, metrics) {
    const currentTheme = typeof getCurrentTheme === 'function' ? getCurrentTheme() : 'light';
    const chartTextColor = currentTheme === 'dark' ? '#cbd5e1' : '#6b7280';
    const chartGridColor = currentTheme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';
    const baseChartOptions = {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: chartTextColor, usePointStyle: true } } },
        scales: { x: { ticks: { color: chartTextColor }, grid: { color: chartGridColor } }, y: { ticks: { color: chartTextColor, callback: (val) => (val >= 1000 ? (val/1000)+'k' : val) }, grid: { color: chartGridColor }, beginAtZero: true } }
    };
    const pieDoughnutOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: chartTextColor, usePointStyle: true }, position: 'bottom' } } };


    // Portfolio Yield by State
    const stateYields = calculateYieldByState(loans);
    portfolioYieldChartInstance = createOptimizedChart('portfolioYieldChart', {
        type: 'bar',
        data: {
            labels: Object.keys(stateYields),
            datasets: [{ label: 'Portfolio Yield by State (%)', data: Object.values(stateYields).map(y => parseFloat((y * 100).toFixed(2))), backgroundColor: '#3b82f6' }]
        },
        options: {...baseChartOptions, scales: {...baseChartOptions.scales, y: {...baseChartOptions.scales.y, ticks: {callback: (val) => val + '%'}}}}
    });

    // Performance Timeline (Monthly Origination vs Collection)
    const timelineData = calculatePerformanceTimeline(loans); // This combines origination and collection
    performanceTimelineChartInstance = createOptimizedChart('performanceTimelineChart', {
        type: 'line',
        data: {
            labels: timelineData.labels,
            datasets: [
                { label: 'Originations ($)', data: timelineData.originations, borderColor: '#10b981', tension: 0.1, fill: false },
                { label: 'Collections ($)', data: timelineData.collections, borderColor: '#f59e0b', tension: 0.1, fill: false }
            ]
        },
        options: {...baseChartOptions, scales: {...baseChartOptions.scales, y: {...baseChartOptions.scales.y, ticks: {callback: (val) => '$' + (val/1000) + 'k'}}}}
    });

    // Risk Distribution by Amount (Portfolio-wide)
    const riskDataPortfolio = calculateRiskDistributionPortfolio(loans);
    riskDistributionPortfolioChartInstance = createOptimizedChart('riskDistributionChart', { // Ensure this ID is unique to this tab
        type: 'doughnut',
        data: {
            labels: ['Low Risk (<$1K)', 'Medium Risk ($1K-$3K)', 'High Risk (>$3K)'],
            datasets: [{ data: [riskDataPortfolio.low, riskDataPortfolio.medium, riskDataPortfolio.high], backgroundColor: ['#10b981', '#f59e0b', '#ef4444'] }]
        },
        options: pieDoughnutOptions
    });

    // Monthly Origination vs Collection (Bar chart, if different from timeline)
    // This seems redundant if performanceTimelineChart is already showing this. Assuming a different visualization or metric.
    // For now, let's make it a bar chart of the same data for variety or remove if truly redundant.
    originationCollectionChartInstance = createOptimizedChart('originationCollectionChart', {
        type: 'bar',
        data: {
            labels: timelineData.labels, // Use same labels from timelineData
            datasets: [
                { label: 'Originations ($)', data: timelineData.originations, backgroundColor: '#3b82f6' },
                { label: 'Collections ($)', data: timelineData.collections, backgroundColor: '#10b981' }
            ]
        },
        options: {...baseChartOptions, scales: {...baseChartOptions.scales, y: {...baseChartOptions.scales.y, ticks: {callback: (val) => '$' + (val/1000) + 'k'}}}}
    });
}


// Helper functions for Portfolio Analytics charts (can be further modularized if complex)
function calculateYieldByState(loans) {
    const stateData = {};
    loans.forEach(loan => {
        if (!stateData[loan.state]) stateData[loan.state] = { principal: 0, interest: 0 };
        const principal = parseFloat(loan.loanAmount) || 0;
        stateData[loan.state].principal += principal;
        if (loan.isPaid || loan.isRefinanced) {
            const payoff = parseFloat(loan.actualPayoffReceived) || (typeof calculateFullLoanDetails === 'function' ? calculateFullLoanDetails(loan, loan.datePaid || loan.dateRefinanced, true, true, null, true, loan.datePaid || loan.dateRefinanced).totalPayoff : principal);
            stateData[loan.state].interest += (payoff - principal);
        }
    });
    const yields = {};
    Object.keys(stateData).forEach(state => { yields[state] = stateData[state].principal > 0 ? stateData[state].interest / stateData[state].principal : 0; });
    return yields;
}

function calculatePerformanceTimeline(loans) {
    const monthlyData = {};
    const sortedLoans = [...loans].sort((a,b) => new Date(a.loanDate) - new Date(b.loanDate));

    sortedLoans.forEach(loan => {
        const loanDate = new Date(loan.loanDate + "T00:00:00");
        const monthKey = `${loanDate.getFullYear()}-${(loanDate.getMonth() + 1).toString().padStart(2, '0')}`;
        if (!monthlyData[monthKey]) monthlyData[monthKey] = { originations: 0, collections: 0 };
        monthlyData[monthKey].originations += parseFloat(loan.loanAmount) || 0;

        if (loan.isPaid && loan.datePaid) {
            const paidDate = new Date(loan.datePaid + "T00:00:00");
            const paidMonthKey = `${paidDate.getFullYear()}-${(paidDate.getMonth() + 1).toString().padStart(2, '0')}`;
            if (!monthlyData[paidMonthKey]) monthlyData[paidMonthKey] = { originations: 0, collections: 0 };
            monthlyData[paidMonthKey].collections += parseFloat(loan.actualPayoffReceived) || (typeof calculateFullLoanDetails === 'function' ? calculateFullLoanDetails(loan, loan.datePaid, true, false, null, true, loan.datePaid).totalPayoff : (parseFloat(loan.loanAmount) || 0));
        } else if (loan.isRefinanced && loan.dateRefinanced) {
             const refiDate = new Date(loan.dateRefinanced + "T00:00:00");
            const refiMonthKey = `${refiDate.getFullYear()}-${(refiDate.getMonth() + 1).toString().padStart(2, '0')}`;
            if (!monthlyData[refiMonthKey]) monthlyData[refiMonthKey] = { originations: 0, collections: 0 };
            monthlyData[refiMonthKey].collections += parseFloat(loan.actualPayoffReceived) || (typeof calculateFullLoanDetails === 'function' ? calculateFullLoanDetails(loan, loan.dateRefinanced, false, true, null, true, loan.dateRefinanced).totalPayoff : (parseFloat(loan.loanAmount) || 0));
        }
    });
    const sortedMonths = Object.keys(monthlyData).sort();
    return {
        labels: sortedMonths,
        originations: sortedMonths.map(m => monthlyData[m].originations),
        collections: sortedMonths.map(m => monthlyData[m].collections)
    };
}

function calculateRiskDistributionPortfolio(loans) { // Renamed
    const risk = { low: 0, medium: 0, high: 0 };
    loans.forEach(loan => {
        if (!loan.isPaid && !loan.isRefinanced && !loan.isDefaulted) { // Only active loans for risk distribution
            const amount = parseFloat(loan.loanAmount) || 0;
            if (amount < 1000) risk.low++;
            else if (amount <= 3000) risk.medium++;
            else risk.high++;
        }
    });
    return risk;
}

// Initialize this tab if/when it becomes active
document.addEventListener('DOMContentLoaded', () => {
    populatePortfolioStateDropdown();
    // Initial generation if this tab is active by default or data is pre-loaded
    // generatePortfolioAnalytics(); // Call this when tab becomes active
});
