// public/js/admin/dbOptimization.js
// Handles logic for the Database Optimization modal and actions (Admin only).

(function(App, UIUtils, ApiService) {
    'use strict';

    window.DbOptimization = {
        dom: {
            modal: null,
            optionsDiv: null,
            progressDiv: null,
            resultsDiv: null,
            statusMessage: null,
        },

        initialize: function() {
            if (!App.currentUser || App.currentUser.role !== 'admin') return;
            this.cacheDOMElements();
            this.setupEventListeners(); // Event listeners for buttons inside the modal are set when modal is shown
            this.checkScheduledOptimization(); // From original HTML, adapted
        },

        cacheDOMElements: function() {
            this.dom.modal = document.getElementById('databaseOptimizationModal');
            this.dom.optionsDiv = document.getElementById('optimizationOptions');
            this.dom.progressDiv = document.getElementById('optimizationProgress');
            this.dom.resultsDiv = document.getElementById('optimizationResults');
            this.dom.statusMessage = document.getElementById('optimizationStatus');
        },

        setupEventListeners: function() {
            // Main button to open the modal (likely on Database Analysis tab)
            const openModalBtn = document.querySelector('#database-analysis-tab button[onclick^="showDatabaseOptimizationModal"]');
            if(openModalBtn) {
                openModalBtn.onclick = null; // remove inline
                openModalBtn.addEventListener('click', () => this.showModal());
            }

            // Buttons inside the modal (event listeners added when modal is built/shown by showModal)
        },

        showModal: function() {
            if (!this.dom.modal) {
                console.error("Database optimization modal element not found");
                return;
            }
            this.dom.modal.classList.remove('hidden');
            this._resetModalView();

            // Dynamically add event listeners if buttons are recreated or if they are static
            const performanceBtn = this.dom.modal.querySelector('button[onclick^="runDatabaseOptimization(\'performance\')"]');
            if(performanceBtn) { performanceBtn.onclick = null; performanceBtn.addEventListener('click', () => this.runOptimization('performance'));}

            const optimizeBtn = this.dom.modal.querySelector('button[onclick^="runDatabaseOptimization(\'optimize\')"]');
            if(optimizeBtn) { optimizeBtn.onclick = null; optimizeBtn.addEventListener('click', () => this.runOptimization('optimize'));}

            const scheduleBtn = this.dom.modal.querySelector('button[onclick^="runDatabaseOptimization(\'schedule\')"]');
            if(scheduleBtn) { scheduleBtn.onclick = null; scheduleBtn.addEventListener('click', () => this.runOptimization('schedule'));}

            const closeModalBtn = this.dom.modal.querySelector('button[onclick^="closeDatabaseOptimizationModal"]');
            if(closeModalBtn) { closeModalBtn.onclick = null; closeModalBtn.addEventListener('click', () => this.closeModal());}

        },

        closeModal: function() {
            if (this.dom.modal) this.dom.modal.classList.add('hidden');
        },

        _resetModalView: function() {
            if(this.dom.optionsDiv) this.dom.optionsDiv.classList.remove('hidden');
            if(this.dom.progressDiv) this.dom.progressDiv.classList.add('hidden');
            if(this.dom.resultsDiv) {
                this.dom.resultsDiv.classList.add('hidden');
                this.dom.resultsDiv.innerHTML = ''; // Clear previous results
            }
            if(this.dom.statusMessage) this.dom.statusMessage.textContent = 'Processing...';
        },

        runOptimization: async function(type) {
            this._resetModalView();
            if(this.dom.optionsDiv) this.dom.optionsDiv.classList.add('hidden');
            if(this.dom.progressDiv) this.dom.progressDiv.classList.remove('hidden');
            if(this.dom.statusMessage) this.dom.statusMessage.textContent = `Running ${type}...`;

            try {
                let resultData;
                if (type === 'performance') {
                    resultData = await ApiService.getDbPerformance();
                    this._displayPerformanceReport(resultData);
                } else if (type === 'optimize') {
                    resultData = await ApiService.optimizeDb();
                    this._displayOptimizationResult(resultData);
                } else if (type === 'schedule') {
                    this._setupMonthlySchedule(); // This is client-side scheduling
                    return; // No further API call for this client-side version
                }
            } catch (error) {
                this._displayError(error.error || error.message || 'Operation failed.');
            }
        },

        _displayPerformanceReport: function(report) {
            if(this.dom.progressDiv) this.dom.progressDiv.classList.add('hidden');
            if(this.dom.resultsDiv) {
                this.dom.resultsDiv.classList.remove('hidden');
                // Simplified report display
                let html = `<h3 class="font-semibold text-lg mb-3 dark:text-slate-100">📊 Database Performance Report</h3>
                            <p class="dark:text-slate-300">DB Size: ${report.database.estimatedSizeMB} MB</p>
                            <p class="dark:text-slate-300">Fragmentation: ${(report.database.fragmentationRatio * 100).toFixed(2)}%</p>
                            <p class="dark:text-slate-300">Slow Queries: ${report.performance.slowQueries}</p>`;
                if(report.recommendations && report.recommendations.length > 0) {
                    html += `<h4 class="font-medium mt-3 mb-1 dark:text-slate-200">Recommendations:</h4><ul class="list-disc list-inside dark:text-slate-300">`;
                    report.recommendations.forEach(rec => { html += `<li>${rec.message} (Priority: ${rec.priority})</li>`;});
                    html += `</ul>`;
                }
                this.dom.resultsDiv.innerHTML = html;
            }
        },

        _displayOptimizationResult: function(result) {
             if(this.dom.progressDiv) this.dom.progressDiv.classList.add('hidden');
             if(this.dom.resultsDiv) {
                this.dom.resultsDiv.classList.remove('hidden');
                this.dom.resultsDiv.innerHTML = `<h3 class="font-semibold text-lg mb-3 text-green-600 dark:text-green-400">✅ Optimization Complete!</h3>
                                             <p class="dark:text-slate-300">Duration: ${result.duration}ms</p>
                                             <ul class="list-disc list-inside dark:text-slate-300">${result.optimizations.map(opt => `<li>${opt}</li>`).join('')}</ul>`;
             }
        },

        _displayError: function(errorMessage) {
            if(this.dom.progressDiv) this.dom.progressDiv.classList.add('hidden');
            if(this.dom.resultsDiv) {
                this.dom.resultsDiv.classList.remove('hidden');
                this.dom.resultsDiv.innerHTML = `<h3 class="font-semibold text-lg mb-3 text-red-600 dark:text-red-400">❌ Operation Failed</h3>
                                             <p class="dark:text-red-300">${errorMessage}</p>`;
            }
        },

        _setupMonthlySchedule: function() {
            if(this.dom.progressDiv) this.dom.progressDiv.classList.add('hidden');
            if(this.dom.resultsDiv) this.dom.resultsDiv.classList.remove('hidden');

            localStorage.setItem('dbOptimizationSchedule', 'monthly');
            const nextRun = new Date();
            nextRun.setMonth(nextRun.getMonth() + 1);
            nextRun.setDate(1); // First of the month
            localStorage.setItem('dbOptimizationNextRun', nextRun.toISOString());

            this.dom.resultsDiv.innerHTML = `
                <h3 class="font-semibold text-lg mb-3 text-purple-600 dark:text-purple-400">🔄 Monthly Optimization Scheduled</h3>
                <p class="dark:text-slate-300">Next optimization will run around: <strong>${nextRun.toLocaleDateString()}</strong></p>
                <button onclick="DbOptimization.cancelSchedule()" class="mt-3 text-sm text-red-600 dark:text-red-400 hover:underline">Cancel Scheduled Optimization</button>`;

            this.checkScheduledOptimization(); // Update internal state if any
        },

        cancelSchedule: function() { // Make it callable from the button
            localStorage.removeItem('dbOptimizationSchedule');
            localStorage.removeItem('dbOptimizationNextRun');
            UIUtils.showMessage('Monthly optimization schedule cancelled', 'info');
            this._resetModalView(); // Go back to options
            if(this.dom.resultsDiv) { // Also clear the message from results div
                 this.dom.resultsDiv.innerHTML = '<p class="dark:text-slate-300">Schedule cancelled.</p>';
                 setTimeout(() => this._resetModalView(), 2000);
            }
        },

        checkScheduledOptimization: function() {
            const schedule = localStorage.getItem('dbOptimizationSchedule');
            const nextRunStr = localStorage.getItem('dbOptimizationNextRun');

            if (schedule === 'monthly' && nextRunStr) {
                const nextRunDate = new Date(nextRunStr);
                const now = new Date();

                if (now >= nextRunDate) {
                    setTimeout(() => { // Delay to ensure UI is ready
                        UIUtils.showConfirmation('It\'s time for your scheduled monthly database optimization. Run now?', (confirmed) => {
                            if (confirmed) {
                                this.showModal(); // Open the modal
                                this.runOptimization('optimize'); // Run it

                                // Schedule next run
                                const newNextRun = new Date();
                                newNextRun.setMonth(newNextRun.getMonth() + 1);
                                newNextRun.setDate(1);
                                localStorage.setItem('dbOptimizationNextRun', newNextRun.toISOString());
                            } else {
                                // Snooze for a day if user cancels
                                const tomorrow = new Date();
                                tomorrow.setDate(now.getDate() + 1);
                                localStorage.setItem('dbOptimizationNextRun', tomorrow.toISOString());
                                UIUtils.showMessage('Optimization snoozed for 24 hours.', 'info');
                            }
                        });
                    }, 5000); // Wait 5 seconds after page load
                }
            }
        }
    };

    console.log('dbOptimization.js loaded');
})(window.App, window.UIUtils, window.ApiService);
