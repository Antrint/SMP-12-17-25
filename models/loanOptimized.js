const { dbAsync } = require('../config/pooledDb');
const { DatabaseError, NotFoundError } = require('../utils/errors');
const cacheService = require('../services/cacheService');
const BusinessRulesValidator = require('../services/BusinessRulesValidator');
const LoanConfigModel = require('./loanConfig');

/**
 * Optimized Loan Model - Week 2 Performance Improvements
 * 
 * This enhanced model eliminates N+1 query problems and implements
 * efficient data loading patterns for better performance.
 */
class LoanModelOptimized {
    
    /**
     * Find all loans with optimized single-query approach
     * Eliminates N+1 query problem by using JOINs
     */
    static async findAllOptimized(options = {}) {
        try {
            // Try cache first for common queries
            const cacheKey = cacheService.keys.loanList(options);
            const cached = await cacheService.get(cacheKey);
            if (cached) {
                return cached;
            }

            let baseQuery = `
                FROM loans l
                LEFT JOIN users u1 ON l.createdBy = u1.id
                LEFT JOIN users u2 ON l.modifiedBy = u2.id
                LEFT JOIN loan_state_parameters lsp ON l.id = lsp.loan_id
            `;
            
            const conditions = [];
            const params = [];
            
            // Add filtering conditions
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
                conditions.push("(l.borrowerName LIKE ? OR l.loanNumber LIKE ? OR l.firstName LIKE ? OR l.lastName LIKE ?)");
                const searchTerm = `%${options.search}%`;
                params.push(searchTerm, searchTerm, searchTerm, searchTerm);
            }
            
            if (conditions.length > 0) {
                baseQuery += " WHERE " + conditions.join(" AND ");
            }
            
            // Main query with GROUP_CONCAT for parameters
            const query = `
                SELECT l.*,
                       u1.firstName as createdByFirstName, u1.lastName as createdByLastName,
                       u2.firstName as modifiedByFirstName, u2.lastName as modifiedByLastName,
                       GROUP_CONCAT(
                           CASE WHEN lsp.parameter_name IS NOT NULL 
                           THEN lsp.parameter_name || '::' || lsp.parameter_value || '::' || lsp.parameter_type 
                           END
                       ) as parameters_concat
                ${baseQuery}
                GROUP BY l.id, l.firstName, l.lastName, l.borrowerName, l.loanNumber, l.loanAmount, 
                         l.loanDate, l.state, l.additionalChargeType, l.additionalCharge, l.accumulated_additional_charges,
                         l.isPaid, l.datePaid, l.actualPayoffReceived, l.isRefinanced, l.dateRefinanced, 
                         l.refinancedIntoLoanId, l.refinancedFromLoanId, l.principalFromRollover,
                         l.isDefaulted, l.defaultType, l.defaultDate, l.recoveredAmount, l.defaultReason, l.defaultNotes,
                         l.createdBy, l.modifiedBy, l.dateAdded, l.lastModified, l.deferredInterest, 
                         l.deferredPrincipal, l.deferredDeferralCharges,
                         u1.firstName, u1.lastName, u2.firstName, u2.lastName
                ORDER BY l.dateAdded DESC, l.lastModified DESC
            `;
            
            const loans = await dbAsync.all(query, params);
            
            // Process the concatenated parameters
            const processedLoans = loans.map(loan => this.parseParameters(loan));
            
            // Cache the result for common queries  
            if (processedLoans && processedLoans.length < 1000) {
                await cacheService.set(cacheKey, processedLoans, cacheService.ttl.short);
            }
            
            return processedLoans;
            
        } catch (error) {
            throw new DatabaseError('Failed to fetch loans optimized', error);
        }
    }
    
    /**
     * Find paginated loans with optimized approach
     * Efficient pagination with proper counting and single query for data
     */
    static async findAllPaginatedOptimized(options = {}) {
        try {
            const page = parseInt(options.page) || 1;
            const limit = parseInt(options.limit) || 50;
            const offset = (page - 1) * limit;
            
            // Build base query for filtering
            let baseQuery = `
                FROM loans l
                LEFT JOIN users u1 ON l.createdBy = u1.id
                LEFT JOIN users u2 ON l.modifiedBy = u2.id
            `;
            
            const conditions = [];
            const params = [];
            
            // Add filtering conditions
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
                conditions.push("(l.borrowerName LIKE ? OR l.loanNumber LIKE ? OR l.firstName LIKE ? OR l.lastName LIKE ?)");
                const searchTerm = `%${options.search}%`;
                params.push(searchTerm, searchTerm, searchTerm, searchTerm);
            }
            
            if (conditions.length > 0) {
                baseQuery += " WHERE " + conditions.join(" AND ");
            }
            
            // Get total count efficiently
            const countQuery = `SELECT COUNT(DISTINCT l.id) as total ${baseQuery}`;
            const countResult = await dbAsync.get(countQuery, params);
            const total = countResult.total;
            
            // Get paginated results with parameters in single query
            const dataQuery = `
                SELECT l.*,
                       u1.firstName as createdByFirstName, u1.lastName as createdByLastName,
                       u2.firstName as modifiedByFirstName, u2.lastName as modifiedByLastName,
                       GROUP_CONCAT(
                           CASE WHEN lsp.parameter_name IS NOT NULL 
                           THEN lsp.parameter_name || '::' || lsp.parameter_value || '::' || lsp.parameter_type 
                           END
                       ) as parameters_concat
                FROM loans l
                LEFT JOIN users u1 ON l.createdBy = u1.id
                LEFT JOIN users u2 ON l.modifiedBy = u2.id
                LEFT JOIN loan_state_parameters lsp ON l.id = lsp.loan_id
                ${conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : ''}
                GROUP BY l.id, l.firstName, l.lastName, l.borrowerName, l.loanNumber, l.loanAmount, 
                         l.loanDate, l.state, l.additionalChargeType, l.additionalCharge, l.accumulated_additional_charges,
                         l.isPaid, l.datePaid, l.actualPayoffReceived, l.isRefinanced, l.dateRefinanced, 
                         l.refinancedIntoLoanId, l.refinancedFromLoanId, l.principalFromRollover,
                         l.isDefaulted, l.defaultType, l.defaultDate, l.recoveredAmount, l.defaultReason, l.defaultNotes,
                         l.createdBy, l.modifiedBy, l.dateAdded, l.lastModified, l.deferredInterest, 
                         l.deferredPrincipal, l.deferredDeferralCharges,
                         u1.firstName, u1.lastName, u2.firstName, u2.lastName
                ORDER BY l.dateAdded DESC, l.lastModified DESC
                LIMIT ? OFFSET ?
            `;
            
            const loans = await dbAsync.all(dataQuery, [...params, limit, offset]);
            
            // Process the concatenated parameters
            const processedLoans = loans.map(loan => this.parseParameters(loan));
            
            // Calculate pagination metadata
            const totalPages = Math.ceil(total / limit);
            const hasNextPage = page < totalPages;
            const hasPrevPage = page > 1;
            
            return {
                data: processedLoans,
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
            throw new DatabaseError('Failed to fetch paginated loans optimized', error);
        }
    }
    
    /**
     * Bulk load loans with aggregated statistics
     * Efficient for dashboard and reporting views
     */
    static async findAllWithStats(options = {}) {
        try {
            const limit = parseInt(options.limit) || 100;
            
            const query = `
                SELECT 
                    l.id,
                    l.borrowerName,
                    l.loanNumber,
                    l.state,
                    l.loanAmount,
                    l.loanDate,
                    l.isPaid,
                    l.isDefaulted,
                    l.isRefinanced,
                    l.dateAdded,
                    l.lastModified,
                    u1.firstName as createdByFirstName,
                    u1.lastName as createdByLastName,
                    COUNT(DISTINCT t.id) as transaction_count,
                    COALESCE(SUM(CASE WHEN t.type = 'payment' THEN t.amount ELSE 0 END), 0) as total_payments,
                    COALESCE(SUM(CASE WHEN t.type = 'fee' THEN t.amount ELSE 0 END), 0) as total_fees,
                    COUNT(DISTINCT lsp.id) as parameter_count,
                    MAX(t.transaction_date) as last_transaction_date
                FROM loans l
                LEFT JOIN users u1 ON l.createdBy = u1.id
                LEFT JOIN transactions t ON l.id = t.loan_id
                LEFT JOIN loan_state_parameters lsp ON l.id = lsp.loan_id
                GROUP BY l.id, l.borrowerName, l.loanNumber, l.state, l.loanAmount, l.loanDate, 
                         l.isPaid, l.isDefaulted, l.isRefinanced, l.dateAdded, l.lastModified,
                         u1.firstName, u1.lastName
                ORDER BY l.dateAdded DESC
                LIMIT ?
            `;
            
            const results = await dbAsync.all(query, [limit]);
            
            return results;
            
        } catch (error) {
            throw new DatabaseError('Failed to fetch loans with stats', error);
        }
    }
    
    /**
     * Efficient search with relevance scoring
     * Optimized for user search queries
     */
    static async searchOptimized(searchTerm, options = {}) {
        try {
            const limit = parseInt(options.limit) || 20;
            const state = options.state;
            
            let query = `
                SELECT l.*,
                       u1.firstName as createdByFirstName, u1.lastName as createdByLastName,
                       (CASE 
                        WHEN l.borrowerName LIKE ? THEN 4
                        WHEN l.loanNumber LIKE ? THEN 3
                        WHEN l.borrowerName LIKE ? THEN 2  
                        WHEN l.firstName LIKE ? OR l.lastName LIKE ? THEN 1
                        ELSE 0 
                       END) as relevance_score
                FROM loans l
                LEFT JOIN users u1 ON l.createdBy = u1.id
                WHERE (l.borrowerName LIKE ? 
                   OR l.loanNumber LIKE ?
                   OR l.firstName LIKE ?
                   OR l.lastName LIKE ?)
            `;
            
            const params = [
                `${searchTerm}%`,      // Exact start match - highest score
                `${searchTerm}%`,      // Loan number start match
                `%${searchTerm}%`,     // Contains match - medium score  
                `%${searchTerm}%`,     // Name contains match
                `%${searchTerm}%`,     // Name contains match
                `%${searchTerm}%`,     // All search conditions
                `%${searchTerm}%`,
                `%${searchTerm}%`,
                `%${searchTerm}%`
            ];
            
            if (state) {
                query += " AND l.state = ?";
                params.push(state);
            }
            
            query += " ORDER BY relevance_score DESC, l.dateAdded DESC LIMIT ?";
            params.push(limit);
            
            const results = await dbAsync.all(query, params);
            
            return results;
            
        } catch (error) {
            throw new DatabaseError('Failed to search loans optimized', error);
        }
    }
    
    /**
     * Parse concatenated parameters from GROUP_CONCAT result
     */
    static parseParameters(loan) {
        const stateParameters = {};
        
        if (loan.parameters_concat) {
            const paramPairs = loan.parameters_concat.split(',');
            paramPairs.forEach(pair => {
                if (pair && pair.includes('::')) {
                    const [name, value, type] = pair.split('::');
                    if (name && value !== undefined) {
                        let parsedValue = value;
                        if (type === 'number') {
                            parsedValue = parseFloat(value);
                        } else if (type === 'boolean') {
                            parsedValue = value === 'true';
                        }
                        stateParameters[name] = parsedValue;
                    }
                }
            });
        }
        
        // Remove the concatenated field and add parsed parameters
        delete loan.parameters_concat;
        loan.stateParameters = stateParameters;
        
        return loan;
    }
    
    /**
     * Get dashboard summary with optimized aggregations
     */
    static async getDashboardSummary() {
        try {
            // Single query to get all dashboard metrics
            const summary = await dbAsync.get(`
                SELECT 
                    COUNT(*) as total_loans,
                    COUNT(CASE WHEN isPaid = 0 AND isRefinanced = 0 AND isDefaulted = 0 THEN 1 END) as active_loans,
                    COUNT(CASE WHEN isPaid = 1 THEN 1 END) as paid_loans,
                    COUNT(CASE WHEN isRefinanced = 1 THEN 1 END) as refinanced_loans,
                    COUNT(CASE WHEN isDefaulted = 1 THEN 1 END) as defaulted_loans,
                    SUM(CASE WHEN isPaid = 0 AND isRefinanced = 0 AND isDefaulted = 0 THEN loanAmount ELSE 0 END) as active_principal,
                    COUNT(CASE WHEN date(loanDate) >= date('now', '-7 days') THEN 1 END) as recent_loans,
                    COUNT(CASE WHEN date(loanDate) <= date('now', '-36 months') AND isPaid = 0 AND isRefinanced = 0 AND isDefaulted = 0 THEN 1 END) as loans_nearing_cap
                FROM loans
            `);
            
            // Get state distribution in one query
            const stateDistribution = await dbAsync.all(`
                SELECT state, 
                       COUNT(*) as count,
                       COUNT(CASE WHEN isPaid = 0 AND isRefinanced = 0 AND isDefaulted = 0 THEN 1 END) as active_count
                FROM loans 
                GROUP BY state 
                ORDER BY count DESC
            `);
            
            return {
                ...summary,
                stateDistribution
            };
            
        } catch (error) {
            throw new DatabaseError('Failed to get dashboard summary', error);
        }
    }
    
    /**
     * Get monthly analytics with optimized aggregation
     */
    static async getMonthlyAnalytics(year = new Date().getFullYear()) {
        try {
            const analytics = await dbAsync.all(`
                SELECT 
                    strftime('%m', loanDate) as month,
                    state,
                    COUNT(*) as loan_count,
                    SUM(loanAmount) as total_amount,
                    COUNT(CASE WHEN isPaid = 1 THEN 1 END) as paid_count,
                    COUNT(CASE WHEN isDefaulted = 1 THEN 1 END) as defaulted_count
                FROM loans 
                WHERE strftime('%Y', loanDate) = ?
                GROUP BY strftime('%m', loanDate), state
                ORDER BY month, state
            `, [year.toString()]);
            
            return analytics;
            
        } catch (error) {
            throw new DatabaseError('Failed to get monthly analytics', error);
        }
    }
}

module.exports = LoanModelOptimized;