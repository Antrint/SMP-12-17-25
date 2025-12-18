// public/js/charts/riskCharts.js
// Specific charts for Risk Analysis tab.

(function(App, AppUtils, ChartService, CalculatorLogic) {
    'use strict';

    window.RiskCharts = {
        dom: {
            loansAtRisk: null, amountAtRisk: null, lossRate: null, recoveryRate: null,
        },

        initialize: function() {
            this.cacheDOMElements();
        },

        cacheDOMElements: function() {
            const ids = ['loansAtRisk', 'amountAtRisk', 'lossRate', 'recoveryRate'];
            ids.forEach(id => {
                const el = document.getElementById(id);
                if (el) this.dom[id] = el;
            });
        },

        calculateMetrics: function(loans) {
            const currentDate = new Date();
            let loansAtRiskCount = 0, amountAtRiskValue = 0, totalLossesValue = 0, totalRecoveredValue = 0, totalPrincipalOfActiveOrDefaulted = 0, defaultedLoanCount = 0;

            loans.forEach(loan => {
                const principal = parseFloat(loan.loanAmount) || 0;
                const loanDate = new Date(loan.loanDate + "T00:00:00");
                const daysSinceLoan = Math.floor((currentDate - loanDate) / 86400000);

                if (!loan.isPaid && !loan.isRefinanced) { // Consider active or defaulted loans
                    totalPrincipalOfActiveOrDefaulted += principal;
                    const currentPayoff = CalculatorLogic.calculateFullLoanDetails(loan, currentDate.toISOString().split('T')[0], false, false, null, true).totalPayoff;

                    // Loans at risk: active and > 30 days past some expected term (e.g., 180 days for simplicity here)
                    // Or any defaulted loan is "at risk" in terms of value.
                    if (loan.isDefaulted) {
                        defaultedLoanCount++;
                        loansAtRiskCount++; // Defaulted loans are inherently at risk
                        amountAtRiskValue += (currentPayoff - (parseFloat(loan.recoveredAmount) || 0)); // Amount at risk is outstanding after recovery
                        totalLossesValue += (currentPayoff - (parseFloat(loan.recoveredAmount) || 0)); // For defaulted, loss is outstanding
                        totalRecoveredValue += parseFloat(loan.recoveredAmount) || 0;
                    } else if (daysSinceLoan > 180) { // Example: active loans older than 6 months are "at risk"
                        loansAtRiskCount++;
                        amountAtRiskValue += currentPayoff;
                    }
                }
            });

            // Loss rate: total losses from defaulted loans / total principal of (active + defaulted) loans
            const lossRate = totalPrincipalOfActiveOrDefaulted > 0 ? totalLossesValue / totalPrincipalOfActiveOrDefaulted : 0;
            // Recovery rate: total recovered from defaults / total original principal of defaulted loans
            const totalOriginalPrincipalOfDefaulted = loans.filter(l=>l.isDefaulted).reduce((sum,l)=>sum + (parseFloat(l.loanAmount) || 0), 0);
            const recoveryRate = totalOriginalPrincipalOfDefaulted > 0 ? totalRecoveredValue / totalOriginalPrincipalOfDefaulted : 0;


            return { loansAtRisk: loansAtRiskCount, amountAtRisk: amountAtRiskValue, lossRate, recoveryRate, defaultedLoanCount, totalLossesValue, totalRecoveredValue };
        },

        generateRiskAnalysis: function(allLoansData) {
            if (!this.dom.loansAtRisk) this.initialize();

            if (!allLoansData || allLoansData.length === 0) {
                if(window.UIUtils) UIUtils.showMessage("No loan data for risk analysis.", "info");
                this.clearKPIs();
                this.clearCharts();
                return;
            }

            const metrics = this.calculateMetrics(allLoansData);

            if(this.dom.loansAtRisk) this.dom.loansAtRisk.textContent = metrics.loansAtRisk.toLocaleString();
            if(this.dom.amountAtRisk) this.dom.amountAtRisk.textContent = AppUtils.formatCurrency(metrics.amountAtRisk);
            if(this.dom.lossRate) this.dom.lossRate.textContent = AppUtils.formatPercent(metrics.lossRate);
            if(this.dom.recoveryRate) this.dom.recoveryRate.textContent = AppUtils.formatPercent(metrics.recoveryRate);

            this.renderCharts(allLoansData, metrics);
        },

        renderCharts: function(loans, metrics) {
            const theme = UIUtils.getCurrentTheme();
            const barLineOptions = ChartService.getDefaultChartOptions(theme);
            const pieOptions = ChartService.getDefaultPieDoughnutOptions(theme);
            const currentDate = new Date();

            // Aging Analysis (Active Loans)
            const activeLoans = loans.filter(l => !l.isPaid && !l.isRefinanced && !l.isDefaulted);
            const aging = { current: 0, days30_60: 0, days61_90: 0, days91_180: 0, days180plus: 0 };
            activeLoans.forEach(loan => {
                const daysPast = Math.floor((currentDate - new Date(loan.loanDate + "T00:00:00")) / 86400000);
                if (daysPast <= 30) aging.current++;
                else if (daysPast <= 60) aging.days30_60++;
                else if (daysPast <= 90) aging.days61_90++;
                else if (daysPast <= 180) aging.days91_180++;
                else aging.days180plus++;
            });
            ChartService.createOrUpdateChart('agingAnalysisChart', 'bar', {
                labels: ['0-30 days', '31-60 days', '61-90 days', '91-180 days', '180+ days'],
                datasets: [{ label: 'Number of Active Loans', data: [aging.current, aging.days30_60, aging.days61_90, aging.days91_180, aging.days180plus], backgroundColor: ['#10b981', '#f59e0b', '#f97316', '#ef4444', '#7f1d1d'] }]
            }, barLineOptions);

            // Loss Trend Analysis (Based on Defaulted Loans over time)
            const monthlyLosses = {};
            for (let i = 11; i >= 0; i--) {
                const d = new Date(currentDate.getFullYear(), currentDate.getMonth() - i, 1);
                monthlyLosses[`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`] = 0;
            }
            loans.filter(l => l.isDefaulted).forEach(loan => {
                const defaultDate = new Date(loan.defaultDate + "T00:00:00");
                const monthKey = `${defaultDate.getFullYear()}-${String(defaultDate.getMonth() + 1).padStart(2, '0')}`;
                if (monthlyLosses.hasOwnProperty(monthKey)) {
                    const principal = parseFloat(loan.loanAmount) || 0;
                    const recovered = parseFloat(loan.recoveredAmount) || 0;
                    monthlyLosses[monthKey] += (principal - recovered); // Net loss for the month
                }
            });
            const lossLabels = Object.keys(monthlyLosses);
            let cumulativeLoss = 0;
            const lossData = lossLabels.map(m => { cumulativeLoss += monthlyLosses[m]; return cumulativeLoss; });
            ChartService.createOrUpdateChart('lossTrendChart', 'line', {
                labels: lossLabels,
                datasets: [{ label: 'Cumulative Net Losses ($)', data: lossData, borderColor: '#ef4444', tension: 0.1 }]
            }, barLineOptions);

            // Risk by Loan Amount (Default Rate per Amount Bin)
            const amountBins = { '<$1K': { total: 0, defaulted: 0 }, '$1-3K': { total: 0, defaulted: 0 }, '$3-5K': { total: 0, defaulted: 0 }, '>$5K': { total: 0, defaulted: 0 } };
            loans.forEach(loan => {
                const amount = parseFloat(loan.loanAmount) || 0;
                let binKey;
                if (amount < 1000) binKey = '<$1K';
                else if (amount <= 3000) binKey = '$1-3K';
                else if (amount <= 5000) binKey = '$3-5K';
                else binKey = '>$5K';
                amountBins[binKey].total++;
                if (loan.isDefaulted) amountBins[binKey].defaulted++;
            });
            const riskByAmountData = {
                labels: Object.keys(amountBins),
                datasets: [{ label: 'Default Rate (%)', data: Object.values(amountBins).map(b => b.total > 0 ? (b.defaulted / b.total * 100).toFixed(2) : 0), backgroundColor: '#f97316' }]
            };
            ChartService.createOrUpdateChart('riskByAmountChart', 'bar', riskByAmountData, {...barLineOptions, scales: {...barLineOptions.scales, y: {...barLineOptions.scales.y, ticks: {...barLineOptions.scales.y.ticks, callback: value => value + '%'}}}});

            // Geographic Risk Distribution (Amount at Risk by State for Active/Defaulted Loans)
            const geoRisk = {};
            loans.filter(l => !l.isPaid && !l.isRefinanced).forEach(loan => {
                 if (!geoRisk[loan.state]) geoRisk[loan.state] = 0;
                 const currentPayoff = CalculatorLogic.calculateFullLoanDetails(loan, currentDate.toISOString().split('T')[0], false, false, null, true).totalPayoff;
                 geoRisk[loan.state] += (currentPayoff - (parseFloat(loan.recoveredAmount) || 0));
            });
             ChartService.createOrUpdateChart('geographicRiskChart', 'doughnut', {
                labels: Object.keys(geoRisk),
                datasets: [{ data: Object.values(geoRisk), backgroundColor: ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#6366f1'].slice(0, Object.keys(geoRisk).length) }]
            }, pieOptions);
        },

        clearKPIs: function() {
            if (!this.dom.loansAtRisk) this.initialize();
            if(this.dom.loansAtRisk) this.dom.loansAtRisk.textContent = '0';
            if(this.dom.amountAtRisk) this.dom.amountAtRisk.textContent = '$0.00';
            if(this.dom.lossRate) this.dom.lossRate.textContent = '0.00%';
            if(this.dom.recoveryRate) this.dom.recoveryRate.textContent = '0.00%';
        },

        clearCharts: function() {
             ['agingAnalysisChart', 'lossTrendChart', 'riskByAmountChart', 'geographicRiskChart'].forEach(id => {
                if (ChartService.chartInstances[id]) {
                    ChartService.chartInstances[id].destroy();
                    delete ChartService.chartInstances[id];
                }
            });
        }
    };
    console.log('riskCharts.js loaded');
})(window.App, window.AppUtils, window.ChartService, window.CalculatorLogic);
