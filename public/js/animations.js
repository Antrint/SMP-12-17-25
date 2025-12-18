// Animation utilities for SMP Database

class AnimationUtils {
    // Animate number counters
    static animateCounter(element, start, end, duration = 1500) {
        if (!element) return;
        
        const startTime = performance.now();
        const startValue = parseFloat(start) || 0;
        const endValue = parseFloat(end) || 0;
        const difference = endValue - startValue;
        
        function updateCounter(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            
            // Use easing function for smooth animation
            const easeOutCubic = 1 - Math.pow(1 - progress, 3);
            const currentValue = startValue + (difference * easeOutCubic);
            
            // Format numbers appropriately
            if (endValue > 1000) {
                element.textContent = new Intl.NumberFormat('en-US').format(Math.round(currentValue));
            } else {
                element.textContent = currentValue.toFixed(2);
            }
            
            if (progress < 1) {
                requestAnimationFrame(updateCounter);
            } else {
                // Ensure final value is exact
                if (endValue > 1000) {
                    element.textContent = new Intl.NumberFormat('en-US').format(endValue);
                } else {
                    element.textContent = endValue.toFixed(2);
                }
                element.classList.add('counter-animate');
            }
        }
        
        requestAnimationFrame(updateCounter);
    }
    
    // Animate currency values
    static animateCurrency(element, start, end, duration = 1500) {
        if (!element) return;
        
        const startTime = performance.now();
        const startValue = parseFloat(start) || 0;
        const endValue = parseFloat(end) || 0;
        const difference = endValue - startValue;
        
        function updateCurrency(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            
            const easeOutCubic = 1 - Math.pow(1 - progress, 3);
            const currentValue = startValue + (difference * easeOutCubic);
            
            element.textContent = new Intl.NumberFormat('en-US', {
                style: 'currency',
                currency: 'USD'
            }).format(currentValue);
            
            if (progress < 1) {
                requestAnimationFrame(updateCurrency);
            } else {
                element.textContent = new Intl.NumberFormat('en-US', {
                    style: 'currency',
                    currency: 'USD'
                }).format(endValue);
                element.classList.add('counter-animate');
            }
        }
        
        requestAnimationFrame(updateCurrency);
    }
    
    // Add stagger animation to list items
    static staggerList(selector, delay = 100) {
        const items = document.querySelectorAll(selector);
        items.forEach((item, index) => {
            item.style.animationDelay = `${index * delay}ms`;
            item.classList.add('stagger-animate');
        });
    }
    
    // Show message with animation
    static showMessage(message, type = 'success', duration = 3000) {
        const messageArea = document.querySelector('.message-area') || this.createMessageArea();
        
        messageArea.textContent = message;
        messageArea.className = `message-area message-slide-in ${type}`;
        messageArea.style.display = 'block';
        
        setTimeout(() => {
            messageArea.classList.remove('message-slide-in');
            messageArea.classList.add('message-slide-out');
            
            setTimeout(() => {
                messageArea.style.display = 'none';
                messageArea.classList.remove('message-slide-out');
            }, 300);
        }, duration);
    }
    
    // Create message area if it doesn't exist
    static createMessageArea() {
        const messageArea = document.createElement('div');
        messageArea.className = 'message-area';
        document.body.appendChild(messageArea);
        return messageArea;
    }
    
    // Animate table row selection
    static animateRowSelection(row) {
        if (!row) return;
        
        row.classList.add('table-row-selected');
        setTimeout(() => {
            row.classList.remove('table-row-selected');
        }, 300);
    }
    
    // Smooth scroll to element
    static smoothScrollTo(element, offset = 0) {
        if (!element) return;
        
        const elementPosition = element.getBoundingClientRect().top + window.pageYOffset;
        const offsetPosition = elementPosition - offset;
        
        window.scrollTo({
            top: offsetPosition,
            behavior: 'smooth'
        });
    }
    
    // Add page transition animation
    static addPageTransition(element) {
        if (!element) return;
        
        element.classList.add('page-enter');
        setTimeout(() => {
            element.classList.remove('page-enter');
        }, 400);
    }
    
    // Loading skeleton for tables
    static showLoadingSkeleton(container, rows = 5, cols = 4) {
        if (!container) return;
        
        const skeletonHTML = Array(rows).fill().map(() => {
            const cells = Array(cols).fill().map(() => 
                '<td class="px-4 py-2"><div class="skeleton h-4 rounded"></div></td>'
            ).join('');
            return `<tr>${cells}</tr>`;
        }).join('');
        
        container.innerHTML = `<tbody>${skeletonHTML}</tbody>`;
    }
    
    // Remove loading skeleton
    static hideLoadingSkeleton(container) {
        if (!container) return;
        
        const skeletons = container.querySelectorAll('.skeleton');
        skeletons.forEach(skeleton => {
            skeleton.classList.add('fade-out');
        });
        
        setTimeout(() => {
            container.innerHTML = '';
        }, 200);
    }
    
    // Animate progress bar
    static animateProgress(progressBar, targetWidth, duration = 1000) {
        if (!progressBar) return;
        
        progressBar.style.width = '0%';
        progressBar.classList.add('progress-animate');
        
        setTimeout(() => {
            progressBar.style.width = targetWidth + '%';
        }, 50);
    }
    
    // Add tooltip with animation
    static showTooltip(element, text, position = 'top') {
        if (!element || !text) return;
        
        const tooltip = document.createElement('div');
        tooltip.className = `tooltip-animate absolute z-50 px-3 py-2 text-sm bg-gray-900 text-white rounded shadow-lg`;
        tooltip.textContent = text;
        
        document.body.appendChild(tooltip);
        
        const rect = element.getBoundingClientRect();
        const tooltipRect = tooltip.getBoundingClientRect();
        
        let top, left;
        
        switch(position) {
            case 'top':
                top = rect.top - tooltipRect.height - 8;
                left = rect.left + (rect.width - tooltipRect.width) / 2;
                break;
            case 'bottom':
                top = rect.bottom + 8;
                left = rect.left + (rect.width - tooltipRect.width) / 2;
                break;
            case 'left':
                top = rect.top + (rect.height - tooltipRect.height) / 2;
                left = rect.left - tooltipRect.width - 8;
                break;
            case 'right':
                top = rect.top + (rect.height - tooltipRect.height) / 2;
                left = rect.right + 8;
                break;
        }
        
        tooltip.style.top = top + window.scrollY + 'px';
        tooltip.style.left = left + window.scrollX + 'px';
        tooltip.classList.add('show');
        
        return tooltip;
    }
    
    // Hide tooltip
    static hideTooltip(tooltip) {
        if (!tooltip) return;
        
        tooltip.classList.remove('show');
        setTimeout(() => {
            if (tooltip.parentNode) {
                tooltip.parentNode.removeChild(tooltip);
            }
        }, 200);
    }
}

// Initialize animations when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Add animation classes to existing elements
    const buttons = document.querySelectorAll('button:not(.no-animate)');
    buttons.forEach(button => {
        if (!button.classList.contains('btn-animate')) {
            button.classList.add('btn-animate');
        }
    });
    
    const inputs = document.querySelectorAll('input:not(.no-animate), textarea:not(.no-animate)');
    inputs.forEach(input => {
        if (!input.classList.contains('input-animate')) {
            input.classList.add('input-animate');
        }
    });
    
    const cards = document.querySelectorAll('.stat-card, .card');
    cards.forEach(card => {
        if (!card.classList.contains('card-animate')) {
            card.classList.add('card-animate');
        }
    });
    
    const tableRows = document.querySelectorAll('tbody tr');
    tableRows.forEach(row => {
        if (!row.classList.contains('table-row-animate')) {
            row.classList.add('table-row-animate');
        }
    });
    
    // Add page transition to main content
    const mainContent = document.querySelector('main, .main-content, body > div');
    if (mainContent) {
        AnimationUtils.addPageTransition(mainContent);
    }
});

// Export for use in other scripts
window.AnimationUtils = AnimationUtils;