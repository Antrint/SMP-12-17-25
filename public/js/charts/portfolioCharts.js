// public/js/charts/portfolioCharts.js
// Specific charts for Portfolio Analytics tab.

(function(App, AppUtils, ChartService, CalculatorLogic) {
    'use strict';

    window.PortfolioCharts = {
        dom: {
            portfolioStateFilter: null,
            portfolioTimeFilter: null,
            portfolioYield: null, defaultRate: null, avgLoanTerm: null, collectionRate: null, portfolioROI: null,
        },

        initialize: function() {
            this.cacheDOMElements();
            if (this.dom.portfolioStateFilter) {
                this.dom.portfolioStateFilter.addEventListener('change', () => this.generatePortfolioAnalytics(App.allLoans));
                 // Populate with states from App.ALL_STATES or a dedicated function
                if (App.ALL_STATES) {
                    const filter = this.dom.portfolioStateFilter;
                    filter.innerHTML = '<option value="">All States</option>'; // Keep All States
                    Object.keys(App.ALL_STATES).sort((a,b) => App.ALL_STATES[a].localeCompare(App.ALL_STATES[b])).forEach(key => {
                        const option = document.createElement('option');
                        option.value = key;
                        option.textContent = `${App.ALL_STATES[key]} (${key})`;
                        filter.appendChild(option);
                    });
                }
            }
            if (this.dom.portfolioTimeFilter) {
                this.dom.portfolioTimeFilter.addEventListener('change', () => this.generatePortfolioAnalytics(App.allLoans));
            }
        },

        cacheDOMElements: function() {
            const ids = ['portfolioStateFilter', 'portfolioTimeFilter', 'portfolioYield', 'defaultRate', 'avgLoanTerm', 'collectionRate', 'portfolioROI'];
            ids.forEach(id => {
                const el = document.getElementById(id);
                if (el) this.dom[id] = el;
            });
        },

        filterLoans: function(allLoansData) {
            const stateFilter = this.dom.portfolioStateFilter ? this.dom.portfolioStateFilter.value : '';
            const timeFilter = this.dom.portfolioTimeFilter ? this.dom.portfolioTimeFilter.value : 'all';

            let filtered = allLoansData;
            if (stateFilter) {
                filtered = filtered.filter(loan => loan.state === stateFilter);
            }
            if (timeFilter && timeFilter !== 'all') {
                const currentDate = new Date();
                let cutoffDate;
                switch (timeFilter) {
                    case 'ytd': cutoffDate = new Date(currentDate.getFullYear(), 0, 1); break;
                    case 'last12': cutoffDate = new Date(currentDate.getFullYear() - 1, currentDate.getMonth(), currentDate.getDate()); break;
                    case 'last6': cutoffDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 6, currentDate.getDate()); break;
                    case 'last3': cutoffDate = new Date(currentDate.getFullYear(), currentDate.getMonth() - 3, currentDate.getDate()); break;
                }
                if (cutoffDate) {
                    filtered = filtered.filter(loan => new Date(loan.loanDate + "T00:00:00") >= cutoffDate);
                }
            }
            return filtered;
        },

        calculateMetrics: function(loans) {
            const currentDate = new Date();
            const bulkPayoffDate = LoanDBState.bulkPayoffDate || currentDate.toISOString().split('T')[0];

            let totalPrincipal = 0, totalInterestEarned = 0, totalCollected = 0;
            let totalDaysToPayoff = 0, paidOrRefinancedLoansCount = 0, defaultedLoansCount = 0;

            loans.forEach(loan => {
                const principal = parseFloat(loan.loanAmount) || 0;
                totalPrincipal += principal;

                if (loan.isPaid || loan.isRefinanced) {
                    paidOrRefinancedLoansCount++;
                    const closeDate = loan.isPaid ? loan.datePaid : loan.dateRefinanced;
                    const payoffAmount = loan.actualPayoffReceived != null ? parseFloat(loan.actualPayoffReceived) : CalculatorLogic.calculateFullLoanDetails(loan, closeDate, loan.isPaid, loan.isRefinanced, null, true).totalPayoff;
                    totalCollected += payoffAmount;
                    totalInterestEarned += (payoffAmount - principal);

                    const loanDate = new Date(loan.loanDate + "T00:00:00");
                    const closedDate = new Date(closeDate + "T00:00:00");
                    totalDaysToPayoff += Math.floor((closedDate - loanDate) / 86400000);
                } else if (loan.isDefaulted) {
                    defaultedLoansCount++;
                    // For defaults, "collected" is the recovered amount
                    totalCollected += parseFloat(loan.recoveredAmount) || 0;
                    // Interest earned on defaulted loans is complex, often considered loss.
                    // For simplicity here, we might consider (recovered - principal) or just 0 for interest.
                    // Let's assume interest earned is (recovered - principal) if positive, else 0.
                    totalInterestEarned += Math.max(0, (parseFloat(loan.recoveredAmount) || 0) - principal);
                } else { // Active loans, estimate interest earned up to bulkPayoffDate
                    const payoffInfo = CalculatorLogic.calculateFullLoanDetails(loan, bulkPayoffDate, false, false, null, true);
                    totalInterestEarned += (payoffInfo.totalPayoff - principal);
                    // For active loans, "collected" isn't applicable yet for ROI calc in this simple model
                }
            });

            const yieldRate = totalPrincipal > 0 ? totalInterestEarned / totalPrincipal : 0;
            const defaultRate = loans.length > 0 ? defaultedLoansCount / loans.length : 0;
            const avgTerm = paidOrRefinancedLoansCount > 0 ? totalDaysToPayoff / paidOrRefinancedLoansCount : 0;
            const collectionRate = loans.length > 0 ? paidOrRefinancedLoansCount / loans.length : 0; // Simplified: only fully closed non-defaulted
            const roi = totalPrincipal > 0 ? (totalCollected - totalPrincipal) / totalPrincipal : 0; // Based on what's actually collected vs principal out

            return { yieldRate, defaultRate, avgTerm, collectionRate, roi, totalPrincipal, totalInterestEarned, totalCollected, paidOrRefinancedLoansCount, defaultedLoansCount, totalLoans: loans.length };
        },

        generatePortfolioAnalytics: function(allLoansData) {
            if (!this.dom.portfolioYield) this.initialize();
            const filteredLoans = this.filterLoans(allLoansData);

            if (filteredLoans.length === 0) {
                if (window.UIUtils) UIUtils.showMessage("No loan data for selected portfolio filters.", "info");
                this.clearKPIs();
                this.clearCharts();
                return;
            }

            const metrics = this.calculateMetrics(filteredLoans);

            if(this.dom.portfolioYield) this.dom.portfolioYield.textContent = AppUtils.formatPercent(metrics.yieldRate);
            if(this.dom.defaultRate) this.dom.defaultRate.textContent = AppUtils.formatPercent(metrics.defaultRate);
            if(this.dom.avgLoanTerm) this.dom.avgLoanTerm.textContent = `${Math.round(metrics.avgTerm)} days`;
            if(this.dom.collectionRate) this.dom.collectionRate.textContent = AppUtils.formatPercent(metrics.collectionRate);
            if(this.dom.portfolioROI) this.dom.portfolioROI.textContent = AppUtils.formatPercent(metrics.roi);

            this.renderCharts(filteredLoans, metrics);
        },

        renderCharts: function(loans, metrics) {
            const theme = UIUtils.getCurrentTheme();
            const barLineOptions = ChartService.getDefaultChartOptions(theme);
            const pieOptions = ChartService.getDefaultPieDoughnutOptions(theme);

            // Portfolio Yield by State (if no state filter is active)
            const stateYields = {};
            if (! (this.dom.portfolioStateFilter && this.dom.portfolioStateFilter.value)) {
                 loans.forEach(loan => {
                    if (!stateYields[loan.state]) stateYields[loan.state] = { principal: 0, interest: 0, collected:0 };
                    const principal = parseFloat(loan.loanAmount) || 0;
                    stateYields[loan.state].principal += principal;
                    if(loan.isPaid || loan.isRefinanced){
                        const closeDate = loan.isPaid ? loan.datePaid : loan.dateRefinanced;
                        const payoff = loan.actualPayoffReceived != null ? parseFloat(loan.actualPayoffReceived) : CalculatorLogic.calculateFullLoanDetails(loan, closeDate, loan.isPaid, loan.isRefinanced, null, true).totalPayoff;
                        stateYields[loan.state].interest += (payoff - principal);
                        stateYields[loan.state].collected += payoff;
                    } else if (loan.isDefaulted) {
                        stateYields[loan.state].collected += parseFloat(loan.recoveredAmount) || 0;
                        stateYields[loan.state].interest += Math.max(0, (parseFloat(loan.recoveredAmount) || 0) - principal);
                    }
                    // Active loans contribute to principal but not directly to "realized" interest/collected for this chart
                });
            }
            const yieldChartData = {
                labels: Object.keys(stateYields),
                datasets: [{ label: 'Portfolio Yield (%)', data: Object.values(stateYields).map(s => s.principal > 0 ? (s.interest / s.principal * 100).toFixed(2) : 0), backgroundColor: '#3b82f6' }]
            };
            ChartService.createOrUpdateChart('portfolioYieldChart', 'bar', yieldChartData, barLineOptions);

            // Performance Timeline (Monthly Originations vs Collections over last 12 months)
            const monthlyData = {};
            const today = new Date();
            for (let i = 11; i >= 0; i--) {
                const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
                monthlyData[`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`] = { originations: 0, collections: 0 };
            }
            loans.forEach(loan => {
                const loanDate = new Date(loan.loanDate + "T00:00:00");
                const loanMonthKey = `${loanDate.getFullYear()}-${String(loanDate.getMonth() + 1).padStart(2, '0')}`;
                if (monthlyData[loanMonthKey]) monthlyData[loanMonthKey].originations += (parseFloat(loan.loanAmount) || 0);

                if (loan.isPaid || loan.isRefinanced) {
                    const closeDateStr = loan.isPaid ? loan.datePaid : loan.dateRefinanced;
                    const closeDate = new Date(closeDateStr + "T00:00:00");
                    const closeMonthKey = `${closeDate.getFullYear()}-${String(closeDate.getMonth() + 1).padStart(2, '0')}`;
                    if (monthlyData[closeMonthKey]) {
                         const payoffAmount = loan.actualPayoffReceived != null ? parseFloat(loan.actualPayoffReceived) : CalculatorLogic.calculateFullLoanDetails(loan, closeDateStr, loan.isPaid, loan.isRefinanced, null, true).totalPayoff;
                         monthlyData[closeMonthKey].collections += payoffAmount;
                    }
                } else if (loan.isDefaulted && loan.recoveredAmount > 0) {
                    const defaultDate = new Date(loan.defaultDate + "T00:00:00");
                    const defaultMonthKey = `${defaultDate.getFullYear()}-${String(defaultDate.getMonth() + 1).padStart(2, '0')}`;
                     if (monthlyData[defaultMonthKey]) monthlyData[defaultMonthKey].collections += (parseFloat(loan.recoveredAmount) || 0);
                }
            });
            const timelineLabels = Object.keys(monthlyData);
            const performanceTimelineData = {
                labels: timelineLabels,
                datasets: [
                    { label: 'Originations ($)', data: timelineLabels.map(m => monthlyData[m].originations), borderColor: '#10b981', tension: 0.1, fill: false },
                    { label: 'Collections ($)', data: timelineLabels.map(m => monthlyData[m].collections), borderColor: '#f59e0b', tension: 0.1, fill: false }
                ]
            };
            ChartService.createOrUpdateChart('performanceTimelineChart', 'line', performanceTimelineData, barLineOptions);

            // Risk Distribution by Amount (Active Loans)
            const activeLoans = loans.filter(l => !l.isPaid && !l.isRefinanced && !l.isDefaulted);
            const riskBins = { low: 0, medium: 0, high: 0 }; // Count of loans
            activeLoans.forEach(loan => {
                const amount = parseFloat(loan.loanAmount) || 0;
                if (amount < 1000) riskBins.low++;
                else if (amount <= 3000) riskBins.medium++;
                else riskBins.high++;
            });
            const riskDistributionData = {
                labels: ['Low Risk (<$1K)', 'Medium Risk ($1K-$3K)', 'High Risk (>$3K)'],
                datasets: [{ data: [riskBins.low, riskBins.medium, riskBins.high], backgroundColor: ['#10b981', '#f59e0b', '#ef4444'] }]
            };
            ChartService.createOrUpdateChart('riskDistributionChart', 'doughnut', riskDistributionData, pieOptions);

            // Monthly Origination vs Collection (using the same monthlyData as performance timeline)
            const originationCollectionData = {
                 labels: timelineLabels,
                 datasets: [
                    { label: 'Originations ($)', data: timelineLabels.map(m => monthlyData[m].originations), backgroundColor: '#3b82f6' },
                    { label: 'Collections ($)', data: timelineLabels.map(m => monthlyData[m].collections), backgroundColor: '#10b981' }
                ]
            };
            ChartService.createOrUpdateChart('originationCollectionChart', 'bar', originationCollectionData, barLineOptions);

        },

        clearKPIs: function() {
            if (!this.dom.portfolioYield) this.initialize();
            if(this.dom.portfolioYield) this.dom.portfolioYield.textContent = '0.00%';
            if(this.dom.defaultRate) this.dom.defaultRate.textContent = '0.00%';
            if(this.dom.avgLoanTerm) this.dom.avgLoanTerm.textContent = '0 days';
            if(this.dom.collectionRate) this.dom.collectionRate.textContent = '0.00%';
            if(this.dom.portfolioROI) this.dom.portfolioROI.textContent = '0.00%';
        },

        clearCharts: function() {
            ['portfolioYieldChart', 'performanceTimelineChart', 'riskDistributionChart', 'originationCollectionChart'].forEach(id => {
                if (ChartService.chartInstances[id]) {
                    ChartService.chartInstances[id].destroy();
                    delete ChartService.chartInstances[id];
                }
            });
        }
    };
    console.log('portfolioCharts.js loaded');
})(window.App, window.AppUtils, window.ChartService, window.CalculatorLogic);
