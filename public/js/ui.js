// UI Helper Functions

// --- Theme Management ---
const THEME_KEY = 'themePreference';
const DARK_CLASS = 'dark';
let lightIcon, darkIcon; // Initialized in app.js or main script

/**
 * Applies the specified theme (dark/light) to the HTML document and updates icons.
 * Also updates Chart.js default colors.
 * @param {string} theme - 'dark' or 'light'.
 */
function applyTheme(theme) {
    const htmlEl = document.documentElement;
    if (theme === 'dark') {
        htmlEl.classList.add(DARK_CLASS);
        if (darkIcon) darkIcon.classList.remove('hidden');
        if (lightIcon) lightIcon.classList.add('hidden');
    } else {
        htmlEl.classList.remove(DARK_CLASS);
        if (darkIcon) darkIcon.classList.add('hidden');
        if (lightIcon) lightIcon.classList.remove('hidden');
    }

    // Update Chart.js defaults if Chart is loaded
    if (typeof Chart !== 'undefined') {
        const chartTextColor = theme === 'dark' ? '#cbd5e1' : '#6b7280'; // slate-300 : slate-500
        const chartGridColor = theme === 'dark' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(0, 0, 0, 0.1)';
        Chart.defaults.color = chartTextColor;
        Chart.defaults.borderColor = chartGridColor;

        // Update any existing charts
        // This requires chart instances to be accessible, e.g., stored in a global array or map
        // For now, this is a placeholder. Actual chart updates will be handled in their respective modules.
        // Example: chartInstances.forEach(chart => chart.update());
        if (typeof updateChartTheme === 'function') {
            updateChartTheme();
        }
    }
}

/**
 * Gets the current theme preference from localStorage or system preference.
 * @returns {string} 'dark' or 'light'.
 */
function getCurrentTheme() {
    let preferredTheme = localStorage.getItem(THEME_KEY);
    if (preferredTheme) {
        return preferredTheme;
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * Initializes the theme on page load.
 */
function initTheme() {
    lightIcon = document.getElementById('theme-toggle-light-icon');
    darkIcon = document.getElementById('theme-toggle-dark-icon');
    applyTheme(getCurrentTheme());
    const darkModeToggle = document.getElementById('darkModeToggle');
    if (darkModeToggle) {
        darkModeToggle.addEventListener('click', toggleTheme);
    }
}

/**
 * Toggles the current theme between dark and light and saves the preference.
 */
function toggleTheme() {
    const current = document.documentElement.classList.contains(DARK_CLASS) ? 'dark' : 'light';
    const newTheme = current === 'dark' ? 'light' : 'dark';
    applyTheme(newTheme);
    localStorage.setItem(THEME_KEY, newTheme);
}

// --- Message and Confirmation Modals ---
/**
 * Displays a temporary message to the user.
 * @param {string} message - The message to display.
 * @param {string} [type='success'] - 'success', 'error', or 'info'.
 * @param {number} [duration=3000] - How long to display the message in milliseconds.
 */
function showMessage(message, type = 'success', duration = 3000) {
    const el = document.getElementById('messageArea');
    if (!el) {
        console.warn('Message area element not found. Message:', message);
        alert(`${type.toUpperCase()}: ${message}`); // Fallback to alert
        return;
    }
    el.textContent = message;
    el.className = 'message-area'; // Reset classes
    if (type === 'error') el.classList.add('error');
    else if (type === 'info') el.classList.add('info');
    // Success is the default style (green background)

    el.classList.add('show');
    setTimeout(() => {
        el.classList.remove('show');
    }, duration);
}

let confirmCallback = null;
/**
 * Shows a confirmation modal to the user.
 * @param {string} message - The confirmation message.
 * @param {function} callback - Function to call with true (confirmed) or false (cancelled).
 */
function showConfirmation(message, callback) {
    const modal = document.getElementById('confirmationModal');
    const messageEl = document.getElementById('confirmationMessage');
    if (!modal || !messageEl) {
        console.error('Confirmation modal elements not found.');
        // Fallback if modal is broken
        if (confirm(message)) {
            callback(true);
        } else {
            callback(false);
        }
        return;
    }
    messageEl.textContent = message;
    modal.classList.remove('hidden');
    confirmCallback = callback;
}

// Event listeners for confirmation modal buttons (should be initialized once)
function initializeConfirmationModalListeners() {
    const confirmYesBtn = document.getElementById('confirmYes');
    const confirmNoBtn = document.getElementById('confirmNo');
    const modal = document.getElementById('confirmationModal');

    if (confirmYesBtn) {
        confirmYesBtn.addEventListener('click', () => {
            if (confirmCallback) confirmCallback(true);
            if (modal) modal.classList.add('hidden');
            confirmCallback = null;
        });
    }
    if (confirmNoBtn) {
        confirmNoBtn.addEventListener('click', () => {
            if (confirmCallback) confirmCallback(false);
            if (modal) modal.classList.add('hidden');
            confirmCallback = null;
        });
    }
}


// --- Loading Indicators ---
/**
 * Shows a loading overlay with a message.
 * @param {string} [message='Loading...'] - The message to display.
 */
function showLoading(message = 'Loading...') {
    const overlay = document.getElementById('loadingOverlay');
    const textEl = document.getElementById('loadingText');
    if (overlay && textEl) {
        textEl.textContent = message;
        overlay.classList.remove('hidden');
    } else {
        console.warn('Loading overlay elements not found.');
    }
}

/**
 * Hides the loading overlay.
 */
function hideLoading() {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
        overlay.classList.add('hidden');
    }
}

// --- Form Error Handling ---
/**
 * Displays an error message for a specific input field.
 * @param {string} inputId - The ID of the input field.
 * @param {string} message - The error message.
 */
function showError(inputId, message) {
    const el = document.getElementById(inputId + 'Error');
    const input = document.getElementById(inputId);
    if (el) {
        el.textContent = message;
        el.classList.remove('hidden');
        el.style.opacity = '0'; // For animation
        setTimeout(() => el.style.opacity = '1', 10);
    }
    if (input) {
        input.classList.add('border-red-500', 'focus:border-red-500', 'focus:ring-red-500');
        input.classList.remove('border-gray-300', 'focus:border-blue-500', 'focus:ring-blue-500', 'border-green-500', 'focus:border-green-500', 'focus:ring-green-500');
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', inputId + 'Error');
    }
}

/**
 * Clears an error message for an input field and optionally shows a success state.
 * @param {string} inputId - The ID of the input field.
 * @param {boolean} [showSuccess=false] - Whether to show a success visual state.
 */
function clearError(inputId, showSuccess = false) {
    const el = document.getElementById(inputId + 'Error');
    const input = document.getElementById(inputId);
    if (el) {
        el.textContent = '';
        el.classList.add('hidden');
    }
    if (input) {
        input.classList.remove('border-red-500', 'focus:border-red-500', 'focus:ring-red-500');
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
        if (showSuccess && input.value.trim()) { // Only show success if field has value
            input.classList.add('border-green-500', 'focus:border-green-500', 'focus:ring-green-500');
            input.classList.remove('border-gray-300', 'focus:border-blue-500', 'focus:ring-blue-500');
        } else {
            input.classList.add('border-gray-300', 'focus:border-blue-500', 'focus:ring-blue-500');
            input.classList.remove('border-green-500', 'focus:border-green-500', 'focus:ring-green-500');
        }
    }
}

/**
 * Clears all error messages from common form fields.
 */
function clearAllErrors() {
    const commonFields = ['firstName', 'lastName', 'loanNumber', 'loanDate', 'loanAmount', 'payoffDate', 'datePaid', 'actualPayoffReceived', 'refiNewLoanNumber', 'ilInterestRate', 'ilAdminFee', 'coLoanDate', 'coLoanAmount', 'ilLoanDate', 'ilLoanAmount', 'tnLoanDate', 'tnLoanAmount', 'ohLoanDate', 'ohLoanAmount'];
    commonFields.forEach(id => clearError(id));
}


// --- Tab Navigation ---
/**
 * Handles keyboard navigation (ArrowLeft, ArrowRight, Home, End, Enter, Space) for tabs.
 * @param {KeyboardEvent} event - The keyboard event.
 * @param {string} currentTabName - The name of the currently focused tab.
 */
function handleTabKeydown(event, currentTabName) {
    const tabs = ['calculator', 'database', 'payments', 'charts', 'database-analysis', 'portfolio-analytics', 'risk-analysis', 'profitability', 'predictive-modeling', 'risk-scoring', 'cash-flow', 'reports-analytics', 'instructions', 'regulations', 'user-management', 'backup', 'import', 'notifications'];
    const visibleTabs = tabs.filter(tabId => {
        const tabButton = document.getElementById(`tab-${tabId}`);
        return tabButton && !tabButton.classList.contains('hidden');
    });

    const currentIndex = visibleTabs.indexOf(currentTabName);
    let nextIndex;

    switch (event.key) {
        case 'ArrowLeft':
        case 'ArrowUp':
            event.preventDefault();
            nextIndex = currentIndex > 0 ? currentIndex - 1 : visibleTabs.length - 1;
            break;
        case 'ArrowRight':
        case 'ArrowDown':
            event.preventDefault();
            nextIndex = currentIndex < visibleTabs.length - 1 ? currentIndex + 1 : 0;
            break;
        case 'Home':
            event.preventDefault();
            nextIndex = 0;
            break;
        case 'End':
            event.preventDefault();
            nextIndex = visibleTabs.length - 1;
            break;
        case 'Enter':
        case ' ':
            event.preventDefault();
            switchTab(currentTabName); // Activate the currently focused tab
            return;
        default:
            return; // Exit if key is not handled
    }

    const nextTabButton = document.getElementById(`tab-${visibleTabs[nextIndex]}`);
    if (nextTabButton) {
        nextTabButton.focus();
    }
}


// --- Loan Status and Form Field Management ---
/**
 * Updates the visual status indicator for the loan based on its state (Paid, Refinanced, Active).
 * This function depends on global `currentLoadedLoanForCalc` and specific DOM element IDs.
 */
function updateLoanStatusIndicators() {
    const isPaid = document.getElementById('isPaid')?.checked;
    const isDefaulted = document.getElementById('isDefaulted')?.checked;
    const defaultType = document.getElementById('defaultType')?.value;
    const isPartialDefaulted = isDefaulted && defaultType === 'partial';
    const isRefinanced = currentLoadedLoanForCalc ? !!currentLoadedLoanForCalc.isRefinanced : false;

    const currentState = document.getElementById('loanState')?.value;
    let statusElement;

    switch(currentState) {
        case 'CO': statusElement = document.getElementById('coLoanStatus'); break;
        case 'IL': statusElement = document.getElementById('ilLoanStatus'); break;
        case 'TN': statusElement = document.getElementById('tnLoanStatus'); break;
        case 'OH': statusElement = document.getElementById('ohLoanStatus'); break;
        case 'KY': statusElement = document.getElementById('kyLoanStatus'); break;
        default: // Fallback for other/new states
            statusElement = document.getElementById('ilLoanStatus') || document.getElementById('coLoanStatus');
    }

    if (!statusElement) return;

    let statusClass = 'paid-indicator-active';
    let statusText = 'Active';

    if (isRefinanced) {
        statusClass = 'paid-indicator-refinanced'; statusText = 'Refinanced';
    } else if (isPaid) {
        statusClass = 'paid-indicator-paid'; statusText = 'Paid';
    } else if (isPartialDefaulted) {
        statusClass = 'paid-indicator-defaulted'; statusText = 'Partial Default';
    } else if (isDefaulted) {
        statusClass = 'paid-indicator-defaulted'; statusText = 'Defaulted';
    }
    statusElement.className = `paid-indicator ${statusClass} text-sm px-3 py-1`;
    statusElement.textContent = statusText;
}


/**
 * Disables or enables form fields based on whether a loan is considered closed (paid/refinanced).
 * Admins can often still edit closed loans.
 * @param {boolean} isDisabled - True to disable fields, false to enable.
 */
function disableFormFieldsForClosedLoan(isDisabled) {
    const isAdmin = currentUser && currentUser.role === 'admin';
    const shouldDisable = isDisabled && !isAdmin;

    const fieldsToDisable = [
        'firstName', 'lastName', 'loanNumber', 'loanDate', 'loanAmount',
        'additionalChargeType', 'additionalCharge', 'loanState',
        'ilInterestRate', 'chargeILAdminFee', 'ilAdminFee',
        'ilAdditionalChargeType', 'ilAdditionalCharge',
        'tnInterestRate', 'chargeTNAnnualFee', 'tnAnnualFeeRate',
        'tnAdditionalChargeType', 'tnAdditionalCharge',
        'ohAnnualInterestRate', 'chargeOHProcessingFee', 'ohProcessingFee',
        'ohAdditionalChargeType', 'ohAdditionalCharge',
        'coLoanDate', 'coLoanAmount', 'ilLoanDate', 'ilLoanAmount',
        'tnLoanDate', 'tnLoanAmount', 'ohLoanDate', 'ohLoanAmount',
        'kyLoanDate', 'kyLoanAmount'
    ];

    fieldsToDisable.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.disabled = shouldDisable;
    });

    const isPaidCheckbox = document.getElementById('isPaid');
    if (isPaidCheckbox) {
        isPaidCheckbox.disabled = shouldDisable || (currentLoadedLoanForCalc && !!currentLoadedLoanForCalc.isRefinanced && !isAdmin);
    }

    const isPaidChecked = isPaidCheckbox ? isPaidCheckbox.checked : false;
    const datePaidInput = document.getElementById('datePaid');
    if (datePaidInput) datePaidInput.disabled = shouldDisable || !isPaidChecked;

    const actualPayoffInput = document.getElementById('actualPayoffReceived');
    if (actualPayoffInput) actualPayoffInput.disabled = shouldDisable || !isPaidChecked;

    const payoffDateInput = document.getElementById('payoffDate');
    if (payoffDateInput) payoffDateInput.disabled = shouldDisable || isPaidChecked || (document.getElementById('isDefaulted') && document.getElementById('isDefaulted').checked);
}


/**
 * Populates a table with per diem payoff projections.
 * @param {Date} basePayoffDate - The starting date for projections.
 * @param {number} baseTotalPayoff - The payoff amount on the basePayoffDate.
 * @param {number} perDiemRate - The daily interest rate.
 * @param {string} targetElementId - The ID of the HTML element to populate.
 * @param {number} numberOfDays - How many days to project.
 * @param {boolean} [isForPrint=false] - True if generating for print, affects visibility.
 */
function populatePerDiemTable(basePayoffDate, baseTotalPayoff, perDiemRate, targetElementId, numberOfDays, isForPrint = false) {
    const tableEl = document.getElementById(targetElementId);
    if (!tableEl) return;
    tableEl.innerHTML = '';

    const containerEl = tableEl.parentElement; // Assuming targetElementId is inside the container to hide/show

    if (perDiemRate <= 0 || isNaN(basePayoffDate.getTime())) {
        if (!isForPrint && containerEl) containerEl.classList.add('hidden');
        return;
    }
    if (!isForPrint && containerEl) containerEl.classList.remove('hidden');

    for (let i = 0; i < numberOfDays; i++) {
        const nextDate = new Date(basePayoffDate);
        nextDate.setDate(basePayoffDate.getDate() + i + 1);
        const nextPayoff = baseTotalPayoff + (perDiemRate * (i + 1));
        const div = document.createElement('div');
        div.textContent = `${nextDate.toLocaleDateString()}: ${formatCurrency(nextPayoff)}`;
        tableEl.appendChild(div);
    }
}

// --- Accessibility ---
/**
 * Adds ARIA attributes and labels to improve accessibility.
 */
function addAccessibilityFeatures() {
    const formFields = {
        'firstName': 'First Name', 'lastName': 'Last Name', 'loanNumber': 'Loan Number',
        'coLoanAmount': 'Colorado loan amount', 'ilLoanAmount': 'Illinois loan amount',
        'tnLoanAmount': 'Tennessee loan amount', 'ohLoanAmount': 'Ohio loan amount',
        'kyLoanAmount': 'Kentucky loan amount',
        'coLoanDate': 'Colorado loan date', 'ilLoanDate': 'Illinois loan date',
        'tnLoanDate': 'Tennessee loan date', 'ohLoanDate': 'Ohio loan date',
        'kyLoanDate': 'Kentucky loan date',
        'payoffDate': 'Payoff date', 'loanDate': 'General Loan Date', 'loanAmount': 'General Loan Amount',
        // Add more as needed
    };
    Object.entries(formFields).forEach(([id, label]) => {
        const element = document.getElementById(id);
        if (element) {
            element.setAttribute('aria-label', label);
            if (!element.labels || element.labels.length === 0) {
                const labelElement = document.createElement('label');
                labelElement.setAttribute('for', id);
                labelElement.className = 'sr-only';
                labelElement.textContent = label;
                element.parentNode.insertBefore(labelElement, element);
            }
        }
    });

    const buttons = {
        'saveLoanBtn': 'Save loan to database',
        'clearFormBtn': 'Clear loan form', // Assuming 'clearFormBtn' is the ID for clearForm button
        'printQuoteBtn': 'Print payoff quote',
        'printFullReportBtn': 'Print full loan report',
        'darkModeToggle': 'Toggle dark mode'
    };
    Object.entries(buttons).forEach(([id, label]) => {
        const button = document.getElementById(id);
        if (button) button.setAttribute('aria-label', label);
    });

    const calculatorTabContent = document.getElementById('calculator-tab');
    if (calculatorTabContent) calculatorTabContent.setAttribute('role', 'main');

    const navigation = document.querySelector('.flex.gap-2.mb-6[role="tablist"]');
    if (navigation && !navigation.hasAttribute('aria-label')) {
        navigation.setAttribute('aria-label', 'Main application sections');
    }
}

// --- Database Optimization Modal (UI aspects) ---
function showDatabaseOptimizationModal() {
    const modal = document.getElementById('databaseOptimizationModal');
    if (modal) {
        modal.classList.remove('hidden');
        resetOptimizationModal();
    }
}

function closeDatabaseOptimizationModal() {
    const modal = document.getElementById('databaseOptimizationModal');
    if (modal) modal.classList.add('hidden');
}

function resetOptimizationModal() {
    const optOptions = document.getElementById('optimizationOptions');
    const optProgress = document.getElementById('optimizationProgress');
    const optResults = document.getElementById('optimizationResults');
    if (optOptions) optOptions.classList.remove('hidden');
    if (optProgress) optProgress.classList.add('hidden');
    if (optResults) optResults.classList.add('hidden');
}

function displayPerformanceReport(report) {
    const optProgress = document.getElementById('optimizationProgress');
    const resultsDiv = document.getElementById('optimizationResults');
    if (optProgress) optProgress.classList.add('hidden');
    if (!resultsDiv) return;

    resultsDiv.classList.remove('hidden');
    resultsDiv.innerHTML = `
        <h3 class="font-semibold text-lg mb-3 dark:text-slate-100">📊 Database Performance Report</h3>
        <div class="grid grid-cols-2 gap-4 mb-4">
            <div class="bg-gray-50 dark:bg-slate-700 p-3 rounded">
                <div class="text-sm text-gray-600 dark:text-gray-400">DB Size</div>
                <div class="text-xl font-semibold dark:text-slate-200">${report.database.estimatedSizeMB} MB</div>
            </div>
            <div class="bg-gray-50 dark:bg-slate-700 p-3 rounded">
                <div class="text-sm text-gray-600 dark:text-gray-400">Fragmentation</div>
                <div class="text-xl font-semibold ${report.database.fragmentationRatio > 0.1 ? 'text-yellow-600' : 'text-green-600'}">${(report.database.fragmentationRatio * 100).toFixed(2)}%</div>
            </div>
            <div class="bg-gray-50 dark:bg-slate-700 p-3 rounded">
                <div class="text-sm text-gray-600 dark:text-gray-400">Total Queries</div>
                <div class="text-xl font-semibold dark:text-slate-200">${report.performance.totalQueries}</div>
            </div>
            <div class="bg-gray-50 dark:bg-slate-700 p-3 rounded">
                <div class="text-sm text-gray-600 dark:text-gray-400">Slow Queries</div>
                <div class="text-xl font-semibold ${report.performance.slowQueries > 0 ? 'text-red-600' : 'text-green-600'}">${report.performance.slowQueries} (${report.performance.slowQueryPercentage}%)</div>
            </div>
        </div>
        <div class="mb-4">
            <h4 class="font-medium mb-2 dark:text-slate-200">Table Sizes:</h4>
            <div class="bg-gray-50 dark:bg-slate-700 p-3 rounded space-y-1">
                ${Object.entries(report.tableSizes).map(([table, count]) => `
                    <div class="flex justify-between text-sm">
                        <span class="dark:text-slate-300">${table}</span>
                        <span class="font-medium dark:text-slate-200">${count.toLocaleString()} rows</span>
                    </div>`).join('')}
            </div>
        </div>
        ${report.recommendations.length > 0 ? `
            <div class="mb-4">
                <h4 class="font-medium mb-2 dark:text-slate-200">Recommendations:</h4>
                <div class="space-y-2">
                    ${report.recommendations.map(rec => `
                        <div class="bg-${rec.priority === 'high' ? 'red' : rec.priority === 'medium' ? 'yellow' : 'blue'}-50 dark:bg-${rec.priority === 'high' ? 'red' : rec.priority === 'medium' ? 'yellow' : 'blue'}-900/20 border border-${rec.priority === 'high' ? 'red' : rec.priority === 'medium' ? 'yellow' : 'blue'}-200 dark:border-${rec.priority === 'high' ? 'red' : rec.priority === 'medium' ? 'yellow' : 'blue'}-800 p-3 rounded">
                            <span class="text-sm dark:text-slate-200">${rec.message}</span>
                        </div>`).join('')}
                </div>
            </div>` : ''}
        <div class="text-sm text-gray-500 dark:text-gray-400">Last optimization: ${report.performance.lastOptimization ? new Date(report.performance.lastOptimization).toLocaleString() : 'Never'}</div>`;
}

function displayOptimizationResult(result) {
    const optProgress = document.getElementById('optimizationProgress');
    const resultsDiv = document.getElementById('optimizationResults');
    if (optProgress) optProgress.classList.add('hidden');
    if (!resultsDiv) return;

    resultsDiv.classList.remove('hidden');
    resultsDiv.innerHTML = `
        <h3 class="font-semibold text-lg mb-3 text-green-600 dark:text-green-400">✅ Optimization Complete!</h3>
        <div class="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 p-4 rounded mb-4">
            <p class="font-medium mb-2 dark:text-green-300">Optimization completed in ${result.duration}ms</p>
            <ul class="list-disc list-inside space-y-1 text-sm dark:text-green-200">
                ${result.optimizations.map(opt => `<li>${opt}</li>`).join('')}
            </ul>
        </div>
        <div class="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 p-3 rounded">
            <p class="text-sm dark:text-blue-200"><strong>Next steps:</strong> Monitor query performance and run optimization monthly for best results.</p>
        </div>`;
}

function displayOptimizationError(error) {
    const optProgress = document.getElementById('optimizationProgress');
    const resultsDiv = document.getElementById('optimizationResults');
    if (optProgress) optProgress.classList.add('hidden');
    if (!resultsDiv) return;

    resultsDiv.classList.remove('hidden');
    resultsDiv.innerHTML = `
        <h3 class="font-semibold text-lg mb-3 text-red-600 dark:text-red-400">❌ Optimization Failed</h3>
        <div class="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-4 rounded">
            <p class="dark:text-red-200">${error}</p>
        </div>`;
}

function setupMonthlySchedule() {
    const optProgress = document.getElementById('optimizationProgress');
    const resultsDiv = document.getElementById('optimizationResults');
    if (optProgress) optProgress.classList.add('hidden');
    if (!resultsDiv) return;

    resultsDiv.classList.remove('hidden');
    localStorage.setItem('dbOptimizationSchedule', 'monthly');
    const nextRun = new Date();
    nextRun.setMonth(nextRun.getMonth() + 1);
    localStorage.setItem('dbOptimizationNextRun', nextRun.toISOString());

    // This function likely belongs in app.js or a main script to be called on load
    // checkScheduledOptimization();

    resultsDiv.innerHTML = `
        <h3 class="font-semibold text-lg mb-3 text-purple-600 dark:text-purple-400">🔄 Monthly Optimization Scheduled</h3>
        <div class="bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 p-4 rounded mb-4">
            <p class="font-medium mb-2 dark:text-purple-300">Automatic optimization has been scheduled!</p>
            <p class="text-sm dark:text-purple-200">Next optimization will run on: <strong>${nextRun.toLocaleDateString()}</strong></p>
        </div>
        <div class="bg-gray-50 dark:bg-slate-700 p-3 rounded">
            <p class="text-sm dark:text-slate-300">The optimization will run automatically when you log in after the scheduled date. You can also run it manually at any time.</p>
        </div>
        <button onclick="cancelOptimizationSchedule()" class="mt-3 text-sm text-red-600 dark:text-red-400 hover:underline">Cancel scheduled optimization</button>`;
}

function cancelOptimizationSchedule() {
    localStorage.removeItem('dbOptimizationSchedule');
    localStorage.removeItem('dbOptimizationNextRun');
    if (typeof showMessage === 'function') { // Check if showMessage is available
        showMessage('Monthly optimization schedule cancelled', 'info');
    } else {
        alert('Monthly optimization schedule cancelled');
    }
    resetOptimizationModal();
}

// Initialize UI elements that depend on other scripts or DOM readiness
document.addEventListener('DOMContentLoaded', () => {
    initializeConfirmationModalListeners();
    initTheme();
    addAccessibilityFeatures();

    // If checkScheduledOptimization is part of this ui.js and needed on load:
    // if (typeof checkScheduledOptimization === 'function' && localStorage.getItem('authToken')) {
    //     checkScheduledOptimization();
    // }
});
