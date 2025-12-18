// Main Chart Controller for the Calculator Tab

// These will hold instances of individual charts, initialized by their respective modules
// For example:
// let payoffBreakdownChartInstance, periodGrowthChartInstance, etc.;

/**
 * Updates all charts displayed on the calculator tab.
 * It calls the specific update functions for each chart.
 * Relies on global `calculationResults` and `currentLoadedLoanForCalc` (from app.js or main calculator scope).
 * Also relies on chart-specific update functions being available (e.g., `updatePayoffBreakdownChart`).
 */
function updateCharts() {
    const chartLoanIdentifierEl = document.getElementById('chartLoanIdentifier');
    const loanState = document.getElementById('loanState')?.value; // Used by individual chart functions

    // Check if data is available to render charts
    if (typeof currentLoadedLoanForCalc === 'undefined' || !currentLoadedLoanForCalc ||
        typeof calculationResults === 'undefined' || !calculationResults || calculationResults.principal <= 0) {

        if (chartLoanIdentifierEl) {
            chartLoanIdentifierEl.textContent = 'Load a loan or enter details to view charts.';
        }
        // Destroy existing charts if no data or invalid data
        if (typeof destroyPayoffBreakdownChart === 'function') destroyPayoffBreakdownChart();
        if (typeof destroyPeriodGrowthChart === 'function') destroyPeriodGrowthChart();
        if (typeof destroyInterestAccumulationChart === 'function') destroyInterestAccumulationChart();
        if (typeof destroyCostDistributionChart === 'function') destroyCostDistributionChart();

        // Clear summary metrics below charts
        document.getElementById('chartTotalCost').textContent = '$0.00';
        document.getElementById('chartInterestRatio').textContent = '0.00%';
        document.getElementById('chartEffectiveAPR').textContent = 'N/A';
        document.getElementById('chartPeriods').textContent = '0';
        return;
    }

    if (chartLoanIdentifierEl) {
        chartLoanIdentifierEl.textContent = `Charts for: ${currentLoadedLoanForCalc.borrowerName} - Loan #${currentLoadedLoanForCalc.loanNumber} (${loanState})`;
    }

    // Call individual chart update functions
    // These functions are expected to be defined in their own files (e.g., payoffBreakdownChart.js)
    // and use `createOptimizedChart` from utils.js
    if (typeof updatePayoffBreakdownChart === 'function') {
        updatePayoffBreakdownChart(calculationResults, loanState);
    }
    if (typeof updatePeriodGrowthChart === 'function') {
        updatePeriodGrowthChart(calculationResults, loanState);
    }
    if (typeof updateInterestAccumulationChart === 'function') {
        updateInterestAccumulationChart(calculationResults, loanState);
    }
    if (typeof updateCostDistributionChart === 'function') {
        updateCostDistributionChart(calculationResults, loanState);
    }

    // Update summary metrics below charts
    const { principal, totalInterest, totalDC, numberofPeriods, totalPayoff, totalDays } = calculationResults;
    const totalFinanceCharges = totalInterest + (loanState === 'CO' ? totalDC : 0) + (calculationResults.ilAdminFeeCharged || 0);

    document.getElementById('chartTotalCost').textContent = formatCurrency(totalPayoff);
    document.getElementById('chartInterestRatio').textContent = principal > 0 ? formatPercent(totalFinanceCharges / principal) : 'N/A';

    let effectiveAPRText = 'N/A';
    if (loanState === 'CO') {
        const effectiveAPRVal = (totalDays > 0 && principal > 0) ? (totalFinanceCharges / principal) / (totalDays / 365.25) : 0;
        effectiveAPRText = formatPercent(effectiveAPRVal);
    } else if (loanState === 'OH' || loanState === 'KY' || (calculationResults.use_oh_style_calc && !['CO','IL','TN'].includes(loanState))) {
        // For OH/KY/Other(OH-Style), APR is essentially the stated annual rate due to continuous compounding logic
        const ohRate = calculationResults.oh_annual_interest_rate || calculationResults.ky_annual_interest_rate || calculationResults.other_state_annual_rate;
        if (ohRate) effectiveAPRText = formatPercent(ohRate);
    }
    // IL and TN are typically not expressed with an "effective APR" in the same way due to block/simple interest.
    document.getElementById('chartEffectiveAPR').textContent = effectiveAPRText;
    document.getElementById('chartPeriods').textContent = numberofPeriods.toString();
}

// Functions to destroy individual charts (called when data is invalid or tab switched)
// These would be called by updateCharts if data is invalid, or by a tab switch handler.

function destroyAllCalculatorCharts() {
    if (typeof destroyPayoffBreakdownChart === 'function') destroyPayoffBreakdownChart();
    if (typeof destroyPeriodGrowthChart === 'function') destroyPeriodGrowthChart();
    if (typeof destroyInterestAccumulationChart === 'function') destroyInterestAccumulationChart();
    if (typeof destroyCostDistributionChart === 'function') destroyCostDistributionChart();
}

// Note: The actual chart drawing functions (updatePayoffBreakdownChart, etc.)
// will be in separate files like public/js/charts/payoffBreakdownChart.js
// They will use createOptimizedChart from utils.js.
// This file (mainChartController.js) just orchestrates their updates.
// Global variables for chart instances (e.g., `payoffBreakdownChart`) will be declared
// within their respective chart module files to avoid polluting global scope further.
// This controller can call their update/destroy functions which manage those instances.
