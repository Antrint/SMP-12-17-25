// Backup & Export Tab Logic (Admin Only)

// Assumes utility functions like `showMessage`, `formatFileSize` are available.

/**
 * Initializes the Backup & Export tab, primarily by loading the list of existing backups.
 */
async function loadBackupsTab() {
    await loadBackupsList();
    // Add event listeners for export options if they are dynamic or need setup
    // e.g., document.getElementById('exportLoansCsvBtn').addEventListener('click', () => exportData('loans', 'csv'));
}

/**
 * Fetches the list of available backups from the server and renders them in the table.
 */
async function loadBackupsList() {
    const tbody = document.getElementById('backupsList');
    if (!tbody) {
        console.error("Backups list table body not found.");
        return;
    }
    tbody.innerHTML = '<tr><td colspan="5" class="px-4 py-2 text-center text-gray-500 dark:text-slate-300">Loading backups...</td></tr>';

    try {
        if (typeof fetchBackupsListAPI !== 'function') throw new Error("API function fetchBackupsListAPI not available.");
        const data = await fetchBackupsListAPI(); // API call

        if (data.success && data.backups && data.backups.length > 0) {
            tbody.innerHTML = data.backups.map(backup => `
                <tr class="border-b dark:border-slate-600 hover:bg-gray-50 dark:hover:bg-slate-700/50">
                    <td class="px-4 py-2 dark:text-slate-300">${escapeHtml(backup.filename)}</td>
                    <td class="px-4 py-2 dark:text-slate-300">${escapeHtml(backup.type.toUpperCase())}</td>
                    <td class="px-4 py-2 dark:text-slate-300">${typeof formatFileSize === 'function' ? formatFileSize(backup.size) : backup.size + ' B'}</td>
                    <td class="px-4 py-2 dark:text-slate-300">${new Date(backup.createdAt).toLocaleString()}</td>
                    <td class="px-4 py-2">
                        <button onclick="downloadBackupFile('${escapeHtml(backup.filename)}')" class="bg-blue-500 hover:bg-blue-600 text-white px-2 py-1 rounded text-sm mr-1 dark:bg-blue-600 dark:hover:bg-blue-700">Download</button>
                        <button onclick="deleteBackupFile('${escapeHtml(backup.filename)}')" class="bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded text-sm dark:bg-red-700 dark:hover:bg-red-600">Delete</button>
                    </td>
                </tr>
            `).join('');
        } else if (data.success) {
            tbody.innerHTML = '<tr><td colspan="5" class="px-4 py-2 text-center text-gray-500 dark:text-slate-400">No backups found.</td></tr>';
        } else {
             tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-2 text-center text-red-500 dark:text-red-400">Error: ${escapeHtml(data.error || 'Could not load backups.')}</td></tr>`;
        }
    } catch (error) {
        console.error('Error loading backups:', error);
        if(typeof showMessage === 'function') showMessage(`Error loading backups: ${error.message}`, 'error');
        tbody.innerHTML = `<tr><td colspan="5" class="px-4 py-2 text-center text-red-500 dark:text-red-400">Failed to load backups. ${escapeHtml(error.message)}</td></tr>`;
    }
}

/**
 * Initiates a new backup creation process on the server.
 * @param {string} type - The type of backup to create (e.g., 'database', 'sql', 'json').
 */
async function createBackup(type) {
    if(typeof showLoading === 'function') showLoading(`Creating ${type} backup...`);
    try {
        if (typeof createBackupAPI !== 'function') throw new Error("API function createBackupAPI not available.");
        const data = await createBackupAPI(type); // API call
        if(typeof hideLoading === 'function') hideLoading();

        if (data.success) {
            if(typeof showMessage === 'function') showMessage(`${type.toUpperCase()} backup created: ${data.filename || ''}`, 'success');
            await loadBackupsList();
        } else {
            if(typeof showMessage === 'function') showMessage(`Backup failed: ${data.error || 'Unknown error'}`, 'error');
        }
    } catch (error) {
        console.error('Error creating backup:', error);
        if(typeof hideLoading === 'function') hideLoading();
        if(typeof showMessage === 'function') showMessage(`Operation failed: ${error.message}`, 'error');
    }
}

/**
 * Triggers the download of a specific backup file.
 * @param {string} filename - The name of the backup file to download.
 */
function downloadBackupFile(filename) { // Renamed to avoid conflict if 'downloadBackup' is used elsewhere
    window.open(`${window.location.origin}/api/backup/download/${filename}`, '_blank');
}

/**
 * Deletes a specific backup file after confirmation.
 * @param {string} filename - The name of the backup file to delete.
 */
async function deleteBackupFile(filename) { // Renamed
    const confirmationFn = typeof showConfirmation === 'function' ? showConfirmation : confirm;
    confirmationFn(`Are you sure you want to delete backup: ${filename}?`, async (confirmed) => {
        if (confirmed === true || (typeof confirmed !== 'boolean' && confirmed)) {
            if(typeof showLoading === 'function') showLoading('Deleting backup...');
            try {
                if (typeof deleteBackupAPI !== 'function') throw new Error("API function deleteBackupAPI not available.");
                const data = await deleteBackupAPI(filename); // API call
                if(typeof hideLoading === 'function') hideLoading();

                if (data.success) {
                    if(typeof showMessage === 'function') showMessage('Backup deleted successfully.', 'success');
                    await loadBackupsList();
                } else {
                    if(typeof showMessage === 'function') showMessage(`Delete failed: ${data.error || 'Unknown error'}`, 'error');
                }
            } catch (error) {
                console.error('Error deleting backup:', error);
                if(typeof hideLoading === 'function') hideLoading();
                if(typeof showMessage === 'function') showMessage(`Error deleting backup: ${error.message}`, 'error');
            }
        }
    });
}

/**
 * Exports specified data type (loans, users) in a given format (CSV, JSON).
 * @param {string} dataType - 'loans' or 'users'.
 * @param {string} format - 'csv' or 'json'.
 */
async function exportData(dataType, format) {
    if(typeof showLoading === 'function') showLoading(`Exporting ${dataType} as ${format.toUpperCase()}...`);
    try {
        const filters = {};
        if (dataType === 'loans') {
            const paidLoansCheckbox = document.getElementById('exportPaidLoans');
            const refinancedLoansCheckbox = document.getElementById('exportRefinancedLoans');
            const stateSelect = document.getElementById('exportState');

            // Only include filter if checkbox is not checked (meaning exclude them)
            if (paidLoansCheckbox && !paidLoansCheckbox.checked) filters.isPaid = false; else filters.isPaid = undefined; // Include all if checked or not present
            if (refinancedLoansCheckbox && !refinancedLoansCheckbox.checked) filters.isRefinanced = false; else filters.isRefinanced = undefined;

            if (stateSelect && stateSelect.value) {
                filters.state = stateSelect.value;
            }
        }
        if (typeof exportDataAPI !== 'function') throw new Error("API function exportDataAPI not available.");
        const blob = await exportDataAPI(dataType, format, filters); // API call returns blob

        if(typeof hideLoading === 'function') hideLoading();

        if (blob) { // Check if blob is valid
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${dataType}_export_${new Date().toISOString().split('T')[0]}.${format}`;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            if(typeof showMessage === 'function') showMessage(`${dataType.charAt(0).toUpperCase() + dataType.slice(1)} exported successfully.`, 'success');
        } else {
            const errData = await response.json().catch(()=>({error: "Failed to export data."}));
            if(typeof showMessage === 'function') showMessage(`Export failed: ${errData.error || response.statusText}`, 'error');
        }
    } catch (error) {
        console.error('Error exporting data:', error);
        if(typeof hideLoading === 'function') hideLoading();
        if(typeof showMessage === 'function') showMessage(`Error exporting data: ${error.message}`, 'error');
    }
}


// Initialize this tab when it becomes active
// Example: document.getElementById('tab-backup').addEventListener('click', loadBackupsTab);
// Or call from a central tab switching function.
document.addEventListener('DOMContentLoaded', () => {
    // If this tab could be active on load, call loadBackupsTab here.
    // Otherwise, it's better to call it when the tab is actually switched to.
});
