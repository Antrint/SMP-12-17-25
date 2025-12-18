// Logic for the Cost Distribution Pie Chart

let costDistributionChartInstance = null; // Holds the Chart.js instance

/**
 * Updates or creates the cost distribution pie chart.
 * Shows breakdown of loan amount vs. total finance charges.
 * @param {object} calculationResults - The main calculation results object.
 * @param {string} loanState - The current loan state (e.g., 'CO', 'IL').
 */
function updateCostDistributionChart(calculationResults, loanState) {
    const { principal, totalInterest, totalDC, ilAdminFeeCharged, additionalCharges, use_oh_style_calc } = calculationResults;
    const chartCanvasId = 'costDistributionChart';
    const ctx = document.getElementById(chartCanvasId)?.getContext('2d');

    if (!ctx || principal <= 0) { // Chart needs principal to make sense
        console.warn('Cost distribution chart canvas not found or principal is zero/negative.');
        destroyCostDistributionChart();
        return;
    }

    let loanAmountForChart = loanDetailsObj.loanAmount; // The actual amount funded, before any fees are added to principal for calculation

    // Adjust "principal" for display if it includes fees (OH, KY, Other OH-style)
    if (loanState === 'OH' || loanState === 'KY' || (use_oh_style_calc && !['CO','IL','TN'].includes(loanState))) {
        // `calculationResults.principal` for these states already includes the processing fee.
        // For the cost distribution, we want to show the original loan amount vs total finance charges.
        // The `ilAdminFeeCharged` in `calculationResults` holds the processing fee for these states.
        loanAmountForChart = calculationResults.principal - (calculationResults.ilAdminFeeCharged || 0);
    } else {
        loanAmountForChart = calculationResults.principal;
    }


    // Total finance charges include interest, DC (for CO), and relevant fees.
    // `calculationResults.totalInterest` for OH/KY/Other(OH-style) is already the "Funding Charge" (Total Payoff - (Loan Amount + Processing Fee))
    // `calculationResults.ilAdminFeeCharged` holds Admin Fee (IL), Annual Fees (TN), Processing Fee (OH/KY/Other-OH)
    // `calculationResults.additionalCharges` holds other user-inputted charges (FedEx, etc.)

    let totalFinanceCharges = totalInterest;
    if (loanState === 'CO') {
        totalFinanceCharges += totalDC;
    } else if (loanState === 'IL' || (!['CO', 'TN', 'OH', 'KY'].includes(loanState) && !use_oh_style_calc)) {
        totalFinanceCharges += (ilAdminFeeCharged || 0);
    } else if (loanState === 'TN') {
        totalFinanceCharges += (ilAdminFeeCharged || 0); // TN Annual fees are in ilAdminFeeCharged
    }
    // For OH/KY/Other(OH-style), totalInterest IS the funding charge (which includes the effect of the processing fee being part of principal for calc).
    // So, we don't add ilAdminFeeCharged (processing fee) again here.

    // Add current loan's specific additional charges (FedEx, UCC, etc.) to finance charges for all states
    totalFinanceCharges += (calculationResults.currentAdditionalCharge || 0);


    const labels = ['Loan Amount Funded', 'Total Finance Charges'];
    const dataValues = [loanAmountForChart, totalFinanceCharges];
    // Ensure no negative finance charges for chart display (can happen if actual payoff is less than principal)
    if (dataValues[1] < 0) dataValues[1] = 0;


    const backgroundColors = ['#3b82f6', '#ef4444']; // Blue for Loan Amount, Red for Finance Charges

    const chartData = {
        labels: labels,
        datasets: [{
            data: dataValues,
            backgroundColor: backgroundColors,
            hoverOffset: 4
        }]
    };

    const currentTheme = typeof getCurrentTheme === 'function' ? getCurrentTheme() : 'light';
    const legendLabelColor = currentTheme === 'dark' ? '#cbd5e1' : '#6b7280';

    const chartConfig = {
        type: 'pie',
        data: chartData,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        color: legendLabelColor,
                        usePointStyle: true,
                        boxWidth: 10,
                        padding: 15
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            let label = context.label || '';
                            if (label) label += ': ';
                            if (context.parsed !== null) label += formatCurrency(context.parsed);
                            return label;
                        }
                    }
                },
                title: {
                    display: false
                }
            }
        }
    };

    if (typeof createOptimizedChart === 'function') {
        costDistributionChartInstance = createOptimizedChart(chartCanvasId, chartConfig);
    } else {
        console.error('createOptimizedChart function is not available.');
        if (costDistributionChartInstance) costDistributionChartInstance.destroy();
        costDistributionChartInstance = new Chart(ctx, chartConfig);
    }
}

/**
 * Destroys the cost distribution chart instance if it exists.
 */
function destroyCostDistributionChart() {
    if (costDistributionChartInstance) {
        costDistributionChartInstance.destroy();
        costDistributionChartInstance = null;
    }
    const canvas = document.getElementById('costDistributionChart');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}
