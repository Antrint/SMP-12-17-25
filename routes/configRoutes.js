const express = require('express');
const router = express.Router();
const LoanConfigModel = require('../models/loanConfig');
const AuditLogModel = require('../models/auditLog');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { sanitizeBody } = require('../middleware/validation');
const { asyncHandler } = require('../utils/errors');
const { NotFoundError, ValidationError } = require('../utils/errors');

// Get all loan configurations
router.get('/loan-configs', requireAuth, asyncHandler(async (req, res) => {
    const configs = await LoanConfigModel.findAll();
    res.json(configs);
}));

// Get specific state configuration
router.get('/loan-configs/:state', requireAuth, asyncHandler(async (req, res) => {
    const stateCode = req.params.state.toUpperCase();
    
    const config = await LoanConfigModel.findByState(stateCode);
    if (!config) {
        throw new NotFoundError('Configuration');
    }
    
    res.json(config);
}));

// Update state configuration (admin only)
router.put('/loan-configs/:state', requireAdmin, sanitizeBody, asyncHandler(async (req, res) => {
    const stateCode = req.params.state.toUpperCase();
    const configData = req.body;
    
    // Validate required fields
    if (!configData.calc_method) {
        throw new ValidationError('Calculation method is required');
    }
    
    // Validate state code
    const validStates = ['CO', 'IL', 'TN', 'OH'];
    if (!validStates.includes(stateCode)) {
        throw new ValidationError('Invalid state code');
    }
    
    // Validate numeric fields
    const numericFields = ['default_interest_rate', 'admin_fee_amount', 'annual_fee_rate', 'max_term_months', 'min_return_percentage'];
    for (const field of numericFields) {
        if (configData[field] !== undefined && configData[field] !== null) {
            const value = parseFloat(configData[field]);
            if (isNaN(value) || value < 0) {
                throw new ValidationError(`${field} must be a non-negative number`);
            }
            configData[field] = value;
        }
    }
    
    // Get old values for audit log
    const oldConfig = await LoanConfigModel.findByState(stateCode);
    
    // Update configuration
    await LoanConfigModel.update(stateCode, configData);
    
    // Create detailed audit log
    const changes = [];
    for (const [key, newValue] of Object.entries(configData)) {
        if (oldConfig && oldConfig[key] !== newValue) {
            changes.push({
                field: key,
                oldValue: oldConfig[key]?.toString() || null,
                newValue: newValue?.toString() || null
            });
        }
    }
    
    if (changes.length > 0) {
        await AuditLogModel.logFieldChanges('loan_configs', stateCode, 'UPDATE', changes, req.session.userId);
    }
    
    res.json({ success: true, message: 'Loan configuration updated successfully' });
}));

// Get supported states
router.get('/states', requireAuth, asyncHandler(async (req, res) => {
    const states = [
        { code: 'CO', name: 'Colorado' },
        { code: 'IL', name: 'Illinois' },
        { code: 'TN', name: 'Tennessee' },
        { code: 'OH', name: 'Ohio' }
    ];
    res.json(states);
}));

module.exports = router;