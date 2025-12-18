/**
 * Database Operations Module
 * Handles all API calls and database operations
 */

// API Configuration
const API_BASE = '/api';
const ENDPOINTS = {
    // User endpoints
    user: '/user',
    logout: '/logout',
    users: '/users',
    userAllowedStates: '/user/allowed-states',
    
    // Loan endpoints
    loans: '/loans',
    loansImport: '/loans/import',
    loansRefinance: '/loans/refinance',
    
    // Backup endpoints
    backupList: '/backup/backups',
    backup: '/backup/backup',
    backupExport: '/backup/export',
    backupDownload: '/backup/download',
    
    // Notification endpoints
    notifications: '/notifications',
    notificationStatus: '/notifications/status',
    notificationTest: '/notifications/test',
    notificationSend: '/notifications/send',
    notificationConfig: '/notifications/config',
    
    // Analytics endpoints
    analyticsSummary: '/analytics/summary',
    analyticsRankings: '/analytics/rankings',
    analyticsStateComparison: '/analytics/state-comparison',
    
    // Health endpoints
    healthDbPerformance: '/health/db-performance',
    healthDbOptimize: '/health/db-optimize'
};

// Utility Functions
function handleApiError(error, operation = 'operation') {
    console.error(`Error during ${operation}:`, error);
    
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
        throw new Error(`Network error during ${operation}. Please check your connection.`);
    }
    
    if (error.message) {
        throw error;
    }
    
    throw new Error(`Unknown error during ${operation}`);
}

async function makeApiCall(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
            ...options.headers
        },
        credentials: 'same-origin'
    };
    
    const finalOptions = { ...defaultOptions, ...options };
    
    try {
        const response = await fetch(url, finalOptions);
        
        if (!response.ok) {
            let errorMessage;
            try {
                const errorData = await response.json();
                errorMessage = errorData.error || errorData.message || `HTTP ${response.status}: ${response.statusText}`;
            } catch {
                errorMessage = `HTTP ${response.status}: ${response.statusText}`;
            }
            throw new Error(errorMessage);
        }
        
        // Handle different response types
        const contentType = response.headers.get('content-type');
        if (contentType && contentType.includes('application/json')) {
            return await response.json();
        } else if (contentType && (contentType.includes('text/') || contentType.includes('application/csv'))) {
            return await response.text();
        } else {
            return response;
        }
    } catch (error) {
        handleApiError(error, `API call to ${endpoint}`);
    }
}

// User Management Functions
export const UserOperations = {
    async loadCurrentUser() {
        try {
            return await makeApiCall(ENDPOINTS.user);
        } catch (error) {
            handleApiError(error, 'loading current user');
        }
    },

    async logout() {
        try {
            await makeApiCall(ENDPOINTS.logout, { method: 'POST' });
            window.location.href = '/login.html';
        } catch (error) {
            handleApiError(error, 'logout');
        }
    },

    async loadUsersForAdmin() {
        try {
            return await makeApiCall(ENDPOINTS.users);
        } catch (error) {
            handleApiError(error, 'loading users');
        }
    },

    async createUser(userData) {
        try {
            return await makeApiCall(ENDPOINTS.users, {
                method: 'POST',
                body: JSON.stringify(userData)
            });
        } catch (error) {
            handleApiError(error, 'creating user');
        }
    },

    async updateUser(userId, userData) {
        try {
            return await makeApiCall(`${ENDPOINTS.users}/${userId}`, {
                method: 'PUT',
                body: JSON.stringify(userData)
            });
        } catch (error) {
            handleApiError(error, 'updating user');
        }
    },

    async deleteUser(userId) {
        try {
            return await makeApiCall(`${ENDPOINTS.users}/${userId}`, {
                method: 'DELETE'
            });
        } catch (error) {
            handleApiError(error, 'deleting user');
        }
    },

    async loadUserStatePermissions(userId) {
        try {
            return await makeApiCall(`${ENDPOINTS.users}/${userId}/state-permissions`);
        } catch (error) {
            handleApiError(error, 'loading user state permissions');
        }
    },

    async updateUserStatePermissions(userId, permissions) {
        try {
            return await makeApiCall(`${ENDPOINTS.users}/${userId}/state-permissions`, {
                method: 'PUT',
                body: JSON.stringify(permissions)
            });
        } catch (error) {
            handleApiError(error, 'updating user state permissions');
        }
    },

    async loadUserAllowedStates() {
        try {
            return await makeApiCall(ENDPOINTS.userAllowedStates);
        } catch (error) {
            handleApiError(error, 'loading user allowed states');
        }
    }
};

// Loan CRUD Operations
export const LoanOperations = {
    async loadLoansFromServer() {
        try {
            return await makeApiCall(ENDPOINTS.loans);
        } catch (error) {
            handleApiError(error, 'loading loans');
        }
    },

    async saveLoan(loanData, isUpdate = false) {
        try {
            const method = isUpdate ? 'PUT' : 'POST';
            const endpoint = isUpdate ? `${ENDPOINTS.loans}/${loanData.id}` : ENDPOINTS.loans;
            
            // Debug logging for IL admin fee
            if (loanData.state === 'IL') {
                console.log('Saving IL loan - Admin fee debug:', {
                    il_admin_fee: loanData.il_admin_fee,
                    il_use_simple_interest: loanData.il_use_simple_interest,
                    il_simple_interest_rate: loanData.il_simple_interest_rate,
                    fullLoanData: loanData
                });
            }
            
            // Debug logging for OH processing fee
            if (loanData.state === 'OH') {
                console.log('Saving OH loan - Processing fee debug:', {
                    method: method,
                    endpoint: endpoint,
                    oh_annual_interest_rate: loanData.oh_annual_interest_rate,
                    oh_processing_fee: loanData.oh_processing_fee,
                    isUpdate: isUpdate,
                    hasId: !!loanData.id,
                    fullLoanData: loanData
                });
            }
            
            // Debug logging for AZ interest rate
            if (loanData.state === 'AZ') {
                console.log('🔍 AZ LOAN FRONTEND DEBUG - Data being sent to API:', {
                    method: method,
                    endpoint: endpoint,
                    il_interest_rate: loanData.il_interest_rate,
                    il_admin_fee: loanData.il_admin_fee,
                    isUpdate: isUpdate,
                    hasId: !!loanData.id,
                    allKeys: Object.keys(loanData),
                    fullLoanData: loanData
                });
            }

            // Debug logging for other states using simple interest
            const otherILStates = ['MI', 'TX', 'WI', 'AL', 'AK', 'AZ', 'AR', 'CA', 'CT', 'DE', 'FL', 'GA', 'HI', 'ID', 'IN', 'IA', 'KS', 'LA', 'ME', 'MD', 'MA', 'MN', 'MS', 'MO', 'MT', 'NE', 'NV', 'NH', 'NJ', 'NM', 'NY', 'NC', 'ND', 'OK', 'OR', 'PA', 'RI', 'SC', 'SD', 'UT', 'VT', 'VA', 'WA', 'WV', 'WY'];
            if (otherILStates.includes(loanData.state)) {
                console.log(`🔍 ${loanData.state} LOAN FRONTEND DEBUG - Simple Interest Data:`, {
                    method: method,
                    endpoint: endpoint,
                    admin_fee: loanData.admin_fee,
                    use_simple_interest: loanData.use_simple_interest,
                    simple_interest_rate: loanData.simple_interest_rate,
                    use_annual_compound: loanData.use_annual_compound,
                    annual_compound_rate: loanData.annual_compound_rate,
                    isUpdate: isUpdate,
                    hasId: !!loanData.id
                });
            }
            
            return await makeApiCall(endpoint, {
                method: method,
                body: JSON.stringify(loanData)
            });
        } catch (error) {
            handleApiError(error, isUpdate ? 'updating loan' : 'creating loan');
        }
    },

    async deleteLoan(loanId) {
        try {
            return await makeApiCall(`${ENDPOINTS.loans}/${loanId}`, {
                method: 'DELETE'
            });
        } catch (error) {
            handleApiError(error, 'deleting loan');
        }
    },

    async refinanceLoan(refinanceData) {
        try {
            return await makeApiCall(ENDPOINTS.loansRefinance, {
                method: 'POST',
                body: JSON.stringify(refinanceData)
            });
        } catch (error) {
            handleApiError(error, 'refinancing loan');
        }
    }
};

// Import/Export Operations
export const ImportExportOperations = {
    async importLoans(loansData) {
        try {
            return await makeApiCall(ENDPOINTS.loansImport, {
                method: 'POST',
                body: JSON.stringify({ loans: loansData })
            });
        } catch (error) {
            handleApiError(error, 'importing loans');
        }
    },

    async exportData(dataType, format = 'csv') {
        try {
            return await makeApiCall(ENDPOINTS.backupExport, {
                method: 'POST',
                body: JSON.stringify({ type: dataType, format: format })
            });
        } catch (error) {
            handleApiError(error, 'exporting data');
        }
    },

    parseCSV(csvData) {
        try {
            const lines = csvData.split('\n').filter(line => line.trim());
            if (lines.length === 0) {
                throw new Error('CSV file is empty');
            }

            const headers = lines[0].split(',').map(header => header.trim().replace(/['"]/g, ''));
            const loans = [];

            for (let i = 1; i < lines.length; i++) {
                const values = lines[i].split(',').map(value => value.trim().replace(/['"]/g, ''));
                if (values.length !== headers.length) {
                    console.warn(`Row ${i + 1} has ${values.length} columns but expected ${headers.length}. Skipping.`);
                    continue;
                }

                const loan = {};
                headers.forEach((header, index) => {
                    loan[header] = values[index];
                });

                // Basic data type conversion
                this.convertLoanDataTypes(loan);
                loans.push(loan);
            }

            return loans;
        } catch (error) {
            handleApiError(error, 'parsing CSV');
        }
    },

    convertLoanDataTypes(loan) {
        // Convert string values to appropriate types
        const numericFields = ['loanAmount', 'actualPayoffReceived', 'il_admin_fee', 'additional_charge'];
        const booleanFields = ['isPaid', 'isRefinanced', 'isDefaulted'];
        const dateFields = ['loanDate', 'payoffDate', 'datePaid', 'dateRefinanced'];

        numericFields.forEach(field => {
            if (loan[field] && loan[field] !== '') {
                const num = parseFloat(loan[field].toString().replace(/[^0-9.-]/g, ''));
                if (!isNaN(num)) {
                    loan[field] = num;
                }
            }
        });

        booleanFields.forEach(field => {
            if (loan[field] !== undefined && loan[field] !== '') {
                const val = loan[field].toString().toLowerCase();
                loan[field] = val === 'true' || val === '1' || val === 'yes';
            }
        });

        dateFields.forEach(field => {
            if (loan[field] && loan[field] !== '') {
                const date = new Date(loan[field]);
                if (!isNaN(date.getTime())) {
                    loan[field] = date.toISOString().split('T')[0];
                }
            }
        });
    }
};

// Backup Operations
export const BackupOperations = {
    async loadBackupsList() {
        try {
            return await makeApiCall(ENDPOINTS.backupList);
        } catch (error) {
            handleApiError(error, 'loading backups list');
        }
    },

    async createBackup(type = 'manual') {
        try {
            return await makeApiCall(ENDPOINTS.backup, {
                method: 'POST',
                body: JSON.stringify({ type: type })
            });
        } catch (error) {
            handleApiError(error, 'creating backup');
        }
    },

    async deleteBackup(filename) {
        try {
            return await makeApiCall(`${ENDPOINTS.backup}/${filename}`, {
                method: 'DELETE'
            });
        } catch (error) {
            handleApiError(error, 'deleting backup');
        }
    },

    async downloadBackup(filename) {
        try {
            const response = await fetch(`${API_BASE}${ENDPOINTS.backupDownload}/${filename}`, {
                credentials: 'same-origin'
            });
            
            if (!response.ok) {
                throw new Error(`Failed to download backup: ${response.statusText}`);
            }
            
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        } catch (error) {
            handleApiError(error, 'downloading backup');
        }
    }
};

// Notification Operations
export const NotificationOperations = {
    async loadEmailServiceStatus() {
        try {
            return await makeApiCall(ENDPOINTS.notificationStatus);
        } catch (error) {
            handleApiError(error, 'loading email service status');
        }
    },

    async sendTestEmail() {
        try {
            return await makeApiCall(ENDPOINTS.notificationTest, {
                method: 'POST'
            });
        } catch (error) {
            handleApiError(error, 'sending test email');
        }
    },

    async sendManualNotification(notificationData) {
        try {
            return await makeApiCall(ENDPOINTS.notificationSend, {
                method: 'POST',
                body: JSON.stringify(notificationData)
            });
        } catch (error) {
            handleApiError(error, 'sending manual notification');
        }
    },

    async loadEmailConfig() {
        try {
            return await makeApiCall(ENDPOINTS.notificationConfig);
        } catch (error) {
            handleApiError(error, 'loading email configuration');
        }
    },

    async saveEmailConfig(configData) {
        try {
            return await makeApiCall(ENDPOINTS.notificationConfig, {
                method: 'POST',
                body: JSON.stringify(configData)
            });
        } catch (error) {
            handleApiError(error, 'saving email configuration');
        }
    }
};

// Analytics Operations
export const AnalyticsOperations = {
    async loadAnalyticsSummary() {
        try {
            return await makeApiCall(ENDPOINTS.analyticsSummary);
        } catch (error) {
            handleApiError(error, 'loading analytics summary');
        }
    },

    async loadAnalyticsRankings() {
        try {
            return await makeApiCall(ENDPOINTS.analyticsRankings);
        } catch (error) {
            handleApiError(error, 'loading analytics rankings');
        }
    },

    async loadStateComparison() {
        try {
            return await makeApiCall(ENDPOINTS.analyticsStateComparison);
        } catch (error) {
            handleApiError(error, 'loading state comparison');
        }
    },

    async refreshAnalyticsData() {
        try {
            const [summary, rankings, stateComparison] = await Promise.all([
                this.loadAnalyticsSummary(),
                this.loadAnalyticsRankings(),
                this.loadStateComparison()
            ]);

            return {
                summary,
                rankings,
                stateComparison
            };
        } catch (error) {
            handleApiError(error, 'refreshing analytics data');
        }
    },

    async downloadStateComparisonReport() {
        try {
            const response = await fetch(`${API_BASE}/analytics/reports/state-comparison`, {
                credentials: 'same-origin'
            });
            
            if (!response.ok) {
                throw new Error(`Failed to download report: ${response.statusText}`);
            }
            
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'state_comparison_report.xlsx';
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        } catch (error) {
            handleApiError(error, 'downloading state comparison report');
        }
    },

    async downloadPortfolioReport() {
        try {
            const response = await fetch(`${API_BASE}/analytics/reports/portfolio`, {
                credentials: 'same-origin'
            });
            
            if (!response.ok) {
                throw new Error(`Failed to download report: ${response.statusText}`);
            }
            
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'portfolio_report.xlsx';
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
        } catch (error) {
            handleApiError(error, 'downloading portfolio report');
        }
    }
};

// Health Check Operations
export const HealthOperations = {
    async runDatabaseHealthCheck() {
        try {
            return await makeApiCall(ENDPOINTS.healthDbPerformance, {
                method: 'POST'
            });
        } catch (error) {
            handleApiError(error, 'running database health check');
        }
    },

    async runDatabaseOptimization() {
        try {
            return await makeApiCall(ENDPOINTS.healthDbOptimize, {
                method: 'POST'
            });
        } catch (error) {
            handleApiError(error, 'running database optimization');
        }
    }
};

// Convenience function to download any file
export async function downloadFile(url, filename) {
    try {
        const response = await fetch(url, {
            credentials: 'same-origin'
        });
        
        if (!response.ok) {
            throw new Error(`Failed to download file: ${response.statusText}`);
        }
        
        const blob = await response.blob();
        const downloadUrl = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = downloadUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(downloadUrl);
        document.body.removeChild(a);
    } catch (error) {
        handleApiError(error, 'downloading file');
    }
}

// Export all operations as a single object
export default {
    UserOperations,
    LoanOperations,
    ImportExportOperations,
    BackupOperations,
    NotificationOperations,
    AnalyticsOperations,
    HealthOperations,
    downloadFile,
    makeApiCall,
    ENDPOINTS,
    API_BASE
};