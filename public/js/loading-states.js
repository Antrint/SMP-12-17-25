/**
 * Loading States Component for SMP Database Application
 * Provides consistent loading indicators and states across the application
 */

class LoadingStateManager {
    constructor() {
        this.activeLoaders = new Set();
        this.defaultOptions = {
            type: 'spinner', // 'spinner', 'skeleton', 'overlay'
            size: 'medium', // 'small', 'medium', 'large'
            text: 'Loading...',
            overlay: false,
            position: 'center' // 'center', 'inline'
        };
        this.initializeStyles();
    }

    initializeStyles() {
        if (document.getElementById('loading-states-styles')) return;

        const styles = `
            .loading-overlay {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background-color: rgba(0, 0, 0, 0.5);
                display: flex;
                justify-content: center;
                align-items: center;
                z-index: 9999;
                transition: opacity 0.3s ease-in-out;
            }

            .dark .loading-overlay {
                background-color: rgba(0, 0, 0, 0.7);
            }

            .loading-container {
                display: flex;
                flex-direction: column;
                align-items: center;
                gap: 12px;
                padding: 24px;
                background: white;
                border-radius: 8px;
                box-shadow: 0 10px 25px rgba(0, 0, 0, 0.15);
                max-width: 300px;
            }

            .dark .loading-container {
                background: #1f2937;
                color: #e5e7eb;
            }

            .loading-inline {
                display: inline-flex;
                align-items: center;
                gap: 8px;
            }

            .loading-spinner {
                border: 2px solid #f3f4f6;
                border-top: 2px solid #3b82f6;
                border-radius: 50%;
                animation: spin 1s linear infinite;
            }

            .dark .loading-spinner {
                border-color: #374151;
                border-top-color: #60a5fa;
            }

            .loading-spinner-small {
                width: 16px;
                height: 16px;
                border-width: 2px;
            }

            .loading-spinner-medium {
                width: 24px;
                height: 24px;
                border-width: 3px;
            }

            .loading-spinner-large {
                width: 32px;
                height: 32px;
                border-width: 3px;
            }

            .loading-dots {
                display: flex;
                gap: 4px;
            }

            .loading-dot {
                width: 8px;
                height: 8px;
                background-color: #3b82f6;
                border-radius: 50%;
                animation: bounce 1.4s ease-in-out infinite both;
            }

            .dark .loading-dot {
                background-color: #60a5fa;
            }

            .loading-dot:nth-child(1) { animation-delay: -0.32s; }
            .loading-dot:nth-child(2) { animation-delay: -0.16s; }
            .loading-dot:nth-child(3) { animation-delay: 0s; }

            .loading-skeleton {
                background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
                background-size: 200% 100%;
                animation: skeleton-loading 1.5s infinite;
                border-radius: 4px;
            }

            .dark .loading-skeleton {
                background: linear-gradient(90deg, #374151 25%, #4b5563 50%, #374151 75%);
                background-size: 200% 100%;
            }

            .loading-skeleton-text {
                height: 16px;
                margin-bottom: 8px;
            }

            .loading-skeleton-title {
                height: 24px;
                margin-bottom: 12px;
            }

            .loading-skeleton-avatar {
                width: 40px;
                height: 40px;
                border-radius: 50%;
            }

            .loading-skeleton-button {
                height: 36px;
                width: 120px;
                border-radius: 6px;
            }

            .loading-text {
                font-size: 14px;
                color: #6b7280;
                text-align: center;
            }

            .dark .loading-text {
                color: #9ca3af;
            }

            .loading-progress-bar {
                width: 100%;
                height: 4px;
                background-color: #e5e7eb;
                border-radius: 2px;
                overflow: hidden;
            }

            .dark .loading-progress-bar {
                background-color: #374151;
            }

            .loading-progress-fill {
                height: 100%;
                background-color: #3b82f6;
                border-radius: 2px;
                transition: width 0.3s ease;
                animation: indeterminate 1.5s infinite linear;
            }

            .dark .loading-progress-fill {
                background-color: #60a5fa;
            }

            .btn-loading {
                position: relative;
                pointer-events: none;
                opacity: 0.7;
            }

            .btn-loading::after {
                content: "";
                position: absolute;
                left: 50%;
                top: 50%;
                width: 16px;
                height: 16px;
                margin: -8px 0 0 -8px;
                border: 2px solid transparent;
                border-top: 2px solid currentColor;
                border-radius: 50%;
                animation: spin 1s linear infinite;
            }

            .btn-loading .btn-text {
                opacity: 0;
            }

            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }

            @keyframes bounce {
                0%, 80%, 100% { transform: scale(0); }
                40% { transform: scale(1); }
            }

            @keyframes skeleton-loading {
                0% { background-position: 200% 0; }
                100% { background-position: -200% 0; }
            }

            @keyframes indeterminate {
                0% { transform: translateX(-100%); }
                100% { transform: translateX(100%); }
            }

            .loading-table-row {
                background: #f9fafb;
            }

            .dark .loading-table-row {
                background: #374151;
            }

            .aria-live-region {
                position: absolute;
                left: -10000px;
                width: 1px;
                height: 1px;
                overflow: hidden;
            }
        `;

        const styleElement = document.createElement('style');
        styleElement.id = 'loading-states-styles';
        styleElement.textContent = styles;
        document.head.appendChild(styleElement);
    }

    show(target, options = {}) {
        const config = { ...this.defaultOptions, ...options };
        const loaderId = this.generateId();
        
        if (typeof target === 'string') {
            target = document.getElementById(target) || document.querySelector(target);
        }

        if (!target) {
            console.warn('LoadingStateManager: Target element not found');
            return loaderId;
        }

        const loader = this.createLoader(loaderId, config);
        
        if (config.overlay) {
            document.body.appendChild(loader);
        } else {
            target.style.position = 'relative';
            target.appendChild(loader);
        }

        this.activeLoaders.add(loaderId);
        this.announceToScreenReader(`Loading ${config.text}`);
        
        return loaderId;
    }

    hide(loaderId) {
        const loader = document.getElementById(loaderId);
        if (loader) {
            loader.remove();
            this.activeLoaders.delete(loaderId);
            this.announceToScreenReader('Loading complete');
        }
    }

    hideAll() {
        this.activeLoaders.forEach(id => this.hide(id));
    }

    showButtonLoading(button, text = null) {
        if (typeof button === 'string') {
            button = document.getElementById(button) || document.querySelector(button);
        }
        
        if (!button) return;

        button.classList.add('btn-loading');
        button.disabled = true;
        
        if (text) {
            button.dataset.originalText = button.textContent;
            button.innerHTML = `<span class="btn-text">${text}</span>`;
        }
    }

    hideButtonLoading(button) {
        if (typeof button === 'string') {
            button = document.getElementById(button) || document.querySelector(button);
        }
        
        if (!button) return;

        button.classList.remove('btn-loading');
        button.disabled = false;
        
        if (button.dataset.originalText) {
            button.textContent = button.dataset.originalText;
            delete button.dataset.originalText;
        }
    }

    showSkeletonTable(tableBody, rows = 5, columns = 6) {
        if (typeof tableBody === 'string') {
            tableBody = document.getElementById(tableBody) || document.querySelector(tableBody);
        }

        if (!tableBody) return;

        tableBody.innerHTML = '';
        
        for (let i = 0; i < rows; i++) {
            const tr = document.createElement('tr');
            tr.className = 'loading-table-row';
            
            for (let j = 0; j < columns; j++) {
                const td = document.createElement('td');
                td.className = 'p-2';
                
                const skeleton = document.createElement('div');
                skeleton.className = 'loading-skeleton loading-skeleton-text';
                skeleton.style.width = Math.random() > 0.5 ? '80%' : '60%';
                
                td.appendChild(skeleton);
                tr.appendChild(td);
            }
            
            tableBody.appendChild(tr);
        }
    }

    createLoader(id, config) {
        const loader = document.createElement('div');
        loader.id = id;
        loader.setAttribute('aria-label', config.text);
        loader.setAttribute('role', 'status');

        if (config.overlay) {
            loader.className = 'loading-overlay';
            const container = document.createElement('div');
            container.className = 'loading-container';
            container.appendChild(this.createSpinner(config));
            if (config.text) {
                const text = document.createElement('div');
                text.className = 'loading-text';
                text.textContent = config.text;
                container.appendChild(text);
            }
            loader.appendChild(container);
        } else {
            loader.className = 'loading-inline';
            loader.appendChild(this.createSpinner(config));
            if (config.text) {
                const text = document.createElement('span');
                text.className = 'loading-text';
                text.textContent = config.text;
                loader.appendChild(text);
            }
        }

        return loader;
    }

    createSpinner(config) {
        if (config.type === 'dots') {
            const container = document.createElement('div');
            container.className = 'loading-dots';
            for (let i = 0; i < 3; i++) {
                const dot = document.createElement('div');
                dot.className = 'loading-dot';
                container.appendChild(dot);
            }
            return container;
        } else {
            const spinner = document.createElement('div');
            spinner.className = `loading-spinner loading-spinner-${config.size}`;
            return spinner;
        }
    }

    generateId() {
        return `loader-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }

    announceToScreenReader(message) {
        const region = document.getElementById('loading-aria-live') || this.createAriaLiveRegion();
        region.textContent = message;
    }

    createAriaLiveRegion() {
        const region = document.createElement('div');
        region.id = 'loading-aria-live';
        region.className = 'aria-live-region';
        region.setAttribute('aria-live', 'polite');
        region.setAttribute('aria-atomic', 'true');
        document.body.appendChild(region);
        return region;
    }

    // Convenience methods for common operations
    showTableLoading(tableSelector, message = 'Loading data...') {
        const table = document.querySelector(tableSelector);
        if (!table) return;

        const tbody = table.querySelector('tbody');
        if (tbody) {
            this.showSkeletonTable(tbody);
        }
        
        return this.show(table, { 
            text: message, 
            type: 'spinner',
            position: 'center'
        });
    }

    showFormLoading(formSelector, message = 'Processing...') {
        return this.show(formSelector, {
            text: message,
            overlay: false,
            type: 'spinner'
        });
    }

    showCalculationLoading(message = 'Calculating...') {
        return this.show(document.body, {
            text: message,
            overlay: true,
            type: 'spinner',
            size: 'large'
        });
    }
}

// Create global instance
window.LoadingManager = new LoadingStateManager();

// Export for module use
if (typeof module !== 'undefined' && module.exports) {
    module.exports = LoadingStateManager;
}