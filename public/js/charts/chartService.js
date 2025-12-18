// public/js/charts/chartService.js
// Manages Chart.js instances and updates.

(function(App, UIUtils) {
    'use strict';

    window.ChartService = {
        chartInstances: {}, // Stores all chart.js instances by canvas ID

        // Default chart options
        getDefaultChartOptions: function(theme) {
            const chartTextColor = theme === 'dark' ? '#cbd5e1' : '#6b7280';
            const chartGridColor = theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';
            return {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: chartTextColor },
                        position: 'top', // Default legend position
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false,
                        backgroundColor: theme === 'dark' ? 'rgba(30, 41, 59, 0.9)' : 'rgba(255, 255, 255, 0.9)',
                        titleColor: chartTextColor,
                        bodyColor: chartTextColor,
                        borderColor: chartGridColor,
                        borderWidth: 1
                    }
                },
                scales: {
                    x: {
                        ticks: { color: chartTextColor, autoSkip: true, maxRotation: 0, minRotation: 0 },
                        grid: { color: chartGridColor, drawOnChartArea: true }
                    },
                    y: {
                        ticks: { color: chartTextColor },
                        grid: { color: chartGridColor, drawOnChartArea: true },
                        beginAtZero: true
                    }
                },
                animation: {
                    duration: 500 // Faster default animation
                },
                elements: {
                    line: {
                        tension: 0.3 // Smoother lines
                    }
                }
            };
        },

        getDefaultPieDoughnutOptions: function(theme) {
            const chartTextColor = theme === 'dark' ? '#cbd5e1' : '#6b7280';
            return {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: chartTextColor },
                        position: 'top',
                    },
                     tooltip: {
                        backgroundColor: theme === 'dark' ? 'rgba(30, 41, 59, 0.9)' : 'rgba(255, 255, 255, 0.9)',
                        titleColor: chartTextColor,
                        bodyColor: chartTextColor,
                        callbacks: {
                            label: function(context) {
                                let label = context.label || '';
                                if (label) {
                                    label += ': ';
                                }
                                if (context.parsed !== null) {
                                    label += AppUtils.formatCurrency ? AppUtils.formatCurrency(context.parsed) : context.parsed;
                                }
                                return label;
                            }
                        }
                    }
                },
                animation: {
                    duration: 500
                }
            };
        },

        createOrUpdateChart: function(canvasId, type, data, options) {
            if (this.chartInstances[canvasId]) {
                this.chartInstances[canvasId].destroy();
            }
            const ctx = document.getElementById(canvasId);
            if (ctx) {
                this.chartInstances[canvasId] = new Chart(ctx, { type, data, options });
            } else {
                console.warn(`Canvas element with ID '${canvasId}' not found.`);
            }
        },

        updateChartTheme: function() {
            const currentTheme = UIUtils.getCurrentTheme();
            const chartTextColor = currentTheme === 'dark' ? '#cbd5e1' : '#6b7280';
            const chartGridColor = currentTheme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';

            for (const chartId in this.chartInstances) {
                const chart = this.chartInstances[chartId];
                if (chart.options.plugins.legend) {
                    chart.options.plugins.legend.labels.color = chartTextColor;
                }
                 if (chart.options.plugins.tooltip) {
                    chart.options.plugins.tooltip.backgroundColor = currentTheme === 'dark' ? 'rgba(30, 41, 59, 0.9)' : 'rgba(255, 255, 255, 0.9)';
                    chart.options.plugins.tooltip.titleColor = chartTextColor;
                    chart.options.plugins.tooltip.bodyColor = chartTextColor;
                    chart.options.plugins.tooltip.borderColor = chartGridColor;
                }
                if (chart.options.scales) {
                    Object.keys(chart.options.scales).forEach(scaleKey => {
                        const scale = chart.options.scales[scaleKey];
                        if (scale.ticks) scale.ticks.color = chartTextColor;
                        if (scale.grid) scale.grid.color = chartGridColor;
                        if (scale.title && scale.title.display) scale.title.color = chartTextColor;
                    });
                }
                chart.update('none'); // Update without re-animation for theme changes
            }
        },

        updateAllCharts: function(calculationResults, currentLoadedLoan, allLoansData, activeTab) {
            // This function will coordinate updates for charts on different tabs
            // It will call specific chart update functions from other modules.
            const chartLoanIdentifierEl = document.getElementById('chartLoanIdentifier');

            if (activeTab === 'charts') {
                if (currentLoadedLoan && calculationResults && calculationResults.principal > 0) {
                    if(chartLoanIdentifierEl) chartLoanIdentifierEl.textContent = `Charts for: ${currentLoadedLoan.borrowerName} - Loan #${currentLoadedLoan.loanNumber} (${currentLoadedLoan.state})`;
                    LoanAnalysisCharts.updateAll(calculationResults, currentLoadedLoan.state);
                } else {
                    if(chartLoanIdentifierEl) chartLoanIdentifierEl.textContent = 'Load a loan to view charts.';
                    LoanAnalysisCharts.clearAll();
                }
            } else if (activeTab === 'database-analysis' && App.currentUser && App.currentUser.role === 'admin') {
                 DbAnalysisCharts.generateDatabaseAnalysis(allLoansData, document.getElementById('dbAnalysisStateFilter').value);
            } else if (activeTab === 'portfolio-analytics' && App.currentUser && App.currentUser.role === 'admin') {
                PortfolioCharts.generatePortfolioAnalytics(allLoansData);
            } else if (activeTab === 'risk-analysis' && App.currentUser && App.currentUser.role === 'admin') {
                RiskCharts.generateRiskAnalysis(allLoansData);
            } else if (activeTab === 'profitability' && App.currentUser && App.currentUser.role === 'admin') {
                ProfitabilityCharts.generateProfitabilityAnalysis(allLoansData);
            } else if (activeTab === 'predictive-modeling' && App.currentUser && App.currentUser.role === 'admin') {
                PredictiveCharts.runPredictiveModel(allLoansData);
            } else if (activeTab === 'risk-scoring' && App.currentUser && App.currentUser.role === 'admin') {
                if(typeof RiskScoring !== 'undefined') RiskScoring.initialize(allLoansData);
            } else if (activeTab === 'cash-flow' && App.currentUser && App.currentUser.role === 'admin') {
                CashFlowCharts.generateCashFlowReport(allLoansData);
            }
            // Add other conditions for charts on different tabs
        },

        destroyAllCharts: function() {
            for (const chartId in this.chartInstances) {
                if (this.chartInstances[chartId]) {
                    this.chartInstances[chartId].destroy();
                }
            }
            this.chartInstances = {};
        }
    };

    // Listen for theme changes to update charts
    document.addEventListener('themeChanged', () => {
        ChartService.updateChartTheme();
    });

    console.log('chartService.js loaded');

})(window.App, window.UIUtils);
