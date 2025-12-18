const express = require('express');
const router = express.Router();
const LoanModel = require('../models/loan');
const LoanModelOptimized = require('../models/loanOptimized');
const { requireAuth } = require('../middleware/auth');
const { asyncHandler } = require('../utils/errors');
const { NotFoundError } = require('../utils/errors');

/**
 * Optimized Loan Routes - Week 2 Performance Improvements
 * 
 * These routes use optimized data loading patterns to eliminate
 * N+1 query problems and improve overall performance.
 */

// Get all loans with optimized loading (replaces the inefficient version)
router.get('/optimized', requireAuth, asyncHandler(async (req, res) => {
    const loans = await LoanModelOptimized.findAllOptimized(req.query);
    
    // Convert state parameters back to old column format for backward compatibility
    const compatibleLoans = loans.map(loan => {
        if (loan.stateParameters) {
            const params = loan.stateParameters;
            
            // Illinois parameters
            if (params.interest_rate !== undefined) loan.il_interest_rate = params.interest_rate;
            if (params.admin_fee !== undefined) loan.il_admin_fee = params.admin_fee;
            if (params.use_simple_interest !== undefined) loan.il_use_simple_interest = params.use_simple_interest === true ? 1 : 0;
            if (params.simple_interest_rate !== undefined) loan.il_simple_interest_rate = params.simple_interest_rate;
            if (params.use_annual_compound !== undefined) loan.il_use_annual_compound = params.use_annual_compound === true ? 1 : 0;
            if (params.annual_compound_rate !== undefined) loan.il_annual_compound_rate = params.annual_compound_rate;
            
            // Tennessee parameters
            if (params.interest_rate !== undefined && loan.state === 'TN') loan.tn_interest_rate = params.interest_rate;
            if (params.annual_fee_rate !== undefined) loan.tn_annual_fee_rate = params.annual_fee_rate;
            
            // Ohio parameters
            if (params.annual_interest_rate !== undefined) loan.oh_annual_interest_rate = params.annual_interest_rate;
            if (params.processing_fee !== undefined) loan.oh_processing_fee = params.processing_fee;
            if (params.use_six_month_periods !== undefined) loan.oh_use_six_month_periods = params.use_six_month_periods === true ? 1 : 0;
            if (params.six_month_interest_rate !== undefined) loan.oh_six_month_interest_rate = params.six_month_interest_rate;
            
            // Kentucky parameters
            if (params.annual_interest_rate !== undefined && loan.state === 'KY') loan.ky_annual_interest_rate = params.annual_interest_rate;
            if (params.processing_fee !== undefined && loan.state === 'KY') loan.ky_processing_fee = params.processing_fee;
            
            // Remove the stateParameters from response to maintain compatibility
            delete loan.stateParameters;
        }
        return loan;
    });
    
    res.json(compatibleLoans);
}));

// Get paginated loans with optimized loading
router.get('/paginated-optimized', requireAuth, asyncHandler(async (req, res) => {
    const result = await LoanModelOptimized.findAllPaginatedOptimized(req.query);
    
    // Convert state parameters for compatibility
    result.data = result.data.map(loan => {
        if (loan.stateParameters) {
            const params = loan.stateParameters;
            
            // Illinois parameters
            if (params.interest_rate !== undefined) loan.il_interest_rate = params.interest_rate;
            if (params.admin_fee !== undefined) loan.il_admin_fee = params.admin_fee;
            if (params.use_simple_interest !== undefined) loan.il_use_simple_interest = params.use_simple_interest === true ? 1 : 0;
            if (params.simple_interest_rate !== undefined) loan.il_simple_interest_rate = params.simple_interest_rate;
            if (params.use_annual_compound !== undefined) loan.il_use_annual_compound = params.use_annual_compound === true ? 1 : 0;
            if (params.annual_compound_rate !== undefined) loan.il_annual_compound_rate = params.annual_compound_rate;
            
            // Tennessee parameters
            if (params.interest_rate !== undefined && loan.state === 'TN') loan.tn_interest_rate = params.interest_rate;
            if (params.annual_fee_rate !== undefined) loan.tn_annual_fee_rate = params.annual_fee_rate;
            
            // Ohio parameters
            if (params.annual_interest_rate !== undefined) loan.oh_annual_interest_rate = params.annual_interest_rate;
            if (params.processing_fee !== undefined) loan.oh_processing_fee = params.processing_fee;
            if (params.use_six_month_periods !== undefined) loan.oh_use_six_month_periods = params.use_six_month_periods === true ? 1 : 0;
            if (params.six_month_interest_rate !== undefined) loan.oh_six_month_interest_rate = params.six_month_interest_rate;
            
            // Kentucky parameters
            if (params.annual_interest_rate !== undefined && loan.state === 'KY') loan.ky_annual_interest_rate = params.annual_interest_rate;
            if (params.processing_fee !== undefined && loan.state === 'KY') loan.ky_processing_fee = params.processing_fee;
            
            // Remove the stateParameters from response to maintain compatibility
            delete loan.stateParameters;
        }
        return loan;
    });
    
    res.json(result);
}));

// Get loans with statistics for dashboard views
router.get('/with-stats', requireAuth, asyncHandler(async (req, res) => {
    const loans = await LoanModelOptimized.findAllWithStats(req.query);
    res.json(loans);
}));

// Search loans with optimized relevance scoring
router.get('/search-optimized', requireAuth, asyncHandler(async (req, res) => {
    const { q: searchTerm, state, limit } = req.query;
    
    if (!searchTerm || searchTerm.trim().length < 2) {
        return res.status(400).json({ 
            error: 'Search term must be at least 2 characters long' 
        });
    }
    
    const results = await LoanModelOptimized.searchOptimized(searchTerm.trim(), { 
        state, 
        limit 
    });
    
    res.json(results);
}));

// Get dashboard summary with optimized aggregations
router.get('/dashboard-summary-optimized', requireAuth, asyncHandler(async (req, res) => {
    const summary = await LoanModelOptimized.getDashboardSummary();
    res.json(summary);
}));

// Get monthly analytics with optimized aggregations  
router.get('/analytics/monthly-optimized', requireAuth, asyncHandler(async (req, res) => {
    const year = parseInt(req.query.year) || new Date().getFullYear();
    const analytics = await LoanModelOptimized.getMonthlyAnalytics(year);
    res.json(analytics);
}));

// Performance comparison endpoint for testing
router.get('/performance-test', requireAuth, asyncHandler(async (req, res) => {
    const startTime = Date.now();
    
    // Test both approaches
    const originalStart = Date.now();
    const originalLoans = await LoanModel.findAll({ limit: 10 });
    const originalTime = Date.now() - originalStart;
    
    const optimizedStart = Date.now();
    const optimizedLoans = await LoanModelOptimized.findAllOptimized({ limit: 10 });
    const optimizedTime = Date.now() - optimizedStart;
    
    const totalTime = Date.now() - startTime;
    
    const improvement = originalTime > 0 ? ((originalTime - optimizedTime) / originalTime * 100) : 0;
    
    res.json({
        performance: {
            original: {
                time: originalTime,
                count: originalLoans.length
            },
            optimized: {
                time: optimizedTime,
                count: optimizedLoans.length
            },
            improvement: `${improvement.toFixed(1)}% faster`,
            totalTestTime: totalTime
        },
        message: 'Performance comparison completed'
    });
}));

module.exports = router;