// public/js/charts/loanAnalysisCharts.js
// Specific charts for single loan analysis (on the "Charts" tab).

(function(App, AppUtils, ChartService) {
    'use strict';

    window.LoanAnalysisCharts = {
        dom: {
            // Summary elements on the "Charts" tab
            chartTotalCost: null,
            chartInterestRatio: null,
            chartEffectiveAPR: null,
            chartPeriods: null,
        },

        initialize: function() {
            this.cacheDOMElements();
        },

        cacheDOMElements: function() {
            this.dom.chartTotalCost = document.getElementById('chartTotalCost');
            this.dom.chartInterestRatio = document.getElementById('chartInterestRatio');
            this.dom.chartEffectiveAPR = document.getElementById('chartEffectiveAPR');
            this.dom.chartPeriods = document.getElementById('chartPeriods');
        },

        updateAll: function(calculationResults, loanState) {
            if (!this.dom.chartTotalCost) this.initialize(); // Ensure DOM is cached

            if (!calculationResults || calculationResults.principal <= 0) {
                this.clearAll();
                return;
            }

            const theme = UIUtils.getCurrentTheme();
            const pieOptions = ChartService.getDefaultPieDoughnutOptions(theme);
            const lineBarOptions = ChartService.getDefaultChartOptions(theme);

            const { principal, totalInterest, totalDC, periods, numberofPeriods, totalPayoff, totalDays, ilAdminFeeCharged } = calculationResults;

            // 1. Payoff Breakdown Chart (Doughnut)
            let payoffLabels = ['Principal', 'Total Interest'];
            let payoffDataValues = [principal, totalInterest];
            const bgColors = ['#3b82f6', '#f59e0b', '#ef4444', '#10b981', '#6366f1'];

            if (loanState === 'CO') {
                payoffLabels.push('Deferred Charges (CO)');
                payoffDataValues.push(totalDC);
                const additionalChargeCO = parseFloat(AppUtils.unformatCurrency(document.getElementById('additionalCharge')?.value)) || 0;
                if (additionalChargeCO > 0) {
                    payoffLabels.push('Additional Charge (CO)');
                    payoffDataValues.push(additionalChargeCO);
                }
            } else if (loanState === 'IL' || (!['CO', 'TN', 'OH', 'KY'].includes(loanState) && !CalculatorState.formData.useOHStyleCalcForOther)) {
                if (ilAdminFeeCharged > 0) {
                    payoffLabels.push('IL Admin Fee');
                    payoffDataValues.push(ilAdminFeeCharged);
                }
                const additionalChargeIL = parseFloat(AppUtils.unformatCurrency(document.getElementById('ilAdditionalCharge')?.value)) || 0;
                 if (additionalChargeIL > 0) {
                    payoffLabels.push('Other Charges (IL)');
                    payoffDataValues.push(additionalChargeIL);
                }
            } else if (loanState === 'TN') {
                if (ilAdminFeeCharged > 0) { // TN Annual fees stored in ilAdminFeeCharged
                    payoffLabels.push('TN Annual Fees');
                    payoffDataValues.push(ilAdminFeeCharged);
                }
                const additionalChargeTN = parseFloat(AppUtils.unformatCurrency(document.getElementById('tnAdditionalCharge')?.value)) || 0;
                 if (additionalChargeTN > 0) {
                    payoffLabels.push('Other Charges (TN)');
                    payoffDataValues.push(additionalChargeTN);
                }
            } else if (loanState === 'OH' || loanState === 'KY' || (!['CO', 'IL', 'TN'].includes(loanState) && CalculatorState.formData.useOHStyleCalcForOther)) {
                 if (ilAdminFeeCharged > 0) { // OH/KY Processing fees stored in ilAdminFeeCharged
                    payoffLabels.push(`${loanState} Processing Fee`);
                    payoffDataValues.push(ilAdminFeeCharged);
                }
                const additionalChargeOther = parseFloat(AppUtils.unformatCurrency(document.getElementById(loanState === 'OH' ? 'ohAdditionalCharge' : (loanState === 'KY' ? 'kyAdditionalCharge' : 'ilAdditionalCharge'))?.value)) || 0;
                 if (additionalChargeOther > 0) {
                    payoffLabels.push(`Other Charges (${loanState})`);
                    payoffDataValues.push(additionalChargeOther);
                }
            }


            ChartService.createOrUpdateChart('payoffBreakdownChart', 'doughnut',
                { labels: payoffLabels, datasets: [{ data: payoffDataValues, backgroundColor: bgColors.slice(0, payoffDataValues.length) }] },
                pieOptions
            );

            // 2. Period Growth Chart (Line)
            const periodLabels = periods.map(p => `Period ${p.period}`);
            const endingBalances = periods.map(p => p.endingBalance);
            ChartService.createOrUpdateChart('periodGrowthChart', 'line',
                { labels: periodLabels, datasets: [{ label: loanState === 'CO' ? 'Ending Balance (CO)' : `Total Owed (${loanState})`, data: endingBalances, borderColor: '#10b981', tension: 0.1, fill: false }] },
                { ...lineBarOptions, scales: { ...lineBarOptions.scales, y: { ...lineBarOptions.scales.y, beginAtZero: false }}}
            );

            // 3. Interest Accumulation Chart (Bar)
            const cumulativeInterests = periods.map(p => p.cumulativeInterest);
            const interestDatasets = [{ label: 'Cumulative Interest', data: cumulativeInterests, backgroundColor: '#f59e0b' }];
            if (loanState === 'CO') {
                const cumulativeDCs = periods.map(p => p.cumulativeDC);
                if (cumulativeDCs.length > 0) interestDatasets.push({ label: 'Cumulative DC (CO)', data: cumulativeDCs, backgroundColor: '#ef4444' });
            }
            ChartService.createOrUpdateChart('interestAccumulationChart', 'bar',
                { labels: periodLabels, datasets: interestDatasets },
                { ...lineBarOptions, scales: { ...lineBarOptions.scales, x: { ...lineBarOptions.scales.x, stacked: true }, y: { ...lineBarOptions.scales.y, stacked: true }}}
            );

            // 4. Cost Distribution Chart (Pie)
            const totalFinanceCharges = totalInterest + (loanState === 'CO' ? totalDC : 0) + ( (loanState === 'IL' || (!['CO', 'TN', 'OH', 'KY'].includes(loanState) && !CalculatorState.formData.useOHStyleCalcForOther)) ? ilAdminFeeCharged : (loanState === 'TN' || loanState === 'OH' || loanState === 'KY' || (!['CO', 'IL', 'TN'].includes(loanState) && CalculatorState.formData.useOHStyleCalcForOther)) ? ilAdminFeeCharged : 0);
            let costLabels = ['Loan Amount', 'Total Finance Charges'];
            let costDataValues = [calculationResults.principal, totalFinanceCharges]; // Use results.principal as it might be adjusted for OH/KY

            // Add additional charges to cost distribution if they exist
            const currentAdditionalCharge = parseFloat(AppUtils.unformatCurrency(document.getElementById(
                loanState === 'CO' ? 'additionalCharge' :
                loanState === 'IL' ? 'ilAdditionalCharge' :
                loanState === 'TN' ? 'tnAdditionalCharge' :
                loanState === 'OH' ? 'ohAdditionalCharge' :
                loanState === 'KY' ? 'kyAdditionalCharge' :
                'ilAdditionalCharge' // Fallback for "other"
            )?.value)) || 0;

            if (currentAdditionalCharge > 0) {
                costLabels.push(`Additional Charges (${loanState})`);
                costDataValues.push(currentAdditionalCharge);
            }

            ChartService.createOrUpdateChart('costDistributionChart', 'pie',
                { labels: costLabels, datasets: [{ data: costDataValues, backgroundColor: bgColors.slice(0, costDataValues.length) }] },
                pieOptions
            );

            // Update Key Metrics Summary
            if(this.dom.chartTotalCost) this.dom.chartTotalCost.textContent = AppUtils.formatCurrency(totalPayoff);
            if(this.dom.chartInterestRatio && calculationResults.principal > 0) this.dom.chartInterestRatio.textContent = AppUtils.formatPercent(totalFinanceCharges / calculationResults.principal);
            else if(this.dom.chartInterestRatio) this.dom.chartInterestRatio.textContent = 'N/A';

            const effectiveAPRVal = (loanState === 'CO' && totalDays > 0 && calculationResults.principal > 0) ? (totalFinanceCharges / calculationResults.principal) / (totalDays / 365.25) : 0;
            if(this.dom.chartEffectiveAPR) this.dom.chartEffectiveAPR.textContent = (loanState === 'CO' || loanState === 'OH' || loanState === 'KY' || (!['IL', 'TN'].includes(loanState) && CalculatorState.formData.useOHStyleCalcForOther)) ? AppUtils.formatPercent(effectiveAPRVal || calculationResults.apr) : 'N/A'; // Show APR for CO, OH, KY, and "Other" OH-style
            if(this.dom.chartPeriods) this.dom.chartPeriods.textContent = numberofPeriods;
        },

        clearAll: function() {
            if (!this.dom.chartTotalCost) this.initialize();
            ['payoffBreakdownChart', 'periodGrowthChart', 'interestAccumulationChart', 'costDistributionChart'].forEach(id => {
                if (ChartService.chartInstances[id]) {
                    ChartService.chartInstances[id].destroy();
                    delete ChartService.chartInstances[id];
                }
                const canvas = document.getElementById(id);
                if (canvas) { // Clear canvas content manually if needed
                    const ctx = canvas.getContext('2d');
                    ctx.clearRect(0, 0, canvas.width, canvas.height);
                }
            });
            if(this.dom.chartTotalCost) this.dom.chartTotalCost.textContent = '$0.00';
            if(this.dom.chartInterestRatio) this.dom.chartInterestRatio.textContent = '0.00%';
            if(this.dom.chartEffectiveAPR) this.dom.chartEffectiveAPR.textContent = '0.00%';
            if(this.dom.chartPeriods) this.dom.chartPeriods.textContent = '0';
            const chartLoanIdentifierEl = document.getElementById('chartLoanIdentifier');
            if(chartLoanIdentifierEl) chartLoanIdentifierEl.textContent = 'Load a loan to view charts.';
        }
    };

    console.log('loanAnalysisCharts.js loaded');

})(window.App, window.AppUtils, window.ChartService);
