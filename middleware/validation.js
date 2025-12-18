const { ValidationError } = require('../utils/errors');

// Validation rules
const validationRules = {
    // Loan validation
    loan: {
        id: (value) => {
            if (!value || typeof value !== 'string' || value.trim().length === 0) {
                return 'Loan ID is required';
            }
            return null;
        },
        firstName: (value) => {
            if (!value || typeof value !== 'string' || value.trim().length === 0) {
                return 'First name is required';
            }
            if (value.length > 100) {
                return 'First name must be less than 100 characters';
            }
            return null;
        },
        lastName: (value) => {
            if (!value || typeof value !== 'string' || value.trim().length === 0) {
                return 'Last name is required';
            }
            if (value.length > 100) {
                return 'Last name must be less than 100 characters';
            }
            return null;
        },
        loanNumber: (value) => {
            if (!value || typeof value !== 'string' || value.trim().length === 0) {
                return 'Loan number is required';
            }
            if (!/^[A-Za-z0-9-_.]+$/.test(value)) {
                return 'Loan number must contain only letters, numbers, hyphens, underscores, and periods';
            }
            return null;
        },
        loanAmount: (value) => {
            const amount = parseFloat(value);
            if (isNaN(amount) || amount <= 0) {
                return 'Loan amount must be a positive number';
            }
            if (amount > 1000000) {
                return 'Loan amount cannot exceed $1,000,000';
            }
            return null;
        },
        loanDate: (value) => {
            if (!value || typeof value !== 'string') {
                return 'Loan date is required';
            }
            const date = new Date(value);
            if (isNaN(date.getTime())) {
                return 'Invalid loan date format';
            }
            // Removed future date restriction to allow full flexibility
            return null;
        },
        state: (value) => {
            // List of all valid US state codes
            const validStates = [
                'AL', 'AK', 'AZ', 'AR', 'CA', 'CO', 'CT', 'DE', 'FL', 'GA',
                'HI', 'ID', 'IL', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD',
                'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ',
                'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC',
                'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'
            ];
            
            if (!value || !validStates.includes(value)) {
                return 'State must be a valid US state code';
            }
            return null;
        },
        additionalCharge: (value) => {
            if (value !== undefined && value !== null && value !== '') {
                const amount = parseFloat(value);
                if (isNaN(amount) || amount < 0) {
                    return 'Additional charge must be a non-negative number';
                }
            }
            return null;
        }
    },

    // User validation
    user: {
        username: (value) => {
            if (!value || typeof value !== 'string' || value.trim().length === 0) {
                return 'Username is required';
            }
            if (value.length < 2) {
                return 'Username must be at least 2 characters long';
            }
            if (value.length > 50) {
                return 'Username cannot exceed 50 characters';
            }
            if (!/^[a-zA-Z0-9_-]+$/.test(value)) {
                return 'Username can only contain letters, numbers, underscores, and hyphens';
            }
            return null;
        },
        email: (value) => {
            if (!value || typeof value !== 'string' || value.trim().length === 0) {
                return 'Email is required';
            }
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(value)) {
                return 'Invalid email format';
            }
            return null;
        },
        password: (value) => {
            if (!value || typeof value !== 'string' || value.trim().length === 0) {
                return 'Password is required';
            }
            if (value.length < 6) {
                return 'Password must be at least 6 characters long';
            }
            return null;
        },
        role: (value) => {
            if (value && !['user', 'admin'].includes(value)) {
                return 'Role must be either user or admin';
            }
            return null;
        },
        firstName: (value) => {
            if (!value || typeof value !== 'string' || value.trim().length === 0) {
                return 'First name is required';
            }
            if (value.length > 100) {
                return 'First name must be less than 100 characters';
            }
            return null;
        },
        lastName: (value) => {
            if (!value || typeof value !== 'string' || value.trim().length === 0) {
                return 'Last name is required';
            }
            if (value.length > 100) {
                return 'Last name must be less than 100 characters';
            }
            return null;
        }
    },

    // Common validators
    common: {
        date: (value, fieldName) => {
            if (value) {
                const date = new Date(value);
                if (isNaN(date.getTime())) {
                    return `Invalid ${fieldName} format`;
                }
            }
            return null;
        },
        boolean: (value, fieldName) => {
            if (value !== undefined && value !== null && 
                value !== true && value !== false && 
                value !== 1 && value !== 0 && 
                value !== '1' && value !== '0') {
                return `${fieldName} must be a boolean value`;
            }
            return null;
        },
        positiveNumber: (value, fieldName) => {
            if (value !== undefined && value !== null && value !== '') {
                const num = parseFloat(value);
                if (isNaN(num) || num < 0) {
                    return `${fieldName} must be a positive number`;
                }
            }
            return null;
        }
    }
};

// Middleware factory for validating loan data
function validateLoan(options = {}) {
    return (req, res, next) => {
        const errors = {};
        const data = req.body;

        // Required fields for create, optional for update
        const requiredFields = options.isUpdate ? [] : ['id', 'firstName', 'lastName', 'loanNumber', 'loanAmount', 'loanDate', 'state'];
        
        // Check required fields
        for (const field of requiredFields) {
            if (!data[field]) {
                errors[field] = `${field} is required`;
            }
        }

        // Validate all provided fields
        const fieldsToValidate = options.isUpdate ? 
            Object.keys(data).filter(key => validationRules.loan[key]) : 
            Object.keys(validationRules.loan);

        for (const field of fieldsToValidate) {
            if (data[field] !== undefined && validationRules.loan[field]) {
                const error = validationRules.loan[field](data[field]);
                if (error) {
                    errors[field] = error;
                }
            }
        }

        // Validate boolean fields
        const booleanFields = ['isPaid', 'isRefinanced', 'isDefaulted'];
        for (const field of booleanFields) {
            if (data[field] !== undefined) {
                const error = validationRules.common.boolean(data[field], field);
                if (error) {
                    errors[field] = error;
                }
            }
        }

        // Conditional validations
        if (data.isPaid && !data.datePaid) {
            errors.datePaid = 'Date Paid is required when loan is marked as paid';
        }
        if (data.isRefinanced && !data.dateRefinanced) {
            errors.dateRefinanced = 'Date Refinanced is required when loan is marked as refinanced';
        }
        if (data.isDefaulted && !data.defaultDate) {
            errors.defaultDate = 'Default Date is required when loan is marked as defaulted';
        }

        // Status conflicts
        const isPaid = data.isPaid === true || data.isPaid === 1 || data.isPaid === '1';
        const isRefinanced = data.isRefinanced === true || data.isRefinanced === 1 || data.isRefinanced === '1';
        const isDefaulted = data.isDefaulted === true || data.isDefaulted === 1 || data.isDefaulted === '1';

        if (isPaid && isRefinanced) {
            errors.status = 'Loan cannot be both Paid and Refinanced';
        }
        if (isPaid && isDefaulted) {
            errors.status = 'Loan cannot be both Paid and Defaulted';
        }
        if (isRefinanced && isDefaulted) {
            errors.status = 'Loan cannot be both Refinanced and Defaulted';
        }

        if (Object.keys(errors).length > 0) {
            return next(new ValidationError('Validation failed', errors));
        }

        next();
    };
}

// Middleware for validating user data
function validateUser(options = {}) {
    return (req, res, next) => {
        const errors = {};
        const data = req.body;

        const requiredFields = options.isUpdate ? [] : ['username', 'email', 'password', 'firstName', 'lastName'];
        
        for (const field of requiredFields) {
            if (!data[field]) {
                errors[field] = `${field} is required`;
            }
        }

        // Validate provided fields
        const fieldsToValidate = ['username', 'email', 'password', 'role', 'firstName', 'lastName'];
        for (const field of fieldsToValidate) {
            if (data[field] !== undefined && validationRules.user[field]) {
                const error = validationRules.user[field](data[field]);
                if (error) {
                    errors[field] = error;
                }
            }
        }

        if (Object.keys(errors).length > 0) {
            return next(new ValidationError('Validation failed', errors));
        }

        next();
    };
}

// Middleware for validating refinance data
function validateRefinance(req, res, next) {
    const errors = {};
    const { oldLoanId, additionalPrincipal, newLoanNumber, refinanceDate } = req.body;

    if (!oldLoanId) {
        errors.oldLoanId = 'Old loan ID is required';
    }

    if (additionalPrincipal == null || isNaN(parseFloat(additionalPrincipal)) || parseFloat(additionalPrincipal) < 0) {
        errors.additionalPrincipal = 'Additional principal must be a non-negative number';
    }

    if (!newLoanNumber) {
        errors.newLoanNumber = 'New loan number is required';
    } else {
        const error = validationRules.loan.loanNumber(newLoanNumber);
        if (error) {
            errors.newLoanNumber = error;
        }
    }

    if (!refinanceDate) {
        errors.refinanceDate = 'Refinance date is required';
    } else {
        const error = validationRules.common.date(refinanceDate, 'Refinance date');
        if (error) {
            errors.refinanceDate = error;
        }
    }

    if (Object.keys(errors).length > 0) {
        return next(new ValidationError('Validation failed', errors));
    }

    next();
}

// Sanitize input to prevent XSS
function sanitizeInput(input) {
    if (typeof input !== 'string') return input;
    
    // Remove any HTML tags and encode special characters
    return input
        .replace(/[<>]/g, '') // Remove < and >
        .replace(/javascript:/gi, '') // Remove javascript: protocol
        .replace(/on\w+\s*=/gi, '') // Remove event handlers
        .trim();
}

// Middleware to sanitize all request body fields
function sanitizeBody(req, res, next) {
    if (req.body && typeof req.body === 'object') {
        for (const key in req.body) {
            if (typeof req.body[key] === 'string') {
                req.body[key] = sanitizeInput(req.body[key]);
            }
        }
    }
    next();
}

// Simple validation helpers for bulk operations
const validateBulkBody = (rules) => {
    return (req, res, next) => {
        const errors = [];
        
        for (const [field, rule] of Object.entries(rules)) {
            const value = req.body[field];
            
            if (rule.required && (value === undefined || value === null || value === '')) {
                errors.push(`${field} is required`);
                continue;
            }
            
            if (value !== undefined && value !== null && value !== '') {
                if (rule.type === 'array' && !Array.isArray(value)) {
                    errors.push(`${field} must be an array`);
                }
                
                if (rule.type === 'number' && isNaN(parseFloat(value))) {
                    errors.push(`${field} must be a valid number`);
                }
                
                if (rule.type === 'string' && typeof value !== 'string') {
                    errors.push(`${field} must be a string`);
                }
                
                if (rule.type === 'object' && typeof value !== 'object') {
                    errors.push(`${field} must be an object`);
                }
                
                if (rule.minLength && value.length < rule.minLength) {
                    errors.push(`${field} must be at least ${rule.minLength} characters long`);
                }
                
                if (rule.enum && !rule.enum.includes(value)) {
                    errors.push(`${field} must be one of: ${rule.enum.join(', ')}`);
                }
            }
        }
        
        if (errors.length > 0) {
            return res.status(400).json({
                error: 'Validation failed',
                details: errors
            });
        }
        
        next();
    };
};

const validateBulkParams = (rules) => {
    return (req, res, next) => {
        const errors = [];
        
        for (const [field, rule] of Object.entries(rules)) {
            const value = req.params[field];
            
            if (rule.required && !value) {
                errors.push(`${field} parameter is required`);
            }
        }
        
        if (errors.length > 0) {
            return res.status(400).json({
                error: 'Parameter validation failed',
                details: errors
            });
        }
        
        next();
    };
};

module.exports = {
    validateLoan,
    validateUser,
    validateRefinance,
    sanitizeBody,
    sanitizeInput,
    validateBulkBody,
    validateBulkParams
};