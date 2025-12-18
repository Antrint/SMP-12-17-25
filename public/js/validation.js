/**
 * Client-Side Validation Library - Week 3 Task 1
 * 
 * Provides real-time validation feedback for forms
 */

class FormValidator {
    constructor(formElement, rules) {
        this.form = formElement;
        this.rules = rules;
        this.errors = {};
        this.setupValidation();
    }

    setupValidation() {
        // Add input event listeners for real-time validation
        const inputs = this.form.querySelectorAll('input, select, textarea');
        
        inputs.forEach(input => {
            // Validate on blur
            input.addEventListener('blur', () => this.validateField(input));
            
            // Clear error on input
            input.addEventListener('input', () => {
                this.clearError(input.name);
            });
        });

        // Validate all on submit
        this.form.addEventListener('submit', (e) => {
            e.preventDefault();
            if (this.validateForm()) {
                this.submitForm();
            }
        });
    }

    validateField(input) {
        const fieldName = input.name;
        const value = input.value;
        const rules = this.rules[fieldName];
        
        if (!rules) return true;

        // Clear previous errors
        this.clearError(fieldName);

        // Required validation
        if (rules.required && !value.trim()) {
            this.setError(fieldName, `${this.formatFieldName(fieldName)} is required`);
            return false;
        }

        // Pattern validation
        if (rules.pattern && value && !rules.pattern.test(value)) {
            this.setError(fieldName, rules.patternMessage || 'Invalid format');
            return false;
        }

        // Length validation
        if (rules.minLength && value.length < rules.minLength) {
            this.setError(fieldName, `Minimum length is ${rules.minLength} characters`);
            return false;
        }

        if (rules.maxLength && value.length > rules.maxLength) {
            this.setError(fieldName, `Maximum length is ${rules.maxLength} characters`);
            return false;
        }

        // Number validation
        if (rules.type === 'number' && value) {
            const num = parseFloat(value);
            if (isNaN(num)) {
                this.setError(fieldName, 'Must be a valid number');
                return false;
            }
            if (rules.min !== undefined && num < rules.min) {
                this.setError(fieldName, `Minimum value is ${rules.min}`);
                return false;
            }
            if (rules.max !== undefined && num > rules.max) {
                this.setError(fieldName, `Maximum value is ${rules.max}`);
                return false;
            }
        }

        // Email validation
        if (rules.type === 'email' && value) {
            const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailPattern.test(value)) {
                this.setError(fieldName, 'Invalid email format');
                return false;
            }
        }

        // Date validation
        if (rules.type === 'date' && value) {
            const date = new Date(value);
            if (isNaN(date.getTime())) {
                this.setError(fieldName, 'Invalid date format');
                return false;
            }
            
            if (rules.minDate) {
                const minDate = typeof rules.minDate === 'function' ? rules.minDate() : new Date(rules.minDate);
                if (date < minDate) {
                    this.setError(fieldName, `Date must be after ${minDate.toLocaleDateString()}`);
                    return false;
                }
            }
            
            if (rules.maxDate) {
                const maxDate = typeof rules.maxDate === 'function' ? rules.maxDate() : new Date(rules.maxDate);
                if (date > maxDate) {
                    this.setError(fieldName, `Date must be before ${maxDate.toLocaleDateString()}`);
                    return false;
                }
            }
        }

        // Custom validation
        if (rules.custom && !rules.custom(value, this.form)) {
            this.setError(fieldName, rules.customMessage || 'Validation failed');
            return false;
        }

        return true;
    }

    validateForm() {
        const inputs = this.form.querySelectorAll('input, select, textarea');
        let isValid = true;

        inputs.forEach(input => {
            if (!this.validateField(input)) {
                isValid = false;
            }
        });

        return isValid;
    }

    setError(fieldName, message) {
        this.errors[fieldName] = message;
        
        const field = this.form.querySelector(`[name="${fieldName}"]`);
        if (field) {
            field.classList.add('is-invalid');
            
            // Show error message
            let errorElement = field.parentElement.querySelector('.invalid-feedback');
            if (!errorElement) {
                errorElement = document.createElement('div');
                errorElement.className = 'invalid-feedback';
                field.parentElement.appendChild(errorElement);
            }
            errorElement.textContent = message;
        }
    }

    clearError(fieldName) {
        delete this.errors[fieldName];
        
        const field = this.form.querySelector(`[name="${fieldName}"]`);
        if (field) {
            field.classList.remove('is-invalid');
            
            const errorElement = field.parentElement.querySelector('.invalid-feedback');
            if (errorElement) {
                errorElement.remove();
            }
        }
    }

    formatFieldName(fieldName) {
        return fieldName
            .replace(/([A-Z])/g, ' $1')
            .replace(/_/g, ' ')
            .toLowerCase()
            .replace(/^./, str => str.toUpperCase());
    }

    async submitForm() {
        try {
            const formData = new FormData(this.form);
            const data = Object.fromEntries(formData);
            
            // Apply sanitization
            Object.keys(data).forEach(key => {
                if (this.rules[key] && this.rules[key].sanitize) {
                    data[key] = this.rules[key].sanitize(data[key]);
                }
            });
            
            const response = await fetch(this.form.action, {
                method: this.form.method || 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data)
            });

            const result = await response.json();
            
            if (response.ok) {
                this.handleSuccess(result);
            } else {
                this.handleServerErrors(result);
            }
        } catch (error) {
            this.handleError(error);
        }
    }

    handleSuccess(result) {
        // Clear form
        this.form.reset();
        this.errors = {};
        
        // Show success message
        alert('Form submitted successfully!');
    }

    handleServerErrors(result) {
        if (result.errors) {
            Object.keys(result.errors).forEach(field => {
                this.setError(field, result.errors[field]);
            });
        } else if (result.error) {
            alert(result.error);
        }
    }

    handleError(error) {
        console.error('Form submission error:', error);
        alert('An error occurred. Please try again.');
    }
}

// Validation rules for different forms
const validationRules = {
    loan: {
        loanNumber: {
            required: true,
            pattern: /^[A-Z0-9-]+$/,
            patternMessage: 'Loan number must contain only letters, numbers, and hyphens',
            minLength: 3,
            maxLength: 50
        },
        loanAmount: {
            required: true,
            type: 'number',
            min: 0,
            max: 1000000
        },
        firstName: {
            required: true,
            pattern: /^[a-zA-Z\s'-]+$/,
            patternMessage: 'Name contains invalid characters',
            minLength: 1,
            maxLength: 100
        },
        lastName: {
            required: true,
            pattern: /^[a-zA-Z\s'-]+$/,
            patternMessage: 'Name contains invalid characters',
            minLength: 1,
            maxLength: 100
        },
        email: {
            required: false,
            type: 'email'
        },
        loanDate: {
            required: true,
            type: 'date',
            minDate: () => {
                const date = new Date();
                date.setFullYear(date.getFullYear() - 10);
                return date;
            },
            maxDate: () => {
                const date = new Date();
                date.setDate(date.getDate() + 30);
                return date;
            }
        },
        state: {
            required: true,
            pattern: /^(CO|IL|TN|OH|KY)$/,
            patternMessage: 'Please select a valid state'
        }
    },
    user: {
        username: {
            required: true,
            pattern: /^[a-zA-Z0-9_-]+$/,
            patternMessage: 'Username can only contain letters, numbers, underscores, and hyphens',
            minLength: 3,
            maxLength: 50
        },
        password: {
            required: true,
            minLength: 8,
            pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
            patternMessage: 'Password must contain uppercase, lowercase, number, and special character'
        },
        email: {
            required: true,
            type: 'email'
        },
        role: {
            required: true,
            pattern: /^(admin|manager|user)$/,
            patternMessage: 'Please select a valid role'
        }
    }
};

// Initialize validators on page load
document.addEventListener('DOMContentLoaded', () => {
    // Loan form validation
    const loanForm = document.getElementById('loanForm');
    if (loanForm) {
        new FormValidator(loanForm, validationRules.loan);
    }

    // User form validation
    const userForm = document.getElementById('userForm');
    if (userForm) {
        new FormValidator(userForm, validationRules.user);
    }
});
