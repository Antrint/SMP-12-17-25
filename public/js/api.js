// API Interaction Module
// This module centralizes all fetch calls to the backend.

const API_BASE_URL = window.location.origin + '/api';

/**
 * Helper function to handle fetch responses, parse JSON, and check for errors.
 * @param {Response} response - The fetch Response object.
 * @param {boolean} [isBlob=false] - Whether the expected response is a Blob.
 * @returns {Promise<object|Blob>} The JSON data or Blob.
 * @throws {Error} If the response is not ok or JSON parsing fails.
 */
async function handleApiResponse(response, isBlob = false) {
    if (!response.ok) {
        let errorData;
        try {
            errorData = await response.json();
        } catch (e) {
            // If response is not JSON, use statusText or a generic message
            errorData = { error: response.statusText || `HTTP error ${response.status}` };
        }
        throw new Error(errorData.error || `HTTP error ${response.status}`);
    }
    if (isBlob) {
        return response.blob();
    }
    // Check if content-type is JSON before trying to parse, to avoid errors with empty responses
    const contentType = response.headers.get("content-type");
    if (contentType && contentType.indexOf("application/json") !== -1) {
        return response.json();
    } else {
        return {}; // Return empty object for non-JSON responses (e.g., 204 No Content)
    }
}

// --- Auth & User APIs ---
async function fetchCurrentUserAPI() {
    const response = await fetch(`${API_BASE_URL}/user`);
    return handleApiResponse(response);
}

async function logoutAPI() {
    const response = await fetch(`${API_BASE_URL}/logout`, { method: 'POST' });
    return handleApiResponse(response);
}

async function saveUserAPI(userData, userId = null) {
    const path = userId ? `${API_BASE_URL}/users/${userId}` : `${API_BASE_URL}/users`;
    const method = userId ? 'PUT' : 'POST';
    const response = await fetch(path, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
    });
    return handleApiResponse(response);
}

async function deleteUserAPI(userId) {
    const response = await fetch(`${API_BASE_URL}/users/${userId}`, { method: 'DELETE' });
    return handleApiResponse(response);
}

async function fetchUserStatePermissionsAPI(userId) {
    const response = await fetch(`${API_BASE_URL}/users/${userId}/state-permissions`);
    return handleApiResponse(response);
}

async function updateUserStatePermissionsAPI(userId, states) {
    const response = await fetch(`${API_BASE_URL}/users/${userId}/state-permissions`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ states })
    });
    return handleApiResponse(response);
}

async function fetchUserAllowedStatesAPI() {
    const response = await fetch(`${API_BASE_URL}/user/allowed-states`);
    return handleApiResponse(response);
}

// --- Loan Data APIs ---
async function fetchLoansAPI() {
    const response = await fetch(`${API_BASE_URL}/loans`);
    return handleApiResponse(response);
}

async function saveLoanAPI(loanData, loanId = null) {
    const path = loanId ? `${API_BASE_URL}/loans/${loanId}` : `${API_BASE_URL}/loans`;
    const method = loanId ? 'PUT' : 'POST';
    const response = await fetch(path, {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(loanData)
    });
    return handleApiResponse(response);
}

async function deleteLoanAPI(loanId) {
    const response = await fetch(`${API_BASE_URL}/loans/${loanId}`, { method: 'DELETE' });
    return handleApiResponse(response);
}

async function refinanceLoanAPI(payload) {
    const response = await fetch(`${API_BASE_URL}/loans/refinance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    return handleApiResponse(response);
}

async function importLoansAPI(loans) {
    const response = await fetch(`${API_BASE_URL}/loans/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loans })
    });
    return handleApiResponse(response);
}


// --- Admin: Backup & Export APIs ---
async function fetchBackupsListAPI() {
    const response = await fetch(`${API_BASE_URL}/backup/backups`);
    return handleApiResponse(response);
}

async function createBackupAPI(type) {
    const response = await fetch(`${API_BASE_URL}/backup/backup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type })
    });
    return handleApiResponse(response);
}

// downloadBackupAPI might not be needed if window.open is used directly for downloads
// For now, we assume direct window.open in backupExport.js is fine.

async function deleteBackupAPI(filename) {
    const response = await fetch(`${API_BASE_URL}/backup/${filename}`, { method: 'DELETE' });
    return handleApiResponse(response);
}

async function exportDataAPI(dataType, format, filters) {
    const response = await fetch(`${API_BASE_URL}/backup/export`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: dataType, format, filters })
    });
    // This expects a blob for file download, not JSON
    return handleApiResponse(response, true);
}

// --- Admin: Notifications APIs ---
async function fetchEmailServiceStatusAPI() {
    const response = await fetch(`${API_BASE_URL}/notifications/status`);
    return handleApiResponse(response);
}

async function sendTestEmailAPI(email) {
    const response = await fetch(`${API_BASE_URL}/notifications/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
    });
    return handleApiResponse(response);
}

async function sendManualNotificationAPI(type, data) {
    const response = await fetch(`${API_BASE_URL}/notifications/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, data })
    });
    return handleApiResponse(response);
}

async function fetchEmailConfigAPI() {
    const response = await fetch(`${API_BASE_URL}/notifications/config`);
    return handleApiResponse(response);
}

async function saveEmailConfigAPI(config) {
    const response = await fetch(`${API_BASE_URL}/notifications/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
    });
    return handleApiResponse(response);
}

// --- Admin: Reports & Analytics APIs ---
async function fetchAnalyticsSummaryAPI(queryString = '') {
    const response = await fetch(`${API_BASE_URL}/analytics/summary${queryString}`);
    return handleApiResponse(response);
}

async function fetchAnalyticsRankingsAPI(queryString = '') {
    const response = await fetch(`${API_BASE_URL}/analytics/rankings${queryString}`);
    return handleApiResponse(response);
}

async function fetchAnalyticsStateComparisonAPI(queryString = '') {
    const response = await fetch(`${API_BASE_URL}/analytics/state-comparison${queryString}`);
    return handleApiResponse(response);
}

async function downloadAnalyticsReportAPI(reportType, queryString = '') {
    // reportType could be 'state-comparison' or 'portfolio'
    const response = await fetch(`${API_BASE_URL}/analytics/reports/${reportType}/excel${queryString}`);
    // Expects a blob
    return handleApiResponse(response, true);
}

// --- Admin: Database Optimization APIs ---
async function fetchDbPerformanceAPI() {
    const response = await fetch(`${API_BASE_URL}/health/db-performance`);
    return handleApiResponse(response);
}

async function optimizeDbAPI() {
    const response = await fetch(`${API_BASE_URL}/health/db-optimize`, { method: 'POST' });
    return handleApiResponse(response);
}

// Make functions available if this file is treated as a module (e.g. for app.js)
// Or they will be available globally if just included as a script tag.
// For true modules, you'd use `export { fetchCurrentUserAPI, ... }`
// For now, they'll be global-like when all scripts are included.
console.log("api.js loaded");
