/**
 * CSRF Protection Middleware
 *
 * Implements a simple CSRF token pattern.
 * The token is stored in the session and must be sent in the X-CSRF-Token header.
 *
 * Note: The sameSite: 'lax' cookie setting already provides basic CSRF protection
 * for safe methods (GET, HEAD, OPTIONS). This middleware adds an extra layer
 * for state-changing operations.
 */

const crypto = require('crypto');

/**
 * Generate a CSRF token and store it in the session
 */
function generateCsrfToken(req) {
    if (!req.session) {
        throw new Error('Session not initialized');
    }

    // Generate a new token if one doesn't exist or if it's expired
    if (!req.session.csrfToken || !req.session.csrfTokenExpiry || Date.now() > req.session.csrfTokenExpiry) {
        req.session.csrfToken = crypto.randomBytes(32).toString('hex');
        req.session.csrfTokenExpiry = Date.now() + (24 * 60 * 60 * 1000); // 24 hours
    }

    return req.session.csrfToken;
}

/**
 * Middleware to attach CSRF token to response
 * Add this to routes that need to provide a CSRF token to the client
 */
function attachCsrfToken(req, res, next) {
    try {
        const token = generateCsrfToken(req);
        res.locals.csrfToken = token;
        // Also set as a response header for SPA/API clients
        res.setHeader('X-CSRF-Token', token);
        next();
    } catch (error) {
        next(error);
    }
}

/**
 * Middleware to validate CSRF token on state-changing requests
 * Skips validation for:
 * - Safe methods (GET, HEAD, OPTIONS)
 * - Login endpoint (no session yet)
 * - Requests without a session
 */
function validateCsrfToken(req, res, next) {
    // Safe methods don't need CSRF protection
    const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
    if (safeMethods.includes(req.method)) {
        return next();
    }

    // Skip CSRF check for login (no session exists yet)
    if (req.path === '/api/login') {
        return next();
    }

    // Skip if no session (unauthenticated requests are handled by auth middleware)
    if (!req.session || !req.session.userId) {
        return next();
    }

    // Get token from header
    const clientToken = req.get('X-CSRF-Token');

    // Get token from session
    const sessionToken = req.session.csrfToken;

    // Validate token
    if (!clientToken || !sessionToken) {
        // Log for debugging but don't enforce yet (to allow gradual rollout)
        console.warn('CSRF Warning: Missing token', {
            path: req.path,
            method: req.method,
            hasClientToken: !!clientToken,
            hasSessionToken: !!sessionToken
        });
        // For now, just warn but don't block (uncomment below to enforce)
        // return res.status(403).json({ error: 'CSRF token missing' });
    }

    // Check if token matches (using timing-safe comparison)
    if (clientToken && sessionToken) {
        try {
            const isValid = crypto.timingSafeEqual(
                Buffer.from(clientToken, 'utf8'),
                Buffer.from(sessionToken, 'utf8')
            );
            if (!isValid) {
                console.warn('CSRF Warning: Token mismatch', {
                    path: req.path,
                    method: req.method
                });
                // For now, just warn but don't block (uncomment below to enforce)
                // return res.status(403).json({ error: 'Invalid CSRF token' });
            }
        } catch (error) {
            // Token length mismatch or other error
            console.warn('CSRF Warning: Token validation error', error.message);
            // For now, just warn but don't block (uncomment below to enforce)
            // return res.status(403).json({ error: 'Invalid CSRF token' });
        }
    }

    next();
}

/**
 * API endpoint to get current CSRF token
 */
function csrfTokenEndpoint(req, res) {
    try {
        const token = generateCsrfToken(req);
        res.json({ csrfToken: token });
    } catch (error) {
        res.status(500).json({ error: 'Failed to generate CSRF token' });
    }
}

module.exports = {
    generateCsrfToken,
    attachCsrfToken,
    validateCsrfToken,
    csrfTokenEndpoint
};
