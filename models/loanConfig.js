const { dbAsync } = require('../db');
const { DatabaseError, NotFoundError } = require('../utils/errors');
const cacheService = require('../services/cacheService');

class LoanConfigModel {
    // Cache TTL settings for different types of config data
    static cacheTTL = {
        singleConfig: 3600,    // 1 hour - configs don't change often
        allConfigs: 1800,      // 30 minutes - list might be accessed frequently
        configStats: 600       // 10 minutes - stats can be refreshed more often
    };

    static async findByState(stateCode, useCache = true) {
        try {
            const cacheKey = cacheService.keys.config(stateCode);
            
            // Try cache first if enabled
            if (useCache) {
                const cached = await cacheService.get(cacheKey);
                if (cached) {
                    return cached;
                }
            }
            
            const config = await dbAsync.get(
                "SELECT * FROM loan_configs WHERE state_code = ?",
                [stateCode]
            );
            
            // Cache the result if found
            if (config && useCache) {
                await cacheService.set(cacheKey, config, this.cacheTTL.singleConfig);
            }
            
            return config;
        } catch (error) {
            throw new DatabaseError('Failed to find loan configuration', error);
        }
    }

    static async findAll(useCache = true) {
        try {
            const cacheKey = cacheService.keys.configList();
            
            // Try cache first if enabled
            if (useCache) {
                const cached = await cacheService.get(cacheKey);
                if (cached) {
                    return cached;
                }
            }
            
            const configs = await dbAsync.all(
                "SELECT * FROM loan_configs ORDER BY state_code"
            );
            
            // Cache the result
            if (useCache) {
                await cacheService.set(cacheKey, configs, this.cacheTTL.allConfigs);
                
                // Also cache individual configs for faster single lookups
                for (const config of configs) {
                    const singleCacheKey = cacheService.keys.config(config.state_code);
                    await cacheService.set(singleCacheKey, config, this.cacheTTL.singleConfig);
                }
            }
            
            return configs;
        } catch (error) {
            throw new DatabaseError('Failed to fetch loan configurations', error);
        }
    }

    // Get configuration with calculation defaults
    static async getConfigWithDefaults(stateCode, useCache = true) {
        try {
            const cacheKey = `config:${stateCode}:with_defaults`;
            
            if (useCache) {
                const cached = await cacheService.get(cacheKey);
                if (cached) {
                    return cached;
                }
            }
            
            const config = await this.findByState(stateCode, useCache);
            if (!config) {
                throw new NotFoundError(`Loan configuration for state ${stateCode}`);
            }
            
            // Add calculated defaults and validation rules
            const configWithDefaults = {
                ...config,
                // Validation rules based on state
                validation: {
                    maxLoanAmount: this.getMaxLoanAmount(stateCode),
                    minLoanAmount: this.getMinLoanAmount(stateCode),
                    allowedChargeTypes: this.getAllowedChargeTypes(stateCode)
                },
                // Calculated fields
                effectiveInterestRate: config.default_interest_rate || 0,
                effectiveAdminFee: config.admin_fee_amount || 0,
                calculationMethod: config.calc_method || 'simple'
            };
            
            if (useCache) {
                await cacheService.set(cacheKey, configWithDefaults, this.cacheTTL.singleConfig);
            }
            
            return configWithDefaults;
        } catch (error) {
            if (error instanceof NotFoundError) throw error;
            throw new DatabaseError('Failed to get configuration with defaults', error);
        }
    }

    // Get configuration statistics (cached for performance)
    static async getConfigStats(useCache = true) {
        try {
            const cacheKey = 'configs:stats';
            
            if (useCache) {
                const cached = await cacheService.get(cacheKey);
                if (cached) {
                    return cached;
                }
            }
            
            const stats = await dbAsync.get(`
                SELECT 
                    COUNT(*) as total_configs,
                    COUNT(CASE WHEN default_interest_rate IS NOT NULL THEN 1 END) as configs_with_interest,
                    COUNT(CASE WHEN admin_fee_amount IS NOT NULL THEN 1 END) as configs_with_admin_fee,
                    AVG(CASE WHEN default_interest_rate IS NOT NULL THEN default_interest_rate END) as avg_interest_rate,
                    AVG(CASE WHEN admin_fee_amount IS NOT NULL THEN admin_fee_amount END) as avg_admin_fee,
                    MAX(updated_at) as last_updated
                FROM loan_configs
            `);
            
            if (useCache) {
                await cacheService.set(cacheKey, stats, this.cacheTTL.configStats);
            }
            
            return stats;
        } catch (error) {
            throw new DatabaseError('Failed to get configuration statistics', error);
        }
    }

    static async update(stateCode, configData) {
        try {
            const {
                default_interest_rate,
                admin_fee_amount,
                annual_fee_rate,
                max_term_months,
                calc_method,
                min_return_percentage
            } = configData;
            
            const result = await dbAsync.run(
                `UPDATE loan_configs SET 
                    default_interest_rate = ?, 
                    admin_fee_amount = ?, 
                    annual_fee_rate = ?, 
                    max_term_months = ?, 
                    calc_method = ?, 
                    min_return_percentage = ?,
                    updated_at = CURRENT_TIMESTAMP
                WHERE state_code = ?`,
                [
                    default_interest_rate,
                    admin_fee_amount,
                    annual_fee_rate,
                    max_term_months,
                    calc_method,
                    min_return_percentage,
                    stateCode
                ]
            );
            
            if (result.changes === 0) {
                throw new NotFoundError('Loan configuration');
            }
            
            // Invalidate all related cache entries
            await this.invalidateConfigCache(stateCode);
            
            return result;
        } catch (error) {
            if (error instanceof NotFoundError) throw error;
            throw new DatabaseError('Failed to update loan configuration', error);
        }
    }

    static async create(configData) {
        try {
            const {
                state_code,
                default_interest_rate,
                admin_fee_amount,
                annual_fee_rate,
                max_term_months,
                calc_method,
                min_return_percentage
            } = configData;
            
            const result = await dbAsync.run(
                `INSERT INTO loan_configs (
                    state_code, default_interest_rate, admin_fee_amount, 
                    annual_fee_rate, max_term_months, calc_method, min_return_percentage
                ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [
                    state_code,
                    default_interest_rate,
                    admin_fee_amount,
                    annual_fee_rate,
                    max_term_months,
                    calc_method,
                    min_return_percentage
                ]
            );
            
            // Invalidate cache since we added a new config
            await this.invalidateConfigCache();
            
            return { id: result.id, state_code };
        } catch (error) {
            throw new DatabaseError('Failed to create loan configuration', error);
        }
    }

    // Cache invalidation helper
    static async invalidateConfigCache(stateCode = null) {
        try {
            if (stateCode) {
                // Invalidate specific state cache
                await cacheService.delete(cacheService.keys.config(stateCode));
                await cacheService.delete(`config:${stateCode}:with_defaults`);
            } else {
                // Invalidate all config cache
                await cacheService.deletePattern('config:*');
                await cacheService.deletePattern('configs:*');
            }
            
            // Always invalidate list cache and stats
            await cacheService.delete(cacheService.keys.configList());
            await cacheService.delete('configs:stats');
            
        } catch (error) {
            console.warn('Failed to invalidate config cache:', error);
        }
    }

    // Helper methods for validation rules
    static getMaxLoanAmount(stateCode) {
        const limits = {
            'CO': 500000, // Colorado limit
            'IL': 250000, // Illinois limit
            'TN': 300000, // Tennessee limit
            'OH': 400000  // Ohio limit
        };
        return limits[stateCode] || 100000; // Default limit
    }

    static getMinLoanAmount(stateCode) {
        const limits = {
            'CO': 1000,
            'IL': 1500,
            'TN': 1000,
            'OH': 2000
        };
        return limits[stateCode] || 1000; // Default minimum
    }

    static getAllowedChargeTypes(stateCode) {
        const allowedTypes = {
            'CO': ['application_fee', 'processing_fee', 'insurance'],
            'IL': ['admin_fee', 'processing_fee'],
            'TN': ['origination_fee', 'processing_fee'],
            'OH': ['application_fee', 'admin_fee', 'insurance']
        };
        return allowedTypes[stateCode] || ['processing_fee']; // Default types
    }

    // Preload all configs into cache (useful for application startup)
    static async preloadCache() {
        try {
            console.log('Preloading loan configurations into cache...');
            
            // Load all configs which will cache them individually too
            await this.findAll(true);
            
            // Load config statistics
            await this.getConfigStats(true);
            
            // Load configs with defaults for each state
            const configs = await this.findAll(false); // Get from cache
            for (const config of configs) {
                await this.getConfigWithDefaults(config.state_code, true);
            }
            
            console.log(`Preloaded ${configs.length} loan configurations into cache`);
            return configs.length;
        } catch (error) {
            console.error('Failed to preload config cache:', error);
            throw error;
        }
    }

    // Get cache statistics for monitoring
    static async getCacheStats() {
        try {
            const stats = {
                configsInCache: 0,
                listCached: false,
                statsCached: false,
                configsWithDefaults: 0
            };
            
            // Check if list is cached
            const listCached = await cacheService.get(cacheService.keys.configList());
            stats.listCached = !!listCached;
            
            // Check if stats are cached
            const statsCached = await cacheService.get('configs:stats');
            stats.statsCached = !!statsCached;
            
            // Count individual configs in cache
            const allConfigs = await this.findAll(false);
            for (const config of allConfigs) {
                const cached = await cacheService.get(cacheService.keys.config(config.state_code));
                if (cached) stats.configsInCache++;
                
                const withDefaults = await cacheService.get(`config:${config.state_code}:with_defaults`);
                if (withDefaults) stats.configsWithDefaults++;
            }
            
            return stats;
        } catch (error) {
            console.error('Failed to get config cache stats:', error);
            return null;
        }
    }
}

module.exports = LoanConfigModel;