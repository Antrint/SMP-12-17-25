// Profitability Analysis Tab Logic (Admin Only)

let revenueByStateChartInstance = null;
let monthlyRevenueChartInstance = null;
let profitByLoanSizeChartInstance = null;
let customerLifetimeValueChartInstance = null;

// Assumes `allLoans` is available.
// Assumes utility functions are available.

/**
 * Main function to generate and display profitability analysis.
 */
function generateProfitabilityAnalysis() {
    const loansToAnalyze = (typeof allLoans !== 'undefined' && Array.isArray(allLoans)) ? allLoans : [];
    if (loansToAnalyze.length === 0) {
        if(typeof showMessage === 'function') showMessage("No loan data available for profitability analysis.", "info");
        // Destroy charts
        if (revenueByStateChartInstance) revenueByStateChartInstance.destroy();
        if (monthlyRevenueChartInstance) monthlyRevenueChartInstance.destroy();
        if (profitByLoanSizeChartInstance) profitByLoanSizeChartInstance.destroy();
        if (customerLifetimeValueChartInstance) customerLifetimeValueChartInstance.destroy();
        // Reset KPIs
        document.getElementById('totalRevenue').textContent = '$0.00';
        document.getElementById('netInterestIncome').textContent = '$0.00';
        document.getElementById('profitMargin').textContent = '0.00%';
        document.getElementById('revenuePerLoan').textContent = '$0.00';
        return;
    }

    const profitMetrics = calculateProfitabilityMetrics(loansToAnalyze);

    // Update KPI display
    document.getElementById('totalRevenue').textContent = formatCurrency(profitMetrics.totalRevenue);
    document.getElementById('netInterestIncome').textContent = formatCurrency(profitMetrics.netInterestIncome);
    document.getElementById('profitMargin').textContent = formatPercent(profitMetrics.profitMargin);
    document.getElementById('revenuePerLoan').textContent = formatCurrency(profitMetrics.revenuePerLoan);

    generateProfitabilityCharts(loansToAnalyze, profitMetrics);
}

/**
 * Calculates key profitability metrics from a list of loans.
 * @param {Array} loans - Array of all loans.
 * @returns {object} Object containing calculated profitability metrics.
 */
function calculateProfitabilityMetrics(loans) {
    let totalRevenueFromCompleted = 0; // Sum of actualPayoffReceived for Paid/Refinanced
    let totalPrincipalOfCompleted = 0; // Sum of loanAmount for Paid/Refinanced
    let totalFeesFromCompleted = 0; // Sum of all fees to match database analysis calculation
    let completedLoansCount = 0;

    loans.forEach(loan => {
        const principal = parseFloat(loan.loanAmount) || 0;
        if (loan.isPaid || loan.isRefinanced) {
            // Only include loans with actual recorded payoff amounts for accurate profitability
            if (loan.actualPayoffReceived != null && loan.actualPayoffReceived > 0) {
                completedLoansCount++;
                totalPrincipalOfCompleted += principal;
                const finalAmount = parseFloat(loan.actualPayoffReceived);
                totalRevenueFromCompleted += finalAmount;
                
                // Calculate total fees (admin/processing + other fees) to match database analysis
                const tnAnnualFees = (loan.state === 'TN' && loan.tn_annual_fee_rate > 0) ? 
                    (principal * (parseFloat(loan.tn_annual_fee_rate) / 100)) : 0;
                const actualAdminProcessingFees = (parseFloat(loan.il_admin_fee) || 0) + 
                    (parseFloat(loan.oh_processing_fee) || 0) + 
                    (parseFloat(loan.ky_processing_fee) || 0) + 
                    tnAnnualFees;
                const otherFees = (parseFloat(loan.additionalCharge) || 0) + (parseFloat(loan.accumulated_additional_charges) || 0);
                totalFeesFromCompleted += actualAdminProcessingFees + otherFees;
            }
            // Note: Loans without actualPayoffReceived are not included in profitability calculations
        }
    });

    const netIncomeFromCompleted = totalRevenueFromCompleted - totalPrincipalOfCompleted - totalFeesFromCompleted;
    const profitMargin = totalRevenueFromCompleted > 0 ? netIncomeFromCompleted / totalRevenueFromCompleted : 0;
    const revenuePerCompletedLoan = completedLoansCount > 0 ? totalRevenueFromCompleted / completedLoansCount : 0;

    return {
        totalRevenue: totalRevenueFromCompleted,
        netInterestIncome: netIncomeFromCompleted, // Naming this "Net Income from Completed Loans" might be clearer
        profitMargin: profitMargin,
        revenuePerLoan: revenuePerCompletedLoan, // This is per *completed* loan
        totalPrincipalCompleted: totalPrincipalOfCompleted,
        completedLoansCount: completedLoansCount
    };
}

/**
 * Generates and updates charts for the Profitability Analysis tab.
 * @param {Array} loans - Array of all loans.
 * @param {object} profitMetrics - Calculated profitability metrics.
 */
function generateProfitabilityCharts(loans, profitMetrics) {
    const currentTheme = typeof getCurrentTheme === 'function' ? getCurrentTheme() : 'light';
    const chartTextColor = currentTheme === 'dark' ? '#cbd5e1' : '#6b7280';
    const chartGridColor = currentTheme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';
    const baseChartOptions = {
        responsive: true, maintainAspectRatio: false,
        plugins: { legend: { labels: { color: chartTextColor, usePointStyle: true } } },
        scales: { x: { ticks: { color: chartTextColor }, grid: { color: chartGridColor } }, y: { ticks: { color: chartTextColor, callback: (val) => formatCurrency(val) }, grid: { color: chartGridColor }, beginAtZero: true } }
    };
     const pieDoughnutOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: chartTextColor, usePointStyle: true }, position: 'bottom' } } };


    // Revenue by State (from completed loans)
    const stateRevenue = calculateRevenueByState(loans.filter(l => l.isPaid || l.isRefinanced));
    revenueByStateChartInstance = createOptimizedChart('revenueByStateChart', {
        type: 'bar',
        data: {
            labels: Object.keys(stateRevenue),
            datasets: [{ label: 'Total Revenue from Completed Loans ($)', data: Object.values(stateRevenue), backgroundColor: '#10b981' }]
        },
        options: baseChartOptions
    });

    // Monthly Revenue Trend (from completed loans)
    const monthlyRevenue = calculateMonthlyRevenueTrend(loans.filter(l => l.isPaid || l.isRefinanced));
    monthlyRevenueChartInstance = createOptimizedChart('monthlyRevenueChart', {
        type: 'line',
        data: {
            labels: monthlyRevenue.labels,
            datasets: [{ label: 'Monthly Revenue from Completed Loans ($)', data: monthlyRevenue.revenue, borderColor: '#3b82f6', tension: 0.1, fill:false }]
        },
        options: baseChartOptions
    });

    // Profit by Loan Size (from completed loans)
    const profitBySize = calculateProfitByLoanSize(loans.filter(l => l.isPaid || l.isRefinanced));
    profitByLoanSizeChartInstance = createOptimizedChart('profitByLoanSizeChart', {
        type: 'bar',
        data: {
            labels: profitBySize.labels,
            datasets: [{ label: 'Average Profit per Completed Loan ($)', data: profitBySize.profits, backgroundColor: '#f59e0b' }]
        },
        options: baseChartOptions
    });

    // Customer Lifetime Value (Scatter Plot: Num Loans vs. Total Revenue from that Customer)
    const clvData = calculateCustomerLifetimeValue(loans); // Uses all loans to count, but revenue only from completed
     customerLifetimeValueChartInstance = createOptimizedChart('customerLifetimeValueChart', {
        type: 'scatter',
        data: {
            datasets: [{
                label: 'Customer Value (Completed Loans)',
                data: clvData,
                backgroundColor: '#8b5cf6'
            }]
        },
        options: { ...baseChartOptions, scales: {...baseChartOptions.scales, x: {...baseChartOptions.scales.x, title: {display: true, text: 'Number of Loans per Customer', color: chartTextColor}, ticks:{callback: val => val}}, y: {...baseChartOptions.scales.y, title: {display: true, text: 'Total Revenue from Customer ($)', color: chartTextColor}}}}
    });
}


// Helper functions for Profitability charts
function calculateRevenueByState(completedLoans) {
    const stateRevenue = {};
    completedLoans.forEach(loan => {
        if (!stateRevenue[loan.state]) stateRevenue[loan.state] = 0;
        const principal = parseFloat(loan.loanAmount) || 0;
        // Only use actual recorded revenue, not theoretical calculations
        const revenue = (loan.actualPayoffReceived != null && loan.actualPayoffReceived > 0) ? 
            parseFloat(loan.actualPayoffReceived) : 0;
        stateRevenue[loan.state] += revenue;
    });
    return stateRevenue;
}

function calculateMonthlyRevenueTrend(completedLoans) {
    const monthlyData = {};
    const sortedLoans = [...completedLoans].sort((a, b) => new Date(a.datePaid || a.dateRefinanced) - new Date(b.datePaid || b.dateRefinanced));

    sortedLoans.forEach(loan => {
        const closeDate = new Date((loan.datePaid || loan.dateRefinanced) + "T00:00:00");
        const monthKey = `${closeDate.getFullYear()}-${(closeDate.getMonth() + 1).toString().padStart(2, '0')}`;
        if (!monthlyData[monthKey]) monthlyData[monthKey] = 0;
        const principal = parseFloat(loan.loanAmount) || 0;
        // Only use actual recorded revenue, not theoretical calculations
        const revenue = (loan.actualPayoffReceived != null && loan.actualPayoffReceived > 0) ? 
            parseFloat(loan.actualPayoffReceived) : 0;
        monthlyData[monthKey] += revenue;
    });
    const labels = Object.keys(monthlyData).sort();
    return { labels, revenue: labels.map(month => monthlyData[month]) };
}

function calculateProfitByLoanSize(completedLoans) {
    const sizeBins = {
        '<$500': { totalProfit: 0, count: 0 }, '$500-1K': { totalProfit: 0, count: 0 },
        '$1K-2K': { totalProfit: 0, count: 0 }, '$2K-3K': { totalProfit: 0, count: 0 },
        '$3K-5K': { totalProfit: 0, count: 0 }, '>$5K': { totalProfit: 0, count: 0 }
    };
    completedLoans.forEach(loan => {
        const principal = parseFloat(loan.loanAmount) || 0;
        // Only use actual recorded revenue, not theoretical calculations
        const revenue = (loan.actualPayoffReceived != null && loan.actualPayoffReceived > 0) ? 
            parseFloat(loan.actualPayoffReceived) : 0;
        // Calculate total fees to match database analysis method
        const tnAnnualFees = (loan.state === 'TN' && loan.tn_annual_fee_rate > 0) ? 
            (principal * (parseFloat(loan.tn_annual_fee_rate) / 100)) : 0;
        const actualAdminProcessingFees = (parseFloat(loan.il_admin_fee) || 0) + 
            (parseFloat(loan.oh_processing_fee) || 0) + 
            (parseFloat(loan.ky_processing_fee) || 0) + 
            tnAnnualFees;
        const otherFees = (parseFloat(loan.additionalCharge) || 0) + (parseFloat(loan.accumulated_additional_charges) || 0);
        const profit = revenue - principal - actualAdminProcessingFees - otherFees;
        let bin;
        if (principal < 500) bin = '<$500';
        else if (principal <= 1000) bin = '$500-1K';
        else if (principal <= 2000) bin = '$1K-2K';
        else if (principal <= 3000) bin = '$2K-$3K';
        else if (principal <= 5000) bin = '$3K-$5K';
        else bin = '>$5K';
        sizeBins[bin].totalProfit += profit;
        sizeBins[bin].count++;
    });
    const labels = Object.keys(sizeBins);
    const profits = labels.map(label => sizeBins[label].count > 0 ? sizeBins[label].totalProfit / sizeBins[label].count : 0);
    return { labels, profits };
}

function calculateCustomerLifetimeValue(allLoansData) {
    const customerData = {}; // Key: borrowerName
    allLoansData.forEach(loan => {
        const customerKey = loan.borrowerName || `${loan.firstName} ${loan.lastName}`;
        if (!customerData[customerKey]) {
            customerData[customerKey] = { loanCount: 0, totalRevenue: 0, totalInterest: 0 };
        }
        customerData[customerKey].loanCount++;
        if (loan.isPaid || loan.isRefinanced) {
            const principal = parseFloat(loan.loanAmount) || 0;
            // Only use actual recorded revenue, not theoretical calculations
            const revenue = (loan.actualPayoffReceived != null && loan.actualPayoffReceived > 0) ? 
                parseFloat(loan.actualPayoffReceived) : 0;
            customerData[customerKey].totalRevenue += revenue;
            // Calculate net interest using the same method as database analysis
            const tnAnnualFees = (loan.state === 'TN' && loan.tn_annual_fee_rate > 0) ? 
                (principal * (parseFloat(loan.tn_annual_fee_rate) / 100)) : 0;
            const actualAdminProcessingFees = (parseFloat(loan.il_admin_fee) || 0) + 
                (parseFloat(loan.oh_processing_fee) || 0) + 
                (parseFloat(loan.ky_processing_fee) || 0) + 
                tnAnnualFees;
            const otherFees = (parseFloat(loan.additionalCharge) || 0) + (parseFloat(loan.accumulated_additional_charges) || 0);
            const interestEarned = revenue - principal - actualAdminProcessingFees - otherFees;
            customerData[customerKey].totalInterest += Math.max(0, interestEarned);
        }
    });
    return Object.values(customerData).map(cust => ({ x: cust.loanCount, y: cust.totalRevenue }));
}

// Initialize this tab if/when it becomes active
document.addEventListener('DOMContentLoaded', () => {
    // generateProfitabilityAnalysis(); // Call this when tab becomes active or data is ready
});
