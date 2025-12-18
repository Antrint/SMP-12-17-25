/**
 * Enhanced Validation Middleware - Week 3 Task 1
 * 
 * Provides comprehensive input validation, sanitization, and error handling
 */

const { validationResult, body, param, query } = require('express-validator');
const { ValidationError } = require('../utils/errors');

class ValidationMiddleware {
    /**
     * Standard validation error handler
     */
    static handleValidationErrors(req, res, next) {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            const errorMessages = errors.array().map(err => `${err.param}: ${err.msg}`);
            throw new ValidationError(`Validation failed: ${errorMessages.join(', ')}`);
        }
        next();
    }

    /**
     * Loan validation rules
     */
    static validateLoanCreation() {
        return [
            body('loanNumber')
                .trim()
                .notEmpty().withMessage('Loan number is required')
                .matches(/^[A-Z0-9-]+$/).withMessage('Loan number must contain only letters, numbers, and hyphens')
                .isLength({ min: 3, max: 50 }).withMessage('Loan number must be between 3 and 50 characters'),
            
            body('loanAmount')
                .notEmpty().withMessage('Loan amount is required')
                .isFloat({ min: 0, max: 1000000 }).withMessage('Loan amount must be between 0 and 1,000,000')
                .toFloat(),
            
            body('firstName')
                .trim()
                .notEmpty().withMessage('First name is required')
                .matches(/^[a-zA-Z\s'-]+$/).withMessage('First name contains invalid characters')
                .isLength({ min: 1, max: 100 }).withMessage('First name must be between 1 and 100 characters'),
            
            body('lastName')
                .trim()
                .notEmpty().withMessage('Last name is required')
                .matches(/^[a-zA-Z\s'-]+$/).withMessage('Last name contains invalid characters')
                .isLength({ min: 1, max: 100 }).withMessage('Last name must be between 1 and 100 characters'),
            
            body('email')
                .optional()
                .trim()
                .isEmail().withMessage('Invalid email format')
                .normalizeEmail(),
            
            body('phone')
                .optional()
                .trim()
                .matches(/^[\d\s\-\(\)\+]+$/).withMessage('Invalid phone format')
                .isLength({ min: 10, max: 20 }).withMessage('Phone must be between 10 and 20 digits')
                .customSanitizer(value => value ? value.replace(/[^\d]/g, '') : null),
            
            body('loanDate')
                .notEmpty().withMessage('Loan date is required')
                .isISO8601().withMessage('Invalid date format')
                .custom(value => {
                    const date = new Date(value);
                    const minDate = new Date();
                    minDate.setFullYear(minDate.getFullYear() - 10);
                    const maxDate = new Date();
                    maxDate.setDate(maxDate.getDate() + 30);
                    
                    if (date < minDate || date > maxDate) {
                        throw new Error('Loan date must be within the last 10 years and next 30 days');
                    }
                    return true;
                }),
            
            body('state')
                .trim()
                .notEmpty().withMessage('State is required')
                .isIn(['CO', 'IL', 'TN', 'OH', 'KY']).withMessage('Invalid state'),
            
            body('additionalChargeType')
                .optional()
                .trim()
                .isIn(['CSO', 'CAB', 'OTHER', null]).withMessage('Invalid additional charge type'),
            
            body('additionalCharge')
                .optional()
                .isFloat({ min: 0, max: 10000 }).withMessage('Additional charge must be between 0 and 10,000')
                .toFloat(),
            
            this.handleValidationErrors
        ];
    }

    /**
     * Loan update validation rules
     */
    static validateLoanUpdate() {
        return [
            param('id')
                .notEmpty().withMessage('Loan ID is required')
                .isInt().withMessage('Invalid loan ID format'),
            
            body('loanAmount')
                .optional()
                .isFloat({ min: 0, max: 1000000 }).withMessage('Loan amount must be between 0 and 1,000,000')
                .toFloat(),
            
            body('firstName')
                .optional()
                .trim()
                .matches(/^[a-zA-Z\s'-]+$/).withMessage('First name contains invalid characters')
                .isLength({ min: 1, max: 100 }).withMessage('First name must be between 1 and 100 characters'),
            
            body('lastName')
                .optional()
                .trim()
                .matches(/^[a-zA-Z\s'-]+$/).withMessage('Last name contains invalid characters')
                .isLength({ min: 1, max: 100 }).withMessage('Last name must be between 1 and 100 characters'),
            
            body('email')
                .optional()
                .trim()
                .isEmail().withMessage('Invalid email format')
                .normalizeEmail(),
            
            body('phone')
                .optional()
                .trim()
                .matches(/^[\d\s\-\(\)\+]+$/).withMessage('Invalid phone format')
                .customSanitizer(value => value ? value.replace(/[^\d]/g, '') : null),
            
            this.handleValidationErrors
        ];
    }

    /**
     * User validation rules
     */
    static validateUserCreation() {
        return [
            body('username')
                .trim()
                .notEmpty().withMessage('Username is required')
                .matches(/^[a-zA-Z0-9_-]+$/).withMessage('Username can only contain letters, numbers, underscores, and hyphens')
                .isLength({ min: 3, max: 50 }).withMessage('Username must be between 3 and 50 characters')
                .toLowerCase(),
            
            body('password')
                .notEmpty().withMessage('Password is required')
                .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
                .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/)
                .withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
            
            body('email')
                .trim()
                .notEmpty().withMessage('Email is required')
                .isEmail().withMessage('Invalid email format')
                .normalizeEmail(),
            
            body('role')
                .trim()
                .notEmpty().withMessage('Role is required')
                .isIn(['admin', 'manager', 'user']).withMessage('Invalid role')
                .toLowerCase(),
            
            this.handleValidationErrors
        ];
    }

    /**
     * Query parameter validation
     */
    static validatePagination() {
        return [
            query('page')
                .optional()
                .isInt({ min: 1 }).withMessage('Page must be a positive integer')
                .toInt(),
            
            query('limit')
                .optional()
                .isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
                .toInt(),
            
            query('sort')
                .optional()
                .matches(/^[a-zA-Z_]+(:(asc|desc))?$/).withMessage('Invalid sort format'),
            
            this.handleValidationErrors
        ];
    }

    /**
     * Date range validation
     */
    static validateDateRange() {
        return [
            query('startDate')
                .optional()
                .isISO8601().withMessage('Invalid start date format'),
            
            query('endDate')
                .optional()
                .isISO8601().withMessage('Invalid end date format')
                .custom((value, { req }) => {
                    if (req.query.startDate && value) {
                        const start = new Date(req.query.startDate);
                        const end = new Date(value);
                        if (end < start) {
                            throw new Error('End date must be after start date');
                        }
                    }
                    return true;
                }),
            
            this.handleValidationErrors
        ];
    }

    /**
     * State-specific validation
     */
    static validateStateSpecific(state) {
        const validators = [];
        
        switch (state) {
            case 'IL':
                validators.push(
                    body('il_interest_rate')
                        .optional()
                        .isFloat({ min: 0, max: 1 }).withMessage('Interest rate must be between 0 and 1')
                        .toFloat(),
                    body('il_admin_fee')
                        .optional()
                        .isFloat({ min: 0, max: 1000 }).withMessage('Admin fee must be between 0 and 1000')
                        .toFloat()
                );
                break;
            
            case 'TN':
                validators.push(
                    body('tn_interest_rate')
                        .optional()
                        .isFloat({ min: 0, max: 1 }).withMessage('Interest rate must be between 0 and 1')
                        .toFloat(),
                    body('tn_annual_fee_rate')
                        .optional()
                        .isFloat({ min: 0, max: 1 }).withMessage('Annual fee rate must be between 0 and 1')
                        .toFloat()
                );
                break;
            
            case 'OH':
                validators.push(
                    body('oh_annual_interest_rate')
                        .optional()
                        .isFloat({ min: 0, max: 1 }).withMessage('Annual interest rate must be between 0 and 1')
                        .toFloat(),
                    body('oh_processing_fee')
                        .optional()
                        .isFloat({ min: 0, max: 1000 }).withMessage('Processing fee must be between 0 and 1000')
                        .toFloat()
                );
                break;
        }
        
        validators.push(this.handleValidationErrors);
        return validators;
    }

    /**
     * Custom async validation for unique fields
     */
    static checkUnique(model, field, excludeId = null) {
        return body(field).custom(async (value, { req }) => {
            const existing = await model.findOne({ [field]: value });
            if (existing && (!excludeId || existing.id !== excludeId)) {
                throw new Error(`${field} already exists`);
            }
            return true;
        });
    }
}

module.exports = ValidationMiddleware;
