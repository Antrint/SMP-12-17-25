// public/js/uiUtils.js
// UI-specific utility functions (DOM manipulation, theming, modals, messages).

(function() {
    'use strict';

    window.UIUtils = {
        // Theme Management
        THEME_KEY: 'themePreference',
        DARK_CLASS: 'dark',
        lightIcon: null,
        darkIcon: null,

        applyTheme: function(theme) {
            const htmlEl = document.documentElement;
            if (theme === 'dark') {
                htmlEl.classList.add(this.DARK_CLASS);
                if (this.darkIcon) this.darkIcon.classList.remove('hidden');
                if (this.lightIcon) this.lightIcon.classList.add('hidden');
            } else {
                htmlEl.classList.remove(this.DARK_CLASS);
                if (this.darkIcon) this.darkIcon.classList.add('hidden');
                if (this.lightIcon) this.lightIcon.classList.remove('hidden');
            }
            // This should be expanded to update chart themes if Chart.js is used globally
            // For now, individual chart modules will handle their own theme updates or listen to an event.
        },

        getCurrentTheme: function() {
            let p = localStorage.getItem(this.THEME_KEY);
            return p ? p : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
        },

        initTheme: function() {
            this.lightIcon = document.getElementById('theme-toggle-light-icon');
            this.darkIcon = document.getElementById('theme-toggle-dark-icon');
            this.applyTheme(this.getCurrentTheme());
            const darkModeToggle = document.getElementById('darkModeToggle');
            if (darkModeToggle) {
                darkModeToggle.addEventListener('click', () => this.toggleTheme());
            }
        },

        toggleTheme: function() {
            const currentTheme = document.documentElement.classList.contains(this.DARK_CLASS) ? 'dark' : 'light';
            const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
            this.applyTheme(newTheme);
            localStorage.setItem(this.THEME_KEY, newTheme);
            // Dispatch a custom event for other modules to listen to
            document.dispatchEvent(new CustomEvent('themeChanged', { detail: { theme: newTheme } }));
        },

        // Messaging and Modals
        showMessage: function(message, type = 'success', duration = 3000) {
            const el = document.getElementById('messageArea');
            if (!el) return;
            el.textContent = message;
            el.className = 'message-area'; // Reset classes
            if (type === 'error') el.classList.add('error');
            else if (type === 'info') el.classList.add('info');
            el.classList.add('show');
            setTimeout(() => el.classList.remove('show'), duration);
        },

        _confirmCallback: null,
        showConfirmation: function(message, callback) {
            const modal = document.getElementById('confirmationModal');
            const msgEl = document.getElementById('confirmationMessage');
            if (!modal || !msgEl) return;

            msgEl.textContent = message;
            modal.classList.remove('hidden');
            this._confirmCallback = callback;
        },

        _initConfirmationModalListeners: function() {
            const confirmYes = document.getElementById('confirmYes');
            const confirmNo = document.getElementById('confirmNo');
            const modal = document.getElementById('confirmationModal');

            if (confirmYes && confirmNo && modal) {
                confirmYes.addEventListener('click', () => {
                    if (this._confirmCallback) this._confirmCallback(true);
                    modal.classList.add('hidden');
                    this._confirmCallback = null;
                });
                confirmNo.addEventListener('click', () => {
                    if (this._confirmCallback) this._confirmCallback(false);
                    modal.classList.add('hidden');
                    this._confirmCallback = null;
                });
            }
        },

        // Loading Overlay
        showLoading: function(message = 'Loading...') {
            const overlay = document.getElementById('loadingOverlay');
            const textEl = document.getElementById('loadingText');
            if (overlay && textEl) {
                textEl.textContent = message;
                overlay.classList.remove('hidden');
            }
        },

        hideLoading: function() {
            const overlay = document.getElementById('loadingOverlay');
            if (overlay) {
                overlay.classList.add('hidden');
            }
        },

        // Input Field Error/Success Styling
        showError: function(inputId, message) {
            const el = document.getElementById(inputId + 'Error');
            const input = document.getElementById(inputId);
            if (el) {
                el.textContent = message;
                el.classList.remove('hidden');
                el.style.opacity = '0';
                setTimeout(() => el.style.opacity = '1', 10);
            }
            if (input) {
                input.classList.add('border-red-500', 'focus:border-red-500', 'focus:ring-red-500');
                input.classList.remove('border-gray-300', 'focus:border-blue-500', 'focus:ring-blue-500', 'border-green-500', 'focus:border-green-500', 'focus:ring-green-500');
            }
        },

        clearError: function(inputId, showSuccess = false) {
            const el = document.getElementById(inputId + 'Error');
            const input = document.getElementById(inputId);
            if (el) {
                el.textContent = '';
                el.classList.add('hidden');
            }
            if (input) {
                input.classList.remove('border-red-500', 'focus:border-red-500', 'focus:ring-red-500');
                if (showSuccess && input.value && input.value.trim()) { // Check if input has a value for success
                    input.classList.add('border-green-500', 'focus:border-green-500', 'focus:ring-green-500');
                    input.classList.remove('border-gray-300', 'focus:border-blue-500', 'focus:ring-blue-500');
                } else {
                    input.classList.add('border-gray-300', 'focus:border-blue-500', 'focus:ring-blue-500');
                    input.classList.remove('border-green-500', 'focus:border-green-500', 'focus:ring-green-500');
                }
            }
        },

        clearAllErrors: function(fieldIds) {
            fieldIds.forEach(id => this.clearError(id));
        },

        // Accessibility
        addAccessibilityFeatures: function() {
            // Basic example, this should be expanded
            const mainContent = document.getElementById('main-content');
            if (mainContent) {
                mainContent.setAttribute('role', 'main');
            }
            const nav = document.querySelector('.flex.gap-2.mb-6');
            if (nav) {
                nav.setAttribute('role', 'navigation');
                nav.setAttribute('aria-label', 'Application sections');
            }
        },

        // Tab Management
        switchTab: function(tabName, currentUser) { // Pass currentUser here
            const adminOnlyTabs = ['user-management', 'database-analysis', 'portfolio-analytics', 'risk-analysis', 'profitability', 'predictive-modeling', 'cash-flow', 'backup', 'notifications', 'reports-analytics'];
            if (adminOnlyTabs.includes(tabName) && (!currentUser || currentUser.role !== 'admin')) {
                this.showMessage('Access denied. This feature is only available to administrators.', 'error');
                return false; // Indicate failure
            }

            document.querySelectorAll('.tab-content').forEach(t => t.classList.add('hidden'));
            document.querySelectorAll('[role="tablist"] button[role="tab"]').forEach(t => {
                t.classList.remove('tab-active');
                t.classList.add('tab-inactive');
                t.setAttribute('aria-selected', 'false');
                t.setAttribute('tabindex', '-1');
            });

            const tabContentEl = document.getElementById(`${tabName}-tab`);
            const activeTabButtonEl = document.getElementById(`tab-${tabName}`);

            if (tabContentEl) tabContentEl.classList.remove('hidden');
            if (activeTabButtonEl) {
                activeTabButtonEl.classList.remove('tab-inactive');
                activeTabButtonEl.classList.add('tab-active');
                activeTabButtonEl.setAttribute('aria-selected', 'true');
                activeTabButtonEl.setAttribute('tabindex', '0');
            }
            return true; // Indicate success
        },

        handleTabKeydown: function(event, tabName, currentTab, allTabsQuerySelector, switchTabFn) {
            const tabs = Array.from(document.querySelectorAll(allTabsQuerySelector))
                              .filter(tab => !tab.classList.contains('hidden'))
                              .map(tab => tab.id.replace('tab-', ''));

            const currentIndex = tabs.indexOf(currentTab);
            let nextIndex;

            switch (event.key) {
                case 'ArrowLeft':
                case 'ArrowUp':
                    event.preventDefault();
                    nextIndex = currentIndex > 0 ? currentIndex - 1 : tabs.length - 1;
                    break;
                case 'ArrowRight':
                case 'ArrowDown':
                    event.preventDefault();
                    nextIndex = currentIndex < tabs.length - 1 ? currentIndex + 1 : 0;
                    break;
                case 'Home':
                    event.preventDefault();
                    nextIndex = 0;
                    break;
                case 'End':
                    event.preventDefault();
                    nextIndex = tabs.length - 1;
                    break;
                case 'Enter':
                case ' ':
                    event.preventDefault();
                    switchTabFn(tabName); // Call the main switchTab function
                    return;
                default:
                    return;
            }

            const nextTabId = `tab-${tabs[nextIndex]}`;
            const nextTabElement = document.getElementById(nextTabId);
            if (nextTabElement) {
                nextTabElement.focus();
            }
        }
    };

    document.addEventListener('DOMContentLoaded', () => {
        UIUtils.initTheme();
        UIUtils._initConfirmationModalListeners();
        // Other UI initializations can go here
    });

    console.log('uiUtils.js loaded');
})();
