/**
 * Enhanced Loan Model with Transaction Support - Week 3 Task 2
 * 
 * Demonstrates proper transaction usage for multi-table operations
 */

const { dbAsync } = require('../config/pooledDb');
const { getTransactionManager } = require('../utils/transactionManager');
const { DatabaseError, NotFoundError } = require('../utils/errors');
const BusinessRulesValidator = require('../services/BusinessRulesValidator');
const LoanConfigModel = require('./loanConfig');

class LoanModelTransactional {
    /**
     * Create a new loan with proper transaction handling
     * This involves multiple tables: loans, loan_state_parameters, audit_logs
     */
    static async createWithTransaction(loanData, userId) {
        const transactionManager = getTransactionManager(dbAsync);
        
        return await transactionManager.runTransactionWithRetry(async (tx) => {
            // Validate business rules
            const loanConfig = await LoanConfigModel.findByState(loanData.state);
            BusinessRulesValidator.validateLoanCreation(loanData, loanConfig);
            
            // Insert into loans table
            const loanResult = await tx.run(`
                INSERT INTO loans (
                    id, loanNumber, firstName, lastName, borrowerName,
                    loanAmount, loanDate, state, additionalChargeType,
                    additionalCharge, createdBy, dateAdded
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
            `, [
                loanData.id,
                loanData.loanNumber,
                loanData.firstName,
                loanData.lastName,
                `${loanData.firstName} ${loanData.lastName}`,
                loanData.loanAmount,
                loanData.loanDate,
                loanData.state,
                loanData.additionalChargeType || null,
                loanData.additionalCharge || 0,
                userId
            ]);
            
            const loanId = loanResult.lastID || loanData.id;
            
            // Insert state-specific parameters
            const stateParams = this.extractStateParameters(loanData);
            for (const [paramName, paramValue] of Object.entries(stateParams)) {
                if (paramValue !== null && paramValue !== undefined) {
                    await tx.run(`
                        INSERT INTO loan_state_parameters (
                            loan_id, parameter_name, parameter_value, parameter_type
                        ) VALUES (?, ?, ?, ?)
                    `, [
                        loanId,
                        paramName,
                        paramValue.toString(),
                        typeof paramValue
                    ]);
                }
            }
            
            // Create audit log entry
            await tx.run(`
                INSERT INTO audit_logs (
                    entity_type, entity_id, action, user_id,
                    changes, timestamp
                ) VALUES (?, ?, ?, ?, ?, datetime('now'))
            `, [
                'loan',
                loanId,
                'create',
                userId,
                JSON.stringify(loanData)
            ]);
            
            return { id: loanId, ...loanData };
        }, {
            maxRetries: 3,
            description: 'Create loan with parameters'
        });
    }

    /**
     * Refinance a loan with proper transaction handling
     * This is a complex operation involving multiple updates and inserts
     */
    static async refinanceWithTransaction(originalLoanId, newLoanData, payoffAmount, userId) {
        const transactionManager = getTransactionManager(dbAsync);
        
        return await transactionManager.runTransactionWithRetry(async (tx) => {
            // Create savepoint for partial rollback capability
            const savepoint = await tx.savepoint('refinance_start');
            
            try {
                // Get original loan
                const originalLoan = await tx.get(
                    'SELECT * FROM loans WHERE id = ?',
                    [originalLoanId]
                );
                
                if (!originalLoan) {
                    throw new NotFoundError('Original loan not found');
                }
                
                // Validate refinancing
                const loanConfig = await LoanConfigModel.findByState(newLoanData.state);
                BusinessRulesValidator.validateRefinancing(originalLoan, newLoanData, loanConfig);
                
                // Update original loan
                await tx.run(`
                    UPDATE loans 
                    SET isRefinanced = 1,
                        dateRefinanced = date('now'),
                        refinancedIntoLoanId = ?,
                        modifiedBy = ?,
                        lastModified = datetime('now')
                    WHERE id = ?
                `, [newLoanData.id, userId, originalLoanId]);
                
                // Create new loan
                await tx.run(`
                    INSERT INTO loans (
                        id, loanNumber, firstName, lastName, borrowerName,
                        loanAmount, loanDate, state, additionalChargeType,
                        additionalCharge, refinancedFromLoanId, principalFromRollover,
                        createdBy, dateAdded
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
                `, [
                    newLoanData.id,
                    newLoanData.loanNumber,
                    originalLoan.firstName,
                    originalLoan.lastName,
                    originalLoan.borrowerName,
                    newLoanData.loanAmount,
                    newLoanData.loanDate,
                    newLoanData.state,
                    newLoanData.additionalChargeType || null,
                    newLoanData.additionalCharge || 0,
                    originalLoanId,
                    payoffAmount,
                    userId
                ]);
                
                // Copy and update state parameters
                const originalParams = await tx.all(
                    'SELECT * FROM loan_state_parameters WHERE loan_id = ?',
                    [originalLoanId]
                );
                
                for (const param of originalParams) {
                    await tx.run(`
                        INSERT INTO loan_state_parameters (
                            loan_id, parameter_name, parameter_value, parameter_type
                        ) VALUES (?, ?, ?, ?)
                    `, [
                        newLoanData.id,
                        param.parameter_name,
                        param.parameter_value,
                        param.parameter_type
                    ]);
                }
                
                // Create transaction record
                await tx.run(`
                    INSERT INTO transactions (
                        loan_id, type, amount, transaction_date,
                        description, created_by, created_at
                    ) VALUES (?, ?, ?, date('now'), ?, ?, datetime('now'))
                `, [
                    originalLoanId,
                    'refinance',
                    payoffAmount,
                    `Refinanced into loan ${newLoanData.loanNumber}`,
                    userId
                ]);
                
                // Create audit logs
                await tx.run(`
                    INSERT INTO audit_logs (
                        entity_type, entity_id, action, user_id,
                        changes, timestamp
                    ) VALUES (?, ?, ?, ?, ?, datetime('now'))
                `, [
                    'loan',
                    originalLoanId,
                    'refinance',
                    userId,
                    JSON.stringify({ refinancedInto: newLoanData.id, payoffAmount })
                ]);
                
                await tx.run(`
                    INSERT INTO audit_logs (
                        entity_type, entity_id, action, user_id,
                        changes, timestamp
                    ) VALUES (?, ?, ?, ?, ?, datetime('now'))
                `, [
                    'loan',
                    newLoanData.id,
                    'create_from_refinance',
                    userId,
                    JSON.stringify({ refinancedFrom: originalLoanId, principalFromRollover: payoffAmount })
                ]);
                
                // Release savepoint on success
                await tx.releaseSavepoint(savepoint);
                
                return {
                    originalLoan: { ...originalLoan, isRefinanced: 1 },
                    newLoan: newLoanData,
                    transaction: { amount: payoffAmount }
                };
                
            } catch (error) {
                // Rollback to savepoint on error
                await tx.rollbackToSavepoint(savepoint);
                throw error;
            }
        }, {
            maxRetries: 3,
            description: 'Refinance loan'
        });
    }

    /**
     * Bulk update loans with transaction
     */
    static async bulkUpdateWithTransaction(loanIds, updates, userId) {
        const transactionManager = getTransactionManager(dbAsync);
        
        return await transactionManager.runTransactionWithRetry(async (tx) => {
            const results = [];
            
            for (const loanId of loanIds) {
                // Get current loan
                const loan = await tx.get(
                    'SELECT * FROM loans WHERE id = ?',
                    [loanId]
                );
                
                if (!loan) {
                    throw new NotFoundError(`Loan ${loanId} not found`);
                }
                
                // Validate update
                BusinessRulesValidator.validateLoanUpdate(loan, updates);
                
                // Build update query
                const updateFields = [];
                const updateValues = [];
                
                Object.keys(updates).forEach(field => {
                    if (updates[field] !== undefined) {
                        updateFields.push(`${field} = ?`);
                        updateValues.push(updates[field]);
                    }
                });
                
                updateFields.push('modifiedBy = ?', 'lastModified = datetime('now')');
                updateValues.push(userId, loanId);
                
                // Update loan
                await tx.run(`
                    UPDATE loans 
                    SET ${updateFields.join(', ')}
                    WHERE id = ?
                `, updateValues);
                
                // Create audit log
                await tx.run(`
                    INSERT INTO audit_logs (
                        entity_type, entity_id, action, user_id,
                        changes, timestamp
                    ) VALUES (?, ?, ?, ?, ?, datetime('now'))
                `, [
                    'loan',
                    loanId,
                    'bulk_update',
                    userId,
                    JSON.stringify(updates)
                ]);
                
                results.push({ id: loanId, success: true });
            }
            
            return results;
        }, {
            maxRetries: 3,
            description: `Bulk update ${loanIds.length} loans`
        });
    }

    /**
     * Delete loan with cascade and transaction
     */
    static async deleteWithTransaction(loanId, userId) {
        const transactionManager = getTransactionManager(dbAsync);
        
        return await transactionManager.runTransactionWithRetry(async (tx) => {
            // Check if loan exists
            const loan = await tx.get(
                'SELECT * FROM loans WHERE id = ?',
                [loanId]
            );
            
            if (!loan) {
                throw new NotFoundError('Loan not found');
            }
            
            // Check if loan can be deleted
            if (loan.isPaid || loan.isRefinanced) {
                throw new DatabaseError('Cannot delete paid or refinanced loans');
            }
            
            // Delete in correct order to maintain referential integrity
            
            // 1. Delete transactions
            await tx.run(
                'DELETE FROM transactions WHERE loan_id = ?',
                [loanId]
            );
            
            // 2. Delete state parameters
            await tx.run(
                'DELETE FROM loan_state_parameters WHERE loan_id = ?',
                [loanId]
            );
            
            // 3. Delete audit logs (or mark as deleted)
            await tx.run(`
                UPDATE audit_logs 
                SET deleted = 1, deleted_at = datetime('now')
                WHERE entity_type = 'loan' AND entity_id = ?
            `, [loanId]);
            
            // 4. Create deletion audit log
            await tx.run(`
                INSERT INTO audit_logs (
                    entity_type, entity_id, action, user_id,
                    changes, timestamp
                ) VALUES (?, ?, ?, ?, ?, datetime('now'))
            `, [
                'loan',
                loanId,
                'delete',
                userId,
                JSON.stringify(loan)
            ]);
            
            // 5. Delete the loan
            await tx.run(
                'DELETE FROM loans WHERE id = ?',
                [loanId]
            );
            
            return { deleted: true, loanId };
        }, {
            maxRetries: 3,
            description: 'Delete loan with cascade'
        });
    }

    /**
     * Extract state-specific parameters from loan data
     */
    static extractStateParameters(loanData) {
        const params = {};
        
        switch (loanData.state) {
            case 'IL':
                if (loanData.il_interest_rate !== undefined) params.interest_rate = loanData.il_interest_rate;
                if (loanData.il_admin_fee !== undefined) params.admin_fee = loanData.il_admin_fee;
                if (loanData.il_use_simple_interest !== undefined) params.use_simple_interest = loanData.il_use_simple_interest;
                if (loanData.il_simple_interest_rate !== undefined) params.simple_interest_rate = loanData.il_simple_interest_rate;
                break;
            
            case 'TN':
                if (loanData.tn_interest_rate !== undefined) params.interest_rate = loanData.tn_interest_rate;
                if (loanData.tn_annual_fee_rate !== undefined) params.annual_fee_rate = loanData.tn_annual_fee_rate;
                break;
            
            case 'OH':
                if (loanData.oh_annual_interest_rate !== undefined) params.annual_interest_rate = loanData.oh_annual_interest_rate;
                if (loanData.oh_processing_fee !== undefined) params.processing_fee = loanData.oh_processing_fee;
                break;
            
            case 'KY':
                if (loanData.ky_annual_interest_rate !== undefined) params.annual_interest_rate = loanData.ky_annual_interest_rate;
                if (loanData.ky_processing_fee !== undefined) params.processing_fee = loanData.ky_processing_fee;
                break;
        }
        
        return params;
    }
}

module.exports = LoanModelTransactional;
