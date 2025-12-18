// public/js/charts/cashFlowCharts.js
// Specific charts for Cash Flow Forecasting tab.

(function(App, AppUtils, ChartService, CalculatorLogic) {
    'use strict';

    window.CashFlowCharts = {
        dom: {
            cashFlowTimeframe: null,
            expectedInflows: null, projectedCollections: null, cashFlowAtRisk: null, netCashPosition: null,
            cashFlowTableBody: null,
        },

        initialize: function() {
            this.cacheDOMElements();
            if (this.dom.cashFlowTimeframe) {
                this.dom.cashFlowTimeframe.addEventListener('change', () => this.generateCashFlowReport(App.allLoans));
            }
            const genReportBtn = document.querySelector('#cash-flow-tab button[onclick^="generateCashFlowReport"]');
            if(genReportBtn) {
                genReportBtn.onclick = null; // remove inline
                genReportBtn.addEventListener('click', () => this.generateCashFlowReport(App.allLoans));
            }
        },

        cacheDOMElements: function() {
            const ids = [
                'cashFlowTimeframe', 'expectedInflows', 'projectedCollections', 'cashFlowAtRisk', 'netCashPosition',
                'cashFlowTableBody'
            ];
            ids.forEach(id => {
                const el = document.getElementById(id);
                if (el) this.dom[id] = el;
            });
        },

        calculateForecast: function(loans, days) {
            const currentDate = new Date();
            const forecast = {
                expectedInflows: 0, projectedCollections: 0, atRisk: 0, netPosition: 0,
                dailyFlows: {}, byState: {}, periods: [], collectionProbabilities: []
            };

            // Initialize daily flows for the forecast period
            for (let d = 0; d < days; d++) {
                const date = new Date(currentDate.getTime() + (d * 24 * 60 * 60 * 1000));
                forecast.dailyFlows[date.toISOString().split('T')[0]] = 0;
            }

            loans.filter(l => !l.isPaid && !l.isRefinanced && !l.isDefaulted).forEach(loan => {
                const loanDate = new Date(loan.loanDate + "T00:00:00");
                // Calculate payoff at the END of the forecast period for total expected inflow
                const endDateOfForecast = new Date(currentDate.getTime() + ((days -1) * 86400000));
                const payoffInfo = CalculatorLogic.calculateFullLoanDetails(loan, endDateOfForecast.toISOString().split('T')[0], false, false, null, true);

                forecast.expectedInflows += payoffInfo.totalPayoff;

                // Simplified collection probability (more sophisticated model needed in reality)
                let prob = 0.85; // Base probability
                const daysOutstanding = Math.floor((currentDate - loanDate) / 86400000);
                if (daysOutstanding > 365) prob -= 0.3;
                else if (daysOutstanding > 180) prob -= 0.15;
                if (['OH', 'KY'].includes(loan.state)) prob -= 0.05; // Example state adjustment

                const projectedForThisLoan = payoffInfo.totalPayoff * Math.max(0, prob);
                forecast.projectedCollections += projectedForThisLoan;
                if (prob < 0.6) forecast.atRisk += payoffInfo.totalPayoff; // Amount from lower probability loans

                // Distribute projected collection for this loan evenly over the forecast period for daily chart
                const dailyPortion = projectedForThisLoan / days;
                Object.keys(forecast.dailyFlows).forEach(dateStr => {
                    forecast.dailyFlows[dateStr] += dailyPortion;
                });

                if (!forecast.byState[loan.state]) forecast.byState[loan.state] = 0;
                forecast.byState[loan.state] += projectedForThisLoan;
                forecast.collectionProbabilities.push({ loan, probability: prob, amount: payoffInfo.totalPayoff });
            });

            forecast.netPosition = forecast.projectedCollections - forecast.atRisk;

            // Create period summaries (e.g., weekly if days > 7, or daily)
            const numPeriods = Math.min(days, days <= 30 ? days : Math.ceil(days / 7)); // Daily for up to 30 days, else weekly for 6 periods
            const periodLength = Math.ceil(days / numPeriods);

            for (let p = 0; p < numPeriods; p++) {
                const periodStartDay = p * periodLength;
                const periodEndDay = Math.min((p + 1) * periodLength -1 , days - 1);
                let periodTotal = 0;
                for(let d = periodStartDay; d <= periodEndDay; d++){
                    const dateKey = Object.keys(forecast.dailyFlows)[d];
                    if(dateKey) periodTotal += forecast.dailyFlows[dateKey];
                }
                // Simplified confidence for display
                forecast.periods.push({
                    period: `Days ${periodStartDay + 1}-${periodEndDay + 1}`,
                    total: periodTotal,
                    highConfidence: periodTotal * 0.7, // Example
                    mediumConfidence: periodTotal * 0.2,
                    lowConfidence: periodTotal * 0.05,
                    atRisk: periodTotal * 0.05
                });
            }
            return forecast;
        },

        generateCashFlowReport: function(allLoansData) {
            if (!this.dom.cashFlowTimeframe) this.initialize();

            if (!allLoansData || allLoansData.length === 0) {
                if(window.UIUtils) UIUtils.showMessage("No loan data for cash flow forecast.", "info");
                this.clearKPIs();
                this.clearTable();
                this.clearCharts();
                return;
            }

            const timeframe = parseInt(this.dom.cashFlowTimeframe.value);
            const forecast = this.calculateForecast(allLoansData, timeframe);

            if(this.dom.expectedInflows) this.dom.expectedInflows.textContent = AppUtils.formatCurrency(forecast.expectedInflows);
            if(this.dom.projectedCollections) this.dom.projectedCollections.textContent = AppUtils.formatCurrency(forecast.projectedCollections);
            if(this.dom.cashFlowAtRisk) this.dom.cashFlowAtRisk.textContent = AppUtils.formatCurrency(forecast.atRisk);
            if(this.dom.netCashPosition) this.dom.netCashPosition.textContent = AppUtils.formatCurrency(forecast.netPosition);

            this.updateCashFlowTable(forecast.periods);
            this.renderCharts(forecast);
            if(window.UIUtils) UIUtils.showMessage("Cash flow forecast generated.", "success");
        },

        updateCashFlowTable: function(periods) {
            if (!this.dom.cashFlowTableBody) return;
            this.dom.cashFlowTableBody.innerHTML = '';
            periods.forEach(period => {
                const row = this.dom.cashFlowTableBody.insertRow();
                row.className = 'border-b dark:border-slate-700';
                row.innerHTML = `
                    <td class="border dark:border-slate-600 p-2">${period.period}</td>
                    <td class="border dark:border-slate-600 p-2 font-semibold">${AppUtils.formatCurrency(period.total)}</td>
                    <td class="border dark:border-slate-600 p-2 text-green-600 dark:text-green-400">${AppUtils.formatCurrency(period.highConfidence)}</td>
                    <td class="border dark:border-slate-600 p-2 text-yellow-600 dark:text-yellow-400">${AppUtils.formatCurrency(period.mediumConfidence)}</td>
                    <td class="border dark:border-slate-600 p-2 text-orange-600 dark:text-orange-400">${AppUtils.formatCurrency(period.lowConfidence)}</td>
                    <td class="border dark:border-slate-600 p-2 text-red-600 dark:text-red-400">${AppUtils.formatCurrency(period.atRisk)}</td>`;
            });
        },

        renderCharts: function(forecast) {
            const theme = UIUtils.getCurrentTheme();
            const barLineOptions = ChartService.getDefaultChartOptions(theme);
            const pieOptions = ChartService.getDefaultPieDoughnutOptions(theme);

            // Daily Cash Flow Projection
            const dailyLabels = Object.keys(forecast.dailyFlows);
            const dailyValues = Object.values(forecast.dailyFlows);
             // For better display, aggregate to weekly if timeframe is long
            let displayLabels = dailyLabels;
            let displayValues = dailyValues;
            if (dailyLabels.length > 60) { // Aggregate to weekly if > ~2 months
                displayLabels = [];
                displayValues = [];
                let weeklySum = 0;
                dailyLabels.forEach((label, index) => {
                    weeklySum += dailyValues[index];
                    if ((index + 1) % 7 === 0 || index === dailyLabels.length - 1) {
                        displayLabels.push(label); // Use end date of week as label
                        displayValues.push(weeklySum);
                        weeklySum = 0;
                    }
                });
            }

            ChartService.createOrUpdateChart('dailyCashFlowChart', 'line', {
                labels: displayLabels.map(d => new Date(d+"T00:00:00").toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
                datasets: [{ label: 'Expected Daily/Weekly Collections', data: displayValues, borderColor: '#10b981', tension: 0.3, backgroundColor: 'rgba(16, 185, 129, 0.1)', fill:true }]
            }, barLineOptions);

            // Cumulative Cash Position
            let cumulativeAmount = 0;
            const cumulativeValues = displayValues.map(val => { cumulativeAmount += val; return cumulativeAmount; });
            ChartService.createOrUpdateChart('cumulativeCashChart', 'line', {
                labels: displayLabels.map(d => new Date(d+"T00:00:00").toLocaleDateString('en-US', { month: 'short', day: 'numeric' })),
                datasets: [{ label: 'Cumulative Collections', data: cumulativeValues, borderColor: '#3b82f6', tension: 0.3, backgroundColor: 'rgba(59, 130, 246, 0.1)', fill: true }]
            }, {...barLineOptions, scales: {...barLineOptions.scales, y: {...barLineOptions.scales.y, beginAtZero: true}}});

            // Cash Flow by Loan State
            ChartService.createOrUpdateChart('cashFlowByStateChart', 'pie', {
                labels: Object.keys(forecast.byState),
                datasets: [{ data: Object.values(forecast.byState), backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#6366f1'].slice(0, Object.keys(forecast.byState).length) }]
            }, pieOptions);

            // Collection Probability (Number of loans in probability buckets)
            const probRanges = { 'High (>80%)': 0, 'Medium (60-80%)': 0, 'Low (40-60%)': 0, 'Very Low (<40%)': 0 };
            forecast.collectionProbabilities.forEach(item => {
                if (item.probability >= 0.8) probRanges['High (>80%)']++;
                else if (item.probability >= 0.6) probRanges['Medium (60-80%)']++;
                else if (item.probability >= 0.4) probRanges['Low (40-60%)']++;
                else probRanges['Very Low (<40%)']++;
            });
            ChartService.createOrUpdateChart('collectionProbabilityChart', 'doughnut', {
                labels: Object.keys(probRanges),
                datasets: [{ data: Object.values(probRanges), backgroundColor: ['#10b981', '#22d3ee', '#f59e0b', '#ef4444'] }]
            }, pieOptions);
        },

        clearKPIs: function() {
            if (!this.dom.expectedInflows) this.initialize();
            if(this.dom.expectedInflows) this.dom.expectedInflows.textContent = '$0.00';
            if(this.dom.projectedCollections) this.dom.projectedCollections.textContent = '$0.00';
            if(this.dom.cashFlowAtRisk) this.dom.cashFlowAtRisk.textContent = '$0.00';
            if(this.dom.netCashPosition) this.dom.netCashPosition.textContent = '$0.00';
        },
        clearTable: function() {
            if (this.dom.cashFlowTableBody) this.dom.cashFlowTableBody.innerHTML = '<tr><td colspan="6" class="text-center p-4 text-gray-500 dark:text-slate-400">Generate forecast to see data.</td></tr>';
        },
        clearCharts: function() {
             ['dailyCashFlowChart', 'cumulativeCashChart', 'cashFlowByStateChart', 'collectionProbabilityChart'].forEach(id => {
                 if (ChartService.chartInstances[id]) {
                    ChartService.chartInstances[id].destroy();
                    delete ChartService.chartInstances[id];
                }
            });
        }
    };
    console.log('cashFlowCharts.js loaded');
})(window.App, window.AppUtils, window.ChartService, window.CalculatorLogic);
