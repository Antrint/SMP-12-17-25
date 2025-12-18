const { dbAsync } = require('../db');
const { DatabaseError } = require('../utils/errors');

class TransactionModel {
    static async create(transactionData) {
        try {
            const { loan_id, type, amount, transaction_date, description, created_by } = transactionData;
            
            const result = await dbAsync.run(
                `INSERT INTO transactions (loan_id, type, amount, transaction_date, description, created_by)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [loan_id, type, amount, transaction_date, description, created_by]
            );
            
            return { id: result.id };
        } catch (error) {
            throw new DatabaseError('Failed to create transaction', error);
        }
    }

    static async findByLoanId(loanId) {
        try {
            const transactions = await dbAsync.all(
                `SELECT t.*, u.firstName, u.lastName 
                 FROM transactions t
                 LEFT JOIN users u ON t.created_by = u.id
                 WHERE t.loan_id = ?
                 ORDER BY t.transaction_date DESC, t.created_at DESC`,
                [loanId]
            );
            return transactions;
        } catch (error) {
            throw new DatabaseError('Failed to fetch transactions', error);
        }
    }

    static async findAll(options = {}) {
        try {
            let query = `
                SELECT t.*, u.firstName, u.lastName, l.loanNumber, l.borrowerName
                FROM transactions t
                LEFT JOIN users u ON t.created_by = u.id
                LEFT JOIN loans l ON t.loan_id = l.id
            `;
            
            const conditions = [];
            const params = [];
            
            if (options.type) {
                conditions.push("t.type = ?");
                params.push(options.type);
            }
            
            if (options.startDate) {
                conditions.push("t.transaction_date >= ?");
                params.push(options.startDate);
            }
            
            if (options.endDate) {
                conditions.push("t.transaction_date <= ?");
                params.push(options.endDate);
            }
            
            if (conditions.length > 0) {
                query += " WHERE " + conditions.join(" AND ");
            }
            
            query += " ORDER BY t.transaction_date DESC, t.created_at DESC";
            
            if (options.limit) {
                query += " LIMIT ?";
                params.push(options.limit);
            }
            
            const transactions = await dbAsync.all(query, params);
            return transactions;
        } catch (error) {
            throw new DatabaseError('Failed to fetch transactions', error);
        }
    }

    static async calculateLoanBalance(loanId) {
        try {
            const result = await dbAsync.get(
                `SELECT 
                    SUM(CASE 
                        WHEN type IN ('payment', 'recovery') THEN -amount
                        WHEN type IN ('fee', 'interest_accrual', 'rollover_in') THEN amount
                        WHEN type = 'rollover_out' THEN 0
                        WHEN type = 'loss_writeoff' THEN 0
                        ELSE amount
                    END) as balance
                 FROM transactions
                 WHERE loan_id = ?`,
                [loanId]
            );
            
            return result?.balance || 0;
        } catch (error) {
            throw new DatabaseError('Failed to calculate loan balance', error);
        }
    }

    static async getSummaryByType(startDate, endDate) {
        try {
            const summary = await dbAsync.all(
                `SELECT 
                    type,
                    COUNT(*) as count,
                    SUM(amount) as total_amount
                 FROM transactions
                 WHERE transaction_date BETWEEN ? AND ?
                 GROUP BY type
                 ORDER BY total_amount DESC`,
                [startDate, endDate]
            );
            return summary;
        } catch (error) {
            throw new DatabaseError('Failed to get transaction summary', error);
        }
    }
}

module.exports = TransactionModel;