// public/js/loanDB/loanDBService.js
// Contains client-side business logic for the Loan Database tab, like CSV export.
// Actual data fetching is in apiService.js. Filtering/sorting logic is in loanDBUI.js for now.

(function(App, AppUtils) {
    'use strict';

    window.LoanDBService = {
        exportLoansToCSV: function(loans, users) { // Pass users for createdBy/modifiedBy mapping
            if (!loans || loans.length === 0) {
                if (window.UIUtils) UIUtils.showMessage('No loans to export.', 'info');
                else alert('No loans to export.');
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
                "createdBy_Username", "dateAdded", "lastModified", "modifiedBy_Username"
            ];

            let csvContent = headers.join(",") + "\r\n";

            const usersMap = users.reduce((map, user) => {
                map[user.id] = user.username;
                return map;
            }, {});

            loans.forEach(loan => {
                const createdByUsername = usersMap[loan.createdBy] || loan.createdBy || '';
                const modifiedByUsername = usersMap[loan.modifiedBy] || loan.modifiedBy || '';

                const rowValues = [
                    loan.id || '',
                    loan.firstName || '',
                    loan.lastName || '',
                    loan.borrowerName || '',
                    loan.loanNumber || '',
                    loan.loanAmount || 0,
                    loan.loanDate || '',
                    loan.state || 'CO',
                    loan.additionalChargeType || '',
                    loan.additionalCharge || 0,
                    loan.accumulated_additional_charges || 0,
                    loan.il_interest_rate != null ? loan.il_interest_rate : '',
                    loan.il_admin_fee || 0,
                    loan.il_use_simple_interest ? 1 : 0,
                    loan.il_simple_interest_rate !=null ? loan.il_simple_interest_rate : '',
                    loan.il_use_annual_compound ? 1 : 0,
                    loan.il_annual_compound_rate != null ? loan.il_annual_compound_rate : '',
                    loan.tn_interest_rate != null ? loan.tn_interest_rate : '',
                    loan.tn_annual_fee_rate != null ? loan.tn_annual_fee_rate : '', // Stored as percentage
                    loan.oh_annual_interest_rate != null ? loan.oh_annual_interest_rate : '',
                    loan.oh_processing_fee || 0,
                    loan.ky_annual_interest_rate != null ? loan.ky_annual_interest_rate : '',
                    loan.ky_processing_fee || 0,
                    loan.use_oh_style_calc ? 1 : 0,
                    loan.other_state_annual_rate != null ? loan.other_state_annual_rate : '',
                    loan.other_state_processing_fee || 0,
                    loan.isPaid ? 1 : 0,
                    loan.datePaid || '',
                    loan.actualPayoffReceived != null ? loan.actualPayoffReceived : '',
                    loan.isRefinanced ? 1 : 0,
                    loan.dateRefinanced || '',
                    loan.refinancedIntoLoanId || '',
                    loan.refinancedFromLoanId || '',
                    loan.principalFromRollover || 0,
                    loan.isDefaulted ? 1 : 0,
                    loan.defaultType || '',
                    loan.defaultDate || '',
                    loan.recoveredAmount || 0,
                    loan.defaultReason || '',
                    loan.defaultNotes || '',
                    createdByUsername,
                    loan.dateAdded || '',
                    loan.lastModified || '',
                    modifiedByUsername
                ];
                // Escape commas and quotes in string values
                const escapedRow = rowValues.map(val => {
                    const strVal = String(val == null ? '' : val);
                    if (strVal.includes(',') || strVal.includes('"') || strVal.includes('\n')) {
                        return `"${strVal.replace(/"/g, '""')}"`;
                    }
                    return strVal;
                });
                csvContent += escapedRow.join(",") + "\r\n";
            });

            const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
            const link = document.createElement("a");
            if (link.download !== undefined) {
                const url = URL.createObjectURL(blob);
                link.setAttribute("href", url);
                link.setAttribute("download", "smp_loans_export_" + new Date().toISOString().split('T')[0] + ".csv");
                link.style.visibility = 'hidden';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                URL.revokeObjectURL(url);
            } else {
                 if (window.UIUtils) UIUtils.showMessage('CSV export not supported by your browser.', 'error');
                 else alert('CSV export not supported by your browser.');
            }
        }
    };

    console.log('loanDBService.js loaded');
})(window.App, window.AppUtils);
