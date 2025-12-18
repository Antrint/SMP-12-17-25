// Reports & Analytics Tab Logic (Admin Only)

// Assumes utility functions like `formatCurrency`, `showMessage` are available.
// Assumes `ALL_STATES` is available for state name mapping if needed.

let refreshAnalyticsInProgress = false;
let lastAnalyticsRefreshTime = 0;
const ANALYTICS_REFRESH_COOLDOWN = 3000; // 3 seconds

/**
 * Downloads the state performance comparison Excel report.
 * Applies date filters if set.
 */
async function downloadStateComparisonReport() {
    try {
        const startDate = document.getElementById('analytics-start-date')?.value || '';
        const endDate = document.getElementById('analytics-end-date')?.value || '';

        let url = '/api/analytics/reports/state-comparison/excel';
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        if (params.toString()) url += '?' + params.toString();

        if(typeof showMessage === 'function') showMessage('Generating state comparison report...', 'info', 5000);

        if (typeof downloadAnalyticsReportAPI !== 'function') throw new Error("API function downloadAnalyticsReportAPI not available.");
        const blob = await downloadAnalyticsReportAPI('state-comparison', params.toString()); // API call
        const downloadUrl = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = `State_Comparison_Report_${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(downloadUrl);

        if(typeof showMessage === 'function') showMessage('State comparison report downloaded successfully.', 'success');
    } catch (error) {
        console.error('Error downloading state comparison report:', error);
        if(typeof showMessage === 'function') showMessage(`Error generating report: ${error.message}`, 'error');
    }
}

/**
 * Downloads the loan portfolio Excel report.
 * Applies date filters and a limit.
 */
async function downloadPortfolioReport() {
    try {
        const startDate = document.getElementById('analytics-start-date')?.value || '';
        const endDate = document.getElementById('analytics-end-date')?.value || '';

        let url = '/api/analytics/reports/portfolio/excel';
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        params.append('limit', '5000'); // Example limit
        if (params.toString()) url += '?' + params.toString();

        if(typeof showMessage === 'function') showMessage('Generating portfolio report...', 'info', 5000);

        if (typeof downloadAnalyticsReportAPI !== 'function') throw new Error("API function downloadAnalyticsReportAPI not available.");
        const blob = await downloadAnalyticsReportAPI('portfolio', params.toString()); // API call
        const downloadUrl = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = downloadUrl;
        link.download = `Loan_Portfolio_Report_${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(downloadUrl);

        if(typeof showMessage === 'function') showMessage('Portfolio report downloaded successfully.', 'success');
    } catch (error) {
        console.error('Error downloading portfolio report:', error);
        if(typeof showMessage === 'function') showMessage(`Error generating report: ${error.message}`, 'error');
    }
}

/**
 * Refreshes all analytics data displayed on the tab, applying date filters.
 * Includes rate limiting.
 */
async function refreshAnalyticsData() {
    const now = Date.now();
    if (refreshAnalyticsInProgress) {
        console.log('Analytics refresh already in progress.');
        return;
    }
    if (now - lastAnalyticsRefreshTime < ANALYTICS_REFRESH_COOLDOWN) {
        console.log('Analytics refresh called too soon.');
        // Optionally show a message to the user
        // if(typeof showMessage === 'function') showMessage('Please wait a moment before refreshing again.', 'info');
        return;
    }

    refreshAnalyticsInProgress = true;
    lastAnalyticsRefreshTime = now;
    if(typeof showLoading === 'function') showLoading('Refreshing analytics data...');

    try {
        const startDate = document.getElementById('analytics-start-date')?.value || '';
        const endDate = document.getElementById('analytics-end-date')?.value || '';
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        const queryString = params.toString() ? '?' + params.toString() : '';

        // Ensure API functions are available
        if (typeof fetchAnalyticsSummaryAPI !== 'function' ||
            typeof fetchAnalyticsRankingsAPI !== 'function' ||
            typeof fetchAnalyticsStateComparisonAPI !== 'function') {
            throw new Error("Core analytics API functions are not available.");
        }

        // Fetch summary data
        const summaryData = await fetchAnalyticsSummaryAPI(queryString);
        if (summaryData.success) updateAnalyticsSummary(summaryData.data);
        // Note: handleApiResponse in api.js would throw on non-ok, so no need to check response.ok here

        // Fetch rankings data
        const rankingsData = await fetchAnalyticsRankingsAPI(queryString);
        if (rankingsData.success) updateStateRankings(rankingsData.data);

        // Fetch state comparison data
        const stateMetricsData = await fetchAnalyticsStateComparisonAPI(queryString);
        if (stateMetricsData.success) updateStateMetrics(stateMetricsData.data);

        console.log('Analytics data refreshed.');
    } catch (error) {
        console.error('Error refreshing analytics data:', error);
        if(typeof showMessage === 'function') showMessage(`Error loading analytics: ${error.message}`, 'error');
    } finally {
        if(typeof hideLoading === 'function') hideLoading();
        refreshAnalyticsInProgress = false;
    }
}

/**
 * Updates the summary cards with new data.
 * @param {object} data - Summary data from the API.
 */
function updateAnalyticsSummary(data) {
    const overview = data.overview || {};
    document.getElementById('summary-total-loans').textContent = (overview.totalLoans || 0).toLocaleString();
    document.getElementById('summary-total-volume').textContent = formatCurrency(overview.totalVolume || 0);
    document.getElementById('summary-default-rate').textContent = `${(overview.overallDefaultRate || 0).toFixed(1)}%`;
    document.getElementById('summary-profit-margin').textContent = `${(overview.overallProfitMargin || 0).toFixed(1)}%`;

    const alertsContainer = document.getElementById('risk-alerts-content');
    if (alertsContainer) {
        if (data.alerts && data.alerts.length > 0) {
            alertsContainer.innerHTML = data.alerts.map(alert => `
                <div class="p-2 rounded text-sm ${alert.type === 'high-risk' ? 'bg-red-100 text-red-800 dark:bg-red-900/20 dark:text-red-400' : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400'}">
                    <strong>${alert.state}:</strong> ${alert.message}
                </div>
            `).join('');
        } else {
            alertsContainer.innerHTML = '<div class="p-2 text-green-600 dark:text-green-400 text-sm">No critical risk alerts.</div>';
        }
    }
}

/**
 * Updates the state performance rankings display.
 * @param {object} rankingsData - Rankings data from the API.
 */
function updateStateRankings(rankingsData) {
    const rankingsContainer = document.getElementById('state-rankings-content');
    if (!rankingsContainer) return;

    if (rankingsData.overall && rankingsData.overall.length > 0) {
        rankingsContainer.innerHTML = rankingsData.overall.map((item, index) => `
            <div class="flex justify-between items-center p-2 border-b dark:border-slate-600 last:border-b-0">
                <div class="flex items-center space-x-2">
                    <span class="w-6 h-6 rounded-full bg-blue-500 text-white text-xs flex items-center justify-center">${index + 1}</span>
                    <span class="font-medium dark:text-slate-200">${item.state}</span>
                </div>
                <span class="text-sm text-gray-600 dark:text-slate-400">Score: ${item.score.toFixed(2)}</span>
            </div>
        `).join('');
    } else {
        rankingsContainer.innerHTML = '<div class="p-4 text-center text-gray-500 dark:text-slate-400">No ranking data available for the selected period.</div>';
    }
}

/**
 * Updates the state metrics display section.
 * @param {object} comparisonData - State comparison data from the API.
 */
function updateStateMetrics(comparisonData) {
    const metricsContainer = document.getElementById('state-metrics-content');
    if (!metricsContainer) return;

    if (comparisonData.states && Object.keys(comparisonData.states).length > 0) {
        const stateEntries = Object.entries(comparisonData.states);
        metricsContainer.innerHTML = `<div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${stateEntries.map(([state, metrics]) => `
                <div class="p-3 border dark:border-slate-700 rounded-lg bg-gray-50 dark:bg-slate-800">
                    <h4 class="font-medium mb-2 text-blue-600 dark:text-blue-400">${ALL_STATES[state] || state}</h4>
                    <div class="space-y-1 text-sm">
                        <div class="flex justify-between"><span class="text-gray-600 dark:text-slate-400">Loans:</span> <span class="dark:text-slate-200">${(metrics.loanStatistics?.totalLoans || 0).toLocaleString()}</span></div>
                        <div class="flex justify-between"><span class="text-gray-600 dark:text-slate-400">Volume:</span> <span class="dark:text-slate-200">${formatCurrency(metrics.loanStatistics?.totalVolume || 0)}</span></div>
                        <div class="flex justify-between"><span class="text-gray-600 dark:text-slate-400">Default Rate:</span> <span class="${(metrics.keyPerformanceIndicators?.defaultRate || 0) > 15 ? 'text-red-500' : 'text-green-500'} dark:text-${(metrics.keyPerformanceIndicators?.defaultRate || 0) > 15 ? 'red-400' : 'green-400'}">${(metrics.keyPerformanceIndicators?.defaultRate || 0).toFixed(1)}%</span></div>
                        <div class="flex justify-between"><span class="text-gray-600 dark:text-slate-400">Risk Level:</span> <span class="${metrics.riskProfile?.riskLevel === 'High' ? 'text-red-500' : metrics.riskProfile?.riskLevel === 'Medium' ? 'text-yellow-500' : 'text-green-500'} dark:text-${metrics.riskProfile?.riskLevel === 'High' ? 'red-400' : metrics.riskProfile?.riskLevel === 'Medium' ? 'yellow-400' : 'green-400'}">${metrics.riskProfile?.riskLevel || 'N/A'}</span></div>
                    </div>
                </div>
            `).join('')}
        </div>`;
    } else {
        metricsContainer.innerHTML = '<div class="p-4 text-center text-gray-500 dark:text-slate-400">No state-specific metrics available for the selected period.</div>';
    }
}


/**
 * Initializes default date filters for the analytics tab.
 */
function initializeAnalyticsFilters() {
    const today = new Date().toISOString().split('T')[0];
    const startOfYear = new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0];

    const startDateInput = document.getElementById('analytics-start-date');
    const endDateInput = document.getElementById('analytics-end-date');

    if (startDateInput && !startDateInput.value) startDateInput.value = startOfYear;
    if (endDateInput && !endDateInput.value) endDateInput.value = today;
}

/**
 * Clears the date filters and refreshes analytics data.
 */
function clearAnalyticsFilters() {
    const startDateInput = document.getElementById('analytics-start-date');
    const endDateInput = document.getElementById('analytics-end-date');
    if(startDateInput) startDateInput.value = '';
    if(endDateInput) endDateInput.value = '';
    refreshAnalyticsData();
}

// Initialize analytics filters when page loads
document.addEventListener('DOMContentLoaded', () => {
    initializeAnalyticsFilters();
    // Consider calling refreshAnalyticsData() when the tab becomes active
    // if it's not the default active tab.
});
