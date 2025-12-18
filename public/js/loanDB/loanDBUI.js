// public/js/loanDB/loanDBUI.js
// Handles DOM manipulation and event listeners for the Loan Database tab.

(function(App, UIUtils, LoanDBState, CalculatorLogic, CalculatorUI, ApiService) {
    'use strict';

    window.LoanDBUI = {
        dom: {},

        initializeDBTab: function() {
            this.cacheDOMElements();
            this.setupEventListeners();
            if (this.dom.bulkPayoffDate) { // Ensure element exists
                this.dom.bulkPayoffDate.value = LoanDBState.bulkPayoffDate;
            }
            this.filterAndRefreshLoansTable(); // Initial render
        },

        cacheDOMElements: function() {
            const ids = [
                'loansTableBody', 'emptyState', 'loanStats',
                'searchInput', 'statusFilter', 'bulkPayoffDate',
                'totalLoans', 'totalPrincipalSum', 'totalCurrentPayoffSum', 'averageLoanSize',
                'totalDefaultedLoans', 'totalDefaultedAmount', 'totalRecoveredAmount', 'totalLossAmount',
                'database-tab-label',
                'exportCsvBtn', // Assuming export button ID
                'printFullReportBtn',
                'setTodayBulkPayoffBtn' // Assuming button ID
            ];
            ids.forEach(id => {
                const el = document.getElementById(id);
                if (el) this.dom[id] = el;
            });
        },

        setupEventListeners: function() {
            if (this.dom.searchInput) {
                this.dom.searchInput.addEventListener('input', UIUtils.debounce(() => {
                    LoanDBState.updateSearchTerm(this.dom.searchInput.value);
                    this.filterAndRefreshLoansTable();
                }, 300));
            }
            if (this.dom.statusFilter) {
                this.dom.statusFilter.addEventListener('change', () => {
                    LoanDBState.updateStatusFilter(this.dom.statusFilter.value);
                    this.filterAndRefreshLoansTable();
                });
            }
            if (this.dom.bulkPayoffDate) {
                this.dom.bulkPayoffDate.addEventListener('change', () => {
                    LoanDBState.updateBulkPayoffDate(this.dom.bulkPayoffDate.value);
                    this.filterAndRefreshLoansTable();
                });
            }
            const setTodayBtn = document.getElementById('setTodayBulkPayoffBtn'); // Re-fetch if not in cached dom
            if (setTodayBtn) {
                 setTodayBtn.addEventListener('click', () => this.setTodaysDateForBulkPayoff());
            }


            // Sorting headers - example for borrowerName, needs to be applied to all sortable headers
            const headers = document.querySelectorAll('#database-tab table th[onclick]');
            headers.forEach(th => {
                const originalOnclick = th.getAttribute('onclick');
                if (originalOnclick) {
                    const columnNameMatch = originalOnclick.match(/sortTable\('([^']+)'\)/);
                    if (columnNameMatch && columnNameMatch[1]) {
                        const columnName = columnNameMatch[1];
                        th.removeAttribute('onclick'); // Remove inline handler
                        th.addEventListener('click', () => this.sortTable(columnName));
                    }
                }
            });

            const exportButton = document.getElementById('exportCsvBtn'); // Assuming this ID exists
            if (exportButton) {
                 exportButton.addEventListener('click', () => LoanDBService.exportLoansToCSV(App.allLoans, App.allUsers));
            }
            if (this.dom.printFullReportBtn) {
                this.dom.printFullReportBtn.addEventListener('click', () => this.printFullLoanReport());
            }
        },

        updateDatabaseTabLabel: function(count) {
            if (this.dom['database-tab-label']) {
                this.dom['database-tab-label'].textContent = `Loan Database (${count})`;
            }
        },

        filterAndRefreshLoansTable: function() {
            App.displayedLoans = App.allLoans.filter(loan => {
                const searchTerm = LoanDBState.searchTerm;
                const statusFilter = LoanDBState.statusFilter;

                const matchesSearch = !searchTerm ||
                    (loan.borrowerName && loan.borrowerName.toLowerCase().includes(searchTerm)) ||
                    (loan.loanNumber && loan.loanNumber.toLowerCase().includes(searchTerm)) ||
                    (loan.state && loan.state.toLowerCase().includes(searchTerm)) ||
                    (loan.refinancedFromLoanId && loan.refinancedFromLoanId.toLowerCase().includes(searchTerm)) ||
                    (loan.refinancedIntoLoanId && loan.refinancedIntoLoanId.toLowerCase().includes(searchTerm));

                let matchesStatus = true;
                if (statusFilter) {
                    switch (statusFilter) {
                        case 'active': matchesStatus = !loan.isPaid && !loan.isRefinanced && !loan.isDefaulted; break;
                        case 'paid': matchesStatus = !!loan.isPaid; break;
                        case 'refinanced': matchesStatus = !!loan.isRefinanced; break;
                        case 'defaulted': matchesStatus = !!loan.isDefaulted; break;
                    }
                }
                return matchesSearch && matchesStatus;
            });
            this.sortDisplayedLoans();
            this.renderLoansTable();
        },

        sortDisplayedLoans: function() {
            App.displayedLoans.sort((a, b) => {
                const col = LoanDBState.sortState.column;
                const dir = LoanDBState.sortState.direction === 'asc' ? 1 : -1;

                let valA = a[col];
                let valB = b[col];

                if (col === 'loanAmount' || col === 'actualPayoffReceived' || col === 'principalFromRollover') {
                    valA = parseFloat(valA) || 0;
                    valB = parseFloat(valB) || 0;
                } else if (['loanDate', 'datePaid', 'dateRefinanced', 'lastModified', 'dateAdded'].includes(col)) {
                    valA = valA ? new Date(valA).getTime() : (dir === 1 ? Infinity : -Infinity);
                    valB = valB ? new Date(valB).getTime() : (dir === 1 ? Infinity : -Infinity);
                } else if (typeof valA === 'string' && typeof valB === 'string') {
                    valA = valA.toLowerCase();
                    valB = valB.toLowerCase();
                } else if (valA == null && valB != null) return dir * 1;  // nulls last for asc, first for desc
                else if (valA != null && valB == null) return dir * -1;
                else if (valA == null && valB == null) return 0;


                if (valA < valB) return -1 * dir;
                if (valA > valB) return 1 * dir;
                return 0;
            });
        },

        sortTable: function(column) {
            LoanDBState.updateSortState(column);
            this.sortDisplayedLoans();
            this.renderLoansTable();
        },

        renderLoansTable: function() {
            if (!this.dom.loansTableBody || !this.dom.emptyState || !this.dom.loanStats) {
                // console.warn("LoanDBUI: Table body, empty state, or loan stats element not found. Skipping render.");
                return;
            }

            this.dom.loansTableBody.innerHTML = '';

            if (App.displayedLoans.length === 0) {
                this.dom.emptyState.classList.remove('hidden');
                this.dom.loanStats.classList.add('hidden');
                return;
            }
            this.dom.emptyState.classList.add('hidden');
            this.dom.loanStats.classList.remove('hidden');

            const bulkPayoffDateStr = LoanDBState.bulkPayoffDate;
            let totalPrincipalSum = 0, totalCurrentPayoffSumActive = 0, totalDefaultedLoans = 0, totalDefaultedAmount = 0, totalRecoveredAmount = 0;

            App.displayedLoans.forEach(loan => {
                // Use CalculatorLogic for consistent payoff calculation
                const payoffInfo = CalculatorLogic.calculateFullLoanDetails(loan, bulkPayoffDateStr, !!loan.isPaid, !!loan.isRefinanced, loan.actualPayoffReceived, true, loan.datePaid || loan.dateRefinanced || loan.defaultDate);

                totalPrincipalSum += parseFloat(loan.loanAmount) || 0;
                if (!loan.isPaid && !loan.isRefinanced && !loan.isDefaulted) {
                    totalCurrentPayoffSumActive += payoffInfo.totalPayoff;
                }
                if (loan.isDefaulted) {
                    totalDefaultedLoans++;
                    totalDefaultedAmount += parseFloat(loan.loanAmount) || 0; // Defaulted amount is the original loan amount
                    totalRecoveredAmount += parseFloat(loan.recoveredAmount) || 0;
                }

                let statusText, dateClosedText, closingPayoffText;
                if (loan.isPaid) {
                    statusText = '<span class="paid-indicator paid-indicator-paid">Paid</span>';
                    dateClosedText = loan.datePaid ? new Date(loan.datePaid + 'T00:00:00').toLocaleDateString() : 'N/A';
                    closingPayoffText = loan.actualPayoffReceived != null ? AppUtils.formatCurrency(loan.actualPayoffReceived) : AppUtils.formatCurrency(payoffInfo.totalPayoff);
                } else if (loan.isRefinanced) {
                    statusText = '<span class="paid-indicator paid-indicator-refinanced">Refinanced</span>';
                    dateClosedText = loan.dateRefinanced ? new Date(loan.dateRefinanced + 'T00:00:00').toLocaleDateString() : 'N/A';
                    // For refinanced, actualPayoffReceived on OLD loan is the amount rolled over
                    closingPayoffText = loan.actualPayoffReceived != null ? AppUtils.formatCurrency(loan.actualPayoffReceived) : AppUtils.formatCurrency(payoffInfo.totalPayoff);
                } else if (loan.isDefaulted) {
                    statusText = `<span class="paid-indicator paid-indicator-defaulted">${loan.defaultType === 'partial' ? 'Partial Default' : 'Defaulted'}</span>`;
                    dateClosedText = loan.defaultDate ? new Date(loan.defaultDate + 'T00:00:00').toLocaleDateString() : 'N/A';
                    closingPayoffText = loan.defaultType === 'partial' ? AppUtils.formatCurrency(loan.recoveredAmount || 0) : '$0.00';
                } else {
                    statusText = '<span class="paid-indicator paid-indicator-active">Active</span>';
                    dateClosedText = 'N/A';
                    closingPayoffText = 'N/A';
                }

                let linkText = '';
                if (loan.refinancedFromLoanId) linkText += `<div class="refinance-info">From: <a onclick="event.stopPropagation(); App.loadLoanIntoCalculatorExternal('${loan.refinancedFromLoanId}')" title="Load original loan">${loan.refinancedFromLoanId.substring(0,10)}...</a></div>`;
                if (loan.refinancedIntoLoanId) linkText += `<div class="refinance-info">To: <a onclick="event.stopPropagation(); App.loadLoanIntoCalculatorExternal('${loan.refinancedIntoLoanId}')" title="Load new loan">${loan.refinancedIntoLoanId.substring(0,10)}...</a></div>`;

                const modifiedByUser = App.allUsers.find(u => u.id === loan.modifiedBy);
                const modifiedByName = modifiedByUser ? `${modifiedByUser.firstName} ${modifiedByUser.lastName}`.trim() : (loan.modifiedBy_Username || 'N/A');

                const row = this.dom.loansTableBody.insertRow();
                row.className = 'loan-row'; row.id = `loan-row-${loan.id}`;
                row.onclick = () => CalculatorUI.loadLoanIntoCalculator(loan.id); // Call method on CalculatorUI module

                row.innerHTML = `
                    <td class="border dark:border-slate-600 p-2">${loan.borrowerName}</td>
                    <td class="border dark:border-slate-600 p-2">${loan.loanNumber}</td>
                    <td class="border dark:border-slate-600 p-2">${loan.state}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(loan.loanAmount)}</td>
                    <td class="border dark:border-slate-600 p-2">${new Date(loan.loanDate + 'T00:00:00').toLocaleDateString()}</td>
                    <td class="border dark:border-slate-600 p-2">${statusText}</td>
                    <td class="border dark:border-slate-600 p-2">${dateClosedText}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${closingPayoffText}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${(loan.isPaid || loan.isRefinanced || loan.isDefaulted) ? 'N/A' : AppUtils.formatCurrency(payoffInfo.totalPayoff)}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency((parseFloat(loan.additionalCharge) || 0) + (parseFloat(loan.accumulated_additional_charges) || 0))}</td>
                    <td class="border dark:border-slate-600 p-2 text-xs">${linkText || 'N/A'}</td>
                    <td class="border dark:border-slate-600 p-2">${new Date(loan.lastModified).toLocaleDateString()} by ${modifiedByName}</td>
                    <td class="border dark:border-slate-600 p-2 text-center">
                        ${(App.currentUser?.role === 'admin') ? `<button onclick="event.stopPropagation(); LoanDBUI.deleteLoan('${loan.id}')" class="bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded text-xs dark:bg-red-600 dark:hover:bg-red-500">Delete</button>` : `<span class="text-xs text-gray-400 dark:text-slate-500">N/A</span>`}
                        ${(!loan.isPaid && !loan.isRefinanced && !loan.isDefaulted) ? `<button onclick="event.stopPropagation(); CalculatorUI.openDefaultModalForLoanFromDB('${loan.id}')" class="mt-1 bg-yellow-500 hover:bg-yellow-600 text-white px-2 py-1 rounded text-xs dark:bg-yellow-600 dark:hover:bg-yellow-500">Mark Default</button>` : ''}
                    </td>`;
            });

            if(this.dom.totalLoans) this.dom.totalLoans.textContent = App.displayedLoans.length;
            if(this.dom.totalPrincipalSum) this.dom.totalPrincipalSum.textContent = AppUtils.formatCurrency(totalPrincipalSum);
            if(this.dom.totalCurrentPayoffSum) this.dom.totalCurrentPayoffSum.textContent = AppUtils.formatCurrency(totalCurrentPayoffSumActive);
            if(this.dom.averageLoanSize) this.dom.averageLoanSize.textContent = AppUtils.formatCurrency(App.displayedLoans.length > 0 ? totalPrincipalSum / App.displayedLoans.length : 0);
            if(this.dom.totalDefaultedLoans) this.dom.totalDefaultedLoans.textContent = totalDefaultedLoans;
            if(this.dom.totalDefaultedAmount) this.dom.totalDefaultedAmount.textContent = AppUtils.formatCurrency(totalDefaultedAmount);
            if(this.dom.totalRecoveredAmount) this.dom.totalRecoveredAmount.textContent = AppUtils.formatCurrency(totalRecoveredAmount);
            if(this.dom.totalLossAmount) this.dom.totalLossAmount.textContent = AppUtils.formatCurrency(totalDefaultedAmount - totalRecoveredAmount);

        },

        deleteLoan: async function(loanId) {
            if (!App.currentUser || App.currentUser.role !== 'admin') {
                UIUtils.showMessage('You do not have permission to delete loans.', 'error');
                return;
            }
            const loanToDelete = App.allLoans.find(l => l.id === loanId);
            if (!loanToDelete) {
                UIUtils.showMessage('Loan not found.', 'error');
                return;
            }
            let confirmMsg = `Are you sure you want to delete loan #${loanToDelete.loanNumber} for ${loanToDelete.borrowerName}?`;
            if (loanToDelete.isRefinanced || loanToDelete.refinancedFromLoanId) {
                confirmMsg += " This loan is part of a refinance chain. Deleting it might break links.";
            }

            UIUtils.showConfirmation(confirmMsg, async (confirmed) => {
                if (confirmed) {
                    UIUtils.showLoading('Deleting loan...');
                    try {
                        await ApiService.deleteLoan(loanId);
                        UIUtils.showMessage('Loan deleted successfully.');
                        await App.refreshLoanData(); // Use global refresh
                        if (App.currentLoadedLoanForCalc && App.currentLoadedLoanForCalc.id === loanId) {
                            CalculatorUI.clearForm();
                        }
                    } catch (error) {
                        UIUtils.showMessage(`Error: ${error.error || 'Could not delete loan.'}`, 'error');
                    } finally {
                        UIUtils.hideLoading();
                    }
                }
            });
        },

        setTodaysDateForBulkPayoff: function() {
            if (this.dom.bulkPayoffDate) {
                this.dom.bulkPayoffDate.value = new Date().toISOString().split('T')[0];
                LoanDBState.updateBulkPayoffDate(this.dom.bulkPayoffDate.value);
                this.filterAndRefreshLoansTable();
            }
        },

        printFullLoanReport: function() {
            if (App.allLoans.length === 0) {
                UIUtils.showMessage('No loans in database to print.', 'info');
                return;
            }
            const reportDate = new Date().toLocaleDateString();
            const bulkPayoffDate = LoanDBState.bulkPayoffDate;
            const bulkPayoffDateFormatted = new Date(bulkPayoffDate + "T00:00:00").toLocaleDateString();

            let tableHTML = `<div class="print-full-report-title">Full Loan Report</div>
                             <div class="print-report-date">Report Date: ${reportDate}</div>
                             <div class="print-report-date">Payoffs Calculated As Of: ${bulkPayoffDateFormatted}</div>
                             <table class="print-full-report-table">
                                <thead><tr><th>Borrower</th><th>Loan #</th><th>State</th><th class="text-right">Amount</th><th>Loan Date</th><th>Status</th><th>Date Closed</th><th class="text-right">Closing P/O</th><th class="text-right">Current P/O</th><th>Links</th><th>Last Modified</th><th>By</th></tr></thead>
                                <tbody>`;

            App.allLoans.forEach(loan => { // Print all loans, not just displayed ones
                const payoffInfo = CalculatorLogic.calculateFullLoanDetails(loan, bulkPayoffDate, !!loan.isPaid, !!loan.isRefinanced, loan.actualPayoffReceived, true, loan.datePaid || loan.dateRefinanced || loan.defaultDate);
                let statusText,dateClosedText,closingPayoffText;
                if (loan.isPaid) { statusText='Paid'; dateClosedText=loan.datePaid?new Date(loan.datePaid+'T00:00:00').toLocaleDateString():''; closingPayoffText=loan.actualPayoffReceived!=null?AppUtils.formatCurrency(loan.actualPayoffReceived):AppUtils.formatCurrency(payoffInfo.totalPayoff); }
                else if (loan.isRefinanced) { statusText='Refinanced'; dateClosedText=loan.dateRefinanced?new Date(loan.dateRefinanced+'T00:00:00').toLocaleDateString():''; closingPayoffText=loan.actualPayoffReceived!=null?AppUtils.formatCurrency(loan.actualPayoffReceived):AppUtils.formatCurrency(payoffInfo.totalPayoff); }
                else if (loan.isDefaulted) { statusText='Defaulted'; dateClosedText=loan.defaultDate?new Date(loan.defaultDate+'T00:00:00').toLocaleDateString():''; closingPayoffText=loan.recoveredAmount?AppUtils.formatCurrency(loan.recoveredAmount):'$0.00'; }
                else { statusText='Active'; dateClosedText=''; closingPayoffText=''; }

                let linkText = '';
                if(loan.refinancedFromLoanId) linkText += `From: ${loan.refinancedFromLoanId.substring(0,10)}.. `;
                if(loan.refinancedIntoLoanId) linkText += `To: ${loan.refinancedIntoLoanId.substring(0,10)}..`;

                const modifiedByUser = App.allUsers.find(u => u.id === loan.modifiedBy);
                const modifiedByName = modifiedByUser ? `${modifiedByUser.firstName} ${modifiedByUser.lastName}`.trim() : (loan.modifiedBy_Username || 'N/A');

                tableHTML += `<tr><td>${AppUtils.escapeHtml(loan.borrowerName)}</td><td>${AppUtils.escapeHtml(loan.loanNumber)}</td><td>${AppUtils.escapeHtml(loan.state)}</td><td class="text-right">${AppUtils.formatCurrency(loan.loanAmount)}</td><td>${new Date(loan.loanDate+"T00:00:00").toLocaleDateString()}</td><td>${statusText}</td><td>${dateClosedText}</td><td class="text-right">${closingPayoffText}</td><td class="text-right">${(loan.isPaid||loan.isRefinanced||loan.isDefaulted)?'N/A':AppUtils.formatCurrency(payoffInfo.totalPayoff)}</td><td>${AppUtils.escapeHtml(linkText)||''}</td><td>${new Date(loan.lastModified).toLocaleDateString()}</td><td>${AppUtils.escapeHtml(modifiedByName)}</td></tr>`;
            });
            tableHTML += "</tbody></table>";

            if (document.getElementById('print-quote-content')) document.getElementById('print-quote-content').style.display = 'none';
            const fullReportEl = document.getElementById('print-full-report-table-content');
            if (fullReportEl) {
                fullReportEl.innerHTML = tableHTML;
                fullReportEl.classList.add('print-active');
                fullReportEl.style.display = 'block';
            }
            if (document.getElementById('print-per-diem-breakdown-container')) document.getElementById('print-per-diem-breakdown-container').classList.remove('print-active');

            window.print();

            if (fullReportEl) {
                fullReportEl.classList.remove('print-active');
                fullReportEl.style.display = 'none';
            }
        }

    };

    // Make LoanDBUI globally available or manage through App namespace
    // window.App.LoanDBUI = window.LoanDBUI;

    console.log('loanDBUI.js loaded');

})(window.App, window.UIUtils, window.LoanDBState, window.CalculatorLogic, window.CalculatorUI, window.ApiService);
