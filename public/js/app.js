// Main Application Initialization and Orchestration

// --- Global State Variables (Managed by app.js) ---
// These were previously true globals or scattered. Now, app.js is responsible for them.
// Modules should ideally receive these as parameters or via getters if possible,
// but for this refactoring, they might still be accessed as if they were global within their scopes,
// relying on app.js to have initialized them.

let currentUser = null; // Populated by auth.js:loadCurrentUser
let allLoans = [];    // Populated by database.js:loadLoansFromServer (which will be an API call)
let displayedLoans = []; // Primarily managed by database.js for table display
let sortState = { column: 'dateAdded', direction: 'desc' }; // Managed by database.js

// Stores the results of the last loan calculation from the calculator tab
let calculationResults = {
    principal: 0, totalInterest: 0, totalDC: 0, totalPayoff: 0, periods: [],
    numberofPeriods: 0, perDiemRate: 0, isPaid: false, isRefinanced: false,
    actualPayoffOverride: null, dateClosed: null, exceedsMaxPeriodCap: false,
    totalDays: 0, apr: 0, monthlyRate: 0, dailyRate: 0, ilAdminFeeCharged: 0,
    additionalCharges: 0, currentAdditionalCharge: 0, accumulatedAdditionalCharges: 0
};
// Stores the loan object currently loaded into the calculator form
let currentLoadedLoanForCalc = null;

// Chart instances - these are module-scoped in their respective files but managed/updated via mainChartController
// No need to re-declare them here if chart files manage their own instances.

// --- Application Initialization ---
document.addEventListener('DOMContentLoaded', async () => {
    // 1. Initialize UI Elements (Theme, Modals, Error Handling)
    if (typeof initTheme === 'function') initTheme(); // from ui.js
    if (typeof initializeConfirmationModalListeners === 'function') initializeConfirmationModalListeners(); // from ui.js
    if (typeof ErrorHandler !== 'undefined' && typeof ErrorHandler.init === 'function') ErrorHandler.init(); // from error-handler.js
    if (typeof LoadingManager !== 'undefined' && typeof LoadingManager.init === 'function') LoadingManager.init(); // from loading-states.js
    if (typeof addAccessibilityFeatures === 'function') addAccessibilityFeatures(); // from ui.js

    // 2. Authentication and User Setup
    if (typeof loadCurrentUser === 'function') {
        await loadCurrentUser(); // from auth.js - sets `currentUser`
        if (!currentUser) {
            // loadCurrentUser will handle redirection if needed. Stop further app init.
            return;
        }
    } else {
        console.error("loadCurrentUser function not found. App cannot initialize user session.");
        return; // Critical failure
    }

    // 3. Load Core Data
    // Fetch all loans from the server (function expected in database.js or api.js)
    if (typeof loadLoansFromServerAPI === 'function') { // Assuming an API wrapper
        allLoans = await loadLoansFromServerAPI() || [];
        if (typeof updateDatabaseTabLabel === 'function') updateDatabaseTabLabel();
        if (typeof filterAndRefreshLoansTable === 'function') filterAndRefreshLoansTable();
    } else if (typeof loadLoansFromServer === 'function') { // Direct call if not wrapped
         // This function in database.js itself sets allLoans
        await loadLoansFromServer();
    }
     else {
        console.error("loadLoansFromServer function not found. Loan data cannot be loaded.");
    }

    // Load user-specific allowed states for the calculator's state dropdown
    if (typeof loadUserAllowedStates === 'function') {
        await loadUserAllowedStates(); // from auth.js, populates dropdown
    } else {
        console.error("loadUserAllowedStates function not found. State dropdown may be incomplete.");
    }


    // 4. Initialize Calculator Tab
    if (typeof initializeDefaultDates === 'function') initializeDefaultDates(); // from calculator/main.js
    if (typeof toggleStateSpecificFields === 'function') toggleStateSpecificFields(); // from calculator/main.js
    if (typeof calculate === 'function') calculate(); // Initial calculation
    if (typeof checkFormEligibility === 'function') checkFormEligibility(); // Set button states

    // Add event listeners for calculator form inputs (example, more can be added here or in calculator/main.js)
    const calculatorForm = document.getElementById('calculator-tab'); // Or a more specific form ID if available
    if (calculatorForm) {
        ['loanState', 'loanDate', 'loanAmount', 'payoffDate', 'additionalChargeType', 'additionalCharge',
         'ilInterestRate', 'chargeILAdminFee', 'ilAdminFee', 'ilAdditionalChargeType', 'ilAdditionalCharge',
         'tnInterestRate', 'chargeTNAnnualFee', 'tnAnnualFeeRate', 'tnAdditionalChargeType', 'tnAdditionalCharge',
         'ohAnnualInterestRate', 'chargeOHProcessingFee', 'ohProcessingFee', 'ohAdditionalChargeType', 'ohAdditionalCharge',
         'kyAnnualInterestRate', 'chargeKYProcessingFee', 'kyProcessingFee', 'kyAdditionalChargeType', 'kyAdditionalCharge',
         'useILSimpleInterest', 'ilSimpleInterestRate', 'useILAnnualCompound', 'ilAnnualCompoundRate',
         'useOHStyleCalc', 'otherStateAnnualRate', 'chargeOtherStateProcessingFee', 'otherStateProcessingFee',
         'isPaid', 'datePaid', 'actualPayoffReceived',
         'isDefaulted', 'defaultType', 'defaultDate', 'recoveredAmount'
        ].forEach(id => {
            const el = document.getElementById(id);
            if (el) {
                const eventType = (el.type === 'date' || el.tagName === 'SELECT' || el.type === 'checkbox') ? 'change' : 'input';
                el.addEventListener(eventType, () => {
                    if (typeof calculate === 'function') calculate();
                    if (id !== 'payoffDate' && !['additionalCharge', 'actualPayoffReceived', 'ilAdminFee'].includes(id) ) {
                         if (typeof checkFormEligibility === 'function') checkFormEligibility();
                    }
                    if(id.endsWith('LoanDate') && id !== 'loanDate') {
                        if(typeof syncLoanDate === 'function') syncLoanDate(id.substring(0,2));
                    }
                    if(id.endsWith('LoanAmount') && id !== 'loanAmount') {
                         if(typeof syncLoanAmount === 'function') syncLoanAmount(id.substring(0,2));
                    }
                    if(id === 'isPaid' && typeof togglePaidFields === 'function') togglePaidFields();
                    if(id === 'isDefaulted' && typeof toggleDefaultFields === 'function') toggleDefaultFields();
                });
            }
        });
        // Add currency formatting listeners
        const currencyFields = ['loanAmount', 'coLoanAmount', 'ilLoanAmount', 'tnLoanAmount', 'ohLoanAmount', 'kyLoanAmount', 'additionalCharge', 'ilAdminFee', 'ohProcessingFee', 'kyProcessingFee', 'actualPayoffReceived', 'refiAdditionalPrincipal', 'refiNewAdditionalCharge', 'refiNewILAdminFee', 'recoveredAmount', 'otherStateProcessingFee'];
        currencyFields.forEach(id => {
            if (typeof addCurrencyFormatting === 'function') addCurrencyFormatting(id);
        });
        // Add percentage formatting
        const percentageFields = ['ilInterestRate', 'refiNewILInterestRate', 'ilSimpleInterestRate', 'ilAnnualCompoundRate', 'tnInterestRate', 'tnAnnualFeeRate', 'ohAnnualInterestRate', 'kyAnnualInterestRate', 'otherStateAnnualRate'];
        percentageFields.forEach(id => {
            if (typeof addPercentageFormatting === 'function') addPercentageFormatting(id);
        });

        // Refinance form submission
        const refinanceForm = document.getElementById('refinanceForm');
        if (refinanceForm && typeof handleRefinanceFormSubmit === 'function') {
            refinanceForm.addEventListener('submit', handleRefinanceFormSubmit);
        }
    }


    // 5. Initialize Database Tab
    const bulkPayoffDateEl = document.getElementById('bulkPayoffDate');
    if (bulkPayoffDateEl) { // Set default and listener for database tab payoff date
        bulkPayoffDateEl.value = new Date().toISOString().split('T')[0];
        bulkPayoffDateEl.addEventListener('change', () => {
            if (typeof filterAndRefreshLoansTable === 'function') filterAndRefreshLoansTable();
        });
    }
    if (typeof filterAndRefreshLoansTable === 'function') filterAndRefreshLoansTable(); // Initial render


    // 6. Initialize Admin User Management Form (if admin)
    const userForm = document.getElementById('userForm');
    if (userForm && typeof handleUserFormSubmit === 'function') {
        userForm.addEventListener('submit', handleUserFormSubmit);
    }

    // 7. Tab Switching Logic
    const tabButtons = document.querySelectorAll('.flex.gap-2.mb-6 button[role="tab"]');
    tabButtons.forEach(button => {
        button.addEventListener('click', () => {
            const tabName = button.id.replace('tab-', '');
            switchTab(tabName);
        });
        // Add keydown listener for accessibility if not already on button itself
        if (!button.getAttribute('onkeydown')?.includes('handleTabKeydown')) {
             button.addEventListener('keydown', (event) => {
                if (typeof handleTabKeydown === 'function') handleTabKeydown(event, button.id.replace('tab-', ''));
             });
        }
    });

    // Initialize other specific tabs as needed when they are switched to.
    // The switchTab function will call their respective init/generate functions.
    // Ensure the first active tab's content is generated if necessary.
    const initialActiveTabButton = document.querySelector('.tab-active[role="tab"]');
    if (initialActiveTabButton) {
        const initialTabName = initialActiveTabButton.id.replace('tab-', '');
        // Call init function for the initially active tab if it has one
        // e.g., if (initialTabName === 'database-analysis' && typeof generateDatabaseAnalysis === 'function') generateDatabaseAnalysis();
         // Trigger the relevant function for the initially active tab
        if (initialTabName === 'calculator' && typeof calculate === 'function') calculate(); // Recalculate for calculator
        else if (initialTabName === 'database' && typeof filterAndRefreshLoansTable === 'function') filterAndRefreshLoansTable();
        // Add other initial tab loads here
    }


    console.log("Application initialized.");
});


/**
 * Centralized tab switching logic.
 * @param {string} tabName - The name of the tab to switch to.
 */
function switchTab(tabName) {
    // Admin-only check
    const adminOnlyTabs = ['user-management', 'database-analysis', 'portfolio-analytics', 'risk-analysis', 'profitability', 'predictive-modeling', 'risk-scoring', 'cash-flow', 'backup', 'notifications', 'reports-analytics'];
    if (adminOnlyTabs.includes(tabName) && (!currentUser || currentUser.role !== 'admin')) {
        if (typeof showMessage === 'function') showMessage('Access denied. This feature is only available to administrators.', 'error');
        return;
    }

    document.querySelectorAll('.tab-content').forEach(tc => tc.classList.add('hidden'));
    document.querySelectorAll('button[role="tab"]').forEach(tb => {
        tb.classList.remove('tab-active', 'dark:tab-active'); // Ensure dark mode active class is also removed
        tb.classList.add('tab-inactive', 'dark:tab-inactive'); // Ensure dark mode inactive class is added
        tb.setAttribute('aria-selected', 'false');
        tb.tabIndex = -1;
    });

    const selectedTabContent = document.getElementById(`${tabName}-tab`);
    const selectedTabButton = document.getElementById(`tab-${tabName}`);

    if (selectedTabContent) selectedTabContent.classList.remove('hidden');
    if (selectedTabButton) {
        selectedTabButton.classList.remove('tab-inactive', 'dark:tab-inactive');
        selectedTabButton.classList.add('tab-active', 'dark:tab-active'); // Ensure dark mode active class is applied
        selectedTabButton.setAttribute('aria-selected', 'true');
        selectedTabButton.tabIndex = 0;
        // selectedTabButton.focus(); // Optionally focus the tab button
    }

    // When switching away from calculator, hide results & renewal (if they exist)
    if (tabName !== 'calculator') {
        document.getElementById('results')?.classList.add('hidden');
        document.getElementById('renewalSchedule')?.classList.add('hidden');
    }


    // Call specific initialization or data loading functions for tabs
    if (tabName === 'database' && typeof filterAndRefreshLoansTable === 'function') filterAndRefreshLoansTable();
    else if (tabName === 'calculator') {
        // Apply IL admin fee fix when switching to calculator tab
        setTimeout(() => {
            if (window.CalculatorUI && typeof window.CalculatorUI.fixILAdminFeeDisplay === 'function') {
                window.CalculatorUI.fixILAdminFeeDisplay();
            }
        }, 200);
    }
    else if (tabName === 'charts' && typeof updateCharts === 'function') updateCharts(); // For single loan charts
    else if (tabName === 'payments' && typeof updatePaymentsSchedule === 'function') updatePaymentsSchedule();
    else if (tabName === 'user-management' && typeof loadUsersForAdmin === 'function' && currentUser?.role === 'admin') loadUsersForAdmin();
    else if (tabName === 'database-analysis' && typeof generateDatabaseAnalysis === 'function' && currentUser?.role === 'admin') generateDatabaseAnalysis();
    else if (tabName === 'portfolio-analytics' && typeof generatePortfolioAnalytics === 'function' && currentUser?.role === 'admin') generatePortfolioAnalytics();
    else if (tabName === 'risk-analysis' && typeof generateRiskAnalysis === 'function' && currentUser?.role === 'admin') generateRiskAnalysis();
    else if (tabName === 'profitability' && typeof generateProfitabilityAnalysis === 'function' && currentUser?.role === 'admin') generateProfitabilityAnalysis();
    else if (tabName === 'predictive-modeling' && typeof runPredictiveModel === 'function' && currentUser?.role === 'admin') runPredictiveModel();
    else if (tabName === 'risk-scoring' && typeof calculateRiskScores === 'function' && currentUser?.role === 'admin') calculateRiskScores();
    else if (tabName === 'cash-flow' && typeof generateCashFlowReport === 'function' && currentUser?.role === 'admin') generateCashFlowReport();
    else if (tabName === 'reports-analytics' && typeof refreshAnalyticsData === 'function' && currentUser?.role === 'admin') refreshAnalyticsData();
    else if (tabName === 'backup' && typeof loadBackupsTab === 'function' && currentUser?.role === 'admin') loadBackupsTab();
    else if (tabName === 'notifications' && typeof loadNotificationsTab === 'function' && currentUser?.role === 'admin') loadNotificationsTab();
    else if (tabName === 'import' && typeof loadImportTab === 'function') loadImportTab();
    // Instructions and Regulations tabs are static HTML, no JS init needed typically.
}
