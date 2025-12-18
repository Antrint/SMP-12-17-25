// public/js/charts/riskScoringCharts.js
// Specific charts for Portfolio Risk Scoring tab.

(function(App, AppUtils, ChartService, CalculatorLogic) { // Added CalculatorLogic for potential use
    'use strict';

    window.RiskScoringCharts = { // Changed from RiskScoring to RiskScoringCharts to avoid conflict
        dom: {
            overallRiskScore: null, lowRiskCount: null, mediumRiskCount: null, highRiskCount: null, criticalRiskCount: null,
            loanAgeRiskFactors: null, paymentHistoryRiskFactors: null, geographicRiskFactors: null,
            riskMitigationRecommendations: null,
        },

        initialize: function() {
            this.cacheDOMElements();
            const calcScoresBtn = document.querySelector('#risk-scoring-tab button[onclick^="calculateRiskScores"]');
            if (calcScoresBtn) {
                calcScoresBtn.onclick = null; // Remove inline
                calcScoresBtn.addEventListener('click', () => this.calculateRiskScores(App.allLoans));
            }
        },

        cacheDOMElements: function() {
            const ids = [
                'overallRiskScore', 'lowRiskCount', 'mediumRiskCount', 'highRiskCount', 'criticalRiskCount',
                'loanAgeRiskFactors', 'paymentHistoryRiskFactors', 'geographicRiskFactors',
                'riskMitigationRecommendations'
            ];
            ids.forEach(id => {
                const el = document.getElementById(id);
                if (el) this.dom[id] = el;
            });
        },

        // Simplified risk scoring logic
        _calculateIndividualRiskScore: function(loan, currentDate) {
            const loanDate = new Date(loan.loanDate + "T00:00:00");
            const daysOutstanding = Math.floor((currentDate - loanDate) / 86400000);
            const principal = parseFloat(loan.loanAmount) || 0;
            // For payoff, use current date as target for active loans
            const payoffInfo = CalculatorLogic.calculateFullLoanDetails(loan, currentDate.toISOString().split('T')[0], false, false, null, true);


            let score = 0;
            const factors = [];

            // Age factor (0-40 points)
            if (daysOutstanding > 1095) { score += 40; factors.push({ type: 'age', value: 'Over 3 years', weight: 40 }); }
            else if (daysOutstanding > 730) { score += 30; factors.push({ type: 'age', value: 'Over 2 years', weight: 30 }); }
            else if (daysOutstanding > 365) { score += 20; factors.push({ type: 'age', value: 'Over 1 year', weight: 20 }); }
            else if (daysOutstanding > 180) { score += 10; factors.push({ type: 'age', value: 'Over 6 months', weight: 10 }); }

            // Amount factor (0-30 points)
            if (principal > 5000) { score += 30; factors.push({ type: 'amount', value: 'Principal > $5k', weight: 30 }); }
            else if (principal > 3000) { score += 20; factors.push({ type: 'amount', value: 'Principal > $3k', weight: 20 }); }
            else if (principal > 1000) { score += 10; factors.push({ type: 'amount', value: 'Principal > $1k', weight: 10 }); }

            // Interest accumulation factor (0-30 points)
            const interestAccrued = payoffInfo.totalPayoff - principal;
            if (principal > 0 && (interestAccrued / principal) > 1.0) { score += 30; factors.push({ type: 'interest', value: 'Interest > Principal', weight: 30 }); }
            else if (principal > 0 && (interestAccrued / principal) > 0.5) { score += 15; factors.push({ type: 'interest', value: 'High Interest Ratio', weight: 15 });}

            // State factor (example)
            if (['OH', 'KY', 'TN'].includes(loan.state)) { score += 5; factors.push({ type: 'state', value: `State: ${loan.state}`, weight: 5 });}


            return { loan, score: Math.min(score, 100), factors, daysOutstanding, currentPayoff: payoffInfo.totalPayoff };
        },

        calculatePortfolioRiskScores: function(loans) {
            if (!this.dom.overallRiskScore) this.initialize();

            if (!loans || loans.length === 0) {
                if(window.UIUtils) UIUtils.showMessage("No loan data for risk scoring.", "info");
                this.clearKPIs();
                this.clearFactorDisplays();
                this.clearCharts();
                this.updateRiskMitigationRecommendations([]);
                return;
            }

            const currentDate = new Date();
            const riskScoresData = {
                overallScore: 0,
                distribution: { low: 0, medium: 0, high: 0, critical: 0 },
                bySegment: {}, // e.g. by state
                riskFactorsSummary: { loanAge: {}, paymentHistory: {}, geographic: {} }, // Counts of loans affected by top factors
                individualScores: []
            };

            let totalScoreSum = 0;
            let activeLoanCount = 0;

            loans.filter(l => !l.isPaid && !l.isRefinanced && !l.isDefaulted).forEach(loan => {
                activeLoanCount++;
                const individualScore = this._calculateIndividualRiskScore(loan, currentDate);
                riskScoresData.individualScores.push(individualScore);
                totalScoreSum += individualScore.score;

                if (individualScore.score < 30) riskScoresData.distribution.low++;
                else if (individualScore.score < 50) riskScoresData.distribution.medium++;
                else if (individualScore.score < 70) riskScoresData.distribution.high++;
                else riskScoresData.distribution.critical++;

                const segment = loan.state || 'Unknown';
                if (!riskScoresData.bySegment[segment]) riskScoresData.bySegment[segment] = { totalScore: 0, count: 0, average: 0 };
                riskScoresData.bySegment[segment].totalScore += individualScore.score;
                riskScoresData.bySegment[segment].count++;

                // Summarize risk factors
                individualScore.factors.forEach(factor => {
                    if (!riskScoresData.riskFactorsSummary[factor.type]) riskScoresData.riskFactorsSummary[factor.type] = {};
                    if (!riskScoresData.riskFactorsSummary[factor.type][factor.value]) riskScoresData.riskFactorsSummary[factor.type][factor.value] = 0;
                    riskScoresData.riskFactorsSummary[factor.type][factor.value]++;
                });
            });

            riskScoresData.overallScore = activeLoanCount > 0 ? Math.round(totalScoreSum / activeLoanCount) : 0;
            Object.keys(riskScoresData.bySegment).forEach(seg => {
                riskScoresData.bySegment[seg].average = riskScoresData.bySegment[seg].count > 0 ? Math.round(riskScoresData.bySegment[seg].totalScore / riskScoresData.bySegment[seg].count) : 0;
            });

            this.updateRiskScoreOverview(riskScoresData);
            this.updateRiskFactorDisplays(riskScoresData.riskFactorsSummary);
            this.renderCharts(riskScoresData);
            this.updateRiskMitigationRecommendations(riskScoresData);
            if(window.UIUtils) UIUtils.showMessage("Portfolio risk scoring completed.", "success");
        },

        updateRiskScoreOverview: function(scores) {
            if(this.dom.overallRiskScore) {
                const scoreEl = this.dom.overallRiskScore;
                scoreEl.innerHTML = `<span class="${
                    scores.overallScore < 30 ? 'text-green-600 dark:text-green-400' :
                    scores.overallScore < 50 ? 'text-yellow-600 dark:text-yellow-400' :
                    scores.overallScore < 70 ? 'text-orange-600 dark:text-orange-400' :
                    'text-red-600 dark:text-red-400'
                }">${scores.overallScore}</span>`;
            }
            if(this.dom.lowRiskCount) this.dom.lowRiskCount.textContent = scores.distribution.low;
            if(this.dom.mediumRiskCount) this.dom.mediumRiskCount.textContent = scores.distribution.medium;
            if(this.dom.highRiskCount) this.dom.highRiskCount.textContent = scores.distribution.high;
            if(this.dom.criticalRiskCount) this.dom.criticalRiskCount.textContent = scores.distribution.critical;
        },

        updateRiskFactorDisplays: function(factorsSummary) {
            const displayFactor = (el, factorType) => {
                if (el) {
                    el.innerHTML = '';
                    const summary = factorsSummary[factorType];
                    if (summary && Object.keys(summary).length > 0) {
                        Object.entries(summary).sort((a,b) => b[1] - a[1]).slice(0,3).forEach(([value, count]) => { // Top 3
                            el.innerHTML += `<div class="text-sm flex justify-between"><span>${value}:</span> <span class="font-medium">${count} loans</span></div>`;
                        });
                    } else {
                        el.innerHTML = '<p class="text-sm text-gray-500 dark:text-slate-400">No prominent factors.</p>';
                    }
                }
            };
            displayFactor(this.dom.loanAgeRiskFactors, 'age');
            displayFactor(this.dom.paymentHistoryRiskFactors, 'amount'); // Using 'amount' as proxy for payment history for now
            displayFactor(this.dom.geographicRiskFactors, 'state'); // Using 'state' as proxy for geo risk
        },

        updateRiskMitigationRecommendations: function(scores) {
            if (!this.dom.riskMitigationRecommendations) return;
            const recommendations = [];
            if (scores.overallScore > 70) recommendations.push('🔴 Critical: Implement immediate review and collection strategies for highest-risk loans.');
            else if (scores.overallScore > 50) recommendations.push('🟠 High: Prioritize collection efforts for loans with scores 50-70. Review underwriting for similar future loans.');
            else if (scores.overallScore > 30) recommendations.push('🟡 Medium: Monitor loans with scores 30-50 closely. Consider proactive communication.');
            else recommendations.push('🟢 Low: Current portfolio risk is low. Maintain monitoring.');

            if (scores.distribution && scores.distribution.critical > (App.allLoans.filter(l=>!l.isPaid && !l.isRefinanced && !l.isDefaulted).length * 0.1)) { // If >10% are critical
                recommendations.push('⚠️ High number of critical risk loans. Review underwriting and collection processes urgently.');
            }
            this.dom.riskMitigationRecommendations.innerHTML = recommendations.map(r => `<p class="text-sm">${r}</p>`).join('');

        },

        renderCharts: function(scores) {
            const theme = UIUtils.getCurrentTheme();
            const barLineOptions = ChartService.getDefaultChartOptions(theme);
            const pieOptions = ChartService.getDefaultPieDoughnutOptions(theme);

            // Risk Score Distribution
            ChartService.createOrUpdateChart('riskScoreDistributionChart', 'doughnut', {
                labels: ['Low Risk (0-29)', 'Medium Risk (30-49)', 'High Risk (50-69)', 'Critical Risk (70+)'],
                datasets: [{ data: [scores.distribution.low, scores.distribution.medium, scores.distribution.high, scores.distribution.critical], backgroundColor: ['#10b981', '#f59e0b', '#f97316', '#ef4444'] }]
            }, {...pieOptions, plugins: {...pieOptions.plugins, legend: {...pieOptions.plugins.legend, position: 'right'}}});

            // Risk by Portfolio Segment (State)
            const segmentLabels = Object.keys(scores.bySegment);
            const segmentData = segmentLabels.map(s => scores.bySegment[s].average);
            ChartService.createOrUpdateChart('riskBySegmentChart', 'bar', {
                labels: segmentLabels,
                datasets: [{ label: 'Average Risk Score by State', data: segmentData, backgroundColor: segmentData.map(s => s < 30 ? '#10b981' : s < 50 ? '#f59e0b' : s < 70 ? '#f97316' : '#ef4444') }]
            }, {...barLineOptions, scales: {...barLineOptions.scales, y: {...barLineOptions.scales.y, max: 100}}});
        },

        clearKPIs: function() {
            if (!this.dom.overallRiskScore) this.initialize();
            if(this.dom.overallRiskScore) this.dom.overallRiskScore.innerHTML = `<span class="text-gray-400">--</span>`;
            if(this.dom.lowRiskCount) this.dom.lowRiskCount.textContent = '0';
            if(this.dom.mediumRiskCount) this.dom.mediumRiskCount.textContent = '0';
            if(this.dom.highRiskCount) this.dom.highRiskCount.textContent = '0';
            if(this.dom.criticalRiskCount) this.dom.criticalRiskCount.textContent = '0';
        },
        clearFactorDisplays: function(){
            if(this.dom.loanAgeRiskFactors) this.dom.loanAgeRiskFactors.innerHTML = '<p class="text-sm text-gray-500 dark:text-slate-400">Run scoring to see factors.</p>';
            if(this.dom.paymentHistoryRiskFactors) this.dom.paymentHistoryRiskFactors.innerHTML = '<p class="text-sm text-gray-500 dark:text-slate-400">Run scoring to see factors.</p>';
            if(this.dom.geographicRiskFactors) this.dom.geographicRiskFactors.innerHTML = '<p class="text-sm text-gray-500 dark:text-slate-400">Run scoring to see factors.</p>';
            if(this.dom.riskMitigationRecommendations) this.dom.riskMitigationRecommendations.innerHTML = '<p class="text-sm text-gray-500 dark:text-slate-400">Run scoring for recommendations.</p>';
        },
        clearCharts: function() {
            ['riskScoreDistributionChart', 'riskBySegmentChart'].forEach(id => {
                 if (ChartService.chartInstances[id]) {
                    ChartService.chartInstances[id].destroy();
                    delete ChartService.chartInstances[id];
                }
            });
        }
    };
    console.log('riskScoringCharts.js loaded');
})(window.App, window.AppUtils, window.ChartService, window.CalculatorLogic);
