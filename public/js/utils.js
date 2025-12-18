// Utility Functions

/**
 * Formats a numerical value as a currency string (e.g., "1,234.56").
 * Handles empty or null values.
 * @param {string|number} value - The value to format.
 * @returns {string} The formatted currency string, or an empty string if input is invalid.
 */
function formatCurrencyInput(value) {
    if (!value || value === '') return '';
    const cleanValue = value.toString().replace(/[^0-9.-]/g, '');
    if (cleanValue === '') return '';
    const numValue = parseFloat(cleanValue);
    if (isNaN(numValue)) return '';
    return numValue.toLocaleString('en-US', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    });
}

/**
 * Removes currency formatting from a string (e.g., "$1,234.56" -> "1234.56").
 * @param {string} value - The formatted currency string.
 * @returns {string} The unformatted numeric string.
 */
function unformatCurrency(value) {
    if (!value || value === '') return '';
    return value.toString().replace(/[^0-9.-]/g, '');
}

/**
 * Adds event listeners to an input field to automatically format its value as currency
 * on blur and unformat on focus.
 * @param {string} inputId - The ID of the input field.
 */
function addCurrencyFormatting(inputId) {
    const input = document.getElementById(inputId);
    if (!input) return;
    const originalOnInput = input.oninput;
    input.addEventListener('blur', function() {
        const unformattedValue = unformatCurrency(this.value);
        if (unformattedValue !== '') {
            this.value = formatCurrencyInput(unformattedValue);
        }
    });
    input.addEventListener('focus', function() {
        const unformattedValue = unformatCurrency(this.value);
        if (unformattedValue !== '') {
            this.value = unformattedValue;
        }
    });
    input.oninput = function(event) {
        const currentValue = this.value;
        const unformattedValue = unformatCurrency(currentValue);
        const actualValue = this.value;
        this.value = unformattedValue;
        if (originalOnInput) {
            originalOnInput.call(this, event);
        }
        this.value = actualValue;
    };
    if (input.value) {
        const unformattedValue = unformatCurrency(input.value);
        if (unformattedValue !== '') {
            input.value = formatCurrencyInput(unformattedValue);
        }
    }
}

/**
 * Formats a Date object or date string into "YYYY-MM-DD" format.
 * @param {Date|string} date - The date to format.
 * @returns {string} The formatted date string.
 */
function formatDateForInput(date) {
    const d = new Date(date);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

/**
 * Removes min and max date constraints from specified date input fields.
 * This allows full flexibility in date selection.
 */
function setMinMaxDatesForFields() {
    const allDateFields = ['coLoanDate', 'ilLoanDate', 'tnLoanDate', 'ohLoanDate', 'payoffDate', 'loanDate', 'datePaid', 'refiDate'];
    allDateFields.forEach(fieldId => {
        const field = document.getElementById(fieldId);
        if (field) {
            field.removeAttribute('min');
            field.removeAttribute('max');
        }
    });
}

/**
 * Generates a unique ID string.
 * @returns {string} A unique ID.
 */
function generateId() {
    return 'id_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
}

/**
 * Formats a number as a currency string with a leading dollar sign.
 * @param {number|string} value - The number to format.
 * @returns {string} The formatted currency string (e.g., "$1,234.50").
 */
function formatCurrency(value) {
    if (value == null || isNaN(parseFloat(value))) return '$0.00';
    const num = parseFloat(value);
    const isNegative = num < 0;
    const absNum = Math.abs(num);
    const formatted = absNum.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return isNegative ? '-$' + formatted : '$' + formatted;
}

/**
 * Formats a number as a percentage string.
 * @param {number|string} value - The number to format (e.g., 0.25 for 25%).
 * @returns {string} The formatted percentage string (e.g., "25.00%").
 */
function formatPercent(value) {
    return (value != null && !isNaN(parseFloat(value))) ? (parseFloat(value) * 100).toFixed(2) + '%' : '0.00%';
}

/**
 * Escapes HTML special characters in a string.
 * @param {string} text - The string to escape.
 * @returns {string} The HTML-escaped string.
 */
function escapeHtml(text) {
    if (text == null) return '';
    const div = document.createElement('div');
    div.textContent = text.toString();
    return div.innerHTML;
}

/**
 * Formats a file size in bytes into a human-readable string (B, KB, MB, GB).
 * @param {number} bytes - The file size in bytes.
 * @returns {string} The human-readable file size string.
 */
function formatFileSize(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * Animates a numeric value in an HTML element from a start to an end value.
 * @param {HTMLElement} element - The HTML element whose textContent will be animated.
 * @param {number} start - The starting numeric value.
 * @param {number} end - The ending numeric value.
 * @param {number} duration - The duration of the animation in milliseconds.
 * @param {string} [format='number'] - The format of the number ('number', 'currency', 'percent').
 */
function animateValue(element, start, end, duration, format = 'number') {
    if (!element) return;
    let startTimestamp = null;
    const step = (timestamp) => {
        if (!startTimestamp) startTimestamp = timestamp;
        const progress = Math.min((timestamp - startTimestamp) / duration, 1);
        const currentValue = Math.floor(progress * (end - start) + start);

        if (format === 'currency') {
            element.textContent = formatCurrency(currentValue);
        } else if (format === 'percent') {
            element.textContent = currentValue.toFixed(2) + '%';
        } else {
            element.textContent = currentValue.toLocaleString();
        }
        element.classList.add('animate-count');

        if (progress < 1) {
            window.requestAnimationFrame(step);
        } else {
            if (format === 'currency') {
                element.textContent = formatCurrency(end);
            } else if (format === 'percent') {
                element.textContent = end.toFixed(2) + '%';
            } else {
                element.textContent = end.toLocaleString();
            }
        }
    };
    window.requestAnimationFrame(step);
}

/**
 * Adds a percentage symbol (%) to an input field on blur and removes it on focus.
 * Also handles Enter key press to format and blur.
 * @param {string} inputId - The ID of the input field.
 */
function addPercentageFormatting(inputId) {
    const input = document.getElementById(inputId);
    if (input) {
        const blurHandler = function() {
            if (this.dataset.skipBlur === 'true') {
                delete this.dataset.skipBlur;
                return;
            }
            let value = this.value.trim();
            if (value !== '') {
                value = value.replace('%', '');
                if (!isNaN(parseFloat(value))) {
                    this.value = value + '%';
                }
            } else {
                this.value = '18'; // Default if empty
            }
        };
        input.addEventListener('blur', blurHandler);
        input.addEventListener('focus', function() {
            this.value = this.value.replace('%', '');
        });
        input.addEventListener('input', function() {
            this.value = this.value.replace('%', '');
        });
        input.addEventListener('keydown', function(event) {
            if (event.key === 'Enter') {
                event.preventDefault();
                const currentValue = this.value.replace('%', '');
                if (currentValue && !isNaN(parseFloat(currentValue))) {
                    this.value = currentValue + '%';
                    this.dataset.skipBlur = 'true';
                    this.blur();
                    if (typeof calculate === 'function') {
                        calculate();
                    }
                }
            }
        });
    }
}

// Helper function to safely parse JSON from a string
function safeJsonParse(str) {
    try {
        return JSON.parse(str);
    } catch (e) {
        return null;
    }
}

// Debounce function to limit the rate at which a function can fire.
function debounce(func, wait, immediate) {
    let timeout;
    return function() {
        const context = this, args = arguments;
        const later = function() {
            timeout = null;
            if (!immediate) func.apply(context, args);
        };
        const callNow = immediate && !timeout;
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
        if (callNow) func.apply(context, args);
    };
}

// ALL_STATES constant, moved from auth.js
const ALL_STATES = {
    'CO': 'Colorado', 'IL': 'Illinois', 'TN': 'Tennessee', 'OH': 'Ohio', 'KY': 'Kentucky',
    'AL': 'Alabama', 'AK': 'Alaska', 'AZ': 'Arizona', 'AR': 'Arkansas',
    'CA': 'California', 'CT': 'Connecticut', 'DE': 'Delaware', 'FL': 'Florida',
    'GA': 'Georgia', 'HI': 'Hawaii', 'ID': 'Idaho', 'IN': 'Indiana',
    'IA': 'Iowa', 'KS': 'Kansas', 'LA': 'Louisiana',
    'ME': 'Maine', 'MD': 'Maryland', 'MA': 'Massachusetts', 'MI': 'Michigan',
    'MN': 'Minnesota', 'MS': 'Mississippi', 'MO': 'Missouri', 'MT': 'Montana',
    'NE': 'Nebraska', 'NV': 'Nevada', 'NH': 'New Hampshire', 'NJ': 'New Jersey',
    'NM': 'New Mexico', 'NY': 'New York', 'NC': 'North Carolina', 'ND': 'North Dakota',
    'OK': 'Oklahoma', 'OR': 'Oregon', 'PA': 'Pennsylvania', 'RI': 'Rhode Island',
    'SC': 'South Carolina', 'SD': 'South Dakota', 'TX': 'Texas', 'UT': 'Utah',
    'VT': 'Vermont', 'VA': 'Virginia', 'WA': 'Washington', 'WV': 'West Virginia',
    'WI': 'Wisconsin', 'WY': 'Wyoming'
};

/**
 * Parses a single line of CSV text, handling quoted fields containing commas.
 * @param {string} line - A single line from a CSV file.
 * @returns {string[]} An array of strings representing the fields in the CSV line.
 */
function parseCSVLine(line) {
    const result = [];
    let currentField = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        if (char === '"') {
            if (inQuotes && i + 1 < line.length && line[i+1] === '"') { // Handle escaped quote ""
                currentField += '"';
                i++; // Skip next quote
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            result.push(currentField);
            currentField = '';
        } else {
            currentField += char;
        }
    }
    result.push(currentField); // Add the last field
    return result.map(field => field.trim());
}


/**
 * Parses CSV text into an array of objects.
 * Assumes the first line contains headers.
 * Uses parseCSVLine to handle complex field values.
 * @param {string} csvText - The full CSV content as a string.
 * @returns {object[]} An array of objects, where each object represents a row.
 */
function parseCSV(csvText) {
    const lines = csvText.split(/\r?\n/).filter(line => line.trim() !== '');
    if (lines.length < 2) return []; // Must have headers and at least one data row

    const headers = parseCSVLine(lines[0]);
    const records = [];

    for (let i = 1; i < lines.length; i++) {
        const values = parseCSVLine(lines[i]);
        if (values.length === headers.length) { // Ensure value count matches header count
            const record = {};
            headers.forEach((header, index) => {
                record[header] = values[index];
            });
            records.push(record);
        } else {
            console.warn(`Skipping CSV line ${i+1} due to mismatched column count. Expected ${headers.length}, got ${values.length}. Line: "${lines[i]}"`);
        }
    }
    return records;
}

// Chart.js Performance Optimizations and Instance Management
const chartInstances = new Map();

/**
 * Creates a new Chart.js chart with performance optimizations or updates an existing one.
 * @param {string} canvasId - The ID of the canvas element.
 * @param {object} config - The Chart.js configuration object.
 * @param {number} [maxDataPoints=100] - Maximum data points before sampling is applied.
 * @returns {Chart|null} The Chart.js instance or null if canvas not found.
 */
function createOptimizedChart(canvasId, config, maxDataPoints = 100) {
    if (chartInstances.has(canvasId)) {
        chartInstances.get(canvasId).destroy();
    }

    if (config.data && config.data.datasets) {
        config.data.datasets.forEach(dataset => {
            if (dataset.data && dataset.data.length > maxDataPoints) {
                const step = Math.ceil(dataset.data.length / maxDataPoints);
                dataset.data = dataset.data.filter((_, index) => index % step === 0);
                if (config.data.labels && config.data.labels.length === dataset.data.length * step ) { // Ensure labels match data
                    config.data.labels = config.data.labels.filter((_, index) => index % step === 0);
                }
            }
        });
    }

    const optimizedConfig = {
        ...config,
        options: {
            ...config.options,
            responsive: true,
            maintainAspectRatio: false,
            animation: {
                duration: config.data?.datasets?.[0]?.data?.length > 50 ? 200 : 800 // Faster for large datasets
            },
            interaction: {
                intersect: false,
                mode: 'index'
            },
            plugins: {
                ...config.options?.plugins,
                legend: {
                    ...config.options?.plugins?.legend,
                    labels: {
                        ...config.options?.plugins?.legend?.labels,
                        usePointStyle: true
                    }
                },
                tooltip: { // Basic tooltip, can be customized per chart
                    ...config.options?.plugins?.tooltip,
                    enabled: true
                }
            },
            elements: {
                ...config.options?.elements,
                point: {
                    ...config.options?.elements?.point,
                    radius: config.data?.datasets?.[0]?.data?.length > 50 ? 1.5 : 3,
                    hoverRadius: config.data?.datasets?.[0]?.data?.length > 50 ? 3.5 : 5
                },
                line: {
                    ...config.options?.elements?.line,
                    borderWidth: config.data?.datasets?.[0]?.data?.length > 100 ? 1.5 : 2
                }
            }
        }
    };

    const canvas = document.getElementById(canvasId);
    if (!canvas) {
        console.error(`Canvas element with ID '${canvasId}' not found.`);
        return null;
    }

    const chart = new Chart(canvas, optimizedConfig);
    chartInstances.set(canvasId, chart);
    return chart;
}

/**
 * Destroys a Chart.js instance associated with a canvas ID.
 * @param {string} canvasId - The ID of the canvas whose chart should be destroyed.
 */
function destroyChart(canvasId) {
    if (chartInstances.has(canvasId)) {
        chartInstances.get(canvasId).destroy();
        chartInstances.delete(canvasId);
    }
}

// updateChartTheme is in ui.js as it directly manipulates Chart.defaults and calls chart.update()
// which can be seen as a UI concern primarily triggered by theme changes.

// Throttle function to limit the execution of a function to once every specified time interval.
function throttle(func, limit) {
    let lastFunc;
    let lastRan;
    return function() {
        const context = this;
        const args = arguments;
        if (!lastRan) {
            func.apply(context, args);
            lastRan = Date.now();
        } else {
            clearTimeout(lastFunc);
            lastFunc = setTimeout(function() {
                if ((Date.now() - lastRan) >= limit) {
                    func.apply(context, args);
                    lastRan = Date.now();
                }
            }, limit - (Date.now() - lastRan));
        }
    };
}
