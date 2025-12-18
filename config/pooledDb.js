/**
 * Pooled Database Module - Backward Compatibility Wrapper
 *
 * This file re-exports from the unified db/index.js module.
 * All new code should import directly from '../db' or '../db/index'.
 *
 * This wrapper exists for backward compatibility with existing imports.
 */

const dbModule = require('../db/index');

// Re-export with same interface as before
module.exports = {
    dbAsync: dbModule.dbAsync,
    pool: dbModule.pool,
    getPoolStats: dbModule.getPoolStats,
    closePool: dbModule.closePool
};
