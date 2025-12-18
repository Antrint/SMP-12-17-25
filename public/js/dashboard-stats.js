// Dashboard statistics with animated counters

document.addEventListener('DOMContentLoaded', function() {
    // Function to load and animate dashboard statistics
    async function loadDashboardStats() {
        try {
            const response = await fetch('/api/dashboard/stats');
            if (!response.ok) throw new Error('Failed to fetch dashboard stats');
            
            const stats = await response.json();
            
            // Animate counters for each statistic
            animateStatCounters(stats);
            
        } catch (error) {
            console.error('Error loading dashboard stats:', error);
            if (window.AnimationUtils) {
                AnimationUtils.showMessage('Failed to load dashboard statistics', 'error');
            }
        }
    }
    
    // Animate statistical counters
    function animateStatCounters(stats) {
        // Total Loans
        const totalLoansElement = document.getElementById('totalLoans');
        if (totalLoansElement && stats.totalLoans !== undefined) {
            AnimationUtils.animateCounter(totalLoansElement, 0, stats.totalLoans, 1500);
        }
        
        // Active Loans
        const activeLoansElement = document.getElementById('activeLoans');
        if (activeLoansElement && stats.activeLoans !== undefined) {
            AnimationUtils.animateCounter(activeLoansElement, 0, stats.activeLoans, 1800);
        }
        
        // Total Loan Amount
        const totalAmountElement = document.getElementById('totalLoanAmount');
        if (totalAmountElement && stats.totalLoanAmount !== undefined) {
            AnimationUtils.animateCurrency(totalAmountElement, 0, stats.totalLoanAmount, 2000);
        }
        
        // Outstanding Balance
        const outstandingElement = document.getElementById('outstandingBalance');
        if (outstandingElement && stats.outstandingBalance !== undefined) {
            AnimationUtils.animateCurrency(outstandingElement, 0, stats.outstandingBalance, 2200);
        }
        
        // Paid Loans
        const paidLoansElement = document.getElementById('paidLoans');
        if (paidLoansElement && stats.paidLoans !== undefined) {
            AnimationUtils.animateCounter(paidLoansElement, 0, stats.paidLoans, 1600);
        }
        
        // Default Rate (percentage)
        const defaultRateElement = document.getElementById('defaultRate');
        if (defaultRateElement && stats.defaultRate !== undefined) {
            const startTime = performance.now();
            const duration = 1400;
            const endValue = stats.defaultRate;
            
            function updatePercentage(currentTime) {
                const elapsed = currentTime - startTime;
                const progress = Math.min(elapsed / duration, 1);
                const easeOutCubic = 1 - Math.pow(1 - progress, 3);
                const currentValue = endValue * easeOutCubic;
                
                defaultRateElement.textContent = currentValue.toFixed(1) + '%';
                
                if (progress < 1) {
                    requestAnimationFrame(updatePercentage);
                } else {
                    defaultRateElement.textContent = endValue.toFixed(1) + '%';
                    defaultRateElement.classList.add('counter-animate');
                }
            }
            
            requestAnimationFrame(updatePercentage);
        }
        
        // Average Loan Amount
        const avgLoanElement = document.getElementById('averageLoanAmount');
        if (avgLoanElement && stats.averageLoanAmount !== undefined) {
            AnimationUtils.animateCurrency(avgLoanElement, 0, stats.averageLoanAmount, 1900);
        }
        
        // Monthly Revenue
        const monthlyRevenueElement = document.getElementById('monthlyRevenue');
        if (monthlyRevenueElement && stats.monthlyRevenue !== undefined) {
            AnimationUtils.animateCurrency(monthlyRevenueElement, 0, stats.monthlyRevenue, 2100);
        }
    }
    
    // Function to update individual stat cards with animation
    function updateStatCard(cardId, value, isPercentage = false, isCurrency = false) {
        const element = document.getElementById(cardId);
        if (!element) return;
        
        const currentValue = parseFloat(element.textContent.replace(/[^0-9.-]/g, '')) || 0;
        
        if (isCurrency) {
            AnimationUtils.animateCurrency(element, currentValue, value);
        } else if (isPercentage) {
            const startTime = performance.now();
            const duration = 1000;
            
            function updatePercentage(currentTime) {
                const elapsed = currentTime - startTime;
                const progress = Math.min(elapsed / duration, 1);
                const easeOutCubic = 1 - Math.pow(1 - progress, 3);
                const animatedValue = currentValue + (value - currentValue) * easeOutCubic;
                
                element.textContent = animatedValue.toFixed(1) + '%';
                
                if (progress < 1) {
                    requestAnimationFrame(updatePercentage);
                }
            }
            
            requestAnimationFrame(updatePercentage);
        } else {
            AnimationUtils.animateCounter(element, currentValue, value);
        }
    }
    
    // Refresh stats periodically
    function startStatsRefresh(interval = 300000) { // 5 minutes
        setInterval(loadDashboardStats, interval);
    }
    
    // Initialize stats loading
    loadDashboardStats();
    
    // Start periodic refresh
    startStatsRefresh();
    
    // Add hover effects to stat cards
    const statCards = document.querySelectorAll('.stat-card');
    statCards.forEach(card => {
        card.addEventListener('mouseenter', function() {
            this.style.transform = 'translateY(-4px) scale(1.02)';
        });
        
        card.addEventListener('mouseleave', function() {
            this.style.transform = 'translateY(0) scale(1)';
        });
    });
    
    // Export functions for external use
    window.DashboardStats = {
        loadDashboardStats,
        updateStatCard,
        animateStatCounters
    };
});

// Example usage for manual stat updates:
/*
// Update a single stat with animation
DashboardStats.updateStatCard('totalLoans', 1250);
DashboardStats.updateStatCard('defaultRate', 3.2, true); // percentage
DashboardStats.updateStatCard('totalLoanAmount', 2500000, false, true); // currency
*/