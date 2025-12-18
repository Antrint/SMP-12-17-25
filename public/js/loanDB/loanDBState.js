// public/js/loanDB/loanDBState.js
// Manages the state for the Loan Database tab.

(function() {
    'use strict';

    window.LoanDBState = {
        searchTerm: '',
        statusFilter: '',
        bulkPayoffDate: new Date().toISOString().split('T')[0], // Default to today
        sortState: {
            column: 'dateAdded', // Default sort column
            direction: 'desc'    // Default sort direction
        },

        // Potentially pagination state if implemented later
        // currentPage: 1,
        // itemsPerPage: 25,

        updateSearchTerm: function(term) {
            this.searchTerm = term.toLowerCase();
        },

        updateStatusFilter: function(status) {
            this.statusFilter = status;
        },

        updateBulkPayoffDate: function(date) {
            this.bulkPayoffDate = date || new Date().toISOString().split('T')[0];
        },

        updateSortState: function(column) {
            if (this.sortState.column === column) {
                this.sortState.direction = this.sortState.direction === 'asc' ? 'desc' : 'asc';
            } else {
                this.sortState.column = column;
                this.sortState.direction = 'asc';
            }
        }
    };

    console.log('loanDBState.js loaded');
})();
