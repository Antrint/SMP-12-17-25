// Final Loan Loading Fix - Hook into the actual loan loading process
(function() {
    console.log('=== FINAL LOAN LOADING FIX ===');
    
    // Function to fix IL admin fee after any loan loading
    function fixILAdminFeeAfterLoad() {
        console.log('🔧 Checking and fixing IL admin fee display...');
        
        const state = document.getElementById('loanState')?.value;
        const checkbox = document.getElementById('chargeILAdminFee');
        const input = document.getElementById('ilAdminFee');
        const loanId = document.getElementById('currentLoanId')?.textContent;
        
        if (state === 'IL' && loanId && checkbox && input) {
            // Try to get the loan data from allLoans
            let loan = null;
            if (typeof allLoans !== 'undefined' && Array.isArray(allLoans)) {
                loan = allLoans.find(l => l.id === loanId);
            }
            
            if (loan && loan.il_admin_fee && parseFloat(loan.il_admin_fee) > 0) {
                const adminFeeValue = parseFloat(loan.il_admin_fee);
                
                console.log('✅ Found IL loan with admin fee:', {
                    loanId: loanId,
                    expectedAdminFee: adminFeeValue,
                    currentCheckbox: checkbox.checked,
                    currentValue: input.value
                });
                
                // Force set the values
                checkbox.checked = true;
                input.value = adminFeeValue.toFixed(2);
                
                // Make sure the container is visible
                const container = input.closest('.mb-4') || input.parentElement;
                if (container) {
                    container.style.display = 'block';
                    container.style.visibility = 'visible';
                    container.classList.remove('hidden');
                }
                
                // Trigger the toggle function if it exists
                if (typeof toggleILAdminFeeAmount === 'function') {
                    toggleILAdminFeeAmount();
                }
                
                console.log('🎉 IL admin fee fixed!', {
                    checkboxChecked: checkbox.checked,
                    inputValue: input.value,
                    containerVisible: container ? container.style.display !== 'none' : 'unknown'
                });
                
                return true;
            }
        }
        
        return false;
    }
    
    // Hook into any loan row click
    document.addEventListener('click', function(e) {
        const target = e.target;
        const row = target.closest('.loan-row, tr[onclick*="loadLoan"], tr[id*="loan-row"]');
        
        if (row) {
            console.log('🔍 Loan row clicked, will fix admin fee after load...');
            
            // Give the loan loading process time to complete, then fix
            setTimeout(() => fixILAdminFeeAfterLoad(), 500);
            setTimeout(() => fixILAdminFeeAfterLoad(), 1000);
            setTimeout(() => fixILAdminFeeAfterLoad(), 2000);
        }
    });
    
    // Hook into tab switching (when switching to calculator tab)
    document.addEventListener('click', function(e) {
        const target = e.target;
        if (target.textContent && target.textContent.includes('Calculator') || 
            target.id && target.id.includes('calculator')) {
            
            console.log('🔍 Calculator tab clicked, will fix admin fee...');
            setTimeout(() => fixILAdminFeeAfterLoad(), 300);
        }
    });
    
    // Monitor for DOM changes that might indicate loan loading
    const observer = new MutationObserver(function(mutations) {
        let shouldCheck = false;
        
        mutations.forEach(function(mutation) {
            // Check if loan ID was updated (indicates loan was loaded)
            if (mutation.target.id === 'currentLoanId' && mutation.target.textContent) {
                shouldCheck = true;
            }
            
            // Check if first name was updated (indicates form was populated)
            if (mutation.target.id === 'firstName' && mutation.target.value) {
                shouldCheck = true;
            }
            
            // Check if loan state was changed to IL
            if (mutation.target.id === 'loanState' && mutation.target.value === 'IL') {
                shouldCheck = true;
            }
        });
        
        if (shouldCheck) {
            console.log('🔍 Detected loan loading, fixing admin fee...');
            setTimeout(() => fixILAdminFeeAfterLoad(), 200);
        }
    });
    
    // Observe the entire document for changes
    observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['value']
    });
    
    // Also provide manual fix function
    window.manualFixILAdminFee = fixILAdminFeeAfterLoad;
    
    // Try to fix immediately if there's already a loan loaded
    setTimeout(() => {
        if (document.getElementById('currentLoanId')?.textContent) {
            console.log('🔍 Found existing loaded loan, attempting fix...');
            fixILAdminFeeAfterLoad();
        }
    }, 1000);
    
    console.log('Final Loan Loading Fix active - will automatically fix IL admin fee when loans are loaded');
    console.log('Manual function available: manualFixILAdminFee()');
    
})();