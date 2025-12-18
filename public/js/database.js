// Database Tab Logic: Displaying, Sorting, Filtering, and Actions on Loans

let allLoans = []; // Will be populated by API call
let displayedLoans = [];
let sortState = { column: 'dateAdded', direction: 'desc' }; // Default sort
let currentDefaultLoanIndex = null; // For the default modal

/**
 * Updates the label of the database tab to show the total number of loans.
 * Relies on the `allLoans` array being populated.
 */
function updateDatabaseTabLabel() {
    const dbTabLabel = document.getElementById('database-tab-label');
    if (dbTabLabel) {
        dbTabLabel.textContent = `Loan Database (${allLoans.length})`;
    }
}

/**
 * Filters the `allLoans` array based on search input and status filter,
 * then sorts and re-renders the loans table.
 */
function filterAndRefreshLoansTable() {
    const searchInput = document.getElementById('searchInput');
    const statusFilterSelect = document.getElementById('statusFilter');
    if (!searchInput || !statusFilterSelect) return;

    const searchTerm = searchInput.value.toLowerCase();
    const statusFilter = statusFilterSelect.value;

    displayedLoans = allLoans.filter(loan => {
        const matchesSearch = (
            (loan.borrowerName || '').toLowerCase().includes(searchTerm) ||
            (loan.loanNumber || '').toLowerCase().includes(searchTerm) ||
            (loan.state || '').toLowerCase().includes(searchTerm) ||
            (loan.refinancedFromLoanId && loan.refinancedFromLoanId.toLowerCase().includes(searchTerm)) ||
            (loan.refinancedIntoLoanId && loan.refinancedIntoLoanId.toLowerCase().includes(searchTerm))
        );

        let matchesStatus = true;
        if (statusFilter) {
            switch (statusFilter) {
                case 'active':
                    matchesStatus = !loan.isPaid && !loan.isRefinanced && !loan.isDefaulted;
                    break;
                case 'paid':
                    matchesStatus = !!loan.isPaid;
                    break;
                case 'refinanced':
                    matchesStatus = !!loan.isRefinanced;
                    break;
                case 'defaulted':
                    matchesStatus = !!loan.isDefaulted;
                    break;
            }
        }
        return matchesSearch && matchesStatus;
    });

    sortDisplayedLoans();
    renderLoansTable();
}

/**
 * Sorts the `displayedLoans` array based on the current `sortState`.
 */
function sortDisplayedLoans() {
    displayedLoans.sort((a, b) => {
        let valA = a[sortState.column];
        let valB = b[sortState.column];

        // Type-specific comparisons
        if (['loanAmount', 'actualPayoffReceived', 'principalFromRollover'].includes(sortState.column)) {
            valA = parseFloat(valA) || 0;
            valB = parseFloat(valB) || 0;
        } else if (['loanDate', 'datePaid', 'dateRefinanced', 'defaultDate', 'lastModified', 'dateAdded'].includes(sortState.column)) {
            // Handle null/invalid dates gracefully for sorting
            const timeA = valA ? new Date(valA).getTime() : (sortState.direction === 'asc' ? Infinity : -Infinity);
            const timeB = valB ? new Date(valB).getTime() : (sortState.direction === 'asc' ? Infinity : -Infinity);
            if (timeA < timeB) return sortState.direction === 'asc' ? -1 : 1;
            if (timeA > timeB) return sortState.direction === 'asc' ? 1 : -1;
            return 0;
        } else if (typeof valA === 'string' && typeof valB === 'string') {
            valA = valA.toLowerCase();
            valB = valB.toLowerCase();
        } else if (valA == null && valB != null) return sortState.direction === 'asc' ? 1 : -1; // nulls last when ascending
        else if (valA != null && valB == null) return sortState.direction === 'asc' ? -1 : 1; // nulls first when descending
        else if (valA == null && valB == null) return 0;


        if (valA < valB) return sortState.direction === 'asc' ? -1 : 1;
        if (valA > valB) return sortState.direction === 'asc' ? 1 : -1;
        return 0;
    });
}

/**
 * Changes the sort column and direction for the loans table and re-renders it.
 * @param {string} column - The key of the loan object to sort by.
 */
function sortTable(column) {
    if (sortState.column === column) {
        sortState.direction = sortState.direction === 'asc' ? 'desc' : 'asc';
    } else {
        sortState.column = column;
        sortState.direction = 'asc';
    }
    sortDisplayedLoans();
    renderLoansTable();
}

/**
 * Renders the `displayedLoans` into the HTML table.
 * Also updates summary statistics.
 */
function renderLoansTable() {
    const tbody = document.getElementById('loansTableBody');
    const emptyStateEl = document.getElementById('emptyState');
    const loanStatsEl = document.getElementById('loanStats');

    if (!tbody || !emptyStateEl || !loanStatsEl) return;
    tbody.innerHTML = '';

    if (displayedLoans.length === 0) {
        emptyStateEl.classList.remove('hidden');
        loanStatsEl.classList.add('hidden');
        return;
    }
    emptyStateEl.classList.add('hidden');
    loanStatsEl.classList.remove('hidden');

    const bulkPayoffDateStr = document.getElementById('bulkPayoffDate')?.value || new Date().toISOString().split('T')[0];
    let totalPrincipalSum = 0, totalCurrentPayoffSumActive = 0, totalDefaultedLoans = 0;
    let totalDefaultedAmountRaw = 0, totalRecoveredAmount = 0;


    displayedLoans.forEach((loan, index) => {
        // Determine the date for payoff calculation for table display
        let dateForPayoffCalc = bulkPayoffDateStr;
        if (loan.isPaid && loan.datePaid) dateForPayoffCalc = loan.datePaid;
        else if (loan.isRefinanced && loan.dateRefinanced) dateForPayoffCalc = loan.dateRefinanced;
        else if (loan.isDefaulted && loan.defaultDate) dateForPayoffCalc = loan.defaultDate;

        const payoffInfo = typeof calculateFullLoanDetails === 'function' ?
            calculateFullLoanDetails(loan, dateForPayoffCalc, !!loan.isPaid, !!loan.isRefinanced, loan.actualPayoffReceived, true, loan.datePaid || loan.dateRefinanced || loan.defaultDate) :
            { totalPayoff: 0, additionalCharges: 0 };

        totalPrincipalSum += parseFloat(loan.loanAmount) || 0;
        if (!loan.isPaid && !loan.isRefinanced && !loan.isDefaulted) {
            // Current payoff for active loans should include their own additional charges for an accurate "as of today" value
            totalCurrentPayoffSumActive += (payoffInfo.totalPayoff + payoffInfo.additionalCharges);
        }
        if (loan.isDefaulted) {
            totalDefaultedLoans++;
            const payoffAtDefaultDate = typeof calculateFullLoanDetails === 'function' ?
                 calculateFullLoanDetails(loan, loan.defaultDate || bulkPayoffDateStr, false, false, null, true, loan.defaultDate).totalPayoff : (parseFloat(loan.loanAmount) || 0);
            totalDefaultedAmountRaw += payoffAtDefaultDate; // This is the value before recovery
            totalRecoveredAmount += parseFloat(loan.recoveredAmount) || 0;
        }

        let statusText, dateClosedText, closingPayoffText;
        if (loan.isRefinanced) {
            statusText = '<span class="paid-indicator paid-indicator-refinanced">Refinanced</span>';
            dateClosedText = loan.dateRefinanced ? new Date(loan.dateRefinanced + 'T00:00:00').toLocaleDateString() : 'N/A';
            // For refinanced, closing payoff is the amount rolled over.
            // The `payoffInfo.totalPayoff` from calculateFullLoanDetails (with isForTableCalc=true)
            // should represent this core amount (P+I+StructuralFees) without other additional charges.
            closingPayoffText = formatCurrency(payoffInfo.totalPayoff);
        } else if (loan.isPaid) {
            statusText = '<span class="paid-indicator paid-indicator-paid">Paid</span>';
            dateClosedText = loan.datePaid ? new Date(loan.datePaid + 'T00:00:00').toLocaleDateString() : 'N/A';
            // If actualPayoffReceived exists, use it. Otherwise, use the calculated payoff for the datePaid.
            closingPayoffText = loan.actualPayoffReceived != null ? formatCurrency(loan.actualPayoffReceived) : formatCurrency(payoffInfo.totalPayoff + payoffInfo.additionalCharges);
        } else if (loan.isDefaulted) {
            statusText = `<span class="paid-indicator paid-indicator-defaulted">Defaulted ${loan.defaultType === 'partial' ? '(Partial)' : ''}</span>`;
            dateClosedText = loan.defaultDate ? new Date(loan.defaultDate + 'T00:00:00').toLocaleDateString() : 'N/A';
            // Closing P/O for defaulted is the recovered amount.
            closingPayoffText = formatCurrency(parseFloat(loan.recoveredAmount) || 0);
        } else { // Active
            statusText = '<span class="paid-indicator paid-indicator-active">Active</span>';
            dateClosedText = 'N/A';
            closingPayoffText = 'N/A';
        }

        let linkText = '';
        if (loan.refinancedFromLoanId) {
            linkText += `<div class="refinance-info">From: <a href="#" onclick="event.stopPropagation(); if(typeof loadLoanIntoCalculator === 'function') loadLoanIntoCalculator('${loan.refinancedFromLoanId}'); return false;" title="Load original loan">${(loan.refinancedFromLoanId || '').substring(0,10)}...</a></div>`;
        }
        if (loan.refinancedIntoLoanId) {
            linkText += `<div class="refinance-info">To: <a href="#" onclick="event.stopPropagation(); if(typeof loadLoanIntoCalculator === 'function') loadLoanIntoCalculator('${loan.refinancedIntoLoanId}'); return false;" title="Load new loan">${(loan.refinancedIntoLoanId || '').substring(0,10)}...</a></div>`;
        }

        const modifiedByName = loan.modifiedByFirstName ? `${loan.modifiedByFirstName} ${loan.modifiedByLastName || ''}`.trim() : (loan.modifiedByUsername || 'N/A');
        const createdByName = loan.createdByFirstName ? `${loan.createdByFirstName} ${loan.createdByLastName || ''}`.trim() : (loan.createdByUsername || 'N/A');

        // Actions column
        let adminActions = '';
        if (currentUser && currentUser.role === 'admin') {
            adminActions += `<button onclick="event.stopPropagation(); if(typeof deleteLoanFromDatabase === 'function') deleteLoanFromDatabase('${loan.id}');" class="bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded text-xs dark:bg-red-600 dark:hover:bg-red-500">Del</button>`;
        }

        let defaultAction = '';
         if (!loan.isPaid && !loan.isRefinanced && !loan.isDefaulted) {
            defaultAction = `<button onclick="event.stopPropagation(); openDefaultModal(${index});" class="bg-yellow-500 hover:bg-yellow-600 text-white px-2 py-1 rounded text-xs ml-1 dark:bg-yellow-600 dark:hover:bg-yellow-500" title="Mark as Default">Dflt</button>`;
        } else if (loan.isDefaulted) {
            defaultAction = `<button onclick="event.stopPropagation(); removeDefault(${index});" class="bg-gray-500 hover:bg-gray-600 text-white px-2 py-1 rounded text-xs ml-1 dark:bg-gray-600 dark:hover:bg-gray-500" title="Remove Default Status">Clr Dflt</button>`;
        }


        const row = tbody.insertRow();
        row.className = 'loan-row';
        row.id = `loan-row-${loan.id}`;
        row.onclick = () => { if (typeof loadLoanIntoCalculator === 'function') loadLoanIntoCalculator(loan.id); };
        row.innerHTML = `
            <td class="border dark:border-slate-600 p-2">${loan.borrowerName}</td>
            <td class="border dark:border-slate-600 p-2">${loan.loanNumber}</td>
            <td class="border dark:border-slate-600 p-2">${loan.state}</td>
            <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(loan.loanAmount)}</td>
            <td class="border dark:border-slate-600 p-2">${new Date(loan.loanDate + 'T00:00:00').toLocaleDateString()}</td>
            <td class="border dark:border-slate-600 p-2">${statusText}</td>
            <td class="border dark:border-slate-600 p-2">${dateClosedText}</td>
            <td class="border dark:border-slate-600 p-2 text-right">${closingPayoffText}</td>
            <td class="border dark:border-slate-600 p-2 text-right">${(loan.isPaid || loan.isRefinanced || loan.isDefaulted) ? 'N/A' : formatCurrency(payoffInfo.totalPayoff)}</td>
            <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency((parseFloat(loan.additionalCharge) || 0) + (parseFloat(loan.accumulated_additional_charges) || 0))}</td>
            <td class="border dark:border-slate-600 p-2 text-xs">${linkText || 'N/A'}</td>
            <td class="border dark:border-slate-600 p-2 text-xs">Mod: ${new Date(loan.lastModified).toLocaleDateString()} by ${modifiedByName}<br>Add: ${new Date(loan.dateAdded).toLocaleDateString()} by ${createdByName}</td>
            <td class="border dark:border-slate-600 p-2 text-center">${adminActions}${defaultAction}</td>
        `;
    });

    document.getElementById('totalLoans').textContent = displayedLoans.length;
    document.getElementById('totalPrincipalSum').textContent = formatCurrency(totalPrincipalSum);
    document.getElementById('totalCurrentPayoffSum').textContent = formatCurrency(totalCurrentPayoffSumActive);
    document.getElementById('averageLoanSize').textContent = formatCurrency(displayedLoans.length > 0 ? totalPrincipalSum / displayedLoans.length : 0);
    document.getElementById('totalDefaultedLoans').textContent = totalDefaultedLoans;
    document.getElementById('totalDefaultedAmount').textContent = formatCurrency(totalDefaultedAmountRaw - totalRecoveredAmount); // Net loss
    document.getElementById('totalRecoveredAmount').textContent = formatCurrency(totalRecoveredAmount);
    document.getElementById('totalLossAmount').textContent = formatCurrency(totalDefaultedAmountRaw - totalRecoveredAmount); // Same as net defaulted amount
}

// calculateCurrentPayoffForTable function was here, now removed as its logic is in renderLoansTable's call to calculateFullLoanDetails.

/**
 * Sets the bulk payoff date input to today's date and refreshes the loans table.
 */
function setTodaysDateForBulkPayoff() {
    const bulkPayoffDateEl = document.getElementById('bulkPayoffDate');
    if (bulkPayoffDateEl) {
        bulkPayoffDateEl.value = new Date().toISOString().split('T')[0];
        filterAndRefreshLoansTable();
    }
}

/**
 * Exports all loans (respecting filters if desired, though current version exports allLoans) to a CSV file.
 */
function exportLoansToCSV() {
    if (allLoans.length === 0) {
        if(typeof showMessage === 'function') showMessage('No loans to export.', 'info');
        return;
    }

    const headers = [
        "id", "firstName", "lastName", "borrowerName", "loanNumber", "loanAmount", "loanDate", "state",
        "additionalChargeType", "additionalCharge", "accumulated_additional_charges",
        "il_interest_rate", "il_admin_fee", "il_use_simple_interest", "il_simple_interest_rate", "il_use_annual_compound", "il_annual_compound_rate",
        "tn_interest_rate", "tn_annual_fee_rate",
        "oh_annual_interest_rate", "oh_processing_fee",
        "ky_annual_interest_rate", "ky_processing_fee",
        "use_oh_style_calc", "other_state_annual_rate", "other_state_processing_fee",
        "isPaid", "datePaid", "actualPayoffReceived",
        "isRefinanced", "dateRefinanced", "refinancedIntoLoanId", "refinancedFromLoanId", "principalFromRollover",
        "isDefaulted", "defaultType", "defaultDate", "recoveredAmount", "defaultReason", "defaultNotes",
        "createdByUsername", "dateAdded", "lastModified", "modifiedByUsername"
    ];
    let csvContent = headers.join(",") + "\r\n";

    // If allUsers is available, create a map for quick username lookup
    const usersMap = (typeof allUsers !== 'undefined' && Array.isArray(allUsers))
        ? allUsers.reduce((map, user) => { map[user.id] = user.username; return map; }, {})
        : {};

    allLoans.forEach(loan => {
        const createdByUsername = usersMap[loan.createdBy] || loan.createdByUsername || loan.createdBy || '';
        const modifiedByUsername = usersMap[loan.modifiedBy] || loan.modifiedByUsername || loan.modifiedBy || '';
        const row = [
            `"${loan.id || ''}"`, `"${loan.firstName || ''}"`, `"${loan.lastName || ''}"`, `"${loan.borrowerName || ''}"`,
            `"${loan.loanNumber || ''}"`, loan.loanAmount || 0, `"${loan.loanDate || ''}"`, `"${loan.state || 'CO'}"`,
            `"${loan.additionalChargeType || ''}"`, loan.additionalCharge || 0, loan.accumulated_additional_charges || 0,
            loan.il_interest_rate != null ? loan.il_interest_rate : '', loan.il_admin_fee || 0,
            loan.il_use_simple_interest ? 1:0, loan.il_simple_interest_rate != null ? loan.il_simple_interest_rate : '',
            loan.il_use_annual_compound ? 1:0, loan.il_annual_compound_rate != null ? loan.il_annual_compound_rate : '',
            loan.tn_interest_rate != null ? loan.tn_interest_rate : '', loan.tn_annual_fee_rate != null ? loan.tn_annual_fee_rate : '',
            loan.oh_annual_interest_rate != null ? loan.oh_annual_interest_rate : '', loan.oh_processing_fee || 0,
            loan.ky_annual_interest_rate != null ? loan.ky_annual_interest_rate : '', loan.ky_processing_fee || 0,
            loan.use_oh_style_calc ? 1:0, loan.other_state_annual_rate != null ? loan.other_state_annual_rate : '', loan.other_state_processing_fee || 0,
            loan.isPaid ? 1 : 0, `"${loan.datePaid || ''}"`, loan.actualPayoffReceived != null ? loan.actualPayoffReceived : '',
            loan.isRefinanced ? 1 : 0, `"${loan.dateRefinanced || ''}"`,
            `"${loan.refinancedIntoLoanId || ''}"`, `"${loan.refinancedFromLoanId || ''}"`, loan.principalFromRollover || 0,
            loan.isDefaulted ? 1 : 0, `"${loan.defaultType || ''}"`, `"${loan.defaultDate || ''}"`,
            loan.recoveredAmount || 0, `"${loan.defaultReason || ''}"`, `"${(loan.defaultNotes || '').replace(/"/g, '""')}"`, // Escape double quotes in notes
            `"${createdByUsername}"`, `"${loan.dateAdded || ''}"`, `"${loan.lastModified || ''}"`, `"${modifiedByUsername}"`
        ];
        csvContent += row.join(",") + "\r\n";
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement("a");
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", `smp_loans_export_${new Date().toISOString().split('T')[0]}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    } else {
        if(typeof showMessage === 'function') showMessage('CSV export not supported by your browser.', 'error');
    }
}

/**
 * Generates and triggers printing of a full loan report.
 */
function printFullLoanReport() {
    if (allLoans.length === 0) {
        if(typeof showMessage === 'function') showMessage('No loans in database to print.', 'info');
        return;
    }
    const reportDate = (new Date()).toLocaleDateString();
    const bulkPayoffDateInput = document.getElementById('bulkPayoffDate');
    const bulkPayoffDate = bulkPayoffDateInput?.value || new Date().toISOString().split('T')[0];
    const bulkPayoffDateFormatted = new Date(bulkPayoffDate + "T00:00:00").toLocaleDateString();

    let tableHTML = `<div class="print-full-report-title">Full Loan Report</div>
                     <div class="print-report-date">Report Date: ${reportDate}</div>
                     <div class="print-report-date">Payoffs Calculated As Of: ${bulkPayoffDateFormatted}</div>
                     <table class="print-full-report-table">
                     <thead><tr><th>Borrower</th><th>Loan #</th><th>State</th><th class="text-right">Amount</th><th>Loan Date</th><th>Status</th><th>Date Closed</th><th class="text-right">Closing P/O</th><th class="text-right">Current P/O</th><th>Links</th><th>Last Modified</th><th>By</th></tr></thead><tbody>`;

    allLoans.forEach(loan => {
        const payoffInfo = typeof calculateFullLoanDetails === 'function' ?
             calculateFullLoanDetails(loan, bulkPayoffDate, !!loan.isPaid, !!loan.isRefinanced, loan.actualPayoffReceived, true, loan.datePaid || loan.dateRefinanced || loan.defaultDate) :
             { totalPayoff: 0 };

        let statusText, dateClosedText, closingPayoffText;
        if (loan.isRefinanced) {
            statusText = 'Refinanced';
            dateClosedText = loan.dateRefinanced ? new Date(loan.dateRefinanced + 'T00:00:00').toLocaleDateString() : '';
            const refiPayoffDetails = typeof calculateFullLoanDetails === 'function' ? calculateFullLoanDetails(loan, loan.dateRefinanced, false, true, null, true, loan.dateRefinanced) : {totalPayoff: 0};
            closingPayoffText = formatCurrency(refiPayoffDetails.totalPayoff);
        } else if (loan.isPaid) {
            statusText = 'Paid';
            dateClosedText = loan.datePaid ? new Date(loan.datePaid + 'T00:00:00').toLocaleDateString() : '';
            closingPayoffText = loan.actualPayoffReceived != null ? formatCurrency(loan.actualPayoffReceived) : formatCurrency(payoffInfo.totalPayoff);
        } else if (loan.isDefaulted) {
            statusText = `Defaulted ${loan.defaultType === 'partial' ? '(Partial)' : '(Full)'}`;
            dateClosedText = loan.defaultDate ? new Date(loan.defaultDate + 'T00:00:00').toLocaleDateString() : '';
            closingPayoffText = loan.recoveredAmount ? formatCurrency(loan.recoveredAmount) : '$0.00';
        }
         else {
            statusText = 'Active'; dateClosedText = ''; closingPayoffText = '';
        }

        let linkText = '';
        if (loan.refinancedFromLoanId) linkText += `From: ${(loan.refinancedFromLoanId || '').substring(0,10)}.. `;
        if (loan.refinancedIntoLoanId) linkText += `To: ${(loan.refinancedIntoLoanId || '').substring(0,10)}..`;

        const modifiedByName = loan.modifiedByFirstName ? `${loan.modifiedByFirstName} ${loan.modifiedByLastName || ''}`.trim() : (loan.modifiedByUsername || 'N/A');

        tableHTML += `<tr>
            <td>${loan.borrowerName}</td><td>${loan.loanNumber}</td><td>${loan.state}</td>
            <td class="text-right">${formatCurrency(loan.loanAmount)}</td>
            <td>${new Date(loan.loanDate + "T00:00:00").toLocaleDateString()}</td><td>${statusText}</td>
            <td>${dateClosedText}</td><td class="text-right">${closingPayoffText}</td>
            <td class="text-right">${(loan.isPaid || loan.isRefinanced || loan.isDefaulted) ? 'N/A' : formatCurrency(payoffInfo.totalPayoff)}</td>
            <td>${linkText || ''}</td><td>${new Date(loan.lastModified).toLocaleDateString()}</td><td>${modifiedByName}</td>
        </tr>`;
    });
    tableHTML += "</tbody></table>";

    const printQuoteContentEl = document.getElementById('print-quote-content');
    const fullReportEl = document.getElementById('print-full-report-table-content');
    const perDiemPrintContainer = document.getElementById('print-per-diem-breakdown-container');

    if (printQuoteContentEl) printQuoteContentEl.style.display = 'none';
    if (fullReportEl) {
        fullReportEl.innerHTML = tableHTML;
        fullReportEl.classList.add('print-active');
        fullReportEl.style.display = 'block';
    }
    if (perDiemPrintContainer) perDiemPrintContainer.classList.remove('print-active');

    window.print();

    if (fullReportEl) {
      fullReportEl.classList.remove('print-active');
      fullReportEl.style.display = 'none';
    }
}

// --- Default Management Modal Functions (called from database table) ---
/**
 * Opens the modal to mark a loan as defaulted.
 * @param {number} displayedIndex - The index of the loan in the `displayedLoans` array.
 */
function openDefaultModal(displayedIndex) {
    const loan = displayedLoans[displayedIndex];
    if (!loan) return;
    // Find the actual loan in allLoans array to ensure we have the full object if displayedLoans is partial
    const actualLoan = allLoans.find(l => l.id === loan.id);
    if (!actualLoan) return;

    currentDefaultLoanIndex = allLoans.findIndex(l => l.id === loan.id); // Store index from allLoans

    document.getElementById('defaultLoanBorrower').textContent = actualLoan.borrowerName || `${actualLoan.firstName} ${actualLoan.lastName}`;
    document.getElementById('defaultLoanAmount').textContent = formatCurrency(parseFloat(actualLoan.loanAmount));
    document.getElementById('defaultLoanDate').textContent = formatDateForInput(actualLoan.loanDate); // Use util

    const currentDate = new Date().toISOString().split('T')[0];
    const payoffInfo = typeof calculateFullLoanDetails === 'function' ?
        calculateFullLoanDetails(actualLoan, currentDate, false, false, null, true, null) : { totalPayoff: 0 };

    document.getElementById('defaultCurrentPayoff').textContent = formatCurrency(payoffInfo.totalPayoff);
    document.getElementById('maxRecoverable').textContent = formatCurrency(payoffInfo.totalPayoff);
    document.getElementById('defaultDate').value = currentDate;

    resetDefaultForm();
    document.getElementById('defaultModal').classList.remove('hidden');
}

/** Closes the default management modal. */
function closeDefaultModal() {
    document.getElementById('defaultModal').classList.add('hidden');
    currentDefaultLoanIndex = null;
    resetDefaultForm();
}

/** Resets the fields in the default management modal. */
function resetDefaultForm() {
    const radioButtons = document.querySelectorAll('input[name="defaultType"]');
    radioButtons.forEach(radio => radio.checked = false);
    document.getElementById('recoveredAmount').value = '';
    document.getElementById('defaultReason').value = '';
    document.getElementById('defaultNotes').value = '';
    document.getElementById('recoveredAmountSection').classList.add('hidden');
}

/** Toggles the visibility of the recovered amount input based on default type selection. */
function toggleRecoveredAmount() {
    const selectedType = document.querySelector('input[name="defaultType"]:checked')?.value;
    const recoveredSection = document.getElementById('recoveredAmountSection');
    const recoveredAmountInput = document.getElementById('recoveredAmount');

    if (selectedType === 'partial') {
        recoveredSection.classList.remove('hidden');
        recoveredAmountInput.required = true;
    } else {
        recoveredSection.classList.add('hidden');
        recoveredAmountInput.required = false;
        recoveredAmountInput.value = '';
    }
}

/**
 * Processes the default marking action from the modal.
 * This function updates the local `allLoans` array.
 * The loan should then be saved via the main calculator form to persist to the server.
 */
async function processDefault() {
    if (currentDefaultLoanIndex === null || currentDefaultLoanIndex < 0 || currentDefaultLoanIndex >= allLoans.length) {
        if(typeof showMessage === 'function') showMessage('Error: No valid loan selected for default.', 'error');
        return;
    }

    const selectedType = document.querySelector('input[name="defaultType"]:checked')?.value;
    if (!selectedType) {
        if(typeof showMessage === 'function') showMessage('Please select a default type.', 'error');
        return;
    }
    const defaultDate = document.getElementById('defaultDate').value;
    if (!defaultDate) {
        if(typeof showMessage === 'function') showMessage('Please select a default date.', 'error');
        return;
    }

    let recoveredAmount = 0;
    const loanToDefault = allLoans[currentDefaultLoanIndex];
    const payoffAtDefaultDate = typeof calculateFullLoanDetails === 'function' ?
        calculateFullLoanDetails(loanToDefault, defaultDate, false, false, null, true, defaultDate).totalPayoff : 0;


    if (selectedType === 'partial') {
        const recoveredInput = document.getElementById('recoveredAmount').value;
        const recoveredNum = parseFloat(unformatCurrency(recoveredInput));
        if (!recoveredInput || isNaN(recoveredNum) || recoveredNum < 0) {
            if(typeof showMessage === 'function') showMessage('Please enter a valid non-negative recovered amount.', 'error');
            return;
        }
        if (recoveredNum > payoffAtDefaultDate) {
            if(typeof showMessage === 'function') showMessage('Recovered amount cannot exceed the payoff amount on the default date.', 'error');
            return;
        }
        recoveredAmount = recoveredNum;
    }

    const defaultReason = document.getElementById('defaultReason').value;
    const defaultNotes = document.getElementById('defaultNotes').value;

    // Update the loan object in allLoans directly
    loanToDefault.isDefaulted = true;
    loanToDefault.defaultType = selectedType;
    loanToDefault.defaultDate = defaultDate;
    loanToDefault.recoveredAmount = recoveredAmount;
    loanToDefault.defaultReason = defaultReason;
    loanToDefault.defaultNotes = defaultNotes;
    loanToDefault.isPaid = false; // Ensure it's not marked as paid
    loanToDefault.isRefinanced = false; // Ensure it's not marked as refinanced
    loanToDefault.lastModified = new Date().toISOString();
    loanToDefault.modifiedBy = currentUser ? currentUser.id : null; // Track who made the change
    loanToDefault.modifiedByUsername = currentUser ? currentUser.username : null;
    loanToDefault.modifiedByFirstName = currentUser ? currentUser.firstName : null;
    loanToDefault.modifiedByLastName = currentUser ? currentUser.lastName : null;


    closeDefaultModal();
    filterAndRefreshLoansTable(); // Refresh the table display

    if(typeof showMessage === 'function') showMessage(`Loan marked as ${selectedType} default. Save changes in Calculator tab to persist.`, 'info', 5000);

    // Load the defaulted loan into the calculator so the user can "Save to Database"
    if (typeof loadLoanIntoCalculator === 'function') loadLoanIntoCalculator(loanToDefault.id);
}

/**
 * Removes the default status from a loan in the local `allLoans` array.
 * The loan should then be saved via the main calculator form to persist to the server.
 * @param {number} displayedIndex - The index of the loan in the `displayedLoans` array.
 */
function removeDefault(displayedIndex) {
    const loanFromDisplay = displayedLoans[displayedIndex];
    if (!loanFromDisplay) return;
    const actualIndex = allLoans.findIndex(l => l.id === loanFromDisplay.id);
    if (actualIndex === -1) return;

    const loanToClear = allLoans[actualIndex];

    const confirmClear = () => {
        loanToClear.isDefaulted = false;
        loanToClear.defaultType = null;
        loanToClear.defaultDate = null;
        loanToClear.recoveredAmount = 0;
        loanToClear.defaultReason = '';
        loanToClear.defaultNotes = '';
        loanToClear.lastModified = new Date().toISOString();
        loanToClear.modifiedBy = currentUser ? currentUser.id : null;
        loanToClear.modifiedByUsername = currentUser ? currentUser.username : null;
        loanToClear.modifiedByFirstName = currentUser ? currentUser.firstName : null;
        loanToClear.modifiedByLastName = currentUser ? currentUser.lastName : null;


        filterAndRefreshLoansTable();
        if(typeof showMessage === 'function') showMessage('Default status removed. Save changes in Calculator tab to persist.', 'info', 5000);
        if (typeof loadLoanIntoCalculator === 'function') loadLoanIntoCalculator(loanToClear.id);
    };

    if (typeof showConfirmation === 'function') {
        showConfirmation('Are you sure you want to remove the default status from this loan?', (confirmed) => {
            if (confirmed) confirmClear();
        });
    } else if (confirm('Are you sure you want to remove the default status from this loan?')) {
        confirmClear();
    }
}
