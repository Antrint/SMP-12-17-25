const express = require('express');
const router = express.Router();
const StatePerformanceAnalyticsService = require('../services/StatePerformanceAnalyticsService');
const ExcelReportService = require('../services/ExcelReportService');
const LoanModel = require('../models/loan');
const { requireAuth, requireAdmin } = require('../middleware/auth');

// Apply authentication to all analytics routes
router.use(requireAuth);

/**
 * Get state performance comparison
 * GET /api/analytics/state-comparison
 */
router.get('/state-comparison', async (req, res) => {
    try {
        const { startDate, endDate, includeDefaults, includeProjections } = req.query;
        
        const options = {
            startDate: startDate || null,
            endDate: endDate || null,
            includeDefaults: includeDefaults !== 'false',
            includeProjections: includeProjections !== 'false'
        };
        
        const comparison = await StatePerformanceAnalyticsService.getStateComparison(options);
        
        res.json({
            success: true,
            data: comparison,
            generated: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to get state comparison',
            message: error.message
        });
    }
});

/**
 * Get specific state performance metrics
 * GET /api/analytics/state/:state
 */
router.get('/state/:state', async (req, res) => {
    try {
        const { state } = req.params;
        const { startDate, endDate } = req.query;
        
        // Get valid states from the calculator factory or database
        const validStates = ['CO', 'IL', 'TN', 'OH', 'KY']; // TODO: Make this dynamic
        if (!validStates.includes(state)) {
            return res.status(400).json({
                error: 'Invalid state',
                message: `State must be one of: ${validStates.join(', ')}`
            });
        }
        
        const metrics = await StatePerformanceAnalyticsService.getStateMetrics(state, {
            startDate: startDate || null,
            endDate: endDate || null
        });
        
        res.json({
            success: true,
            data: metrics,
            generated: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to get state metrics',
            message: error.message
        });
    }
});

/**
 * Get state rankings
 * GET /api/analytics/rankings
 */
router.get('/rankings', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        
        const comparison = await StatePerformanceAnalyticsService.getStateComparison({
            startDate: startDate || null,
            endDate: endDate || null,
            includeProjections: false
        });
        
        res.json({
            success: true,
            data: comparison.rankings,
            summary: comparison.summary,
            generated: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to get rankings',
            message: error.message
        });
    }
});

/**
 * Get performance trends
 * GET /api/analytics/trends
 */
router.get('/trends', async (req, res) => {
    try {
        const { period = 'monthly' } = req.query;
        // This will be dynamic from the service
        const states = ['CO', 'IL', 'TN', 'OH', 'KY']; // Service now gets states dynamically
        
        const trends = await StatePerformanceAnalyticsService.calculateTrends(states);
        
        res.json({
            success: true,
            data: period === 'quarterly' ? trends.quarterly : trends.monthly,
            period,
            generated: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to get trends',
            message: error.message
        });
    }
});

/**
 * Download state comparison Excel report
 * GET /api/analytics/reports/state-comparison/excel
 */
router.get('/reports/state-comparison/excel', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        
        const options = {
            startDate: startDate || null,
            endDate: endDate || null,
            includeDefaults: true,
            includeProjections: true
        };
        
        const workbook = await ExcelReportService.generateStateComparisonReport(options);
        
        // Set response headers
        const filename = `State_Comparison_Report_${new Date().toISOString().split('T')[0]}.xlsx`;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        
        // Send the Excel file
        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        res.status(500).json({
            error: 'Failed to generate Excel report',
            message: error.message
        });
    }
});

/**
 * Download loan portfolio Excel report
 * GET /api/analytics/reports/portfolio/excel
 */
router.get('/reports/portfolio/excel', async (req, res) => {
    try {
        const { state, isPaid, isDefaulted, startDate, endDate, limit } = req.query;
        
        // Build filter options
        const filterOptions = {};
        if (state) filterOptions.state = state;
        if (isPaid !== undefined) filterOptions.isPaid = isPaid === 'true';
        if (isDefaulted !== undefined) filterOptions.isDefaulted = isDefaulted === 'true';
        if (startDate) filterOptions.startDate = startDate;
        if (endDate) filterOptions.endDate = endDate;
        
        // Get loans
        const loans = await LoanModel.findAll(filterOptions);
        
        // Apply limit if specified
        const loansToExport = limit ? loans.slice(0, parseInt(limit)) : loans;
        
        const workbook = await ExcelReportService.generateLoanPortfolioReport(loansToExport);
        
        // Set response headers
        const filename = `Loan_Portfolio_Report_${new Date().toISOString().split('T')[0]}.xlsx`;
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        
        // Send the Excel file
        await workbook.xlsx.write(res);
        res.end();
    } catch (error) {
        res.status(500).json({
            error: 'Failed to generate portfolio report',
            message: error.message
        });
    }
});

/**
 * Get quick analytics summary
 * GET /api/analytics/summary
 */
router.get('/summary', async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        
        const comparison = await StatePerformanceAnalyticsService.getStateComparison({
            startDate: startDate || null,
            endDate: endDate || null,
            includeProjections: false
        });
        
        const summary = {
            overview: comparison.summary,
            stateMetrics: Object.entries(comparison.states).map(([state, metrics]) => ({
                state,
                totalLoans: metrics.loanStatistics.totalLoans,
                totalVolume: metrics.loanStatistics.totalVolume,
                defaultRate: metrics.keyPerformanceIndicators.defaultRate,
                profitMargin: metrics.keyPerformanceIndicators.profitMargin,
                riskLevel: metrics.riskProfile.riskLevel
            })),
            topPerformers: comparison.rankings.overall.slice(0, 2),
            alerts: []
        };
        
        // Generate alerts for high-risk states
        Object.entries(comparison.states).forEach(([state, metrics]) => {
            if (metrics.riskProfile.riskLevel === 'High') {
                summary.alerts.push({
                    type: 'high-risk',
                    state,
                    message: `${state} has high risk level with ${metrics.keyPerformanceIndicators.defaultRate.toFixed(1)}% default rate`
                });
            }
            if (metrics.keyPerformanceIndicators.defaultRate > 15) {
                summary.alerts.push({
                    type: 'high-defaults',
                    state,
                    message: `${state} default rate (${metrics.keyPerformanceIndicators.defaultRate.toFixed(1)}%) exceeds 15% threshold`
                });
            }
        });
        
        res.json({
            success: true,
            data: summary,
            generated: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to get analytics summary',
            message: error.message
        });
    }
});

/**
 * Get state comparison for dashboard widget
 * GET /api/analytics/dashboard/state-widget
 */
router.get('/dashboard/state-widget', async (req, res) => {
    try {
        const comparison = await StatePerformanceAnalyticsService.getStateComparison({
            includeProjections: false
        });
        
        // Format data for dashboard widget
        const widgetData = {
            states: Object.entries(comparison.states).map(([state, metrics]) => ({
                name: state,
                loans: metrics.loanStatistics.totalLoans,
                volume: metrics.loanStatistics.totalVolume,
                defaultRate: metrics.keyPerformanceIndicators.defaultRate,
                trend: metrics.monthlyTrends.length >= 2 
                    ? metrics.monthlyTrends[metrics.monthlyTrends.length - 1].volume > 
                      metrics.monthlyTrends[metrics.monthlyTrends.length - 2].volume 
                      ? 'up' : 'down'
                    : 'stable'
            })),
            bestState: comparison.summary.bestPerformingState,
            worstState: comparison.summary.worstPerformingState
        };
        
        res.json({
            success: true,
            data: widgetData
        });
    } catch (error) {
        res.status(500).json({
            error: 'Failed to get dashboard widget data',
            message: error.message
        });
    }
});

module.exports = router;