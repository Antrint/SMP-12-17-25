const { dbAsync } = require('../db');
const { DatabaseError } = require('../utils/errors');

class AuditLogModel {
    static async create(logData) {
        try {
            const { table_name, record_id, action, field_name, old_value, new_value, changed_by } = logData;
            
            const result = await dbAsync.run(
                `INSERT INTO audit_logs (table_name, record_id, action, field_name, old_value, new_value, changed_by)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [table_name, record_id, action, field_name, old_value, new_value, changed_by]
            );
            
            return { id: result.id };
        } catch (error) {
            console.error('Error creating audit log:', error);
            // Don't throw - audit logging should not break the main operation
        }
    }

    static async createBatch(logs) {
        try {
            for (const log of logs) {
                await this.create(log);
            }
        } catch (error) {
            console.error('Error creating batch audit logs:', error);
        }
    }

    static async findByRecord(tableName, recordId, options = {}) {
        try {
            let query = `
                SELECT al.*, u.firstName, u.lastName, u.username
                FROM audit_logs al
                LEFT JOIN users u ON al.changed_by = u.id
                WHERE al.table_name = ? AND al.record_id = ?
            `;
            
            const params = [tableName, recordId];
            
            if (options.action) {
                query += " AND al.action = ?";
                params.push(options.action);
            }
            
            query += " ORDER BY al.change_timestamp DESC";
            
            if (options.limit) {
                query += " LIMIT ?";
                params.push(options.limit);
            }
            
            const logs = await dbAsync.all(query, params);
            return logs;
        } catch (error) {
            throw new DatabaseError('Failed to fetch audit logs', error);
        }
    }

    static async findByUser(userId, options = {}) {
        try {
            let query = `
                SELECT al.*, u.firstName, u.lastName, u.username
                FROM audit_logs al
                LEFT JOIN users u ON al.changed_by = u.id
                WHERE al.changed_by = ?
            `;
            
            const params = [userId];
            
            if (options.startDate) {
                query += " AND al.change_timestamp >= ?";
                params.push(options.startDate);
            }
            
            if (options.endDate) {
                query += " AND al.change_timestamp <= ?";
                params.push(options.endDate);
            }
            
            query += " ORDER BY al.change_timestamp DESC";
            
            if (options.limit) {
                query += " LIMIT ?";
                params.push(options.limit);
            }
            
            const logs = await dbAsync.all(query, params);
            return logs;
        } catch (error) {
            throw new DatabaseError('Failed to fetch audit logs', error);
        }
    }

    static async findAll(options = {}) {
        try {
            let query = `
                SELECT al.*, u.firstName, u.lastName, u.username
                FROM audit_logs al
                LEFT JOIN users u ON al.changed_by = u.id
            `;
            
            const conditions = [];
            const params = [];
            
            if (options.tableName) {
                conditions.push("al.table_name = ?");
                params.push(options.tableName);
            }
            
            if (options.action) {
                conditions.push("al.action = ?");
                params.push(options.action);
            }
            
            if (options.startDate) {
                conditions.push("al.change_timestamp >= ?");
                params.push(options.startDate);
            }
            
            if (options.endDate) {
                conditions.push("al.change_timestamp <= ?");
                params.push(options.endDate);
            }
            
            if (conditions.length > 0) {
                query += " WHERE " + conditions.join(" AND ");
            }
            
            query += " ORDER BY al.change_timestamp DESC";
            
            if (options.limit) {
                query += " LIMIT ?";
                params.push(options.limit);
            }
            
            const logs = await dbAsync.all(query, params);
            return logs;
        } catch (error) {
            throw new DatabaseError('Failed to fetch audit logs', error);
        }
    }

    // Helper to create audit log with field changes
    static async logFieldChanges(tableName, recordId, action, changes, userId) {
        try {
            if (Array.isArray(changes)) {
                const logs = changes.map(change => ({
                    table_name: tableName,
                    record_id: recordId,
                    action: action,
                    field_name: change.field,
                    old_value: change.oldValue,
                    new_value: change.newValue,
                    changed_by: userId
                }));
                await this.createBatch(logs);
            } else {
                await this.create({
                    table_name: tableName,
                    record_id: recordId,
                    action: action,
                    changed_by: userId
                });
            }
        } catch (error) {
            console.error('Error logging field changes:', error);
        }
    }
}

module.exports = AuditLogModel;