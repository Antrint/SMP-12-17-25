/**
 * Form Validation Module
 * Handles all form validation, error display, and field checking
 */

// Import utility functions
import { unformatCurrency } from './StateCalculationEngine.js';

// Validation Rules and Constants
export const VALIDATION_RULES = {
    firstName: {
        required: true,
        minLength: 2,
        pattern: /^[a-zA-Z\s'-]+$/,
        message: 'Only letters, spaces, hyphens and apostrophes allowed'
    },
    lastName: {
        required: true,
        minLength: 2,
        pattern: /^[a-zA-Z\s'-]+$/,
        message: 'Only letters, spaces, hyphens and apostrophes allowed'
    },
    loanNumber: {
        required: true,
        minLength: 3,
        message: 'Must be at least 3 characters'
    },
    loanAmount: {
        required: true,
        type: 'currency',
        min: 0,
        max: 100000,
        message: 'Must be a positive number'
    },
    loanDate: {
        required: true,
        type: 'date',
        message: 'Valid date is required'
    },
    payoffDate: {
        required: true,
        type: 'date',
        message: 'Valid date is required'
    }
};

export const STATE_FIELD_REQUIREMENTS = {
    IL: {
        standard: ['ilInterestRate'],
        simpleInterest: ['ilSimpleInterestRate'],
        annualCompound: ['ilAnnualCompoundRate']
    },
    TN: ['tnInterestRate'],
    OH: ['ohAnnualInterestRate'],
    KY: ['kyAnnualInterestRate']
};

// Error Display Functions
export function showError(inputId, message) {
    const errorElement = document.getElementById(inputId + 'Error');
    const inputElement = document.getElementById(inputId);
    
    if (errorElement) {
        errorElement.textContent = message;
        errorElement.classList.remove('hidden');
        
        // Add smooth animation
        errorElement.style.opacity = '0';
        setTimeout(() => {
            errorElement.style.opacity = '1';
        }, 10);
    }
    
    if (inputElement) {
        // Add error styling
        inputElement.classList.add('border-red-500', 'focus:border-red-500', 'focus:ring-red-500');
        inputElement.classList.remove('border-gray-300', 'focus:border-blue-500', 'focus:ring-blue-500');
        
        // Add shake animation
        inputElement.classList.add('animate-shake');
        setTimeout(() => {
            inputElement.classList.remove('animate-shake');
        }, 500);
    }
}

export function clearError(inputId, showSuccess = false) {
    const errorElement = document.getElementById(inputId + 'Error');
    const inputElement = document.getElementById(inputId);
    
    if (errorElement) {
        errorElement.textContent = '';
        errorElement.classList.add('hidden');
    }
    
    if (inputElement) {
        // Remove error styling
        inputElement.classList.remove('border-red-500', 'focus:border-red-500', 'focus:ring-red-500');
        
        if (showSuccess && inputElement.value.trim()) {
            // Add success styling
            inputElement.classList.add('border-green-500', 'focus:border-green-500', 'focus:ring-green-500');
            inputElement.classList.remove('border-gray-300', 'focus:border-blue-500', 'focus:ring-blue-500');
        } else {
            // Reset to default styling
            inputElement.classList.add('border-gray-300', 'focus:border-blue-500', 'focus:ring-blue-500');
            inputElement.classList.remove('border-green-500', 'focus:border-green-500', 'focus:ring-green-500');
        }
    }
}

export function clearAllErrors() {
    const commonFields = [
        'firstName', 'lastName', 'loanNumber', 'loanDate', 'loanAmount', 
        'payoffDate', 'datePaid', 'actualPayoffReceived', 'refiNewLoanNumber',
        'ilInterestRate', 'ilAdminFee', 'ilSimpleInterestRate', 'ilAnnualCompoundRate',
        'tnInterestRate', 'tnAnnualFeeRate', 'ohAnnualInterestRate', 'ohProcessingFee'
    ];
    
    commonFields.forEach(fieldId => clearError(fieldId));
}

// Field Validation Functions
export function validateName(value, fieldName) {
    if (!value || value.trim() === '') {
        return { isValid: false, message: `${fieldName} is required` };
    }
    
    if (value.length < 2) {
        return { isValid: false, message: 'Must be at least 2 characters' };
    }
    
    if (!/^[a-zA-Z\s'-]+$/.test(value)) {
        return { isValid: false, message: 'Only letters, spaces, hyphens and apostrophes allowed' };
    }
    
    return { isValid: true };
}

export function validateLoanNumber(value) {
    if (!value || value.trim() === '') {
        return { isValid: false, message: 'Loan number is required' };
    }
    
    if (value.length < 3) {
        return { isValid: false, message: 'Must be at least 3 characters' };
    }
    
    return { isValid: true };
}

export function validateCurrency(value, fieldName, options = {}) {
    if (!value || value.trim() === '') {
        if (options.required !== false) {
            return { isValid: false, message: `${fieldName} is required` };
        }
        return { isValid: true };
    }
    
    const numericValue = parseFloat(unformatCurrency(value));
    
    if (isNaN(numericValue)) {
        return { isValid: false, message: 'Must be a valid number' };
    }
    
    if (options.min !== undefined && numericValue < options.min) {
        return { isValid: false, message: `Must be at least ${options.min}` };
    }
    
    if (options.max !== undefined && numericValue > options.max) {
        return { isValid: false, message: `Cannot exceed ${options.max}` };
    }
    
    if (fieldName.toLowerCase().includes('amount') && numericValue <= 0) {
        return { isValid: false, message: 'Must be a positive number' };
    }
    
    if (numericValue > 100000) {
        return { isValid: false, message: 'Amount seems too high. Please verify.' };
    }
    
    return { isValid: true, value: numericValue };
}

export function validatePercentage(value, fieldName) {
    if (!value || value.trim() === '') {
        return { isValid: false, message: `${fieldName} is required` };
    }
    
    const numericValue = parseFloat(value.replace('%', ''));
    
    if (isNaN(numericValue) || numericValue <= 0) {
        return { isValid: false, message: `Invalid ${fieldName}. Must be > 0.` };
    }
    
    if (numericValue > 100) {
        return { isValid: false, message: 'Percentage seems too high. Please verify.' };
    }
    
    return { isValid: true, value: numericValue };
}

export function validateDate(value, fieldName, options = {}) {
    if (!value || value.trim() === '') {
        if (options.required !== false) {
            return { isValid: false, message: `${fieldName} is required` };
        }
        return { isValid: true };
    }
    
    const date = new Date(value + 'T00:00:00');
    
    if (isNaN(date.getTime())) {
        return { isValid: false, message: 'Invalid date format' };
    }
    
    // Validate against other dates if provided
    if (options.afterDate) {
        const compareDate = new Date(options.afterDate + 'T00:00:00');
        if (!isNaN(compareDate.getTime()) && date <= compareDate) {
            return { isValid: false, message: `${fieldName} must be after ${options.afterDateName || 'the reference date'}` };
        }
    }
    
    if (options.beforeDate) {
        const compareDate = new Date(options.beforeDate + 'T00:00:00');
        if (!isNaN(compareDate.getTime()) && date >= compareDate) {
            return { isValid: false, message: `${fieldName} must be before ${options.beforeDateName || 'the reference date'}` };
        }
    }
    
    return { isValid: true, value: date };
}

// Real-time Field Validation
export function validateField(fieldId) {
    const field = document.getElementById(fieldId);
    if (!field) return { isValid: true };
    
    const value = field.value.trim();
    let validationResult = { isValid: true };
    
    // Clear previous error
    clearError(fieldId);
    
    switch(fieldId) {
        case 'firstName':
            validationResult = validateName(value, 'First Name');
            break;
            
        case 'lastName':
            validationResult = validateName(value, 'Last Name');
            break;
            
        case 'loanNumber':
            validationResult = validateLoanNumber(value);
            break;
            
        case 'loanAmount':
        case 'coLoanAmount':
        case 'ilLoanAmount':
        case 'tnLoanAmount':
        case 'ohLoanAmount':
            validationResult = validateCurrency(value, 'Loan Amount', { min: 0, max: 100000 });
            break;
            
        case 'actualPayoffReceived':
            validationResult = validateCurrency(value, 'Actual Payoff Received', { required: false, min: 0 });
            break;
            
        case 'ilAdminFee':
            validationResult = validateCurrency(value, 'IL Admin Fee', { required: false, min: 0 });
            break;
            
        case 'ohProcessingFee':
            validationResult = validateCurrency(value, 'OH Processing Fee', { required: false, min: 0 });
            break;
            
        case 'ilInterestRate':
        case 'ilSimpleInterestRate':
        case 'ilAnnualCompoundRate':
        case 'tnInterestRate':
        case 'ohAnnualInterestRate':
            validationResult = validatePercentage(value, fieldId.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase()));
            break;
            
        case 'payoffDate':
            const loanDateElement = document.getElementById('loanDate') || 
                                  document.getElementById('coLoanDate') || 
                                  document.getElementById('ilLoanDate') ||
                                  document.getElementById('tnLoanDate') ||
                                  document.getElementById('ohLoanDate');
            
            validationResult = validateDate(value, 'Payoff Date', {
                afterDate: loanDateElement ? loanDateElement.value : null,
                afterDateName: 'loan date'
            });
            break;
            
        case 'loanDate':
        case 'coLoanDate':
        case 'ilLoanDate':
        case 'tnLoanDate':
        case 'ohLoanDate':
            validationResult = validateDate(value, 'Loan Date');
            break;
            
        case 'datePaid':
            validationResult = validateDate(value, 'Date Paid', { required: false });
            break;
    }
    
    // Show error or success
    if (!validationResult.isValid) {
        showError(fieldId, validationResult.message);
    } else if (value) {
        clearError(fieldId, true); // Show success styling
    }
    
    return validationResult;
}

// Comprehensive Form Validation
export function validateInputs(displayErrors = true, requirePayoffDate = true) {
    if (displayErrors) clearAllErrors();
    
    let isValid = true;
    const state = document.getElementById('loanState')?.value || 'CO';
    const validationResults = {};
    
    // Base required fields
    const requiredFields = {
        firstName: "First Name",
        lastName: "Last Name", 
        loanNumber: "Loan Number",
        loanDate: "Loan Date",
        loanAmount: "Loan Amount"
    };
    
    if (requirePayoffDate) {
        requiredFields.payoffDate = "Payoff Date";
    }
    
    // Add state-specific required fields
    if (state === 'IL') {
        const useSimpleInterest = document.getElementById('useILSimpleInterest')?.checked;
        const useAnnualCompound = document.getElementById('useILAnnualCompound')?.checked;
        
        if (useSimpleInterest) {
            requiredFields.ilSimpleInterestRate = 'IL Simple Interest Rate';
        } else if (useAnnualCompound) {
            requiredFields.ilAnnualCompoundRate = 'IL Annual Compound Rate';
        } else {
            requiredFields.ilInterestRate = 'IL Interest Rate';
        }
    } else if (state === 'TN') {
        requiredFields.tnInterestRate = 'TN Interest Rate';
    } else if (state === 'OH') {
        requiredFields.ohAnnualInterestRate = 'OH Annual Interest Rate';
    } else if (state === 'KY') {
        requiredFields.kyAnnualInterestRate = 'KY Annual Interest Rate';
    }
    
    // Validate each required field
    for (const [fieldId, fieldName] of Object.entries(requiredFields)) {
        const input = document.getElementById(fieldId);
        
        if (!input || !input.value.trim()) {
            if (displayErrors) {
                showError(fieldId, `${fieldName} is required.`);
            }
            isValid = false;
            validationResults[fieldId] = { isValid: false, message: 'Required field is missing' };
            continue;
        }
        
        // Validate field based on type
        let fieldValidation = { isValid: true };
        
        if (fieldId.includes('Amount') || fieldId === 'actualPayoffReceived' || fieldId === 'ilAdminFee') {
            const cleanValue = unformatCurrency(input.value);
            if (isNaN(parseFloat(cleanValue)) || (fieldId.includes('Amount') && parseFloat(cleanValue) <= 0)) {
                fieldValidation = { isValid: false, message: `Invalid ${fieldName}.` };
            }
        } else if (fieldId.includes('Rate') || fieldId.includes('Interest')) {
            const value = parseFloat(input.value.replace('%', ''));
            if (isNaN(value) || value <= 0) {
                fieldValidation = { isValid: false, message: `Invalid ${fieldName}. Must be > 0.` };
            }
        } else if (fieldId.includes('Date')) {
            const date = new Date(input.value + 'T00:00:00');
            if (isNaN(date.getTime())) {
                fieldValidation = { isValid: false, message: `Invalid ${fieldName} format.` };
            }
        }
        
        if (!fieldValidation.isValid) {
            if (displayErrors) {
                showError(fieldId, fieldValidation.message);
            }
            isValid = false;
        }
        
        validationResults[fieldId] = fieldValidation;
    }
    
    // Special validation: Date Paid required if Loan Paid is checked
    const isPaidCheckbox = document.getElementById('isPaid');
    const datePaidInput = document.getElementById('datePaid');
    
    if (isPaidCheckbox?.checked && (!datePaidInput?.value || !datePaidInput.value.trim())) {
        if (displayErrors) {
            showError('datePaid', 'Date Paid is required if Loan Paid is checked.');
        }
        isValid = false;
        validationResults.datePaid = { isValid: false, message: 'Required when loan is marked as paid' };
    }
    
    // Cross-field validation: Payoff date must be after loan date
    const loanDateInput = document.getElementById('loanDate');
    const payoffDateInput = document.getElementById('payoffDate');
    
    if (loanDateInput?.value && payoffDateInput?.value) {
        const loanDate = new Date(loanDateInput.value + 'T00:00:00');
        const payoffDate = new Date(payoffDateInput.value + 'T00:00:00');
        
        if (!isNaN(loanDate.getTime()) && !isNaN(payoffDate.getTime()) && payoffDate <= loanDate) {
            if (displayErrors) {
                showError('payoffDate', 'Payoff date must be after loan date');
            }
            isValid = false;
            validationResults.payoffDate = { isValid: false, message: 'Must be after loan date' };
        }
    }
    
    return {
        isValid: isValid,
        results: validationResults,
        state: state
    };
}

// Check Form Eligibility (for save/calculate buttons)
export function checkFormEligibility() {
    const validation = validateInputs(false, false); // Don't display errors, don't require payoff date
    
    // Update UI elements based on validation
    const saveButton = document.getElementById('saveLoanBtn');
    const calculateButton = document.getElementById('calculateBtn');
    
    if (saveButton) {
        saveButton.disabled = !validation.isValid;
        saveButton.classList.toggle('opacity-50', !validation.isValid);
        saveButton.classList.toggle('cursor-not-allowed', !validation.isValid);
    }
    
    if (calculateButton) {
        const hasPayoffDate = document.getElementById('payoffDate')?.value?.trim();
        const canCalculate = validation.isValid && hasPayoffDate;
        
        calculateButton.disabled = !canCalculate;
        calculateButton.classList.toggle('opacity-50', !canCalculate);
        calculateButton.classList.toggle('cursor-not-allowed', !canCalculate);
    }
    
    return validation;
}

// Initialize Real-time Validation
export function initializeFieldValidation() {
    const fieldsToValidate = [
        'firstName', 'lastName', 'loanNumber', 'loanAmount', 'loanDate', 'payoffDate',
        'actualPayoffReceived', 'datePaid', 'ilInterestRate', 'ilAdminFee',
        'ilSimpleInterestRate', 'ilAnnualCompoundRate', 'tnInterestRate',
        'ohAnnualInterestRate', 'ohProcessingFee'
    ];
    
    fieldsToValidate.forEach(fieldId => {
        const field = document.getElementById(fieldId);
        if (field) {
            // Validate on blur
            field.addEventListener('blur', () => {
                validateField(fieldId);
                checkFormEligibility();
            });
            
            // Clear errors on focus
            field.addEventListener('focus', () => {
                clearError(fieldId);
            });
            
            // Check eligibility on input
            field.addEventListener('input', () => {
                checkFormEligibility();
            });
        }
    });
    
    // Special handling for checkboxes
    const isPaidCheckbox = document.getElementById('isPaid');
    if (isPaidCheckbox) {
        isPaidCheckbox.addEventListener('change', () => {
            checkFormEligibility();
            
            // If unchecked, clear the datePaid error
            if (!isPaidCheckbox.checked) {
                clearError('datePaid');
            }
        });
    }
}

// Export validation utilities
export default {
    validateField,
    validateInputs,
    checkFormEligibility,
    showError,
    clearError,
    clearAllErrors,
    initializeFieldValidation,
    validateName,
    validateLoanNumber,
    validateCurrency,
    validatePercentage,
    validateDate,
    VALIDATION_RULES,
    STATE_FIELD_REQUIREMENTS
};