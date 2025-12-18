// public/js/calculator/calculatorState.js
// Manages the state of the calculator form.

(function() {
    'use_strict';

    window.CalculatorState = {
        currentLoanId: null,
        isPaid: false,
        isDefaulted: false,
        isRefinanced: false, // This would be derived from the loaded loan's properties
        formData: {
            firstName: '',
            lastName: '',
            loanNumber: '',
            loanState: 'CO', // Default state
            loanDate: '',
            loanAmount: '0',

            // CO specific (also used as default for "other" charges)
            additionalChargeType: '',
            additionalCharge: '0',

            // IL specific
            ilInterestRate: '18', // Default percentage
            chargeILAdminFee: false,
            ilAdminFee: '75.00',
            useILSimpleInterest: false,
            ilSimpleInterestRate: '36',
            useILAnnualCompound: false,
            ilAnnualCompoundRate: '36',

            // TN specific
            tnInterestRate: '18',
            chargeTNAnnualFee: true,
            tnAnnualFeeRate: '10', // Default percentage
            tnAdditionalChargeType: '',
            tnAdditionalCharge: '0',

            // OH specific
            ohAnnualInterestRate: '45', // Default percentage
            chargeOHProcessingFee: true,
            ohProcessingFee: '100.00',
            ohAdditionalChargeType: '',
            ohAdditionalCharge: '0',

            // KY specific
            kyAnnualInterestRate: '45',
            chargeKYProcessingFee: true,
            kyProcessingFee: '100.00',
            kyAdditionalChargeType: '',
            kyAdditionalCharge: '0',

            // Fields for "other" states using OH-style calculation
            useOHStyleCalcForOther: false,
            otherStateAnnualRate: '45',
            chargeOtherStateProcessingFee: false,
            otherStateProcessingFee: '100.00',


            // Closing information
            payoffDate: '',
            datePaid: '',
            actualPayoffReceived: '',

            // Default information
            defaultType: '',
            defaultDate: '',
            recoveredAmount: '',
            defaultReason: '',
            defaultNotes: '',

            // Refinance information (primarily for when this loan IS a refinance product)
            refinancedFromLoanId: null,
            principalFromRollover: 0,
            // Refinance information (for when THIS loan is being refinanced - modal state)
            // This might be better managed in a separate state object for the refinance modal
        },

        // To store results of calculation
        calculationResults: null,

        reset: function() {
            this.currentLoanId = null;
            this.isPaid = false;
            this.isDefaulted = false;
            this.isRefinanced = false;
            const today = AppUtils.formatDateForInput(new Date());
            this.formData = {
                firstName: '',
                lastName: '',
                loanNumber: '',
                loanState: 'CO',
                loanDate: today,
                loanAmount: '0',
                additionalChargeType: '',
                additionalCharge: '0',
                ilInterestRate: '18',
                chargeILAdminFee: false, // Will be set to true for new IL loans by UI logic
                ilAdminFee: '75.00',
                useILSimpleInterest: false,
                ilSimpleInterestRate: '36',
                useILAnnualCompound: false,
                ilAnnualCompoundRate: '36',
                tnInterestRate: '18',
                chargeTNAnnualFee: true,
                tnAnnualFeeRate: '10',
                tnAdditionalChargeType: '',
                tnAdditionalCharge: '0',
                ohAnnualInterestRate: '45',
                chargeOHProcessingFee: true,
                ohProcessingFee: '100.00',
                ohAdditionalChargeType: '',
                ohAdditionalCharge: '0',
                kyAnnualInterestRate: '45',
                chargeKYProcessingFee: true,
                kyProcessingFee: '100.00',
                kyAdditionalChargeType: '',
                kyAdditionalCharge: '0',
                useOHStyleCalcForOther: false,
                otherStateAnnualRate: '45',
                chargeOtherStateProcessingFee: false,
                otherStateProcessingFee: '100.00',
                payoffDate: today,
                datePaid: today, // Default to today if paid
                actualPayoffReceived: '',
                defaultType: '',
                defaultDate: today, // Default to today if defaulted
                recoveredAmount: '',
                defaultReason: '',
                defaultNotes: '',
                refinancedFromLoanId: null,
                principalFromRollover: 0,
            };
            this.calculationResults = null;
        },

        // Updates the state from a loaded loan object
        loadFromLoanObject: function(loan) {
            // Debug: Log the loan object structure for AZ loans
            if (loan.state === 'AZ') {
                console.log('🔥 Loading AZ loan object:', {
                    id: loan.id,
                    state: loan.state,
                    hasStateParameters: !!loan.stateParameters,
                    stateParametersCount: loan.stateParameters ? loan.stateParameters.length : 0,
                    stateParameters: loan.stateParameters,
                    fullLoanObject: loan
                });
            }
            
            this.reset(); // Start fresh
            this.currentLoanId = loan.id;
            this.isPaid = !!loan.isPaid;
            this.isDefaulted = !!loan.isDefaulted;
            this.isRefinanced = !!loan.isRefinanced; // If this loan itself was refinanced (closed)

            this.formData.firstName = loan.firstName || '';
            this.formData.lastName = loan.lastName || '';
            this.formData.loanNumber = loan.loanNumber || '';
            this.formData.loanState = loan.state || 'CO';
            this.formData.loanDate = AppUtils.formatDateForInput(loan.loanDate);
            this.formData.loanAmount = AppUtils.formatCurrencyInput(loan.loanAmount); // Format for display consistency

            // CO/Other charges (used by CO, and as generic additional charge for other states if not IL/TN/OH)
            this.formData.additionalChargeType = loan.additionalChargeType || '';
            this.formData.additionalCharge = AppUtils.formatCurrencyInput(loan.additionalCharge || 0);

            // IL specific  
            // For AZ and other IL-like states, check state parameters for interest_rate
            const ilLikeStates = ['IL', 'AZ', 'FL', 'MI', 'MN', 'MO', 'NY', 'TX', 'VA', 'WI'];
            let interestRate = null;
            
            if (loan.state === 'IL') {
                // True IL loans have il_interest_rate in the main loan record
                interestRate = loan.il_interest_rate;
            } else if (ilLikeStates.includes(loan.state) && loan.stateParameters) {
                // IL-like states store interest_rate in state parameters
                const interestParam = loan.stateParameters.find(p => p.parameter_name === 'interest_rate');
                if (interestParam) {
                    interestRate = parseFloat(interestParam.parameter_value);
                    console.log(`🔍 Loading ${loan.state} loan interest rate from state parameters:`, interestRate);
                }
            }
            
            this.formData.ilInterestRate = interestRate != null ? (interestRate * 100).toString() : '18';
            
            // Admin fee loading - check state parameters for IL-like states
            let adminFee = null;
            if (loan.state === 'IL') {
                // True IL loans have il_admin_fee in the main loan record
                adminFee = loan.il_admin_fee;
            } else if (ilLikeStates.includes(loan.state) && loan.stateParameters) {
                // IL-like states store admin_fee in state parameters
                const adminFeeParam = loan.stateParameters.find(p => p.parameter_name === 'admin_fee');
                if (adminFeeParam) {
                    adminFee = parseFloat(adminFeeParam.parameter_value);
                    console.log(`🔍 Loading ${loan.state} loan admin fee from state parameters:`, adminFee);
                }
            }
            
            this.formData.chargeILAdminFee = !!adminFee && adminFee > 0;
            this.formData.ilAdminFee = AppUtils.formatCurrencyInput(adminFee || (this.formData.chargeILAdminFee ? '75.00' : '0'));
            this.formData.useILSimpleInterest = loan.il_use_simple_interest === 1;
            this.formData.ilSimpleInterestRate = loan.il_simple_interest_rate != null ? (loan.il_simple_interest_rate * 100).toString() : '36';
            this.formData.useILAnnualCompound = loan.il_use_annual_compound === 1;
            this.formData.ilAnnualCompoundRate = loan.il_annual_compound_rate != null ? (loan.il_annual_compound_rate * 100).toString() : '36';
            
            // Debug and fix IL admin fee loading
            if (loan.state === 'IL') {
                console.log('Loading IL Loan:', {
                    loanId: loan.id,
                    il_admin_fee_raw: loan.il_admin_fee,
                    chargeILAdminFee: this.formData.chargeILAdminFee,
                    ilAdminFee_formatted: this.formData.ilAdminFee,
                    useSimpleInterest: this.formData.useILSimpleInterest
                });
                
                // Fix: Ensure checkbox is checked if there's an admin fee value > 0
                if (loan.il_admin_fee && loan.il_admin_fee > 0) {
                    this.formData.chargeILAdminFee = true;
                    console.log('Fixed: Set chargeILAdminFee to true because il_admin_fee =', loan.il_admin_fee);
                }
            }


            // TN specific
            this.formData.tnInterestRate = loan.tn_interest_rate != null ? (loan.tn_interest_rate * 100).toString() : '18';
            this.formData.chargeTNAnnualFee = loan.tn_annual_fee_rate != null ? loan.tn_annual_fee_rate > 0 : true; // Default true if not set but rate exists
            this.formData.tnAnnualFeeRate = loan.tn_annual_fee_rate != null ? loan.tn_annual_fee_rate.toString() : '10';
            this.formData.tnAdditionalChargeType = loan.additionalChargeType || ''; // Assuming TN uses the same field for type
            this.formData.tnAdditionalCharge = AppUtils.formatCurrencyInput(loan.additionalCharge || 0); // And amount

            // OH specific
            this.formData.ohAnnualInterestRate = loan.oh_annual_interest_rate != null ? (loan.oh_annual_interest_rate * 100).toString() : '45';
            
            // Fix: Better logic for OH processing fee checkbox state
            // If there's a processing fee value, the checkbox should be checked
            // If no value exists, default to true for new OH loans
            const hasProcessingFeeValue = loan.oh_processing_fee != null && loan.oh_processing_fee > 0;
            this.formData.chargeOHProcessingFee = hasProcessingFeeValue || (loan.oh_processing_fee == null);
            
            // Always show the processing fee value if it exists, otherwise default to 100
            this.formData.ohProcessingFee = AppUtils.formatCurrencyInput(
                hasProcessingFeeValue ? loan.oh_processing_fee : '100.00'
            );
            
            this.formData.ohAdditionalChargeType = loan.additionalChargeType || '';
            this.formData.ohAdditionalCharge = AppUtils.formatCurrencyInput(loan.additionalCharge || 0);
            
            // Debug logging for OH processing fee
            if (loan.state === 'OH') {
                console.log('Loading OH Loan - Processing fee debug:', {
                    loanId: loan.id,
                    oh_processing_fee_raw: loan.oh_processing_fee,
                    hasProcessingFeeValue: hasProcessingFeeValue,
                    chargeOHProcessingFee: this.formData.chargeOHProcessingFee,
                    ohProcessingFee_formatted: this.formData.ohProcessingFee
                });
            }

            // KY specific
            this.formData.kyAnnualInterestRate = loan.ky_annual_interest_rate != null ? (loan.ky_annual_interest_rate * 100).toString() : '45';
            this.formData.chargeKYProcessingFee = loan.ky_processing_fee != null ? loan.ky_processing_fee > 0 : true;
            this.formData.kyProcessingFee = AppUtils.formatCurrencyInput(loan.ky_processing_fee || (this.formData.chargeKYProcessingFee ? '100.00' : '0'));
            this.formData.kyAdditionalChargeType = loan.additionalChargeType || '';
            this.formData.kyAdditionalCharge = AppUtils.formatCurrencyInput(loan.additionalCharge || 0);

            // "Other" state using OH-style calc
            this.formData.useOHStyleCalcForOther = loan.use_oh_style_calc === 1;
            this.formData.otherStateAnnualRate = loan.other_state_annual_rate != null ? (loan.other_state_annual_rate * 100).toString() : '45';
            this.formData.chargeOtherStateProcessingFee = loan.other_state_processing_fee != null ? loan.other_state_processing_fee > 0 : false;
            this.formData.otherStateProcessingFee = AppUtils.formatCurrencyInput(loan.other_state_processing_fee || '0');


            // Closing info
            this.formData.datePaid = loan.datePaid ? AppUtils.formatDateForInput(loan.datePaid) : '';
            this.formData.actualPayoffReceived = loan.actualPayoffReceived != null ? AppUtils.formatCurrencyInput(loan.actualPayoffReceived) : '';

            // Default info
            this.formData.defaultType = loan.defaultType || '';
            this.formData.defaultDate = loan.defaultDate ? AppUtils.formatDateForInput(loan.defaultDate) : '';
            this.formData.recoveredAmount = loan.recoveredAmount != null ? AppUtils.formatCurrencyInput(loan.recoveredAmount) : '';
            this.formData.defaultReason = loan.defaultReason || '';
            this.formData.defaultNotes = loan.defaultNotes || '';

            // Refinance product info
            this.formData.refinancedFromLoanId = loan.refinancedFromLoanId || null;
            this.formData.principalFromRollover = loan.principalFromRollover || 0;

            // Set payoff date based on loan status
            let effectivePayoffDateForCalc = AppUtils.formatDateForInput(new Date()); // Default to today
            if (this.isRefinanced && loan.dateRefinanced) {
                effectivePayoffDateForCalc = AppUtils.formatDateForInput(loan.dateRefinanced);
            } else if (this.isPaid && loan.datePaid) {
                effectivePayoffDateForCalc = AppUtils.formatDateForInput(loan.datePaid);
            } else if (this.isDefaulted && loan.defaultDate) {
                effectivePayoffDateForCalc = AppUtils.formatDateForInput(loan.defaultDate);
            }
            this.formData.payoffDate = effectivePayoffDateForCalc;
            
            // Fix: Sync the DOM form elements with the loaded data after a short delay
            // This ensures that all the form fields reflect the loaded loan data correctly
            if (typeof window !== 'undefined' && window.CalculatorUI && typeof window.CalculatorUI.syncFormWithCalculatorState === 'function') {
                setTimeout(() => {
                    console.log('Auto-syncing form after loan load...');
                    window.CalculatorUI.syncFormWithCalculatorState();
                }, 100);
            }
        },

        // Gathers data from the form elements into the formData object
        // Should be called before saving or calculating.
        updateFromDOM: function() {
            this.formData.firstName = document.getElementById('firstName').value.trim();
            this.formData.lastName = document.getElementById('lastName').value.trim();
            this.formData.loanNumber = document.getElementById('loanNumber').value.trim();
            this.formData.loanState = document.getElementById('loanState').value;

            // Sync hidden loanDate and loanAmount from the currently visible state-specific fields
            // This ensures the correct values are used regardless of which state section is active
            const activeState = this.formData.loanState.toLowerCase();
            const dateFieldId = activeState + 'LoanDate';
            const amountFieldId = activeState + 'LoanAmount';

            if (document.getElementById(dateFieldId)) {
                this.formData.loanDate = document.getElementById(dateFieldId).value;
            } else { // Fallback if state specific field doesn't exist (e.g. new state)
                this.formData.loanDate = document.getElementById('loanDate').value;
            }

            if (document.getElementById(amountFieldId)) {
                 this.formData.loanAmount = AppUtils.unformatCurrency(document.getElementById(amountFieldId).value);
            } else { // Fallback
                 this.formData.loanAmount = AppUtils.unformatCurrency(document.getElementById('loanAmount').value);
            }

            // CO / Default additional charges
            this.formData.additionalChargeType = document.getElementById('additionalChargeType').value;
            this.formData.additionalCharge = AppUtils.unformatCurrency(document.getElementById('additionalCharge').value);

            // IL
            this.formData.ilInterestRate = document.getElementById('ilInterestRate').value.replace('%','');
            
            // Fix for admin fee not saving - get both checkbox and value directly from DOM
            const ilAdminFeeCheckbox = document.getElementById('chargeILAdminFee');
            const ilAdminFeeInput = document.getElementById('ilAdminFee');
            
            if (ilAdminFeeCheckbox && ilAdminFeeInput) {
                const checkboxChecked = ilAdminFeeCheckbox.checked;
                const inputValue = AppUtils.unformatCurrency(ilAdminFeeInput.value || '0');
                
                // If there's a value > 0, consider the checkbox as checked
                this.formData.chargeILAdminFee = checkboxChecked || inputValue > 0;
                this.formData.ilAdminFee = inputValue;
                
                console.log('IL Admin Fee DOM state:', {
                    checkboxChecked: checkboxChecked,
                    inputValue: ilAdminFeeInput.value,
                    parsedValue: inputValue,
                    finalCheckboxState: this.formData.chargeILAdminFee,
                    finalValue: this.formData.ilAdminFee
                });
            } else {
                this.formData.chargeILAdminFee = false;
                this.formData.ilAdminFee = '0';
                console.log('IL Admin Fee elements not found!');
            }
            
            this.formData.useILSimpleInterest = document.getElementById('useILSimpleInterest').checked;
            this.formData.ilSimpleInterestRate = document.getElementById('ilSimpleInterestRate').value.replace('%','');
            this.formData.useILAnnualCompound = document.getElementById('useILAnnualCompound').checked;
            this.formData.ilAnnualCompoundRate = document.getElementById('ilAnnualCompoundRate').value.replace('%','');

            // TN
            this.formData.tnInterestRate = document.getElementById('tnInterestRate').value.replace('%','');
            this.formData.chargeTNAnnualFee = document.getElementById('chargeTNAnnualFee').checked;
            this.formData.tnAnnualFeeRate = document.getElementById('tnAnnualFeeRate').value.replace('%','');
            this.formData.tnAdditionalChargeType = document.getElementById('tnAdditionalChargeType').value;
            this.formData.tnAdditionalCharge = AppUtils.unformatCurrency(document.getElementById('tnAdditionalCharge').value);

            // OH
            this.formData.ohAnnualInterestRate = document.getElementById('ohAnnualInterestRate').value.replace('%','');
            
            // Fix for OH processing fee not saving - get both checkbox and value directly from DOM
            const ohProcessingFeeCheckbox = document.getElementById('chargeOHProcessingFee');
            const ohProcessingFeeInput = document.getElementById('ohProcessingFee');
            
            if (ohProcessingFeeCheckbox && ohProcessingFeeInput) {
                const checkboxChecked = ohProcessingFeeCheckbox.checked;
                const inputValue = AppUtils.unformatCurrency(ohProcessingFeeInput.value || '0');
                
                // If there's a value > 0, consider the checkbox as checked (prevents unchecking due to state inconsistency)
                this.formData.chargeOHProcessingFee = checkboxChecked || inputValue > 0;
                this.formData.ohProcessingFee = inputValue;
                
                console.log('OH Processing Fee DOM state:', {
                    checkboxChecked: checkboxChecked,
                    inputValue: ohProcessingFeeInput.value,
                    parsedValue: inputValue,
                    finalCheckboxState: this.formData.chargeOHProcessingFee,
                    finalValue: this.formData.ohProcessingFee
                });
            } else {
                this.formData.chargeOHProcessingFee = false;
                this.formData.ohProcessingFee = '0';
                console.log('OH Processing Fee elements not found!');
            }
            
            this.formData.ohAdditionalChargeType = document.getElementById('ohAdditionalChargeType').value;
            this.formData.ohAdditionalCharge = AppUtils.unformatCurrency(document.getElementById('ohAdditionalCharge').value);

            // KY
            this.formData.kyAnnualInterestRate = document.getElementById('kyAnnualInterestRate').value.replace('%','');
            this.formData.chargeKYProcessingFee = document.getElementById('chargeKYProcessingFee').checked;
            this.formData.kyProcessingFee = AppUtils.unformatCurrency(document.getElementById('kyProcessingFee').value);
            this.formData.kyAdditionalChargeType = document.getElementById('kyAdditionalChargeType').value;
            this.formData.kyAdditionalCharge = AppUtils.unformatCurrency(document.getElementById('kyAdditionalCharge').value);

            // "Other" state using OH-style calc
            this.formData.useOHStyleCalcForOther = document.getElementById('useOHStyleCalc') ? document.getElementById('useOHStyleCalc').checked : false;
            this.formData.otherStateAnnualRate = document.getElementById('otherStateAnnualRate') ? document.getElementById('otherStateAnnualRate').value.replace('%','') : '45';
            this.formData.chargeOtherStateProcessingFee = document.getElementById('chargeOtherStateProcessingFee') ? document.getElementById('chargeOtherStateProcessingFee').checked : false;
            this.formData.otherStateProcessingFee = document.getElementById('otherStateProcessingFee') ? AppUtils.unformatCurrency(document.getElementById('otherStateProcessingFee').value) : '0';


            // Closing
            this.formData.payoffDate = document.getElementById('payoffDate').value;
            this.isPaid = document.getElementById('isPaid').checked;
            this.formData.datePaid = document.getElementById('datePaid').value;
            this.formData.actualPayoffReceived = AppUtils.unformatCurrency(document.getElementById('actualPayoffReceived').value);

            // Defaulting
            this.isDefaulted = document.getElementById('isDefaulted').checked;
            this.formData.defaultType = document.getElementById('defaultType').value;
            this.formData.defaultDate = document.getElementById('defaultDate').value;
            this.formData.recoveredAmount = AppUtils.unformatCurrency(document.getElementById('recoveredAmount').value);
            this.formData.defaultReason = document.getElementById('defaultReason').value;
            this.formData.defaultNotes = document.getElementById('defaultNotes').value;

            // Ensure currentLoanId is also kept up-to-date if it's stored in DOM
            this.currentLoanId = document.getElementById('currentLoanId').textContent || null;
        },

        // Prepares a loan object suitable for saving to the API from current state
        prepareLoanDataForSave: function() {
            this.updateFromDOM(); // Ensure formData is current

            const loanData = {
                firstName: this.formData.firstName,
                lastName: this.formData.lastName,
                loanNumber: this.formData.loanNumber,
                loanAmount: parseFloat(this.formData.loanAmount) || 0,
                loanDate: this.formData.loanDate,
                state: this.formData.loanState,

                additionalChargeType: null, // Will be set based on state
                additionalCharge: 0,        // Will be set based on state

                il_interest_rate: null,
                il_admin_fee: 0,
                il_use_simple_interest: 0,
                il_simple_interest_rate: null,
                il_use_annual_compound: 0,
                il_annual_compound_rate: null,

                tn_interest_rate: null,
                tn_annual_fee_rate: 0,

                oh_annual_interest_rate: null,
                oh_processing_fee: 0,

                ky_annual_interest_rate: null,
                ky_processing_fee: 0,

                use_oh_style_calc: 0,
                other_state_annual_rate: null,
                other_state_processing_fee: 0,

                isPaid: this.isPaid ? 1 : 0,
                datePaid: this.isPaid ? this.formData.datePaid : null,
                actualPayoffReceived: (this.isPaid && this.formData.actualPayoffReceived && !isNaN(parseFloat(this.formData.actualPayoffReceived))) ? parseFloat(this.formData.actualPayoffReceived) : null,

                isDefaulted: this.isDefaulted ? 1 : 0,
                defaultType: this.isDefaulted ? this.formData.defaultType : null,
                defaultDate: this.isDefaulted ? this.formData.defaultDate : null,
                recoveredAmount: this.isDefaulted && this.formData.defaultType === 'partial' ? (parseFloat(this.formData.recoveredAmount) || 0) : 0,
                defaultReason: this.isDefaulted ? this.formData.defaultReason : '',
                defaultNotes: this.isDefaulted ? this.formData.defaultNotes : '',

                // Preserve these if loaded from an existing loan
                isRefinanced: App.currentLoadedLoanForCalc ? (App.currentLoadedLoanForCalc.isRefinanced || 0) : 0,
                dateRefinanced: App.currentLoadedLoanForCalc ? App.currentLoadedLoanForCalc.dateRefinanced : null,
                refinancedIntoLoanId: App.currentLoadedLoanForCalc ? App.currentLoadedLoanForCalc.refinancedIntoLoanId : null,
                refinancedFromLoanId: this.formData.refinancedFromLoanId, // This comes from the loaded loan if it's a refi product
                principalFromRollover: this.formData.principalFromRollover, // Same here
            };

            // IL-like states that use the same calculation method as Illinois
            const ilLikeStates = ['IL', 'AZ', 'FL', 'MI', 'MN', 'MO', 'NY', 'TX', 'VA', 'WI'];
            
            // Populate state-specific fields based on loanData.state
            if (loanData.state === 'CO') {
                loanData.additionalChargeType = this.formData.additionalChargeType;
                loanData.additionalCharge = parseFloat(this.formData.additionalCharge) || 0;
            } else if (ilLikeStates.includes(loanData.state)) {
                loanData.il_use_simple_interest = this.formData.useILSimpleInterest ? 1 : 0;
                loanData.il_use_annual_compound = this.formData.useILAnnualCompound ? 1 : 0;

                if (loanData.il_use_simple_interest) {
                    loanData.il_simple_interest_rate = (parseFloat(this.formData.ilSimpleInterestRate) || 0) / 100;
                } else if (loanData.il_use_annual_compound) {
                    loanData.il_annual_compound_rate = (parseFloat(this.formData.ilAnnualCompoundRate) || 0) / 100;
                } else {
                    loanData.il_interest_rate = (parseFloat(this.formData.ilInterestRate) || 0) / 100;
                }

                // Ensure IL admin fee is properly saved (fix for simple interest loans)
                // Check both the checkbox AND the value - if there's a value > 0, save it regardless of checkbox state
                const adminFeeValue = parseFloat(this.formData.ilAdminFee) || 0;
                loanData.il_admin_fee = adminFeeValue > 0 ? adminFeeValue : 0;
                
                // Debug logging to track the issue
                console.log('IL-like states (' + loanData.state + ') Admin Fee Save Debug:', {
                    checkbox: this.formData.chargeILAdminFee,
                    value: this.formData.ilAdminFee,
                    adminFeeValue: adminFeeValue,
                    final: loanData.il_admin_fee,
                    simpleInterest: loanData.il_use_simple_interest
                });
                console.log('Final loan data being sent for ' + loanData.state + ':', loanData);
                
                loanData.additionalChargeType = document.getElementById('ilAdditionalChargeType').value; // IL-like states use IL fields
                loanData.additionalCharge = parseFloat(AppUtils.unformatCurrency(document.getElementById('ilAdditionalCharge').value)) || 0;
            } else if (loanData.state === 'TN') {
                loanData.tn_interest_rate = (parseFloat(this.formData.tnInterestRate) || 0) / 100;
                loanData.tn_annual_fee_rate = this.formData.chargeTNAnnualFee ? (parseFloat(this.formData.tnAnnualFeeRate) || 0) : 0; // Already a percentage
                loanData.additionalChargeType = this.formData.tnAdditionalChargeType;
                loanData.additionalCharge = parseFloat(this.formData.tnAdditionalCharge) || 0;
            } else if (loanData.state === 'OH') {
                loanData.oh_annual_interest_rate = (parseFloat(this.formData.ohAnnualInterestRate) || 0) / 100;
                
                // Fix: Ensure OH processing fee is properly saved
                // Save the processing fee if checkbox is checked OR if there's a value > 0
                const processingFeeValue = parseFloat(this.formData.ohProcessingFee) || 0;
                const shouldChargeProcessingFee = this.formData.chargeOHProcessingFee || processingFeeValue > 0;
                
                loanData.oh_processing_fee = shouldChargeProcessingFee ? processingFeeValue : 0;
                
                // Debug logging to track the issue
                console.log('OH Processing Fee Save Debug:', {
                    checkbox: this.formData.chargeOHProcessingFee,
                    value: this.formData.ohProcessingFee,
                    processingFeeValue: processingFeeValue,
                    shouldChargeProcessingFee: shouldChargeProcessingFee,
                    final: loanData.oh_processing_fee
                });
                
                loanData.additionalChargeType = this.formData.ohAdditionalChargeType;
                loanData.additionalCharge = parseFloat(this.formData.ohAdditionalCharge) || 0;
            } else if (loanData.state === 'KY') {
                loanData.ky_annual_interest_rate = (parseFloat(this.formData.kyAnnualInterestRate) || 0) / 100;
                loanData.ky_processing_fee = this.formData.chargeKYProcessingFee ? (parseFloat(this.formData.kyProcessingFee) || 0) : 0;
                loanData.additionalChargeType = this.formData.kyAdditionalChargeType;
                loanData.additionalCharge = parseFloat(this.formData.kyAdditionalCharge) || 0;
            } else { // Fallback for truly "other" states not handled above
                // States not specifically configured above can use OH-style calculation if enabled
                loanData.use_oh_style_calc = this.formData.useOHStyleCalcForOther ? 1 : 0;
                if (loanData.use_oh_style_calc) {
                    loanData.other_state_annual_rate = (parseFloat(this.formData.otherStateAnnualRate) || 0) / 100;
                    loanData.other_state_processing_fee = this.formData.chargeOtherStateProcessingFee ? (parseFloat(this.formData.otherStateProcessingFee) || 0) : 0;
                } else {
                     // For other states using IL-style 6-month periods, use IL fields
                     loanData.il_interest_rate = (parseFloat(this.formData.ilInterestRate) || 0) / 100;
                     loanData.il_admin_fee = this.formData.chargeILAdminFee ? (parseFloat(this.formData.ilAdminFee) || 0) : 0;
                }
                loanData.additionalChargeType = document.getElementById('ilAdditionalChargeType').value;
                loanData.additionalCharge = parseFloat(AppUtils.unformatCurrency(document.getElementById('ilAdditionalCharge').value)) || 0;
            }

            if (this.currentLoanId) {
                loanData.id = this.currentLoanId;
            }

            return loanData;
        }
    };

    // Initialize with default values
    window.CalculatorState.reset();

    console.log('calculatorState.js loaded');
})();
