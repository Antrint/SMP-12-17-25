// Example implementation of pagination for the dashboard
document.addEventListener('DOMContentLoaded', function() {
    let currentFilters = {};
    let currentPage = 1;
    let pageSize = 50;
    
    // Initialize pagination helper
    const paginationHelper = new PaginationHelper('pagination-container', handlePageChange);
    
    // Function to handle page changes
    function handlePageChange(page, newPageSize) {
        currentPage = page;
        if (newPageSize) {
            pageSize = newPageSize;
            currentPage = 1; // Reset to first page when changing page size
        }
        loadLoans();
    }
    
    // Modified loadLoans function to use pagination
    async function loadLoans() {
        try {
            // Build query parameters
            const params = new URLSearchParams({
                ...currentFilters,
                page: currentPage,
                limit: pageSize
            });
            
            const response = await fetch(`/api/loans/paginated?${params}`);
            if (!response.ok) throw new Error('Failed to fetch loans');
            
            const result = await response.json();
            
            // Update table with loan data
            displayLoans(result.data);
            
            // Update pagination controls
            paginationHelper.render(result.pagination);
            
        } catch (error) {
            console.error('Error loading loans:', error);
            showError('Failed to load loans');
        }
    }
    
    // Function to display loans in table
    function displayLoans(loans) {
        const tbody = document.querySelector('#loansTable tbody');
        
        // Show loading skeleton first
        if (window.AnimationUtils) {
            AnimationUtils.showLoadingSkeleton(tbody, 5, 7);
        }
        
        setTimeout(() => {
            tbody.innerHTML = '';
            
            if (loans.length === 0) {
                tbody.innerHTML = '<tr><td colspan="10" class="text-center">No loans found</td></tr>';
                return;
            }
            
            loans.forEach((loan, index) => {
                const row = createLoanRow(loan);
                row.style.animationDelay = `${index * 50}ms`;
                row.classList.add('stagger-animate');
                tbody.appendChild(row);
            });
        }, 300);
    }
    
    // Create loan row (implement based on your table structure)
    function createLoanRow(loan) {
        const tr = document.createElement('tr');
        tr.className = 'table-row-animate loan-row';
        tr.innerHTML = `
            <td>${loan.loanNumber}</td>
            <td>${loan.borrowerName}</td>
            <td>${loan.state}</td>
            <td>$${parseFloat(loan.loanAmount).toFixed(2)}</td>
            <td>${new Date(loan.loanDate).toLocaleDateString()}</td>
            <td>${loan.isPaid ? 'Paid' : 'Active'}</td>
            <td>
                <button class="btn-animate btn btn-sm btn-primary" onclick="viewLoan('${loan.id}')">View</button>
                <button class="btn-animate btn btn-sm btn-secondary" onclick="editLoan('${loan.id}')">Edit</button>
            </td>
        `;
        
        // Add click handler for row selection animation
        tr.addEventListener('click', function() {
            if (window.AnimationUtils) {
                AnimationUtils.animateRowSelection(this);
            }
        });
        
        return tr;
    }
    
    // Add filter handlers
    const filterForm = document.getElementById('filterForm');
    if (filterForm) {
        filterForm.addEventListener('submit', (e) => {
            e.preventDefault();
            currentFilters = {
                state: document.getElementById('stateFilter').value,
                isPaid: document.getElementById('paidFilter').value,
                search: document.getElementById('searchInput').value
            };
            currentPage = 1; // Reset to first page when filtering
            loadLoans();
        });
    }
    
    // Add page size selector
    const pageSizeContainer = document.getElementById('page-size-container');
    if (pageSizeContainer) {
        pageSizeContainer.innerHTML = `
            <div class="page-size-selector">
                <label for="pageSize">Items per page:</label>
                <select id="pageSize" onchange="handlePageSizeChange(this.value)">
                    <option value="25">25</option>
                    <option value="50" selected>50</option>
                    <option value="100">100</option>
                    <option value="200">200</option>
                </select>
            </div>
        `;
    }
    
    // Handle page size changes
    window.handlePageSizeChange = function(newSize) {
        pageSize = parseInt(newSize);
        currentPage = 1;
        loadLoans();
    };
    
    // Initial load
    loadLoans();
});

// Helper function to show errors
function showError(message) {
    if (window.AnimationUtils) {
        AnimationUtils.showMessage(message, 'error', 4000);
    } else {
        const alertDiv = document.createElement('div');
        alertDiv.className = 'alert alert-danger alert-dismissible fade show';
        alertDiv.innerHTML = `
            ${message}
            <button type="button" class="close" data-dismiss="alert" aria-label="Close">
                <span aria-hidden="true">&times;</span>
            </button>
        `;
        document.querySelector('.container').insertBefore(alertDiv, document.querySelector('.container').firstChild);
    }
}