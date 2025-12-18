const express = require('express');
const router = express.Router();
const BulkOperationsService = require('../services/BulkOperationsService');
const LoanStateTransitionService = require('../services/LoanStateTransitionService');
const { requireAuth } = require('../middleware/auth');
const { validateBulkBody } = require('../middleware/validation');

// Apply authentication to all bulk routes
router.use(requireAuth);

// Bulk update loans
router.post('/loans/update', validateBulkBody({
    loanIds: { required: true, type: 'array' },
    updateData: { required: true, type: 'object' }
}), async (req, res) => {
    try {
        const { loanIds, updateData } = req.body;
        const userId = req.session.userId;

        const results = await BulkOperationsService.bulkUpdateLoans(loanIds, updateData, userId);
        
        res.json({
            success: true,
            message: `Processed ${results.totalProcessed} loans`,
            results
        });
    } catch (error) {
        res.status(500).json({ 
            error: 'Bulk update failed', 
            message: error.message 
        });
    }
});

// Bulk mark as paid
router.post('/loans/mark-paid', validateBulkBody({
    loanIds: { required: true, type: 'array' },
    actualPayoffReceived: { required: true, type: 'number' }
}), async (req, res) => {
    try {
        const { loanIds, actualPayoffReceived, paymentDate } = req.body;
        const userId = req.session.userId;

        const paymentData = {
            actualPayoffReceived: parseFloat(actualPayoffReceived),
            paymentDate: paymentDate || new Date().toISOString().split('T')[0]
        };

        const results = await BulkOperationsService.bulkMarkAsPaid(loanIds, paymentData, userId);
        
        res.json({
            success: true,
            message: `Marked ${results.successful.length} loans as paid`,
            results
        });
    } catch (error) {
        res.status(500).json({ 
            error: 'Bulk mark as paid failed', 
            message: error.message 
        });
    }
});

// Bulk mark as defaulted
router.post('/loans/mark-defaulted', validateBulkBody({
    loanIds: { required: true, type: 'array' },
    defaultReason: { required: true, type: 'string' },
    defaultType: { required: true, type: 'string', enum: ['full', 'partial'] }
}), async (req, res) => {
    try {
        const { loanIds, defaultReason, defaultType, recoveredAmount, defaultNotes } = req.body;
        const userId = req.session.userId;

        const defaultData = {
            defaultReason,
            defaultType,
            recoveredAmount: recoveredAmount ? parseFloat(recoveredAmount) : 0,
            defaultNotes: defaultNotes || '',
            defaultDate: new Date().toISOString().split('T')[0]
        };

        const results = await BulkOperationsService.bulkMarkAsDefaulted(loanIds, defaultData, userId);
        
        res.json({
            success: true,
            message: `Marked ${results.successful.length} loans as defaulted`,
            results
        });
    } catch (error) {
        res.status(500).json({ 
            error: 'Bulk mark as defaulted failed', 
            message: error.message 
        });
    }
});

// Bulk calculate payoffs
router.post('/loans/calculate-payoffs', validateBulkBody({
    loanRequests: { required: true, type: 'array' }
}), async (req, res) => {
    try {
        const { loanRequests } = req.body;
        const userId = req.session.userId;

        // Validate each request in the array
        for (const request of loanRequests) {
            if (!request.loanId || !request.payoffDate) {
                return res.status(400).json({
                    error: 'Validation failed',
                    details: ['Each request must have loanId and payoffDate']
                });
            }
        }

        const results = await BulkOperationsService.bulkCalculatePayoffs(loanRequests, userId);
        
        res.json({
            success: true,
            message: `Calculated payoffs for ${results.successful.length} loans`,
            results
        });
    } catch (error) {
        res.status(500).json({ 
            error: 'Bulk payoff calculation failed', 
            message: error.message 
        });
    }
});

// Bulk import loans
router.post('/loans/import', validateBulkBody({
    loans: { required: true, type: 'array' }
}), async (req, res) => {
    try {
        const { loans } = req.body;
        const userId = req.session.userId;

        // Basic validation for loan data
        for (const loan of loans) {
            if (!loan.firstName || !loan.lastName || !loan.loanAmount || !loan.loanDate || !loan.state) {
                return res.status(400).json({
                    error: 'Validation failed',
                    details: ['Each loan must have firstName, lastName, loanAmount, loanDate, and state']
                });
            }
        }

        const results = await BulkOperationsService.bulkImportLoans(loans, userId);
        
        res.json({
            success: true,
            message: `Imported ${results.successful.length} of ${results.totalProcessed} loans`,
            results
        });
    } catch (error) {
        res.status(500).json({ 
            error: 'Bulk import failed', 
            message: error.message 
        });
    }
});

// Bulk export loans
router.post('/loans/export', validateBulkBody({
    loanIds: { required: true, type: 'array' }
}), async (req, res) => {
    try {
        const { loanIds, format = 'json' } = req.body;

        if (format && !['json', 'csv'].includes(format)) {
            return res.status(400).json({
                error: 'Validation failed',
                details: ['Format must be "json" or "csv"']
            });
        }

        const exportData = await BulkOperationsService.bulkExportLoans(loanIds, format);
        
        if (format === 'csv') {
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', 'attachment; filename="loans_export.csv"');
            res.send(exportData.data);
        } else {
            res.json({
                success: true,
                message: `Exported ${exportData.count} loans`,
                data: exportData.data
            });
        }
    } catch (error) {
        res.status(500).json({ 
            error: 'Bulk export failed', 
            message: error.message 
        });
    }
});

// Bulk update interest rates
router.post('/loans/update-interest-rates', validateBulkBody({
    loanIds: { required: true, type: 'array' },
    newInterestRate: { required: true, type: 'number' }
}), async (req, res) => {
    try {
        const { loanIds, newInterestRate } = req.body;
        const userId = req.session.userId;

        const results = await BulkOperationsService.bulkUpdateInterestRates(loanIds, newInterestRate, userId);
        
        res.json({
            success: true,
            message: `Updated interest rates for ${results.successful.length} loans`,
            results
        });
    } catch (error) {
        res.status(500).json({ 
            error: 'Bulk interest rate update failed', 
            message: error.message 
        });
    }
});

module.exports = router;