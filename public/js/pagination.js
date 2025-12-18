class PaginationHelper {
    constructor(containerId, onPageChange) {
        this.container = document.getElementById(containerId);
        this.onPageChange = onPageChange;
        this.currentPage = 1;
        this.totalPages = 1;
    }

    render(pagination) {
        this.currentPage = pagination.page;
        this.totalPages = pagination.totalPages;
        
        this.container.innerHTML = '';
        
        if (this.totalPages <= 1) return;
        
        const nav = document.createElement('nav');
        nav.className = 'pagination-nav';
        nav.setAttribute('aria-label', 'Pagination');
        
        const ul = document.createElement('ul');
        ul.className = 'pagination';
        
        // Previous button
        const prevLi = document.createElement('li');
        prevLi.className = `page-item ${!pagination.hasPrevPage ? 'disabled' : ''}`;
        const prevLink = document.createElement('a');
        prevLink.className = 'page-link';
        prevLink.href = '#';
        prevLink.textContent = 'Previous';
        prevLink.onclick = (e) => {
            e.preventDefault();
            if (pagination.hasPrevPage) {
                this.onPageChange(this.currentPage - 1);
            }
        };
        prevLi.appendChild(prevLink);
        ul.appendChild(prevLi);
        
        // Page numbers
        const pageNumbers = this.getPageNumbers();
        pageNumbers.forEach(pageNum => {
            if (pageNum === '...') {
                const li = document.createElement('li');
                li.className = 'page-item disabled';
                const span = document.createElement('span');
                span.className = 'page-link';
                span.textContent = '...';
                li.appendChild(span);
                ul.appendChild(li);
            } else {
                const li = document.createElement('li');
                li.className = `page-item ${pageNum === this.currentPage ? 'active' : ''}`;
                const link = document.createElement('a');
                link.className = 'page-link';
                link.href = '#';
                link.textContent = pageNum;
                link.onclick = (e) => {
                    e.preventDefault();
                    if (pageNum !== this.currentPage) {
                        this.onPageChange(pageNum);
                    }
                };
                li.appendChild(link);
                ul.appendChild(li);
            }
        });
        
        // Next button
        const nextLi = document.createElement('li');
        nextLi.className = `page-item ${!pagination.hasNextPage ? 'disabled' : ''}`;
        const nextLink = document.createElement('a');
        nextLink.className = 'page-link';
        nextLink.href = '#';
        nextLink.textContent = 'Next';
        nextLink.onclick = (e) => {
            e.preventDefault();
            if (pagination.hasNextPage) {
                this.onPageChange(this.currentPage + 1);
            }
        };
        nextLi.appendChild(nextLink);
        ul.appendChild(nextLi);
        
        nav.appendChild(ul);
        
        // Add summary
        const summary = document.createElement('div');
        summary.className = 'pagination-summary';
        const start = (pagination.page - 1) * pagination.limit + 1;
        const end = Math.min(pagination.page * pagination.limit, pagination.total);
        summary.textContent = `Showing ${start} to ${end} of ${pagination.total} results`;
        
        this.container.appendChild(summary);
        this.container.appendChild(nav);
    }
    
    getPageNumbers() {
        const delta = 2;
        const range = [];
        const rangeWithDots = [];
        let l;

        for (let i = 1; i <= this.totalPages; i++) {
            if (i === 1 || i === this.totalPages || 
                (i >= this.currentPage - delta && i <= this.currentPage + delta)) {
                range.push(i);
            }
        }

        range.forEach(i => {
            if (l) {
                if (i - l === 2) {
                    rangeWithDots.push(l + 1);
                } else if (i - l !== 1) {
                    rangeWithDots.push('...');
                }
            }
            rangeWithDots.push(i);
            l = i;
        });

        return rangeWithDots;
    }
    
    updatePageSize(newSize) {
        this.onPageChange(1, newSize);
    }
}

// CSS for pagination
const paginationStyles = `
<style>
.pagination-nav {
    margin-top: 20px;
}

.pagination {
    display: flex;
    list-style: none;
    padding: 0;
    margin: 10px 0;
    gap: 5px;
}

.page-item {
    display: inline-block;
}

.page-link {
    display: block;
    padding: 8px 12px;
    text-decoration: none;
    background-color: #f8f9fa;
    border: 1px solid #dee2e6;
    color: #007bff;
    border-radius: 4px;
    transition: all 0.2s;
}

.page-link:hover {
    background-color: #e9ecef;
    border-color: #dee2e6;
}

.page-item.active .page-link {
    background-color: #007bff;
    border-color: #007bff;
    color: white;
}

.page-item.disabled .page-link {
    color: #6c757d;
    pointer-events: none;
    cursor: not-allowed;
    background-color: #fff;
    border-color: #dee2e6;
}

.pagination-summary {
    color: #6c757d;
    font-size: 14px;
    margin-bottom: 10px;
}

.page-size-selector {
    margin: 10px 0;
}

.page-size-selector label {
    margin-right: 10px;
}

.page-size-selector select {
    padding: 5px 10px;
    border-radius: 4px;
    border: 1px solid #ced4da;
}
</style>
`;

// Add styles to document if not already present
if (!document.getElementById('pagination-styles')) {
    const styleElement = document.createElement('div');
    styleElement.id = 'pagination-styles';
    styleElement.innerHTML = paginationStyles;
    document.head.appendChild(styleElement.firstChild);
}