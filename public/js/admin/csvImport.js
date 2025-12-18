// public/js/admin/csvImport.js
// Handles logic for the Enhanced CSV Import tab.

(function(App, UIUtils, ApiService, AppUtils) {
    'use strict';

    window.CSVImport = {
        dom: {
            enhancedCsvFileInput: null,
            enhancedImportBtn: null,
            importStatusDiv: null,
            importProgressBar: null,
            importProgressText: null,
        },
        pendingImportLoans: null, // To store parsed loans before confirmation

        initialize: function() {
            // Admin check should happen in app.js before calling this
            this.cacheDOMElements();
            this.setupEventListeners();
            this.resetImportUI();
        },

        cacheDOMElements: function() {
            this.dom.enhancedCsvFileInput = document.getElementById('enhancedCsvFileInput');
            this.dom.enhancedImportBtn = document.getElementById('enhancedImportBtn');
            this.dom.importStatusDiv = document.getElementById('enhancedImportStatus'); // Corrected ID
            this.dom.importProgressBar = document.getElementById('enhancedImportProgressBar'); // Corrected ID
            this.dom.importProgressText = document.getElementById('enhancedImportProgressText'); // Corrected ID

            // Template and Instructions buttons
            const downloadTemplateBtn = document.querySelector('#import-tab button[onclick^="downloadImportTemplate"]');
            if (downloadTemplateBtn) this.dom.downloadTemplateBtn = downloadTemplateBtn;

            const showInstructionsBtn = document.querySelector('#import-tab button[onclick^="showImportInstructions"]');
            if (showInstructionsBtn) this.dom.showInstructionsBtn = showInstructionsBtn;
        },

        setupEventListeners: function() {
            if (this.dom.enhancedCsvFileInput) {
                this.dom.enhancedCsvFileInput.addEventListener('change', (event) => this.handleFileSelect(event));
            }
            if (this.dom.enhancedImportBtn) {
                this.dom.enhancedImportBtn.addEventListener('click', () => this.triggerImportPreview());
            }
            if (this.dom.downloadTemplateBtn) {
                 this.dom.downloadTemplateBtn.onclick = null; // remove inline
                 this.dom.downloadTemplateBtn.addEventListener('click', () => this.downloadImportTemplate());
            }
            if (this.dom.showInstructionsBtn) {
                 this.dom.showInstructionsBtn.onclick = null; // remove inline
                 this.dom.showInstructionsBtn.addEventListener('click', () => this.showImportInstructions());
            }
            // Test button from original HTML
            const testImportBtn = document.querySelector('#import-tab button[onclick^="testImportFunction"]');
            if (testImportBtn) {
                testImportBtn.onclick = null;
                testImportBtn.addEventListener('click', () => this.testImportFunction());
            }
        },

        resetImportUI: function() {
            if (this.dom.enhancedCsvFileInput) this.dom.enhancedCsvFileInput.value = '';
            if (this.dom.enhancedImportBtn) {
                this.dom.enhancedImportBtn.disabled = true;
                this.dom.enhancedImportBtn.textContent = '🚀 Import Loans';
            }
            if (this.dom.importStatusDiv) this.dom.importStatusDiv.classList.add('hidden');
            if (this.dom.importProgressBar) this.dom.importProgressBar.style.width = '0%';
            if (this.dom.importProgressText) this.dom.importProgressText.textContent = 'Ready to import...';
            this.pendingImportLoans = null;

            // Remove any existing preview modal
            const existingModal = document.getElementById('csvImportModal');
            if (existingModal) existingModal.remove();
        },

        handleFileSelect: function(event) {
            const file = event.target.files[0];
            if (file) {
                if (this.dom.enhancedImportBtn) {
                    this.dom.enhancedImportBtn.disabled = false;
                    this.dom.enhancedImportBtn.textContent = `🚀 Import ${AppUtils.escapeHtml(file.name)}`;
                }
            } else {
                 if (this.dom.enhancedImportBtn) {
                    this.dom.enhancedImportBtn.disabled = true;
                    this.dom.enhancedImportBtn.textContent = '🚀 Import Loans';
                }
            }
        },

        triggerImportPreview: function() {
            if (!this.dom.enhancedCsvFileInput || this.dom.enhancedCsvFileInput.files.length === 0) {
                UIUtils.showMessage('Please select a CSV file first.', 'error');
                return;
            }
            const file = this.dom.enhancedCsvFileInput.files[0];
            if (!file.name.toLowerCase().endsWith('.csv')) {
                UIUtils.showMessage('Please select a valid CSV file.', 'error');
                this.dom.enhancedCsvFileInput.value = ''; // Clear
                if (this.dom.enhancedImportBtn) this.dom.enhancedImportBtn.disabled = true;
                return;
            }

            UIUtils.showLoading('Reading CSV file...');
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const csvData = e.target.result;
                    this.pendingImportLoans = this._parseCSV(csvData); // Store parsed data
                    if (this.pendingImportLoans.length === 0) {
                        UIUtils.showMessage('The CSV file is empty or contains no valid loan data.', 'error');
                        this.resetImportUI();
                        return;
                    }
                    this._showCsvImportPreviewModal(this.pendingImportLoans);
                } catch (error) {
                    UIUtils.showMessage('Error parsing CSV: ' + error.message, 'error');
                    this.resetImportUI();
                } finally {
                    UIUtils.hideLoading();
                }
            };
            reader.onerror = () => {
                UIUtils.hideLoading();
                UIUtils.showMessage('Error reading file.', 'error');
                this.resetImportUI();
            };
            reader.readAsText(file);
        },

        _parseCSV: function(csvText) {
            // (Copied and adapted from original HTML, can be refined)
            const lines = csvText.split(/\r?\n/).filter(line => line.trim() !== '');
            if (lines.length < 2) return []; // Need headers and at least one data row

            const headers = lines[0].split(',').map(h => h.trim().toLowerCase().replace(/"/g, ''));
            const loans = [];

            // Normalize common header variations
            const headerMap = {
                'loannumber': 'loanNumber', 'loan number': 'loanNumber',
                'borrowername': 'borrowerName', 'borrower name': 'borrowerName',
                'firstname': 'firstName', 'first name': 'firstName',
                'lastname': 'lastName', 'last name': 'lastName',
                'loanamount': 'loanAmount', 'loan amount': 'loanAmount',
                'coamount': 'loanAmount', // Map state specific amount to general
                'ilamount': 'loanAmount',
                'tnamount': 'loanAmount',
                'ohamount': 'loanAmount',
                'kyamount': 'loanAmount',
                'loandate': 'loanDate', 'loan date': 'loanDate',
                'state': 'state',
                'interestrate': 'interestRate', 'interest rate': 'interestRate', 'il_interest_rate': 'interestRate',
                'calctype': 'calcType', 'calculation type': 'calcType',
                'adminfee': 'adminFee', 'il_admin_fee': 'adminFee',
                'processingfee': 'processingFee', 'oh_processing_fee': 'processingFee', 'ky_processing_fee': 'processingFee',
                'additionalchargetype': 'additionalChargeType',
                'additionalchargeamount': 'additionalCharge', 'additionalcharge': 'additionalCharge',
                'ispaid': 'isPaid', 'paid': 'isPaid',
                'datepaid': 'datePaid',
                'actualpayoffreceived': 'actualPayoffReceived',
                'isrefinanced': 'isRefinanced', 'refinanced': 'isRefinanced',
                'daterefinanced': 'dateRefinanced',
                'refinancedtoloanid': 'refinancedIntoLoanId',
                'notes': 'notes'
                // Add more mappings as needed
            };
            const mappedHeaders = headers.map(h => headerMap[h] || h);

            for (let i = 1; i < lines.length; i++) {
                const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''));
                const loan = {};
                let hasRequiredFields = true;

                mappedHeaders.forEach((header, index) => {
                    const value = values[index] || '';
                    if (header === 'borrowerName' && !loan.firstName && !loan.lastName) {
                        loan.borrowerName = value;
                        const nameParts = value.split(' ');
                        loan.firstName = nameParts[0] || '';
                        loan.lastName = nameParts.slice(1).join(' ') || '';
                    } else if (['loanAmount', 'adminFee', 'processingFee', 'additionalCharge', 'actualPayoffReceived'].includes(header)) {
                        loan[header] = parseFloat(AppUtils.unformatCurrency(value)) || 0;
                    } else if (header === 'interestRate') {
                        loan[header] = parseFloat(value.replace('%', '')) || 0; // Store as percentage number
                    } else if (['isPaid', 'isRefinanced', 'isDefaulted'].includes(header)) {
                        const boolValue = value.toLowerCase();
                        loan[header] = boolValue === '1' || boolValue === 'true' || boolValue === 'yes' || boolValue === 'y';
                    } else if (header === 'loanDate' || header === 'datePaid' || header === 'dateRefinanced') {
                        // Try to parse date, ensure YYYY-MM-DD format for backend
                        try {
                            loan[header] = AppUtils.formatDateForInput(new Date(value));
                        } catch (e) { loan[header] = value; /* keep original if unparsable */ }
                    }
                    else {
                        loan[header] = value;
                    }
                });

                // Basic validation for required fields after mapping
                if (!loan.loanNumber || !loan.firstName || !loan.lastName || !loan.loanAmount || !loan.loanDate || !loan.state) {
                    hasRequiredFields = false;
                }
                if(hasRequiredFields) loans.push(loan);
            }
            return loans;
        },

        _showCsvImportPreviewModal: function(loans) {
            const existingModal = document.getElementById('csvImportModal');
            if (existingModal) existingModal.remove();

            const modal = document.createElement('div');
            modal.className = 'modal flex items-center justify-center'; // Ensure modal is centered
            modal.id = 'csvImportModal';
            modal.innerHTML = `
                <div class="modal-content bg-white dark:bg-slate-700 p-6 rounded-lg shadow-xl" style="max-width: 900px; width: 90%;">
                    <h3 class="text-xl font-semibold mb-4 dark:text-slate-100">CSV Import Preview</h3>
                    <p class="mb-4 dark:text-slate-300">Found ${loans.length} loans. Review the first few rows:</p>
                    <div class="overflow-x-auto max-h-96 mb-4 border dark:border-slate-600 rounded">
                        <table class="w-full text-sm">
                            <thead class="sticky top-0 bg-gray-100 dark:bg-slate-800">
                                <tr class="text-left">
                                    <th class="p-2 dark:text-slate-300">Loan #</th><th class="p-2 dark:text-slate-300">Borrower</th>
                                    <th class="p-2 dark:text-slate-300">State</th><th class="p-2 dark:text-slate-300 text-right">Amount</th>
                                    <th class="p-2 dark:text-slate-300">Date</th><th class="p-2 dark:text-slate-300">Status</th>
                                </tr>
                            </thead>
                            <tbody class="dark:text-slate-300">
                                ${loans.slice(0, 10).map(loan => `
                                    <tr class="border-t dark:border-slate-600">
                                        <td class="p-2">${AppUtils.escapeHtml(loan.loanNumber || 'N/A')}</td>
                                        <td class="p-2">${AppUtils.escapeHtml(loan.borrowerName || `${loan.firstName} ${loan.lastName}`)}</td>
                                        <td class="p-2">${AppUtils.escapeHtml(loan.state || 'N/A')}</td>
                                        <td class="p-2 text-right">${AppUtils.formatCurrency(loan.loanAmount || 0)}</td>
                                        <td class="p-2">${AppUtils.escapeHtml(loan.loanDate || 'N/A')}</td>
                                        <td class="p-2">${loan.isPaid ? 'Paid' : loan.isRefinanced ? 'Refinanced' : loan.isDefaulted ? 'Defaulted' : 'Active'}</td>
                                    </tr>`).join('')}
                                ${loans.length > 10 ? `<tr><td colspan="6" class="p-2 text-center dark:text-slate-400">... and ${loans.length - 10} more rows</td></tr>` : ''}
                            </tbody>
                        </table>
                    </div>
                    <div class="flex justify-end gap-3 mt-6">
                        <button id="cancelImportBtn" class="bg-gray-300 hover:bg-gray-400 px-4 py-2 rounded dark:bg-slate-600 dark:hover:bg-slate-500 dark:text-slate-200">Cancel</button>
                        <button id="confirmImportBtn" class="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded dark:bg-green-600 dark:hover:bg-green-500">Import ${loans.length} Loans</button>
                    </div>
                </div>`;
            document.body.appendChild(modal);

            document.getElementById('cancelImportBtn').addEventListener('click', () => this.resetImportUI());
            document.getElementById('confirmImportBtn').addEventListener('click', () => this.proceedWithCsvImport());
        },

        proceedWithCsvImport: async function() {
            if (!this.pendingImportLoans || this.pendingImportLoans.length === 0) {
                UIUtils.showMessage('No loans to import.', 'error');
                this.resetImportUI();
                return;
            }
            if (this.dom.importStatusDiv) this.dom.importStatusDiv.classList.remove('hidden');
            this._updateProgress(0, 'Starting import...');

            try {
                const result = await ApiService.importLoans(this.pendingImportLoans); // Uses global ApiService
                this._updateProgress(100, 'Import complete.');

                let message = `Import finished.\n`;
                if (result.summary) {
                    message += `Processed: ${result.summary.totalRowsProcessed}, Successful: ${result.summary.successfulImports}, Failed: ${result.summary.failedImports}.`;
                    if (result.validationErrors && result.validationErrors.length > 0) {
                         message += `\nTop Errors: ${result.validationErrors.slice(0,3).map(e => `Row ${e.row}: ${e.errors ? e.errors.map(err=>err.error).join(', ') : e.error }`).join('; ')}`;
                    }
                } else {
                    message = result.message || 'Import process finished.';
                }
                UIUtils.showMessage(message, result.success ? 'success' : 'info', result.success ? 3000 : 5000);

                if (result.success && result.summary && result.summary.successfulImports > 0) {
                    App.refreshLoanData(); // Refresh main loan list
                }

            } catch (error) {
                this._updateProgress(100, 'Import failed.');
                UIUtils.showMessage('Import error: ' + (error.error || error.message), 'error');
            } finally {
                this.resetImportUI(); // Clear file input, etc.
                // Keep status message visible for a bit longer if needed, then hide.
                setTimeout(() => {
                    if (this.dom.importStatusDiv) this.dom.importStatusDiv.classList.add('hidden');
                }, 5000);
            }
        },

        _updateProgress: function(percent, text) {
            if (this.dom.importProgressBar) this.dom.importProgressBar.style.width = percent + '%';
            if (this.dom.importProgressText) this.dom.importProgressText.textContent = text;
        },

        downloadImportTemplate: function() {
            const templateContent = `loanNumber,firstName,lastName,state,loanAmount,loanDate,interestRate,calcType,adminFee,processingFee,additionalChargeType,additionalCharge,isPaid,datePaid,actualPayoffReceived,isRefinanced,dateRefinanced,refinancedIntoLoanId,notes\nLOAN-001,John,Doe,CO,5000.00,2024-01-15,,,,,,,,true,2024-06-15,5250.00,,,,Example CO loan\nLOAN-002,Jane,Smith,IL,3000.00,2024-01-20,18,,75.00,,,,false,,,,,,Example IL loan`;
            const blob = new Blob([templateContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement('a');
            if (link.download !== undefined) {
                const url = URL.createObjectURL(blob);
                link.setAttribute('href', url);
                link.setAttribute('download', 'loan_import_template.csv');
                link.style.visibility = 'hidden';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
                UIUtils.showMessage('Template downloaded!', 'success');
            } else {
                UIUtils.showMessage('Template download not supported.', 'error');
            }
        },

        showImportInstructions: function() {
            const existingModal = document.getElementById('csvInstructionsModal');
            if (existingModal) existingModal.remove();

            const modal = document.createElement('div');
            modal.className = 'modal flex items-center justify-center';
            modal.id = 'csvInstructionsModal';
            // Simplified instructions for brevity
            modal.innerHTML = `
                <div class="modal-content bg-white dark:bg-slate-700 p-6 rounded-lg shadow-xl" style="max-width: 700px; width: 90%;">
                    <h3 class="text-xl font-semibold mb-4 dark:text-slate-100">📖 CSV Import Instructions</h3>
                    <div class="space-y-3 text-sm dark:text-slate-300 max-h-[60vh] overflow-y-auto pr-2">
                        <p><strong>Required Fields:</strong> loanNumber, firstName, lastName, state, loanAmount, loanDate.</p>
                        <p><strong>Dates:</strong> Use YYYY-MM-DD format preferably (e.g., 2024-07-29).</p>
                        <p><strong>Boolean:</strong> Use true/false or 1/0 for fields like isPaid, isRefinanced.</p>
                        <p><strong>State-Specific:</strong>
                            <ul>
                                <li><strong>CO:</strong> Tiered rates are automatic. Use 'additionalCharge' and 'additionalChargeType'.</li>
                                <li><strong>IL:</strong> Provide 'interestRate' (as %, e.g., 18 for 18%), 'adminFee'. Can use 'calcType' (simple/annual) for older loans.</li>
                                <li><strong>TN:</strong> Provide 'interestRate' (as %, e.g., 18), 'tn_annual_fee_rate' (as %, e.g., 10).</li>
                                <li><strong>OH/KY:</strong> Provide 'interestRate' (annual %, e.g., 45), 'processingFee'.</li>
                                <li><strong>Other States:</strong> Default to IL-style 6-month periods (use 'interestRate', 'adminFee') OR set 'calcType' to 'annual' to use OH-style (provide 'interestRate' (annual), 'processingFee').</li>
                            </ul>
                        </p>
                        <p>Refer to the downloaded template for exact column names.</p>
                    </div>
                    <div class="flex justify-end gap-3 mt-6">
                        <button onclick="this.closest('.modal').remove();" class="bg-gray-300 hover:bg-gray-400 px-4 py-2 rounded dark:bg-slate-600 dark:hover:bg-slate-500 dark:text-slate-200">Close</button>
                    </div>
                </div>`;
            document.body.appendChild(modal);
        },
        testImportFunction: function() { // From original HTML
            const testLoans = [{ loanNumber: 'TEST-001', borrowerName: 'Test User', firstName: 'Test', lastName: 'User', loanAmount: 1000, loanDate: '2024-01-01', state: 'CO', isPaid: false, isRefinanced: false, isDefaulted: false }];
            this._showCsvImportPreviewModal(testLoans);
        }
    };

    console.log('csvImport.js loaded');
})(window.App, window.UIUtils, window.ApiService, window.AppUtils);
