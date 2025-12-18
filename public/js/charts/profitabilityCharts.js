// public/js/charts/profitabilityCharts.js
// Specific charts for Profitability Analysis tab.

(function(App, AppUtils, ChartService, CalculatorLogic) {
    'use strict';

    window.ProfitabilityCharts = {
        dom: {
            totalRevenue: null, netInterestIncome: null, profitMargin: null, revenuePerLoan: null,
        },

        initialize: function() {
            this.cacheDOMElements();
        },

        cacheDOMElements: function() {
            const ids = ['totalRevenue', 'netInterestIncome', 'profitMargin', 'revenuePerLoan'];
            ids.forEach(id => {
                const el = document.getElementById(id);
                if (el) this.dom[id] = el;
            });
        },

        calculateMetrics: function(loans) {
            let totalRevenue = 0, totalPrincipal = 0, netInterestIncome = 0, completedLoansCount = 0;

            loans.forEach(loan => {
                const principal = parseFloat(loan.loanAmount) || 0;
                totalPrincipal += principal;

                if (loan.isPaid || loan.isRefinanced) {
                    completedLoansCount++;
                    const closeDate = loan.isPaid ? loan.datePaid : loan.dateRefinanced;
                    const collectedAmount = loan.actualPayoffReceived != null ? parseFloat(loan.actualPayoffReceived) : CalculatorLogic.calculateFullLoanDetails(loan, closeDate, loan.isPaid, loan.isRefinanced, null, true).totalPayoff;
                    totalRevenue += collectedAmount;

                    // Net interest income considers principal, admin/processing fees, and other additional charges.
                    const adminFee = DbAnalysisCharts.getEstimatedAdminFee(loan); // Using the helper from DbAnalysisCharts
                    const otherFees = (parseFloat(loan.additionalCharge) || 0) + (parseFloat(loan.accumulated_additional_charges) || 0);
                    netInterestIncome += (collectedAmount - principal - adminFee - otherFees);
                }
                // Active/Defaulted loans don't contribute to "realized" revenue/profit in this simple model
            });

            const profitMargin = totalRevenue > 0 ? netInterestIncome / totalRevenue : 0;
            const revenuePerCompletedLoan = completedLoansCount > 0 ? totalRevenue / completedLoansCount : 0;

            return { totalRevenue, netInterestIncome, profitMargin, revenuePerLoan: revenuePerCompletedLoan, totalPrincipal, completedLoansCount };
        },

        generateProfitabilityAnalysis: function(allLoansData) {
            if (!this.dom.totalRevenue) this.initialize();

            if (!allLoansData || allLoansData.length === 0) {
                if(window.UIUtils) UIUtils.showMessage("No loan data for profitability analysis.", "info");
                this.clearKPIs();
                this.clearCharts();
                return;
            }

            const metrics = this.calculateMetrics(allLoansData);

            if(this.dom.totalRevenue) this.dom.totalRevenue.textContent = AppUtils.formatCurrency(metrics.totalRevenue);
            if(this.dom.netInterestIncome) this.dom.netInterestIncome.textContent = AppUtils.formatCurrency(metrics.netInterestIncome);
            if(this.dom.profitMargin) this.dom.profitMargin.textContent = AppUtils.formatPercent(metrics.profitMargin);
            if(this.dom.revenuePerLoan) this.dom.revenuePerLoan.textContent = AppUtils.formatCurrency(metrics.revenuePerLoan);

            this.renderCharts(allLoansData, metrics);
        },

        renderCharts: function(loans, metrics) {
            const theme = UIUtils.getCurrentTheme();
            const barLineOptions = ChartService.getDefaultChartOptions(theme);
            const scatterOptions = { ...barLineOptions, scales: { ...barLineOptions.scales, x: { ...barLineOptions.scales.x, title: { display: true, text: 'Number of Loans', color: theme === 'dark' ? '#cbd5e1' : '#6b7280'}}, y: { ...barLineOptions.scales.y, title: { display: true, text: 'Total Revenue ($)', color: theme === 'dark' ? '#cbd5e1' : '#6b7280'}}} };


            // Revenue by State
            const stateRevenue = {};
            loans.forEach(loan => {
                if (loan.isPaid || loan.isRefinanced) {
                    if (!stateRevenue[loan.state]) stateRevenue[loan.state] = 0;
                    const closeDate = loan.isPaid ? loan.datePaid : loan.dateRefinanced;
                    stateRevenue[loan.state] += loan.actualPayoffReceived != null ? parseFloat(loan.actualPayoffReceived) : CalculatorLogic.calculateFullLoanDetails(loan, closeDate, loan.isPaid, loan.isRefinanced, null, true).totalPayoff;
                }
            });
            ChartService.createOrUpdateChart('revenueByStateChart', 'bar', {
                labels: Object.keys(stateRevenue),
                datasets: [{ label: 'Revenue ($)', data: Object.values(stateRevenue), backgroundColor: '#10b981' }]
            }, barLineOptions);

            // Monthly Revenue Trend
            const monthlyRevenue = {};
            const today = new Date();
            for (let i = 11; i >= 0; i--) { // Last 12 months
                const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
                monthlyRevenue[`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`] = 0;
            }
            loans.forEach(loan => {
                if (loan.isPaid || loan.isRefinanced) {
                    const closeDateStr = loan.isPaid ? loan.datePaid : loan.dateRefinanced;
                    const closeDate = new Date(closeDateStr + "T00:00:00");
                    const monthKey = `${closeDate.getFullYear()}-${String(closeDate.getMonth() + 1).padStart(2, '0')}`;
                    if (monthlyRevenue.hasOwnProperty(monthKey)) {
                         monthlyRevenue[monthKey] += loan.actualPayoffReceived != null ? parseFloat(loan.actualPayoffReceived) : CalculatorLogic.calculateFullLoanDetails(loan, closeDateStr, loan.isPaid, loan.isRefinanced, null, true).totalPayoff;
                    }
                }
            });
            const revenueLabels = Object.keys(monthlyRevenue);
            ChartService.createOrUpdateChart('monthlyRevenueChart', 'line', {
                labels: revenueLabels,
                datasets: [{ label: 'Monthly Revenue ($)', data: revenueLabels.map(m => monthlyRevenue[m]), borderColor: '#3b82f6', tension: 0.1 }]
            }, barLineOptions);

            // Profit by Loan Size
            const profitBySize = { '<$1K': { totalProfit: 0, count: 0 }, '$1-3K': { totalProfit: 0, count: 0 }, '$3-5K': { totalProfit: 0, count: 0 }, '>$5K': { totalProfit: 0, count: 0 } };
            loans.forEach(loan => {
                if (loan.isPaid || loan.isRefinanced) {
                    const principal = parseFloat(loan.loanAmount) || 0;
                    const closeDate = loan.isPaid ? loan.datePaid : loan.dateRefinanced;
                    const revenue = loan.actualPayoffReceived != null ? parseFloat(loan.actualPayoffReceived) : CalculatorLogic.calculateFullLoanDetails(loan, closeDate, loan.isPaid, loan.isRefinanced, null, true).totalPayoff;
                    const profit = revenue - principal; // Simplified profit for this chart
                    let binKey;
                    if (principal < 1000) binKey = '<$1K';
                    else if (principal <= 3000) binKey = '$1-3K';
                    else if (principal <= 5000) binKey = '$3-5K';
                    else binKey = '>$5K';
                    profitBySize[binKey].totalProfit += profit;
                    profitBySize[binKey].count++;
                }
            });
            const profitLabels = Object.keys(profitBySize);
            ChartService.createOrUpdateChart('profitByLoanSizeChart', 'bar', {
                labels: profitLabels,
                datasets: [{ label: 'Average Profit ($)', data: profitLabels.map(l => profitBySize[l].count > 0 ? profitBySize[l].totalProfit / profitBySize[l].count : 0), backgroundColor: '#f59e0b' }]
            }, barLineOptions);

            // Customer Lifetime Value (Simplified: Total revenue per borrower name)
            const customerData = {};
            loans.forEach(loan => {
                if (loan.isPaid || loan.isRefinanced) {
                    const customerKey = loan.borrowerName;
                    if (!customerData[customerKey]) customerData[customerKey] = { loanCount: 0, totalRevenue: 0 };
                    customerData[customerKey].loanCount++;
                    const closeDate = loan.isPaid ? loan.datePaid : loan.dateRefinanced;
                     customerData[customerKey].totalRevenue += loan.actualPayoffReceived != null ? parseFloat(loan.actualPayoffReceived) : CalculatorLogic.calculateFullLoanDetails(loan, closeDate, loan.isPaid, loan.isRefinanced, null, true).totalPayoff;
                }
            });
            ChartService.createOrUpdateChart('customerLifetimeValueChart', 'scatter', {
                datasets: [{ label: 'Customer Lifetime Value', data: Object.values(customerData).map(c => ({ x: c.loanCount, y: c.totalRevenue })), backgroundColor: '#8b5cf6' }]
            }, scatterOptions);
        },

        clearKPIs: function() {
            if (!this.dom.totalRevenue) this.initialize();
            if(this.dom.totalRevenue) this.dom.totalRevenue.textContent = '$0.00';
            if(this.dom.netInterestIncome) this.dom.netInterestIncome.textContent = '$0.00';
            if(this.dom.profitMargin) this.dom.profitMargin.textContent = '0.00%';
            if(this.dom.revenuePerLoan) this.dom.revenuePerLoan.textContent = '$0.00';
        },

        clearCharts: function() {
            ['revenueByStateChart', 'monthlyRevenueChart', 'profitByLoanSizeChart', 'customerLifetimeValueChart'].forEach(id => {
                 if (ChartService.chartInstances[id]) {
                    ChartService.chartInstances[id].destroy();
                    delete ChartService.chartInstances[id];
                }
            });
        }
    };
    console.log('profitabilityCharts.js loaded');
})(window.App, window.AppUtils, window.ChartService, window.CalculatorLogic);
