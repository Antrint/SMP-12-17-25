// public/js/apiService.js
// Handles all fetch requests to the backend API.

(function() {
    'use strict';

    window.ApiService = {
        BASE_URL: window.location.origin + '/api',

        _getAuthToken: function() {
            // In a real app, this would securely retrieve a token (e.g., from localStorage or a cookie)
            // For this project, it might be stored in localStorage if set by login.html
            return localStorage.getItem('authToken');
        },

        _fetch: async function(endpoint, options = {}) {
            const url = `${this.BASE_URL}${endpoint}`;
            const headers = {
                'Content-Type': 'application/json',
                ...options.headers,
            };

            const token = this._getAuthToken();
            if (token) {
                headers['Authorization'] = `Bearer ${token}`;
            }

            const config = {
                ...options,
                headers: headers,
            };

            try {
                const response = await fetch(url, config);
                if (!response.ok) {
                    let errorData;
                    try {
                        errorData = await response.json();
                    } catch (e) {
                        errorData = { error: response.statusText || 'Unknown server error', status: response.status };
                    }
                    // Add status to the error object if not present
                    if (!errorData.status) {
                        errorData.status = response.status;
                    }
                    throw errorData;
                }
                // Handle cases where response might be empty (e.g., 204 No Content)
                const contentType = response.headers.get("content-type");
                if (contentType && contentType.indexOf("application/json") !== -1) {
                    return response.json();
                } else {
                    return response.text().then(text => text ? {success: true, message: text} : {success: true}); // Or handle as text appropriately
                }
            } catch (error) {
                console.error(`API Error (${options.method || 'GET'} ${url}):`, error);
                if (error.status === 401 && window.location.pathname !== '/login.html') { // Avoid redirect loop
                    UIUtils.showMessage('Session expired or unauthorized. Redirecting to login.', 'error');
                    setTimeout(() => window.location.href = '/login.html', 2000);
                }
                throw error; // Re-throw to be caught by calling function
            }
        },

        // User Authentication
        getCurrentUser: function() {
            return this._fetch('/user');
        },
        logout: function() {
            return this._fetch('/logout', { method: 'POST' });
        },
        login: function(credentials) { // Added for completeness, though login.html handles its own
            return this._fetch('/login', { method: 'POST', body: JSON.stringify(credentials) });
        },

        // Loans
        getLoans: function() {
            return this._fetch('/loans');
        },
        saveLoan: function(loanData, loanId = null) {
            const endpoint = loanId ? `/loans/${loanId}` : '/loans';
            const method = loanId ? 'PUT' : 'POST';
            return this._fetch(endpoint, { method: method, body: JSON.stringify(loanData) });
        },
        deleteLoan: function(loanId) {
            return this._fetch(`/loans/${loanId}`, { method: 'DELETE' });
        },
        refinanceLoan: function(refinanceData) {
            return this._fetch('/loans/refinance', { method: 'POST', body: JSON.stringify(refinanceData) });
        },
        importLoans: function(loansToImport) {
            return this._fetch('/loans/import', { method: 'POST', body: JSON.stringify({ loans: loansToImport }) });
        },
        getImportTemplate: function() { // Example, if there was an API for this
            return this._fetch('/loans/import/template');
        },
        getLoanById: function(loanId) { // If needed
            return this._fetch(`/loans/${loanId}`);
        },


        // Users (Admin)
        getUsers: function() {
            return this._fetch('/users');
        },
        createUser: function(userData) {
            return this._fetch('/users', { method: 'POST', body: JSON.stringify(userData) });
        },
        updateUser: function(userId, userData) {
            return this._fetch(`/users/${userId}`, { method: 'PUT', body: JSON.stringify(userData) });
        },
        deleteUser: function(userId) {
            return this._fetch(`/users/${userId}`, { method: 'DELETE' });
        },
        getUserAllowedStates: function() {
            return this._fetch('/user/allowed-states'); // Endpoint for current user
        },
        getUserStatePermissions: function(userId) {
             return this._fetch(`/users/${userId}/state-permissions`);
        },
        updateUserStatePermissions: function(userId, states) {
            return this._fetch(`/users/${userId}/state-permissions`, { method: 'PUT', body: JSON.stringify({ states }) });
        },

        // Backups
        getBackupsList: function() {
            return this._fetch('/backup/backups');
        },
        createBackup: function(type) {
            return this._fetch('/backup/backup', { method: 'POST', body: JSON.stringify({ type }) });
        },
        // downloadBackup: function(filename) { // Direct window.open is better for downloads
        //     window.open(`${this.BASE_URL}/backup/download/${filename}`, '_blank');
        // },
        deleteBackup: function(filename) {
            return this._fetch(`/backup/${filename}`, { method: 'DELETE' });
        },
        exportData: function(dataType, format, filters) {
            // This needs to handle blob response for file download
            const url = `${this.BASE_URL}/backup/export`;
            return fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${this._getAuthToken()}` },
                body: JSON.stringify({ data: dataType, format, filters })
            }).then(response => {
                if (!response.ok) throw new Error('Export failed');
                return response.blob();
            });
        },

        // Notifications
        getNotificationStatus: function() {
            return this._fetch('/notifications/status');
        },
        sendTestEmail: function(email) {
            return this._fetch('/notifications/test', { method: 'POST', body: JSON.stringify({ email }) });
        },
        sendManualNotification: function(type, data) {
            return this._fetch('/notifications/send', { method: 'POST', body: JSON.stringify({ type, data }) });
        },
        getEmailConfig: function() {
            return this._fetch('/notifications/config');
        },
        saveEmailConfig: function(config) {
            return this._fetch('/notifications/config', { method: 'POST', body: JSON.stringify(config) });
        },

        // Analytics and Reports
        getAnalyticsSummary: function(params = {}) {
            const queryString = new URLSearchParams(params).toString();
            return this._fetch(`/analytics/summary${queryString ? '?' + queryString : ''}`);
        },
        getAnalyticsRankings: function(params = {}) {
            const queryString = new URLSearchParams(params).toString();
            return this._fetch(`/analytics/rankings${queryString ? '?' + queryString : ''}`);
        },
        getAnalyticsStateComparison: function(params = {}) {
            const queryString = new URLSearchParams(params).toString();
            return this._fetch(`/analytics/state-comparison${queryString ? '?' + queryString : ''}`);
        },
        downloadReport: async function(reportType, format, params = {}) { // format can be 'excel' or 'pdf'
            const queryString = new URLSearchParams(params).toString();
            const url = `${this.BASE_URL}/analytics/reports/${reportType}/${format}${queryString ? '?' + queryString : ''}`;

            const response = await fetch(url, { headers: { 'Authorization': `Bearer ${this._getAuthToken()}` }});
            if (!response.ok) {
                 let errorData;
                 try { errorData = await response.json(); } catch (e) { errorData = { error: response.statusText }; }
                 throw new Error(errorData.message || errorData.error || 'Failed to generate report');
            }
            return response.blob();
        },

        // Database Health/Optimization
        getDbPerformance: function() {
            return this._fetch('/health/db-performance');
        },
        optimizeDb: function() {
            return this._fetch('/health/db-optimize', { method: 'POST' });
        }
    };

    console.log('apiService.js loaded');
})();
