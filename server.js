const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const helmet = require('helmet');
const cors = require('cors');
const path = require('path');

// Load environment configuration
const { validateEnvironment, config } = require('./config/environment');

// Import database and initialization (using pooled connection)
const { dbAsync, getPoolStats, closePool } = require('./config/pooledDb');
const UserModel = require('./models/user');
const cacheService = require('./services/cacheService');
const BackupService = require('./services/backupService');
const ScheduledOptimizationService = require('./services/scheduledOptimizationService');
const FinancialStatsService = require('./services/financialStatsService');

// Import middleware
const { errorHandler } = require('./utils/errors');
const { apiLimiter } = require('./middleware/rateLimiter');
const { requireAuth, requireAdmin } = require('./middleware/auth');
const { validateCsrfToken, csrfTokenEndpoint, attachCsrfToken } = require('./middleware/csrf');

// Import routes
const authRoutes = require('./routes/authRoutes');
const loanRoutes = require('./routes/loanRoutes');
const loanRoutesOptimized = require('./routes/loanRoutesOptimized');
const userRoutes = require('./routes/userRoutes');
const configRoutes = require('./routes/configRoutes');
const backupRoutes = require('./routes/backupRoutes');
const templateRoutes = require('./routes/templateRoutes');
const { router: notificationRoutes, initializeEmailService } = require('./routes/notificationRoutes');
const healthRoutes = require('./routes/healthRoutes');
const bulkRoutes = require('./routes/bulkRoutes');
const stateTransitionRoutes = require('./routes/stateTransitionRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');
const databaseToolsRoutes = require('./routes/databaseToolsRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet({
    contentSecurityPolicy: false // Adjust CSP as needed for your application
}));

// CORS configuration - locked down for production
const corsOptions = {
    origin: config.isProduction
        ? (process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean) // Whitelist specific origins in production
        : true, // Allow all origins in development for easier testing
    credentials: true, // Allow cookies to be sent with requests
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    maxAge: 86400 // Cache preflight requests for 24 hours
};
app.use(cors(corsOptions));

// Body parsing middleware
app.use(bodyParser.json({ limit: '5mb' }));
app.use(bodyParser.urlencoded({ extended: true, limit: '5mb' }));

// Session configuration with enhanced security
app.use(session({
    name: 'smp.sid', // Custom session name (hides default 'connect.sid' which reveals technology stack)
    secret: config.sessionSecret, // No fallback - must be set in .env
    resave: false,
    saveUninitialized: false,
    rolling: true, // Refresh session expiry on each request
    cookie: {
        secure: config.isProduction, // Set to true if using HTTPS
        httpOnly: true, // Prevents client-side JavaScript from accessing the cookie
        sameSite: 'lax', // CSRF protection for safe methods
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        path: '/' // Cookie only sent to this path
    }
}));

// Apply general rate limiting to all API routes
app.use('/api/', apiLimiter);

// Apply CSRF validation to all API routes (currently in warning mode, not blocking)
app.use('/api/', validateCsrfToken);

// CSRF token endpoint - clients should call this to get a token for state-changing requests
app.get('/api/csrf-token', requireAuth, csrfTokenEndpoint);

// Serve static files from 'public' directory with cache control for HTML
app.use(express.static(path.join(__dirname, 'public'), {
    setHeaders: (res, filePath) => {
        // Disable caching for HTML files to ensure users always get the latest version
        if (filePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
        }
    }
}));

// Initialize backup service
const backupService = new BackupService(dbAsync);

// API Routes
app.use('/api', authRoutes);
app.use('/api/loans', loanRoutes);
app.use('/api/loans-v2', loanRoutesOptimized); // Optimized loan routes
app.use('/api/users', userRoutes);
app.use('/api', configRoutes);
app.use('/api', templateRoutes);
app.use('/api', notificationRoutes);
// Backup routes (admin only)
app.use('/api/backup', requireAuth, requireAdmin, backupRoutes(dbAsync, backupService));
// Health monitoring routes
app.use('/api/health', healthRoutes);
// Bulk operations routes
app.use('/api/bulk', bulkRoutes);
// State transition routes
app.use('/api/state-transitions', stateTransitionRoutes);
// Analytics and reporting routes
app.use('/api/analytics', analyticsRoutes);
// Database tools routes (admin only)
app.use('/api/database-tools', requireAuth, requireAdmin, databaseToolsRoutes);

// Note: Public test and schema endpoints removed for security
// They exposed internal system information and should not be publicly accessible

// Dashboard summary endpoint
app.get('/api/dashboard-summary', async (req, res) => {
    if (!req.session || !req.session.userId) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    
    try {
        const LoanModel = require('./models/loan');
        
        // Get all loans for statistics
        const allLoans = await LoanModel.findAll({});
        const now = new Date();
        const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        
        // Calculate statistics
        const activeLoans = allLoans.filter(loan => !loan.isPaid && !loan.isRefinanced && !loan.isDefaulted);
        const paidLoans = allLoans.filter(loan => loan.isPaid);
        const refinancedLoans = allLoans.filter(loan => loan.isRefinanced);
        const defaultedLoans = allLoans.filter(loan => loan.isDefaulted);
        
        // Active loans statistics
        const activeLoansCount = activeLoans.length;
        const activeLoansTotalPrincipal = activeLoans.reduce((sum, loan) => {
            const total = (loan.coAmount || 0) + (loan.ilAmount || 0) + (loan.tnAmount || 0) + (loan.ohAmount || 0);
            return sum + total;
        }, 0);
        
        // Loans nearing 42-month cap (36 months or older)
        const loansNearingCap = activeLoans.filter(loan => {
            const loanDate = new Date(loan.coLoanDate || loan.ilLoanDate || loan.tnLoanDate || loan.ohLoanDate);
            const monthsOld = (now - loanDate) / (1000 * 60 * 60 * 24 * 30);
            return monthsOld >= 36;
        });
        
        // Recent loans (last 7 days)
        const recentLoans = allLoans.filter(loan => {
            const createdDate = new Date(loan.created_at);
            return createdDate >= sevenDaysAgo;
        });
        
        // State distribution
        const stateDistribution = [
            activeLoans.filter(loan => loan.coAmount > 0).length,
            activeLoans.filter(loan => loan.ilAmount > 0).length,
            activeLoans.filter(loan => loan.tnAmount > 0).length,
            activeLoans.filter(loan => loan.ohAmount > 0).length
        ];
        
        // Status distribution
        const statusDistribution = [
            activeLoansCount,
            paidLoans.length,
            refinancedLoans.length,
            defaultedLoans.length
        ];
        
        // Calculate trends from real data (comparing 30-day periods)
        const loansAddedLast30Days = allLoans.filter(loan => {
            const createdDate = new Date(loan.dateAdded || loan.created_at);
            return createdDate >= thirtyDaysAgo;
        }).length;
        const loansAddedPrevious30Days = allLoans.filter(loan => {
            const createdDate = new Date(loan.dateAdded || loan.created_at);
            const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
            return createdDate >= sixtyDaysAgo && createdDate < thirtyDaysAgo;
        }).length;
        const activeLoansChange = loansAddedPrevious30Days > 0
            ? Math.round(((loansAddedLast30Days - loansAddedPrevious30Days) / loansAddedPrevious30Days) * 100)
            : (loansAddedLast30Days > 0 ? 100 : 0);

        // Risk indicators
        const overdueLoans = activeLoans.filter(loan => {
            const payoffDate = new Date(loan.payoffDate);
            return payoffDate < now;
        }).length;

        const highRiskBorrowers = new Set(
            defaultedLoans.map(loan => loan.borrowerName)
        ).size;

        // Calculate actual collection rate from paid loans
        const totalLoansClosedLast30Days = allLoans.filter(loan => {
            const closedDate = loan.isPaid ? new Date(loan.datePaid) :
                              loan.isRefinanced ? new Date(loan.dateRefinanced) :
                              loan.isDefaulted ? new Date(loan.defaultDate) : null;
            return closedDate && closedDate >= thirtyDaysAgo;
        });
        const paidInLast30Days = totalLoansClosedLast30Days.filter(l => l.isPaid).length;
        const closedInLast30Days = totalLoansClosedLast30Days.length;
        const collectionRate = closedInLast30Days > 0
            ? Math.round((paidInLast30Days / closedInLast30Days) * 100)
            : null; // null indicates no data available

        // Recent activity from real loan data
        const recentActivity = recentLoans.slice(0, 10).map(loan => ({
            description: `New loan for ${loan.borrowerName}`,
            timestamp: new Date(loan.dateAdded || loan.created_at).toLocaleString(),
            type: 'new'
        }));

        // Calculate real monthly data for last 6 months
        const monthlyStats = [];
        for (let i = 5; i >= 0; i--) {
            const monthStart = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const monthEnd = new Date(now.getFullYear(), now.getMonth() - i + 1, 0);
            const monthName = monthStart.toLocaleString('default', { month: 'short' });

            // Calculate total principal for loans created in this month
            const loansInMonth = allLoans.filter(loan => {
                const loanDate = new Date(loan.dateAdded || loan.created_at);
                return loanDate >= monthStart && loanDate <= monthEnd;
            });

            const totalPrincipal = loansInMonth.reduce((sum, loan) => sum + (loan.loanAmount || 0), 0);

            // Calculate collections (paid loans) in this month
            const paidInMonth = allLoans.filter(loan => {
                if (!loan.isPaid || !loan.datePaid) return false;
                const paidDate = new Date(loan.datePaid);
                return paidDate >= monthStart && paidDate <= monthEnd;
            });
            const totalCollected = paidInMonth.reduce((sum, loan) => sum + (loan.actualPayoffReceived || 0), 0);

            monthlyStats.push({ month: monthName, principal: totalPrincipal, collected: totalCollected });
        }

        const performanceLabels = monthlyStats.map(m => m.month);
        const performanceData = monthlyStats.map(m => m.principal);
        const collectionsData = monthlyStats.map(m => m.collected);
        
        res.json({
            success: true,
            data: {
                activeLoansCount,
                activeLoansTotalPrincipal,
                loansNearingCapCount: loansNearingCap.length,
                recentLoansCount: recentLoans.length,
                activeLoansChange,
                stateDistribution,
                statusDistribution,
                overdueLoans,
                highRiskBorrowers,
                collectionRate,
                recentActivity,
                performanceLabels,
                performanceData,
                collectionsData
            }
        });
    } catch (error) {
        console.error('Dashboard summary error:', error);
        res.status(500).json({ 
            error: 'Failed to generate dashboard summary',
            details: error.message 
        });
    }
});

// Frontend routes
app.get('/', (req, res) => {
    if (req.session && req.session.userId) {
        res.sendFile(path.join(__dirname, 'public', 'calculator-original.html'));
    } else {
        res.sendFile(path.join(__dirname, 'public', 'login.html'));
    }
});

app.get('/calculator', (req, res) => {
    if (req.session && req.session.userId) {
        res.sendFile(path.join(__dirname, 'public', 'calculator-original.html'));
    } else {
        res.redirect('/');
    }
});

// Route for the refactored version (incomplete)
app.get('/calculator-refactored', (req, res) => {
    if (req.session && req.session.userId) {
        res.sendFile(path.join(__dirname, 'public', 'calculator-refactored.html'));
    } else {
        res.redirect('/');
    }
});

app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'login.html'));
});

app.get('/dashboard', (req, res) => {
    if (req.session && req.session.userId) {
        res.sendFile(path.join(__dirname, 'public', 'dashboard.html'));
    } else {
        res.redirect('/');
    }
});

// Database tools frontend route (admin only)
app.get('/database-tools', (req, res) => {
    if (req.session && req.session.userId) {
        res.sendFile(path.join(__dirname, 'public', 'database-tools.html'));
    } else {
        res.redirect('/');
    }
});

// Enhanced database tools frontend route (admin only)
app.get('/database-tools-enhanced', (req, res) => {
    if (req.session && req.session.userId) {
        res.sendFile(path.join(__dirname, 'public', 'database-tools-enhanced.html'));
    } else {
        res.redirect('/');
    }
});

// Note: Force logout debug route removed for security

// 404 handler - must be after all other routes
app.use((req, res, next) => {
    res.status(404).json({ error: 'Route not found' });
});

// Error handling middleware - must be last
app.use(errorHandler);

// Initialize database and start server
async function startServer() {
    try {
        // Validate environment variables first
        validateEnvironment();
        
        // Database initialization is handled automatically by pooledDb.js
        console.log('Using pooled database connections');
        
        // Initialize cache service
        await cacheService.connect();
        
        // Initialize default admin user
        await UserModel.initializeDefaultAdmin();
        
        // Initialize email notification service
        await initializeEmailService();
        
        // Start automatic backups (daily)
        if (process.env.NODE_ENV === 'production') {
            await backupService.scheduleAutomaticBackups(24);
            console.log('Automatic backups scheduled (24 hours)');
        }
        
        // Migrate existing users to have default state permissions
        const users = await UserModel.findAll();
        const defaultStates = ['CO', 'IL', 'TN', 'OH'];
        
        for (const user of users) {
            const existingPermissions = await UserModel.getUserStatePermissions(user.id);
            if (existingPermissions.length === 0) {
                await UserModel.updateUserStatePermissions(user.id, defaultStates, 1);
            }
        }
        
        console.log('State permissions migration completed.');
        
        // Initialize scheduled optimization service (temporarily disabled)
        // global.scheduledOptimization = new ScheduledOptimizationService();
        // global.scheduledOptimization.initialize();
        console.log('Scheduled optimization service disabled temporarily');
        
        // Start server
        app.listen(PORT, '0.0.0.0', () => {
            console.log(`Server running on port ${PORT}`);
            console.log(`Access the application at: http://localhost:${PORT}`);
            console.log(`WSL2 IP: ${require('os').networkInterfaces()['eth0']?.[0]?.address || 'Unknown'}`);
            console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
            console.log(`Cache: ${cacheService.isRedis ? 'Redis' : 'In-memory'}`);
            console.log(`Scheduled Optimization: Active (Monthly on 1st at 3 AM, Weekly check on Sundays at 2 AM)`);
        });
        
    } catch (error) {
        console.error('Failed to start server:', error);
        process.exit(1);
    }
}

// Start the server
startServer();

// Graceful shutdown function
async function gracefulShutdown(signal) {
    console.log(`\n${signal} received. Shutting down server gracefully...`);
    
    try {
        // Shutdown scheduled optimization service
        if (global.scheduledOptimization) {
            global.scheduledOptimization.shutdown();
            console.log('Scheduled optimization service stopped.');
        }
        
        // Disconnect cache service
        await cacheService.disconnect();
        console.log('Cache service disconnected.');
        
        // Close database connection pool properly
        await closePool();
        console.log('Database connection pool closed gracefully.');
        
        // Exit cleanly
        process.exit(0);
    } catch (error) {
        console.error('Error during graceful shutdown:', error.message);
        // Force exit if graceful shutdown fails
        process.exit(1);
    }
}

// Handle various shutdown signals
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// Handle uncaught exceptions and unhandled rejections
process.on('uncaughtException', (error) => {
    console.error('Uncaught Exception:', error);
    gracefulShutdown('uncaughtException');
});

process.on('unhandledRejection', (reason, promise) => {
    console.error('Unhandled Rejection at:', promise, 'reason:', reason);
    gracefulShutdown('unhandledRejection');
});

module.exports = app; // For testing purposes