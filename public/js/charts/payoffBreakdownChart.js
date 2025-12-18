// Logic for the Payoff Breakdown Doughnut Chart

let payoffBreakdownChartInstance = null; // Holds the Chart.js instance

/**
 * Updates or creates the payoff breakdown doughnut chart.
 * @param {object} calculationResults - The main calculation results object.
 * @param {string} loanState - The current loan state (e.g., 'CO', 'IL').
 */
function updatePayoffBreakdownChart(calculationResults, loanState) {
    const { principal, totalInterest, totalDC, ilAdminFeeCharged, additionalCharges } = calculationResults;

    const chartCanvasId = 'payoffBreakdownChart';
    const ctx = document.getElementById(chartCanvasId)?.getContext('2d');
    if (!ctx) {
        console.error('Payoff breakdown chart canvas not found.');
        return;
    }

    let labels = ['Principal'];
    let dataValues = [principal];
    let backgroundColors = ['#3b82f6']; // Blue for Principal

    if (totalInterest > 0) {
        labels.push('Total Interest');
        dataValues.push(totalInterest);
        backgroundColors.push('#f59e0b'); // Orange for Interest
    }

    if (loanState === 'CO' && totalDC > 0) {
        labels.push('Deferred Charges (CO)');
        dataValues.push(totalDC);
        backgroundColors.push('#ef4444'); // Red for DC
    }

    // Use ilAdminFeeCharged for IL Admin Fee, TN Annual Fees, OH/KY Processing Fee, or Other State Admin/Processing Fee
    if (ilAdminFeeCharged > 0) {
        let feeLabel = 'Fee';
        if (loanState === 'IL') feeLabel = 'IL Admin Fee';
        else if (loanState === 'TN') feeLabel = 'TN Annual Fees';
        else if (loanState === 'OH') feeLabel = 'OH Processing Fee';
        else if (loanState === 'KY') feeLabel = 'KY Processing Fee';
        else if (!['CO'].includes(loanState)) { // For "Other" states
             feeLabel = `${loanState} ${calculationResults.use_oh_style_calc ? 'Processing Fee' : 'Admin Fee'}`;
        }

        if(loanState !== 'CO'){ // Only add if not CO, as CO doesn't use this field for its own charges
            labels.push(feeLabel);
            dataValues.push(ilAdminFeeCharged);
            backgroundColors.push('#8b5cf6'); // Purple for this fee type
        }
    }

    // Current additional charges (FedEx, UCC, etc.)
    // calculationResults.additionalCharges contains current + accumulated. We only want current for this loan's breakdown.
    const currentLoanAdditionalCharges = calculationResults.currentAdditionalCharge;
    if (currentLoanAdditionalCharges > 0) {
        labels.push('Other Charges');
        dataValues.push(currentLoanAdditionalCharges);
        backgroundColors.push('#10b981'); // Green for Other Charges
    }

    // Filter out zero values to prevent tiny/invisible slices
    const filteredLabels = [];
    const filteredDataValues = [];
    const filteredBackgroundColors = [];

    dataValues.forEach((value, index) => {
        if (value > 0) {
            filteredLabels.push(labels[index]);
            filteredDataValues.push(value);
            filteredBackgroundColors.push(backgroundColors[index]);
        }
    });

    const chartData = {
        labels: filteredLabels,
        datasets: [{
            data: filteredDataValues,
            backgroundColor: filteredBackgroundColors,
            hoverOffset: 4
        }]
    };

    const currentTheme = typeof getCurrentTheme === 'function' ? getCurrentTheme() : 'light';
    const legendLabelColor = currentTheme === 'dark' ? '#cbd5e1' : '#6b7280';

    const chartConfig = {
        type: 'doughnut',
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
                            if (label) {
                                label += ': ';
                            }
                            if (context.parsed !== null) {
                                label += formatCurrency(context.parsed); // Use formatCurrency from utils.js
                            }
                            return label;
                        }
                    }
                },
                title: {
                    display: false // Title is handled by the H3 above the chart
                }
            },
            cutout: '50%' // Makes it a doughnut chart
        }
    };

    // Use createOptimizedChart from utils.js
    if (typeof createOptimizedChart === 'function') {
        payoffBreakdownChartInstance = createOptimizedChart(chartCanvasId, chartConfig);
    } else {
        console.error('createOptimizedChart function is not available. Ensure utils.js is loaded.');
        // Fallback to basic chart creation if optimized one isn't available
        if (payoffBreakdownChartInstance) payoffBreakdownChartInstance.destroy();
        payoffBreakdownChartInstance = new Chart(ctx, chartConfig);
    }
}

/**
 * Destroys the payoff breakdown chart instance if it exists.
 */
function destroyPayoffBreakdownChart() {
    if (payoffBreakdownChartInstance) {
        payoffBreakdownChartInstance.destroy();
        payoffBreakdownChartInstance = null;
    }
     // Also, clear the canvas as destroy might not always do it.
    const canvas = document.getElementById('payoffBreakdownChart');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}
