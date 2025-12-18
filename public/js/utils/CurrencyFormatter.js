/**
 * Currency Formatter Utility Module
 * Handles currency formatting, parsing, and input management
 */

// Currency Formatting Functions
export function formatCurrency(value) {
    if (value == null || isNaN(parseFloat(value))) return '$0.00';
    const num = parseFloat(value);
    const isNegative = num < 0;
    const absNum = Math.abs(num);
    const formatted = absNum.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return isNegative ? '-$' + formatted : '$' + formatted;
}

export function formatPercent(value) {
    return (value != null && !isNaN(parseFloat(value))) ? 
        (parseFloat(value) * 100).toFixed(2) + '%' : '0.00%';
}

export function unformatCurrency(value) {
    if (!value || value === '') return '';
    return value.toString().replace(/[^0-9.-]/g, '');
}

export function formatCurrencyInput(value) {
    // Handle empty or null values
    if (!value || value === '') return '';
    
    // Remove any non-numeric characters except decimal point
    const cleanValue = value.toString().replace(/[^0-9.-]/g, '');
    if (cleanValue === '') return '';
    
    const numValue = parseFloat(cleanValue);
    if (isNaN(numValue)) return '';
    
    // Format with comma separators
    return numValue.toLocaleString('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    });
}

export function parseCurrencyValue(value) {
    const cleanValue = unformatCurrency(value);
    const numValue = parseFloat(cleanValue);
    return isNaN(numValue) ? 0 : numValue;
}

// Currency Input Management
export class CurrencyInputManager {
    static addCurrencyFormatting(inputId) {
        const input = document.getElementById(inputId);
        if (!input) return;
        
        // Format on blur (when user leaves the field)
        input.addEventListener('blur', function() {
            const unformattedValue = unformatCurrency(this.value);
            if (unformattedValue !== '') {
                this.value = formatCurrencyInput(unformattedValue);
            }
        });
        
        // Remove formatting on focus (when user clicks into the field)
        input.addEventListener('focus', function() {
            const unformattedValue = unformatCurrency(this.value);
            if (unformattedValue !== '') {
                this.value = unformattedValue;
            }
        });
        
        // Allow only numeric input plus decimal point
        input.addEventListener('input', function(e) {
            const value = e.target.value;
            const cleanValue = value.replace(/[^0-9.-]/g, '');
            if (value !== cleanValue) {
                e.target.value = cleanValue;
            }
        });
        
        // Prevent invalid characters on keypress
        input.addEventListener('keypress', function(e) {
            const char = String.fromCharCode(e.which);
            const currentValue = e.target.value;
            
            // Allow digits, decimal point (only one), and minus sign (only at start)
            if (!/[0-9]/.test(char) && char !== '.' && char !== '-') {
                e.preventDefault();
                return;
            }
            
            // Only allow one decimal point
            if (char === '.' && currentValue.includes('.')) {
                e.preventDefault();
                return;
            }
            
            // Only allow minus sign at the beginning
            if (char === '-' && (currentValue.includes('-') || e.target.selectionStart !== 0)) {
                e.preventDefault();
                return;
            }
        });
    }
    
    static initializeAllCurrencyFields() {
        const currencyFields = [
            'loanAmount', 'coLoanAmount', 'ilLoanAmount', 'tnLoanAmount', 'ohLoanAmount', 'kyLoanAmount',
            'actualPayoffReceived', 'ilAdminFee', 'ohProcessingFee', 'kyProcessingFee',
            'otherStateProcessingFee', 'additionalCharge'
        ];
        
        currencyFields.forEach(fieldId => {
            this.addCurrencyFormatting(fieldId);
        });
    }
    
    static formatAllDisplayValues() {
        const currencyDisplays = [
            'totalPayoffDisplay', 'totalInterestDisplay', 'totalDCDisplay', 
            'principalDisplay', 'totalDaysDisplay', 'perDiemRateDisplay'
        ];
        
        currencyDisplays.forEach(displayId => {
            const element = document.getElementById(displayId);
            if (element && element.textContent) {
                const value = parseCurrencyValue(element.textContent);
                if (value !== 0) {
                    element.textContent = formatCurrency(value);
                }
            }
        });
    }
}

// Number Validation
export function validateNumericInput(value, options = {}) {
    const {
        allowNegative = false,
        allowDecimals = true,
        maxValue = null,
        minValue = null,
        maxDecimalPlaces = 2
    } = options;
    
    if (!value || value.trim() === '') {
        return { isValid: true, value: null };
    }
    
    const numericValue = parseFloat(unformatCurrency(value));
    
    if (isNaN(numericValue)) {
        return { isValid: false, error: 'Must be a valid number' };
    }
    
    if (!allowNegative && numericValue < 0) {
        return { isValid: false, error: 'Negative values not allowed' };
    }
    
    if (minValue !== null && numericValue < minValue) {
        return { isValid: false, error: `Must be at least ${formatCurrency(minValue)}` };
    }
    
    if (maxValue !== null && numericValue > maxValue) {
        return { isValid: false, error: `Cannot exceed ${formatCurrency(maxValue)}` };
    }
    
    if (!allowDecimals && numericValue % 1 !== 0) {
        return { isValid: false, error: 'Decimal values not allowed' };
    }
    
    // Check decimal places
    const decimalPart = value.split('.')[1];
    if (decimalPart && decimalPart.length > maxDecimalPlaces) {
        return { isValid: false, error: `Maximum ${maxDecimalPlaces} decimal places allowed` };
    }
    
    return { isValid: true, value: numericValue };
}

// Percentage Formatting
export function formatPercentageInput(value) {
    if (!value || value === '') return '';
    
    const cleanValue = value.toString().replace(/[^0-9.-]/g, '');
    if (cleanValue === '') return '';
    
    const numValue = parseFloat(cleanValue);
    if (isNaN(numValue)) return '';
    
    return numValue.toFixed(2);
}

export function parsePercentageValue(value) {
    const cleanValue = value.toString().replace(/[^0-9.-]/g, '');
    const numValue = parseFloat(cleanValue);
    return isNaN(numValue) ? 0 : numValue;
}

// Export default object with all functions
export default {
    formatCurrency,
    formatPercent,
    unformatCurrency,
    formatCurrencyInput,
    parseCurrencyValue,
    validateNumericInput,
    formatPercentageInput,
    parsePercentageValue,
    CurrencyInputManager
};