// Form Validation and Eligibility Checks

/**
 * Validates a single form field and displays/clears error messages.
 * @param {string} fieldId - The ID of the form field to validate.
 */
function validateField(fieldId) {
    const field = document.getElementById(fieldId);
    if (!field) return;

    const value = field.value.trim();
    let isValid = true;
    let errorMessage = '';

    // Clear previous error for this field
    if (typeof clearError === 'function') clearError(fieldId);

    switch (fieldId) {
        case 'firstName':
        case 'lastName':
            if (!value) errorMessage = 'This field is required';
            else if (value.length < 2) errorMessage = 'Must be at least 2 characters';
            else if (!/^[a-zA-Z\s'-]+$/.test(value)) errorMessage = 'Only letters, spaces, hyphens, and apostrophes allowed';
            break;
        case 'loanNumber':
            if (!value) errorMessage = 'Loan number is required';
            else if (value.length < 3) errorMessage = 'Must be at least 3 characters';
            // Potentially add check for existing loan number if not editing current one (more complex, might need API call or access to allLoans)
            break;
        case 'loanAmount': // This is the main hidden loanAmount, usually synced from state-specific
        case 'coLoanAmount':
        case 'ilLoanAmount':
        case 'tnLoanAmount':
        case 'ohLoanAmount':
        case 'kyLoanAmount':
            const amount = parseFloat(unformatCurrency(field.value)); // Use unformatCurrency from utils.js
            if (!field.value.trim()) errorMessage = 'Loan amount is required';
            else if (isNaN(amount) || amount <= 0) errorMessage = 'Must be a positive number';
            else if (amount > 250000) errorMessage = 'Amount seems unusually high. Please verify.'; // Increased limit
            break;
        case 'payoffDate':
        case 'loanDate': // This is the main hidden loanDate
        case 'coLoanDate':
        case 'ilLoanDate':
        case 'tnLoanDate':
        case 'ohLoanDate':
        case 'kyLoanDate':
        case 'datePaid':
        case 'defaultDate':
            if (!value) errorMessage = 'Date is required';
            else {
                const date = new Date(value + 'T00:00:00'); // Ensure consistent time for comparison
                if (isNaN(date.getTime())) errorMessage = 'Invalid date format';
                else if (fieldId === 'payoffDate') {
                    const loanDateValue = document.getElementById('loanDate')?.value;
                    if (loanDateValue) {
                        const mainLoanDate = new Date(loanDateValue + 'T00:00:00');
                        if (date < mainLoanDate) errorMessage = 'Payoff date cannot be before the loan date';
                    }
                } else if (fieldId === 'datePaid') {
                     const loanDateValue = document.getElementById('loanDate')?.value;
                    if (loanDateValue) {
                        const mainLoanDate = new Date(loanDateValue + 'T00:00:00');
                        if (date < mainLoanDate) errorMessage = 'Date paid cannot be before the loan date';
                    }
                } else if (fieldId === 'defaultDate') {
                     const loanDateValue = document.getElementById('loanDate')?.value;
                    if (loanDateValue) {
                        const mainLoanDate = new Date(loanDateValue + 'T00:00:00');
                        if (date < mainLoanDate) errorMessage = 'Default date cannot be before the loan date';
                    }
                }
            }
            break;
        case 'ilInterestRate':
        case 'ilSimpleInterestRate':
        case 'ilAnnualCompoundRate':
        case 'tnInterestRate':
        case 'ohAnnualInterestRate':
        case 'kyAnnualInterestRate':
        case 'otherStateAnnualRate':
            const rate = parseFloat(value.replace('%', ''));
            if (!value) errorMessage = 'Interest rate is required';
            else if (isNaN(rate) || rate <= 0) errorMessage = 'Rate must be a positive number';
            else if (rate > 100) errorMessage = 'Rate seems too high (max 100%).';
            break;
        case 'ilAdminFee':
        case 'ohProcessingFee':
        case 'kyProcessingFee':
        case 'otherStateProcessingFee':
        case 'actualPayoffReceived':
        case 'recoveredAmount':
            const feeAmount = parseFloat(unformatCurrency(field.value));
            if (field.value.trim() !== '' && (isNaN(feeAmount) || feeAmount < 0)) errorMessage = 'Must be a non-negative number';
            break;
        case 'tnAnnualFeeRate':
            const tnFeeRate = parseFloat(value);
            if (!value && document.getElementById('chargeTNAnnualFee')?.checked) errorMessage = 'TN Annual Fee Rate is required if box is checked.';
            else if (value && (isNaN(tnFeeRate) || tnFeeRate < 0 || tnFeeRate > 10)) errorMessage = 'TN Annual Fee Rate must be between 0% and 10%.';
            break;
        // No default case, only validate known fields
    }

    if (errorMessage) {
        if (typeof showError === 'function') showError(fieldId, errorMessage);
        isValid = false;
    } else {
        // Show success state if field has a value and is valid
        if (typeof clearError === 'function') clearError(fieldId, !!value);
    }

    // Re-check overall form eligibility after validating a field
    if (typeof checkFormEligibility === 'function') checkFormEligibility();
    return isValid;
}

/**
 * Validates all required inputs in the loan form.
 * @param {boolean} [displayErrors=true] - Whether to display errors in the UI.
 * @param {boolean} [requirePayoffDate=true] - Whether the payoffDate field is required for this validation pass.
 * @returns {boolean} True if all validated inputs are valid, false otherwise.
 */
function validateInputs(displayErrors = true, requirePayoffDate = true) {
    if (displayErrors && typeof clearAllErrors === 'function') clearAllErrors();
    let isValid = true;
    const state = document.getElementById('loanState')?.value;

    const fieldsToValidate = ['firstName', 'lastName', 'loanNumber', 'loanDate', 'loanAmount'];
    if (requirePayoffDate) {
        fieldsToValidate.push('payoffDate');
    }

    // Add state-specific required fields
    if (state === 'IL') {
        const useSimple = document.getElementById('useILSimpleInterest')?.checked;
        const useCompound = document.getElementById('useILAnnualCompound')?.checked;
        if (useSimple) fieldsToValidate.push('ilSimpleInterestRate');
        else if (useCompound) fieldsToValidate.push('ilAnnualCompoundRate');
        else fieldsToValidate.push('ilInterestRate');
        if (document.getElementById('chargeILAdminFee')?.checked) fieldsToValidate.push('ilAdminFee');
    } else if (state === 'TN') {
        fieldsToValidate.push('tnInterestRate');
        if (document.getElementById('chargeTNAnnualFee')?.checked) fieldsToValidate.push('tnAnnualFeeRate');
    } else if (state === 'OH') {
        fieldsToValidate.push('ohAnnualInterestRate');
        if (document.getElementById('chargeOHProcessingFee')?.checked) fieldsToValidate.push('ohProcessingFee');
    } else if (state === 'KY') {
        fieldsToValidate.push('kyAnnualInterestRate');
        if (document.getElementById('chargeKYProcessingFee')?.checked) fieldsToValidate.push('kyProcessingFee');
    } else if (!['CO'].includes(state)) { // For "Other" states using IL-style fields
        const useOHStyle = document.getElementById('useOHStyleCalc')?.checked;
        if(useOHStyle){
            fieldsToValidate.push('otherStateAnnualRate');
            if(document.getElementById('chargeOtherStateProcessingFee')?.checked) fieldsToValidate.push('otherStateProcessingFee');
        } else {
            fieldsToValidate.push('ilInterestRate'); // Default to 6-month period rate
            if (document.getElementById('chargeILAdminFee')?.checked) fieldsToValidate.push('ilAdminFee');
        }
    }

    // Validate paid fields if "Loan Paid" is checked
    if (document.getElementById('isPaid')?.checked) {
        fieldsToValidate.push('datePaid');
        // actualPayoffReceived is optional for being "valid" but if entered, must be numeric
        const actualPayoffInput = document.getElementById('actualPayoffReceived');
        if (actualPayoffInput && actualPayoffInput.value.trim() !== '') {
             if (isNaN(parseFloat(unformatCurrency(actualPayoffInput.value)))) {
                if(displayErrors && typeof showError === 'function') showError('actualPayoffReceived', 'Invalid amount.');
                isValid = false;
            }
        }
    }

    // Validate default fields if "Loan Defaulted" is checked
    if (document.getElementById('isDefaulted')?.checked) {
        fieldsToValidate.push('defaultDate');
        const defaultType = document.getElementById('defaultType')?.value;
        if (!defaultType && displayErrors && typeof showError === 'function') {
            showError('defaultType', 'Default type is required.'); // Assuming defaultTypeError exists
            isValid = false;
        }
        if (defaultType === 'partial') {
            fieldsToValidate.push('recoveredAmount');
        }
    }


    fieldsToValidate.forEach(id => {
        // Use the specific field ID for state-specific amounts/dates if loanDate/loanAmount is being validated
        let fieldIdToValidate = id;
        if (id === 'loanDate') fieldIdToValidate = state ? state.toLowerCase() + 'LoanDate' : 'coLoanDate';
        else if (id === 'loanAmount') fieldIdToValidate = state ? state.toLowerCase() + 'LoanAmount' : 'coLoanAmount';

        const inputElement = document.getElementById(fieldIdToValidate);
         // If the state-specific element doesn't exist (e.g. for the main hidden loanDate/Amount), validate the base id
        if (!inputElement && (id === 'loanDate' || id === 'loanAmount')) {
            fieldIdToValidate = id;
        }

        if (!validateField(fieldIdToValidate)) { // validateField will handle displayErrors
            isValid = false;
        }
    });

    return isValid;
}

/**
 * Checks overall form validity and enables/disables UI elements like Save/Refinance buttons.
 * This function relies on `currentUser` (from auth.js) and `currentLoadedLoanForCalc` (from app.js).
 */
function checkFormEligibility() {
    const state = document.getElementById('loanState')?.value;
    const firstName = document.getElementById('firstName')?.value.trim();
    const lastName = document.getElementById('lastName')?.value.trim();
    const loanNumber = document.getElementById('loanNumber')?.value.trim();

    // Use the unformatted value from the hidden main loanAmount field
    const loanAmountRaw = document.getElementById('loanAmount')?.value;
    const loanAmount = parseFloat(unformatCurrency(loanAmountRaw || '0')); // Ensure unformatCurrency is available

    // Use the unformatted value from the hidden main loanDate field
    const loanDate = document.getElementById('loanDate')?.value;

    const isPaid = document.getElementById('isPaid')?.checked;
    const datePaid = document.getElementById('datePaid')?.value;
    const isDefaulted = document.getElementById('isDefaulted')?.checked;
    const defaultDate = document.getElementById('defaultDate')?.value;

    let stateSpecificFieldsValid = true;
    if (state === 'IL') {
        const useSimple = document.getElementById('useILSimpleInterest')?.checked;
        const useCompound = document.getElementById('useILAnnualCompound')?.checked;
        if (useSimple) {
            const simpleRate = parseFloat(document.getElementById('ilSimpleInterestRate')?.value);
            if (isNaN(simpleRate) || simpleRate <= 0) stateSpecificFieldsValid = false;
        } else if (useCompound) {
            const annualRate = parseFloat(document.getElementById('ilAnnualCompoundRate')?.value);
            if (isNaN(annualRate) || annualRate <= 0) stateSpecificFieldsValid = false;
        } else {
            const ilRateVal = document.getElementById('ilInterestRate')?.value.replace('%', '');
            const ilRate = parseFloat(ilRateVal);
            if (isNaN(ilRate) || ilRate <= 0) stateSpecificFieldsValid = false;
        }
        if (document.getElementById('chargeILAdminFee')?.checked) {
            const ilFee = parseFloat(unformatCurrency(document.getElementById('ilAdminFee')?.value || '0'));
            if (isNaN(ilFee) || ilFee < 0) stateSpecificFieldsValid = false;
        }
    } else if (state === 'TN') {
        const tnRate = parseFloat(document.getElementById('tnInterestRate')?.value);
        if (isNaN(tnRate) || tnRate <= 0) stateSpecificFieldsValid = false;
        if (document.getElementById('chargeTNAnnualFee')?.checked) {
            const tnFeeRate = parseFloat(document.getElementById('tnAnnualFeeRate')?.value);
            if (isNaN(tnFeeRate) || tnFeeRate < 0 || tnFeeRate > 10) stateSpecificFieldsValid = false;
        }
    } else if (state === 'OH') {
        const ohRate = parseFloat(document.getElementById('ohAnnualInterestRate')?.value);
        if (isNaN(ohRate) || ohRate <= 0) stateSpecificFieldsValid = false;
        if (document.getElementById('chargeOHProcessingFee')?.checked) {
            const ohFee = parseFloat(unformatCurrency(document.getElementById('ohProcessingFee')?.value || '0'));
            if (isNaN(ohFee) || ohFee < 0) stateSpecificFieldsValid = false;
        }
    } else if (state === 'KY') {
        const kyRate = parseFloat(document.getElementById('kyAnnualInterestRate')?.value);
        if (isNaN(kyRate) || kyRate <= 0) stateSpecificFieldsValid = false;
        if (document.getElementById('chargeKYProcessingFee')?.checked) {
            const kyFee = parseFloat(unformatCurrency(document.getElementById('kyProcessingFee')?.value || '0'));
            if (isNaN(kyFee) || kyFee < 0) stateSpecificFieldsValid = false;
        }
    } else if (!['CO'].includes(state)){ // For "Other" states
        const useOHStyle = document.getElementById('useOHStyleCalc')?.checked;
        if(useOHStyle){
            const otherRate = parseFloat(document.getElementById('otherStateAnnualRate')?.value);
            if (isNaN(otherRate) || otherRate <= 0) stateSpecificFieldsValid = false;
            if(document.getElementById('chargeOtherStateProcessingFee')?.checked){
                const otherFee = parseFloat(unformatCurrency(document.getElementById('otherStateProcessingFee')?.value || '0'));
                if(isNaN(otherFee) || otherFee < 0) stateSpecificFieldsValid = false;
            }
        } else { // IL-style for "Other"
            const ilRateVal = document.getElementById('ilInterestRate')?.value.replace('%', '');
            const ilRate = parseFloat(ilRateVal);
            if (isNaN(ilRate) || ilRate <= 0) stateSpecificFieldsValid = false;
            if (document.getElementById('chargeILAdminFee')?.checked) {
                const ilFee = parseFloat(unformatCurrency(document.getElementById('ilAdminFee')?.value || '0'));
                if (isNaN(ilFee) || ilFee < 0) stateSpecificFieldsValid = false;
            }
        }
    }
    // Add more state-specific validations as needed

    let paidFieldsValid = true;
    if (isPaid && !datePaid) paidFieldsValid = false;

    let defaultFieldsValid = true;
    if (isDefaulted) {
        if (!defaultDate) defaultFieldsValid = false;
        const defaultType = document.getElementById('defaultType')?.value;
        if (!defaultType) defaultFieldsValid = false;
        if (defaultType === 'partial' && !document.getElementById('recoveredAmount')?.value.trim()) defaultFieldsValid = false;
    }

    // Check if the loan is effectively closed and user is not admin
    const isAdmin = typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'admin';
    const isLoanEffectivelyClosedForNonAdmin =
        typeof currentLoadedLoanForCalc !== 'undefined' && currentLoadedLoanForCalc &&
        (currentLoadedLoanForCalc.isPaid || currentLoadedLoanForCalc.isRefinanced) &&
        !isAdmin;

    const commonValid = firstName && lastName && loanNumber && !isNaN(loanAmount) && loanAmount > 0 && loanDate;
    const allValid = commonValid && stateSpecificFieldsValid && paidFieldsValid && defaultFieldsValid;

    const saveLoanBtn = document.getElementById('saveLoanBtn');
    if (saveLoanBtn) {
        saveLoanBtn.disabled = !allValid || isLoanEffectivelyClosedForNonAdmin;
    }

    const refinanceLoanBtn = document.getElementById('refinanceLoanBtn');
    if (refinanceLoanBtn) {
        const canRefinance = currentLoadedLoanForCalc &&
                             !currentLoadedLoanForCalc.isPaid &&
                             !currentLoadedLoanForCalc.isRefinanced &&
                             !currentLoadedLoanForCalc.isDefaulted && // Typically cannot refinance a defaulted loan
                             allValid; // Original loan form must be valid to calculate its payoff
        refinanceLoanBtn.classList.toggle('hidden', !canRefinance);
    }

    // Ensure payoffDate is validated for printing if it's not disabled
    const payoffDateInput = document.getElementById('payoffDate');
    let payoffDateValidForPrint = true;
    if (payoffDateInput && !payoffDateInput.disabled && !payoffDateInput.value) {
        payoffDateValidForPrint = false;
    }

    const printQuoteBtn = document.getElementById('printQuoteBtn');
    if(printQuoteBtn) {
        printQuoteBtn.disabled = !allValid || !payoffDateValidForPrint;
    }

    if (typeof updateLoanStatusDisplay === 'function') updateLoanStatusDisplay(); // Keep UI status fresh
}
