// public/js/charts/predictiveCharts.js
// Specific charts for Predictive Default Modeling tab.

(function(App, AppUtils, ChartService, CalculatorLogic) {
    'use strict';

    window.PredictiveCharts = {
        dom: {
            modelAccuracy: null, predictedDefaults: null, predictedAtRiskAmount: null, modelConfidence: null,
            highRiskLoansTableBody: null,
        },

        initialize: function() {
            this.cacheDOMElements();
            const runModelBtn = document.querySelector('#predictive-modeling-tab button[onclick^="runPredictiveModel"]');
            if (runModelBtn) {
                runModelBtn.onclick = null; // Remove inline
                runModelBtn.addEventListener('click', () => this.runPredictiveModel(App.allLoans));
            }
        },

        cacheDOMElements: function() {
            const ids = ['modelAccuracy', 'predictedDefaults', 'predictedAtRiskAmount', 'modelConfidence', 'highRiskLoansTableBody'];
            ids.forEach(id => {
                const el = document.getElementById(id);
                if (el) this.dom[id] = el;
            });
        },

        // Simplified predictive model logic (for client-side demonstration)
        calculatePredictiveModel: function(loans) {
            const currentDate = new Date();
            const results = {
                accuracy: 0.85 + (Math.random() * 0.1 - 0.05), // Simulated: 80-90%
                confidence: 0.80 + (Math.random() * 0.1 - 0.05), // Simulated: 75-85%
                predictedDefaultsNext90Days: 0,
                atRiskAmountNext90Days: 0,
                highRiskLoansList: [],
                probabilityDistribution: { '0-20':0, '21-40':0, '41-60':0, '61-80':0, '81-100':0 },
                timelineData: { labels: [], counts: [] }, // Predicted defaults over time
                riskFactorCounts: { age: 0, amount: 0, interestRatio: 0, state:0 } // Example factors
            };

            loans.filter(l => !l.isPaid && !l.isRefinanced && !l.isDefaulted).forEach(loan => {
                let defaultProbability = 0;
                const factors = [];
                const loanDate = new Date(loan.loanDate + "T00:00:00");
                const daysOutstanding = Math.floor((currentDate - loanDate) / 86400000);
                const currentPayoff = CalculatorLogic.calculateFullLoanDetails(loan, currentDate.toISOString().split('T')[0], false, false, null, true).totalPayoff;
                const principal = parseFloat(loan.loanAmount) || 0;

                // Factor: Loan Age
                if (daysOutstanding > 730) { defaultProbability += 0.3; factors.push('Age >2yrs'); results.riskFactorCounts.age++; }
                else if (daysOutstanding > 365) { defaultProbability += 0.15; factors.push('Age >1yr'); results.riskFactorCounts.age++;}

                // Factor: Loan Amount
                if (principal > 5000) { defaultProbability += 0.25; factors.push('Amt >$5k'); results.riskFactorCounts.amount++;}
                else if (principal > 3000) { defaultProbability += 0.1; factors.push('Amt >$3k'); results.riskFactorCounts.amount++;}

                // Factor: Interest Ratio (Interest / Principal)
                const interestAccrued = currentPayoff - principal;
                if (principal > 0 && (interestAccrued / principal) > 0.75) { defaultProbability += 0.2; factors.push('High Interest Ratio'); results.riskFactorCounts.interestRatio++;}

                // Factor: State (example, some states might be riskier)
                if (['OH', 'KY'].includes(loan.state)) { defaultProbability += 0.1; results.riskFactorCounts.state++; }


                defaultProbability = Math.min(0.95, Math.max(0.05, defaultProbability + (Math.random() * 0.2 - 0.1))); // Add some noise

                // Probability Distribution
                if (defaultProbability <= 0.2) results.probabilityDistribution['0-20']++;
                else if (defaultProbability <= 0.4) results.probabilityDistribution['21-40']++;
                else if (defaultProbability <= 0.6) results.probabilityDistribution['41-60']++;
                else if (defaultProbability <= 0.8) results.probabilityDistribution['61-80']++;
                else results.probabilityDistribution['81-100']++;

                if (defaultProbability > 0.5) { // Threshold for "predicted default" in next 90 days
                    results.predictedDefaultsNext90Days++;
                    results.atRiskAmountNext90Days += currentPayoff;
                    if (defaultProbability > 0.7) {
                        results.highRiskLoansList.push({
                            loanNumber: loan.loanNumber,
                            borrowerName: loan.borrowerName,
                            daysOutstanding: daysOutstanding,
                            currentPayoff: currentPayoff,
                            probability: defaultProbability,
                            riskFactors: factors.length > 0 ? factors.join(', ') : 'General Risk'
                        });
                    }
                }
            });

            results.highRiskLoansList.sort((a,b) => b.probability - a.probability);

            // Timeline Data (simple projection)
            results.timelineData.labels = ['Next 30d', 'Next 60d', 'Next 90d'];
            results.timelineData.counts = [
                Math.floor(results.predictedDefaultsNext90Days * 0.4),
                Math.floor(results.predictedDefaultsNext90Days * 0.7),
                results.predictedDefaultsNext90Days
            ];

            return results;
        },

        runPredictiveModel: function(allLoansData) {
            if (!this.dom.modelAccuracy) this.initialize();

            if (!allLoansData || allLoansData.length === 0) {
                if(window.UIUtils) UIUtils.showMessage("No loan data available for modeling.", "info");
                this.clearKPIs();
                this.clearTable();
                this.clearCharts();
                return;
            }

            const modelResults = this.calculatePredictiveModel(allLoansData);

            if(this.dom.modelAccuracy) this.dom.modelAccuracy.textContent = AppUtils.formatPercent(modelResults.accuracy);
            if(this.dom.predictedDefaults) this.dom.predictedDefaults.textContent = modelResults.predictedDefaultsNext90Days.toLocaleString();
            if(this.dom.predictedAtRiskAmount) this.dom.predictedAtRiskAmount.textContent = AppUtils.formatCurrency(modelResults.atRiskAmountNext90Days);
            if(this.dom.modelConfidence) this.dom.modelConfidence.textContent = AppUtils.formatPercent(modelResults.confidence);

            this.updateHighRiskLoansTable(modelResults.highRiskLoansList);
            this.renderCharts(modelResults);
            if(window.UIUtils) UIUtils.showMessage("Predictive model analysis completed.", "success");
        },

        updateHighRiskLoansTable: function(highRiskLoans) {
            if (!this.dom.highRiskLoansTableBody) return;
            this.dom.highRiskLoansTableBody.innerHTML = '';
            if (highRiskLoans.length === 0) {
                this.dom.highRiskLoansTableBody.innerHTML = '<tr><td colspan="6" class="text-center p-4 text-gray-500 dark:text-slate-400">No high-risk loans identified (prob > 70%)</td></tr>';
                return;
            }
            highRiskLoans.slice(0, 20).forEach(item => { // Display top 20
                const row = this.dom.highRiskLoansTableBody.insertRow();
                row.className = 'border-b dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700/50';
                row.innerHTML = `
                    <td class="border dark:border-slate-600 p-2">${item.loanNumber}</td>
                    <td class="border dark:border-slate-600 p-2">${item.borrowerName}</td>
                    <td class="border dark:border-slate-600 p-2">${item.daysOutstanding} days</td>
                    <td class="border dark:border-slate-600 p-2">${AppUtils.formatCurrency(item.currentPayoff)}</td>
                    <td class="border dark:border-slate-600 p-2">
                        <span class="px-2 py-1 rounded text-xs font-medium ${item.probability > 0.8 ? 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400' : 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400'}">
                            ${AppUtils.formatPercent(item.probability)}
                        </span>
                    </td>
                    <td class="border dark:border-slate-600 p-2 text-sm">${item.riskFactors}</td>`;
            });
        },

        renderCharts: function(modelResults) {
            const theme = UIUtils.getCurrentTheme();
            const barLineOptions = ChartService.getDefaultChartOptions(theme);
            const pieOptions = ChartService.getDefaultPieDoughnutOptions(theme);

            // Default Probability Distribution
            ChartService.createOrUpdateChart('defaultProbabilityChart', 'bar', {
                labels: Object.keys(modelResults.probabilityDistribution),
                datasets: [{ label: 'Number of Loans', data: Object.values(modelResults.probabilityDistribution), backgroundColor: ['#10b981', '#22d3ee', '#3b82f6', '#f59e0b', '#ef4444'] }]
            }, {...barLineOptions, plugins: {...barLineOptions.plugins, legend: {display: false}}});

            // Predicted Defaults Timeline
            ChartService.createOrUpdateChart('predictedDefaultsTimelineChart', 'line', {
                labels: modelResults.timelineData.labels,
                datasets: [{ label: 'Cumulative Predicted Defaults', data: modelResults.timelineData.counts, borderColor: '#ef4444', tension: 0.3, fill: true, backgroundColor: 'rgba(239, 68, 68, 0.1)' }]
            }, barLineOptions);

            // Risk Factor Analysis
            ChartService.createOrUpdateChart('riskFactorAnalysisChart', 'doughnut', {
                labels: Object.keys(modelResults.riskFactorCounts),
                datasets: [{ data: Object.values(modelResults.riskFactorCounts), backgroundColor: ['#ef4444', '#f97316', '#f59e0b', '#3b82f6'] }]
            }, {...pieOptions, plugins: {...pieOptions.plugins, legend: {...pieOptions.plugins.legend, position: 'bottom'}}});

            // Model Performance History (Dummy data for now)
            const perfLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
            const accuracyData = [0.82, 0.84, 0.86, 0.85, 0.87, modelResults.accuracy];
            const precisionData = [0.78, 0.80, 0.82, 0.81, 0.83, modelResults.confidence]; // Using confidence as precision proxy
            ChartService.createOrUpdateChart('modelPerformanceChart', 'line', {
                labels: perfLabels,
                datasets: [
                    { label: 'Model Accuracy', data: accuracyData, borderColor: '#10b981', tension: 0.3 },
                    { label: 'Model Precision', data: precisionData, borderColor: '#3b82f6', tension: 0.3 }
                ]
            }, {...barLineOptions, scales: {...barLineOptions.scales, y: {...barLineOptions.scales.y, min: 0.7, max: 1.0, ticks: { callback: value => AppUtils.formatPercent(value) }}}});
        },

        clearKPIs: function() {
            if (!this.dom.modelAccuracy) this.initialize();
            if(this.dom.modelAccuracy) this.dom.modelAccuracy.textContent = '0.00%';
            if(this.dom.predictedDefaults) this.dom.predictedDefaults.textContent = '0';
            if(this.dom.predictedAtRiskAmount) this.dom.predictedAtRiskAmount.textContent = '$0.00';
            if(this.dom.modelConfidence) this.dom.modelConfidence.textContent = '0.00%';
        },
        clearTable: function() {
            if (this.dom.highRiskLoansTableBody) this.dom.highRiskLoansTableBody.innerHTML = '<tr><td colspan="6" class="text-center p-4 text-gray-500 dark:text-slate-400">Run model to see high-risk loans</td></tr>';
        },
        clearCharts: function() {
            ['defaultProbabilityChart', 'predictedDefaultsTimelineChart', 'riskFactorAnalysisChart', 'modelPerformanceChart'].forEach(id => {
                if (ChartService.chartInstances[id]) {
                    ChartService.chartInstances[id].destroy();
                    delete ChartService.chartInstances[id];
                }
            });
        }
    };
    console.log('predictiveCharts.js loaded');
})(window.App, window.AppUtils, window.ChartService, window.CalculatorLogic);
