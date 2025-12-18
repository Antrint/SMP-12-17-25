const { dbAsync } = require('../db');
const { DatabaseError, NotFoundError } = require('../utils/errors');
const cacheService = require('../services/cacheService');
const BusinessRulesValidator = require('../services/BusinessRulesValidator');
const LoanConfigModel = require('./loanConfig');
const { buildStateFilter, hasStateAccess } = require('../middleware/userScope');

class LoanModel {
    static async findById(id) {
        try {
            // Try cache first
            const cacheKey = cacheService.keys.loan(id);
            const cached = await cacheService.get(cacheKey);
            if (cached) {
                return cached;
            }

            const loan = await dbAsync.get(
                "SELECT * FROM loans WHERE id = ?",
                [id]
            );
            
            // Cache the result
            if (loan) {
                await cacheService.set(cacheKey, loan, cacheService.ttl.medium);
            }
            
            return loan;
        } catch (error) {
            throw new DatabaseError('Failed to find loan', error);
        }
    }

    static async findByIdWithParameters(id) {
        try {
            const loan = await this.findById(id);
            if (!loan) {
                return null;
            }

            // Get state parameters
            const parameters = await dbAsync.all(
                "SELECT parameter_name, parameter_value, parameter_type FROM loan_state_parameters WHERE loan_id = ?",
                [id]
            );

            // Convert parameters to object
            const stateParameters = {};
            parameters.forEach(param => {
                let value = param.parameter_value;
                if (param.parameter_type === 'number') {
                    value = parseFloat(value);
                } else if (param.parameter_type === 'boolean') {
                    value = value === 'true';
                }
                stateParameters[param.parameter_name] = value;
            });

            // Apply backward compatibility conversion like in loanRoutes.js
            const params = stateParameters;
            
            // Illinois parameters
            if (params.interest_rate !== undefined) loan.il_interest_rate = params.interest_rate;
            if (params.admin_fee !== undefined) loan.il_admin_fee = params.admin_fee;
            if (params.use_simple_interest !== undefined) loan.il_use_simple_interest = params.use_simple_interest === true ? 1 : 0;
            if (params.simple_interest_rate !== undefined) loan.il_simple_interest_rate = params.simple_interest_rate;
            if (params.use_annual_compound !== undefined) loan.il_use_annual_compound = params.use_annual_compound === true ? 1 : 0;
            if (params.annual_compound_rate !== undefined) loan.il_annual_compound_rate = params.annual_compound_rate;
            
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

            return { ...loan, stateParameters };
        } catch (error) {
            throw new DatabaseError('Failed to find loan with parameters', error);
        }
    }

    static async findByLoanNumber(loanNumber) {
        try {
            // Try cache first
            const cacheKey = cacheService.keys.loanByNumber(loanNumber);
            const cached = await cacheService.get(cacheKey);
            if (cached) {
                return cached;
            }

            const loan = await dbAsync.get(
                "SELECT * FROM loans WHERE loanNumber = ?",
                [loanNumber]
            );
            
            // Cache the result
            if (loan) {
                await cacheService.set(cacheKey, loan, cacheService.ttl.medium);
                // Also cache by ID
                await cacheService.set(cacheService.keys.loan(loan.id), loan, cacheService.ttl.medium);
            }
            
            return loan;
        } catch (error) {
            throw new DatabaseError('Failed to find loan', error);
        }
    }

    static async findAll(options = {}) {
        try {
            // Try cache first for common queries (only if no scope filtering and includeParams not set)
            const cacheKey = cacheService.keys.loanList(options);
            if (!options.scope && !options.includeParams) {
                const cached = await cacheService.get(cacheKey);
                if (cached) {
                    return cached;
                }
            }

            // Use subquery to include state parameters in a single query when requested
            const includeParams = options.includeParams !== false; // Default to true

            let query;
            if (includeParams) {
                // Single query with GROUP_CONCAT for state parameters
                query = `
                    SELECT l.*,
                           u1.firstName as createdByFirstName, u1.lastName as createdByLastName,
                           u2.firstName as modifiedByFirstName, u2.lastName as modifiedByLastName,
                           (SELECT GROUP_CONCAT(parameter_name || '::' || parameter_type || '::' || COALESCE(parameter_value, ''), '||')
                            FROM loan_state_parameters WHERE loan_id = l.id) as _stateParamsRaw
                    FROM loans l
                    LEFT JOIN users u1 ON l.createdBy = u1.id
                    LEFT JOIN users u2 ON l.modifiedBy = u2.id
                `;
            } else {
                query = `
                    SELECT l.*,
                           u1.firstName as createdByFirstName, u1.lastName as createdByLastName,
                           u2.firstName as modifiedByFirstName, u2.lastName as modifiedByLastName
                    FROM loans l
                    LEFT JOIN users u1 ON l.createdBy = u1.id
                    LEFT JOIN users u2 ON l.modifiedBy = u2.id
                `;
            }

            const conditions = [];
            const params = [];

            // Apply user scope filtering (state-based permissions)
            if (options.scope) {
                const stateFilter = buildStateFilter(options.scope, 'l');
                if (stateFilter.clause) {
                    conditions.push(stateFilter.clause);
                    params.push(...stateFilter.params);
                }
            }

            if (options.state) {
                conditions.push("l.state = ?");
                params.push(options.state);
            }

            if (options.isPaid !== undefined) {
                conditions.push("l.isPaid = ?");
                params.push(options.isPaid ? 1 : 0);
            }

            if (options.isRefinanced !== undefined) {
                conditions.push("l.isRefinanced = ?");
                params.push(options.isRefinanced ? 1 : 0);
            }

            if (options.isDefaulted !== undefined) {
                conditions.push("l.isDefaulted = ?");
                params.push(options.isDefaulted ? 1 : 0);
            }

            if (conditions.length > 0) {
                query += " WHERE " + conditions.join(" AND ");
            }

            query += " ORDER BY l.dateAdded DESC, l.lastModified DESC";

            const loans = await dbAsync.all(query, params);

            // Parse state parameters from GROUP_CONCAT format if included
            if (includeParams) {
                for (const loan of loans) {
                    if (loan._stateParamsRaw) {
                        const stateParameters = {};
                        const pairs = loan._stateParamsRaw.split('||');
                        for (const pair of pairs) {
                            const [name, type, value] = pair.split('::');
                            if (name) {
                                if (type === 'number') {
                                    stateParameters[name] = parseFloat(value);
                                } else if (type === 'boolean') {
                                    stateParameters[name] = value === 'true';
                                } else {
                                    stateParameters[name] = value;
                                }
                            }
                        }
                        loan.stateParameters = stateParameters;
                    }
                    delete loan._stateParamsRaw;
                }
            }

            // Cache the result for common queries (only if no scope filtering)
            if (!options.scope && !options.includeParams && loans && loans.length < 1000) {
                await cacheService.set(cacheKey, loans, cacheService.ttl.short);
            }

            return loans;
        } catch (error) {
            throw new DatabaseError('Failed to fetch loans', error);
        }
    }

    static async findAllPaginated(options = {}) {
        try {
            const page = parseInt(options.page) || 1;
            const limit = parseInt(options.limit) || 50;
            const offset = (page - 1) * limit;

            // Build base query
            let baseQuery = `
                FROM loans l
                LEFT JOIN users u1 ON l.createdBy = u1.id
                LEFT JOIN users u2 ON l.modifiedBy = u2.id
            `;

            const conditions = [];
            const params = [];

            // Apply user scope filtering (state-based permissions)
            if (options.scope) {
                const stateFilter = buildStateFilter(options.scope, 'l');
                if (stateFilter.clause) {
                    conditions.push(stateFilter.clause);
                    params.push(...stateFilter.params);
                }
            }

            if (options.state) {
                conditions.push("l.state = ?");
                params.push(options.state);
            }

            if (options.isPaid !== undefined) {
                conditions.push("l.isPaid = ?");
                params.push(options.isPaid ? 1 : 0);
            }

            if (options.isRefinanced !== undefined) {
                conditions.push("l.isRefinanced = ?");
                params.push(options.isRefinanced ? 1 : 0);
            }

            if (options.isDefaulted !== undefined) {
                conditions.push("l.isDefaulted = ?");
                params.push(options.isDefaulted ? 1 : 0);
            }

            if (options.search) {
                conditions.push("(l.borrowerName LIKE ? OR l.loanNumber LIKE ?)");
                const searchTerm = `%${options.search}%`;
                params.push(searchTerm, searchTerm);
            }

            if (conditions.length > 0) {
                baseQuery += " WHERE " + conditions.join(" AND ");
            }

            // Get total count
            const countQuery = `SELECT COUNT(*) as total ${baseQuery}`;
            const countResult = await dbAsync.get(countQuery, params);
            const total = countResult.total;

            // Get paginated results
            const dataQuery = `
                SELECT l.*,
                       u1.firstName as createdByFirstName, u1.lastName as createdByLastName,
                       u2.firstName as modifiedByFirstName, u2.lastName as modifiedByLastName
                ${baseQuery}
                ORDER BY l.dateAdded DESC, l.lastModified DESC
                LIMIT ? OFFSET ?
            `;

            const loans = await dbAsync.all(dataQuery, [...params, limit, offset]);

            // Calculate pagination metadata
            const totalPages = Math.ceil(total / limit);
            const hasNextPage = page < totalPages;
            const hasPrevPage = page > 1;

            return {
                data: loans,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages,
                    hasNextPage,
                    hasPrevPage
                }
            };
        } catch (error) {
            throw new DatabaseError('Failed to fetch paginated loans', error);
        }
    }

    static async create(loanData, userId) {
        try {
            // Get loan configuration for state-specific validation
            const loanConfig = await LoanConfigModel.findByState(loanData.state);
            
            // Validate business rules before creating
            BusinessRulesValidator.validateLoanCreation(loanData, loanConfig);
            
            const {
                id, firstName, lastName, loanNumber, loanAmount, loanDate, state,
                additionalChargeType, additionalCharge, accumulated_additional_charges,
                stateParameters = {},
                isPaid, datePaid, actualPayoffReceived,
                isRefinanced, dateRefinanced, refinancedIntoLoanId,
                refinancedFromLoanId, principalFromRollover,
                deferredInterest, deferredPrincipal, deferredDeferralCharges,
                isDefaulted, defaultType, defaultDate, recoveredAmount, 
                defaultReason, defaultNotes, notes
            } = loanData;
            
            const borrowerName = `${firstName} ${lastName}`.trim();
            
            const result = await dbAsync.run(
                `INSERT INTO loans (
                    id, firstName, lastName, borrowerName, loanNumber, loanAmount, loanDate, state,
                    additionalChargeType, additionalCharge, accumulated_additional_charges,
                    isPaid, datePaid, actualPayoffReceived,
                    isRefinanced, dateRefinanced, refinancedIntoLoanId,
                    refinancedFromLoanId, principalFromRollover,
                    deferredInterest, deferredPrincipal, deferredDeferralCharges,
                    isDefaulted, defaultType, defaultDate, recoveredAmount, defaultReason, defaultNotes,
                    notes, createdBy, modifiedBy, dateAdded, lastModified
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
                [
                    id, firstName, lastName, borrowerName, loanNumber, parseFloat(loanAmount), loanDate, state,
                    additionalChargeType, parseFloat(additionalCharge) || 0, parseFloat(accumulated_additional_charges) || 0,
                    isPaid ? 1 : 0, isPaid ? datePaid : null, 
                    isPaid && actualPayoffReceived != null ? parseFloat(actualPayoffReceived) : null,
                    isRefinanced ? 1 : 0, isRefinanced ? dateRefinanced : null, 
                    isRefinanced ? refinancedIntoLoanId : null,
                    refinancedFromLoanId || null, parseFloat(principalFromRollover) || 0,
                    parseFloat(deferredInterest) || 0, parseFloat(deferredPrincipal) || 0, parseFloat(deferredDeferralCharges) || 0,
                    isDefaulted ? 1 : 0, isDefaulted ? defaultType : null, 
                    isDefaulted ? defaultDate : null,
                    isDefaulted && defaultType === 'partial' ? parseFloat(recoveredAmount) || 0 : null,
                    isDefaulted ? defaultReason : null, isDefaulted ? defaultNotes : null,
                    notes || null, userId, userId
                ]
            );
            
            // Insert state parameters if provided
            if (stateParameters && Object.keys(stateParameters).length > 0) {
                for (const [paramName, paramValue] of Object.entries(stateParameters)) {
                    if (paramValue !== null && paramValue !== undefined && paramValue !== '') {
                        const paramType = typeof paramValue === 'number' ? 'number' : 
                                        typeof paramValue === 'boolean' ? 'boolean' : 'string';
                        
                        await dbAsync.run(
                            `INSERT INTO loan_state_parameters 
                            (loan_id, parameter_name, parameter_value, parameter_type, created_at, updated_at)
                            VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
                            [id, paramName, paramValue.toString(), paramType]
                        );
                    }
                }
            }
            
            // Invalidate cache
            await cacheService.invalidateLoans();
            
            return { id, loanNumber };
        } catch (error) {
            console.error('Loan creation error:', error);
            throw new DatabaseError(`Failed to create loan: ${error.message}`, error);
        }
    }

    static async update(id, loanData, userId) {
        try {
            // Get existing loan for validation
            const existingLoan = await this.findById(id);
            if (!existingLoan) {
                throw new NotFoundError('Loan not found');
            }
            
            // Get loan configuration for state-specific validation
            const loanConfig = await LoanConfigModel.findByState(loanData.state || existingLoan.state);
            
            // Validate business rules before updating
            BusinessRulesValidator.validateLoanUpdate(existingLoan, loanData, loanConfig);
            
            const {
                firstName, lastName, loanNumber, loanAmount, loanDate, state,
                additionalChargeType, additionalCharge, accumulated_additional_charges,
                stateParameters = {},
                isPaid, datePaid, actualPayoffReceived,
                isRefinanced, dateRefinanced, refinancedIntoLoanId,
                refinancedFromLoanId, principalFromRollover,
                isDefaulted, defaultType, defaultDate, recoveredAmount, 
                defaultReason, defaultNotes, notes
            } = loanData;
            
            const borrowerName = `${firstName} ${lastName}`.trim();
            
            const result = await dbAsync.run(
                `UPDATE loans SET 
                    firstName = ?, lastName = ?, borrowerName = ?, loanNumber = ?,
                    loanAmount = ?, loanDate = ?, state = ?, 
                    additionalChargeType = ?, additionalCharge = ?, accumulated_additional_charges = ?,
                    isPaid = ?, datePaid = ?, actualPayoffReceived = ?,
                    isRefinanced = ?, dateRefinanced = ?, refinancedIntoLoanId = ?,
                    refinancedFromLoanId = ?, principalFromRollover = ?,
                    isDefaulted = ?, defaultType = ?, defaultDate = ?, 
                    recoveredAmount = ?, defaultReason = ?, defaultNotes = ?, notes = ?,
                    lastModified = CURRENT_TIMESTAMP, modifiedBy = ?
                WHERE id = ?`,
                [
                    firstName, lastName, borrowerName, loanNumber, parseFloat(loanAmount), loanDate, state,
                    additionalChargeType, parseFloat(additionalCharge) || 0, parseFloat(accumulated_additional_charges) || existingLoan.accumulated_additional_charges || 0,
                    isPaid ? 1 : 0, isPaid ? datePaid : null, 
                    isPaid && actualPayoffReceived != null ? parseFloat(actualPayoffReceived) : null,
                    isRefinanced ? 1 : 0, isRefinanced ? dateRefinanced : null, 
                    isRefinanced ? refinancedIntoLoanId : null,
                    refinancedFromLoanId || null, parseFloat(principalFromRollover) || 0,
                    isDefaulted ? 1 : 0, isDefaulted ? defaultType : null, 
                    isDefaulted ? defaultDate : null,
                    isDefaulted && defaultType === 'partial' ? parseFloat(recoveredAmount) || 0 : null,
                    isDefaulted ? defaultReason : null, isDefaulted ? defaultNotes : null, notes || null,
                    userId, id
                ]
            );
            
            // Update state parameters if provided
            if (stateParameters && Object.keys(stateParameters).length > 0) {
                // Delete existing parameters for this loan
                await dbAsync.run(
                    'DELETE FROM loan_state_parameters WHERE loan_id = ?',
                    [id]
                );
                
                // Insert new parameters
                for (const [paramName, paramValue] of Object.entries(stateParameters)) {
                    if (paramValue !== null && paramValue !== undefined && paramValue !== '') {
                        const paramType = typeof paramValue === 'number' ? 'number' : 
                                        typeof paramValue === 'boolean' ? 'boolean' : 'string';
                        
                        await dbAsync.run(
                            `INSERT INTO loan_state_parameters 
                            (loan_id, parameter_name, parameter_value, parameter_type, created_at, updated_at)
                            VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
                            [id, paramName, paramValue.toString(), paramType]
                        );
                    }
                }
            }
            
            // Invalidate cache
            await cacheService.invalidateLoans();
            await cacheService.invalidateLoan(id);
            
            return result;
        } catch (error) {
            console.error('Loan update error:', error);
            throw new DatabaseError(`Failed to update loan: ${error.message}`, error);
        }
    }

    static async delete(id) {
        try {
            console.log(`Attempting to delete loan ${id}`);
            
            // Invalidate cache before deletion
            await cacheService.invalidateLoan(id);
            
            // Get loan info for logging
            const loan = await dbAsync.get("SELECT * FROM loans WHERE id = ?", [id]);
            if (!loan) {
                throw new Error('Loan not found');
            }
            
            // Clear refinance relationships and revert previous loan status if needed
            console.log('Clearing refinance relationships...');
            
            // If this loan was refinanced from another loan, revert that loan back to active
            if (loan.refinancedFromLoanId) {
                console.log(`Reverting previous loan ${loan.refinancedFromLoanId} from refinanced back to active...`);
                const revertResult = await dbAsync.run(
                    "UPDATE loans SET isRefinanced = 0, refinancedIntoLoanId = NULL, datePaid = NULL, actualPayoffReceived = NULL WHERE id = ?",
                    [loan.refinancedFromLoanId]
                );
                if (revertResult.changes > 0) {
                    console.log(`✅ Successfully reverted loan ${loan.refinancedFromLoanId} back to active status`);
                    // Invalidate cache for the reverted loan
                    await cacheService.invalidateLoan(loan.refinancedFromLoanId);
                } else {
                    console.log(`⚠️ Could not find previous loan ${loan.refinancedFromLoanId} to revert`);
                }
            }
            
            // Clear any forward references
            await dbAsync.run(
                "UPDATE loans SET refinancedFromLoanId = NULL WHERE refinancedFromLoanId = ?",
                [id]
            );
            await dbAsync.run(
                "UPDATE loans SET refinancedIntoLoanId = NULL WHERE refinancedIntoLoanId = ?",
                [id]
            );
            await dbAsync.run(
                "UPDATE loans SET refinancedFromLoanId = NULL, refinancedIntoLoanId = NULL WHERE id = ?",
                [id]
            );
            
            // Delete dependent records in correct order
            
            // Delete audit logs
            console.log('Deleting audit logs...');
            await dbAsync.run(
                "DELETE FROM audit_logs WHERE table_name = 'loans' AND record_id = ?",
                [id]
            );
            
            // Delete loan state parameters
            console.log('Deleting loan state parameters...');
            const stateParamsResult = await dbAsync.run(
                "DELETE FROM loan_state_parameters WHERE loan_id = ?",
                [id]
            );
            console.log(`Deleted ${stateParamsResult.changes} state parameters`);
            
            // Delete transactions
            console.log('Deleting transactions...');
            const transactionsResult = await dbAsync.run(
                "DELETE FROM transactions WHERE loan_id = ?",
                [id]
            );
            console.log(`Deleted ${transactionsResult.changes} transactions`);
            
            // Finally delete the loan itself
            console.log('Deleting loan...');
            const result = await dbAsync.run(
                "DELETE FROM loans WHERE id = ?",
                [id]
            );
            
            if (result.changes === 0) {
                throw new Error('Loan not found or already deleted');
            }
            
            console.log(`Successfully deleted loan ${loan.loanNumber} (${loan.borrowerName})`);
            return result;
            
        } catch (error) {
            console.error('Error deleting loan:', error);
            throw new DatabaseError(`Failed to delete loan: ${error.message}`, error);
        }
    }

    static async markAsRefinanced(oldLoanId, newLoanId, refinanceDate, payoffAmount, userId) {
        try {
            const result = await dbAsync.run(
                `UPDATE loans SET
                    isRefinanced = 1, isPaid = 0, dateRefinanced = ?,
                    refinancedIntoLoanId = ?, actualPayoffReceived = ?,
                    lastModified = CURRENT_TIMESTAMP, modifiedBy = ?
                 WHERE id = ?`,
                [refinanceDate, newLoanId, payoffAmount, userId, oldLoanId]
            );
            
            // Invalidate cache
            await cacheService.invalidateLoan(oldLoanId);
            
            return result;
        } catch (error) {
            throw new DatabaseError('Failed to mark loan as refinanced', error);
        }
    }

    static async importBatch(loans, userId) {
        let successfulImports = 0;
        let failedImports = 0;
        const errors = [];
        
        for (const loan of loans) {
            try {
                const existingById = await this.findById(loan.id);
                if (existingById) {
                    failedImports++;
                    errors.push({ loanNumber: loan.loanNumber, error: 'Loan ID already exists' });
                    continue;
                }
                
                const existingByNumber = await this.findByLoanNumber(loan.loanNumber);
                if (existingByNumber) {
                    failedImports++;
                    errors.push({ loanNumber: loan.loanNumber, error: 'Loan number already exists' });
                    continue;
                }
                
                await this.create(loan, userId);
                successfulImports++;
            } catch (error) {
                failedImports++;
                errors.push({ 
                    loanNumber: loan.loanNumber || 'N/A', 
                    error: error.message || 'Database error during import' 
                });
            }
        }
        
        return { successfulImports, failedImports, errors };
    }

    /**
     * Check if user has access to a specific loan based on their scope
     * @param {string} loanId - The loan ID to check
     * @param {Object} userScope - The user scope object from req.userScope
     * @returns {Promise<boolean>} - True if user has access, false otherwise
     */
    static async checkLoanAccess(loanId, userScope) {
        if (!userScope) return false;
        if (userScope.hasFullAccess) return true;

        const loan = await this.findById(loanId);
        if (!loan) return false;

        return hasStateAccess(userScope, loan.state);
    }

    /**
     * Find loan by ID with scope checking
     * @param {string} id - The loan ID
     * @param {Object} userScope - Optional user scope for access control
     * @returns {Promise<Object|null>} - Loan object or null if not found/not accessible
     */
    static async findByIdWithScope(id, userScope) {
        const loan = await this.findById(id);
        if (!loan) return null;

        // If no scope provided, return the loan (for backward compatibility)
        if (!userScope) return loan;

        // Admin has full access
        if (userScope.hasFullAccess) return loan;

        // Check if user has access to this loan's state
        if (!hasStateAccess(userScope, loan.state)) {
            return null; // User doesn't have access
        }

        return loan;
    }
}

module.exports = LoanModel;