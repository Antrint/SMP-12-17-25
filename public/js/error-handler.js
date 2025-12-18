/**
 * Enhanced Error Handler for SMP Database Application
 * Provides user-friendly error messages with actionable guidance
 */

class ErrorHandler {
    constructor() {
        this.errorContainer = null;
        this.errorQueue = [];
        this.maxErrors = 5;
        this.autoHideTimeout = 10000; // 10 seconds
        this.initializeContainer();
        this.initializeStyles();
    }

    initializeStyles() {
        if (document.getElementById('error-handler-styles')) return;

        const styles = `
            .error-container {
                position: fixed;
                top: 20px;
                right: 20px;
                z-index: 10000;
                max-width: 400px;
                width: 100%;
            }

            .error-toast {
                background: white;
                border-left: 4px solid #ef4444;
                border-radius: 8px;
                box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
                margin-bottom: 12px;
                padding: 16px;
                position: relative;
                transform: translateX(100%);
                transition: all 0.3s ease-in-out;
                opacity: 0;
            }

            .dark .error-toast {
                background: #1f2937;
                color: #e5e7eb;
                border-left-color: #f87171;
            }

            .error-toast.show {
                transform: translateX(0);
                opacity: 1;
            }

            .error-toast.error {
                border-left-color: #ef4444;
            }

            .error-toast.warning {
                border-left-color: #f59e0b;
                background: #fef3c7;
            }

            .dark .error-toast.warning {
                background: #451a03;
                border-left-color: #fbbf24;
            }

            .error-toast.info {
                border-left-color: #3b82f6;
                background: #dbeafe;
            }

            .dark .error-toast.info {
                background: #1e3a8a;
                border-left-color: #60a5fa;
            }

            .error-toast.success {
                border-left-color: #10b981;
                background: #d1fae5;
            }

            .dark .error-toast.success {
                background: #064e3b;
                border-left-color: #34d399;
            }

            .error-header {
                display: flex;
                align-items: flex-start;
                gap: 12px;
                margin-bottom: 8px;
            }

            .error-icon {
                flex-shrink: 0;
                width: 20px;
                height: 20px;
            }

            .error-content {
                flex: 1;
            }

            .error-title {
                font-weight: 600;
                font-size: 14px;
                margin: 0 0 4px 0;
                color: #dc2626;
            }

            .dark .error-title {
                color: #f87171;
            }

            .error-message {
                font-size: 13px;
                color: #374151;
                margin: 0 0 8px 0;
                line-height: 1.4;
            }

            .dark .error-message {
                color: #d1d5db;
            }

            .error-actions {
                display: flex;
                gap: 8px;
                flex-wrap: wrap;
                margin-top: 12px;
            }

            .error-action-btn {
                background: #3b82f6;
                color: white;
                border: none;
                padding: 6px 12px;
                border-radius: 4px;
                font-size: 12px;
                cursor: pointer;
                transition: background-color 0.2s;
            }

            .error-action-btn:hover {
                background: #2563eb;
            }

            .error-action-btn.secondary {
                background: #6b7280;
            }

            .error-action-btn.secondary:hover {
                background: #4b5563;
            }

            .error-close {
                position: absolute;
                top: 8px;
                right: 8px;
                background: none;
                border: none;
                color: #6b7280;
                cursor: pointer;
                padding: 4px;
                border-radius: 4px;
                transition: color 0.2s;
            }

            .error-close:hover {
                color: #374151;
                background: #f3f4f6;
            }

            .dark .error-close:hover {
                color: #e5e7eb;
                background: #374151;
            }

            .error-details {
                background: #f9fafb;
                border: 1px solid #e5e7eb;
                border-radius: 4px;
                padding: 8px;
                margin-top: 8px;
                font-size: 11px;
                color: #6b7280;
                font-family: monospace;
                max-height: 100px;
                overflow-y: auto;
            }

            .dark .error-details {
                background: #374151;
                border-color: #4b5563;
                color: #9ca3af;
            }

            .error-progress {
                position: absolute;
                bottom: 0;
                left: 0;
                height: 3px;
                background: #dc2626;
                transition: width 0.1s linear;
                border-radius: 0 0 4px 0;
            }

            .validation-error {
                border: 1px solid #ef4444 !important;
                background-color: #fef2f2 !important;
            }

            .dark .validation-error {
                border-color: #f87171 !important;
                background-color: #450a0a !important;
            }

            .validation-message {
                color: #dc2626;
                font-size: 12px;
                margin-top: 4px;
                display: flex;
                align-items: center;
                gap: 4px;
            }

            .dark .validation-message {
                color: #f87171;
            }

            .field-error-icon {
                width: 12px;
                height: 12px;
                flex-shrink: 0;
            }

            @keyframes shake {
                0%, 100% { transform: translateX(0); }
                25% { transform: translateX(-5px); }
                75% { transform: translateX(5px); }
            }

            .shake {
                animation: shake 0.5s ease-in-out;
            }
        `;

        const styleElement = document.createElement('style');
        styleElement.id = 'error-handler-styles';
        styleElement.textContent = styles;
        document.head.appendChild(styleElement);
    }

    initializeContainer() {
        this.errorContainer = document.createElement('div');
        this.errorContainer.className = 'error-container';
        this.errorContainer.id = 'error-container';
        this.errorContainer.setAttribute('aria-live', 'polite');
        this.errorContainer.setAttribute('aria-atomic', 'false');
        document.body.appendChild(this.errorContainer);
    }

    show(error, options = {}) {
        const config = {
            type: 'error', // 'error', 'warning', 'info', 'success'
            title: null,
            message: null,
            details: null,
            actions: [],
            autoHide: true,
            duration: this.autoHideTimeout,
            field: null, // For field-specific validation errors
            ...options
        };

        // Parse error object
        const errorInfo = this.parseError(error);
        config.title = config.title || errorInfo.title;
        config.message = config.message || errorInfo.message;
        config.details = config.details || errorInfo.details;
        config.actions = config.actions.length > 0 ? config.actions : errorInfo.actions;

        // Handle field validation
        if (config.field) {
            this.showFieldError(config.field, config.message);
            return;
        }

        // Create and show toast
        const toast = this.createToast(config);
        this.errorContainer.appendChild(toast);

        // Manage queue
        this.errorQueue.push(toast);
        if (this.errorQueue.length > this.maxErrors) {
            const oldestToast = this.errorQueue.shift();
            if (oldestToast && oldestToast.parentNode) {
                oldestToast.remove();
            }
        }

        // Show with animation
        requestAnimationFrame(() => {
            toast.classList.add('show');
        });

        // Auto-hide
        if (config.autoHide) {
            this.startAutoHide(toast, config.duration);
        }

        return toast;
    }

    parseError(error) {
        const result = {
            title: 'Error',
            message: 'An unexpected error occurred.',
            details: null,
            actions: []
        };

        if (typeof error === 'string') {
            result.message = error;
        } else if (error instanceof Error) {
            result.message = error.message;
            result.details = error.stack;
        } else if (error && typeof error === 'object') {
            if (error.message) result.message = error.message;
            if (error.title) result.title = error.title;
            if (error.details) result.details = error.details;
            if (error.code) {
                result.details = (result.details || '') + `\nError Code: ${error.code}`;
            }
        }

        // Add contextual actions based on error type
        result.actions = this.getContextualActions(error, result);

        return result;
    }

    getContextualActions(error, errorInfo) {
        const actions = [];

        // Network errors
        if (errorInfo.message.toLowerCase().includes('network') || 
            errorInfo.message.toLowerCase().includes('fetch')) {
            actions.push({
                text: 'Retry',
                action: () => window.location.reload(),
                primary: true
            });
            actions.push({
                text: 'Check Connection',
                action: () => this.showNetworkHelp()
            });
        }

        // Authentication errors
        if (errorInfo.message.toLowerCase().includes('unauthorized') ||
            errorInfo.message.toLowerCase().includes('session')) {
            actions.push({
                text: 'Login Again',
                action: () => window.location.href = '/login',
                primary: true
            });
        }

        // Validation errors
        if (errorInfo.message.toLowerCase().includes('validation') ||
            errorInfo.message.toLowerCase().includes('invalid')) {
            actions.push({
                text: 'Review Form',
                action: () => this.highlightInvalidFields()
            });
        }

        // Database errors
        if (errorInfo.message.toLowerCase().includes('database') ||
            errorInfo.message.toLowerCase().includes('sql')) {
            actions.push({
                text: 'Contact Support',
                action: () => this.showSupportInfo()
            });
        }

        // File/Upload errors
        if (errorInfo.message.toLowerCase().includes('file') ||
            errorInfo.message.toLowerCase().includes('upload')) {
            actions.push({
                text: 'Upload Help',
                action: () => this.showUploadHelp()
            });
        }

        return actions;
    }

    createToast(config) {
        const toast = document.createElement('div');
        toast.className = `error-toast ${config.type}`;
        toast.setAttribute('role', 'alert');
        toast.setAttribute('aria-live', 'assertive');

        const header = document.createElement('div');
        header.className = 'error-header';

        const icon = this.createIcon(config.type);
        header.appendChild(icon);

        const content = document.createElement('div');
        content.className = 'error-content';

        if (config.title) {
            const title = document.createElement('div');
            title.className = 'error-title';
            title.textContent = config.title;
            content.appendChild(title);
        }

        const message = document.createElement('div');
        message.className = 'error-message';
        message.textContent = config.message;
        content.appendChild(message);

        if (config.details) {
            const details = document.createElement('details');
            const summary = document.createElement('summary');
            summary.textContent = 'Technical Details';
            summary.style.cursor = 'pointer';
            summary.style.fontSize = '12px';
            summary.style.marginTop = '4px';
            
            const detailsContent = document.createElement('div');
            detailsContent.className = 'error-details';
            detailsContent.textContent = config.details;
            
            details.appendChild(summary);
            details.appendChild(detailsContent);
            content.appendChild(details);
        }

        if (config.actions && config.actions.length > 0) {
            const actionsContainer = document.createElement('div');
            actionsContainer.className = 'error-actions';

            config.actions.forEach(actionConfig => {
                const button = document.createElement('button');
                button.className = `error-action-btn ${actionConfig.primary ? '' : 'secondary'}`;
                button.textContent = actionConfig.text;
                button.onclick = () => {
                    if (typeof actionConfig.action === 'function') {
                        actionConfig.action();
                    }
                    this.hide(toast);
                };
                actionsContainer.appendChild(button);
            });

            content.appendChild(actionsContainer);
        }

        header.appendChild(content);

        const closeBtn = document.createElement('button');
        closeBtn.className = 'error-close';
        closeBtn.innerHTML = '×';
        closeBtn.setAttribute('aria-label', 'Close error message');
        closeBtn.onclick = () => this.hide(toast);

        toast.appendChild(header);
        toast.appendChild(closeBtn);

        if (config.autoHide) {
            const progress = document.createElement('div');
            progress.className = 'error-progress';
            toast.appendChild(progress);
        }

        return toast;
    }

    createIcon(type) {
        const icon = document.createElement('div');
        icon.className = 'error-icon';

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 20 20');
        svg.setAttribute('fill', 'currentColor');

        let path;
        switch (type) {
            case 'error':
                svg.style.color = '#dc2626';
                path = 'M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z';
                break;
            case 'warning':
                svg.style.color = '#f59e0b';
                path = 'M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z';
                break;
            case 'info':
                svg.style.color = '#3b82f6';
                path = 'M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z';
                break;
            case 'success':
                svg.style.color = '#10b981';
                path = 'M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z';
                break;
        }

        const pathElement = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        pathElement.setAttribute('fill-rule', 'evenodd');
        pathElement.setAttribute('d', path);
        pathElement.setAttribute('clip-rule', 'evenodd');

        svg.appendChild(pathElement);
        icon.appendChild(svg);

        return icon;
    }

    startAutoHide(toast, duration) {
        const progress = toast.querySelector('.error-progress');
        let remainingTime = duration;
        const interval = 100;

        const timer = setInterval(() => {
            remainingTime -= interval;
            
            if (progress) {
                const percentage = (remainingTime / duration) * 100;
                progress.style.width = `${percentage}%`;
            }

            if (remainingTime <= 0) {
                clearInterval(timer);
                this.hide(toast);
            }
        }, interval);

        // Pause on hover
        toast.addEventListener('mouseenter', () => clearInterval(timer));
        toast.addEventListener('mouseleave', () => {
            this.startAutoHide(toast, remainingTime);
        });
    }

    hide(toast) {
        if (!toast || !toast.parentNode) return;

        toast.classList.remove('show');
        
        setTimeout(() => {
            if (toast.parentNode) {
                toast.remove();
            }
            const index = this.errorQueue.indexOf(toast);
            if (index > -1) {
                this.errorQueue.splice(index, 1);
            }
        }, 300);
    }

    clear() {
        this.errorQueue.forEach(toast => this.hide(toast));
        this.errorQueue = [];
    }

    showFieldError(fieldSelector, message) {
        const field = typeof fieldSelector === 'string' 
            ? document.querySelector(fieldSelector) 
            : fieldSelector;

        if (!field) return;

        // Clear existing validation state
        this.clearFieldError(field);

        // Add error styling
        field.classList.add('validation-error', 'shake');

        // Create error message
        const errorMsg = document.createElement('div');
        errorMsg.className = 'validation-message';
        errorMsg.innerHTML = `
            <svg class="field-error-icon" fill="currentColor" viewBox="0 0 20 20">
                <path fill-rule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clip-rule="evenodd"></path>
            </svg>
            ${message}
        `;

        // Insert after field
        field.parentNode.insertBefore(errorMsg, field.nextSibling);

        // Remove shake animation
        setTimeout(() => field.classList.remove('shake'), 500);

        // Focus field
        field.focus();

        // Clear error on input
        const clearError = () => {
            this.clearFieldError(field);
            field.removeEventListener('input', clearError);
            field.removeEventListener('change', clearError);
        };

        field.addEventListener('input', clearError);
        field.addEventListener('change', clearError);
    }

    clearFieldError(field) {
        field.classList.remove('validation-error');
        const errorMsg = field.parentNode.querySelector('.validation-message');
        if (errorMsg) {
            errorMsg.remove();
        }
    }

    clearAllFieldErrors() {
        document.querySelectorAll('.validation-error').forEach(field => {
            this.clearFieldError(field);
        });
    }

    // Helper methods for specific error scenarios
    showNetworkHelp() {
        this.show({
            title: 'Connection Help',
            message: 'Check your internet connection and try again. If the problem persists, the server may be temporarily unavailable.',
            type: 'info'
        });
    }

    showSupportInfo() {
        this.show({
            title: 'Support Information',
            message: 'Please contact your system administrator with the error details above.',
            type: 'info'
        });
    }

    showUploadHelp() {
        this.show({
            title: 'File Upload Help',
            message: 'Ensure your file is in the correct format (CSV) and under 10MB. Check that all required columns are present.',
            type: 'info'
        });
    }

    highlightInvalidFields() {
        const invalidFields = document.querySelectorAll('input:invalid, select:invalid, textarea:invalid');
        invalidFields.forEach(field => {
            field.classList.add('validation-error');
            field.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
    }

    // Static methods for global access
    static show(error, options = {}) {
        return window.ErrorHandler.show(error, options);
    }

    static showValidation(field, message) {
        return window.ErrorHandler.showFieldError(field, message);
    }

    static clear() {
        return window.ErrorHandler.clear();
    }
}

// Create global instance
window.ErrorHandler = new ErrorHandler();

// Global error handling
window.addEventListener('error', (event) => {
    console.error('Global error:', event.error);
    window.ErrorHandler.show(event.error, {
        title: 'Unexpected Error',
        details: event.error?.stack
    });
});

window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
    window.ErrorHandler.show(event.reason, {
        title: 'Promise Rejection',
        details: event.reason?.stack
    });
});

// Export for module use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ErrorHandler;
}