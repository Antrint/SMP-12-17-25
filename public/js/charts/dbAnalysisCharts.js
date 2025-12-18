// public/js/charts/dbAnalysisCharts.js
// Specific charts for database-wide analysis (on the "Database Analysis" tab).

(function(App, AppUtils, ChartService, CalculatorLogic) { // Added CalculatorLogic
    'use strict';

    window.DbAnalysisCharts = {
        dom: {
            // Summary stat elements
            dbStatTotalLoans: null, dbStatPaidLoans: null, dbStatRefinancedLoans: null,
            dbStatActiveLoans: null, dbStatDefaultedLoans: null, dbStatDefaultRate: null,
            dbStatTotalPrincipalAll: null, dbStatTotalActualPayoff: null,
            dbStatTotalLosses: null, dbStatRecoveryRate: null, dbStatAvgLoanAmount: null,
            dbStatPrincipalRepaid: null, dbStatTotalAdminFees: null, dbStatTotalOtherFees: null,
            dbStatTotalInterestFunding: null,
            dbAnalysisStateFilter: null,
            paidLoansProgress: null, // For the progress bar in the card
            activeLoansTrend: null, // For the trend indicator in the card
            defaultRateTrend: null,
            collectedTrend: null,
        },

        initialize: function() {
            this.cacheDOMElements();
            if (this.dom.dbAnalysisStateFilter) {
                this.dom.dbAnalysisStateFilter.addEventListener('change', () => this.generateDatabaseAnalysis(App.allLoans, this.dom.dbAnalysisStateFilter.value));
            }
            this.populateStateFilter();
        },

        cacheDOMElements: function() {
            const ids = [
                'dbStatTotalLoans', 'dbStatPaidLoans', 'dbStatRefinancedLoans',
                'dbStatActiveLoans', 'dbStatDefaultedLoans', 'dbStatDefaultRate',
                'dbStatTotalPrincipalAll', 'dbStatTotalActualPayoff',
                'dbStatTotalLosses', 'dbStatRecoveryRate', 'dbStatAvgLoanAmount',
                'dbAnalysisStateFilter', 'paidLoansProgress', 'activeLoansTrend', 'defaultRateTrend', 'collectedTrend',
                'dbStatPrincipalRepaid','dbStatTotalAdminFees','dbStatTotalOtherFees','dbStatTotalInterestFunding'
            ];
            ids.forEach(id => {
                const el = document.getElementById(id);
                if (el) this.dom[id] = el;
            });
        },

        populateStateFilter: function() {
            if (!this.dom.dbAnalysisStateFilter || !App.ALL_STATES) return;

            const currentValue = this.dom.dbAnalysisStateFilter.value;
            this.dom.dbAnalysisStateFilter.innerHTML = '<option value="">All States</option>';

            const sortedStates = Object.entries(App.ALL_STATES).sort((a, b) => a[1].localeCompare(b[1]));

            for (const [stateCode, stateName] of sortedStates) {
                const option = document.createElement('option');
                option.value = stateCode;
                option.textContent = `${stateName} (${stateCode})`;
                this.dom.dbAnalysisStateFilter.appendChild(option);
            }
            if (currentValue) this.dom.dbAnalysisStateFilter.value = currentValue;
        },

        getEstimatedAdminFee: function(loan) { // Helper from original, adapted
            switch(loan.state) {
                case 'IL': return parseFloat(loan.il_admin_fee) || 0;
                case 'TN': return parseFloat(loan.tn_annual_fee_rate) ? (parseFloat(loan.loanAmount) * (parseFloat(loan.tn_annual_fee_rate) / 100)) : 0; // Simplified
                case 'OH': return parseFloat(loan.oh_processing_fee) || 0;
                case 'KY': return parseFloat(loan.ky_processing_fee) || 0;
                case 'CO': return 0;
                default: return parseFloat(loan.il_admin_fee) || 0; // For other states using IL-like structure
            }
        },

        generateDatabaseAnalysis: function(allLoansData, stateFilterValue) {
            if (!this.dom.dbStatTotalLoans) this.initialize();

            const loansToAnalyze = stateFilterValue ? allLoansData.filter(loan => loan.state === stateFilterValue) : allLoansData;

            if (loansToAnalyze.length === 0) {
                if (window.UIUtils) UIUtils.showMessage("No loan data available for analysis with current filter.", "info");
                this.clearCharts();
                this.clearSummaryStats();
                return;
            }

            let paidCount = 0, refinancedCount = 0, activeCount = 0, defaultedCount = 0;
            let totalPrincipalAll = 0, totalActualPayoffPaidOrRefinanced = 0, totalCalculatedPayoffActive = 0;
            let totalDefaultedOriginalAmount = 0, totalRecoveredFromDefaults = 0;
            let totalAdminFeesCollected = 0, totalOtherFeesCollected = 0, totalInterestFundingCollected = 0, totalPrincipalRepaid = 0;

            const bulkPayoffDate = LoanDBState.bulkPayoffDate; // Use state managed bulk payoff date
            const loanOriginationData = {};
            const loanAmountBins = { '<500': 0, '500-1k': 0, '1k-2k': 0, '2k-3k': 0, '>3k': 0 };

            loansToAnalyze.forEach(loan => {
                const principal = parseFloat(loan.loanAmount) || 0;
                totalPrincipalAll += principal;

                const loanDate = new Date(loan.loanDate + "T00:00:00");
                const yearMonth = `${loanDate.getFullYear()}-${(loanDate.getMonth() + 1).toString().padStart(2, '0')}`;
                loanOriginationData[yearMonth] = (loanOriginationData[yearMonth] || 0) + 1;

                if (principal < 500) loanAmountBins['<500']++;
                else if (principal <= 1000) loanAmountBins['500-1k']++;
                else if (principal <= 2000) loanAmountBins['1k-2k']++;
                else if (principal <= 3000) loanAmountBins['2k-3k']++;
                else loanAmountBins['>3k']++;

                const adminFee = this.getEstimatedAdminFee(loan);
                const otherFees = (parseFloat(loan.additionalCharge) || 0) + (parseFloat(loan.accumulated_additional_charges) || 0);

                if (loan.isPaid) {
                    paidCount++;
                    // Use only actual recorded payoff data, not calculated amounts
                    if (loan.actualPayoffReceived != null) {
                        const payoffAmount = parseFloat(loan.actualPayoffReceived);
                        totalActualPayoffPaidOrRefinanced += payoffAmount;
                        totalPrincipalRepaid += principal;
                        totalAdminFeesCollected += adminFee;
                        totalOtherFeesCollected += otherFees;
                        totalInterestFundingCollected += Math.max(0, payoffAmount - principal - adminFee - otherFees);
                    }
                    // Note: Loans without actualPayoffReceived are not included in financial totals
                } else if (loan.isRefinanced) {
                    refinancedCount++;
                    // Use only actual recorded rollover amounts, not calculated amounts
                    if (loan.actualPayoffReceived != null) {
                        const rolledOverAmount = parseFloat(loan.actualPayoffReceived);
                        totalActualPayoffPaidOrRefinanced += rolledOverAmount;
                        totalPrincipalRepaid += principal; // Principal of the old loan is considered "repaid" by rollover
                        totalAdminFeesCollected += adminFee;
                        totalOtherFeesCollected += otherFees;
                        totalInterestFundingCollected += Math.max(0, rolledOverAmount - principal - adminFee - otherFees);
                    }
                    // Note: Refinanced loans without actualPayoffReceived are not included in financial totals
                } else if (loan.isDefaulted) {
                    defaultedCount++;
                    totalDefaultedOriginalAmount += principal;
                    totalRecoveredFromDefaults += parseFloat(loan.recoveredAmount) || 0;
                } else { // Active
                    activeCount++;
                    totalCalculatedPayoffActive += CalculatorLogic.calculateFullLoanDetails(loan, bulkPayoffDate, false, false, null, true).totalPayoff;
                }
            });

            // Animate values
            UIUtils.animateValue(this.dom.dbStatTotalLoans, 0, loansToAnalyze.length, 1000);
            UIUtils.animateValue(this.dom.dbStatActiveLoans, 0, activeCount, 1000);
            UIUtils.animateValue(this.dom.dbStatPaidLoans, 0, paidCount, 1000);
            UIUtils.animateValue(this.dom.dbStatRefinancedLoans, 0, refinancedCount, 1000);
            UIUtils.animateValue(this.dom.dbStatDefaultedLoans, 0, defaultedCount, 1000);
            UIUtils.animateValue(this.dom.dbStatDefaultRate, 0, loansToAnalyze.length > 0 ? (defaultedCount / loansToAnalyze.length) * 100 : 0, 1000, 'percent');
            UIUtils.animateValue(this.dom.dbStatTotalPrincipalAll, 0, totalPrincipalAll, 1200, 'currency');
            UIUtils.animateValue(this.dom.dbStatTotalActualPayoff, 0, totalActualPayoffPaidOrRefinanced, 1200, 'currency');
            const totalLosses = totalDefaultedOriginalAmount - totalRecoveredFromDefaults;
            UIUtils.animateValue(this.dom.dbStatTotalLosses, 0, totalLosses, 1200, 'currency');
            UIUtils.animateValue(this.dom.dbStatRecoveryRate, 0, totalDefaultedOriginalAmount > 0 ? (totalRecoveredFromDefaults / totalDefaultedOriginalAmount) * 100 : 0, 1000, 'percent');
            UIUtils.animateValue(this.dom.dbStatAvgLoanAmount, 0, loansToAnalyze.length > 0 ? totalPrincipalAll / loansToAnalyze.length : 0, 1000, 'currency');

            UIUtils.animateValue(this.dom.dbStatPrincipalRepaid, 0, totalPrincipalRepaid, 1200, 'currency');
            UIUtils.animateValue(this.dom.dbStatTotalAdminFees, 0, totalAdminFeesCollected, 1200, 'currency');
            UIUtils.animateValue(this.dom.dbStatTotalOtherFees, 0, totalOtherFeesCollected, 1200, 'currency');
            UIUtils.animateValue(this.dom.dbStatTotalInterestFunding, 0, totalInterestFundingCollected, 1200, 'currency');

            // Update progress bars/trends if elements exist
            if (this.dom.paidLoansProgress && loansToAnalyze.length > 0) {
                 const paidPercentage = (paidCount / loansToAnalyze.length) * 100;
                 const progressBar = this.dom.paidLoansProgress.querySelector('.stat-card-progress-bar');
                 if(progressBar) progressBar.style.width = paidPercentage + '%';
            }
            // Mock trends for now
            if(this.dom.activeLoansTrend) this.dom.activeLoansTrend.style.display = Math.random() > 0.5 ? 'flex' : 'none';
            if(this.dom.defaultRateTrend) this.dom.defaultRateTrend.style.display = Math.random() > 0.5 ? 'flex' : 'none';
            if(this.dom.collectedTrend) this.dom.collectedTrend.style.display = Math.random() > 0.5 ? 'flex' : 'none';


            // Charting
            const theme = UIUtils.getCurrentTheme();
            const pieOptions = ChartService.getDefaultPieDoughnutOptions(theme);
            const barLineOptions = ChartService.getDefaultChartOptions(theme);

            ChartService.createOrUpdateChart('dbLoanStatusChart', 'pie', {
                labels: ['Active', 'Paid', 'Refinanced (Originals)', 'Defaulted'],
                datasets: [{ data: [activeCount, paidCount, refinancedCount, defaultedCount], backgroundColor: ['#3b82f6', '#10b981', '#8b5cf6', '#ef4444'] }]
            }, {...pieOptions, plugins: {...pieOptions.plugins, legend: {...pieOptions.plugins.legend, position: 'right'}}});

            ChartService.createOrUpdateChart('dbTotalAmountsChart', 'bar', {
                labels: ['Active Loans', 'Paid Loans', 'Refinanced (Originals Rolled)'],
                datasets: [
                    { label: 'Total Principal Originated', data: [loansToAnalyze.filter(l=>!l.isPaid&&!l.isRefinanced&&!l.isDefaulted).reduce((s,l)=>s+parseFloat(l.loanAmount),0), loansToAnalyze.filter(l=>l.isPaid).reduce((s,l)=>s+parseFloat(l.loanAmount),0), loansToAnalyze.filter(l=>l.isRefinanced).reduce((s,l)=>s+parseFloat(l.loanAmount),0)], backgroundColor: '#60a5fa' },
                    { label: 'Total Payoff/Rolled', data: [totalCalculatedPayoffActive, totalActualPayoffPaidOrRefinanced - (loansToAnalyze.filter(l=>l.isRefinanced).reduce((s,l)=> (l.actualPayoffReceived != null ? parseFloat(l.actualPayoffReceived) : CalculatorLogic.calculateFullLoanDetails(l, l.dateRefinanced, false, true, null, true).totalPayoff) ,0)), loansToAnalyze.filter(l=>l.isRefinanced).reduce((s,l)=> (l.actualPayoffReceived != null ? parseFloat(l.actualPayoffReceived) : CalculatorLogic.calculateFullLoanDetails(l, l.dateRefinanced, false, true, null, true).totalPayoff) ,0)], backgroundColor: '#22c55e' }
                ]
            }, barLineOptions);

            const sortedMonths = Object.keys(loanOriginationData).sort();
            const originationCounts = sortedMonths.map(month => loanOriginationData[month]);
            ChartService.createOrUpdateChart('dbLoanOriginationChart', 'line', {
                labels: sortedMonths,
                datasets: [{ label: 'Loans Originated', data: originationCounts, borderColor: '#f97316', tension: 0.1 }]
            }, barLineOptions);

            ChartService.createOrUpdateChart('dbLoanAmountDistributionChart', 'bar', {
                labels: Object.keys(loanAmountBins),
                datasets: [{ label: 'Number of Loans', data: Object.values(loanAmountBins), backgroundColor: ['#84cc16', '#22d3ee', '#a855f7', '#facc15', '#ef4444'] }]
            }, {...barLineOptions, plugins: {...barLineOptions.plugins, legend: {display: false}}, scales: {...barLineOptions.scales, y: {...barLineOptions.scales.y, title:{display:true, text:'Number of Loans'}}}});
        },

        clearCharts: function() {
            ['dbLoanStatusChart', 'dbTotalAmountsChart', 'dbLoanOriginationChart', 'dbLoanAmountDistributionChart'].forEach(id => {
                 if (ChartService.chartInstances[id]) {
                    ChartService.chartInstances[id].destroy();
                    delete ChartService.chartInstances[id];
                }
            });
        },
        clearSummaryStats: function() {
             if (!this.dom.dbStatTotalLoans) this.initialize();
             const summaryIds=['dbStatTotalLoans','dbStatPaidLoans','dbStatRefinancedLoans','dbStatActiveLoans','dbStatDefaultedLoans','dbStatDefaultRate','dbStatTotalPrincipalAll','dbStatTotalActualPayoff','dbStatTotalLosses','dbStatRecoveryRate','dbStatAvgLoanAmount', 'dbStatPrincipalRepaid','dbStatTotalAdminFees','dbStatTotalOtherFees','dbStatTotalInterestFunding'];
             summaryIds.forEach(id => {
                if(this.dom[id]) this.dom[id].textContent = id.includes('Loans') || id.includes('Count') ? '0' : (id.includes('Rate') ? '0.00%' : '$0.00');
             });
        }
    };

    console.log('dbAnalysisCharts.js loaded');

})(window.App, window.AppUtils, window.ChartService, window.CalculatorLogic);
