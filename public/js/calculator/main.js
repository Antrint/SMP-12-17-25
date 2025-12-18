// Main Calculator Logic - DOM interactions, form handling, and primary calculation invocation
console.log('DEBUG: main.js loaded with debug code - version 2024-09-24c - TX FIX ACTIVE');

/**
 * Initializes default dates for various date input fields in the loan form.
 * Sets loan date, payoff date, date paid, and refinance date to today.
 * Also removes min/max constraints from these fields.
 */
function initializeDefaultDates() {
    const today = new Date().toISOString().split('T')[0];
    const dateFields = ['loanDate', 'payoffDate', 'datePaid', 'refiDate',
                        'coLoanDate', 'ilLoanDate', 'tnLoanDate', 'ohLoanDate', 'kyLoanDate', // Added KY
                        'defaultDate']; // Added defaultDate
    dateFields.forEach(id => {
        const field = document.getElementById(id);
        if (field) field.value = today;
    });
    if (typeof setMinMaxDatesForFields === 'function') setMinMaxDatesForFields(); // Ensure this util function is available
}

/**
 * Synchronizes the main hidden loanDate field with the date from a state-specific loan date field.
 * Also updates other state-specific date fields to match.
 * @param {string} state - The two-letter code of the state whose date field was changed (e.g., 'co', 'il').
 */
function syncLoanDate(state) {
    const dateValue = document.getElementById(state + 'LoanDate')?.value;
    if (dateValue === undefined) return;

    const mainLoanDateEl = document.getElementById('loanDate');
    if (mainLoanDateEl) mainLoanDateEl.value = dateValue;

    ['co', 'il', 'tn', 'oh', 'ky'].forEach(s => {
        if (s !== state) {
            const otherStateDateEl = document.getElementById(s + 'LoanDate');
            if (otherStateDateEl) otherStateDateEl.value = dateValue;
        }
    });
}

/**
 * Synchronizes the main hidden loanAmount field with the amount from a state-specific loan amount field.
 * Also updates other state-specific amount fields to match.
 * @param {string} state - The two-letter code of the state whose amount field was changed.
 */
function syncLoanAmount(state) {
    const sourceField = document.getElementById(state + 'LoanAmount');
    if (!sourceField) return;

    const amountValue = sourceField.value; // This is the formatted value
    const unformattedAmount = typeof unformatCurrency === 'function' ? unformatCurrency(amountValue) : amountValue;


    const mainLoanAmountEl = document.getElementById('loanAmount');
    if (mainLoanAmountEl) mainLoanAmountEl.value = unformattedAmount; // Store unformatted in hidden field

    ['co', 'il', 'tn', 'oh', 'ky'].forEach(s => {
        if (s !== state) {
            const otherStateAmountEl = document.getElementById(s + 'LoanAmount');
            if (otherStateAmountEl) otherStateAmountEl.value = amountValue; // Keep formatted for display in other visible fields
        }
    });

    // Trigger validation after sync to ensure UI updates (e.g., refinance button)
    if (typeof checkFormEligibility === 'function') setTimeout(() => checkFormEligibility(), 0);
}


/**
 * Toggles the visibility of state-specific form field sections based on the selected loanState.
 * Adjusts UI elements like notes and labels specific to each state.
 */
function toggleStateSpecificFields() {
    const state = document.getElementById('loanState')?.value || 'CO';
    const containers = {
        co: document.getElementById('coSpecificFieldsContainer'),
        il: document.getElementById('ilSpecificFieldsContainer'),
        tn: document.getElementById('tnSpecificFieldsContainer'),
        oh: document.getElementById('ohSpecificFieldsContainer'),
        ky: document.getElementById('kySpecificFieldsContainer'),
        other: document.getElementById('stateSpecificFieldsContainer') // Placeholder for non-defined states
    };
    const notes = {
        co: document.getElementById('coLoanNote'),
        il: document.getElementById('ilLoanNote'),
        tn: document.getElementById('tnLoanNote'),
        oh: document.getElementById('ohLoanNote'),
        ky: document.getElementById('kyLoanNote'), // Assuming a kyLoanNote exists or will be added
        ohMin: document.getElementById('ohMinReturnNote')
    };
    const appSubtitle = document.getElementById('appSubtitle');
    const interestDcLabel = document.getElementById('interestDcLabel');
    const additionalChargeLabelText = document.getElementById('additionalChargeLabel'); // Renamed for clarity
    const ilAdminFeeSummaryContainer = document.getElementById('ilAdminFeeSummaryContainer');
    const aprContainer = document.getElementById('aprContainer');
    const monthlyRateContainer = document.getElementById('monthlyRateContainer');
    const dailyRateContainer = document.getElementById('dailyRateContainer');
    const tilaRateContainers = [document.getElementById('tilaRateContainer'), document.getElementById('tilaRatePaymentSchedule')];
    const renewalHeaders = {
        interest: document.getElementById('renewalInterestHeader'),
        dc: document.getElementById('renewalDCHeader'),
        annualFees: document.getElementById('renewalAnnualFeesHeader'),
        dateRange: document.getElementById('renewalDateRangeHeader'),
        startingBalance: document.getElementById('renewalStartingBalanceHeader'),
        total: document.getElementById('renewalTotalHeader'),
        period: document.getElementById('renewalPeriodHeader'),
        scheduleHeading: document.getElementById('renewalScheduleHeading')
    };
    const paymentsTabMessage = document.getElementById('paymentsTabMessage');

    // Hide all first
    Object.values(containers).forEach(c => c && (c.style.display = 'none'));
    Object.values(notes).forEach(n => n && (n.style.display = 'none'));
    if (ilAdminFeeSummaryContainer) ilAdminFeeSummaryContainer.style.display = 'none';
    [aprContainer, monthlyRateContainer, dailyRateContainer, ...tilaRateContainers].forEach(el => el && (el.style.display = 'none'));
    if (renewalHeaders.dc) renewalHeaders.dc.style.display = 'none';
    if (renewalHeaders.annualFees) renewalHeaders.annualFees.style.display = 'none';
    if (paymentsTabMessage) paymentsTabMessage.classList.add('hidden');


    let currentContainer = containers.other; // Default to 'other' if state not specifically handled
    let subtitleText = `Multi-user server version. ${ALL_STATES[state] || state} loan calculations active.`;
    let interestLabelText = `Total Interest (${state})`;
    let additionalChargeLabelContent = `Other Charges (${state})`; // Changed variable name
    let showIlAdminFeeSummary = true;
    let showAprComponents = false;
    let renewalInterestHeaderText = "Interest Per Period";
    let showRenewalDC = false;
    let showRenewalAnnualFees = false;
    let paymentsTabMsgHidden = false;

    // Default renewal schedule headers
    if(renewalHeaders.scheduleHeading) renewalHeaders.scheduleHeading.textContent = 'Schedule Payment Details';
    if(renewalHeaders.dateRange) renewalHeaders.dateRange.textContent = 'Date Range';
    if(renewalHeaders.period) renewalHeaders.period.textContent = 'Period';
    if(renewalHeaders.startingBalance) renewalHeaders.startingBalance.textContent = 'Starting Balance';
    if(renewalHeaders.total) renewalHeaders.total.textContent = 'Total of Payments';


    if (state === 'CO') {
        currentContainer = containers.co;
        if (notes.co) notes.co.style.display = 'block';
        subtitleText = "Multi-user server version. For loans after April 25, 2016 (CO).";
        interestLabelText = "Interest & DC (CO)";
        additionalChargeLabelContent = "Additional Charge (CO/Other)"; // Changed variable name
        showIlAdminFeeSummary = false;
        showAprComponents = true;
        renewalInterestHeaderText = "Interest";
        showRenewalDC = true;
        paymentsTabMsgHidden = true;
        if(renewalHeaders.scheduleHeading) renewalHeaders.scheduleHeading.textContent = 'Renewal Schedule Details';
    } else if (state === 'IL') {
        currentContainer = containers.il;
        if (notes.il) notes.il.style.display = 'block';
        subtitleText = "Multi-user server version. Illinois (IL) loan calculations active.";
        interestLabelText = "Total Interest (IL)";
        additionalChargeLabelContent = "Other Charges (IL)"; // Changed variable name
        const ilLoanNoteTextEl = document.getElementById('ilLoanNoteText');
        if(ilLoanNoteTextEl) ilLoanNoteTextEl.textContent = '* IL Loan interest assessed every 6 months, up to 42 months. No compounding.';
        if (ilAdminFeeSummaryContainer?.querySelector('.text-sm')) {
            ilAdminFeeSummaryContainer.querySelector('.text-sm').textContent = 'IL Admin Fee';
        }
    } else if (state === 'TN') {
        currentContainer = containers.tn;
        if (notes.tn) notes.tn.style.display = 'block';
        subtitleText = "Multi-user server version. Tennessee (TN) loan calculations active.";
        interestLabelText = "Total Interest + Annual Fees (TN)";
        additionalChargeLabelContent = "Other Charges (TN)"; // Changed variable name
        showIlAdminFeeSummary = false; // TN doesn't use the 'IL Admin Fee' summary line for its annual fees
        showRenewalAnnualFees = true;
        if(renewalHeaders.annualFees) renewalHeaders.annualFees.textContent = 'Annual Fees';
        if(renewalHeaders.scheduleHeading) renewalHeaders.scheduleHeading.textContent = 'Schedule Details';
    } else if (state === 'OH') {
        currentContainer = containers.oh;
        if (notes.oh) notes.oh.style.display = 'block';
        if (notes.ohMin) notes.ohMin.style.display = 'block';
        subtitleText = "Multi-user server version. Ohio (OH) loan calculations active.";
        const loanAmountLabel = document.getElementById('ohLoanAmountLabel'); // Assuming specific ID for OH
        if(loanAmountLabel) loanAmountLabel.textContent = "Loan Amount Before Processing Fee *";
        interestLabelText = "Funding Charge (OH)";
        additionalChargeLabelContent = "Other Charges (OH)"; // Changed variable name
        if (ilAdminFeeSummaryContainer?.querySelector('.text-sm')) {
            ilAdminFeeSummaryContainer.querySelector('.text-sm').textContent = 'OH Processing Fee';
        }
        showRenewalAnnualFees = true; // Using this header for "Other Charges"
        if(renewalHeaders.annualFees) renewalHeaders.annualFees.textContent = 'Other Charges';
        if(renewalHeaders.scheduleHeading) renewalHeaders.scheduleHeading.textContent = 'Total Amount to be Repaid (for example only)';
        if(renewalHeaders.dateRange) renewalHeaders.dateRange.textContent = 'Date';
        if(renewalHeaders.startingBalance) renewalHeaders.startingBalance.textContent = 'Principal';
    } else if (state === 'KY') {
        currentContainer = containers.ky;
        if (notes.ky) notes.ky.style.display = 'block'; // Assuming kyLoanNote exists
        subtitleText = "Multi-user server version. Kentucky (KY) loan calculations active.";
        const kyLoanAmountLabel = document.getElementById('kyLoanAmountLabel');
        if(kyLoanAmountLabel) kyLoanAmountLabel.textContent = "Loan Amount Before Processing Fee *";
        interestLabelText = "Funding Charge (KY)";
        additionalChargeLabelContent = "Other Charges (KY)";
         if (ilAdminFeeSummaryContainer?.querySelector('.text-sm')) {
            ilAdminFeeSummaryContainer.querySelector('.text-sm').textContent = 'KY Processing Fee';
        }
        showRenewalAnnualFees = true; // Using this header for "Other Charges"
        if(renewalHeaders.annualFees) renewalHeaders.annualFees.textContent = 'Other Charges';
        if(renewalHeaders.scheduleHeading) renewalHeaders.scheduleHeading.textContent = 'Total Amount to be Repaid (for example only)';
        if(renewalHeaders.dateRange) renewalHeaders.dateRange.textContent = 'Date';
        if(renewalHeaders.startingBalance) renewalHeaders.startingBalance.textContent = 'Principal';
    } else if (state === 'TX') {
        currentContainer = containers.il; // Use IL fields for TX
        if (notes.il) notes.il.style.display = 'block';
        subtitleText = "Multi-user server version. Texas (TX) loan calculations active.";
        interestLabelText = "Total Interest (TX)";
        additionalChargeLabelContent = "Other Charges (TX)";
        showIlAdminFeeSummary = true; // TX loans DO have admin fees
        const ilLoanNoteTextEl = document.getElementById('ilLoanNoteText');
        if(ilLoanNoteTextEl) ilLoanNoteTextEl.textContent = '* TX Loan interest assessed every 6 months, up to 42 months. No compounding.';
        const ilSpecificFieldsHeadingEl = document.getElementById('ilSpecificFieldsHeading');
        if(ilSpecificFieldsHeadingEl) ilSpecificFieldsHeadingEl.textContent = 'Texas (TX) Loan Details';
        if (ilAdminFeeSummaryContainer?.querySelector('.text-sm')) {
            ilAdminFeeSummaryContainer.querySelector('.text-sm').textContent = 'TX Admin Fee';
        }
    } else { // For any other state, use IL-like structure as a base
        currentContainer = containers.il; // Default to IL fields for new/other states
        if (notes.il) notes.il.style.display = 'block'; // Show IL note as a base
        const ilLoanNoteTextEl = document.getElementById('ilLoanNoteText');
        if(ilLoanNoteTextEl) ilLoanNoteTextEl.textContent = `* ${ALL_STATES[state] || state} Loan interest assessed every 6 months, up to 42 months. No compounding.`;
        const ilSpecificFieldsHeadingEl = document.getElementById('ilSpecificFieldsHeading');
        if(ilSpecificFieldsHeadingEl) ilSpecificFieldsHeadingEl.textContent = `${ALL_STATES[state] || state} Loan Details`;
        if (ilAdminFeeSummaryContainer?.querySelector('.text-sm')) {
            ilAdminFeeSummaryContainer.querySelector('.text-sm').textContent = `${state} Admin Fee`;
        }
    }

    if (currentContainer) currentContainer.style.display = 'block';
    if (appSubtitle) appSubtitle.textContent = subtitleText;
    if (interestDcLabel) interestDcLabel.textContent = interestLabelText;
    if (additionalChargeLabelText) additionalChargeLabelText.textContent = additionalChargeLabelContent; // Corrected variable name
    if (ilAdminFeeSummaryContainer) ilAdminFeeSummaryContainer.style.display = showIlAdminFeeSummary ? 'grid' : 'none';

    [aprContainer, monthlyRateContainer, dailyRateContainer, ...tilaRateContainers].forEach(el => el && (el.style.display = showAprComponents ? 'block' : 'none'));
    if (renewalHeaders.interest) renewalHeaders.interest.textContent = renewalInterestHeaderText;
    if (renewalHeaders.dc) renewalHeaders.dc.style.display = showRenewalDC ? 'table-cell' : 'none';
    if (renewalHeaders.annualFees) renewalHeaders.annualFees.style.display = showRenewalAnnualFees ? 'table-cell' : 'none';
    if (paymentsTabMessage) paymentsTabMessage.classList.toggle('hidden', paymentsTabMsgHidden);

    // Sync date and amount from the now-visible state section
    if (document.getElementById(state.toLowerCase() + 'LoanDate')) syncLoanDate(state.toLowerCase());
    if (document.getElementById(state.toLowerCase() + 'LoanAmount')) syncLoanAmount(state.toLowerCase());

    // Ensure specific UI elements for IL-style calculations are handled
    const otherStateCalcOption = document.getElementById('otherStateCalcOption');
    const ilAdditionalChargeContainer = document.getElementById('ilAdditionalChargeContainer');
    const ilSimpleInterestOption = document.getElementById('ilSimpleInterestOption');
    const ilAnnualCompoundOption = document.getElementById('ilAnnualCompoundOption');

    if (['CO', 'TN', 'OH', 'KY'].includes(state)) {
        if(otherStateCalcOption) otherStateCalcOption.style.display = 'none';
        if(ilAdditionalChargeContainer) ilAdditionalChargeContainer.style.display = 'none';
        if(ilSimpleInterestOption) ilSimpleInterestOption.style.display = 'none';
        if(ilAnnualCompoundOption) ilAnnualCompoundOption.style.display = 'none';
    } else { // For IL and other states using IL-style fields
        if(otherStateCalcOption) otherStateCalcOption.style.display = state === 'IL' ? 'none' : 'grid'; // Show for "Other" states, not IL
        if(ilAdditionalChargeContainer) ilAdditionalChargeContainer.style.display = 'grid';
        if(ilSimpleInterestOption) ilSimpleInterestOption.style.display = 'grid';
        if(ilAnnualCompoundOption) ilAnnualCompoundOption.style.display = 'grid';
    }


    if (typeof toggleILAdminFeeAmount === 'function') toggleILAdminFeeAmount();
    if (typeof toggleTNAnnualFeeRate === 'function') toggleTNAnnualFeeRate();
    if (typeof toggleOHProcessingFeeAmount === 'function') toggleOHProcessingFeeAmount();
    if (typeof toggleOHCalculationMethod === 'function') toggleOHCalculationMethod();
    if (typeof toggleKYProcessingFeeAmount === 'function') toggleKYProcessingFeeAmount();
    if (typeof calculate === 'function') calculate();
    if (typeof checkFormEligibility === 'function') checkFormEligibility();
    if (typeof updateLoanStatusIndicators === 'function') updateLoanStatusIndicators();
}


/** Toggles visibility of the IL Admin Fee amount input based on the checkbox. */
function toggleILAdminFeeAmount() {
    const chargeFeeCheckbox = document.getElementById('chargeILAdminFee');
    const amountContainer = document.getElementById('ilAdminFeeAmountContainer');
    const adminFeeInput = document.getElementById('ilAdminFee');
    const loanState = document.getElementById('loanState')?.value;

    if (!chargeFeeCheckbox || !amountContainer || !adminFeeInput) return;

    const isILorOtherNonSpecial = loanState === 'IL' || !['CO', 'TN', 'OH', 'KY'].includes(loanState);
    
    // Check if there's an existing admin fee value that should keep the field visible
    const hasAdminFeeValue = adminFeeInput && parseFloat(adminFeeInput.value.replace(/[^0-9.-]/g, '') || '0') > 0;

    if ((chargeFeeCheckbox.checked || hasAdminFeeValue) && isILorOtherNonSpecial) {
        amountContainer.style.display = 'block';
        // If there's a value but checkbox isn't checked, check it
        if (hasAdminFeeValue && !chargeFeeCheckbox.checked) {
            chargeFeeCheckbox.checked = true;
        }
    } else {
        amountContainer.style.display = 'none';
        // Only reset to '0' if we're specifically unchecking for an IL loan, not during loan loading
        if (!hasAdminFeeValue) {
            adminFeeInput.value = '0';
        }
    }
}

/** Toggles visibility of the TN Annual Fee rate input based on the checkbox. */
function toggleTNAnnualFeeRate() {
    const chargeFeeCheckbox = document.getElementById('chargeTNAnnualFee');
    const rateContainer = document.getElementById('tnAnnualFeeRateContainer');
    const rateInput = document.getElementById('tnAnnualFeeRate');
    const loanState = document.getElementById('loanState')?.value;

    if (!chargeFeeCheckbox || !rateContainer || !rateInput) return;

    if (loanState === 'TN' && chargeFeeCheckbox.checked) {
        rateContainer.style.display = 'block';
    } else {
        rateContainer.style.display = 'none';
        if (loanState === 'TN') rateInput.value = '0'; // Reset if not charged for TN
    }
}

/** Toggles visibility and state of the OH Processing Fee amount input. */
function toggleOHProcessingFeeAmount() {
    const chargeFeeCheckbox = document.getElementById('chargeOHProcessingFee');
    const amountContainer = document.getElementById('ohProcessingFeeAmountContainer');
    const amountInput = document.getElementById('ohProcessingFee');
    const loanState = document.getElementById('loanState')?.value;

    if (!chargeFeeCheckbox || !amountContainer || !amountInput) return;

    console.log('DEBUG toggleOHProcessingFeeAmount - Current value:', amountInput.value, 'Checked:', chargeFeeCheckbox.checked);

    if (loanState === 'OH' && chargeFeeCheckbox.checked) {
        amountContainer.style.display = 'block';
        amountInput.disabled = false;
        // CRITICAL: Do NOT set any default value - preserve whatever is in the field
        console.log('DEBUG toggleOHProcessingFeeAmount - Keeping value:', amountInput.value);
    } else {
        amountContainer.style.display = 'none';
        if (loanState === 'OH') {
            // Don't reset to 0 if there's a value - preserve it and re-check the checkbox
            const currentValue = unformatCurrency(amountInput.value || '0');
            if (currentValue > 0) {
                // Keep the value and check the checkbox
                chargeFeeCheckbox.checked = true;
                amountContainer.style.display = 'block';
                amountInput.disabled = false;
            } else {
                amountInput.value = formatCurrencyInput('0');
                amountInput.disabled = true;
            }
        }
    }
}

/** Toggles visibility of OH calculation method fields */
function toggleOHCalculationMethod() {
    const methodSelect = document.getElementById('ohCalculationMethod');
    const sixMonthContainer = document.getElementById('ohSixMonthRateContainer');
    const annualContainer = document.getElementById('ohAnnualRateContainer');
    const loanState = document.getElementById('loanState')?.value;

    if (!methodSelect || loanState !== 'OH') return;

    const method = methodSelect.value;

    if (method === '6month') {
        if (sixMonthContainer) sixMonthContainer.style.display = 'block';
        if (annualContainer) annualContainer.style.display = 'none';
    } else {
        if (sixMonthContainer) sixMonthContainer.style.display = 'none';
        if (annualContainer) annualContainer.style.display = 'block';
    }
}

/** Toggles visibility and state of the KY Processing Fee amount input. */
function toggleKYProcessingFeeAmount() {
    const chargeFeeCheckbox = document.getElementById('chargeKYProcessingFee');
    const amountContainer = document.getElementById('kyProcessingFeeAmountContainer');
    const amountInput = document.getElementById('kyProcessingFee');
    const loanState = document.getElementById('loanState')?.value;

    if (!chargeFeeCheckbox || !amountContainer || !amountInput) return;

    if (loanState === 'KY' && chargeFeeCheckbox.checked) {
        amountContainer.style.display = 'block';
        amountInput.disabled = false;
        amountInput.value = formatCurrencyInput('100.00'); // Default for KY
    } else {
        amountContainer.style.display = 'none';
        if (loanState === 'KY') {
            amountInput.value = formatCurrencyInput('0');
            amountInput.disabled = true;
        }
    }
}

/** Toggles visibility of KY calculation method fields */
function toggleKYCalculationMethod() {
    const methodSelect = document.getElementById('kyCalculationMethod');
    const sixMonthContainer = document.getElementById('kySixMonthRateContainer');
    const annualContainer = document.getElementById('kyAnnualRateContainer');
    const loanState = document.getElementById('loanState')?.value;

    if (!methodSelect || loanState !== 'KY') return;

    const method = methodSelect.value;

    if (method === '6month') {
        if (sixMonthContainer) sixMonthContainer.style.display = 'block';
        if (annualContainer) annualContainer.style.display = 'none';
        // Update processing fee default for 6-month periods
        const processingFeeField = document.getElementById('kyProcessingFee');
        if (processingFeeField && unformatCurrency(processingFeeField.value) === 100) {
            processingFeeField.value = formatCurrencyInput('75.00');
        }
    } else {
        if (sixMonthContainer) sixMonthContainer.style.display = 'none';
        if (annualContainer) annualContainer.style.display = 'block';
        // Reset the 6-month rate to default when not using 6-month method
        document.getElementById('kySixMonthInterestRate').value = '18';
        // Update processing fee default for annual compound
        const processingFeeField = document.getElementById('kyProcessingFee');
        if (processingFeeField && unformatCurrency(processingFeeField.value) === 75) {
            processingFeeField.value = formatCurrencyInput('100.00');
        }
    }
}

/** Toggles visibility of the admin fee amount input in the refinance modal for IL loans. */
function toggleRefiNewILAdminFeeAmount() {
    const chargeFeeCheckbox = document.getElementById('refiChargeNewILAdminFee');
    const amountContainer = document.getElementById('refiNewILAdminFeeAmountContainer');
    const adminFeeInput = document.getElementById('refiNewILAdminFee');

    if (!chargeFeeCheckbox || !amountContainer || !adminFeeInput) return;

    if (chargeFeeCheckbox.checked) {
        amountContainer.style.display = 'block';
    } else {
        amountContainer.style.display = 'none';
        adminFeeInput.value = '0';
    }
}

/** Toggles visibility of IL refinance calculation method fields. */
function toggleRefiILMethodFields() {
    const selectedMethodRadio = document.querySelector('input[name="refiILCalcMethod"]:checked');
    if (!selectedMethodRadio) return;
    const selectedMethod = selectedMethodRadio.value;

    document.getElementById('refi6MonthFields')?.classList.toggle('hidden', selectedMethod !== '6month');
    document.getElementById('refiSimpleFields')?.classList.toggle('hidden', selectedMethod !== 'simple');
    document.getElementById('refiCompoundFields')?.classList.toggle('hidden', selectedMethod !== 'compound');
}


/** Toggles visibility of fields related to a paid loan. */
function togglePaidFields() {
    const isPaid = document.getElementById('isPaid')?.checked;
    const datePaidContainer = document.getElementById('datePaidContainer');
    const actualPayoffContainer = document.getElementById('actualPayoffReceivedContainer');
    const payoffDateInput = document.getElementById('payoffDate');
    const datePaidInput = document.getElementById('datePaid');

    if (datePaidContainer) datePaidContainer.classList.toggle('hidden', !isPaid);
    if (actualPayoffContainer) actualPayoffContainer.classList.toggle('hidden', !isPaid);

    if (isPaid) {
        if (datePaidInput && !datePaidInput.value) {
            datePaidInput.value = new Date().toISOString().split('T')[0];
        }
        if (payoffDateInput && datePaidInput) payoffDateInput.value = datePaidInput.value;
        if (payoffDateInput) payoffDateInput.disabled = true;
    } else {
        if (payoffDateInput) payoffDateInput.disabled = document.getElementById('isDefaulted')?.checked; // Re-enable if not defaulted
        if (typeof clearError === 'function') {
            clearError('datePaid');
            clearError('actualPayoffReceived');
        }
    }
    if (typeof updateLoanStatusIndicators === 'function') updateLoanStatusIndicators();
    if (typeof calculate === 'function') calculate();
    if (typeof checkFormEligibility === 'function') checkFormEligibility();
}

/** Toggles visibility of fields related to a defaulted loan. */
function toggleDefaultFields() {
    const isDefaultedCheckbox = document.getElementById('isDefaulted');
    const isPaidCheckbox = document.getElementById('isPaid');
    if (!isDefaultedCheckbox || !isPaidCheckbox) return;

    const isDefaulted = isDefaultedCheckbox.checked;

    if (isDefaulted && isPaidCheckbox.checked) { // Cannot be both
        isPaidCheckbox.checked = false;
        if (typeof togglePaidFields === 'function') togglePaidFields(); // Update paid fields UI
    }

    document.getElementById('defaultTypeContainer')?.classList.toggle('hidden', !isDefaulted);
    document.getElementById('defaultDateContainer')?.classList.toggle('hidden', !isDefaulted);
    const defaultFieldsRow2 = document.getElementById('defaultFieldsRow2');
    if(defaultFieldsRow2) defaultFieldsRow2.style.display = isDefaulted ? 'grid' : 'none';

    const payoffDateInput = document.getElementById('payoffDate');
    const defaultDateInput = document.getElementById('defaultDate');

    if (isDefaulted) {
        if (defaultDateInput && !defaultDateInput.value) {
            defaultDateInput.value = new Date().toISOString().split('T')[0];
        }
        if (payoffDateInput && defaultDateInput) payoffDateInput.value = defaultDateInput.value;
        if (payoffDateInput) payoffDateInput.disabled = true;
    } else {
        if (payoffDateInput) payoffDateInput.disabled = isPaidCheckbox.checked;
        if (typeof clearError === 'function') {
            clearError('defaultDate');
            clearError('recoveredAmount');
        }
    }

    if (typeof toggleDefaultRecoveredAmount === 'function') toggleDefaultRecoveredAmount(); // Ensure this is called
    if (typeof updateLoanStatusIndicators === 'function') updateLoanStatusIndicators();
    if (typeof calculate === 'function') calculate();
    if (typeof checkFormEligibility === 'function') checkFormEligibility();
}

/** Toggles visibility of the recovered amount field based on default type. */
function toggleDefaultRecoveredAmount() {
    const defaultTypeSelect = document.getElementById('defaultType');
    const recoveredAmountContainer = document.getElementById('recoveredAmountContainer');
    const recoveredAmountInput = document.getElementById('recoveredAmount');

    if (!defaultTypeSelect || !recoveredAmountContainer || !recoveredAmountInput) return;

    const defaultType = defaultTypeSelect.value;

    if (defaultType === 'partial') {
        recoveredAmountContainer.classList.remove('hidden');
        recoveredAmountInput.required = true;
    } else {
        recoveredAmountContainer.classList.add('hidden');
        recoveredAmountInput.required = false;
        recoveredAmountInput.value = ''; // Clear if not partial
    }
}


/** Clears all input fields in the loan calculator form and resets to default state. */
function clearForm() {
    const form = document.getElementById('calculator-tab')?.querySelector('form, div.bg-white'); // More robust selector
    if (form) {
        form.querySelectorAll('input[type="text"], input[type="date"], input[type="number"], input[type="email"], select').forEach(el => {
            if (el.tagName === 'SELECT') {
                if (el.id === 'loanState') el.value = 'CO'; // Default state
                else el.value = '';
            } else if (el.type === 'date') {
                // Handled by initializeDefaultDates
            } else if (el.type === 'number' || el.inputMode === 'decimal' || el.id.toLowerCase().includes('amount') || el.id.toLowerCase().includes('fee') || el.id.toLowerCase().includes('rate')) {
                 // Special defaults for certain fields
                if (el.id === 'ilInterestRate' || el.id === 'tnInterestRate') el.value = '18';
                else if (el.id === 'ilAdminFee') el.value = formatCurrencyInput('75.00');
                else if (el.id === 'tnAnnualFeeRate') el.value = '10';
                else if (el.id === 'ohAnnualInterestRate' || el.id === 'kyAnnualInterestRate' || el.id === 'otherStateAnnualRate') el.value = '45';
                else if (el.id === 'ohProcessingFee' || el.id === 'kyProcessingFee' || el.id === 'otherStateProcessingFee') el.value = formatCurrencyInput('100.00');
                else el.value = '0';
            } else {
                el.value = '';
            }
        });
        form.querySelectorAll('input[type="checkbox"]').forEach(el => el.checked = false);
    }

    // Set default checked states for specific checkboxes
    const chargeTNAnnualFee = document.getElementById('chargeTNAnnualFee');
    if(chargeTNAnnualFee) chargeTNAnnualFee.checked = true;
    const chargeOHProcessingFee = document.getElementById('chargeOHProcessingFee');
    if(chargeOHProcessingFee) chargeOHProcessingFee.checked = true;
    const chargeKYProcessingFee = document.getElementById('chargeKYProcessingFee');
    if(chargeKYProcessingFee) chargeKYProcessingFee.checked = true;


    document.getElementById('currentLoanId').textContent = '';
    currentLoadedLoanForCalc = null; // Global variable from app.js
    
    // Also clear App namespace version
    if (typeof App !== 'undefined') {
        App.currentLoadedLoanForCalc = null;
    }

    const principalRolloverEl = document.getElementById('principalFromRolloverInfo');
    if (principalRolloverEl) {
        principalRolloverEl.classList.add('hidden');
        principalRolloverEl.textContent = '';
    }

    const saveBtn = document.getElementById('saveLoanBtn');
    if(saveBtn) saveBtn.textContent = 'Save to Database';

    if (typeof initializeDefaultDates === 'function') initializeDefaultDates();
    if (typeof clearAllErrors === 'function') clearAllErrors();
    if (typeof disableFormFieldsForClosedLoan === 'function') disableFormFieldsForClosedLoan(false);

    // Call toggles in specific order to ensure correct UI state
    if (typeof toggleStateSpecificFields === 'function') toggleStateSpecificFields(); // This will call calculate and checkFormEligibility
    if (typeof togglePaidFields === 'function') togglePaidFields();
    if (typeof toggleDefaultFields === 'function') toggleDefaultFields();
    if (typeof updateLoanStatusIndicators === 'function') updateLoanStatusIndicators(); // Ensure status indicators are correct after reset

    // Final calculate and eligibility check after all toggles
    if (typeof calculate === 'function') calculate();
    if (typeof checkFormEligibility === 'function') checkFormEligibility();
}


/**
 * Loads an existing loan's data into the calculator form.
 * @param {string} loanId - The ID of the loan to load.
 */
function loadLoanIntoCalculator(loanId) {
    console.log('DEBUG: loadLoanIntoCalculator called with loanId:', loanId);
    // This function relies on `allLoans` global and `currentLoadedLoanForCalc`
    if (typeof allLoans === 'undefined' || !Array.isArray(allLoans)) {
        console.error("allLoans is not available.");
        if(typeof showMessage === 'function') showMessage("Error: Loan data not loaded.", "error");
        return;
    }
    const loan = allLoans.find(l => l.id === loanId);
    if (!loan) {
        if(typeof showMessage === 'function') showMessage(`Loan with ID ${loanId} not found.`, 'error');
        return;
    }

    // Debug: Log ALL loan loading to verify this function is being called
    console.log('🔥 MAIN.JS: loadLoanIntoCalculator called with loan:', {
        id: loan.id,
        state: loan.state,
        loanNumber: loan.loanNumber,
        il_interest_rate: loan.il_interest_rate,
        il_admin_fee: loan.il_admin_fee,
        hasStateParameters: !!loan.stateParameters,
        stateParametersCount: loan.stateParameters ? loan.stateParameters.length : 0
    });
    
    // Debug: Log the loan object structure for AZ loans
    if (loan.state === 'AZ') {
        console.log('🔥 MAIN.JS: Loading AZ loan object:', {
            id: loan.id,
            state: loan.state,
            hasStateParameters: !!loan.stateParameters,
            stateParametersCount: loan.stateParameters ? loan.stateParameters.length : 0,
            stateParameters: loan.stateParameters,
            fullLoanObject: loan
        });
    }

    if(typeof clearAllErrors === 'function') clearAllErrors();
    currentLoadedLoanForCalc = { ...loan };
    
    // Also set App namespace version for compatibility with other scripts
    if (typeof App !== 'undefined') {
        App.currentLoadedLoanForCalc = currentLoadedLoanForCalc;
    }

    // Populate basic fields
    document.getElementById('firstName').value = loan.firstName || '';
    document.getElementById('lastName').value = loan.lastName || '';
    document.getElementById('loanNumber').value = loan.loanNumber;
    document.getElementById('loanState').value = loan.state || 'CO';

    // Hidden main fields
    document.getElementById('loanAmount').value = loan.loanAmount; // Store unformatted
    document.getElementById('loanDate').value = loan.loanDate;

    // State-specific amount and date fields (these will be formatted)
    const stateSpecificAmountField = document.getElementById(loan.state.toLowerCase() + 'LoanAmount');
    if (stateSpecificAmountField) stateSpecificAmountField.value = formatCurrencyInput(loan.loanAmount);
    const stateSpecificDateField = document.getElementById(loan.state.toLowerCase() + 'LoanDate');
    if (stateSpecificDateField) stateSpecificDateField.value = loan.loanDate;


    // CO-specific (also used as 'other' if state not IL, TN, OH, KY)
    document.getElementById('additionalChargeType').value = loan.additionalChargeType || '';
    document.getElementById('additionalCharge').value = formatCurrencyInput(loan.additionalCharge || 0);

    // IL-specific
    // For AZ and other IL-like states, check state parameters for interest_rate
    const ilLikeStates = ['IL', 'AZ', 'FL', 'MI', 'MN', 'MO', 'NY', 'TX', 'VA', 'WI'];
    let interestRate = null;
    
    if (loan.state === 'IL') {
        // True IL loans have il_interest_rate in the main loan record
        interestRate = loan.il_interest_rate;
    } else if (ilLikeStates.includes(loan.state) && loan.stateParameters) {
        // IL-like states store interest_rate in state parameters
        const interestParam = loan.stateParameters.find(p => p.parameter_name === 'interest_rate');
        if (interestParam) {
            interestRate = parseFloat(interestParam.parameter_value);
            console.log(`🔍 MAIN.JS: Loading ${loan.state} loan interest rate from state parameters:`, interestRate);
        }
    }
    
    document.getElementById('ilInterestRate').value = interestRate != null ? (interestRate * 100).toString() : '18';
    
    // Fix IL admin fee loading issue - ensure admin fee displays when loading saved loans
    // For AZ and other IL-like states, check state parameters for admin_fee
    let adminFee = null;
    if (loan.state === 'IL') {
        // True IL loans have il_admin_fee in the main loan record
        adminFee = loan.il_admin_fee;
    } else if (ilLikeStates.includes(loan.state) && loan.stateParameters) {
        // IL-like states store admin_fee in state parameters
        const adminFeeParam = loan.stateParameters.find(p => p.parameter_name === 'admin_fee');
        if (adminFeeParam) {
            adminFee = parseFloat(adminFeeParam.parameter_value);
            console.log(`🔍 MAIN.JS: Loading ${loan.state} loan admin fee from state parameters:`, adminFee);
        }
    }
    
    const ilAdminFeeValue = adminFee || 0;
    const shouldChargeAdminFee = ilAdminFeeValue > 0;
    
    document.getElementById('chargeILAdminFee').checked = shouldChargeAdminFee;
    document.getElementById('ilAdminFee').value = formatCurrencyInput(ilAdminFeeValue > 0 ? ilAdminFeeValue.toString() : '0');
    document.getElementById('ilAdditionalChargeType').value = loan.state === 'IL' ? (loan.additionalChargeType || '') : '';
    document.getElementById('ilAdditionalCharge').value = formatCurrencyInput(loan.state === 'IL' ? (loan.additionalCharge || 0) : 0);
    document.getElementById('useILSimpleInterest').checked = loan.il_use_simple_interest === 1;
    document.getElementById('ilSimpleInterestRate').value = loan.il_simple_interest_rate != null ? (loan.il_simple_interest_rate * 100).toString() : '36';
    document.getElementById('useILAnnualCompound').checked = loan.il_use_annual_compound === 1;
    document.getElementById('ilAnnualCompoundRate').value = loan.il_annual_compound_rate != null ? (loan.il_annual_compound_rate * 100).toString() : '36';


    // TN-specific
    document.getElementById('tnInterestRate').value = loan.tn_interest_rate != null ? (loan.tn_interest_rate * 100).toString() : '18';
    document.getElementById('chargeTNAnnualFee').checked = !!(loan.tn_annual_fee_rate && parseFloat(loan.tn_annual_fee_rate) > 0);
    document.getElementById('tnAnnualFeeRate').value = loan.tn_annual_fee_rate != null ? loan.tn_annual_fee_rate.toString() : '10';
    document.getElementById('tnAdditionalChargeType').value = loan.state === 'TN' ? (loan.additionalChargeType || '') : '';
    document.getElementById('tnAdditionalCharge').value = formatCurrencyInput(loan.state === 'TN' ? (loan.additionalCharge || 0) : 0);

    // OH-specific
    document.getElementById('ohAnnualInterestRate').value = loan.oh_annual_interest_rate != null ? (loan.oh_annual_interest_rate * 100).toString() : '45';

    // Load OH calculation method fields
    document.getElementById('ohCalculationMethod').value = loan.oh_use_six_month_periods === 1 ? '6month' : 'annual';
    document.getElementById('ohSixMonthInterestRate').value = loan.oh_six_month_interest_rate != null ? (loan.oh_six_month_interest_rate * 100).toString() : '18';

    // FIXED: Use the same logic as calculatorState.js to prevent checkbox unchecking
    const hasProcessingFeeValue = loan.oh_processing_fee != null && loan.oh_processing_fee > 0;
    console.log('DEBUG OH Loading - Raw loan.oh_processing_fee:', loan.oh_processing_fee, 'Type:', typeof loan.oh_processing_fee);
    console.log('DEBUG OH Loading - hasProcessingFeeValue:', hasProcessingFeeValue);
    document.getElementById('chargeOHProcessingFee').checked = hasProcessingFeeValue || (loan.oh_processing_fee == null);

    // CRITICAL FIX: Use actual database value or 0, NOT a $100 default
    const ohFeeValue = loan.oh_processing_fee != null ? loan.oh_processing_fee : '0';
    console.log('DEBUG OH Loading - Resolved ohFeeValue:', ohFeeValue);
    document.getElementById('ohProcessingFee').value = formatCurrencyInput(ohFeeValue);
    console.log('DEBUG OH Loading - Field value after formatting:', document.getElementById('ohProcessingFee').value);
    document.getElementById('ohAdditionalChargeType').value = loan.state === 'OH' ? (loan.additionalChargeType || '') : '';
    document.getElementById('ohAdditionalCharge').value = formatCurrencyInput(loan.state === 'OH' ? (loan.additionalCharge || 0) : 0);

    // KY-specific
    document.getElementById('kyAnnualInterestRate').value = loan.ky_annual_interest_rate != null ? (loan.ky_annual_interest_rate * 100).toString() : '45';

    // Load KY calculation method fields
    document.getElementById('kyCalculationMethod').value = loan.ky_use_six_month_periods === 1 ? '6month' : 'annual';
    document.getElementById('kySixMonthInterestRate').value = loan.ky_six_month_interest_rate != null ? (loan.ky_six_month_interest_rate * 100).toString() : '18';

    // FIXED: Use consistent logic for KY processing fee
    const hasKYProcessingFeeValue = loan.ky_processing_fee != null && loan.ky_processing_fee > 0;
    document.getElementById('chargeKYProcessingFee').checked = hasKYProcessingFeeValue || (loan.ky_processing_fee == null);
    document.getElementById('kyProcessingFee').value = formatCurrencyInput(
        hasKYProcessingFeeValue ? loan.ky_processing_fee : '100.00'
    );
    document.getElementById('kyAdditionalChargeType').value = loan.state === 'KY' ? (loan.additionalChargeType || '') : '';
    document.getElementById('kyAdditionalCharge').value = formatCurrencyInput(loan.state === 'KY' ? (loan.additionalCharge || 0) : 0);

    // Other state calc options (if applicable)
    const useOHStyleCalcCheckbox = document.getElementById('useOHStyleCalc');
    if (useOHStyleCalcCheckbox) useOHStyleCalcCheckbox.checked = loan.use_oh_style_calc === 1;
    document.getElementById('otherStateAnnualRate').value = loan.other_state_annual_rate ? (loan.other_state_annual_rate * 100).toString() : '45';
    const chargeOtherStateProcessingFeeCheckbox = document.getElementById('chargeOtherStateProcessingFee');
    if(chargeOtherStateProcessingFeeCheckbox) chargeOtherStateProcessingFeeCheckbox.checked = !!(loan.other_state_processing_fee && parseFloat(loan.other_state_processing_fee) > 0);
    document.getElementById('otherStateProcessingFee').value = formatCurrencyInput(loan.other_state_processing_fee || (chargeOtherStateProcessingFeeCheckbox && chargeOtherStateProcessingFeeCheckbox.checked ? '100.00' : '0'));


    document.getElementById('currentLoanId').textContent = loan.id;
    document.getElementById('isPaid').checked = !!loan.isPaid;
    document.getElementById('datePaid').value = loan.datePaid || (loan.isPaid ? new Date().toISOString().split('T')[0] : '');
    document.getElementById('actualPayoffReceived').value = loan.actualPayoffReceived != null ? formatCurrencyInput(loan.actualPayoffReceived) : '';

    document.getElementById('isDefaulted').checked = !!loan.isDefaulted;
    document.getElementById('defaultType').value = loan.defaultType || '';
    document.getElementById('defaultDate').value = loan.defaultDate || (loan.isDefaulted ? new Date().toISOString().split('T')[0] : '');
    document.getElementById('recoveredAmount').value = loan.recoveredAmount ? formatCurrencyInput(loan.recoveredAmount) : '';
    document.getElementById('defaultReason').value = loan.defaultReason || '';
    document.getElementById('defaultNotes').value = loan.defaultNotes || '';

    const principalRolloverEl = document.getElementById('principalFromRolloverInfo');
    if (loan.refinancedFromLoanId && parseFloat(loan.principalFromRollover) > 0) {
        principalRolloverEl.innerHTML = `Includes ${formatCurrency(loan.principalFromRollover)} rolled over from Loan #<a onclick="event.stopPropagation(); loadLoanIntoCalculator('${loan.refinancedFromLoanId}')" title="Load original loan">${loan.refinancedFromLoanId.substring(0,10)}...</a>.`;
        principalRolloverEl.classList.remove('hidden');
    } else {
        principalRolloverEl.classList.add('hidden');
    }

    let effectivePayoffDateForCalc = document.getElementById('payoffDate').value || new Date().toISOString().split('T')[0];
    if (loan.isRefinanced && loan.dateRefinanced) effectivePayoffDateForCalc = loan.dateRefinanced;
    else if (loan.isPaid && loan.datePaid) effectivePayoffDateForCalc = loan.datePaid;
    else if (loan.isDefaulted && loan.defaultDate) effectivePayoffDateForCalc = loan.defaultDate;
    document.getElementById('payoffDate').value = effectivePayoffDateForCalc;

    // Call UI update functions
    if (typeof toggleStateSpecificFields === 'function') toggleStateSpecificFields();
    if (typeof togglePaidFields === 'function') togglePaidFields();
    if (typeof toggleDefaultFields === 'function') toggleDefaultFields();
    // updateLoanStatusIndicators should be called within toggleStateSpecificFields or after calculate

    if(typeof calculate === 'function') calculate(); // This will also update status indicators via its chain

    const saveBtn = document.getElementById('saveLoanBtn');
    if(saveBtn) saveBtn.textContent = 'Update Loan';

    if (typeof switchTab === 'function') switchTab('calculator');

    document.querySelectorAll('.loan-row').forEach(row => row.classList.remove('selected'));
    const rowElement = document.getElementById(`loan-row-${loan.id}`);
    if (rowElement) rowElement.classList.add('selected');
}


/**
 * Updates the displayed payoff amount in the refinance modal based on the selected refinance date.
 */
function updateRefiModalPayoff() {
    if (!currentLoadedLoanForCalc) return; // Global from app.js
    const refiDate = document.getElementById('refiDate')?.value;
    const refiModalPayoffEl = document.getElementById('refiModalOldLoanPayoff');

    if (!refiDate || !refiModalPayoffEl) {
        if(refiModalPayoffEl) refiModalPayoffEl.textContent = 'N/A (Select Refi Date)';
        return;
    }

    // Create a minimal loan object from the currently loaded calculator form for calculation
    // This ensures that any unsaved changes in the form are used for the payoff calculation
    const formLoanDetails = {
        loanAmount: parseFloat(unformatCurrency(document.getElementById('loanAmount').value)),
        loanDate: document.getElementById('loanDate').value,
        state: document.getElementById('loanState').value,
        additionalCharge: getAdditionalChargeAmount(document.getElementById('loanState').value), // Use helper
        accumulated_additional_charges: currentLoadedLoanForCalc.accumulated_additional_charges || 0,
        il_interest_rate: (parseFloat(document.getElementById('ilInterestRate').value.replace('%',''))/100) || null,
        il_admin_fee: document.getElementById('chargeILAdminFee').checked ? (parseFloat(unformatCurrency(document.getElementById('ilAdminFee').value)) || 0) : 0,
        il_use_simple_interest: document.getElementById('useILSimpleInterest')?.checked ? 1 : 0,
        il_simple_interest_rate: document.getElementById('useILSimpleInterest')?.checked ? (parseFloat(document.getElementById('ilSimpleInterestRate').value) / 100) : null,
        il_use_annual_compound: document.getElementById('useILAnnualCompound')?.checked ? 1 : 0,
        il_annual_compound_rate: document.getElementById('useILAnnualCompound')?.checked ? (parseFloat(document.getElementById('ilAnnualCompoundRate').value) / 100) : null,
        tn_interest_rate: (parseFloat(document.getElementById('tnInterestRate')?.value)/100) || null,
        tn_annual_fee_rate: document.getElementById('chargeTNAnnualFee')?.checked ? (parseFloat(document.getElementById('tnAnnualFeeRate')?.value) || 0) : 0,
        oh_annual_interest_rate: (parseFloat(document.getElementById('ohAnnualInterestRate')?.value)/100) || null,
        oh_processing_fee: document.getElementById('chargeOHProcessingFee')?.checked ? (parseFloat(unformatCurrency(document.getElementById('ohProcessingFee')?.value)) || 0) : 0,
        ky_annual_interest_rate: (parseFloat(document.getElementById('kyAnnualInterestRate')?.value)/100) || null,
        ky_processing_fee: document.getElementById('chargeKYProcessingFee')?.checked ? (parseFloat(unformatCurrency(document.getElementById('kyProcessingFee')?.value)) || 0) : 0,
        // Include other state calc options if they are active
        use_oh_style_calc: document.getElementById('useOHStyleCalc')?.checked ? 1: 0,
        other_state_annual_rate: document.getElementById('useOHStyleCalc')?.checked ? (parseFloat(document.getElementById('otherStateAnnualRate')?.value)/100) : null,
        other_state_processing_fee: document.getElementById('useOHStyleCalc')?.checked && document.getElementById('chargeOtherStateProcessingFee')?.checked ? (parseFloat(unformatCurrency(document.getElementById('otherStateProcessingFee')?.value)) || 0) : 0,
    };

    // Calculate payoff using the main calculation engine
    const oldLoanPayoffDetails = calculateFullLoanDetails(formLoanDetails, refiDate, false, false, null, false);

    let rolloverAmount = oldLoanPayoffDetails.totalPayoff;
    // For CO loans, the rollover amount is typically Principal + Interest + DC, excluding other additional charges.
    // The main `calculateFullLoanDetails` already adds additional charges to `totalPayoff`.
    // So, if it's CO, we subtract the `additionalCharges` from the result for the rollover display.
    if (formLoanDetails.state === 'CO') {
        rolloverAmount -= (oldLoanPayoffDetails.additionalCharges || 0);
    }
    // For IL and other states, additional charges are often part of the interest/fee structure or handled differently.
    // The current `calculateFullLoanDetails` adds `ilAdminFeeCharged` (which can be admin fee or processing fee for OH/KY)
    // and `additionalCharges` (from the form) to `totalPayoff`.
    // For refinance rollover, we generally want the core P+I amount without discretionary new charges.
    // However, the `oldLoanPayoffDetails.totalPayoff` from `calculateFullLoanDetails` is generally what's expected to be rolled.
    // If state-specific logic for what constitutes "rollover principal" vs "new cash out" is needed, it would be more complex.

    refiModalPayoffEl.textContent = formatCurrency(rolloverAmount);
}


/** Opens the refinance modal and pre-fills data from the currently loaded loan. */
function openRefinanceModal() {
    if (!currentLoadedLoanForCalc || currentLoadedLoanForCalc.isPaid || currentLoadedLoanForCalc.isRefinanced) {
        if (typeof showMessage === 'function') showMessage('Cannot refinance a closed or unloaded loan.', 'error');
        return;
    }
    const refiDateInput = document.getElementById('refiDate');
    if (refiDateInput && !refiDateInput.value) refiDateInput.value = new Date().toISOString().split('T')[0];

    updateRefiModalPayoff(); // Calculate payoff based on current form state

    document.getElementById('refiOldLoanId').value = currentLoadedLoanForCalc.id;
    document.getElementById('refiModalOldLoanNumber').textContent = currentLoadedLoanForCalc.loanNumber;
    document.getElementById('refiModalOldLoanState').textContent = currentLoadedLoanForCalc.state;

    const refiCOCharges = document.getElementById('refiNewCOChargesContainer');
    const refiCOChargeAmount = document.getElementById('refiNewCOChargeAmountContainer');
    const refiILCharges = document.getElementById('refiNewILChargesContainer');

    // Reset fields first
    if (refiCOCharges) refiCOCharges.style.display = 'none';
    if (refiCOChargeAmount) refiCOChargeAmount.style.display = 'none';
    if (refiILCharges) refiILCharges.style.display = 'none';
    document.getElementById('refiNewAdditionalChargeType').value = '';
    document.getElementById('refiNewAdditionalCharge').value = '0';
    document.getElementById('refiNewILInterestRate').value = '18';
    document.getElementById('refiChargeNewILAdminFee').checked = false;
    document.getElementById('refiNewILAdminFee').value = '75.00';
    document.getElementById('refiNewILAdditionalChargeType').value = '';
    document.getElementById('refiNewILAdditionalCharge').value = '0';
    document.querySelector('input[name="refiILCalcMethod"][value="6month"]').checked = true; // Default to 6-month
    toggleRefiILMethodFields(); // Ensure correct fields are shown based on default
    toggleRefiNewILAdminFeeAmount();

    // Now, set specific values based on the state of the loan being refinanced
    if (currentLoadedLoanForCalc.state === 'IL') {
        if (refiILCharges) refiILCharges.style.display = 'block';
        // Pre-fill IL interest rate from original loan if available, otherwise default
        const originalILRate = currentLoadedLoanForCalc.il_interest_rate;
        document.getElementById('refiNewILInterestRate').value = originalILRate ? (originalILRate * 100).toString() : '18';
        // Default new IL loans in refinance to not charge admin fee, user can opt-in
        document.getElementById('refiChargeNewILAdminFee').checked = false;
    } else if (currentLoadedLoanForCalc.state === 'CO') {
        if (refiCOCharges) refiCOCharges.style.display = 'block';
        if (refiCOChargeAmount) refiCOChargeAmount.style.display = 'block';
    } else { // For TN, OH, KY, and other new states, default to CO-style additional charges section for simplicity in modal
        if (refiCOCharges) refiCOCharges.style.display = 'block';
        if (refiCOChargeAmount) refiCOChargeAmount.style.display = 'block';
    }

    document.getElementById('refinanceModal').classList.remove('hidden');
    document.getElementById('refiNewLoanNumber').value = '';
    document.getElementById('refiAdditionalPrincipal').value = '0';
    if (typeof clearError === 'function') clearError('refiNewLoanNumber');
}

/** Closes the refinance modal. */
function closeRefinanceModal() {
    const modal = document.getElementById('refinanceModal');
    if (modal) modal.classList.add('hidden');
}

/**
 * Handles the submission of the refinance form.
 * Validates inputs and sends a request to the refinance API endpoint.
 * @param {Event} event - The form submission event.
 */
async function handleRefinanceFormSubmit(event) {
    event.preventDefault();
    const oldLoanId = document.getElementById('refiOldLoanId').value;
    const additionalPrincipalRaw = document.getElementById('refiAdditionalPrincipal').value;
    const additionalPrincipal = parseFloat(unformatCurrency(additionalPrincipalRaw));
    const newLoanNumber = document.getElementById('refiNewLoanNumber').value.trim();
    const refinanceDate = document.getElementById('refiDate').value;

    let payload = { oldLoanId, additionalPrincipal, newLoanNumber, refinanceDate };
    const oldLoanState = currentLoadedLoanForCalc ? currentLoadedLoanForCalc.state : 'CO'; // Default to CO if somehow not set

    // Add state-specific new loan parameters
    if (oldLoanState === 'IL') {
        const selectedMethod = document.querySelector('input[name="refiILCalcMethod"]:checked').value;
        if (selectedMethod === '6month') {
            payload.newILInterestRate = parseFloat(document.getElementById('refiNewILInterestRate').value.replace('%','')) / 100;
            if (isNaN(payload.newILInterestRate) || payload.newILInterestRate <= 0) { showMessage('New IL Interest Rate (6-month) is invalid.', 'error'); return; }
        } else if (selectedMethod === 'simple') {
            payload.newILUseSimpleInterest = true;
            payload.newILSimpleInterestRate = parseFloat(document.getElementById('refiNewILSimpleRate').value) / 100;
            if (isNaN(payload.newILSimpleInterestRate) || payload.newILSimpleInterestRate <= 0) { showMessage('New IL Simple Interest Rate is invalid.', 'error'); return; }
        } else if (selectedMethod === 'compound') {
            payload.newILUseAnnualCompound = true;
            payload.newILAnnualCompoundRate = parseFloat(document.getElementById('refiNewILCompoundRate').value) / 100;
            if (isNaN(payload.newILAnnualCompoundRate) || payload.newILAnnualCompoundRate <= 0) { showMessage('New IL Annual Compound Rate is invalid.', 'error'); return; }
        }
        payload.newILAdminFee = document.getElementById('refiChargeNewILAdminFee').checked ? (parseFloat(unformatCurrency(document.getElementById('refiNewILAdminFee').value)) || 0) : 0;
        payload.newAdditionalChargeType = document.getElementById('refiNewILAdditionalChargeType').value;
        payload.newAdditionalCharge = parseFloat(unformatCurrency(document.getElementById('refiNewILAdditionalCharge').value)) || 0;
    } else { // For CO, TN, OH, KY, and other states, use the simpler CO-style additional charge fields in the modal
        payload.newAdditionalChargeType = document.getElementById('refiNewAdditionalChargeType').value;
        payload.newAdditionalCharge = parseFloat(unformatCurrency(document.getElementById('refiNewAdditionalCharge').value)) || 0;
        // For TN, OH, KY, the server will apply their specific interest/fee structures for the new loan.
        // The modal doesn't need to capture all their new loan parameters; it focuses on additional cash and new loan number.
        // The state of the new loan will be the same as the old loan.
    }

    if (typeof clearError === 'function') clearError('refiNewLoanNumber');
    if (isNaN(additionalPrincipal) || additionalPrincipal < 0) { showMessage('Additional principal must be non-negative.', 'error'); return; }
    if (!newLoanNumber) { if (typeof showError === 'function') showError('refiNewLoanNumber', 'New Loan Number is required.'); return; }
    if (!refinanceDate) { showMessage('Refinance Date is required.', 'error'); return; }
    if (currentLoadedLoanForCalc && new Date(refinanceDate) < new Date(currentLoadedLoanForCalc.loanDate + "T00:00:00")) {
        showMessage('Refinance date cannot be before original loan date.', 'error'); return;
    }

    if (typeof showLoading === 'function') showLoading('Processing refinance...');
    try {
        // Ensure refinanceLoanAPI is available from api.js
        if (typeof refinanceLoanAPI !== 'function') {
            console.error("refinanceLoanAPI is not defined.");
            if(typeof hideLoading === 'function') hideLoading();
            if(typeof showMessage === 'function') showMessage("Critical error: Refinance function missing.", "error");
            return;
        }
        const result = await refinanceLoanAPI(payload); // API call
        if (typeof hideLoading === 'function') hideLoading();

        if (result.success) { // Assuming API returns {success: true, ...}
            if (typeof showMessage === 'function') showMessage(result.message || 'Loan refinanced successfully!');
            closeRefinanceModal();
            if (typeof loadLoansFromServer === 'function') await loadLoansFromServer(); // This itself might call an API function

            if (result.newLoanId && typeof loadLoanIntoCalculator === 'function') {
                loadLoanIntoCalculator(result.newLoanId);
            } else if (typeof loadLoanIntoCalculator === 'function') {
                loadLoanIntoCalculator(oldLoanId); // Fallback to old loan if new ID not returned
            }
        } else {
            // Handle specific error for duplicate loan number
            if (result.error && result.error.toLowerCase().includes("duplicate") && result.error.toLowerCase().includes("loan number")) {
                 if (typeof showError === 'function') showError('refiNewLoanNumber', result.error);
            } else {
                 if (typeof showMessage === 'function') showMessage(`Refinance Error: ${result.error || 'Unknown server error'}`, 'error');
            }
        }
    } catch (error) { // Catch errors from API call or other issues
        console.error('Refinance error:', error);
        if (typeof hideLoading === 'function') hideLoading();
        if (typeof showMessage === 'function') showMessage(`Refinance operation failed: ${error.message}`, 'error');
    }
}

/**
 * Gets the selected additional charge type based on the current loan state.
 * @param {string} loanState - The current loan state (e.g., 'CO', 'IL').
 * @returns {string|null} The selected additional charge type, or null if not applicable.
 */
function getAdditionalChargeType(loanState) {
    let chargeTypeEl;
    switch(loanState) {
        case 'CO': chargeTypeEl = document.getElementById('additionalChargeType'); break;
        case 'IL': chargeTypeEl = document.getElementById('ilAdditionalChargeType'); break;
        case 'TN': chargeTypeEl = document.getElementById('tnAdditionalChargeType'); break;
        case 'OH': chargeTypeEl = document.getElementById('ohAdditionalChargeType'); break;
        case 'KY': chargeTypeEl = document.getElementById('kyAdditionalChargeType'); break;
        default: // For other states, assume they use the IL structure for now
            chargeTypeEl = document.getElementById('ilAdditionalChargeType'); break;
    }
    return chargeTypeEl ? (chargeTypeEl.value || null) : null;
}

/**
 * Gets the additional charge amount based on the current loan state.
 * @param {string} loanState - The current loan state.
 * @returns {number} The additional charge amount, defaults to 0.
 */
function getAdditionalChargeAmount(loanState) {
    let chargeFieldId = '';
    switch(loanState) {
        case 'CO': chargeFieldId = 'additionalCharge'; break;
        case 'IL': chargeFieldId = 'ilAdditionalCharge'; break;
        case 'TN': chargeFieldId = 'tnAdditionalCharge'; break;
        case 'OH': chargeFieldId = 'ohAdditionalCharge'; break;
        case 'KY': chargeFieldId = 'kyAdditionalCharge'; break;
        default: // For other states, assume they use the IL structure for now
            chargeFieldId = 'ilAdditionalCharge'; break;
    }
    const element = document.getElementById(chargeFieldId);
    if (element && typeof unformatCurrency === 'function') {
        return parseFloat(unformatCurrency(element.value)) || 0;
    }
    return 0;
}

// Main calculate function - this will be the primary entry point from the UI
// It depends on `calculateFullLoanDetails` (from stateCalculations.js) and various UI update functions.
function calculate() {
    const printBtn = document.getElementById('printQuoteBtn');
    const perDiemContainer = document.getElementById('perDiemBreakdownContainer');
    const perDiemEl = document.getElementById('perDiemBreakdown');

    // Ensure validation function is available
    if (typeof validateInputs === "function" && !validateInputs(false, false)) { // Second false = don't require payoff date for intermediate calcs
        document.getElementById('results')?.classList.add('hidden');
        document.getElementById('renewalSchedule')?.classList.add('hidden');
        if (perDiemEl) perDiemEl.innerHTML = '';
        if (perDiemContainer) perDiemContainer.classList.add('hidden');
        if (printBtn) printBtn.disabled = true;
        // Update display elements to show placeholder or error state
        if (typeof updateLoanStatusDisplay === 'function') updateLoanStatusDisplay();
        if (typeof updatePaymentsSchedule === 'function') updatePaymentsSchedule(); // Clear or show placeholder
        if (typeof updateCharts === 'function') updateCharts(); // Clear or show placeholder
        return;
    }
    if (printBtn) printBtn.disabled = false;

    const loanState = document.getElementById('loanState').value;
    const loanDateInput = document.getElementById('loanDate').value; // From hidden synced field
    const initialLoanAmount = parseFloat(unformatCurrency(document.getElementById('loanAmount').value)); // From hidden synced field
    const payoffDateInput = document.getElementById('payoffDate').value;

    const stateSpecificAdditionalCharge = getAdditionalChargeAmount(loanState);

    // IL and "Other" state specific data
    const ilInterestRate = (loanState === 'IL' || !['CO', 'TN', 'OH', 'KY'].includes(loanState)) ? ((parseFloat(document.getElementById('ilInterestRate').value.replace('%', '')) || 18) / 100) : null;
    const chargeILAdminFeeCheckbox = document.getElementById('chargeILAdminFee');
    const ilAdminFee = (loanState === 'IL' || !['CO', 'TN', 'OH', 'KY'].includes(loanState)) && chargeILAdminFeeCheckbox?.checked ? (parseFloat(unformatCurrency(document.getElementById('ilAdminFee').value)) || 0) : 0;
    const useILSimpleInterestCheckbox = document.getElementById('useILSimpleInterest');
    const ilUseSimpleInterest = loanState === 'IL' && useILSimpleInterestCheckbox?.checked ? 1 : 0;
    const ilSimpleInterestRateInput = document.getElementById('ilSimpleInterestRate');
    const ilSimpleInterestRate = loanState === 'IL' && ilUseSimpleInterest && ilSimpleInterestRateInput ? (parseFloat(ilSimpleInterestRateInput.value) / 100) : null;
    const useILAnnualCompoundCheckbox = document.getElementById('useILAnnualCompound');
    const ilUseAnnualCompound = loanState === 'IL' && useILAnnualCompoundCheckbox?.checked ? 1 : 0;
    const ilAnnualCompoundRateInput = document.getElementById('ilAnnualCompoundRate');
    const ilAnnualCompoundRate = loanState === 'IL' && ilUseAnnualCompound && ilAnnualCompoundRateInput ? (parseFloat(ilAnnualCompoundRateInput.value) / 100) : null;

    // TN specific data
    const tnInterestRateInput = document.getElementById('tnInterestRate');
    const tnInterestRate = loanState === 'TN' && tnInterestRateInput ? ((parseFloat(tnInterestRateInput.value) || 18) / 100) : null;
    const chargeTNAnnualFeeCheckbox = document.getElementById('chargeTNAnnualFee');
    const tnAnnualFeeRateInput = document.getElementById('tnAnnualFeeRate');
    const tnAnnualFeeRate = loanState === 'TN' && chargeTNAnnualFeeCheckbox?.checked && tnAnnualFeeRateInput ? (parseFloat(tnAnnualFeeRateInput.value) || 10) : 0; // Note: This is a percentage, not decimal for now

    // OH specific data (also used by IN which uses OH-style form)
    const ohAnnualInterestRateInput = document.getElementById('ohAnnualInterestRate');
    const ohDefaultRate = loanState === 'IN' ? 39 : 45; // IN defaults to 39%, OH to 45%
    const ohAnnualInterestRate = (loanState === 'OH' || loanState === 'IN') && ohAnnualInterestRateInput ? (parseFloat(ohAnnualInterestRateInput.value) || ohDefaultRate) / 100 : null;
    const chargeOHProcessingFeeCheckbox = document.getElementById('chargeOHProcessingFee');
    const ohProcessingFeeInput = document.getElementById('ohProcessingFee');
    const ohProcessingFee = (loanState === 'OH' || loanState === 'IN') && chargeOHProcessingFeeCheckbox?.checked && ohProcessingFeeInput ? (parseFloat(unformatCurrency(ohProcessingFeeInput.value)) || 100) : 0;

    // KY specific data
    const kyAnnualInterestRateInput = document.getElementById('kyAnnualInterestRate');
    const kyAnnualInterestRate = loanState === 'KY' && kyAnnualInterestRateInput ? (parseFloat(kyAnnualInterestRateInput.value) || 45) / 100 : null;
    const chargeKYProcessingFeeCheckbox = document.getElementById('chargeKYProcessingFee');
    const kyProcessingFeeInput = document.getElementById('kyProcessingFee');
    const kyProcessingFee = loanState === 'KY' && chargeKYProcessingFeeCheckbox?.checked && kyProcessingFeeInput ? (parseFloat(unformatCurrency(kyProcessingFeeInput.value)) || 100) : 0;

    // Data for "Other" states using OH-style calculation (IN is excluded - it has its own handling above)
    const useOHStyleCalcCheckbox = document.getElementById('useOHStyleCalc');
    const useOHStyleCalc = !['CO', 'IL', 'TN', 'OH', 'KY', 'IN'].includes(loanState) && useOHStyleCalcCheckbox?.checked ? 1 : 0;
    const otherStateAnnualRateInput = document.getElementById('otherStateAnnualRate');
    const otherStateAnnualRate = useOHStyleCalc && otherStateAnnualRateInput ? (parseFloat(otherStateAnnualRateInput.value) / 100) : null;
    const chargeOtherStateProcessingFeeCheckbox = document.getElementById('chargeOtherStateProcessingFee');
    const otherStateProcessingFeeInput = document.getElementById('otherStateProcessingFee');
    const otherStateProcessingFee = useOHStyleCalc && chargeOtherStateProcessingFeeCheckbox?.checked && otherStateProcessingFeeInput ? (parseFloat(unformatCurrency(otherStateProcessingFeeInput.value)) || 0) : 0;


    const isPaid = document.getElementById('isPaid').checked;
    const datePaidValue = document.getElementById('datePaid').value;
    const actualPayoffReceivedStr = document.getElementById('actualPayoffReceived').value;
    let actualPayoffOverride = null;
    if (isPaid && actualPayoffReceivedStr && !isNaN(parseFloat(unformatCurrency(actualPayoffReceivedStr))) && parseFloat(unformatCurrency(actualPayoffReceivedStr)) >= 0) {
        actualPayoffOverride = parseFloat(unformatCurrency(actualPayoffReceivedStr));
    }

    const isRefinanced = currentLoadedLoanForCalc ? !!currentLoadedLoanForCalc.isRefinanced : false;
    const dateRefinancedValue = currentLoadedLoanForCalc ? currentLoadedLoanForCalc.dateRefinanced : null;

    const isDefaulted = document.getElementById('isDefaulted').checked;
    const defaultDateValue = document.getElementById('defaultDate').value;
    const defaultType = document.getElementById('defaultType').value;
    const recoveredAmountStr = document.getElementById('recoveredAmount').value;
    let recoveredAmount = 0;
    if (isDefaulted && defaultType === 'partial' && recoveredAmountStr && !isNaN(parseFloat(unformatCurrency(recoveredAmountStr)))) {
        recoveredAmount = parseFloat(unformatCurrency(recoveredAmountStr));
    }


    let dateClosedForCalc = null;
    let effectiveCalcPayoffDate = payoffDateInput;
    if (isRefinanced && dateRefinancedValue) {
        dateClosedForCalc = dateRefinancedValue;
        effectiveCalcPayoffDate = dateRefinancedValue;
    } else if (isPaid && datePaidValue) {
        dateClosedForCalc = datePaidValue;
        effectiveCalcPayoffDate = datePaidValue;
    } else if (isDefaulted && defaultDateValue) {
        // If defaulted, calculations should be as of the default date
        dateClosedForCalc = defaultDateValue; // Default date acts as a closing date for calculations
        effectiveCalcPayoffDate = defaultDateValue;
        // If 'partial' default and recoveredAmount is provided, that becomes the 'actualPayoffReceived'
        if (defaultType === 'partial') {
            actualPayoffOverride = recoveredAmount;
        } else if (defaultType === 'full') {
             actualPayoffOverride = 0; // For full default, payoff is effectively zero beyond write-off
        }
    }


    const loanDetailsForCalc = {
        loanAmount: initialLoanAmount,
        loanDate: loanDateInput,
        state: loanState,
        additionalCharge: stateSpecificAdditionalCharge,
        accumulated_additional_charges: currentLoadedLoanForCalc ? (currentLoadedLoanForCalc.accumulated_additional_charges || 0) : 0,
        il_interest_rate: ilInterestRate,
        il_admin_fee: ilAdminFee,
        il_use_simple_interest: ilUseSimpleInterest,
        il_simple_interest_rate: ilSimpleInterestRate,
        il_use_annual_compound: ilUseAnnualCompound,
        il_annual_compound_rate: ilAnnualCompoundRate,
        tn_interest_rate: tnInterestRate,
        tn_annual_fee_rate: tnAnnualFeeRate, // Pass as percentage
        oh_annual_interest_rate: ohAnnualInterestRate,
        oh_processing_fee: ohProcessingFee,
        ky_annual_interest_rate: kyAnnualInterestRate,
        ky_processing_fee: kyProcessingFee,
        use_oh_style_calc: useOHStyleCalc,
        other_state_annual_rate: otherStateAnnualRate,
        other_state_processing_fee: otherStateProcessingFee,
        isDefaulted: isDefaulted, // Pass default status
        defaultDate: defaultDateValue, // Pass default date
    };

    // Ensure calculateFullLoanDetails is available
    if (typeof calculateFullLoanDetails !== 'function') {
        console.error("calculateFullLoanDetails is not defined. Ensure stateCalculations.js is loaded.");
        return;
    }

    console.log('DEBUG: About to call calculateFullLoanDetails from main.js', {state: loanDetailsForCalc?.state, additionalCharge: loanDetailsForCalc?.additionalCharge});
    calculationResults = calculateFullLoanDetails(loanDetailsForCalc, effectiveCalcPayoffDate, isPaid, isRefinanced, actualPayoffOverride, false, dateClosedForCalc);
    console.log('DEBUG: calculationResults from main.js', {totalPayoff: calculationResults?.totalPayoff, additionalCharges: calculationResults?.additionalCharges});

    // Update UI elements with calculationResults
    if (typeof updateLoanStatusDisplay === 'function') updateLoanStatusDisplay();
    document.getElementById('results')?.classList.remove('hidden');
    document.getElementById('principal').textContent = formatCurrency(calculationResults.principal);
    document.getElementById('interestDC').textContent = formatCurrency(calculationResults.totalInterest + calculationResults.totalDC);

    const accumulatedCharges = currentLoadedLoanForCalc ? (currentLoadedLoanForCalc.accumulated_additional_charges || 0) : 0;
    const totalAdditionalChargesToDisplay = stateSpecificAdditionalCharge + accumulatedCharges;
    document.getElementById('additionalChargeDisplay').textContent = formatCurrency(totalAdditionalChargesToDisplay);

    let adminFeeSummaryValue = 0;
    if (loanState === 'IL' || (!['CO', 'TN', 'OH', 'KY', 'IN', 'TX'].includes(loanState) && !useOHStyleCalc)) { // IL or "Other" using IL style (excluding TX, IN)
        adminFeeSummaryValue = calculationResults.ilAdminFeeCharged;
    } else if (loanState === 'TN') {
        adminFeeSummaryValue = calculationResults.ilAdminFeeCharged; // TN annual fees stored here
    } else if (loanState === 'OH' || loanState === 'KY' || loanState === 'IN' || useOHStyleCalc) { // OH, KY, IN, or "Other" using OH style
        adminFeeSummaryValue = calculationResults.ilAdminFeeCharged; // Processing fee stored here
    }
    // TX gets adminFeeSummaryValue = 0 (no admin fee)
    document.getElementById('ilAdminFeeSummary').textContent = formatCurrency(adminFeeSummaryValue);

    let displayPayoff = calculationResults.actualPayoffOverride != null && (isPaid || (isDefaulted && defaultType === 'partial'))
        ? calculationResults.actualPayoffOverride
        : (isDefaulted && defaultType === 'full' ? 0 : calculationResults.totalPayoff);

    // Fix for TX loans: add additional charges to total payoff if not already included
    if (loanState === 'TX' && !isPaid && !isDefaulted && !isRefinanced && calculationResults.totalPayoff) {
        const beforeFix = calculationResults.totalPayoff;
        displayPayoff = calculationResults.totalPayoff + totalAdditionalChargesToDisplay;
        console.log('TX DEBUG: beforeFix=' + beforeFix + ', additionalCharges=' + totalAdditionalChargesToDisplay + ', afterFix=' + displayPayoff);
    }

    console.log('DEBUG: Setting totalPayoff to', displayPayoff, 'for state', loanState);
    document.getElementById('totalPayoff').textContent = formatCurrency(displayPayoff);

    let payoffIndicatorText = '(Calculated)';
    if (isRefinanced) {
        payoffIndicatorText = '(Rolled Over Amt)';
    } else if (isPaid && calculationResults.actualPayoffOverride != null) {
        payoffIndicatorText = '(Actual Paid)';
    } else if (isDefaulted) {
        if (defaultType === 'partial' && calculationResults.actualPayoffOverride != null) {
            payoffIndicatorText = '(Recovered)';
        } else if (defaultType === 'full') {
            payoffIndicatorText = '(Written Off)';
        }
    }
    document.getElementById('payoffOverrideIndicator').textContent = payoffIndicatorText;

    document.getElementById('perDiem').textContent = formatCurrency(calculationResults.perDiemRate);
    document.getElementById('apr').textContent = formatPercent(calculationResults.apr);
    document.getElementById('monthlyRate').textContent = formatPercent(calculationResults.monthlyRate);
    document.getElementById('dailyRate').textContent = formatPercent(calculationResults.dailyRate);
    document.getElementById('tilaRate').textContent = formatPercent(calculationResults.tilaRate || 0);
    document.getElementById('daysToPayoff').textContent = calculationResults.totalDays + ' days';

    const renewalScheduleEl = document.getElementById('renewalSchedule');
    if (renewalScheduleEl) renewalScheduleEl.classList.remove('hidden');

    const tbody = document.getElementById('renewalTableBody');
    if (tbody) {
        tbody.innerHTML = '';
        calculationResults.periods.forEach(detail => {
            const row = tbody.insertRow();
            let annualFeesOrOtherChargesCol = '';
            if (loanState === 'TN') {
                annualFeesOrOtherChargesCol = `<td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(detail.annualFees || 0)}</td>`;
            } else if (loanState === 'OH' || loanState === 'KY' || useOHStyleCalc) {
                 annualFeesOrOtherChargesCol = `<td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(detail.additionalCharges || 0)}</td>`;
            } else {
                 annualFeesOrOtherChargesCol = `<td class="border dark:border-slate-600 p-2 text-right hidden">${formatCurrency(0)}</td>`;
            }

            let dcCol = `<td class="border dark:border-slate-600 p-2 text-right ${loanState !== 'CO' ? 'hidden' : ''}">${formatCurrency(detail.dc)}</td>`;

            row.innerHTML = `
                <td class="border dark:border-slate-600 p-2">${detail.period}</td>
                <td class="border dark:border-slate-600 p-2">${detail.startDate} - ${detail.endDate}</td>
                <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(detail.startingBalance)}</td>
                <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(detail.interest)}</td>
                ${annualFeesOrOtherChargesCol}
                ${dcCol}
                <td class="border dark:border-slate-600 p-2 text-right">${formatCurrency(detail.endingBalance)}</td>`;
        });
    }

    const renewalDCHeader = document.getElementById('renewalDCHeader');
    if (renewalDCHeader) renewalDCHeader.style.display = loanState === 'CO' ? 'table-cell' : 'none';

    const renewalAnnualFeesHeader = document.getElementById('renewalAnnualFeesHeader');
    if (renewalAnnualFeesHeader) {
        if (loanState === 'TN') {
            renewalAnnualFeesHeader.textContent = 'Annual Fees';
            renewalAnnualFeesHeader.style.display = 'table-cell';
        } else if (loanState === 'OH' || loanState === 'KY' || useOHStyleCalc) {
            renewalAnnualFeesHeader.textContent = 'Other Charges';
            renewalAnnualFeesHeader.style.display = 'table-cell';
        } else {
            renewalAnnualFeesHeader.style.display = 'none';
        }
    }

    if (typeof updatePaymentsSchedule === 'function') updatePaymentsSchedule();
    if (typeof updateCharts === 'function') updateCharts();

    if (perDiemContainer && perDiemEl) {
        populatePerDiemTable(new Date(effectiveCalcPayoffDate+"T00:00:00"), calculationResults.totalPayoff, calculationResults.perDiemRate, 'perDiemBreakdown', 3);
        perDiemContainer.classList.toggle('hidden', isPaid || isRefinanced || isDefaulted || calculationResults.perDiemRate <= 0 || calculationResults.exceedsMaxPeriodCap);
    }

    if (printBtn) {
        let buttonText = "Print Payoff Quote";
        if (isRefinanced) buttonText = "Print Refinanced Record";
        else if (isPaid) buttonText = "Print Paid Record";
        else if (isDefaulted) buttonText = "Print Default Record";
        printBtn.textContent = buttonText;
    }
}


// Debug: Page loaded
console.log("🔥 MAIN.JS: calculator main.js loaded - checking for AZ loan 24AZ.501");

// Check if we can see the loan in allLoans  
setTimeout(() => {
    if (typeof allLoans !== "undefined" && Array.isArray(allLoans)) {
        const azLoan = allLoans.find(loan => loan.loanNumber === "24AZ.501");
        if (azLoan) {
            console.log("🔍 MAIN.JS: Found AZ loan 24AZ.501 in allLoans:", {
                id: azLoan.id,
                state: azLoan.state,
                il_interest_rate: azLoan.il_interest_rate,
                il_admin_fee: azLoan.il_admin_fee,
                hasStateParameters: !!azLoan.stateParameters
            });
        } else {
            console.log("❌ MAIN.JS: AZ loan 24AZ.501 not found in allLoans");
        }
    } else {
        console.log("❌ MAIN.JS: allLoans not available");
    }
}, 1000);
