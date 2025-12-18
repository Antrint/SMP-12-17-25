const express = require('express');
const router = express.Router();
const { getDbHealth, getDbStats, dbAsync } = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { asyncHandler } = require('../utils/errors');
const cacheService = require('../services/cacheService');
const LoanConfigModel = require('../models/loanConfig');
const DatabaseOptimizationService = require('../services/databaseOptimizationService');

// Initialize optimization service
const optimizationService = new DatabaseOptimizationService();

/**
 * Health check endpoints for monitoring database and cache performance
 */

// Basic health check
router.get('/', async (req, res) => {
    try {
        const health = {
            status: 'healthy',
            timestamp: new Date().toISOString(),
            services: {
                database: 'unknown',
                cache: 'unknown'
            }
        };

        // Check database health
        try {
            const dbHealth = getDbHealth();
            health.services.database = dbHealth.isHealthy ? 'healthy' : 'unhealthy';
            
            if (!dbHealth.isHealthy) {
                health.status = 'degraded';
                health.services.database = {
                    status: 'unhealthy',
                    error: dbHealth.error,
                    lastCheck: dbHealth.lastCheck
                };
            }
        } catch (error) {
            health.status = 'degraded';
            health.services.database = {
                status: 'error',
                error: error.message
            };
        }

        // Check cache health
        try {
            await cacheService.get('health:check');
            health.services.cache = 'healthy';
        } catch (error) {
            health.status = 'degraded';
            health.services.cache = {
                status: 'unhealthy',
                error: error.message
            };
        }

        const statusCode = health.status === 'healthy' ? 200 : 503;
        res.status(statusCode).json(health);
    } catch (error) {
        res.status(500).json({
            status: 'error',
            error: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Detailed database statistics
router.get('/database', async (req, res) => {
    try {
        const dbStats = getDbStats();
        const dbHealth = getDbHealth();
        
        const stats = {
            health: dbHealth,
            statistics: dbStats,
            performance: {
                preparedStatementsCount: dbStats.preparedStatementsCount,
                totalQueries: dbStats.queryCount,
                connectionCount: dbStats.connectionCount,
                responseTime: dbHealth.responseTime || null
            },
            timestamp: new Date().toISOString()
        };

        res.json(stats);
    } catch (error) {
        res.status(500).json({
            error: 'Failed to get database statistics',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Cache performance statistics
router.get('/cache', async (req, res) => {
    try {
        const cacheStats = {
            isConnected: cacheService.isConnected,
            isRedis: cacheService.isRedis,
            timestamp: new Date().toISOString()
        };

        // Get loan config cache stats
        const configCacheStats = await LoanConfigModel.getCacheStats();
        if (configCacheStats) {
            cacheStats.loanConfigs = configCacheStats;
        }

        // Test cache performance
        const testKey = 'health:cache:test';
        const testValue = { test: true, timestamp: Date.now() };
        
        const startTime = Date.now();
        await cacheService.set(testKey, testValue, 60);
        const setTime = Date.now() - startTime;
        
        const getStartTime = Date.now();
        const retrieved = await cacheService.get(testKey);
        const getTime = Date.now() - getStartTime;
        
        await cacheService.delete(testKey);
        
        cacheStats.performance = {
            setLatency: setTime,
            getLatency: getTime,
            testPassed: JSON.stringify(retrieved) === JSON.stringify(testValue)
        };

        res.json(cacheStats);
    } catch (error) {
        res.status(500).json({
            error: 'Failed to get cache statistics',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Performance optimization endpoint
router.post('/optimize', async (req, res) => {
    try {
        const optimizations = {
            cachePreload: false,
            databaseOptimize: false,
            timestamp: new Date().toISOString()
        };

        // Preload loan config cache
        try {
            await LoanConfigModel.preloadCache();
            optimizations.cachePreload = true;
        } catch (error) {
            optimizations.cachePreloadError = error.message;
        }

        // Run database optimization
        try {
            const { dbAsync } = require('../db');
            await dbAsync.run('PRAGMA optimize');
            optimizations.databaseOptimize = true;
        } catch (error) {
            optimizations.databaseOptimizeError = error.message;
        }

        res.json({
            message: 'Optimization completed',
            results: optimizations
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to run optimizations',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Clear all caches
router.delete('/cache', async (req, res) => {
    try {
        await cacheService.flush();
        
        res.json({
            message: 'All caches cleared successfully',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to clear caches',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Detailed performance metrics
router.get('/metrics', async (req, res) => {
    try {
        const metrics = {
            database: getDbStats(),
            cache: {
                isConnected: cacheService.isConnected,
                isRedis: cacheService.isRedis
            },
            timestamp: new Date().toISOString()
        };

        // Add loan config metrics
        const configStats = await LoanConfigModel.getCacheStats();
        if (configStats) {
            metrics.loanConfigs = configStats;
        }

        // Calculate cache hit rates and other derived metrics
        metrics.derived = {
            avgResponseTime: metrics.database.responseTime || 0,
            queriesPerConnection: metrics.database.connectionCount > 0 
                ? Math.round(metrics.database.queryCount / metrics.database.connectionCount)
                : 0,
            cacheEffectiveness: configStats ? {
                configCacheHitRate: configStats.configsInCache / Math.max(configStats.configsInCache + 1, 1),
                listCached: configStats.listCached,
                statsCached: configStats.statsCached
            } : null
        };

        res.json(metrics);
    } catch (error) {
        res.status(500).json({
            error: 'Failed to get performance metrics',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
});

// Database security statistics endpoint (admin only)
router.get('/db-security', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
    const dbStats = getDbStats();
    const securityStats = dbAsync.secure.getStats();
    
    const stats = {
        database: {
            isHealthy: dbStats.isHealthy,
            totalQueries: dbStats.queryCount,
            preparedStatementsCount: dbStats.preparedStatementsCount
        },
        security: securityStats ? {
            totalQueries: securityStats.totalQueries,
            cacheHits: securityStats.cacheHits,
            cacheMisses: securityStats.cacheMisses,
            cacheHitRate: securityStats.cacheHitRate,
            securityBlocks: securityStats.securityBlocks,
            sanitizedResults: securityStats.sanitizedResults,
            cacheSize: securityStats.cacheSize,
            maxCacheSize: securityStats.maxCacheSize
        } : {
            message: 'Security wrapper not initialized'
        },
        recommendations: [],
        timestamp: new Date().toISOString()
    };
    
    // Add performance recommendations
    if (securityStats) {
        const cacheHitRate = parseFloat(securityStats.cacheHitRate);
        if (cacheHitRate < 70) {
            stats.recommendations.push('Consider increasing prepared statement cache size - hit rate is below 70%');
        }
        
        if (securityStats.securityBlocks > 0) {
            stats.recommendations.push(`${securityStats.securityBlocks} security violations detected - review query patterns`);
        }
        
        if (securityStats.cacheSize >= securityStats.maxCacheSize * 0.8) {
            stats.recommendations.push('Prepared statement cache is near capacity - consider increasing maxCacheSize');
        }
    }
    
    res.json(stats);
}));

// Connection pool statistics endpoint (admin only)
router.get('/db-pool', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
    const poolStats = dbAsync.pooled.getStats();
    const poolHealth = await dbAsync.pooled.healthCheck();
    
    const stats = {
        pool: poolStats ? {
            wrapper: poolStats.wrapper,
            pool: poolStats.pool,
            performance: poolStats.performance,
            recommendations: poolStats.recommendations
        } : {
            message: 'Connection pool not initialized'
        },
        health: poolHealth,
        timestamp: new Date().toISOString()
    };
    
    res.json(stats);
}));

// Database performance comparison endpoint (admin only)
router.get('/db-comparison', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
    const singleConnectionStats = dbAsync.getStats();
    const securityStats = dbAsync.secure.getStats();
    const poolStats = dbAsync.pooled.getStats();
    
    const comparison = {
        singleConnection: {
            queryCount: singleConnectionStats.queryCount,
            preparedStatementsCount: singleConnectionStats.preparedStatementsCount,
            isHealthy: singleConnectionStats.isHealthy
        },
        secureWrapper: securityStats ? {
            totalQueries: securityStats.totalQueries,
            cacheHitRate: securityStats.cacheHitRate,
            securityBlocks: securityStats.securityBlocks,
            sanitizedResults: securityStats.sanitizedResults
        } : null,
        connectionPool: poolStats ? {
            totalQueries: poolStats.wrapper.totalExecuted,
            avgResponseTime: poolStats.wrapper.avgResponseTime,
            errorRate: poolStats.wrapper.errorRate,
            currentConcurrency: poolStats.wrapper.currentConcurrency,
            peakConcurrency: poolStats.wrapper.peakConcurrency,
            connections: poolStats.pool ? poolStats.pool.connections : null
        } : null,
        recommendations: {
            general: [],
            performance: [],
            security: []
        },
        timestamp: new Date().toISOString()
    };
    
    // Generate recommendations based on comparison
    if (poolStats && poolStats.wrapper.avgResponseTime < 100) {
        comparison.recommendations.performance.push('Connection pool showing excellent performance (<100ms avg)');
    } else if (!poolStats) {
        comparison.recommendations.performance.push('Consider using connection pool for better performance under load');
    }
    
    if (securityStats && securityStats.securityBlocks === 0) {
        comparison.recommendations.security.push('No security violations detected - good input validation');
    }
    
    if (poolStats && poolStats.pool && poolStats.pool.connections.waiting > 0) {
        comparison.recommendations.performance.push('Connection pool experiencing waits - consider increasing max connections');
    }
    
    res.json(comparison);
}));

// Advanced database performance report endpoint (admin only)
router.get('/db-performance', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
    try {
        const performanceReport = await optimizationService.getPerformanceReport();
        res.json({
            ...performanceReport,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to generate performance report',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
}));

// Database auto-optimization endpoint (admin only)
router.post('/db-optimize', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
    try {
        const optimizationResult = await optimizationService.performAutoOptimization();
        res.json({
            ...optimizationResult,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to perform database optimization',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
}));

// Reset optimization statistics endpoint (admin only)
router.post('/db-reset-stats', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
    try {
        optimizationService.resetStats();
        res.json({
            message: 'Database optimization statistics reset successfully',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to reset optimization statistics',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
}));

// Query performance tracking endpoint for middleware integration
router.post('/track-query', requireAuth, asyncHandler(async (req, res) => {
    try {
        const { sql, duration, params } = req.body;
        
        if (!sql || duration === undefined) {
            return res.status(400).json({
                error: 'Missing required fields: sql and duration'
            });
        }
        
        optimizationService.trackQuery(sql, duration, params);
        
        res.json({
            message: 'Query tracked successfully',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to track query',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
}));

// Get scheduled optimization status
router.get('/optimization-schedule', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
    try {
        if (!global.scheduledOptimization) {
            return res.status(503).json({
                error: 'Scheduled optimization service not initialized'
            });
        }
        
        const nextRuns = global.scheduledOptimization.getNextScheduledRuns();
        const history = await global.scheduledOptimization.getOptimizationHistory(7); // Last 7 days
        
        res.json({
            nextScheduledRuns: nextRuns,
            recentHistory: history,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to get optimization schedule',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
}));

// Create custom optimization schedule
router.post('/optimization-schedule', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
    try {
        if (!global.scheduledOptimization) {
            return res.status(503).json({
                error: 'Scheduled optimization service not initialized'
            });
        }
        
        const { name, schedule_type, cron_expression, day_of_week, day_of_month, hour, minute } = req.body;
        
        if (!name || !schedule_type) {
            return res.status(400).json({
                error: 'Missing required fields: name and schedule_type'
            });
        }
        
        const scheduleConfig = {
            name,
            schedule_type,
            cron_expression,
            day_of_week,
            day_of_month,
            hour,
            minute
        };
        
        const result = await global.scheduledOptimization.addSchedule(scheduleConfig, req.session.userId);
        
        res.json({
            message: 'Optimization schedule created successfully',
            schedule: result,
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to create optimization schedule',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
}));

// Remove optimization schedule
router.delete('/optimization-schedule/:name', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
    try {
        if (!global.scheduledOptimization) {
            return res.status(503).json({
                error: 'Scheduled optimization service not initialized'
            });
        }
        
        await global.scheduledOptimization.removeSchedule(req.params.name);
        
        res.json({
            message: 'Optimization schedule removed successfully',
            timestamp: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to remove optimization schedule',
            message: error.message,
            timestamp: new Date().toISOString()
        });
    }
}));

module.exports = router;