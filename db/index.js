/**
 * Unified Database Module
 *
 * This module provides a single point of access for database operations.
 * It consolidates the previous db.js and config/pooledDb.js into one module.
 *
 * Usage:
 *   const { dbAsync, pool, initializeDatabase } = require('./db');
 *
 *   // Simple queries (most common use case)
 *   const rows = await dbAsync.all('SELECT * FROM loans');
 *
 *   // Transactions
 *   await dbAsync.transaction(async () => {
 *       await dbAsync.run('INSERT INTO ...');
 *       await dbAsync.run('UPDATE ...');
 *   });
 *
 *   // Pool stats (for monitoring)
 *   const stats = pool.getStats();
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// Get database path from environment or use default
// This allows overriding for test servers
const getDbPath = () => {
    if (process.env.DATABASE_PATH) {
        // If it's an absolute path, use it directly
        if (path.isAbsolute(process.env.DATABASE_PATH)) {
            return process.env.DATABASE_PATH;
        }
        // Otherwise, resolve relative to project root
        return path.resolve(process.cwd(), process.env.DATABASE_PATH);
    }
    // Default path
    return path.resolve(process.cwd(), 'multi_state_loans.db');
};

const dbPath = getDbPath();

// Connection pool for high-performance scenarios
class ConnectionPool {
    constructor(dbPath, options = {}) {
        this.dbPath = dbPath;
        this.minConnections = options.minConnections || 2;
        this.maxConnections = options.maxConnections || 10;
        this.idleTimeout = options.idleTimeout || 30000;
        this.connections = [];
        this.activeConnections = new Set();
        this.waitingQueue = [];
        this.initialized = false;
        this.stats = {
            created: 0,
            destroyed: 0,
            acquired: 0,
            released: 0,
            waiting: 0,
            errors: 0,
            queries: 0
        };

        this.initializePromise = null;
        this.cleanupInterval = null;
    }

    async initialize() {
        if (this.initialized) return;

        this.initializePromise = this._doInitialize();
        await this.initializePromise;
        this.initialized = true;

        // Start cleanup interval
        this.cleanupInterval = setInterval(() => {
            this.cleanupIdleConnections();
        }, this.idleTimeout / 2);
    }

    async _doInitialize() {
        const promises = [];
        for (let i = 0; i < this.minConnections; i++) {
            promises.push(this.createConnection());
        }
        await Promise.all(promises);
    }

    createConnection() {
        return new Promise((resolve, reject) => {
            const db = new sqlite3.Database(this.dbPath, sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE, (err) => {
                if (err) {
                    this.stats.errors++;
                    reject(err);
                    return;
                }

                // Configure database settings
                db.run("PRAGMA foreign_keys = ON");
                db.run("PRAGMA journal_mode = WAL");
                db.run("PRAGMA synchronous = NORMAL");
                db.run("PRAGMA temp_store = MEMORY");
                db.run("PRAGMA mmap_size = 268435456"); // 256MB

                const connection = {
                    db,
                    id: Date.now() + Math.random(),
                    createdAt: Date.now(),
                    lastUsedAt: Date.now(),
                    inUse: false
                };

                this.connections.push(connection);
                this.stats.created++;

                resolve(connection);
            });
        });
    }

    async acquire() {
        if (!this.initialized) {
            await this.initialize();
        }

        return new Promise((resolve, reject) => {
            const availableConnection = this.connections.find(conn => !conn.inUse);

            if (availableConnection) {
                availableConnection.inUse = true;
                availableConnection.lastUsedAt = Date.now();
                this.activeConnections.add(availableConnection);
                this.stats.acquired++;
                resolve(availableConnection);
                return;
            }

            if (this.connections.length < this.maxConnections) {
                this.createConnection()
                    .then((newConnection) => {
                        newConnection.inUse = true;
                        this.activeConnections.add(newConnection);
                        this.stats.acquired++;
                        resolve(newConnection);
                    })
                    .catch(reject);
                return;
            }

            this.stats.waiting++;
            this.waitingQueue.push({ resolve, reject, timestamp: Date.now() });

            setTimeout(() => {
                const index = this.waitingQueue.findIndex(item => item.resolve === resolve);
                if (index !== -1) {
                    this.waitingQueue.splice(index, 1);
                    this.stats.waiting--;
                    reject(new Error('Connection acquisition timeout'));
                }
            }, 5000);
        });
    }

    release(connection) {
        if (!connection || !this.activeConnections.has(connection)) {
            return;
        }

        connection.inUse = false;
        connection.lastUsedAt = Date.now();
        this.activeConnections.delete(connection);
        this.stats.released++;

        if (this.waitingQueue.length > 0) {
            const waiting = this.waitingQueue.shift();
            this.stats.waiting--;

            connection.inUse = true;
            this.activeConnections.add(connection);
            this.stats.acquired++;
            waiting.resolve(connection);
        }
    }

    cleanupIdleConnections() {
        const now = Date.now();
        const connectionsToRemove = [];

        for (const connection of this.connections) {
            if (!connection.inUse &&
                (now - connection.lastUsedAt) > this.idleTimeout &&
                this.connections.length > this.minConnections) {
                connectionsToRemove.push(connection);
            }
        }

        for (const connection of connectionsToRemove) {
            this.destroyConnection(connection);
        }
    }

    destroyConnection(connection) {
        const index = this.connections.indexOf(connection);
        if (index !== -1) {
            this.connections.splice(index, 1);
            connection.db.close();
            this.stats.destroyed++;
        }
    }

    async close() {
        if (this.cleanupInterval) {
            clearInterval(this.cleanupInterval);
            this.cleanupInterval = null;
        }

        for (const connection of this.connections) {
            await new Promise(resolve => {
                connection.db.close(resolve);
            });
        }

        this.connections = [];
        this.activeConnections.clear();
        this.waitingQueue = [];
        this.initialized = false;
    }

    getStats() {
        return {
            ...this.stats,
            totalConnections: this.connections.length,
            activeConnections: this.activeConnections.size,
            idleConnections: this.connections.length - this.activeConnections.size,
            waitingRequests: this.waitingQueue.length
        };
    }
}

// Create pool instance
const pool = new ConnectionPool(dbPath);

// Primary database connection for simple operations
let db = null;
let dbHealthStatus = {
    isHealthy: false,
    lastCheck: null,
    error: null,
    connectionCount: 0,
    queryCount: 0
};

// Create primary database connection
function createDatabaseConnection() {
    return new Promise((resolve, reject) => {
        if (db) {
            db.close(() => {
                db = null;
            });
        }

        console.log(`Connecting to database: ${dbPath}`);

        db = new sqlite3.Database(dbPath, sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE, (err) => {
            if (err) {
                dbHealthStatus.isHealthy = false;
                dbHealthStatus.error = err.message;
                console.error("Error opening database:", err.message);
                reject(err);
            } else {
                dbHealthStatus.connectionCount++;
                console.log("Database connected successfully.");

                db.run("PRAGMA foreign_keys = ON");
                db.run("PRAGMA journal_mode = WAL");
                db.run("PRAGMA synchronous = NORMAL");

                dbHealthStatus.isHealthy = true;
                dbHealthStatus.error = null;
                dbHealthStatus.lastCheck = new Date();
                console.log("Database settings configured.");

                resolve(db);
            }
        });
    });
}

// Promisified database methods
const dbAsync = {
    get db() { return db; },

    get: (sql, params = []) => {
        return new Promise((resolve, reject) => {
            if (!db) {
                reject(new Error('Database not initialized'));
                return;
            }

            dbHealthStatus.queryCount++;
            pool.stats.queries++;

            db.get(sql, params, (err, row) => {
                if (err) reject(err);
                else resolve(row);
            });
        });
    },

    all: (sql, params = []) => {
        return new Promise((resolve, reject) => {
            if (!db) {
                reject(new Error('Database not initialized'));
                return;
            }

            dbHealthStatus.queryCount++;
            pool.stats.queries++;

            db.all(sql, params, (err, rows) => {
                if (err) reject(err);
                else resolve(rows);
            });
        });
    },

    run: (sql, params = []) => {
        return new Promise((resolve, reject) => {
            if (!db) {
                reject(new Error('Database not initialized'));
                return;
            }

            dbHealthStatus.queryCount++;
            pool.stats.queries++;

            db.run(sql, params, function(err) {
                if (err) reject(err);
                else resolve({ lastID: this.lastID, id: this.lastID, changes: this.changes });
            });
        });
    },

    transaction: async (callback) => {
        try {
            await dbAsync.run("BEGIN TRANSACTION");
            const result = await callback();
            await dbAsync.run("COMMIT");
            return result;
        } catch (error) {
            try {
                await dbAsync.run("ROLLBACK");
            } catch (rollbackError) {
                console.error('Error rolling back transaction:', rollbackError);
            }
            throw error;
        }
    }
};

// Initialize database tables
async function initializeTables() {
    try {
        // Users table
        await dbAsync.run(`CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            firstName TEXT NOT NULL,
            lastName TEXT NOT NULL,
            role TEXT DEFAULT 'user' CHECK(role IN ('user', 'admin')),
            createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
            lastLogin DATETIME
        )`);

        // Loans table - with corrected FK constraints
        await dbAsync.run(`CREATE TABLE IF NOT EXISTS loans (
            id TEXT PRIMARY KEY,
            firstName TEXT NOT NULL,
            lastName TEXT NOT NULL,
            borrowerName TEXT NOT NULL,
            loanNumber TEXT NOT NULL,
            loanAmount REAL NOT NULL,
            loanDate TEXT NOT NULL,
            state TEXT NOT NULL DEFAULT 'CO',
            additionalChargeType TEXT,
            additionalCharge REAL DEFAULT 0,
            accumulated_additional_charges REAL DEFAULT 0,
            isPaid INTEGER DEFAULT 0,
            datePaid TEXT,
            actualPayoffReceived REAL,
            isRefinanced INTEGER DEFAULT 0,
            dateRefinanced TEXT,
            refinancedIntoLoanId TEXT,
            refinancedFromLoanId TEXT,
            principalFromRollover REAL DEFAULT 0,
            isDefaulted INTEGER DEFAULT 0,
            defaultType TEXT,
            defaultDate TEXT,
            recoveredAmount REAL,
            defaultReason TEXT,
            defaultNotes TEXT,
            deferredInterest REAL DEFAULT 0,
            deferredPrincipal REAL DEFAULT 0,
            deferredDeferralCharges REAL DEFAULT 0,
            notes TEXT,
            createdBy INTEGER NOT NULL,
            dateAdded DATETIME DEFAULT CURRENT_TIMESTAMP,
            lastModified DATETIME DEFAULT CURRENT_TIMESTAMP,
            modifiedBy INTEGER NOT NULL,
            FOREIGN KEY (createdBy) REFERENCES users(id) ON DELETE RESTRICT,
            FOREIGN KEY (modifiedBy) REFERENCES users(id) ON DELETE RESTRICT,
            FOREIGN KEY (refinancedIntoLoanId) REFERENCES loans(id) ON DELETE SET NULL,
            FOREIGN KEY (refinancedFromLoanId) REFERENCES loans(id) ON DELETE SET NULL
        )`);

        // User state permissions
        await dbAsync.run(`CREATE TABLE IF NOT EXISTS user_state_permissions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            state_code TEXT NOT NULL,
            enabled INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            created_by INTEGER,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
            FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
            UNIQUE(user_id, state_code)
        )`);

        // Transactions
        await dbAsync.run(`CREATE TABLE IF NOT EXISTS transactions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            loan_id TEXT NOT NULL,
            type TEXT NOT NULL,
            amount REAL NOT NULL,
            transaction_date TEXT NOT NULL,
            description TEXT,
            created_by INTEGER,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE,
            FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
        )`);

        // Audit logs
        await dbAsync.run(`CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            table_name TEXT NOT NULL,
            record_id TEXT NOT NULL,
            action TEXT NOT NULL,
            field_name TEXT,
            old_value TEXT,
            new_value TEXT,
            changed_by INTEGER,
            change_timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (changed_by) REFERENCES users(id) ON DELETE SET NULL
        )`);

        // Loan state parameters
        await dbAsync.run(`CREATE TABLE IF NOT EXISTS loan_state_parameters (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            loan_id TEXT NOT NULL,
            parameter_name TEXT NOT NULL,
            parameter_value TEXT,
            parameter_type TEXT DEFAULT 'string',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (loan_id) REFERENCES loans(id) ON DELETE CASCADE
        )`);

        // Loan configs
        await dbAsync.run(`CREATE TABLE IF NOT EXISTS loan_configs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            state_code TEXT UNIQUE NOT NULL,
            default_interest_rate REAL,
            admin_fee_amount REAL,
            annual_fee_rate REAL,
            max_term_months INTEGER,
            calc_method TEXT NOT NULL,
            min_return_percentage REAL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        console.log("Database tables initialized.");
    } catch (error) {
        console.error("Error initializing database tables:", error);
        throw error;
    }
}

// Initialize database connection and tables
async function initializeDbConnection() {
    try {
        if (!db) {
            await createDatabaseConnection();
        }
        await initializeTables();
        await pool.initialize();
        console.log('Database initialization completed with connection pooling.');
        return true;
    } catch (error) {
        console.error('Failed to initialize database:', error);
        throw error;
    }
}

// Clean shutdown
async function closeDatabase() {
    try {
        await pool.close();

        if (db) {
            await new Promise((resolve) => {
                db.close((err) => {
                    if (err) console.error('Database close error:', err.message);
                    else console.log('Database connection closed successfully');
                    resolve();
                });
            });
            db = null;
            dbHealthStatus.isHealthy = false;
        }
        return true;
    } catch (error) {
        console.error('Error during database shutdown:', error);
        return false;
    }
}

// Health check
function getDbHealth() {
    return {
        ...dbHealthStatus,
        pool: pool.getStats()
    };
}

// Initialize on module load - create connection and initialize tables
createDatabaseConnection()
    .then(() => initializeTables())
    .then(() => pool.initialize())
    .then(() => console.log('Database initialization completed with connection pooling.'))
    .catch((error) => {
        console.warn('Initial database initialization failed:', error.message);
    });

// Graceful shutdown handlers
process.on('SIGINT', async () => {
    console.log('Shutting down database connections...');
    await closeDatabase();
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('Shutting down database connections...');
    await closeDatabase();
    process.exit(0);
});

module.exports = {
    // Core exports
    db,
    dbAsync,
    pool,
    dbPath,

    // Initialization
    initializeDbConnection,
    initializeDatabase: initializeDbConnection, // Alias for compatibility

    // Shutdown
    closeDatabase,
    closePool: () => pool.close(), // Alias for pooledDb.js compatibility

    // Health and stats
    getDbHealth,
    getPoolStats: () => pool.getStats(), // Alias for pooledDb.js compatibility
    getDbStats: () => ({
        queryCount: dbHealthStatus.queryCount,
        connectionCount: dbHealthStatus.connectionCount,
        pool: pool.getStats()
    })
};
