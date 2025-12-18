const { AuthenticationError, AuthorizationError } = require('../utils/errors');

function requireAuth(req, res, next) {
    if (req.session && req.session.userId) {
        next();
    } else {
        if (req.headers.accept && req.headers.accept.includes('application/json')) {
            next(new AuthenticationError('Authentication required. Please log in.'));
        } else {
            res.redirect('/'); // Redirect to login page
        }
    }
}

function requireAdmin(req, res, next) {
    if (req.session && req.session.userId && req.session.userRole === 'admin') {
        next();
    } else {
        next(new AuthorizationError('Admin access required.'));
    }
}

module.exports = {
    requireAuth,
    requireAdmin
};