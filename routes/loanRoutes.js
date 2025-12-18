const express = require('express');
const router = express.Router();
const { dbAsync } = require('../db');
const LoanModel = require('../models/loan');
const LoanConfigModel = require('../models/loanConfig');
const TransactionModel = require('../models/transaction');
const AuditLogModel = require('../models/auditLog');
const LoanCalculationService = require('../services/loanCalculationService');
const RefinanceService = require('../services/refinanceService');
const CsvImportService = require('../services/csvImportService');
const ValidationMiddleware = require('../middleware/validationMiddleware');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { attachUserScope, hasStateAccess } = require('../middleware/userScope');
const cacheService = require('../services/cacheService');
const { validateLoan, validateRefinance, sanitizeBody } = require('../middleware/validation');
const { importLimiter } = require('../middleware/rateLimiter');
const { asyncHandler } = require('../utils/errors');
const { NotFoundError, BusinessLogicError, AuthorizationError } = require('../utils/errors');
const { processStateParameters } = require('../utils/stateAdminFeeHandler');

// IL-like states (use IL parameter format) - IN removed, uses OH-style
const IL_LIKE_STATES = ['IL', 'AL', 'AK', 'AZ', 'AR', 'CA', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IA', 'KS', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'];

/**
 * Apply state parameters to a loan object for backward compatibility
 * Converts new stateParameters format to legacy field names
 */
function applyStateParamsToLoan(loan, params) {
    if (!params || Object.keys(params).length === 0) return;

    if (IL_LIKE_STATES.includes(loan.state)) {
        if (params.interest_rate !== undefined) loan.il_interest_rate = params.interest_rate;
        if (params.admin_fee !== undefined) loan.il_admin_fee = params.admin_fee;
        if (params.use_simple_interest !== undefined) loan.il_use_simple_interest = params.use_simple_interest === true ? 1 : 0;
        if (params.simple_interest_rate !== undefined) loan.il_simple_interest_rate = params.simple_interest_rate;
        if (params.use_annual_compound !== undefined) loan.il_use_annual_compound = params.use_annual_compound === true ? 1 : 0;
        if (params.annual_compound_rate !== undefined) loan.il_annual_compound_rate = params.annual_compound_rate;
    }

    // Tennessee parameters
    if (params.interest_rate !== undefined && loan.state === 'TN') loan.tn_interest_rate = params.interest_rate;
    if (params.annual_fee_rate !== undefined) loan.tn_annual_fee_rate = params.annual_fee_rate;

    // Ohio parameters
    if (params.annual_interest_rate !== undefined) loan.oh_annual_interest_rate = params.annual_interest_rate;
    if (params.processing_fee !== undefined) loan.oh_processing_fee = params.processing_fee;
    if (params.use_six_month_periods !== undefined) loan.oh_use_six_month_periods = params.use_six_month_periods === true ? 1 : 0;
    if (params.six_month_interest_rate !== undefined) loan.oh_six_month_interest_rate = params.six_month_interest_rate;

    // Kentucky parameters
    if (params.annual_interest_rate !== undefined && loan.state === 'KY') loan.ky_annual_interest_rate = params.annual_interest_rate;
    if (params.processing_fee !== undefined && loan.state === 'KY') loan.ky_processing_fee = params.processing_fee;

    // Indiana parameters - uses OH-style with IN-specific fields
    if (loan.state === 'IN') {
        if (params.annual_interest_rate !== undefined) loan.in_annual_interest_rate = params.annual_interest_rate;
        if (params.in_annual_interest_rate !== undefined) loan.in_annual_interest_rate = params.in_annual_interest_rate;
        if (params.processing_fee !== undefined) loan.in_processing_fee = params.processing_fee;
        if (params.in_processing_fee !== undefined) loan.in_processing_fee = params.in_processing_fee;
        // Also set oh_ fields for UI compatibility
        if (params.annual_interest_rate !== undefined) loan.oh_annual_interest_rate = params.annual_interest_rate;
        if (params.processing_fee !== undefined) loan.oh_processing_fee = params.processing_fee;
    }

    loan.stateParameters = params;
}

/**
 * Fetch all state parameters for a list of loan IDs in a single query
 * Returns a Map of loanId -> { paramName: paramValue, ... }
 */
async function fetchBulkStateParameters(loanIds) {
    if (!loanIds || loanIds.length === 0) return new Map();

    const placeholders = loanIds.map(() => '?').join(',');
    const rows = await dbAsync.all(
        `SELECT loan_id, parameter_name, parameter_value, parameter_type
         FROM loan_state_parameters
         WHERE loan_id IN (${placeholders})`,
        loanIds
    );

    const paramsByLoan = new Map();
    for (const row of rows) {
        if (!paramsByLoan.has(row.loan_id)) {
            paramsByLoan.set(row.loan_id, {});
        }
        let value = row.parameter_value;
        if (row.parameter_type === 'number') {
            value = parseFloat(value);
        } else if (row.parameter_type === 'boolean') {
            value = value === 'true';
        }
        paramsByLoan.get(row.loan_id)[row.parameter_name] = value;
    }
    return paramsByLoan;
}

// Get all loans (deprecated - use /paginated for better performance)
router.get('/', requireAuth, attachUserScope, asyncHandler(async (req, res) => {
    // Pass user scope to filter loans based on state permissions
    // includeParams: true fetches state parameters in single query via GROUP_CONCAT
    const options = { ...req.query, scope: req.userScope, includeParams: true };
    const loans = await LoanModel.findAll(options);

    // Apply legacy field names for backward compatibility with frontend
    for (const loan of loans) {
        if (loan.stateParameters) {
            applyStateParamsToLoan(loan, loan.stateParameters);
        }
    }

    res.json(loans);
}));

// Get paginated loans
router.get('/paginated', requireAuth, attachUserScope, asyncHandler(async (req, res) => {
    // Pass user scope to filter loans based on state permissions
    const options = { ...req.query, scope: req.userScope };
    const result = await LoanModel.findAllPaginated(options);
    res.json(result);
}));

// Get specific loan
router.get('/:id', requireAuth, attachUserScope, asyncHandler(async (req, res) => {
    const loan = await LoanModel.findByIdWithParameters(req.params.id);
    if (!loan) {
        throw new NotFoundError('Loan');
    }

    // Check if user has access to this loan's state
    if (!req.userScope.hasFullAccess && !hasStateAccess(req.userScope, loan.state)) {
        throw new AuthorizationError('You do not have permission to view this loan');
    }
    
    // Debug: Log state parameters for AZ loan
    if (loan.state === 'AZ' && req.params.id === 'loan_1757347381862_c86vkx9cd') {
        console.log('🔍 BACKEND GET: Loading AZ loan 24AZ.501:', {
            loanId: req.params.id,
            state: loan.state,
            hasStateParameters: !!loan.stateParameters,
            stateParameters: loan.stateParameters
        });
    }
    
    // Convert state parameters back to old column format for backward compatibility
    if (loan.stateParameters) {
        const params = loan.stateParameters;
        
        // IL-like states (use IL parameter format) - IN removed, uses OH-style calculation
        const ilLikeStates = ['IL', 'AL', 'AK', 'AZ', 'AR', 'CA', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IA', 'KS', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'];
        
        if (ilLikeStates.includes(loan.state)) {
            // Debug: Log conversion for AZ loan
            if (loan.state === 'AZ' && req.params.id === 'loan_1757347381862_c86vkx9cd') {
                console.log('🔍 BACKEND GET: Converting AZ parameters:', {
                    params: params,
                    interest_rate: params.interest_rate,
                    admin_fee: params.admin_fee
                });
            }
            
            // Illinois-style parameters for all IL-like states
            if (params.interest_rate !== undefined) loan.il_interest_rate = params.interest_rate;
            if (params.admin_fee !== undefined) loan.il_admin_fee = params.admin_fee;
            if (params.use_simple_interest !== undefined) loan.il_use_simple_interest = params.use_simple_interest === true ? 1 : 0;
            if (params.simple_interest_rate !== undefined) loan.il_simple_interest_rate = params.simple_interest_rate;
            if (params.use_annual_compound !== undefined) loan.il_use_annual_compound = params.use_annual_compound === true ? 1 : 0;
            if (params.annual_compound_rate !== undefined) loan.il_annual_compound_rate = params.annual_compound_rate;
            
            // Debug: Log final conversion result for AZ loan
            if (loan.state === 'AZ' && req.params.id === 'loan_1757347381862_c86vkx9cd') {
                console.log('🔍 BACKEND GET: Final AZ loan after conversion:', {
                    il_interest_rate: loan.il_interest_rate,
                    il_admin_fee: loan.il_admin_fee,
                    state: loan.state
                });
            }
        }
        
        // Tennessee parameters
        if (params.interest_rate !== undefined && loan.state === 'TN') loan.tn_interest_rate = params.interest_rate;
        if (params.annual_fee_rate !== undefined) loan.tn_annual_fee_rate = params.annual_fee_rate;
        
        // Ohio parameters
        if (params.annual_interest_rate !== undefined) loan.oh_annual_interest_rate = params.annual_interest_rate;
        if (params.processing_fee !== undefined) loan.oh_processing_fee = params.processing_fee;
        if (params.use_six_month_periods !== undefined) loan.oh_use_six_month_periods = params.use_six_month_periods === true ? 1 : 0;
        if (params.six_month_interest_rate !== undefined) loan.oh_six_month_interest_rate = params.six_month_interest_rate;
        
        // Kentucky parameters
        if (params.annual_interest_rate !== undefined && loan.state === 'KY') loan.ky_annual_interest_rate = params.annual_interest_rate;
        if (params.processing_fee !== undefined && loan.state === 'KY') loan.ky_processing_fee = params.processing_fee;

        // Indiana parameters - uses OH-style with IN-specific fields
        if (loan.state === 'IN') {
            if (params.annual_interest_rate !== undefined) loan.in_annual_interest_rate = params.annual_interest_rate;
            if (params.in_annual_interest_rate !== undefined) loan.in_annual_interest_rate = params.in_annual_interest_rate;
            if (params.processing_fee !== undefined) loan.in_processing_fee = params.processing_fee;
            if (params.in_processing_fee !== undefined) loan.in_processing_fee = params.in_processing_fee;
            // Also set oh_ fields for UI compatibility
            if (params.annual_interest_rate !== undefined) loan.oh_annual_interest_rate = params.annual_interest_rate;
            if (params.processing_fee !== undefined) loan.oh_processing_fee = params.processing_fee;
        }

        // Remove the stateParameters from response to maintain compatibility
        delete loan.stateParameters;
    }
    
    res.json(loan);
}));

// Create new loan
router.post('/', requireAuth, attachUserScope, sanitizeBody, validateLoan(), asyncHandler(async (req, res) => {
    const loanData = { ...req.body };
    const userId = req.session.userId;

    // Check if user has permission to create loans for this state
    if (!req.userScope.hasFullAccess && !hasStateAccess(req.userScope, loanData.state)) {
        throw new AuthorizationError(`You do not have permission to create loans for state: ${loanData.state}`);
    }

    // Convert old column format to state parameters for backward compatibility
    // This ensures OH processing fees and other state-specific parameters are properly stored
    const stateParameters = {};
    
    // IL-like states that use IL parameter format (IN removed - uses OH-style calculation)
    const ilLikeStates = ['IL', 'AL', 'AK', 'AZ', 'AR', 'CA', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IA', 'KS', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'];
    
    // FIXED: Only convert parameters for the current loan's state to prevent overwrites
    if (ilLikeStates.includes(loanData.state)) {
        // Convert Illinois-style parameters for all IL-like states
        if (loanData.il_interest_rate !== undefined) {
            stateParameters.interest_rate = loanData.il_interest_rate;
            delete loanData.il_interest_rate;
        }
        if (loanData.il_admin_fee !== undefined) {
            stateParameters.admin_fee = loanData.il_admin_fee;
            delete loanData.il_admin_fee;
        }
        if (loanData.il_use_simple_interest !== undefined) {
            stateParameters.use_simple_interest = loanData.il_use_simple_interest === 1;
            delete loanData.il_use_simple_interest;
        }
        if (loanData.il_simple_interest_rate !== undefined) {
            stateParameters.simple_interest_rate = loanData.il_simple_interest_rate;
            delete loanData.il_simple_interest_rate;
        }
        if (loanData.il_use_annual_compound !== undefined) {
            stateParameters.use_annual_compound = loanData.il_use_annual_compound === 1;
            delete loanData.il_use_annual_compound;
        }
        if (loanData.il_annual_compound_rate !== undefined) {
            stateParameters.annual_compound_rate = loanData.il_annual_compound_rate;
            delete loanData.il_annual_compound_rate;
        }
    }
    
    if (loanData.state === 'TN') {
        // Convert Tennessee parameters  
        if (loanData.tn_interest_rate !== undefined) {
            stateParameters.interest_rate = loanData.tn_interest_rate;
            delete loanData.tn_interest_rate;
        }
        if (loanData.tn_annual_fee_rate !== undefined) {
            stateParameters.annual_fee_rate = loanData.tn_annual_fee_rate;
            delete loanData.tn_annual_fee_rate;
        }
    }
    
    if (loanData.state === 'OH') {
        // Convert Ohio parameters - CRITICAL FIX for OH processing fee issue
        if (loanData.oh_annual_interest_rate !== undefined) {
            stateParameters.annual_interest_rate = loanData.oh_annual_interest_rate;
            delete loanData.oh_annual_interest_rate;
        }
        if (loanData.oh_processing_fee !== undefined) {
            stateParameters.processing_fee = loanData.oh_processing_fee;
            delete loanData.oh_processing_fee;
        }
        if (loanData.oh_use_six_month_periods !== undefined) {
            stateParameters.use_six_month_periods = loanData.oh_use_six_month_periods === 1;
            delete loanData.oh_use_six_month_periods;
        }
        if (loanData.oh_six_month_interest_rate !== undefined) {
            stateParameters.six_month_interest_rate = loanData.oh_six_month_interest_rate;
            delete loanData.oh_six_month_interest_rate;
        }
    }
    
    if (loanData.state === 'KY') {
        // Convert Kentucky parameters
        if (loanData.ky_annual_interest_rate !== undefined) {
            stateParameters.annual_interest_rate = loanData.ky_annual_interest_rate;
            delete loanData.ky_annual_interest_rate;
        }
        if (loanData.ky_processing_fee !== undefined) {
            stateParameters.processing_fee = loanData.ky_processing_fee;
            delete loanData.ky_processing_fee;
        }
    }

    if (loanData.state === 'IN') {
        // Convert Indiana parameters - uses OH-style calculation with 39% annual, $100 processing fee
        if (loanData.in_annual_interest_rate !== undefined) {
            stateParameters.annual_interest_rate = loanData.in_annual_interest_rate;
            stateParameters.in_annual_interest_rate = loanData.in_annual_interest_rate;
            delete loanData.in_annual_interest_rate;
        } else {
            // Default to 39% if not specified
            stateParameters.annual_interest_rate = 0.39;
            stateParameters.in_annual_interest_rate = 0.39;
        }
        if (loanData.in_processing_fee !== undefined) {
            stateParameters.processing_fee = loanData.in_processing_fee;
            stateParameters.in_processing_fee = loanData.in_processing_fee;
            delete loanData.in_processing_fee;
        } else {
            // Default to $100 if not specified
            stateParameters.processing_fee = 100;
            stateParameters.in_processing_fee = 100;
        }
        // Also handle if it's passed as oh_processing_fee from UI
        if (loanData.oh_processing_fee !== undefined) {
            stateParameters.processing_fee = loanData.oh_processing_fee;
            stateParameters.in_processing_fee = loanData.oh_processing_fee;
            delete loanData.oh_processing_fee;
        }
        if (loanData.oh_annual_interest_rate !== undefined) {
            stateParameters.annual_interest_rate = loanData.oh_annual_interest_rate;
            stateParameters.in_annual_interest_rate = loanData.oh_annual_interest_rate;
            delete loanData.oh_annual_interest_rate;
        }
        console.log(`🔥 SERVER: IN Loan parameters set:`, stateParameters);
    }

    // Process parameters for states using IL calculation system (MI, TX, WI, etc.)
    processStateParameters(loanData, stateParameters);

    // Add state parameters to loan data if any were converted
    if (Object.keys(stateParameters).length > 0) {
        loanData.stateParameters = stateParameters;
        console.log(`🔥 SERVER: Creating new ${loanData.state} loan with state parameters:`, stateParameters);
    } else {
        console.log(`🔥 SERVER: Creating new ${loanData.state} loan with NO state parameters`);
    }

    // Additional debug for OH loans
    if (loanData.state === 'OH') {
        console.log('🔥 SERVER: OH Loan creation debug:', {
            originalData: {
                oh_processing_fee: req.body.oh_processing_fee,
                oh_annual_interest_rate: req.body.oh_annual_interest_rate
            },
            convertedParameters: stateParameters,
            finalLoanData: {
                stateParameters: loanData.stateParameters,
                hasOhFields: Object.keys(loanData).filter(k => k.startsWith('oh_')).length > 0
            }
        });
    }
    
    // Create loan
    const result = await LoanModel.create(loanData, userId);
    
    // Create audit log
    await AuditLogModel.create({
        table_name: 'loans',
        record_id: result.id,
        action: 'INSERT',
        changed_by: userId
    });
    
    // Create initial transaction if loan has fees
    const loanConfig = await LoanConfigModel.findByState(loanData.state);
    if (loanConfig && loanConfig.admin_fee_amount > 0) {
        await TransactionModel.create({
            loan_id: result.id,
            type: 'fee',
            amount: loanConfig.admin_fee_amount,
            transaction_date: loanData.loanDate,
            description: `${loanData.state} Admin Fee`,
            created_by: userId
        });
    }
    
    if (loanData.state === 'CO' && parseFloat(loanData.additionalCharge) > 0) {
        await TransactionModel.create({
            loan_id: result.id,
            type: 'fee',
            amount: parseFloat(loanData.additionalCharge),
            transaction_date: loanData.loanDate,
            description: loanData.additionalChargeType || 'Additional Charge',
            created_by: userId
        });
    }
    
    res.status(201).json({ 
        success: true, 
        id: result.id, 
        message: "Loan created successfully" 
    });
}));

// Update loan
router.put('/:id', requireAuth, attachUserScope, sanitizeBody, validateLoan({ isUpdate: true }), asyncHandler(async (req, res) => {
    const loanId = req.params.id;
    const userId = req.session.userId;

    // Check if loan exists
    const existingLoan = await LoanModel.findById(loanId);
    if (!existingLoan) {
        throw new NotFoundError('Loan');
    }

    // Check if user has permission to update this loan (based on the loan's current state)
    if (!req.userScope.hasFullAccess && !hasStateAccess(req.userScope, existingLoan.state)) {
        throw new AuthorizationError('You do not have permission to update this loan');
    }

    // If changing state, check permission for the new state as well
    const loanData = { ...req.body };
    if (loanData.state && loanData.state !== existingLoan.state) {
        if (!req.userScope.hasFullAccess && !hasStateAccess(req.userScope, loanData.state)) {
            throw new AuthorizationError(`You do not have permission to change this loan to state: ${loanData.state}`);
        }
    }

    // Convert old column format to state parameters for backward compatibility
    // Note: loanData was already defined above for state change check
    const stateParameters = {};

    // IL-like states that use IL parameter format (IN removed - uses OH-style calculation)
    const ilLikeStates = ['IL', 'AL', 'AK', 'AZ', 'AR', 'CA', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IA', 'KS', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'];
    
    // FIXED: Only convert parameters for the current loan's state to prevent overwrites
    if (ilLikeStates.includes(loanData.state)) {
        // Convert Illinois-style parameters for all IL-like states
        if (loanData.il_interest_rate !== undefined) {
            stateParameters.interest_rate = loanData.il_interest_rate;
            delete loanData.il_interest_rate;
        }
        if (loanData.il_admin_fee !== undefined) {
            stateParameters.admin_fee = loanData.il_admin_fee;
            delete loanData.il_admin_fee;
        }
        if (loanData.il_use_simple_interest !== undefined) {
            stateParameters.use_simple_interest = loanData.il_use_simple_interest === 1;
            delete loanData.il_use_simple_interest;
        }
        if (loanData.il_simple_interest_rate !== undefined) {
            stateParameters.simple_interest_rate = loanData.il_simple_interest_rate;
            delete loanData.il_simple_interest_rate;
        }
        if (loanData.il_use_annual_compound !== undefined) {
            stateParameters.use_annual_compound = loanData.il_use_annual_compound === 1;
            delete loanData.il_use_annual_compound;
        }
        if (loanData.il_annual_compound_rate !== undefined) {
            stateParameters.annual_compound_rate = loanData.il_annual_compound_rate;
            delete loanData.il_annual_compound_rate;
        }
    }
    
    if (loanData.state === 'TN') {
        // Convert Tennessee parameters  
        if (loanData.tn_interest_rate !== undefined) {
            stateParameters.interest_rate = loanData.tn_interest_rate;
            delete loanData.tn_interest_rate;
        }
        if (loanData.tn_annual_fee_rate !== undefined) {
            stateParameters.annual_fee_rate = loanData.tn_annual_fee_rate;
            delete loanData.tn_annual_fee_rate;
        }
    }
    
    if (loanData.state === 'OH') {
        // Convert Ohio parameters
        if (loanData.oh_annual_interest_rate !== undefined) {
            stateParameters.annual_interest_rate = loanData.oh_annual_interest_rate;
            delete loanData.oh_annual_interest_rate;
        }
        if (loanData.oh_processing_fee !== undefined) {
            stateParameters.processing_fee = loanData.oh_processing_fee;
            delete loanData.oh_processing_fee;
        }
        if (loanData.oh_use_six_month_periods !== undefined) {
            stateParameters.use_six_month_periods = loanData.oh_use_six_month_periods === 1;
            delete loanData.oh_use_six_month_periods;
        }
        if (loanData.oh_six_month_interest_rate !== undefined) {
            stateParameters.six_month_interest_rate = loanData.oh_six_month_interest_rate;
            delete loanData.oh_six_month_interest_rate;
        }
    }
    
    if (loanData.state === 'KY') {
        // Convert Kentucky parameters
        if (loanData.ky_annual_interest_rate !== undefined) {
            stateParameters.annual_interest_rate = loanData.ky_annual_interest_rate;
            delete loanData.ky_annual_interest_rate;
        }
        if (loanData.ky_processing_fee !== undefined) {
            stateParameters.processing_fee = loanData.ky_processing_fee;
            delete loanData.ky_processing_fee;
        }
    }

    if (loanData.state === 'IN') {
        // Convert Indiana parameters - uses OH-style calculation with 39% annual, $100 processing fee
        if (loanData.in_annual_interest_rate !== undefined) {
            stateParameters.annual_interest_rate = loanData.in_annual_interest_rate;
            stateParameters.in_annual_interest_rate = loanData.in_annual_interest_rate;
            delete loanData.in_annual_interest_rate;
        }
        if (loanData.in_processing_fee !== undefined) {
            stateParameters.processing_fee = loanData.in_processing_fee;
            stateParameters.in_processing_fee = loanData.in_processing_fee;
            delete loanData.in_processing_fee;
        }
        // Also handle if it's passed as oh_processing_fee from UI
        if (loanData.oh_processing_fee !== undefined) {
            stateParameters.processing_fee = loanData.oh_processing_fee;
            stateParameters.in_processing_fee = loanData.oh_processing_fee;
            delete loanData.oh_processing_fee;
        }
        if (loanData.oh_annual_interest_rate !== undefined) {
            stateParameters.annual_interest_rate = loanData.oh_annual_interest_rate;
            stateParameters.in_annual_interest_rate = loanData.oh_annual_interest_rate;
            delete loanData.oh_annual_interest_rate;
        }
        console.log(`🔥 SERVER: IN Loan update - parameters set:`, stateParameters);
    }

    // Process parameters for states using IL calculation system (MI, TX, WI, etc.)
    processStateParameters(loanData, stateParameters);

    // Add state parameters to loan data if any were converted
    if (Object.keys(stateParameters).length > 0) {
        loanData.stateParameters = stateParameters;
    }
    // Update loan
    const result = await LoanModel.update(loanId, loanData, userId);
    
    if (result.changes === 0) {
        return res.json({ success: true, message: "No changes made" });
    }
    
    // Create audit log
    await AuditLogModel.create({
        table_name: 'loans',
        record_id: loanId,
        action: 'UPDATE',
        changed_by: userId
    });
    
    // If loan is marked as paid, create payment transaction
    if (req.body.isPaid && !existingLoan.isPaid && req.body.actualPayoffReceived) {
        await TransactionModel.create({
            loan_id: loanId,
            type: 'payment',
            amount: parseFloat(req.body.actualPayoffReceived),
            transaction_date: req.body.datePaid,
            description: 'Loan paid off',
            created_by: userId
        });
    }
    
    res.json({ success: true, message: "Loan updated successfully" });
}));

// Delete loan
router.delete('/:id', requireAuth, attachUserScope, asyncHandler(async (req, res) => {
    const loanId = req.params.id;
    const userId = req.session.userId;

    const loan = await LoanModel.findById(loanId);
    if (!loan) {
        throw new NotFoundError('Loan');
    }

    // Check if user has permission to delete this loan (based on state)
    if (!req.userScope.hasFullAccess && !hasStateAccess(req.userScope, loan.state)) {
        throw new AuthorizationError('You do not have permission to delete this loan');
    }

    // Check if loan can be deleted (allow admin users to delete any loan)
    if ((loan.isPaid || loan.isRefinanced) && req.session.userRole !== 'admin') {
        throw new BusinessLogicError('Cannot delete a paid or refinanced loan');
    }
    
    await LoanModel.delete(loanId);
    
    // Create audit log
    await AuditLogModel.create({
        table_name: 'loans',
        record_id: loanId,
        action: 'DELETE',
        changed_by: userId
    });
    
    res.json({ success: true, message: "Loan deleted successfully" });
}));

// Calculate loan payoff
router.post('/:id/calculate-payoff', requireAuth, attachUserScope, asyncHandler(async (req, res) => {
    const loanId = req.params.id;
    const { payoffDate } = req.body;
    
    if (!payoffDate) {
        throw new ValidationError('Payoff date is required');
    }

    const loan = await LoanModel.findById(loanId);
    if (!loan) {
        throw new NotFoundError('Loan');
    }

    // Check if user has permission to calculate payoff for this loan
    if (!req.userScope.hasFullAccess && !hasStateAccess(req.userScope, loan.state)) {
        throw new AuthorizationError('You do not have permission to access this loan');
    }

    const payoffDetails = await LoanCalculationService.calculatePayoffWithDetails(loan, payoffDate);
    
    res.json({
        success: true,
        payoffAmount: payoffDetails.totalPayoff,
        principal: loan.loanAmount,
        state: loan.state,
        loanDate: loan.loanDate,
        payoffDate: payoffDate,
        breakdown: payoffDetails.breakdown,
        additionalCharges: payoffDetails.additionalCharges || 0,
        currentAdditionalCharge: payoffDetails.currentAdditionalCharge || 0,
        accumulatedAdditionalCharges: payoffDetails.accumulatedAdditionalCharges || 0
    });
}));

// Refinance loan
router.post('/refinance', requireAuth, attachUserScope, sanitizeBody, validateRefinance, asyncHandler(async (req, res) => {
    const { oldLoanId, newLoanState } = req.body;

    // Check if user has access to the old loan being refinanced
    if (oldLoanId) {
        const oldLoan = await LoanModel.findById(oldLoanId);
        if (oldLoan && !req.userScope.hasFullAccess && !hasStateAccess(req.userScope, oldLoan.state)) {
            throw new AuthorizationError('You do not have permission to refinance this loan');
        }
    }

    // Check if user has permission to create loans for the new state
    if (newLoanState && !req.userScope.hasFullAccess && !hasStateAccess(req.userScope, newLoanState)) {
        throw new AuthorizationError(`You do not have permission to create loans for state: ${newLoanState}`);
    }

    const result = await RefinanceService.refinanceLoan(req.body, req.session.userId);
    res.status(201).json(result);
}));

// Import loans with enhanced validation
router.post('/import', requireAuth, attachUserScope, importLimiter, asyncHandler(async (req, res) => {
    const { loans } = req.body;

    if (!Array.isArray(loans) || loans.length === 0) {
        throw new ValidationError('No loans data provided for import');
    }

    // Check if user has permission for all states being imported
    if (!req.userScope.hasFullAccess) {
        const statesInImport = [...new Set(loans.map(l => l.state).filter(Boolean))];
        const unauthorizedStates = statesInImport.filter(state => !hasStateAccess(req.userScope, state));
        if (unauthorizedStates.length > 0) {
            throw new AuthorizationError(`You do not have permission to import loans for states: ${unauthorizedStates.join(', ')}`);
        }
    }

    const csvImportService = new CsvImportService();
    const result = await csvImportService.validateAndImportCSV(loans, req.session.userId);

    res.json({
        message: 'Import process completed with detailed validation',
        ...result
    });
}));

// Get CSV import template
router.get('/import/template', requireAuth, asyncHandler(async (req, res) => {
    const csvImportService = new CsvImportService();
    const template = csvImportService.generateCSVTemplate();
    
    // Generate sample data
    const sampleData = {
        loanNumber: 'LOAN-001',
        borrowerName: 'John Doe',
        loanAmount: '5000.00',
        loanDate: '2024-01-15',
        state: 'CO',
        coAmount: '5000.00',
        ilAmount: '',
        tnAmount: '',
        ohAmount: '',
        isPaid: 'false',
        datePaid: '',
        actualPayoffReceived: '',
        isRefinanced: 'false',
        dateRefinanced: '',
        isDefaulted: 'false',
        isPartialDefaulted: 'false'
    };
    
    res.json({
        success: true,
        template: template,
        sampleData: sampleData,
        instructions: {
            requiredFields: ['loanNumber', 'borrowerName', 'loanAmount', 'loanDate', 'state'],
            validStates: ['CO', 'IL', 'TN', 'OH'],
            dateFormat: 'YYYY-MM-DD (e.g., 2024-01-15)',
            booleanFormat: 'true/false, 1/0, yes/no, y/n',
            notes: [
                'All monetary values should be numeric (commas and $ symbols will be removed)',
                'Dates can be in YYYY-MM-DD or MM/DD/YYYY format',
                'Boolean fields accept multiple formats: true/false, 1/0, yes/no, y/n',
                'State-specific amounts (coAmount, ilAmount, etc.) should match the state field',
                'Loan numbers must be unique and under 50 characters'
            ]
        }
    });
}));

// Get loan transactions
router.get('/:id/transactions', requireAuth, attachUserScope, asyncHandler(async (req, res) => {
    const loanId = req.params.id;

    const loan = await LoanModel.findById(loanId);
    if (!loan) {
        throw new NotFoundError('Loan');
    }

    // Check if user has permission to view this loan's transactions
    if (!req.userScope.hasFullAccess && !hasStateAccess(req.userScope, loan.state)) {
        throw new AuthorizationError('You do not have permission to access this loan');
    }

    const transactions = await TransactionModel.findByLoanId(loanId);
    res.json(transactions);
}));

// Get loan audit logs
router.get('/:id/audit-logs', requireAuth, attachUserScope, asyncHandler(async (req, res) => {
    const loanId = req.params.id;

    const loan = await LoanModel.findById(loanId);
    if (!loan) {
        throw new NotFoundError('Loan');
    }

    // Check if user has permission to view this loan's audit logs
    if (!req.userScope.hasFullAccess && !hasStateAccess(req.userScope, loan.state)) {
        throw new AuthorizationError('You do not have permission to access this loan');
    }

    const logs = await AuditLogModel.findByRecord('loans', loanId, { limit: 50 });
    res.json(logs);
}));

// Note: IL rates fix endpoint removed - was debugging tool that shouldn't be in production

// ============================================
// Admin: Revert Paid Loan to Active Status
// ============================================
router.post('/:id/revert-to-active', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
    console.log('REVERT ENDPOINT HIT - Loan ID:', req.params.id);
    const { id } = req.params;
    const userId = req.session.userId;

    // Get the loan first
    const loan = await LoanModel.findById(id);
    console.log('REVERT - Found loan:', loan ? `isPaid=${loan.isPaid}` : 'NOT FOUND');
    if (!loan) {
        throw new NotFoundError('Loan');
    }

    if (!loan.isPaid) {
        throw new BusinessLogicError('Loan is not marked as paid');
    }

    // Store previous values for audit
    const previousValues = {
        isPaid: loan.isPaid,
        datePaid: loan.datePaid,
        actualPayoffReceived: loan.actualPayoffReceived
    };

    // Revert to active - update only the paid-related fields using direct SQL
    await dbAsync.run(`
        UPDATE loans SET
            isPaid = 0,
            datePaid = NULL,
            actualPayoffReceived = NULL,
            lastModified = CURRENT_TIMESTAMP,
            modifiedBy = ?
        WHERE id = ?
    `, [userId, id]);

    // Log the action
    await AuditLogModel.create({
        tableName: 'loans',
        recordId: id,
        action: 'UPDATE',
        fieldName: 'isPaid,datePaid,actualPayoffReceived',
        oldValue: JSON.stringify(previousValues),
        newValue: JSON.stringify({ isPaid: 0, datePaid: null, actualPayoffReceived: null }),
        changedBy: userId
    });

    // Invalidate cache
    await cacheService.invalidateLoan(id);
    await cacheService.invalidateLoans();

    // Get updated loan
    const updatedLoan = await LoanModel.findById(id);

    res.json({
        success: true,
        message: `Loan ${loan.loanNumber} has been reverted to active status`,
        loan: updatedLoan
    });
}));

module.exports = router;