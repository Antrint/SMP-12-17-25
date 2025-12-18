/**
 * Generic Admin Fee Fix for States Using IL Calculation System
 * Handles admin fee display and saving for MI, TX, WI, and other states that use IL-style calculations
 */

(function() {
    'use strict';
    
    // States that have their own calculators and don't need this fix
    const STATES_WITH_OWN_CALCULATORS = ['CO', 'TN', 'OH', 'KY'];
    
    // Create the Generic Admin Fee Fix utility
    window.GenericAdminFeeFix = {
        
        /**
         * Check if a state uses the IL calculation system
         */
        usesILCalculationSystem: function(state) {
            // IL uses its own system but already has the fix
            if (state === 'IL') return false;
            
            // States with their own calculators don't use IL system
            return !STATES_WITH_OWN_CALCULATORS.includes(state);
        },
        
        /**
         * Show/hide admin fee fields and calculation options based on state
         */
        updateAdminFeeVisibility: function() {
            const state = document.getElementById('loanState')?.value;
            const adminFeeContainer = document.querySelector('.il-specific-field');
            const otherStateSimpleInterestOption = document.getElementById('otherStateCalcOption');
            const otherStateAnnualCompoundOption = document.getElementById('otherStateAnnualCompoundOption');

            if (!state) return;

            // Show admin fee for IL and states using IL system
            if (adminFeeContainer) {
                if (state === 'IL' || this.usesILCalculationSystem(state)) {
                    adminFeeContainer.style.display = 'block';
                } else {
                    adminFeeContainer.style.display = 'none';
                }
            }

            // Show calculation options for states using IL system (but not IL itself)
            if (this.usesILCalculationSystem(state) && state !== 'IL') {
                if (otherStateSimpleInterestOption) {
                    otherStateSimpleInterestOption.style.display = 'block';
                }
                if (otherStateAnnualCompoundOption) {
                    otherStateAnnualCompoundOption.style.display = 'block';
                }
            } else {
                if (otherStateSimpleInterestOption) {
                    otherStateSimpleInterestOption.style.display = 'none';
                }
                if (otherStateAnnualCompoundOption) {
                    otherStateAnnualCompoundOption.style.display = 'none';
                }
            }
        },
        
        /**
         * Fix admin fee display for states using IL calculation system
         */
        fixDisplay: function() {
            const state = document.getElementById('loanState')?.value;
            const checkbox = document.getElementById('chargeILAdminFee');
            const input = document.getElementById('ilAdminFee');
            const loanId = document.getElementById('currentLoanId')?.textContent;
            
            if (!state || !this.usesILCalculationSystem(state) || !loanId || !checkbox || !input) {
                return false;
            }
            
            // Try to get the loan data
            let loan = null;
            
            if (window.App && window.App.allLoans && Array.isArray(window.App.allLoans)) {
                loan = window.App.allLoans.find(l => l.id === loanId);
            } else if (typeof allLoans !== 'undefined' && Array.isArray(allLoans)) {
                loan = allLoans.find(l => l.id === loanId);
            }
            
            if (loan) {
                let adminFeeValue = 0;
                
                // Check for admin fee in state parameters
                if (loan.stateParameters && loan.stateParameters.admin_fee !== undefined) {
                    adminFeeValue = parseFloat(loan.stateParameters.admin_fee);
                }
                // Fallback to il_admin_fee for backward compatibility
                else if (loan.il_admin_fee !== undefined && loan.il_admin_fee !== null) {
                    adminFeeValue = parseFloat(loan.il_admin_fee);
                }
                
                // Set the correct values based on whether admin fee is > 0
                if (adminFeeValue > 0) {
                    checkbox.checked = true;
                    input.value = (typeof formatCurrencyInput === 'function') ? 
                        formatCurrencyInput(adminFeeValue.toString()) : adminFeeValue.toFixed(2);
                } else {
                    checkbox.checked = false;
                    input.value = '75.00'; // Default value when unchecked
                }
                
                // Trigger the toggle function to show/hide the admin fee amount field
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
                }, 500);
                
                return true;
            }
            
            return false;
        },
        
        /**
         * Prepare loan data for saving with proper admin fee field and simple interest options
         */
        prepareLoanData: function(loanData) {
            const state = loanData.state || document.getElementById('loanState')?.value;

            if (!state || !this.usesILCalculationSystem(state)) {
                return loanData;
            }

            // For states using IL system, ensure admin fee is in the right field
            const checkbox = document.getElementById('chargeILAdminFee');
            const input = document.getElementById('ilAdminFee');

            if (checkbox && input) {
                if (checkbox.checked) {
                    const adminFeeValue = parseFloat(input.value.replace(/[^0-9.-]/g, '')) || 0;

                    // Add admin_fee field for generic states
                    loanData.admin_fee = adminFeeValue;

                    // Also add il_admin_fee for backward compatibility
                    loanData.il_admin_fee = adminFeeValue;
                } else {
                    // Explicitly set to 0 when unchecked
                    loanData.admin_fee = 0;
                    loanData.il_admin_fee = 0;
                }
            }

            // Handle simple interest options for other states (not IL)
            if (state !== 'IL') {
                const simpleInterestCheckbox = document.getElementById('useOtherStateSimpleInterest');
                const simpleInterestRateInput = document.getElementById('otherStateSimpleInterestRate');

                if (simpleInterestCheckbox && simpleInterestRateInput) {
                    if (simpleInterestCheckbox.checked) {
                        loanData.use_simple_interest = true;
                        const simpleInterestRate = parseFloat(simpleInterestRateInput.value) || 36;
                        // Convert percentage to decimal (36% -> 0.36)
                        loanData.simple_interest_rate = simpleInterestRate / 100;
                    } else {
                        loanData.use_simple_interest = false;
                        loanData.simple_interest_rate = null;
                    }
                }

                // Handle annual compound interest options for other states (existing logic)
                const compoundCheckbox = document.getElementById('useOHStyleCalc');
                const compoundRateInput = document.getElementById('ohStyleInterestRate');

                if (compoundCheckbox && compoundRateInput) {
                    if (compoundCheckbox.checked) {
                        loanData.use_annual_compound = true;
                        const compoundRate = parseFloat(compoundRateInput.value) || 36;
                        // Convert percentage to decimal (36% -> 0.36)
                        loanData.annual_compound_rate = compoundRate / 100;
                    } else {
                        loanData.use_annual_compound = false;
                        loanData.annual_compound_rate = null;
                    }
                }
            }

            return loanData;
        },
        
        /**
         * Initialize the fix with automatic triggers
         */
        initialize: function() {
            const self = this;
            
            // Hook into state changes
            const stateSelect = document.getElementById('loanState');
            if (stateSelect) {
                stateSelect.addEventListener('change', () => {
                    self.updateAdminFeeVisibility();
                });
            }
            
            // Hook into loan row clicks
            document.addEventListener('click', (e) => {
                const target = e.target;
                const row = target.closest('.loan-row, tr[onclick*="loadLoan"], tr[id*="loan-row"]');
                
                if (row) {
                    // Apply fix after loan loading
                    setTimeout(() => {
                        self.updateAdminFeeVisibility();
                        self.fixDisplay();
                    }, 300);
                    setTimeout(() => self.fixDisplay(), 800);
                    setTimeout(() => self.fixDisplay(), 1500);
                }
            });
            
            // Hook into save operations
            const originalDatabaseOps = window.DatabaseOperations;
            if (originalDatabaseOps && originalDatabaseOps.saveLoan) {
                const originalSaveLoan = originalDatabaseOps.saveLoan;
                
                window.DatabaseOperations.saveLoan = async function(loan) {
                    // Prepare loan data with proper admin fee handling
                    const preparedLoan = self.prepareLoanData(loan);
                    return originalSaveLoan.call(this, preparedLoan);
                };
            }
            
            // Also hook into updateLoan if it exists
            if (originalDatabaseOps && originalDatabaseOps.updateLoan) {
                const originalUpdateLoan = originalDatabaseOps.updateLoan;
                
                window.DatabaseOperations.updateLoan = async function(loanId, updates) {
                    // Prepare updates with proper admin fee handling
                    const preparedUpdates = self.prepareLoanData(updates);
                    return originalUpdateLoan.call(this, loanId, preparedUpdates);
                };
            }
            
            // Monitor for DOM changes
            const observer = new MutationObserver((mutations) => {
                let shouldCheck = false;
                
                mutations.forEach((mutation) => {
                    // Check if loan ID was updated
                    if (mutation.target.id === 'currentLoanId' && mutation.target.textContent) {
                        shouldCheck = true;
                    }
                    
                    // Check if loan state was changed
                    if (mutation.target.id === 'loanState') {
                        shouldCheck = true;
                    }
                });
                
                if (shouldCheck) {
                    setTimeout(() => {
                        self.updateAdminFeeVisibility();
                        self.fixDisplay();
                    }, 150);
                }
            });
            
            // Observe the document for changes
            observer.observe(document.body, {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['value']
            });
            
            // Initial setup
            setTimeout(() => {
                self.updateAdminFeeVisibility();
                if (document.getElementById('currentLoanId')?.textContent) {
                    self.fixDisplay();
                }
            }, 1000);
        }
    };
    
    // Auto-initialize when DOM is ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', () => {
            setTimeout(() => window.GenericAdminFeeFix.initialize(), 2000);
        });
    } else {
        setTimeout(() => window.GenericAdminFeeFix.initialize(), 2000);
    }
    
    console.log('Generic Admin Fee Fix utility loaded for states using IL calculation system');
    
})();