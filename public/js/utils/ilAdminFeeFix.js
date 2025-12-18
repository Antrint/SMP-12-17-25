// IL Admin Fee Fix Utility
// Permanent integration of the IL admin fee fix into the main application

(function() {
    'use strict';
    
    // Create the IL Admin Fee Fix utility
    window.ILAdminFeeFix = {
        
        // Main fix function - ensures IL admin fee displays correctly
        fixDisplay: function() {
            const state = document.getElementById('loanState')?.value;
            const checkbox = document.getElementById('chargeILAdminFee');
            const input = document.getElementById('ilAdminFee');
            const loanId = document.getElementById('currentLoanId')?.textContent;
            
            if (state === 'IL' && loanId && checkbox && input) {
                // Try to get the loan data from various possible sources
                let loan = null;
                
                if (window.App && window.App.allLoans && Array.isArray(window.App.allLoans)) {
                    loan = window.App.allLoans.find(l => l.id === loanId);
                } else if (typeof allLoans !== 'undefined' && Array.isArray(allLoans)) {
                    loan = allLoans.find(l => l.id === loanId);
                }
                
                if (loan && loan.il_admin_fee !== undefined && loan.il_admin_fee !== null) {
                    const adminFeeValue = parseFloat(loan.il_admin_fee);
                    
                    // Set the correct values based on whether admin fee is > 0
                    if (adminFeeValue > 0) {
                        checkbox.checked = true;
                        input.value = (typeof formatCurrencyInput === 'function') ? 
                            formatCurrencyInput(adminFeeValue.toString()) : adminFeeValue.toFixed(2);
                    } else {
                        checkbox.checked = false;
                        input.value = '75.00'; // Default value when unchecked
                    }
                    
                    // Trigger the toggle function if it exists to show/hide the admin fee amount field
                    if (typeof toggleILAdminFeeAmount === 'function') {
                        toggleILAdminFeeAmount();
                    } else if (window.CalculatorUI && typeof window.CalculatorUI.toggleILAdminFeeAmount === 'function') {
                        window.CalculatorUI.toggleILAdminFeeAmount();
                    }
                    
                    // Fix the payoff summary display
                    setTimeout(() => {
                        const ilAdminFeeSummaryEl = document.getElementById('ilAdminFeeSummary');
                        if (ilAdminFeeSummaryEl && adminFeeValue > 0) {
                            ilAdminFeeSummaryEl.textContent = (typeof formatCurrency === 'function') ? 
                                formatCurrency(adminFeeValue) : '$' + adminFeeValue.toFixed(2);
                        }
                        
                        // Update principal display to include admin fee for consistency
                        // Both original and refinanced loans now store base amount in database, add admin fee for display
                        const principalEl = document.getElementById('principal');
                        if (principalEl && typeof calculationResults !== 'undefined' && calculationResults && calculationResults.principal && adminFeeValue > 0) {
                            // For both original and refinanced loans, add admin fee to principal for payoff summary display
                            // This ensures consistency: loan amount field shows base amount, payoff summary shows total with admin fee
                            const principalWithAdminFee = calculationResults.principal + adminFeeValue;
                            principalEl.textContent = (typeof formatCurrency === 'function') ?
                                formatCurrency(principalWithAdminFee) : '$' + principalWithAdminFee.toFixed(2);

                            const loanType = (loan && loan.refinancedFromLoanId) ? 'Refinanced' : 'Original';
                            console.log(`🔧 ILAdminFeeFix: ${loanType} loan - adding admin fee to principal for consistency`);
                        }
                    }, 500);
                    
                    return true;
                }
            }
            
            return false;
        },
        
        // Initialize the fix with automatic triggers
        initialize: function() {
            // Hook into loan row clicks
            document.addEventListener('click', (e) => {
                const target = e.target;
                const row = target.closest('.loan-row, tr[onclick*="loadLoan"], tr[id*="loan-row"]');
                
                if (row) {
                    // Apply fix after loan loading with multiple timeouts to ensure it works
                    setTimeout(() => this.fixDisplay(), 300);
                    setTimeout(() => this.fixDisplay(), 800);
                    setTimeout(() => this.fixDisplay(), 1500);
                }
            });
            
            // Monitor for DOM changes that indicate loan loading
            const observer = new MutationObserver((mutations) => {
                let shouldCheck = false;
                
                mutations.forEach((mutation) => {
                    // Check if loan ID was updated (indicates loan was loaded)
                    if (mutation.target.id === 'currentLoanId' && mutation.target.textContent) {
                        shouldCheck = true;
                    }
                    
                    // Check if loan state was changed to IL
                    if (mutation.target.id === 'loanState' && mutation.target.value === 'IL') {
                        shouldCheck = true;
                    }
                });
                
                if (shouldCheck) {
                    setTimeout(() => this.fixDisplay(), 150);
                }
            });
            
            // Observe the document for changes
            observer.observe(document.body, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['value']
            });
            
            // Apply fix immediately if there's already a loan loaded
            setTimeout(() => {
                if (document.getElementById('currentLoanId')?.textContent) {
                    this.fixDisplay();
                }
            }, 1000);
        }
    };
    
    // Auto-initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            setTimeout(() => window.ILAdminFeeFix.initialize(), 2000);
        });
    } else {
        setTimeout(() => window.ILAdminFeeFix.initialize(), 2000);
    }
    
    console.log('IL Admin Fee Fix utility loaded and initialized');
    
})();