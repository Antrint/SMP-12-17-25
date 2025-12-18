// Logic for the Period Growth Line Chart

let periodGrowthChartInstance = null; // Holds the Chart.js instance

/**
 * Updates or creates the period growth line chart.
 * Shows ending balance per period for CO loans, or total owed for IL/Other.
 * @param {object} calculationResults - The main calculation results object.
 * @param {string} loanState - The current loan state (e.g., 'CO', 'IL').
 */
function updatePeriodGrowthChart(calculationResults, loanState) {
    const { periods } = calculationResults;
    const chartCanvasId = 'periodGrowthChart';
    const ctx = document.getElementById(chartCanvasId)?.getContext('2d');

    if (!ctx || !periods || periods.length === 0) {
        console.warn('Period growth chart canvas not found or no period data.');
        destroyPeriodGrowthChart(); // Ensure any old chart is removed
        return;
    }

    const labels = periods.map(p => {
        if (loanState === 'OH' || loanState === 'KY' || (calculationResults.use_oh_style_calc && !['CO','IL','TN'].includes(loanState))) { // OH/KY/Other(OH-Style) use month labels
            return p.period; // p.period is like "6 mo", "12 mo"
        }
        return `Period ${p.period}`;
    });
    const dataValues = periods.map(p => p.endingBalance);

    let chartLabel = 'Ending Balance by Period';
    if (loanState === 'IL' || (!['CO', 'TN', 'OH', 'KY'].includes(loanState) && !calculationResults.use_oh_style_calc) ) {
        chartLabel = 'Total Owed by Period';
    } else if (loanState === 'TN') {
        chartLabel = 'Total Owed (incl. Annual Fees) by Period';
    } else if (loanState === 'OH' || loanState === 'KY' || (calculationResults.use_oh_style_calc && !['CO','IL','TN'].includes(loanState))) {
        chartLabel = 'Total Owed (incl. Processing Fee) by Period';
    }


    const chartData = {
        labels: labels,
        datasets: [{
            label: chartLabel,
            data: dataValues,
            borderColor: '#10b981', // Green
            backgroundColor: 'rgba(16, 185, 129, 0.1)', // Light green fill
            tension: 0.1,
            fill: true
        }]
    };

    const currentTheme = typeof getCurrentTheme === 'function' ? getCurrentTheme() : 'light';
    const textColor = currentTheme === 'dark' ? '#cbd5e1' : '#6b7280';
    const gridColor = currentTheme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';

    const chartConfig = {
        type: 'line',
        data: chartData,
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: { color: textColor, usePointStyle: true, boxWidth: 10, padding: 15 }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            let label = context.dataset.label || '';
                            if (label) label += ': ';
                            if (context.parsed.y !== null) label += formatCurrency(context.parsed.y);
                            return label;
                        }
                    }
                }
            },
            scales: {
                x: {
                    ticks: { color: textColor },
                    grid: { color: gridColor }
                },
                y: {
                    ticks: {
                        color: textColor,
                        callback: function(value) { return formatCurrency(value); }
                    },
                    grid: { color: gridColor },
                    beginAtZero: false // Start y-axis near the lowest data point
                }
            }
        }
    };

    if (typeof createOptimizedChart === 'function') {
        periodGrowthChartInstance = createOptimizedChart(chartCanvasId, chartConfig);
    } else {
        console.error('createOptimizedChart function is not available.');
        if (periodGrowthChartInstance) periodGrowthChartInstance.destroy();
        periodGrowthChartInstance = new Chart(ctx, chartConfig);
    }
}

/**
 * Destroys the period growth chart instance if it exists.
 */
function destroyPeriodGrowthChart() {
    if (periodGrowthChartInstance) {
        periodGrowthChartInstance.destroy();
        periodGrowthChartInstance = null;
    }
    const canvas = document.getElementById('periodGrowthChart');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}
