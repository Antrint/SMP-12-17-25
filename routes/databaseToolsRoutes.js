/**
 * Database Tools API Routes
 * RESTful endpoints for database utilities accessible from web interface
 */

const express = require('express');
const router = express.Router();
const { DatabaseUtils } = require('../utils');
const BackupManager = require('../backup/backupManager');

// Initialize backup manager
const backupManager = new BackupManager();

/**
 * GET /api/database-tools/stats
 * Get database statistics
 */
router.get('/stats', async (req, res) => {
    try {
        const stats = await DatabaseUtils.getDatabaseStats();
        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error('Error getting database stats:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/database-tools/health
 * Run database health check
 */
router.get('/health', async (req, res) => {
    try {
        const health = await DatabaseUtils.checkIntegrity();
        res.json({
            success: true,
            data: health
        });
    } catch (error) {
        console.error('Error checking database health:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/database-tools/optimize
 * Optimize database performance
 */
router.post('/optimize', async (req, res) => {
    try {
        const result = await DatabaseUtils.optimizeDatabase();
        res.json({
            success: true,
            data: result,
            message: 'Database optimization completed successfully'
        });
    } catch (error) {
        console.error('Error optimizing database:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/database-tools/maintenance
 * Perform database maintenance
 */
router.post('/maintenance', async (req, res) => {
    try {
        const result = await DatabaseUtils.performMaintenance();
        res.json({
            success: true,
            data: result,
            message: 'Database maintenance completed successfully'
        });
    } catch (error) {
        console.error('Error during database maintenance:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/database-tools/search
 * Global database search
 */
router.get('/search', async (req, res) => {
    try {
        const { q: searchTerm, tables } = req.query;
        
        if (!searchTerm) {
            return res.status(400).json({
                success: false,
                error: 'Search term is required'
            });
        }
        
        const searchTables = tables ? tables.split(',') : null;
        const results = await DatabaseUtils.globalSearch(searchTerm, searchTables);
        
        res.json({
            success: true,
            data: results
        });
    } catch (error) {
        console.error('Error during global search:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/database-tools/loan/:loanId
 * Get complete loan details
 */
router.get('/loan/:loanId', async (req, res) => {
    try {
        const { loanId } = req.params;
        const loan = await DatabaseUtils.getLoanComplete(loanId);
        
        res.json({
            success: true,
            data: loan
        });
    } catch (error) {
        console.error('Error getting loan details:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/database-tools/table/:tableName
 * Get table information
 */
router.get('/table/:tableName', async (req, res) => {
    try {
        const { tableName } = req.params;
        const info = await DatabaseUtils.getTableInfo(tableName);
        
        res.json({
            success: true,
            data: info
        });
    } catch (error) {
        console.error('Error getting table info:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/database-tools/backup
 * Create manual backup
 */
router.post('/backup', async (req, res) => {
    try {
        const { type = 'manual', description = '' } = req.body;
        const backupInfo = await backupManager.createBackup(type, description);
        
        res.json({
            success: true,
            data: backupInfo,
            message: 'Backup created successfully'
        });
    } catch (error) {
        console.error('Error creating backup:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/database-tools/backups
 * List available backups
 */
router.get('/backups', async (req, res) => {
    try {
        const backups = backupManager.listBackups();
        const stats = backupManager.getBackupStats();
        
        res.json({
            success: true,
            data: {
                backups: backups,
                stats: stats
            }
        });
    } catch (error) {
        console.error('Error listing backups:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * POST /api/database-tools/backup/restore
 * Restore from backup
 */
router.post('/backup/restore', async (req, res) => {
    try {
        const { filename, targetPath } = req.body;
        
        if (!filename) {
            return res.status(400).json({
                success: false,
                error: 'Backup filename is required'
            });
        }
        
        const restoredPath = await backupManager.restoreFromBackup(filename, targetPath);
        
        res.json({
            success: true,
            data: { restoredPath },
            message: 'Backup restored successfully'
        });
    } catch (error) {
        console.error('Error restoring backup:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

/**
 * GET /api/database-tools/migrations
 * Get migration status (if migration system exists)
 */
router.get('/migrations', async (req, res) => {
    try {
        // This would integrate with your migration system
        // For now, return a placeholder
        res.json({
            success: true,
            data: {
                available: [],
                applied: [],
                message: 'Migration status endpoint - integrate with your migrate.js system'
            }
        });
    } catch (error) {
        console.error('Error getting migration status:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
});

module.exports = router;