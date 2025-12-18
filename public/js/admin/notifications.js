// Notifications Tab Logic (Admin Only)

// Assumes utility functions like `showMessage`, `showLoading`, `hideLoading` are available.

/**
 * Initializes the Notifications tab, loading service status and current configuration.
 */
async function loadNotificationsTab() {
    await loadEmailServiceStatus();
    await loadEmailConfig();
    // Add any other initialization specific to this tab
}

/**
 * Fetches and displays the current status of the email notification service.
 */
async function loadEmailServiceStatus() {
    const statusDiv = document.getElementById('emailServiceStatus');
    if (!statusDiv) {
        console.error("Email service status element not found.");
        return;
    }
    statusDiv.innerHTML = '<p class="dark:text-slate-300">Loading email service status...</p>';

    try {
        if (typeof fetchEmailServiceStatusAPI !== 'function') throw new Error("API function fetchEmailServiceStatusAPI not available.");
        const data = await fetchEmailServiceStatusAPI(); // API call

        if (data.success && data.configuration) {
            const config = data.configuration;
            statusDiv.innerHTML = `
                <div class="space-y-2 text-sm">
                    <div class="flex justify-between">
                        <span class="text-gray-600 dark:text-slate-400">Service Status:</span>
                        <span class="${config.isConfigured ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'} font-medium">
                            ${config.isConfigured ? 'CONFIGURED & READY' : 'NOT CONFIGURED'}
                        </span>
                    </div>
                    ${config.isConfigured ? `
                        <div class="flex justify-between">
                            <span class="text-gray-600 dark:text-slate-400">SMTP Host:</span>
                            <span class="dark:text-slate-300">${config.smtpHost || 'N/A'}:${config.smtpPort || 'N/A'}</span>
                        </div>
                        <div class="flex justify-between">
                            <span class="text-gray-600 dark:text-slate-400">From Email:</span>
                            <span class="dark:text-slate-300">${config.fromEmail || 'N/A'}</span>
                        </div>
                    ` : `
                        <p class="text-xs text-red-600 dark:text-red-400 mt-1">
                            Email service requires SMTP configuration below to send notifications.
                        </p>
                    `}
                </div>
            `;
        } else {
            statusDiv.innerHTML = `<p class="text-red-500 dark:text-red-400">Error: ${data.error || 'Could not load email service status.'}</p>`;
        }
    } catch (error) {
        console.error('Error loading email service status:', error);
        if(typeof showMessage === 'function') showMessage(`Error loading status: ${error.message}`, 'error');
        statusDiv.innerHTML = `<p class="text-red-500 dark:text-red-400">Failed to load status. ${error.message}</p>`;
    }
}

/**
 * Sends a test email to the specified address using the configured SMTP settings.
 */
async function sendTestEmail() {
    const emailInput = document.getElementById('testEmailAddress');
    if (!emailInput) return;
    const email = emailInput.value.trim();

    if (!email || !email.includes('@')) { // Basic email validation
        if(typeof showMessage === 'function') showMessage('Please enter a valid email address for the test.', 'error');
        return;
    }

    if(typeof showLoading === 'function') showLoading('Sending test email...');
    try {
        if (typeof sendTestEmailAPI !== 'function') throw new Error("API function sendTestEmailAPI not available.");
        const data = await sendTestEmailAPI(email); // API call
        if(typeof hideLoading === 'function') hideLoading();

        if (data.success) {
            if(typeof showMessage === 'function') showMessage(`Test email sent successfully to ${email}.`, 'success');
        } else {
            if(typeof showMessage === 'function') showMessage(`Test email failed: ${data.error || 'Unknown error'}`, 'error');
        }
    } catch (error) {
        console.error('Error sending test email:', error);
        if(typeof hideLoading === 'function') hideLoading();
        if(typeof showMessage === 'function') showMessage(`Error sending test email: ${error.message}`, 'error');
    }
}

/**
 * Sends a manual notification through the system.
 */
async function sendManualNotification() {
    const type = document.getElementById('notificationType')?.value;
    const title = document.getElementById('notificationTitle')?.value.trim();
    const message = document.getElementById('notificationMessage')?.value.trim();

    if (!type || !title || !message) {
        if(typeof showMessage === 'function') showMessage('Please fill in notification type, title, and message.', 'error');
        return;
    }
    if(typeof showLoading === 'function') showLoading('Sending manual notification...');
    try {
        const notificationData = { title, message, timestamp: new Date().toISOString() };
        if (typeof sendManualNotificationAPI !== 'function') throw new Error("API function sendManualNotificationAPI not available.");
        const result = await sendManualNotificationAPI(type, notificationData); // API call
        if(typeof hideLoading === 'function') hideLoading();

        if (result.success) {
            if(typeof showMessage === 'function') showMessage('Manual notification sent successfully.', 'success');
            document.getElementById('notificationType').value = '';
            document.getElementById('notificationTitle').value = '';
            document.getElementById('notificationMessage').value = '';
        } else {
            if(typeof showMessage === 'function') showMessage(`Notification failed: ${result.error || 'Unknown error'}`, 'error');
        }
    } catch (error) {
        console.error('Error sending manual notification:', error);
        if(typeof hideLoading === 'function') hideLoading();
        if(typeof showMessage === 'function') showMessage(`Error sending notification: ${error.message}`, 'error');
    }
}

/**
 * Loads the current email configuration into the form fields.
 */
async function loadEmailConfig() {
    try {
        if (typeof fetchEmailConfigAPI !== 'function') throw new Error("API function fetchEmailConfigAPI not available.");
        const data = await fetchEmailConfigAPI(); // API call

        if (data.success && data.config) {
            document.getElementById('smtpHost').value = data.config.smtpHost || '';
            document.getElementById('smtpPort').value = data.config.smtpPort || '';
            document.getElementById('smtpUser').value = data.config.smtpUser || '';
            document.getElementById('fromName').value = data.config.fromName || '';
            const smtpPassInput = document.getElementById('smtpPass');
            if (smtpPassInput) {
                 smtpPassInput.value = ''; // Clear password for security
                 smtpPassInput.placeholder = data.config.hasPassword ? 'Password is set (enter new to change)' : 'Enter SMTP Password';
            }
        } else {
             if(typeof showMessage === 'function' && data.error) showMessage(`Could not load email config: ${data.error}`, 'info');
        }
    } catch (error) {
        console.error('Error loading email config:', error);
        // Don't show a disruptive error message here, fields will just be blank.
    }
}

/**
 * Saves the entered email configuration to the server.
 */
async function saveEmailConfig() {
    const config = {
        smtpHost: document.getElementById('smtpHost')?.value.trim(),
        smtpPort: document.getElementById('smtpPort')?.value.trim(),
        smtpUser: document.getElementById('smtpUser')?.value.trim(), // This is often the "From Email" for SMTP auth
        smtpPass: document.getElementById('smtpPass')?.value, // Password field, send if entered
        fromName: document.getElementById('fromName')?.value.trim()
    };

    if (!config.smtpHost || !config.smtpPort || !config.smtpUser || !config.fromName) {
        if(typeof showMessage === 'function') showMessage('Please fill in SMTP Host, Port, Username (From Email), and From Name.', 'error');
        return;
    }
    // Password is not strictly required if it's already set and user is not changing it.
    // The backend should handle "update if provided" logic for the password.

    if(typeof showLoading === 'function') showLoading('Saving email configuration...');
    try {
        if (typeof saveEmailConfigAPI !== 'function') throw new Error("API function saveEmailConfigAPI not available.");
        const data = await saveEmailConfigAPI(config); // API call
        if(typeof hideLoading === 'function') hideLoading();

        if (data.success) {
            if(typeof showMessage === 'function') showMessage('Email configuration saved successfully.', 'success');
            const smtpPassInput = document.getElementById('smtpPass');
            if (smtpPassInput) {
                smtpPassInput.value = '';
                smtpPassInput.placeholder = 'Password is set (enter new to change)';
            }
            await loadEmailServiceStatus();
        } else {
            if(typeof showMessage === 'function') showMessage(data.error || 'Failed to save configuration.', 'error');
        }
    } catch (error) { // Catch errors from API call or other issues
        console.error('Error saving email config:', error);
        if(typeof hideLoading === 'function') hideLoading();
        if(typeof showMessage === 'function') showMessage(`Operation failed: ${error.message}`, 'error');
    }
}

// Initialize tab when it becomes active
document.addEventListener('DOMContentLoaded', () => {
    // If this tab could be active on load, call loadNotificationsTab()
    // Otherwise, call it from the main tab switching logic.
});
