const express = require('express');
const router = express.Router();
const UserModel = require('../models/user');
const { requireAuth } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimiter');
const { asyncHandler } = require('../utils/errors');
const { AuthenticationError, ValidationError } = require('../utils/errors');

// Login endpoint with rate limiting
router.post('/login', loginLimiter, asyncHandler(async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        throw new ValidationError('Username and password are required');
    }

    const user = await UserModel.findByUsername(username);

    if (!user || !(await UserModel.verifyPassword(password, user.password))) {
        throw new AuthenticationError('Invalid username or password');
    }

    // Update last login
    await UserModel.updateLastLogin(user.id);

    // Regenerate session to prevent session fixation attacks
    const oldSession = req.session;
    req.session.regenerate((err) => {
        if (err) {
            console.error('Session regeneration error:', err);
            throw new Error('Failed to create session');
        }

        // Set session data
        req.session.userId = user.id;
        req.session.userRole = user.role;
        req.session.loginTime = Date.now();
        req.session.loginIP = req.ip || req.connection?.remoteAddress;
        req.session.userAgent = req.get('User-Agent');

        // Explicitly save session before sending response
        req.session.save((err) => {
            if (err) {
                console.error('Session save error:', err);
                throw new Error('Failed to save session');
            }

            res.json({
                success: true,
                user: {
                    id: user.id,
                    username: user.username,
                    email: user.email,
                    firstName: user.firstName,
                    lastName: user.lastName,
                    role: user.role
                }
            });
        });
    });
}));

// Logout endpoint
router.post('/logout', asyncHandler(async (req, res) => {
    req.session.destroy(err => {
        if (err) {
            console.error("Logout error:", err.message);
            return res.status(500).json({ error: 'Failed to logout' });
        }
        // Clear the session cookie (using custom name from server config)
        res.clearCookie('smp.sid');
        res.json({ success: true, message: 'Logged out successfully' });
    });
}));

// Get current user
router.get('/user', requireAuth, asyncHandler(async (req, res) => {
    const user = await UserModel.findById(req.session.userId);
    
    if (!user) {
        throw new AuthenticationError('User not found');
    }
    
    res.json({
        id: user.id,
        username: user.username,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        role: user.role
    });
}));

// Get user's allowed states
router.get('/user/allowed-states', requireAuth, asyncHandler(async (req, res) => {
    const allowedStates = await UserModel.getUserStatePermissions(req.session.userId);
    res.json({ success: true, allowedStates });
}));

module.exports = router;