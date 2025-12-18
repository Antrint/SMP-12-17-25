// Logic for the Interest Accumulation Bar Chart

let interestAccumulationChartInstance = null; // Holds the Chart.js instance

/**
 * Updates or creates the interest accumulation bar chart.
 * Shows cumulative interest and, for CO loans, cumulative deferred charges.
 * @param {object} calculationResults - The main calculation results object.
 * @param {string} loanState - The current loan state (e.g., 'CO', 'IL').
 */
function updateInterestAccumulationChart(calculationResults, loanState) {
    const { periods } = calculationResults;
    const chartCanvasId = 'interestAccumulationChart';
    const ctx = document.getElementById(chartCanvasId)?.getContext('2d');

    if (!ctx || !periods || periods.length === 0) {
        console.warn('Interest accumulation chart canvas not found or no period data.');
        destroyInterestAccumulationChart();
        return;
    }

    const labels = periods.map(p => {
         if (loanState === 'OH' || loanState === 'KY' || (calculationResults.use_oh_style_calc && !['CO','IL','TN'].includes(loanState))) {
            return p.period; // e.g., "6 mo"
        }
        return `Period ${p.period}`;
    });

    const cumulativeInterests = periods.map(p => p.cumulativeInterest);
    const datasets = [{
        label: 'Cumulative Interest',
        data: cumulativeInterests,
        backgroundColor: '#f59e0b' // Orange
    }];

    if (loanState === 'CO') {
        const cumulativeDCs = periods.map(p => p.cumulativeDC);
        if (cumulativeDCs.some(dc => dc > 0)) { // Only add if there are DC values
            datasets.push({
                label: 'Cumulative DC (CO)',
                data: cumulativeDCs,
                backgroundColor: '#ef4444' // Red
            });
        }
    } else if (loanState === 'TN') {
        const cumulativeAnnualFees = periods.map(p => p.annualFees || 0);
         if (cumulativeAnnualFees.some(fee => fee > 0)) {
            datasets.push({
                label: 'Cumulative Annual Fees (TN)',
                data: cumulativeAnnualFees,
                backgroundColor: '#8b5cf6' // Purple for TN Fees
            });
        }
    }
    // For OH/KY/Other(OH-Style), processing fee is part of principal in `calculateFullLoanDetails`, not shown as separate accumulation here.
    // Their "interest" shown in `periods` is the "Funding Charge".

    const currentTheme = typeof getCurrentTheme === 'function' ? getCurrentTheme() : 'light';
    const textColor = currentTheme === 'dark' ? '#cbd5e1' : '#6b7280';
    const gridColor = currentTheme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';

    const chartConfig = {
        type: 'bar',
        data: {
            labels: labels,
            datasets: datasets
        },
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
                    grid: { color: gridColor },
                    stacked: true // Stack bars if multiple datasets (e.g., CO with DC)
                },
                y: {
                    ticks: {
                        color: textColor,
                        callback: function(value) { return formatCurrency(value); }
                    },
                    grid: { color: gridColor },
                    stacked: true, // Stack bars
                    beginAtZero: true
                }
            }
        }
    };

    if (typeof createOptimizedChart === 'function') {
        interestAccumulationChartInstance = createOptimizedChart(chartCanvasId, chartConfig);
    } else {
        console.error('createOptimizedChart function is not available.');
        if (interestAccumulationChartInstance) interestAccumulationChartInstance.destroy();
        interestAccumulationChartInstance = new Chart(ctx, chartConfig);
    }
}

/**
 * Destroys the interest accumulation chart instance if it exists.
 */
function destroyInterestAccumulationChart() {
    if (interestAccumulationChartInstance) {
        interestAccumulationChartInstance.destroy();
        interestAccumulationChartInstance = null;
    }
    const canvas = document.getElementById('interestAccumulationChart');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
}
