// Enhanced CSV Import Tab Logic

// Assumes `showMessage`, `showLoading`, `hideLoading` (from ui.js) and `parseCSV` (from utils.js) are available.
// Assumes `ALL_STATES` (from auth.js or utils.js) is available.
// Assumes `loadLoansFromServer` (from api.js or database.js) is available.
// Assumes `escapeHtml` (from utils.js) is available.

let pendingImportLoans = null; // Stores loans parsed from CSV, awaiting confirmation

/**
 * Initializes the Enhanced Import tab, primarily by setting up event listeners.
 */
function loadImportTab() {
    const fileInput = document.getElementById('enhancedCsvFileInput');
    const importButton = document.getElementById('enhancedImportBtn');

    if (fileInput) {
        fileInput.addEventListener('change', handleEnhancedCsvFileSelect);
        fileInput.value = ''; // Clear any previous selection
    }
    if (importButton) {
        importButton.disabled = true; // Disable button initially
        importButton.textContent = '🚀 Import Loans';
        // Add event listener for the import button itself
        importButton.addEventListener('click', enhancedImportBtnClicked);
    }
    // Reset progress/status display
    const importStatusDiv = document.getElementById('enhancedImportStatus');
    if (importStatusDiv) importStatusDiv.classList.add('hidden');
    updateImportProgress(0, 'Ready to import...');
}


/**
 * Handles the file selection for CSV import. Reads the file and initiates parsing.
 * @param {Event} event - The file input change event.
 */
function handleEnhancedCsvFileSelect(event) {
    const file = event.target.files[0];
    const importButton = document.getElementById('enhancedImportBtn');

    if (!file) {
        if (importButton) {
            importButton.disabled = true;
            importButton.textContent = '🚀 Import Loans';
        }
        return;
    }

    if (!file.name.toLowerCase().endsWith('.csv')) {
        if(typeof showMessage === 'function') showMessage('Please select a CSV file.', 'error');
        event.target.value = ''; // Clear the input
        if (importButton) {
            importButton.disabled = true;
            importButton.textContent = '🚀 Import Loans';
        }
        return;
    }

    if (importButton) {
        importButton.disabled = false;
        importButton.textContent = `🚀 Import ${file.name}`;
    }
}

/**
 * Initiates the CSV import process from the Enhanced Import tab.
 * This function is called when the main "Import Loans" button is clicked.
 */
async function enhancedImportBtnClicked() {
    const fileInput = document.getElementById('enhancedCsvFileInput');
    if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
        if(typeof showMessage === 'function') showMessage('Please select a CSV file first.', 'error');
        return;
    }
    const file = fileInput.files[0];

    if(typeof showLoading === 'function') showLoading('Reading CSV file...');
    const reader = new FileReader();
    reader.onload = async function(e) {
        try {
            const csvData = e.target.result;
            // Ensure parseCSV is available (from utils.js)
            const parsedLoans = typeof parseCSV === 'function' ? parseCSV(csvData) : [];

            if (parsedLoans.length === 0) {
                if(typeof hideLoading === 'function') hideLoading();
                if(typeof showMessage === 'function') showMessage('The CSV file is empty or could not be parsed correctly.', 'error');
                fileInput.value = ''; // Clear file input
                return;
            }
            if(typeof hideLoading === 'function') hideLoading();
            showCsvImportPreview(parsedLoans); // Show preview modal
        } catch (error) {
            console.error('Error parsing CSV for enhanced import:', error);
            if(typeof hideLoading === 'function') hideLoading();
            if(typeof showMessage === 'function') showMessage(`Error parsing CSV: ${error.message}`, 'error');
            fileInput.value = '';
        }
    };
    reader.onerror = function(error) {
        console.error('FileReader error for enhanced import:', error);
        if(typeof hideLoading === 'function') hideLoading();
        if(typeof showMessage === 'function') showMessage('Error reading file.', 'error');
        fileInput.value = '';
    };
    reader.readAsText(file);
}


/**
 * Displays a preview of the loans to be imported in a modal.
 * @param {object[]} loans - Array of loan objects parsed from the CSV.
 */
function showCsvImportPreview(loans) {
    pendingImportLoans = loans; // Store for confirmation step

    const modalExisting = document.getElementById('csvImportModal');
    if (modalExisting) modalExisting.remove(); // Remove if already exists

    const modal = document.createElement('div');
    modal.className = 'modal'; // Ensure it's visible
    modal.id = 'csvImportModal';
    modal.style.zIndex = '2000'; // Ensure it's on top

    // Truncate preview if too many loans
    const displayLimit = 50;
    const loansForPreview = loans.slice(0, displayLimit);
    const headers = loansForPreview.length > 0 ? Object.keys(loansForPreview[0]) : [];


    modal.innerHTML = `
        <div class="modal-content bg-white dark:bg-slate-800 shadow-xl rounded-lg" style="max-width: 900px; width: 90%;">
            <h3 class="text-xl font-semibold mb-4 dark:text-slate-100">CSV Import Preview</h3>
            <p class="mb-1 text-sm dark:text-slate-300">Found <strong>${loans.length}</strong> loan(s) in the CSV file.</p>
            <p class="mb-4 text-sm dark:text-slate-300">Showing preview of up to ${displayLimit} loans. Please review before importing:</p>

            <div class="overflow-auto max-h-[60vh] mb-4 border dark:border-slate-600 rounded">
                <table class="w-full min-w-full text-left text-sm">
                    <thead class="bg-gray-100 dark:bg-slate-700 sticky top-0">
                        <tr>
                            ${headers.map(header => `<th class="border dark:border-slate-600 p-2 dark:text-slate-300">${escapeHtml(header)}</th>`).join('')}
                        </tr>
                    </thead>
                    <tbody class="dark:text-slate-300">
                        ${loansForPreview.map(loan => `
                            <tr class="border-b dark:border-slate-700 last:border-b-0">
                                ${headers.map(header => `<td class="border dark:border-slate-600 p-2">${escapeHtml(String(loan[header] === null || loan[header] === undefined ? '' : loan[header]))}</td>`).join('')}
                            </tr>
                        `).join('')}
                        ${loans.length > displayLimit ? `<tr><td colspan="${headers.length}" class="p-2 text-center dark:text-slate-400">... and ${loans.length - displayLimit} more loan(s) not shown in preview.</td></tr>` : ''}
                         ${loansForPreview.length === 0 ? `<tr><td colspan="${headers.length || 1}" class="p-2 text-center dark:text-slate-400">No data to preview. CSV might be empty or incorrectly formatted.</td></tr>` : ''}
                    </tbody>
                </table>
            </div>

            <div class="flex justify-end gap-3 mt-6">
                <button id="cancelImportBtnEnhanced" class="bg-gray-300 hover:bg-gray-400 px-4 py-2 rounded dark:bg-slate-600 dark:hover:bg-slate-500 dark:text-slate-200">Cancel</button>
                <button id="confirmImportBtnEnhanced" class="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded dark:bg-green-600 dark:hover:bg-green-700" ${loans.length === 0 ? 'disabled' : ''}>Import ${loans.length} Loans</button>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    modal.classList.remove('hidden'); // Make sure it's visible

    document.getElementById('cancelImportBtnEnhanced').addEventListener('click', () => {
        modal.remove();
        document.getElementById('enhancedCsvFileInput').value = ''; // Clear file input
        pendingImportLoans = null;
         const importButton = document.getElementById('enhancedImportBtn');
         if(importButton) {
            importButton.disabled = true;
            importButton.textContent = '🚀 Import Loans';
         }
    });

    document.getElementById('confirmImportBtnEnhanced').addEventListener('click', async () => {
        modal.remove();
        if (pendingImportLoans) {
            await proceedWithCsvImport(pendingImportLoans); // This function sends to backend
            pendingImportLoans = null;
        }
    });
}

/**
 * Proceeds with the actual import process by sending data to the backend.
 * @param {object[]} loans - Array of loan objects to import.
 */
async function proceedWithCsvImport(loans) {
    const importStatusDiv = document.getElementById('enhancedImportStatus');
    if (importStatusDiv) importStatusDiv.classList.remove('hidden');
    updateImportProgress(10, 'Preparing import...');

    if(typeof showLoading === 'function') showLoading('Importing loans...');

    // Clear file input after processing
    const fileInput = document.getElementById('enhancedCsvFileInput');
    if (fileInput) fileInput.value = '';
    const importButton = document.getElementById('enhancedImportBtn');
     if(importButton) {
        importButton.disabled = true;
        importButton.textContent = '🚀 Import Loans';
     }

    try {
        updateImportProgress(30, 'Sending data to server...');
        if (typeof importLoansAPI !== 'function') throw new Error("API function importLoansAPI not available.");
        const result = await importLoansAPI(loans); // API call
        updateImportProgress(70, 'Processing server response...');

        if(typeof hideLoading === 'function') hideLoading();

        if (result.success) { // Assuming API wrapper handles response.ok check
            updateImportProgress(100, 'Import completed!');
            let message = `Import Processed.\n`;
             if (result.summary) {
                const summary = result.summary.overview || result.summary;
                message += `\nTotal Rows: ${summary.totalRowsProcessed || result.totalProcessed || 0}`;
                message += `\nSuccessful Imports: ${summary.successfulImports || result.importedCount || 0}`;
                message += `\nFailed/Skipped: ${summary.failedImports || result.failedCount || 0}`;
            } else {
                 message += `\nSuccessful: ${result.importedCount || 0}\nFailed/Skipped: ${result.failedCount || 0}`;
            }

            if (result.validationErrors && result.validationErrors.length > 0) {
                message += `\n\nValidation Errors (first 5):`;
                result.validationErrors.slice(0, 5).forEach(err => {
                    message += `\n- Row ${err.row || (err.loanData ? err.loanData.loanNumber || 'N/A' : 'N/A')}: ${err.error || (Array.isArray(err.errors) ? err.errors.map(e => e.error || e).join(', ') : 'Unknown error')}`;
                });
                if (result.validationErrors.length > 5) message += `\n... and ${result.validationErrors.length - 5} more errors.`;
            }
            if (result.warnings && result.warnings.length > 0) {
                message += `\n\nWarnings (first 3):`;
                result.warnings.slice(0, 3).forEach(warn => {
                    message += `\n- Row ${warn.row || 'N/A'}: ${warn.warning}`;
                });
                if (result.warnings.length > 3) message += `\n... and ${result.warnings.length - 3} more warnings.`;
            }
            alert(message);
            if (typeof loadLoansFromServer === 'function') await loadLoansFromServer();
        } else {
            updateImportProgress(100, 'Import failed.');
            if(typeof showMessage === 'function') showMessage(`Import failed: ${result.error || 'Server error'}`, 'error');
        }
    } catch (error) { // Catch errors from API call or other issues
        console.error('Error in proceedWithCsvImport:', error);
        if(typeof hideLoading === 'function') hideLoading();
        updateImportProgress(100, 'Import error.');
        if(typeof showMessage === 'function') showMessage(`Import operation failed: ${error.message}`, 'error');
    }
}


/**
 * Downloads a CSV template file for loan import.
 */
function downloadImportTemplate() {
    const templateContent = `loanNumber,firstName,lastName,state,loanAmount,loanDate,interestRate,calcType,adminFee,processingFee,additionalChargeType,additionalChargeAmount,isPaid,datePaid,actualPayoffReceived,isRefinanced,dateRefinanced,refinancedToLoanId,notes\nLOAN-001,John,Doe,CO,5000.00,2024-01-15,,,,,,,,,,,,,"Colorado uses automatic tiered rates"\nLOAN-002,Jane,Smith,IL,3000.00,2024-01-20,18,,75.00,,,,,,,,,,"IL: interestRate is per 6mo (%) - default"\nLOAN-002B,Jane,Smith,IL,3000.00,2024-01-20,36,simple,75.00,,,,,,,,,,"IL: interestRate is annual simple (%) - for pre-2023 loans"\nLOAN-002C,Mike,Johnson,IL,3000.00,2024-01-20,36,annual,75.00,,,,,,,,,,"IL: interestRate is annual compound (%) - for some older loans"\nLOAN-003,Bob,Johnson,TN,4500.00,2024-01-25,18,,,,"Wire Fee",50.00,true,2024-07-25,4725.00,,,,"TN: interestRate is per 6mo (%)"\nLOAN-004,Alice,Brown,OH,2500.00,2024-02-01,45,,,100.00,,,false,,,,,,,"OH: interestRate is annual (%)"\nLOAN-005,Charlie,Wilson,KY,6000.00,2024-02-05,45,,,100.00,,,false,,,true,2024-03-05,LOAN-006,"KY: interestRate is annual (%)"\nLOAN-006,Emily,Davis,NY,3500.00,2024-02-10,18,6month,75.00,,,,false,,,,,,,"NY using 6-month periods (default)"\nLOAN-007,Michael,Lee,CA,4000.00,2024-02-15,45,annual,,100.00,,,false,,,,,,,"CA using annual compound interest"`;

    const blob = new Blob([templateContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', 'loan_import_template_enhanced.csv');
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        if(typeof showMessage === 'function') showMessage('Template downloaded!', 'success');
    } else {
        if(typeof showMessage === 'function') showMessage('Template download not supported.', 'error');
    }
}

/**
 * Displays a modal with instructions for CSV import.
 */
function showImportInstructions() {
    const modalExisting = document.getElementById('importInstructionsModal');
    if(modalExisting) modalExisting.remove();

    const modal = document.createElement('div');
    modal.className = 'modal'; // Ensure it's visible
    modal.id = 'importInstructionsModal';
    modal.style.zIndex = '2050'; // Higher than preview modal
    modal.innerHTML = `
        <div class="modal-content bg-white dark:bg-slate-800 shadow-xl rounded-lg" style="max-width: 700px;">
            <h3 class="text-xl font-semibold mb-4 dark:text-slate-100">📖 CSV Import Instructions</h3>
            <div class="space-y-3 text-sm dark:text-slate-300 max-h-[70vh] overflow-y-auto pr-2">
                <p><strong>Required Fields:</strong> <code>loanNumber</code>, <code>firstName</code>, <code>lastName</code>, <code>state</code>, <code>loanAmount</code>, <code>loanDate</code>.</p>
                <p><strong>Dates:</strong> Use YYYY-MM-DD, MM/DD/YYYY, or MM-DD-YYYY.</p>
                <p><strong>Amounts:</strong> Numbers only, e.g., 5000.00 or 5000.</p>
                <p><strong>Boolean Fields (isPaid, etc.):</strong> Use true/false, 1/0, yes/no.</p>
                <p><strong>State Codes:</strong> Standard 2-letter codes (e.g., CO, IL, TX).</p>
                <p><strong>Interest Rates:</strong> Enter as percentage (e.g., 18 for 18%). For CO, rates are automatic. For IL/TN, this is per 6-month period. For OH/KY, this is annual.</p>
                <p><strong>calcType (for "Other" states):</strong> Use "6month" (default) or "annual".</p>
                <p><strong>adminFee/processingFee:</strong> Provide if applicable for the state/calcType.</p>
                <p><strong>Notes:</strong> If your notes contain commas, enclose the entire note in double quotes (e.g., "This is a note, with a comma.").</p>
                <p class="mt-3"><strong>Tip:</strong> Download the template and use it as a guide for column names and example data.</p>
            </div>
            <div class="flex justify-end gap-3 mt-6">
                <button onclick="this.closest('.modal').remove();" class="bg-gray-300 hover:bg-gray-400 px-4 py-2 rounded dark:bg-slate-600 dark:hover:bg-slate-500 dark:text-slate-200">Close</button>
            </div>
        </div>
    `;
    document.body.appendChild(modal);
    modal.classList.remove('hidden');
}

/**
 * Test function to simulate an import with sample data (for UI testing).
 */
function testImportFunction() {
    const testLoans = [
        { loanNumber: 'SMP-TEST-001', firstName: 'John', lastName: 'Tester', state: 'CO', loanAmount: '1500.00', loanDate: '2023-01-15' },
        { loanNumber: 'SMP-TEST-002', firstName: 'Jane', lastName: 'Sampler', state: 'IL', loanAmount: '2500.00', loanDate: '2023-02-20', interestRate: '18', adminFee: '75' },
        { loanNumber: 'SMP-TEST-003', firstName: 'Robert', lastName: 'Example', state: 'FL', loanAmount: '1000.00', loanDate: '2023-03-10', interestRate: '45', calcType: 'annual', processingFee: '50' }
    ];
    showCsvImportPreview(testLoans);
}

/**
 * Updates the import progress bar and text.
 * @param {number} percent - The percentage of completion (0-100).
 * @param {string} text - The status text to display.
 */
function updateImportProgress(percent, text) {
    const progressBar = document.getElementById('enhancedImportProgressBar');
    const progressText = document.getElementById('enhancedImportProgressText');
    if (progressBar) progressBar.style.width = percent + '%';
    if (progressText) progressText.textContent = text;
}


// Attach event listener to the main import button on the enhanced import tab
document.addEventListener('DOMContentLoaded', () => {
    const enhancedImportBtn = document.getElementById('enhancedImportBtn');
    if (enhancedImportBtn) {
        enhancedImportBtn.addEventListener('click', enhancedImportBtnClicked);
    }
    loadImportTab(); // Initialize the tab on load
});
