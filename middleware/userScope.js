/**
 * User Scope Middleware
 *
 * Centralizes user permission enforcement for data access.
 * Attaches user's allowed states and scope information to the request.
 *
 * Usage in routes:
 *   router.get('/loans', requireAuth, attachUserScope, async (req, res) => {
 *       const loans = await LoanModel.findAll({ ...req.query, scope: req.userScope });
 *   });
 */

const UserModel = require('../models/user');

/**
 * Attaches user scope information to the request
 * - For admin users: full access to all states
 * - For regular users: restricted to their allowed states
 */
async function attachUserScope(req, res, next) {
    try {
        if (!req.session || !req.session.userId) {
            return res.status(401).json({ error: 'Authentication required' });
        }

        const userId = req.session.userId;
        const userRole = req.session.userRole;

        // Admin users have full access
        if (userRole === 'admin') {
            req.userScope = {
                userId,
                role: 'admin',
                allowedStates: null, // null means all states
                hasFullAccess: true,
                canViewAllUsers: true
            };
            return next();
        }

        // Regular users - get their allowed states
        const allowedStates = await UserModel.getUserStatePermissions(userId, true);

        req.userScope = {
            userId,
            role: userRole || 'user',
            allowedStates: allowedStates.length > 0 ? allowedStates : [],
            hasFullAccess: false,
            canViewAllUsers: false
        };

        next();
    } catch (error) {
        console.error('Error attaching user scope:', error);
        return res.status(500).json({ error: 'Failed to determine user permissions' });
    }
}

/**
 * Middleware that requires user to have access to at least one state
 */
async function requireStateAccess(req, res, next) {
    // First attach the scope
    await attachUserScope(req, res, () => {
        if (!req.userScope) {
            return res.status(500).json({ error: 'User scope not initialized' });
        }

        // Admin always has access
        if (req.userScope.hasFullAccess) {
            return next();
        }

        // Check if user has any state permissions
        if (!req.userScope.allowedStates || req.userScope.allowedStates.length === 0) {
            return res.status(403).json({
                error: 'No state access permissions. Contact administrator.'
            });
        }

        next();
    });
}

/**
 * Build SQL WHERE clause for state filtering
 * Returns { clause: string, params: array } or { clause: '', params: [] } for full access
 *
 * @param {Object} userScope - The user scope object from req.userScope
 * @param {string} tableAlias - Optional table alias (e.g., 'l' for loans)
 */
function buildStateFilter(userScope, tableAlias = '') {
    if (!userScope || userScope.hasFullAccess) {
        return { clause: '', params: [] };
    }

    if (!userScope.allowedStates || userScope.allowedStates.length === 0) {
        // No access to any states - return impossible condition
        return { clause: `${tableAlias ? tableAlias + '.' : ''}state = '__NONE__'`, params: [] };
    }

    const prefix = tableAlias ? tableAlias + '.' : '';
    const placeholders = userScope.allowedStates.map(() => '?').join(', ');

    return {
        clause: `${prefix}state IN (${placeholders})`,
        params: [...userScope.allowedStates]
    };
}

/**
 * Check if user has access to a specific state
 */
function hasStateAccess(userScope, state) {
    if (!userScope) return false;
    if (userScope.hasFullAccess) return true;
    if (!userScope.allowedStates) return false;
    return userScope.allowedStates.includes(state);
}

/**
 * Check if user can access a specific loan
 */
function canAccessLoan(userScope, loan) {
    if (!userScope || !loan) return false;
    if (userScope.hasFullAccess) return true;
    return hasStateAccess(userScope, loan.state);
}

module.exports = {
    attachUserScope,
    requireStateAccess,
    buildStateFilter,
    hasStateAccess,
    canAccessLoan
};
