/**
 * UI State Manager Module
 * Handles state-specific UI behavior, field visibility, and form adaptation
 */

// State Configuration
export const ALL_STATES = {
    'CO': 'Colorado',
    'IL': 'Illinois', 
    'TN': 'Tennessee',
    'OH': 'Ohio',
    'KY': 'Kentucky',
    'AL': 'Alabama',
    'AR': 'Arkansas',
    'AZ': 'Arizona',
    'CA': 'California',
    'CT': 'Connecticut',
    'DE': 'Delaware',
    'FL': 'Florida',
    'GA': 'Georgia',
    'IA': 'Iowa',
    'ID': 'Idaho',
    'IN': 'Indiana',
    'KS': 'Kansas',
    'LA': 'Louisiana',
    'MA': 'Massachusetts',
    'MD': 'Maryland',
    'ME': 'Maine',
    'MI': 'Michigan',
    'MN': 'Minnesota',
    'MO': 'Missouri',
    'MS': 'Mississippi',
    'MT': 'Montana',
    'NC': 'North Carolina',
    'ND': 'North Dakota',
    'NE': 'Nebraska',
    'NH': 'New Hampshire',
    'NJ': 'New Jersey',
    'NM': 'New Mexico',
    'NV': 'Nevada',
    'NY': 'New York',
    'OK': 'Oklahoma',
    'OR': 'Oregon',
    'PA': 'Pennsylvania',
    'RI': 'Rhode Island',
    'SC': 'South Carolina',
    'SD': 'South Dakota',
    'TX': 'Texas',
    'UT': 'Utah',
    'VA': 'Virginia',
    'VT': 'Vermont',
    'WA': 'Washington',
    'WI': 'Wisconsin',
    'WV': 'West Virginia',
    'WY': 'Wyoming'
};

export const STATE_DEFAULTS = {
    CO: {
        showAPR: true,
        showDeferredCharges: true,
        supportsMonthlyRate: true,
        additionalChargeLabel: 'Additional Charges',
        periodType: '6-month'
    },
    IL: {
        showAPR: false,
        adminFeeDefault: 75,
        interestRateDefault: 18,
        supportsSimpleInterest: true,
        supportsAnnualCompound: true,
        additionalChargeLabel: 'IL Admin Fee',
        periodType: '6-month'
    },
    TN: {
        showAPR: false,
        interestRateDefault: 18,
        annualFeeRateDefault: 10,
        additionalChargeLabel: 'TN Annual Fee',
        periodType: '6-month'
    },
    OH: {
        showAPR: false,
        processingFeeDefault: 100,
        annualRateDefault: 45,
        additionalChargeLabel: 'OH Processing Fee',
        periodType: 'annual',
        loanAmountLabel: 'Loan Amount (Before Processing Fee)'
    },
    KY: {
        showAPR: false,
        processingFeeDefault: 100,
        annualRateDefault: 45,
        additionalChargeLabel: 'KY Processing Fee',
        periodType: 'annual',
        loanAmountLabel: 'Loan Amount (Before Processing Fee)'
    },
    // States that use IL-like calculation methods
    AZ: {
        showAPR: false,
        adminFeeDefault: 75,
        interestRateDefault: 18,
        supportsSimpleInterest: true,
        supportsAnnualCompound: true,
        additionalChargeLabel: 'Admin Fee',
        periodType: '6-month'
    },
    FL: {
        showAPR: false,
        adminFeeDefault: 75,
        interestRateDefault: 18,
        supportsSimpleInterest: true,
        supportsAnnualCompound: true,
        additionalChargeLabel: 'Admin Fee',
        periodType: '6-month'
    },
    MI: {
        showAPR: false,
        adminFeeDefault: 75,
        interestRateDefault: 18,
        supportsSimpleInterest: true,
        supportsAnnualCompound: true,
        additionalChargeLabel: 'Admin Fee',
        periodType: '6-month'
    },
    MN: {
        showAPR: false,
        adminFeeDefault: 75,
        interestRateDefault: 18,
        supportsSimpleInterest: true,
        supportsAnnualCompound: true,
        additionalChargeLabel: 'Admin Fee',
        periodType: '6-month'
    },
    MO: {
        showAPR: false,
        adminFeeDefault: 75,
        interestRateDefault: 18,
        supportsSimpleInterest: true,
        supportsAnnualCompound: true,
        additionalChargeLabel: 'Admin Fee',
        periodType: '6-month'
    },
    NY: {
        showAPR: false,
        adminFeeDefault: 75,
        interestRateDefault: 18,
        supportsSimpleInterest: true,
        supportsAnnualCompound: true,
        additionalChargeLabel: 'Admin Fee',
        periodType: '6-month'
    },
    TX: {
        showAPR: false,
        adminFeeDefault: 75,
        interestRateDefault: 18,
        supportsSimpleInterest: true,
        supportsAnnualCompound: true,
        additionalChargeLabel: 'Admin Fee',
        periodType: '6-month'
    },
    VA: {
        showAPR: false,
        adminFeeDefault: 75,
        interestRateDefault: 18,
        supportsSimpleInterest: true,
        supportsAnnualCompound: true,
        additionalChargeLabel: 'Admin Fee',
        periodType: '6-month'
    },
    WI: {
        showAPR: false,
        adminFeeDefault: 75,
        interestRateDefault: 18,
        supportsSimpleInterest: true,
        supportsAnnualCompound: true,
        additionalChargeLabel: 'Admin Fee',
        periodType: '6-month'
    }
};

// Utility Functions
function showElement(elementId) {
    const element = document.getElementById(elementId);
    if (element) {
        element.classList.remove('hidden');
        element.style.display = '';
    }
}

function hideElement(elementId) {
    const element = document.getElementById(elementId);
    if (element) {
        element.classList.add('hidden');
        element.style.display = 'none';
    }
}

function updateElementText(elementId, text) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = text;
    }
}

function updateElementValue(elementId, value) {
    const element = document.getElementById(elementId);
    if (element) {
        element.value = value;
    }
}

// Field Visibility Management
export class FieldVisibilityManager {
    static hideAllStateContainers() {
        const stateContainers = ['coFields', 'ilFields', 'tnFields', 'ohFields', 'kyFields', 'otherStateFields'];
        stateContainers.forEach(containerId => hideElement(containerId));
    }

    static showStateContainer(state) {
        this.hideAllStateContainers();
        
        // States that use IL-like calculation methods
        const ilLikeStates = ['IL', 'AZ', 'FL', 'MI', 'MN', 'MO', 'NY', 'TX', 'VA', 'WI'];
        
        switch(state) {
            case 'CO':
                showElement('coFields');
                break;
            case 'TN':
                showElement('tnFields');
                break;
            case 'OH':
                showElement('ohFields');
                break;
            case 'KY':
                showElement('kyFields');
                break;
            default:
                if (ilLikeStates.includes(state)) {
                    showElement('ilFields');
                    this.updateILLikeStateLabels(state);
                } else {
                    showElement('otherStateFields');
                    this.updateOtherStateLabels(state);
                }
                break;
        }
    }

    static updateILLikeStateLabels(state) {
        const stateName = ALL_STATES[state] || state;
        // Update IL field labels to reflect the specific state
        updateElementText('ilLoanDetailsTitle', `${stateName} Loan Details`);
        updateElementText('ilInterestRateLabel', `${stateName} Interest Rate (%)`);
        updateElementText('ilAdminFeeLabel', `${stateName} Admin Fee`);
        updateElementText('ilAdditionalChargeLabel', `${stateName} Additional Charges`);
    }

    static updateOtherStateLabels(state) {
        const stateName = ALL_STATES[state] || state;
        updateElementText('otherStateTitle', `${stateName} Loan Details`);
        updateElementText('otherInterestRateLabel', `${stateName} Interest Rate (%)`);
    }

    static toggleAPRVisibility(state) {
        const aprElements = ['aprDisplay', 'monthlyRateDisplay', 'dailyRateDisplay'];
        const shouldShow = STATE_DEFAULTS[state]?.showAPR || false;
        
        aprElements.forEach(elementId => {
            if (shouldShow) {
                showElement(elementId);
            } else {
                hideElement(elementId);
            }
        });
    }
}

// State-Specific Field Toggles
export class StateFieldToggles {
    static toggleILAdminFeeAmount() {
        const checkbox = document.getElementById('useILAdminFee');
        const amountField = document.getElementById('ilAdminFeeAmountGroup');
        const state = document.getElementById('loanState')?.value;
        
        // States that support IL-like admin fees
        const ilLikeStates = ['IL', 'AZ', 'FL', 'MI', 'MN', 'MO', 'NY', 'TX', 'VA', 'WI'];
        
        if (checkbox && amountField) {
            if (checkbox.checked && ilLikeStates.includes(state)) {
                showElement('ilAdminFeeAmountGroup');
                
                // Set default value if empty
                const amountInput = document.getElementById('ilAdminFee');
                if (amountInput && !amountInput.value) {
                    const stateDefaults = STATE_DEFAULTS[state] || STATE_DEFAULTS.IL;
                    amountInput.value = stateDefaults.adminFeeDefault;
                }
            } else {
                hideElement('ilAdminFeeAmountGroup');
            }
        }
    }

    static toggleTNAnnualFeeRate() {
        const checkbox = document.getElementById('useTNAnnualFee');
        const rateField = document.getElementById('tnAnnualFeeRateGroup');
        
        if (checkbox && rateField) {
            if (checkbox.checked) {
                showElement('tnAnnualFeeRateGroup');
                
                // Set default value if empty
                const rateInput = document.getElementById('tnAnnualFeeRate');
                if (rateInput && !rateInput.value) {
                    rateInput.value = STATE_DEFAULTS.TN.annualFeeRateDefault;
                }
            } else {
                hideElement('tnAnnualFeeRateGroup');
            }
        }
    }

    static toggleOHProcessingFeeAmount() {
        const checkbox = document.getElementById('useOHProcessingFee');
        const amountField = document.getElementById('ohProcessingFeeAmountGroup');
        
        if (checkbox && amountField) {
            if (checkbox.checked) {
                showElement('ohProcessingFeeAmountGroup');
                
                // Set default value if empty
                const amountInput = document.getElementById('ohProcessingFee');
                if (amountInput && !amountInput.value) {
                    amountInput.value = STATE_DEFAULTS.OH.processingFeeDefault;
                }
            } else {
                hideElement('ohProcessingFeeAmountGroup');
            }
        }
    }

    static toggleKYProcessingFeeAmount() {
        const checkbox = document.getElementById('useKYProcessingFee');
        const amountField = document.getElementById('kyProcessingFeeAmountGroup');
        
        if (checkbox && amountField) {
            if (checkbox.checked) {
                showElement('kyProcessingFeeAmountGroup');
                
                // Set default value if empty
                const amountInput = document.getElementById('kyProcessingFee');
                if (amountInput && !amountInput.value) {
                    amountInput.value = STATE_DEFAULTS.KY.processingFeeDefault;
                }
            } else {
                hideElement('kyProcessingFeeAmountGroup');
            }
        }
    }

    static toggleILSimpleInterest() {
        const checkbox = document.getElementById('useILSimpleInterest');
        const rateField = document.getElementById('ilSimpleInterestRateGroup');
        const annualCompoundCheckbox = document.getElementById('useILAnnualCompound');
        
        if (checkbox && rateField) {
            if (checkbox.checked) {
                showElement('ilSimpleInterestRateGroup');
                
                // Uncheck annual compound (mutually exclusive)
                if (annualCompoundCheckbox) {
                    annualCompoundCheckbox.checked = false;
                    this.toggleILAnnualCompound();
                }
                
                // Set default value if empty
                const rateInput = document.getElementById('ilSimpleInterestRate');
                if (rateInput && !rateInput.value) {
                    rateInput.value = '36';
                }
            } else {
                hideElement('ilSimpleInterestRateGroup');
            }
        }
    }

    static toggleILAnnualCompound() {
        const checkbox = document.getElementById('useILAnnualCompound');
        const rateField = document.getElementById('ilAnnualCompoundRateGroup');
        const simpleInterestCheckbox = document.getElementById('useILSimpleInterest');
        
        if (checkbox && rateField) {
            if (checkbox.checked) {
                showElement('ilAnnualCompoundRateGroup');
                
                // Uncheck simple interest (mutually exclusive)
                if (simpleInterestCheckbox) {
                    simpleInterestCheckbox.checked = false;
                    this.toggleILSimpleInterest();
                }
                
                // Set default value if empty
                const rateInput = document.getElementById('ilAnnualCompoundRate');
                if (rateInput && !rateInput.value) {
                    rateInput.value = '36';
                }
            } else {
                hideElement('ilAnnualCompoundRateGroup');
            }
        }
    }

    static toggleOHStyleCalc() {
        const checkbox = document.getElementById('useOHStyleCalc');
        const processingFeeGroup = document.getElementById('otherStateProcessingFeeGroup');
        
        if (checkbox && processingFeeGroup) {
            if (checkbox.checked) {
                showElement('otherStateProcessingFeeGroup');
            } else {
                hideElement('otherStateProcessingFeeGroup');
            }
        }
    }

    static toggleOtherStateProcessingFee() {
        const checkbox = document.getElementById('useOtherStateProcessingFee');
        const amountField = document.getElementById('otherStateProcessingFeeAmountGroup');
        
        if (checkbox && amountField) {
            if (checkbox.checked) {
                showElement('otherStateProcessingFeeAmountGroup');
                
                // Set default value if empty
                const amountInput = document.getElementById('otherStateProcessingFee');
                if (amountInput && !amountInput.value) {
                    amountInput.value = '100';
                }
            } else {
                hideElement('otherStateProcessingFeeAmountGroup');
            }
        }
    }
}

// Data Synchronization
export class DataSynchronizer {
    static syncLoanDate(targetState) {
        const sourceFields = ['loanDate', 'coLoanDate', 'ilLoanDate', 'tnLoanDate', 'ohLoanDate', 'kyLoanDate'];
        const targetField = this.getStateSpecificFieldId('loanDate', targetState);
        
        // Find the first non-empty date value
        let dateValue = '';
        for (const fieldId of sourceFields) {
            const field = document.getElementById(fieldId);
            if (field && field.value.trim()) {
                dateValue = field.value;
                break;
            }
        }
        
        // Set the target field value
        if (targetField) {
            updateElementValue(targetField, dateValue);
        }
    }

    static syncLoanAmount(targetState) {
        const sourceFields = ['loanAmount', 'coLoanAmount', 'ilLoanAmount', 'tnLoanAmount', 'ohLoanAmount', 'kyLoanAmount'];
        const targetField = this.getStateSpecificFieldId('loanAmount', targetState);
        
        // Find the first non-empty amount value
        let amountValue = '';
        for (const fieldId of sourceFields) {
            const field = document.getElementById(fieldId);
            if (field && field.value.trim()) {
                amountValue = field.value;
                break;
            }
        }
        
        // Set the target field value
        if (targetField) {
            updateElementValue(targetField, amountValue);
        }
    }

    static getStateSpecificFieldId(baseFieldName, state) {
        switch(state) {
            case 'CO': return `co${baseFieldName.charAt(0).toUpperCase() + baseFieldName.slice(1)}`;
            case 'IL': return `il${baseFieldName.charAt(0).toUpperCase() + baseFieldName.slice(1)}`;
            case 'TN': return `tn${baseFieldName.charAt(0).toUpperCase() + baseFieldName.slice(1)}`;
            case 'OH': return `oh${baseFieldName.charAt(0).toUpperCase() + baseFieldName.slice(1)}`;
            case 'KY': return `ky${baseFieldName.charAt(0).toUpperCase() + baseFieldName.slice(1)}`;
            default: return baseFieldName;
        }
    }
}

// Label and Display Updates
export class LabelManager {
    static updateLoanAmountLabel(state) {
        const defaults = STATE_DEFAULTS[state];
        if (defaults && defaults.loanAmountLabel) {
            const labelElements = [
                'loanAmountLabel',
                'coLoanAmountLabel', 
                'ilLoanAmountLabel',
                'tnLoanAmountLabel',
                'ohLoanAmountLabel',
                'kyLoanAmountLabel'
            ];
            
            labelElements.forEach(labelId => {
                updateElementText(labelId, defaults.loanAmountLabel);
            });
        }
    }

    static updateChartLabels(state) {
        const stateName = ALL_STATES[state] || state;
        const defaults = STATE_DEFAULTS[state] || {};
        
        // Update chart titles if they exist
        updateElementText('payoffChartTitle', `${stateName} Loan Payoff Analysis`);
        updateElementText('periodChartTitle', `${defaults.periodType || '6-month'} Period Breakdown`);
    }

    static updateAdditionalChargeLabels(state) {
        const defaults = STATE_DEFAULTS[state];
        if (defaults && defaults.additionalChargeLabel) {
            updateElementText('additionalChargeLabel', defaults.additionalChargeLabel);
        }
    }
}

// Status Indicators
export class StatusIndicatorManager {
    static updateLoanStatusIndicators() {
        const state = document.getElementById('loanState')?.value || 'CO';
        const isPaid = document.getElementById('isPaid')?.checked || false;
        const isRefinanced = document.getElementById('isRefinanced')?.checked || false;
        const isDefaulted = document.getElementById('isDefaulted')?.checked || false;
        
        // Update status display for all state containers
        const statusContainers = ['coStatus', 'ilStatus', 'tnStatus', 'ohStatus', 'kyStatus', 'otherStateStatus'];
        
        statusContainers.forEach(containerId => {
            const container = document.getElementById(containerId);
            if (container) {
                let statusText = 'Active';
                let statusClass = 'text-blue-600';
                
                if (isPaid) {
                    statusText = 'Paid';
                    statusClass = 'text-green-600';
                } else if (isRefinanced) {
                    statusText = 'Refinanced';
                    statusClass = 'text-orange-600';
                } else if (isDefaulted) {
                    statusText = 'Defaulted';
                    statusClass = 'text-red-600';
                }
                
                container.textContent = statusText;
                container.className = `font-semibold ${statusClass}`;
            }
        });
    }
}

// Main State Manager
export class UIStateManager {
    static currentState = 'CO';

    static initialize() {
        this.attachEventHandlers();
        this.toggleStateSpecificFields();
    }

    static attachEventHandlers() {
        // Main state dropdown
        const stateDropdown = document.getElementById('loanState');
        if (stateDropdown) {
            stateDropdown.addEventListener('change', () => {
                this.toggleStateSpecificFields();
            });
        }

        // State-specific field toggles
        const toggleHandlers = {
            'useILAdminFee': () => StateFieldToggles.toggleILAdminFeeAmount(),
            'useTNAnnualFee': () => StateFieldToggles.toggleTNAnnualFeeRate(),
            'useOHProcessingFee': () => StateFieldToggles.toggleOHProcessingFeeAmount(),
            'useKYProcessingFee': () => StateFieldToggles.toggleKYProcessingFeeAmount(),
            'useILSimpleInterest': () => StateFieldToggles.toggleILSimpleInterest(),
            'useILAnnualCompound': () => StateFieldToggles.toggleILAnnualCompound(),
            'useOHStyleCalc': () => StateFieldToggles.toggleOHStyleCalc(),
            'useOtherStateProcessingFee': () => StateFieldToggles.toggleOtherStateProcessingFee()
        };

        Object.entries(toggleHandlers).forEach(([elementId, handler]) => {
            const element = document.getElementById(elementId);
            if (element) {
                element.addEventListener('change', handler);
            }
        });

        // Status indicators
        const statusCheckboxes = ['isPaid', 'isRefinanced', 'isDefaulted'];
        statusCheckboxes.forEach(checkboxId => {
            const checkbox = document.getElementById(checkboxId);
            if (checkbox) {
                checkbox.addEventListener('change', () => {
                    StatusIndicatorManager.updateLoanStatusIndicators();
                });
            }
        });
    }

    static toggleStateSpecificFields() {
        const state = document.getElementById('loanState')?.value || 'CO';
        this.currentState = state;

        // Update field visibility
        FieldVisibilityManager.showStateContainer(state);
        FieldVisibilityManager.toggleAPRVisibility(state);

        // Sync data across state fields
        DataSynchronizer.syncLoanDate(state);
        DataSynchronizer.syncLoanAmount(state);

        // Update labels and displays
        LabelManager.updateLoanAmountLabel(state);
        LabelManager.updateChartLabels(state);
        LabelManager.updateAdditionalChargeLabels(state);

        // Update status indicators
        StatusIndicatorManager.updateLoanStatusIndicators();

        // Set default values for new loans
        this.setStateDefaults(state);

        // Trigger calculation and validation updates
        this.triggerUpdates();
    }

    static setStateDefaults(state) {
        const defaults = STATE_DEFAULTS[state];
        if (!defaults) return;

        // Set default values if fields are empty
        if (defaults.interestRateDefault) {
            const rateField = document.getElementById(this.getStateRateFieldId(state));
            if (rateField && !rateField.value) {
                rateField.value = defaults.interestRateDefault;
            }
        }

        // IL-like states that support admin fees
        const ilLikeStates = ['IL', 'AZ', 'FL', 'MI', 'MN', 'MO', 'NY', 'TX', 'VA', 'WI'];
        if (defaults.adminFeeDefault && ilLikeStates.includes(state)) {
            const adminFeeField = document.getElementById('ilAdminFee');
            if (adminFeeField && !adminFeeField.value) {
                adminFeeField.value = defaults.adminFeeDefault;
            }
        }
    }

    static getStateRateFieldId(state) {
        // IL-like states use the IL interest rate field
        const ilLikeStates = ['IL', 'AZ', 'FL', 'MI', 'MN', 'MO', 'NY', 'TX', 'VA', 'WI'];
        
        switch(state) {
            case 'TN': return 'tnInterestRate';
            case 'OH': return 'ohAnnualInterestRate';
            case 'KY': return 'kyAnnualInterestRate';
            default:
                if (ilLikeStates.includes(state)) {
                    return 'ilInterestRate';
                } else {
                    return 'otherStateInterestRate';
                }
        }
    }

    static triggerUpdates() {
        // Trigger calculation update if calculate function exists
        if (typeof window.calculate === 'function') {
            window.calculate();
        }

        // Trigger form eligibility check if function exists
        if (typeof window.checkFormEligibility === 'function') {
            window.checkFormEligibility();
        }
    }

    static getCurrentState() {
        return this.currentState;
    }

    static populateStateDropdown(allowedStates) {
        const dropdown = document.getElementById('loanState');
        if (!dropdown || !allowedStates) return;

        const currentValue = dropdown.value;
        dropdown.innerHTML = '';

        allowedStates.forEach(stateCode => {
            const option = document.createElement('option');
            option.value = stateCode;
            option.textContent = `${stateCode} - ${ALL_STATES[stateCode] || stateCode}`;
            dropdown.appendChild(option);
        });

        // Restore previous selection if still available
        if (allowedStates.includes(currentValue)) {
            dropdown.value = currentValue;
        } else if (allowedStates.length > 0) {
            dropdown.value = allowedStates[0];
        }

        this.toggleStateSpecificFields();
    }
}

// Export individual managers for fine-grained control
export default {
    UIStateManager,
    FieldVisibilityManager,
    StateFieldToggles,
    DataSynchronizer,
    LabelManager,
    StatusIndicatorManager,
    ALL_STATES,
    STATE_DEFAULTS
};