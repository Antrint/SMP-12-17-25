const { dbAsync } = require('../db');
const bcrypt = require('bcryptjs');
const { DatabaseError, NotFoundError } = require('../utils/errors');
const { DatabaseSecurity, INPUT_LIMITS } = require('../utils/dbSecurity');
const cacheService = require('../services/cacheService');
const { validateEnvironment, config } = require('../config/environment');

class UserModel {
    // Cache TTL settings
    static cacheTTL = {
        user: 1800,           // 30 minutes - user data doesn't change frequently
        userList: 600,        // 10 minutes - list might need fresher data
        permissions: 3600     // 1 hour - permissions change rarely
    };

    static async findById(id, useCache = true) {
        try {
            const cacheKey = cacheService.keys.user(id);
            
            // Try cache first
            if (useCache) {
                const cached = await cacheService.get(cacheKey);
                if (cached) {
                    return cached;
                }
            }
            
            // Validate input
            const validatedId = DatabaseSecurity.validateNumericInput('id', id, 1);
            
            const user = await dbAsync.get(
                "SELECT id, username, email, firstName, lastName, role, createdAt, lastLogin FROM users WHERE id = ?",
                [validatedId]
            );
            
            // Cache the result if found
            if (user && useCache) {
                await cacheService.set(cacheKey, user, this.cacheTTL.user);
            }
            
            return user;
        } catch (error) {
            throw new DatabaseError('Failed to find user', error);
        }
    }

    static async findByUsername(username, useCache = true) {
        try {
            const cacheKey = cacheService.keys.userByUsername(username);
            
            // Try cache first (but only for non-sensitive operations)
            if (useCache) {
                const cached = await cacheService.get(cacheKey);
                if (cached) {
                    return cached;
                }
            }
            
            const user = await dbAsync.get(
                "SELECT * FROM users WHERE username = ?",
                [username]
            );
            
            // Cache the result (with full user data for authentication)
            if (user && useCache) {
                await cacheService.set(cacheKey, user, this.cacheTTL.user);
                
                // Also cache the limited user data under the ID key
                const limitedUser = {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    firstName: user.firstName,
                    lastName: user.lastName,
                    role: user.role,
                    createdAt: user.createdAt,
                    lastLogin: user.lastLogin
                };
                await cacheService.set(cacheService.keys.user(user.id), limitedUser, this.cacheTTL.user);
            }
            
            return user;
        } catch (error) {
            throw new DatabaseError('Failed to find user', error);
        }
    }

    static async findByEmail(email, useCache = true) {
        try {
            // Email lookups are typically for authentication, so we use shorter cache
            const user = await dbAsync.get(
                "SELECT * FROM users WHERE email = ?",
                [email]
            );
            return user;
        } catch (error) {
            throw new DatabaseError('Failed to find user', error);
        }
    }

    static async findAll(useCache = true, usePool = true) {
        try {
            const cacheKey = 'users:list';
            
            // Try cache first
            if (useCache) {
                const cached = await cacheService.get(cacheKey);
                if (cached) {
                    return cached;
                }
            }
            
            const users = await dbAsync.all(
                "SELECT id, username, email, firstName, lastName, role, createdAt, lastLogin FROM users ORDER BY lastName, firstName"
            );
            
            // Cache the result
            if (useCache) {
                await cacheService.set(cacheKey, users, this.cacheTTL.userList);
                
                // Also cache individual users
                for (const user of users) {
                    await cacheService.set(cacheService.keys.user(user.id), user, this.cacheTTL.user);
                }
            }
            
            return users;
        } catch (error) {
            throw new DatabaseError('Failed to fetch users', error);
        }
    }

    static async create(userData) {
        try {
            const { username, email, password, firstName, lastName, role = 'user' } = userData;
            
            // Validate and sanitize inputs
            const sanitizedData = DatabaseSecurity.validateAndSanitizeInputs({
                username,
                email,
                firstName,
                lastName,
                role
            }, {
                username: INPUT_LIMITS.username,
                email: INPUT_LIMITS.email,
                firstName: INPUT_LIMITS.firstName,
                lastName: INPUT_LIMITS.lastName
            });
            
            // Validate password separately (don't sanitize it)
            DatabaseSecurity.validateInputLength('password', password, INPUT_LIMITS.password);
            
            const hashedPassword = await bcrypt.hash(password, 10);
            
            const result = await dbAsync.run(
                `INSERT INTO users (username, email, password, firstName, lastName, role) 
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [sanitizedData.username, sanitizedData.email, hashedPassword, 
                 sanitizedData.firstName, sanitizedData.lastName, sanitizedData.role]
            );
            
            // Invalidate user list cache since we added a new user
            await this.invalidateUserCache();
            
            return { 
                id: result.id, 
                username: sanitizedData.username, 
                email: sanitizedData.email, 
                firstName: sanitizedData.firstName, 
                lastName: sanitizedData.lastName, 
                role: sanitizedData.role 
            };
        } catch (error) {
            throw new DatabaseError('Failed to create user', error);
        }
    }

    static async update(id, userData) {
        try {
            const fields = [];
            const values = [];
            
            // Build dynamic update query
            const allowedFields = ['username', 'email', 'firstName', 'lastName', 'role'];
            for (const field of allowedFields) {
                if (userData[field] !== undefined) {
                    fields.push(`${field} = ?`);
                    values.push(userData[field]);
                }
            }
            
            if (userData.password) {
                fields.push('password = ?');
                values.push(await bcrypt.hash(userData.password, 10));
            }
            
            if (fields.length === 0) {
                return { changes: 0 };
            }
            
            values.push(id);
            const result = await dbAsync.run(
                `UPDATE users SET ${fields.join(', ')} WHERE id = ?`,
                values
            );
            
            // Invalidate caches for this specific user
            if (result.changes > 0) {
                await this.invalidateUserCache(id);
            }
            
            return result;
        } catch (error) {
            throw new DatabaseError('Failed to update user', error);
        }
    }

    static async delete(id) {
        try {
            // Get user info before deletion for cache invalidation
            const user = await this.findById(id, false);
            
            const result = await dbAsync.run(
                "DELETE FROM users WHERE id = ?",
                [id]
            );
            
            // Invalidate caches if deletion was successful
            if (result.changes > 0) {
                await this.invalidateUserCache(id, user);
            }
            
            return result;
        } catch (error) {
            throw new DatabaseError('Failed to delete user', error);
        }
    }

    /**
     * Get count of loans created or modified by a user
     * Used to check if user can be safely deleted
     */
    static async getLoanCount(userId) {
        try {
            const result = await dbAsync.get(
                `SELECT COUNT(*) as count FROM loans
                 WHERE createdBy = ? OR modifiedBy = ?`,
                [userId, userId]
            );
            return result ? result.count : 0;
        } catch (error) {
            throw new DatabaseError('Failed to get loan count for user', error);
        }
    }

    static async updateLastLogin(id) {
        try {
            await dbAsync.run(
                "UPDATE users SET lastLogin = CURRENT_TIMESTAMP WHERE id = ?",
                [id]
            );
            
            // Invalidate user cache to reflect new login time
            await cacheService.delete(cacheService.keys.user(id));
            
        } catch (error) {
            throw new DatabaseError('Failed to update last login', error);
        }
    }

    static async verifyPassword(password, hashedPassword) {
        return bcrypt.compare(password, hashedPassword);
    }

    // User state permissions with caching
    static async getUserStatePermissions(userId, enabledOnly = true, useCache = true) {
        try {
            const cacheKey = `user:${userId}:permissions:${enabledOnly ? 'enabled' : 'all'}`;
            
            // Try cache first
            if (useCache) {
                const cached = await cacheService.get(cacheKey);
                if (cached) {
                    return cached;
                }
            }
            
            const query = enabledOnly 
                ? "SELECT state_code FROM user_state_permissions WHERE user_id = ? AND enabled = 1"
                : "SELECT state_code, enabled FROM user_state_permissions WHERE user_id = ?";
            
            const permissions = await dbAsync.all(query, [userId]);
            
            const result = enabledOnly 
                ? permissions.map(p => p.state_code)
                : permissions;
            
            // Cache the result
            if (useCache) {
                await cacheService.set(cacheKey, result, this.cacheTTL.permissions);
            }
            
            return result;
        } catch (error) {
            throw new DatabaseError('Failed to fetch user state permissions', error);
        }
    }

    static async updateUserStatePermissions(userId, states, createdBy) {
        try {
            // Validate inputs
            const validatedUserId = DatabaseSecurity.validateNumericInput('userId', userId, 1);
            const validatedCreatedBy = DatabaseSecurity.validateNumericInput('createdBy', createdBy, 1);
            
            // Validate state codes
            if (!Array.isArray(states)) {
                throw new DatabaseError('States must be an array');
            }
            
            const validStates = ['CO', 'IL', 'TN', 'OH', 'AL', 'AK', 'AZ', 'AR', 'CA', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IN', 'IA', 'KS', 'KY', 'LA', 'ME', 'MD', 'MA', 'MI', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OH', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'TN', 'TX', 'UT', 'VT', 'VA', 'WA', 'WV', 'WI', 'WY'];
            
            for (const state of states) {
                DatabaseSecurity.validateInputLength('state_code', state, 2);
                if (!validStates.includes(state)) {
                    throw new DatabaseError(`Invalid state code: ${state}`);
                }
            }
            
            // Start secure transaction
            await dbAsync.transaction(async () => {
                // Remove existing permissions
                await dbAsync.run(
                    "DELETE FROM user_state_permissions WHERE user_id = ?",
                    [validatedUserId]
                );
                
                // Add new permissions
                for (const state of states) {
                    await dbAsync.run(
                        `INSERT INTO user_state_permissions (user_id, state_code, created_by) 
                         VALUES (?, ?, ?)`,
                        [validatedUserId, state, validatedCreatedBy]
                    );
                }
            });
            
            // Invalidate permission caches for this user
            await this.invalidateUserPermissionsCache(validatedUserId);
            
            return { success: true };
        } catch (error) {
            throw new DatabaseError('Failed to update user state permissions', error);
        }
    }

    // Initialize default admin user
    static async initializeDefaultAdmin() {
        try {
            // Validate environment variables are set
            validateEnvironment();
            
            const adminUsername = process.env.ADMIN_USERNAME || 'admin';
            const adminPassword = config.adminPassword; // No fallback - must be set in .env
            const adminEmail = process.env.ADMIN_EMAIL || 'admin@company.com';
            
            const existingAdmin = await this.findByUsername(adminUsername);
            if (!existingAdmin) {
                await this.create({
                    username: adminUsername,
                    email: adminEmail,
                    password: adminPassword,
                    firstName: 'System',
                    lastName: 'Administrator',
                    role: 'admin'
                });
                console.log(`Default admin user "${adminUsername}" created.`);
                
                // Give admin access to all states
                const admin = await this.findByUsername(adminUsername);
                await this.updateUserStatePermissions(
                    admin.id, 
                    ['CO', 'IL', 'TN', 'OH'], 
                    admin.id
                );
            }
        } catch (error) {
            console.error('Error creating default admin user:', error);
        }
    }

    // Cache management helper methods
    static async invalidateUserCache(userId = null, userData = null) {
        try {
            if (userId) {
                // Invalidate specific user caches
                await cacheService.delete(cacheService.keys.user(userId));
                
                // If we have user data, also invalidate username cache
                if (userData) {
                    await cacheService.delete(cacheService.keys.userByUsername(userData.username));
                }
                
                // Invalidate permissions cache
                await this.invalidateUserPermissionsCache(userId);
            } else {
                // Invalidate all user caches
                await cacheService.deletePattern('user:*');
                await cacheService.deletePattern('users:*');
            }
            
            // Always invalidate user list cache
            await cacheService.delete('users:list');
            
        } catch (error) {
            console.warn('Failed to invalidate user cache:', error);
        }
    }

    static async invalidateUserPermissionsCache(userId) {
        try {
            await cacheService.deletePattern(`user:${userId}:permissions:*`);
        } catch (error) {
            console.warn('Failed to invalidate user permissions cache:', error);
        }
    }

    // Preload frequently accessed users into cache
    static async preloadCache() {
        try {
            console.log('Preloading users into cache...');
            
            // Load all users which will cache them individually
            const users = await this.findAll(true);
            
            // Load permissions for admin users (they're accessed frequently)
            const adminUsers = users.filter(user => user.role === 'admin');
            for (const admin of adminUsers) {
                await this.getUserStatePermissions(admin.id, true, true);
                await this.getUserStatePermissions(admin.id, false, true);
            }
            
            console.log(`Preloaded ${users.length} users into cache (${adminUsers.length} admin users with permissions)`);
            return users.length;
        } catch (error) {
            console.error('Failed to preload user cache:', error);
            throw error;
        }
    }

    // Get cache statistics for monitoring
    static async getCacheStats() {
        try {
            const stats = {
                usersInCache: 0,
                userListCached: false,
                permissionsInCache: 0
            };
            
            // Check if user list is cached
            const listCached = await cacheService.get('users:list');
            stats.userListCached = !!listCached;
            
            // Count individual users in cache
            const allUsers = await this.findAll(false); // Get from cache if available
            for (const user of allUsers) {
                const cached = await cacheService.get(cacheService.keys.user(user.id));
                if (cached) stats.usersInCache++;
                
                // Check permissions cache
                const enabledPerms = await cacheService.get(`user:${user.id}:permissions:enabled`);
                const allPerms = await cacheService.get(`user:${user.id}:permissions:all`);
                if (enabledPerms || allPerms) stats.permissionsInCache++;
            }
            
            return stats;
        } catch (error) {
            console.error('Failed to get user cache stats:', error);
            return null;
        }
    }
}

module.exports = UserModel;