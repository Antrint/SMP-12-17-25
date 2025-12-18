// public/js/calculator/calculatorUI.js
// Handles DOM manipulation and event listeners for the calculator tab.

(function(App, UIUtils, CalculatorState, CalculatorLogic, ApiService) {
    'use strict';

    window.CalculatorUI = {

        // Store references to frequently accessed DOM elements
        dom: {},

        initializeCalculatorForm: function() {
            this.cacheDOMElements();
            this.setupEventListeners();
            this.initializeDefaultDates();
            this.toggleStateSpecificFields(); // Initial setup based on default state
            this.toggleILAdminFeeAmount();
            this.toggleTNAnnualFeeRate();
            this.toggleOHProcessingFeeAmount();
            this.toggleOHCalculationMethod();
            this.toggleKYProcessingFeeAmount();
            this.togglePaidFields();
            this.toggleDefaultFields();
            this.updateLoanStatusIndicators();
            this.checkFormEligibility();
            this.addCurrencyFormattingToInputs();
            this.addPercentageFormattingToInputs();
        },

        cacheDOMElements: function() {
            const ids = [
                'firstName', 'lastName', 'loanNumber', 'loanState',
                'loanDate', 'loanAmount', // Hidden primary fields
                'coLoanDate', 'coLoanAmount', 'additionalChargeType', 'additionalCharge',
                'ilLoanDate', 'ilLoanAmount', 'ilInterestRate', 'chargeILAdminFee', 'ilAdminFee',
                'useILSimpleInterest', 'ilSimpleInterestRateContainer', 'ilSimpleInterestRate',
                'useILAnnualCompound', 'ilAnnualCompoundRateContainer', 'ilAnnualCompoundRate',
                'ilAdditionalChargeType', 'ilAdditionalCharge', 'ilSpecificFieldsContainer', 'ilLoanNote',
                'tnLoanDate', 'tnLoanAmount', 'tnInterestRate', 'chargeTNAnnualFee', 'tnAnnualFeeRate', 'tnAnnualFeeRateContainer',
                'tnAdditionalChargeType', 'tnAdditionalCharge', 'tnSpecificFieldsContainer', 'tnLoanNote',
                'ohLoanDate', 'ohLoanAmount', 'ohAnnualInterestRate', 'ohAnnualRateContainer', 'chargeOHProcessingFee', 'ohProcessingFee', 'ohProcessingFeeAmountContainer',
                'ohCalculationMethod', 'ohSixMonthInterestRate', 'ohSixMonthRateContainer',
                'ohAdditionalChargeType', 'ohAdditionalCharge', 'ohSpecificFieldsContainer', 'ohLoanNote', 'ohMinReturnNote',
                'kyLoanDate', 'kyLoanAmount', 'kyAnnualInterestRate', 'chargeKYProcessingFee', 'kyProcessingFee', 'kyProcessingFeeAmountContainer',
                'kyAdditionalChargeType', 'kyAdditionalCharge', 'kySpecificFieldsContainer',
                'otherStateCalcOption', 'useOHStyleCalc', 'ohStyleInterestRateContainer', 'otherStateAnnualRate',
                'ohStyleProcessingFeeContainer', 'chargeOtherStateProcessingFee', 'otherStateProcessingFeeAmountContainer', 'otherStateProcessingFee',
                'coSpecificFieldsContainer', 'coLoanNote', 'appSubtitle',
                'isPaid', 'datePaidContainer', 'datePaid', 'actualPayoffReceivedContainer', 'actualPayoffReceived',
                'isDefaulted', 'defaultTypeContainer', 'defaultType', 'defaultDateContainer', 'defaultDate',
                'defaultFieldsRow2', 'recoveredAmountContainer', 'recoveredAmount', 'defaultReasonContainer', 'defaultReason', 'defaultNotesContainer', 'defaultNotes',
                'currentLoanId', 'saveLoanBtn', 'refinanceLoanBtn', 'printQuoteBtn',
                'results', 'principal', 'interestDcLabel', 'interestDC', 'additionalChargeLabel', 'additionalChargeDisplay',
                'ilAdminFeeSummaryContainer', 'ilAdminFeeSummary', 'totalPayoff', 'payoffOverrideIndicator',
                'perDiem', 'aprContainer', 'apr', 'monthlyRateContainer', 'monthlyRate', 'dailyRateContainer', 'dailyRate',
                'tilaRateContainer', 'tilaRate', 'daysToPayoff', 'payoffDate',
                'renewalSchedule', 'renewalTableBody', 'renewalPeriodHeader', 'renewalDateRangeHeader',
                'renewalStartingBalanceHeader', 'renewalInterestHeader', 'renewalAnnualFeesHeader', 'renewalDCHeader', 'renewalTotalHeader',
                'loanStatusInfo', 'paidNotice', 'refinancedNotice', 'defaultedNotice', 'cappedNotice', 'principalFromRolloverInfo',
                'perDiemBreakdownContainer', 'perDiemBreakdown',
                'coLoanStatus', 'ilLoanStatus', 'tnLoanStatus', 'ohLoanStatus', 'kyLoanStatus', // Status indicators
                'clearFormBtn', // Assuming a clear button exists with this ID
                // Refinance Modal elements
                'refinanceModal', 'refiOldLoanId', 'refiModalOldLoanNumber', 'refiModalOldLoanState',
                'refiModalOldLoanPayoff', 'refiDate', 'refiAdditionalPrincipal', 'refiNewLoanNumber',
                'refiNewCOChargesContainer', 'refiNewAdditionalChargeType', 'refiNewAdditionalCharge',
                'refiNewILChargesContainer', 'refiILCalcMethod6Month', 'refiILCalcMethodSimple', 'refiILCalcMethodCompound',
                'refi6MonthFields', 'refiNewILInterestRate', 'refiSimpleFields', 'refiNewILSimpleRate',
                'refiCompoundFields', 'refiNewILCompoundRate', 'refiChargeNewILAdminFee',
                'refiNewILAdminFeeAmountContainer', 'refiNewILAdminFee', 'refiNewILAdditionalChargeType', 'refiNewILAdditionalCharge',
                'refinanceForm'
            ];
            ids.forEach(id => {
                const el = document.getElementById(id);
                if (el) this.dom[id] = el;
                // else console.warn(`Element with ID '${id}' not found during DOM caching.`);
            });
        },

        addCurrencyFormattingToInputs: function() {
            const currencyInputIds = [
                'loanAmount', 'coLoanAmount', 'ilLoanAmount', 'tnLoanAmount', 'ohLoanAmount', 'kyLoanAmount',
                'additionalCharge', 'ilAdminFee', 'ohProcessingFee', 'kyProcessingFee', 'actualPayoffReceived',
                'refiAdditionalPrincipal', 'refiNewAdditionalCharge', 'refiNewILAdminFee', 'recoveredAmount',
                'otherStateProcessingFee'
            ];
            currencyInputIds.forEach(id => {
                if (this.dom[id]) AppUtils.addCurrencyFormatting(id); // Assuming AppUtils has this method
            });
        },

        addPercentageFormattingToInputs: function() {
            const percentageInputIds = [
                'ilInterestRate', 'refiNewILInterestRate', 'ilSimpleInterestRate', 'ilAnnualCompoundRate',
                'tnInterestRate', 'tnAnnualFeeRate',
                'ohAnnualInterestRate', 'kyAnnualInterestRate', 'otherStateAnnualRate'
            ];
            percentageInputIds.forEach(id => {
                if (this.dom[id]) {
                    const input = this.dom[id];
                    const blurHandler = function() {
                        if (this.dataset.skipBlur === 'true') { delete this.dataset.skipBlur; return; }
                        let value = this.value.trim();
                        if (value !== '') {
                            value = value.replace('%', '');
                            if (!isNaN(parseFloat(value))) this.value = value + '%';
                        }
                    };
                    input.addEventListener('blur', blurHandler);
                    input.addEventListener('focus', function() { this.value = this.value.replace('%', ''); });
                    input.addEventListener('input', function() { this.value = this.value.replace('%', ''); });
                    input.addEventListener('keydown', function(event) {
                        if (event.key === 'Enter') {
                            event.preventDefault();
                            const currentValue = this.value.replace('%', '');
                            if (currentValue && !isNaN(parseFloat(currentValue))) {
                                this.value = currentValue + '%';
                                this.dataset.skipBlur = 'true';
                                this.blur();
                                CalculatorUI.handleCalculationTrigger();
                            }
                        }
                    });
                }
            });
        },

        initializeDefaultDates: function() {
            const today = AppUtils.formatDateForInput(new Date());
            const dateFields = ['loanDate', 'coLoanDate', 'ilLoanDate', 'tnLoanDate', 'ohLoanDate', 'kyLoanDate', 'payoffDate', 'datePaid', 'refiDate', 'defaultDate'];
            dateFields.forEach(id => {
                if (this.dom[id]) this.dom[id].value = today;
            });
        },

        setupEventListeners: function() {
            // Form-wide validation and calculation triggers
            const calcTriggerFields = [
                'loanState', 'loanDate', 'loanAmount', // Hidden main ones
                'coLoanDate', 'coLoanAmount', 'additionalChargeType', 'additionalCharge',
                'ilLoanDate', 'ilLoanAmount', 'ilInterestRate', 'chargeILAdminFee', 'ilAdminFee',
                'useILSimpleInterest', 'ilSimpleInterestRate', 'useILAnnualCompound', 'ilAnnualCompoundRate',
                'ilAdditionalChargeType', 'ilAdditionalCharge',
                'tnLoanDate', 'tnLoanAmount', 'tnInterestRate', 'chargeTNAnnualFee', 'tnAnnualFeeRate',
                'tnAdditionalChargeType', 'tnAdditionalCharge',
                'ohLoanDate', 'ohLoanAmount', 'ohAnnualInterestRate', 'chargeOHProcessingFee', 'ohProcessingFee',
                'ohAdditionalChargeType', 'ohAdditionalCharge',
                'kyLoanDate', 'kyLoanAmount', 'kyAnnualInterestRate', 'chargeKYProcessingFee', 'kyProcessingFee',
                'kyAdditionalChargeType', 'kyAdditionalCharge',
                'useOHStyleCalc', 'otherStateAnnualRate', 'chargeOtherStateProcessingFee', 'otherStateProcessingFee',
                'payoffDate', 'isPaid', 'datePaid', 'actualPayoffReceived',
                'isDefaulted', 'defaultType', 'defaultDate', 'recoveredAmount'
            ];

            calcTriggerFields.forEach(id => {
                if (this.dom[id]) {
                    const eventType = (this.dom[id].type === 'date' || this.dom[id].tagName === 'SELECT' || this.dom[id].type === 'checkbox') ? 'change' : 'input';
                    this.dom[id].addEventListener(eventType, UIUtils.debounce(() => {
                        this.handleCalculationTrigger();
                        if (!['payoffDate', 'additionalCharge', 'ilAdminFee', 'tnAnnualFeeRate', 'ohProcessingFee', 'kyProcessingFee', 'actualPayoffReceived', 'recoveredAmount'].includes(id)) {
                            this.checkFormEligibility(); // Avoid revalidating non-critical fields on every input for eligibility
                        }
                    }, 250)); // Debounce input events

                    // Real-time validation on blur for text inputs and date inputs
                    if (this.dom[id].type === 'text' || this.dom[id].type === 'date' || this.dom[id].type === 'number') {
                         this.dom[id].addEventListener('blur', () => this.validateSingleField(id));
                    }
                }
            });

            // Specific toggles
            if (this.dom.loanState) this.dom.loanState.addEventListener('change', () => { this.toggleStateSpecificFields(); this.handleCalculationTrigger(); this.checkFormEligibility();});
            if (this.dom.chargeILAdminFee) this.dom.chargeILAdminFee.addEventListener('change', () => { this.toggleILAdminFeeAmount(); this.handleCalculationTrigger(); this.checkFormEligibility();});
            if (this.dom.useILSimpleInterest) this.dom.useILSimpleInterest.addEventListener('change', () => { this.toggleILSimpleInterest(); this.handleCalculationTrigger(); this.checkFormEligibility(); });
            if (this.dom.useILAnnualCompound) this.dom.useILAnnualCompound.addEventListener('change', () => { this.toggleILAnnualCompound(); this.handleCalculationTrigger(); this.checkFormEligibility(); });
            if (this.dom.chargeTNAnnualFee) this.dom.chargeTNAnnualFee.addEventListener('change', () => { this.toggleTNAnnualFeeRate(); this.handleCalculationTrigger(); this.checkFormEligibility();});
            if (this.dom.chargeOHProcessingFee) this.dom.chargeOHProcessingFee.addEventListener('change', () => { this.toggleOHProcessingFeeAmount(); this.handleCalculationTrigger(); this.checkFormEligibility();});
            if (this.dom.ohCalculationMethod) this.dom.ohCalculationMethod.addEventListener('change', () => { this.toggleOHCalculationMethod(); this.handleCalculationTrigger(); this.checkFormEligibility();});
            if (this.dom.chargeKYProcessingFee) this.dom.chargeKYProcessingFee.addEventListener('change', () => { this.toggleKYProcessingFeeAmount(); this.handleCalculationTrigger(); this.checkFormEligibility();});
            if (this.dom.useOHStyleCalc) this.dom.useOHStyleCalc.addEventListener('change', () => { this.toggleOHStyleCalc(); this.handleCalculationTrigger(); this.checkFormEligibility(); });
            if (this.dom.chargeOtherStateProcessingFee) this.dom.chargeOtherStateProcessingFee.addEventListener('change', () => { this.toggleOtherStateProcessingFee(); this.handleCalculationTrigger(); this.checkFormEligibility(); });


            if (this.dom.isPaid) this.dom.isPaid.addEventListener('change', () => { this.togglePaidFields(); this.handleCalculationTrigger(); this.checkFormEligibility();});
            if (this.dom.isDefaulted) this.dom.isDefaulted.addEventListener('change', () => { this.toggleDefaultFields(); this.handleCalculationTrigger(); this.checkFormEligibility();});
            if (this.dom.defaultType) this.dom.defaultType.addEventListener('change', () => { this.toggleDefaultRecoveredAmount(); this.handleCalculationTrigger(); this.checkFormEligibility();});

            // Buttons
            const clearButton = document.getElementById('clearFormBtn'); // Assuming the button has this ID
            if (clearButton) clearButton.addEventListener('click', () => this.clearForm());

            if (this.dom.saveLoanBtn) this.dom.saveLoanBtn.addEventListener('click', () => this.saveLoan());
            if (this.dom.refinanceLoanBtn) this.dom.refinanceLoanBtn.addEventListener('click', () => this.openRefinanceModal());
            if (this.dom.printQuoteBtn) this.dom.printQuoteBtn.addEventListener('click', () => this.printPayoffQuote());

            // Refinance Modal
            if (this.dom.refinanceForm) this.dom.refinanceForm.addEventListener('submit', (e) => this.handleRefinanceFormSubmit(e));
            if (this.dom.refiDate) this.dom.refiDate.addEventListener('change', () => this.updateRefiModalPayoff());
            const refiCloseButton = document.querySelector('#refinanceModal button[onclick="closeRefinanceModal()"]');
            if (refiCloseButton) {
                refiCloseButton.onclick = null; // Remove inline
                refiCloseButton.addEventListener('click', () => this.closeRefinanceModal());
            }
            if (this.dom.refiChargeNewILAdminFee) this.dom.refiChargeNewILAdminFee.addEventListener('change', () => this.toggleRefiNewILAdminFeeAmount());

            const refiILCalcMethodRadios = document.querySelectorAll('input[name="refiILCalcMethod"]');
            refiILCalcMethodRadios.forEach(radio => {
                radio.addEventListener('change', () => this.toggleRefiILMethodFields());
            });
        },

        validateSingleField: function(fieldId) {
            const field = this.dom[fieldId];
            if (!field) return true;
            const value = field.value.trim();
            let isValid = true;
            let message = '';
            UIUtils.clearError(fieldId); // Clear previous error/success

            switch(fieldId) {
                case 'firstName':
                case 'lastName':
                    if (!value) message = 'This field is required';
                    else if (value.length < 2) message = 'Must be at least 2 characters';
                    else if (!/^[a-zA-Z\s'-]+$/.test(value)) message = 'Invalid characters';
                    break;
                case 'loanNumber':
                    if (!value) message = 'Loan number is required';
                    else if (value.length < 3) message = 'Must be at least 3 characters';
                    break;
                case 'loanAmount': case 'coLoanAmount': case 'ilLoanAmount': case 'tnLoanAmount': case 'ohLoanAmount': case 'kyLoanAmount':
                case 'additionalCharge': case 'ilAdminFee': case 'ohProcessingFee': case 'kyProcessingFee': case 'actualPayoffReceived': case 'recoveredAmount': case 'otherStateProcessingFee':
                    const amount = parseFloat(AppUtils.unformatCurrency(value));
                    if (fieldId.includes('Amount') && !value && (fieldId === 'loanAmount' || fieldId === 'coLoanAmount' || fieldId === 'ilLoanAmount' || fieldId === 'tnLoanAmount' || fieldId === 'ohLoanAmount' || fieldId === 'kyLoanAmount')) message = 'Amount is required';
                    else if (value && (isNaN(amount) || (fieldId.includes('Amount') && amount <= 0 && (fieldId === 'loanAmount' || fieldId === 'coLoanAmount' || fieldId === 'ilLoanAmount' || fieldId === 'tnLoanAmount' || fieldId === 'ohLoanAmount' || fieldId === 'kyLoanAmount')))) message = 'Must be a positive number';
                    else if (value && amount < 0 && !fieldId.includes('recoveredAmount') && !fieldId.includes('actualPayoffReceived')) message = 'Cannot be negative'; // Allow 0 for some optional fees
                    else if (value && amount > 500000 && fieldId.includes('Amount')) message = 'Amount too high? Please verify.';
                    break;
                case 'payoffDate': case 'loanDate': case 'coLoanDate': case 'ilLoanDate': case 'tnLoanDate': case 'ohLoanDate': case 'kyLoanDate': case 'datePaid': case 'defaultDate':
                    if (!value) message = 'Date is required';
                    else {
                        const date = new Date(value + "T00:00:00"); // Ensure parsed as local date
                        if (isNaN(date.getTime())) message = 'Invalid date format';
                        else if (fieldId === 'payoffDate') {
                            const loanDateVal = CalculatorState.formData.loanDate;
                            if (loanDateVal && date < new Date(loanDateVal + "T00:00:00")) message = 'Payoff date must be on or after loan date';
                        }
                    }
                    break;
                case 'ilInterestRate': case 'ilSimpleInterestRate': case 'ilAnnualCompoundRate': case 'tnInterestRate': case 'ohAnnualInterestRate': case 'kyAnnualInterestRate': case 'otherStateAnnualRate':
                    const rate = parseFloat(value.replace('%', ''));
                    if (!value) message = 'Rate is required';
                    else if (isNaN(rate) || rate <= 0) message = 'Must be a positive percentage';
                    else if (rate > 200) message = 'Rate seems too high';
                    break;
                case 'tnAnnualFeeRate':
                    const feeRate = parseFloat(value.replace('%', ''));
                     if (this.dom.chargeTNAnnualFee.checked && !value) message = 'Rate is required if charging fee';
                    else if (value && (isNaN(feeRate) || feeRate < 0 || feeRate > 100)) message = 'Must be between 0-100%';
                    break;
            }

            if (message) {
                UIUtils.showError(fieldId, message);
                isValid = false;
            } else if (value) { // Show success only if there's a value and no error
                UIUtils.clearError(fieldId, true);
            }
            this.checkFormEligibility(); // Update save button state
            return isValid;
        },

        validateAllFields: function(displayErrors = true, requirePayoffDate = true) {
            if(displayErrors) UIUtils.clearAllErrors(['firstName', 'lastName', 'loanNumber', 'loanDate', 'coLoanDate', 'ilLoanDate', 'tnLoanDate', 'ohLoanDate', 'kyLoanDate', 'loanAmount', 'coLoanAmount', 'ilLoanAmount', 'tnLoanAmount', 'ohLoanAmount', 'kyLoanAmount', 'payoffDate', 'datePaid', 'actualPayoffReceived', 'ilInterestRate', 'ilAdminFee', 'tnInterestRate', 'tnAnnualFeeRate', 'ohAnnualInterestRate', 'ohProcessingFee', 'kyAnnualInterestRate', 'kyProcessingFee', 'defaultDate', 'recoveredAmount', 'ilSimpleInterestRate', 'ilAnnualCompoundRate', 'otherStateAnnualRate']);

            let isValid = true;
            const state = CalculatorState.formData.loanState;

            // Validate common fields
            ['firstName', 'lastName', 'loanNumber'].forEach(id => {
                if (!this.validateSingleField(id) && displayErrors) isValid = false;
            });

            // Validate state-specific date and amount
            const activeDateId = state.toLowerCase() + 'LoanDate';
            const activeAmountId = state.toLowerCase() + 'LoanAmount';
            if (!this.validateSingleField(this.dom[activeDateId] ? activeDateId : 'loanDate') && displayErrors) isValid = false;
            if (!this.validateSingleField(this.dom[activeAmountId] ? activeAmountId : 'loanAmount') && displayErrors) isValid = false;


            if (requirePayoffDate && !this.validateSingleField('payoffDate') && displayErrors) isValid = false;

            if (state === 'IL' || (!['CO', 'TN', 'OH', 'KY'].includes(state) && !CalculatorState.formData.useOHStyleCalcForOther) ) {
                if (CalculatorState.formData.useILSimpleInterest) {
                     if (!this.validateSingleField('ilSimpleInterestRate') && displayErrors) isValid = false;
                } else if (CalculatorState.formData.useILAnnualCompound) {
                     if (!this.validateSingleField('ilAnnualCompoundRate') && displayErrors) isValid = false;
                } else {
                     if (!this.validateSingleField('ilInterestRate') && displayErrors) isValid = false;
                }
                if (CalculatorState.formData.chargeILAdminFee && !this.validateSingleField('ilAdminFee') && displayErrors) isValid = false;
            } else if (state === 'TN') {
                if (!this.validateSingleField('tnInterestRate') && displayErrors) isValid = false;
                if (CalculatorState.formData.chargeTNAnnualFee && !this.validateSingleField('tnAnnualFeeRate') && displayErrors) isValid = false;
            } else if (state === 'OH') {
                if (!this.validateSingleField('ohAnnualInterestRate') && displayErrors) isValid = false;
                if (CalculatorState.formData.chargeOHProcessingFee && !this.validateSingleField('ohProcessingFee') && displayErrors) isValid = false;
            } else if (state === 'KY') {
                if (!this.validateSingleField('kyAnnualInterestRate') && displayErrors) isValid = false;
                if (CalculatorState.formData.chargeKYProcessingFee && !this.validateSingleField('kyProcessingFee') && displayErrors) isValid = false;
            } else if (!['CO'].includes(state) && CalculatorState.formData.useOHStyleCalcForOther) { // "Other" state using OH style
                if (!this.validateSingleField('otherStateAnnualRate') && displayErrors) isValid = false;
                if (CalculatorState.formData.chargeOtherStateProcessingFee && !this.validateSingleField('otherStateProcessingFee') && displayErrors) isValid = false;
            }


            if (CalculatorState.isPaid && !this.validateSingleField('datePaid') && displayErrors) isValid = false;
            if (CalculatorState.isDefaulted) {
                if (!this.validateSingleField('defaultDate') && displayErrors) isValid = false;
                if (CalculatorState.formData.defaultType === 'partial' && !this.validateSingleField('recoveredAmount') && displayErrors) isValid = false;
            }
            return isValid;
        },

        handleCalculationTrigger: function() {
            CalculatorState.updateFromDOM(); // Sync DOM to state.formData
            if (!this.validateAllFields(false, !CalculatorState.isPaid && !CalculatorState.isDefaulted)) { // Don't require payoffDate if paid/defaulted for calc
                if(this.dom.results) this.dom.results.classList.add('hidden');
                if(this.dom.renewalSchedule) this.dom.renewalSchedule.classList.add('hidden');
                if(this.dom.perDiemBreakdown) this.dom.perDiemBreakdown.innerHTML = '';
                if(this.dom.perDiemBreakdownContainer) this.dom.perDiemBreakdownContainer.classList.add('hidden');
                if(this.dom.printQuoteBtn) this.dom.printQuoteBtn.disabled = true;
                this.updateLoanStatusDisplay();
                // PaymentsTab.updatePaymentsSchedule(null, null); // Clear payment schedule
                // ChartService.updateAllCharts(null, null, App.allLoans, App.activeTab); // Clear charts
                return;
            }

            if (this.dom.printQuoteBtn) this.dom.printQuoteBtn.disabled = false;

            const loanDetailsForCalc = {
                loanAmount: CalculatorState.formData.loanAmount,
                loanDate: CalculatorState.formData.loanDate,
                state: CalculatorState.formData.loanState,
                additionalCharge: 0, // This will be state-specific below
                accumulated_additional_charges: App.currentLoadedLoanForCalc ? (App.currentLoadedLoanForCalc.accumulated_additional_charges || 0) : 0,

                // IL-like states that use IL calculation methods
                il_interest_rate: ['IL', 'AZ', 'FL', 'MI', 'MN', 'MO', 'NY', 'TX', 'VA', 'WI'].includes(CalculatorState.formData.loanState) ? (parseFloat(CalculatorState.formData.ilInterestRate) / 100) : null,
                il_admin_fee: ['IL', 'AZ', 'FL', 'MI', 'MN', 'MO', 'NY', 'TX', 'VA', 'WI'].includes(CalculatorState.formData.loanState) && CalculatorState.formData.chargeILAdminFee ? parseFloat(CalculatorState.formData.ilAdminFee) : 0,
                il_use_simple_interest: CalculatorState.formData.useILSimpleInterest,
                il_simple_interest_rate: CalculatorState.formData.useILSimpleInterest ? (parseFloat(CalculatorState.formData.ilSimpleInterestRate) / 100) : null,
                il_use_annual_compound: CalculatorState.formData.useILAnnualCompound,
                il_annual_compound_rate: CalculatorState.formData.useILAnnualCompound ? (parseFloat(CalculatorState.formData.ilAnnualCompoundRate) / 100) : null,

                tn_interest_rate: CalculatorState.formData.loanState === 'TN' ? (parseFloat(CalculatorState.formData.tnInterestRate) / 100) : null,
                tn_annual_fee_rate: CalculatorState.formData.loanState === 'TN' && CalculatorState.formData.chargeTNAnnualFee ? parseFloat(CalculatorState.formData.tnAnnualFeeRate) : 0, // Already a percentage

                oh_annual_interest_rate: ['OH', 'IN'].includes(CalculatorState.formData.loanState) ? (parseFloat(CalculatorState.formData.ohAnnualInterestRate) / 100) : null,
                oh_processing_fee: ['OH', 'IN'].includes(CalculatorState.formData.loanState) && CalculatorState.formData.chargeOHProcessingFee ? parseFloat(CalculatorState.formData.ohProcessingFee) : 0,

                ky_annual_interest_rate: CalculatorState.formData.loanState === 'KY' ? (parseFloat(CalculatorState.formData.kyAnnualInterestRate) / 100) : null,
                ky_processing_fee: CalculatorState.formData.loanState === 'KY' && CalculatorState.formData.chargeKYProcessingFee ? parseFloat(CalculatorState.formData.kyProcessingFee) : 0,

                // Only truly "other" states (not IL-like, not IN) should use OH-style calc
                use_oh_style_calc: (!['CO', 'IL', 'TN', 'OH', 'KY', 'IN', 'AZ', 'FL', 'MI', 'MN', 'MO', 'NY', 'TX', 'VA', 'WI'].includes(CalculatorState.formData.loanState)) ? CalculatorState.formData.useOHStyleCalcForOther : false,
                other_state_annual_rate: (!['CO', 'IL', 'TN', 'OH', 'KY', 'IN', 'AZ', 'FL', 'MI', 'MN', 'MO', 'NY', 'TX', 'VA', 'WI'].includes(CalculatorState.formData.loanState) && CalculatorState.formData.useOHStyleCalcForOther) ? (parseFloat(CalculatorState.formData.otherStateAnnualRate) / 100) : null,
                other_state_processing_fee: (!['CO', 'IL', 'TN', 'OH', 'KY', 'IN', 'AZ', 'FL', 'MI', 'MN', 'MO', 'NY', 'TX', 'VA', 'WI'].includes(CalculatorState.formData.loanState) && CalculatorState.formData.useOHStyleCalcForOther && CalculatorState.formData.chargeOtherStateProcessingFee) ? parseFloat(CalculatorState.formData.otherStateProcessingFee) : 0,
            };

            // Set state-specific additional charge
            if (loanDetailsForCalc.state === 'CO') loanDetailsForCalc.additionalCharge = parseFloat(CalculatorState.formData.additionalCharge) || 0;
            else if (loanDetailsForCalc.state === 'IL') loanDetailsForCalc.additionalCharge = parseFloat(AppUtils.unformatCurrency(this.dom.ilAdditionalCharge.value)) || 0;
            else if (loanDetailsForCalc.state === 'TN') loanDetailsForCalc.additionalCharge = parseFloat(AppUtils.unformatCurrency(this.dom.tnAdditionalCharge.value)) || 0;
            else if (loanDetailsForCalc.state === 'OH') loanDetailsForCalc.additionalCharge = parseFloat(AppUtils.unformatCurrency(this.dom.ohAdditionalCharge.value)) || 0;
            else if (loanDetailsForCalc.state === 'IN') loanDetailsForCalc.additionalCharge = parseFloat(AppUtils.unformatCurrency(this.dom.ohAdditionalCharge.value)) || 0; // IN uses OH form
            else if (loanDetailsForCalc.state === 'KY') loanDetailsForCalc.additionalCharge = parseFloat(AppUtils.unformatCurrency(this.dom.kyAdditionalCharge.value)) || 0;
            else { // Other states default to using IL's additional charge fields for now
                loanDetailsForCalc.additionalCharge = parseFloat(AppUtils.unformatCurrency(this.dom.ilAdditionalCharge.value)) || 0;
            }


            let effectivePayoffDateForCalc = CalculatorState.formData.payoffDate;
            let dateClosedForCalc = null;
            let actualPayoffOverrideForCalc = null;

            if (CalculatorState.isRefinanced && App.currentLoadedLoanForCalc && App.currentLoadedLoanForCalc.dateRefinanced) {
                dateClosedForCalc = App.currentLoadedLoanForCalc.dateRefinanced;
                effectivePayoffDateForCalc = dateClosedForCalc;
                // Refinanced loans use calculated payoff, not override, for rollover amount
            } else if (CalculatorState.isPaid && CalculatorState.formData.datePaid) {
                dateClosedForCalc = CalculatorState.formData.datePaid;
                effectivePayoffDateForCalc = dateClosedForCalc;
                if (CalculatorState.formData.actualPayoffReceived && !isNaN(parseFloat(CalculatorState.formData.actualPayoffReceived)) && parseFloat(CalculatorState.formData.actualPayoffReceived) >=0) {
                    actualPayoffOverrideForCalc = parseFloat(CalculatorState.formData.actualPayoffReceived);
                }
            } else if (CalculatorState.isDefaulted && CalculatorState.formData.defaultDate) {
                dateClosedForCalc = CalculatorState.formData.defaultDate; // Defaulted loans use default date for payoff calc
                effectivePayoffDateForCalc = dateClosedForCalc;
                // Defaulted loans use calculated payoff unless partially recovered, then that's separate.
            }

            CalculatorState.calculationResults = CalculatorLogic.calculateFullLoanDetails(
                loanDetailsForCalc,
                effectivePayoffDateForCalc,
                CalculatorState.isPaid,
                CalculatorState.isRefinanced,
                actualPayoffOverrideForCalc,
                false, // Not for table display
                dateClosedForCalc
            );

            this.updateResultsDisplay();
            this.updateLoanStatusDisplay();
            this.updateRenewalScheduleDisplay();
            this.updatePerDiemBreakdown();

            // Update other tabs that depend on calculator results
            if (App.activeTab === 'payments') PaymentsTab.updatePaymentsSchedule(CalculatorState.calculationResults, App.currentLoadedLoanForCalc);
            if (App.activeTab === 'charts') ChartService.updateAllCharts(CalculatorState.calculationResults, App.currentLoadedLoanForCalc, App.allLoans, App.activeTab);
        },

        updateResultsDisplay: function() {
            const results = CalculatorState.calculationResults;
            if (!results || !this.dom.results) return;

            this.dom.results.classList.remove('hidden');
            this.dom.principal.textContent = AppUtils.formatCurrency(results.principal);
            this.dom.interestDC.textContent = AppUtils.formatCurrency(results.totalInterest + results.totalDC);
            this.dom.additionalChargeDisplay.textContent = AppUtils.formatCurrency(results.additionalCharges); // Current + accumulated

            if (this.dom.ilAdminFeeSummary) { // Check if element exists
                 this.dom.ilAdminFeeSummary.textContent = AppUtils.formatCurrency(
                    (CalculatorState.formData.loanState === 'IL' ||
                     CalculatorState.formData.loanState === 'TN' || // TN Annual Fees shown here
                     CalculatorState.formData.loanState === 'OH' || // OH Processing Fee shown here
                     CalculatorState.formData.loanState === 'KY' || // KY Processing Fee shown here
                     (!['CO', 'TN', 'OH', 'KY'].includes(CalculatorState.formData.loanState) && !CalculatorState.formData.useOHStyleCalcForOther) || // "Other" state using IL-style admin fee
                     (!['CO', 'IL', 'TN', 'OH', 'KY'].includes(CalculatorState.formData.loanState) && CalculatorState.formData.useOHStyleCalcForOther) // "Other" state using OH-style processing fee
                    ) ? results.ilAdminFeeCharged : 0
                );
            }


            const displayPayoff = (results.actualPayoffOverride != null && results.isPaid)
                ? results.actualPayoffOverride
                : results.totalPayoff;
            this.dom.totalPayoff.textContent = AppUtils.formatCurrency(displayPayoff);

            let overrideText = '(Calculated)';
            if (results.isPaid && results.actualPayoffOverride != null) overrideText = '(Actual Paid)';
            else if (results.isRefinanced && App.currentLoadedLoanForCalc && App.currentLoadedLoanForCalc.actualPayoffReceived != null) {
                 // For refinanced, the "actualPayoffReceived" on the OLD loan is the rollover amount
                 this.dom.totalPayoff.textContent = AppUtils.formatCurrency(App.currentLoadedLoanForCalc.actualPayoffReceived);
                 overrideText = '(Rolled Over Amt)';
            } else if (results.isRefinanced) {
                 overrideText = '(Rolled Over Amt)'; // If no specific override, still show calculated as rolled.
            } else if (results.isDefaulted && results.defaultType === 'partial' && results.recoveredAmount > 0) {
                this.dom.totalPayoff.textContent = AppUtils.formatCurrency(results.recoveredAmount); // Show recovered amount as "payoff"
                overrideText = '(Recovered Amt)';
            } else if (results.isDefaulted) {
                 this.dom.totalPayoff.textContent = AppUtils.formatCurrency(results.totalPayoff); // Show calculated loss as payoff
                 overrideText = '(Default Loss)';
            }
            this.dom.payoffOverrideIndicator.textContent = overrideText;

            this.dom.perDiem.textContent = AppUtils.formatCurrency(results.perDiemRate);
            this.dom.apr.textContent = AppUtils.formatPercent(results.apr);
            this.dom.monthlyRate.textContent = AppUtils.formatPercent(results.monthlyRate);
            this.dom.dailyRate.textContent = AppUtils.formatPercent(results.dailyRate);
            if(this.dom.tilaRate) this.dom.tilaRate.textContent = AppUtils.formatPercent(results.tilaRate || 0);
            this.dom.daysToPayoff.textContent = results.totalDays + ' days';
        },

        updateRenewalScheduleDisplay: function() {
            const results = CalculatorState.calculationResults;
            const loanState = CalculatorState.formData.loanState;
            if (!results || !this.dom.renewalSchedule || !this.dom.renewalTableBody) return;

            this.dom.renewalSchedule.classList.remove('hidden');
            this.dom.renewalTableBody.innerHTML = '';

            results.periods.forEach(detail => {
                const row = this.dom.renewalTableBody.insertRow();
                let cellsHtml = `
                    <td class="border dark:border-slate-600 p-2">${detail.period}</td>
                    <td class="border dark:border-slate-600 p-2">${detail.startDate} - ${detail.endDate}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(detail.startingBalance)}</td>
                    <td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(detail.interest)}</td>`;

                if (loanState === 'TN') {
                    cellsHtml += `<td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(detail.annualFees || 0)}</td>`;
                } else {
                     cellsHtml += `<td class="border dark:border-slate-600 p-2 text-right hidden">${AppUtils.formatCurrency(0)}</td>`; // Placeholder for TN Annual Fees
                }

                if (loanState === 'CO') {
                    cellsHtml += `<td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(detail.dc)}</td>`;
                } else {
                    cellsHtml += `<td class="border dark:border-slate-600 p-2 text-right hidden">${AppUtils.formatCurrency(0)}</td>`; // Placeholder for CO DC
                }
                cellsHtml += `<td class="border dark:border-slate-600 p-2 text-right">${AppUtils.formatCurrency(detail.endingBalance)}</td>`;
                row.innerHTML = cellsHtml;

                // Hide/show columns based on state
                row.cells[4].style.display = (loanState === 'TN') ? 'table-cell' : 'none';
                row.cells[5].style.display = (loanState === 'CO') ? 'table-cell' : 'none';
            });

            // Toggle header visibility
            if(this.dom.renewalDCHeader) this.dom.renewalDCHeader.style.display = (loanState === 'CO') ? 'table-cell' : 'none';
            if(this.dom.renewalAnnualFeesHeader) this.dom.renewalAnnualFeesHeader.style.display = (loanState === 'TN') ? 'table-cell' : 'none';
        },

        updatePerDiemBreakdown: function() {
            const results = CalculatorState.calculationResults;
            if (!results || !this.dom.perDiemBreakdownContainer || !this.dom.perDiemBreakdown) return;

            this.dom.perDiemBreakdown.innerHTML = '';
            const showPerDiem = results.perDiemRate > 0 && !results.isPaid && !results.isRefinanced && !results.exceedsMaxPeriodCap;
            this.dom.perDiemBreakdownContainer.classList.toggle('hidden', !showPerDiem);

            if (showPerDiem) {
                for (let i = 0; i < 3; i++) { // Show next 3 days
                    const nextDate = new Date(CalculatorState.formData.payoffDate + "T00:00:00");
                    nextDate.setDate(nextDate.getDate() + i + 1);
                    const nextPayoff = results.totalPayoff + (results.perDiemRate * (i + 1));
                    const div = document.createElement('div');
                    div.textContent = `${AppUtils.formatDateForInput(nextDate)}: ${AppUtils.formatCurrency(nextPayoff)}`;
                    this.dom.perDiemBreakdown.appendChild(div);
                }
            }
        },

        // ... other UI update functions for calculator tab ...
        // ... (toggleStateSpecificFields, toggleILAdminFeeAmount, etc. - these will largely call CalculatorState and then re-render parts of the UI or trigger full calculation)

        // Example of how a toggle function would work:
        toggleStateSpecificFields: function() {
            CalculatorState.updateFromDOM(); // Get current state selection
            const state = CalculatorState.formData.loanState;

            // Hide all state specific sections first
            [this.dom.coSpecificFieldsContainer, this.dom.ilSpecificFieldsContainer, this.dom.tnSpecificFieldsContainer, this.dom.ohSpecificFieldsContainer, this.dom.kySpecificFieldsContainer].forEach(el => {
                if(el) el.style.display = 'none';
            });
            [this.dom.coLoanNote, this.dom.ilLoanNote, this.dom.tnLoanNote, this.dom.ohLoanNote, this.dom.ohMinReturnNote].forEach(el => {
                if(el) el.style.display = 'none';
            });
            if(this.dom.otherStateCalcOption) this.dom.otherStateCalcOption.style.display = 'none';


            let appSubtitleText = "Multi-user server version.";
            let interestDcLabelText = "Interest & DC";
            let additionalChargeLabelText = "Additional Charge";
            let showIlAdminFeeSummary = false;
            let showApr = false;
            let renewalDcHeaderVisible = false;
            let renewalAnnualFeeHeaderVisible = false;

            if (state === 'CO') {
                if(this.dom.coSpecificFieldsContainer) this.dom.coSpecificFieldsContainer.style.display = 'block';
                if(this.dom.coLoanNote) this.dom.coLoanNote.style.display = 'block';
                appSubtitleText = "Multi-user server version. For loans after April 25, 2016 (CO).";
                interestDcLabelText = "Interest & DC (CO)";
                additionalChargeLabelText = "Additional Charge (CO/Other)";
                showApr = true;
                renewalDcHeaderVisible = true;
                this.syncStateSpecificFieldsToMainForm('co');
            } else if (state === 'IL') {
                if(this.dom.ilSpecificFieldsContainer) this.dom.ilSpecificFieldsContainer.style.display = 'block';
                if(this.dom.ilLoanNote) this.dom.ilLoanNote.style.display = 'block';
                appSubtitleText = "Multi-user server version. Illinois (IL) loan calculations active.";
                interestDcLabelText = "Total Interest (IL)";
                additionalChargeLabelText = "Other Charges (IL)";
                showIlAdminFeeSummary = true;
                if(this.dom.ilAdminFeeSummary) this.dom.ilAdminFeeSummary.previousElementSibling.textContent = 'IL Admin Fee';
                this.syncStateSpecificFieldsToMainForm('il');
                 // For new IL loans, auto-check the admin fee and ensure it's $75
                if (!App.currentLoadedLoanForCalc || !App.currentLoadedLoanForCalc.id) {
                    if(this.dom.chargeILAdminFee) this.dom.chargeILAdminFee.checked = true;
                    if(this.dom.ilAdminFee) this.dom.ilAdminFee.value = AppUtils.formatCurrencyInput('75.00');
                    this.toggleILAdminFeeAmount();
                }

            } else if (state === 'TN') {
                if(this.dom.tnSpecificFieldsContainer) this.dom.tnSpecificFieldsContainer.style.display = 'block';
                if(this.dom.tnLoanNote) this.dom.tnLoanNote.style.display = 'block';
                appSubtitleText = "Multi-user server version. Tennessee (TN) loan calculations active.";
                interestDcLabelText = "Total Interest + Annual Fees (TN)";
                additionalChargeLabelText = "Other Charges (TN)";
                showIlAdminFeeSummary = true; // TN Annual fees will be shown here
                if(this.dom.ilAdminFeeSummary) this.dom.ilAdminFeeSummary.previousElementSibling.textContent = 'TN Annual Fees';
                renewalAnnualFeeHeaderVisible = true;
                this.syncStateSpecificFieldsToMainForm('tn');
            } else if (state === 'OH') {
                if(this.dom.ohSpecificFieldsContainer) this.dom.ohSpecificFieldsContainer.style.display = 'block';
                if(this.dom.ohLoanNote) this.dom.ohLoanNote.style.display = 'block';
                if(this.dom.ohMinReturnNote) this.dom.ohMinReturnNote.style.display = 'block';
                appSubtitleText = "Multi-user server version. Ohio (OH) loan calculations active.";
                interestDcLabelText = "Funding Charge (OH)";
                additionalChargeLabelText = "Other Charges (OH)";
                showIlAdminFeeSummary = true; // OH Processing Fee will be shown here
                if(this.dom.ilAdminFeeSummary) this.dom.ilAdminFeeSummary.previousElementSibling.textContent = 'OH Processing Fee';
                if(this.dom.coLoanAmountLabel) this.dom.coLoanAmountLabel.textContent = 'Loan Amount Before Processing Fee *'; // Generic one
                if(this.dom.ohLoanAmountLabel) this.dom.ohLoanAmountLabel.textContent = 'Loan Amount Before Processing Fee *';
                renewalAnnualFeeHeaderVisible = true; // Re-using for OH "Other Charges"
                if(this.dom.renewalAnnualFeesHeader) this.dom.renewalAnnualFeesHeader.textContent = 'Other Charges';
                if(this.dom.renewalDateRangeHeader) this.dom.renewalDateRangeHeader.textContent = 'Date';
                if(this.dom.renewalStartingBalanceHeader) this.dom.renewalStartingBalanceHeader.textContent = 'Principal';
                if(this.dom.renewalTotalHeader) this.dom.renewalTotalHeader.textContent = 'Total Payments';
                this.syncStateSpecificFieldsToMainForm('oh');
            } else if (state === 'KY') {
                if(this.dom.kySpecificFieldsContainer) this.dom.kySpecificFieldsContainer.style.display = 'block';
                // No KY-specific loan note in original HTML, can add if needed.
                appSubtitleText = "Multi-user server version. Kentucky (KY) loan calculations active.";
                interestDcLabelText = "Funding Charge (KY)";
                additionalChargeLabelText = "Other Charges (KY)";
                showIlAdminFeeSummary = true; // KY Processing Fee will be shown here
                if(this.dom.ilAdminFeeSummary) this.dom.ilAdminFeeSummary.previousElementSibling.textContent = 'KY Processing Fee';
                if(this.dom.coLoanAmountLabel) this.dom.coLoanAmountLabel.textContent = 'Loan Amount Before Processing Fee *';
                if(this.dom.kyLoanAmountLabel) this.dom.kyLoanAmountLabel.textContent = 'Loan Amount Before Processing Fee *';
                renewalAnnualFeeHeaderVisible = true; // Re-using for KY "Other Charges"
                if(this.dom.renewalAnnualFeesHeader) this.dom.renewalAnnualFeesHeader.textContent = 'Other Charges';
                if(this.dom.renewalDateRangeHeader) this.dom.renewalDateRangeHeader.textContent = 'Date';
                if(this.dom.renewalStartingBalanceHeader) this.dom.renewalStartingBalanceHeader.textContent = 'Principal';
                if(this.dom.renewalTotalHeader) this.dom.renewalTotalHeader.textContent = 'Total Payments';
                this.syncStateSpecificFieldsToMainForm('ky');
            } else if (state === 'IN') {
                // Indiana uses OH-style calculation (39% annual compound, $100 processing fee, 10% min return)
                if(this.dom.ohSpecificFieldsContainer) this.dom.ohSpecificFieldsContainer.style.display = 'block';
                if(this.dom.ohMinReturnNote) this.dom.ohMinReturnNote.style.display = 'block';
                appSubtitleText = "Multi-user server version. Indiana (IN) loan calculations active.";
                interestDcLabelText = "Funding Charge (IN)";
                additionalChargeLabelText = "Other Charges (IN)";
                showIlAdminFeeSummary = true; // IN Processing Fee will be shown here
                if(this.dom.ilAdminFeeSummary) this.dom.ilAdminFeeSummary.previousElementSibling.textContent = 'IN Processing Fee';
                if(this.dom.coLoanAmountLabel) this.dom.coLoanAmountLabel.textContent = 'Loan Amount Before Processing Fee *';
                if(this.dom.ohLoanAmountLabel) this.dom.ohLoanAmountLabel.textContent = 'Loan Amount Before Processing Fee *';
                renewalAnnualFeeHeaderVisible = true;
                if(this.dom.renewalAnnualFeesHeader) this.dom.renewalAnnualFeesHeader.textContent = 'Other Charges';
                if(this.dom.renewalDateRangeHeader) this.dom.renewalDateRangeHeader.textContent = 'Date';
                if(this.dom.renewalStartingBalanceHeader) this.dom.renewalStartingBalanceHeader.textContent = 'Principal';
                if(this.dom.renewalTotalHeader) this.dom.renewalTotalHeader.textContent = 'Total Payments';
                // Set IN defaults for new loans: 39% rate, $100 processing fee
                if (!App.currentLoadedLoanForCalc || !App.currentLoadedLoanForCalc.id) {
                    if(this.dom.ohAnnualInterestRate) this.dom.ohAnnualInterestRate.value = '39%';
                    if(this.dom.chargeOHProcessingFee) this.dom.chargeOHProcessingFee.checked = true;
                    if(this.dom.ohProcessingFee) this.dom.ohProcessingFee.value = AppUtils.formatCurrencyInput('100.00');
                    this.toggleOHProcessingFeeAmount();
                }
                this.syncStateSpecificFieldsToMainForm('oh'); // Use OH field syncing for IN
            } else { // For "Other" states, default to IL-like structure but allow OH-style calc
                if(this.dom.ilSpecificFieldsContainer) this.dom.ilSpecificFieldsContainer.style.display = 'block'; // Reuse IL structure
                if(this.dom.ilLoanNote) this.dom.ilLoanNote.style.display = 'block';
                if(this.dom.otherStateCalcOption) this.dom.otherStateCalcOption.style.display = 'grid';
                const stateName = App.ALL_STATES ? (App.ALL_STATES[state] || state) : state;
                appSubtitleText = `Multi-user server version. ${stateName} loan calculations active.`;
                interestDcLabelText = `Total Interest (${stateName})`;
                additionalChargeLabelText = `Other Charges (${stateName})`;
                showIlAdminFeeSummary = true;
                if(this.dom.ilAdminFeeSummary) this.dom.ilAdminFeeSummary.previousElementSibling.textContent = `${stateName} Admin/Proc. Fee`;
                this.syncStateSpecificFieldsToMainForm('il'); // Sync from IL fields as a base
                this.toggleOHStyleCalc(); // This will show/hide relevant fields for "Other"
            }

            // Update common UI elements
            if(this.dom.appSubtitle) this.dom.appSubtitle.textContent = appSubtitleText;
            if(this.dom.interestDcLabel) this.dom.interestDcLabel.textContent = interestDcLabelText;
            if(this.dom.additionalChargeLabel) this.dom.additionalChargeLabel.textContent = additionalChargeLabelText;
            if(this.dom.ilAdminFeeSummaryContainer) this.dom.ilAdminFeeSummaryContainer.style.display = showIlAdminFeeSummary ? 'grid' : 'none';
            if(this.dom.aprContainer) this.dom.aprContainer.style.display = showApr ? 'block' : 'none'; // Or 'flex' if that's the layout
            if(this.dom.monthlyRateContainer) this.dom.monthlyRateContainer.style.display = showApr ? 'block' : 'none';
            if(this.dom.dailyRateContainer) this.dom.dailyRateContainer.style.display = showApr ? 'block' : 'none';
            if(this.dom.tilaRateContainer) this.dom.tilaRateContainer.style.display = showApr ? 'block' : 'none';

            // Renewal Schedule Headers
            if(this.dom.renewalDCHeader) this.dom.renewalDCHeader.style.display = renewalDcHeaderVisible ? 'table-cell' : 'none';
            if(this.dom.renewalAnnualFeesHeader) this.dom.renewalAnnualFeesHeader.style.display = renewalAnnualFeeHeaderVisible ? 'table-cell' : 'none';

            // Ensure other toggles are also called
            this.toggleILAdminFeeAmount();
            this.toggleTNAnnualFeeRate();
            this.toggleOHProcessingFeeAmount();
            this.toggleKYProcessingFeeAmount();
            this.updateLoanStatusIndicators(); // Update status based on new state context
        },

        syncStateSpecificFieldsToMainForm: function(statePrefix) {
            const dateEl = this.dom[statePrefix + 'LoanDate'];
            const amountEl = this.dom[statePrefix + 'LoanAmount'];

            if (dateEl && this.dom.loanDate) {
                this.dom.loanDate.value = dateEl.value;
                CalculatorState.formData.loanDate = dateEl.value;
            }
            if (amountEl && this.dom.loanAmount) {
                this.dom.loanAmount.value = amountEl.value; // Keep formatted value for hidden main field
                CalculatorState.formData.loanAmount = AppUtils.unformatCurrency(amountEl.value);
            }
        },

        toggleILAdminFeeAmount: function() {
            const chargeFee = this.dom.chargeILAdminFee ? this.dom.chargeILAdminFee.checked : false;
            const amountContainer = this.dom.ilAdminFeeAmountContainer;
            const loanState = CalculatorState.formData.loanState;
            const isILOrOtherDefault = (loanState === 'IL' || (!['CO', 'TN', 'OH', 'KY'].includes(loanState) && !CalculatorState.formData.useOHStyleCalcForOther));
            
            // Check if there's an existing admin fee value that should keep the field visible
            const hasAdminFeeValue = this.dom.ilAdminFee && parseFloat(this.dom.ilAdminFee.value || '0') > 0;

            if (amountContainer) {
                if ((chargeFee || hasAdminFeeValue) && isILOrOtherDefault) {
                    amountContainer.style.display = 'block';
                    // If there's a value but checkbox isn't checked, check it
                    if (hasAdminFeeValue && this.dom.chargeILAdminFee && !this.dom.chargeILAdminFee.checked) {
                        this.dom.chargeILAdminFee.checked = true;
                    }
                } else {
                    amountContainer.style.display = 'none';
                    if (this.dom.ilAdminFee && !hasAdminFeeValue) {
                        this.dom.ilAdminFee.value = AppUtils.formatCurrencyInput('0');
                        CalculatorState.formData.ilAdminFee = '0';
                    }
                }
            }
        },

        toggleILSimpleInterest: function() {
            const isChecked = this.dom.useILSimpleInterest ? this.dom.useILSimpleInterest.checked : false;
            if (this.dom.ilSimpleInterestRateContainer) this.dom.ilSimpleInterestRateContainer.style.display = isChecked ? 'block' : 'none';

            const ilRateDiv = this.dom.ilInterestRate ? this.dom.ilInterestRate.closest('.grid > div') : null; // Find parent div
            if (ilRateDiv) ilRateDiv.style.display = isChecked ? 'none' : 'block';

            if (isChecked) {
                if (this.dom.useILAnnualCompound) this.dom.useILAnnualCompound.checked = false; // Uncheck other method
                this.toggleILAnnualCompound(true); // Update its UI
                // REMOVED: Don't clear admin fee when simple interest is selected - admin fees are allowed with simple interest
                // if (this.dom.chargeILAdminFee) this.dom.chargeILAdminFee.checked = false; // No admin fee for simple
                // if (this.dom.ilAdminFee) this.dom.ilAdminFee.value = AppUtils.formatCurrencyInput('0');
            } else if (!this.dom.useILAnnualCompound || !this.dom.useILAnnualCompound.checked) {
                 // Only restore default if admin fee is currently 0 and not manually set
                 if (this.dom.ilAdminFee && this.dom.ilAdminFee.value === '0.00') {
                     this.dom.ilAdminFee.value = AppUtils.formatCurrencyInput('75.00'); // Restore default if neither special method
                 }
            }
            this.toggleILAdminFeeAmount();
        },

        toggleILAnnualCompound: function(fromOtherToggle = false) {
            const isChecked = this.dom.useILAnnualCompound ? this.dom.useILAnnualCompound.checked : false;
            if (this.dom.ilAnnualCompoundRateContainer) this.dom.ilAnnualCompoundRateContainer.style.display = isChecked ? 'block' : 'none';

            const ilRateDiv = this.dom.ilInterestRate ? this.dom.ilInterestRate.closest('.grid > div') : null;
            if (ilRateDiv) ilRateDiv.style.display = isChecked ? 'none' : 'block';

            if (isChecked && !fromOtherToggle) {
                if (this.dom.useILSimpleInterest) this.dom.useILSimpleInterest.checked = false;
                this.toggleILSimpleInterest(true);
                // REMOVED: Don't clear admin fee when annual compound is selected - admin fees are allowed
                // if (this.dom.chargeILAdminFee) this.dom.chargeILAdminFee.checked = false;
                // if (this.dom.ilAdminFee) this.dom.ilAdminFee.value = AppUtils.formatCurrencyInput('0');
            } else if (!isChecked && !fromOtherToggle && (!this.dom.useILSimpleInterest || !this.dom.useILSimpleInterest.checked)) {
                 // Only restore default if admin fee is currently 0 and not manually set
                 if (this.dom.ilAdminFee && this.dom.ilAdminFee.value === '0.00') {
                     this.dom.ilAdminFee.value = AppUtils.formatCurrencyInput('75.00');
                 }
            }
            this.toggleILAdminFeeAmount();
        },

        toggleTNAnnualFeeRate: function() {
            const chargeFee = this.dom.chargeTNAnnualFee ? this.dom.chargeTNAnnualFee.checked : false;
            const rateContainer = this.dom.tnAnnualFeeRateContainer;
            const loanState = CalculatorState.formData.loanState;
            if (rateContainer) {
                if (loanState === 'TN' && chargeFee) {
                    rateContainer.style.display = 'block';
                } else {
                    rateContainer.style.display = 'none';
                    if (loanState === 'TN' && !chargeFee && this.dom.tnAnnualFeeRate) {
                        this.dom.tnAnnualFeeRate.value = '0';
                        CalculatorState.formData.tnAnnualFeeRate = '0';
                    }
                }
            }
        },
        toggleOHProcessingFeeAmount: function() {
            const chargeFee = this.dom.chargeOHProcessingFee ? this.dom.chargeOHProcessingFee.checked : false;
            const amountContainer = this.dom.ohProcessingFeeAmountContainer;
            const amountField = this.dom.ohProcessingFee;
            const loanState = CalculatorState.formData.loanState;

            if (amountContainer && amountField) {
                if (loanState === 'OH' && chargeFee) {
                    amountContainer.style.display = 'block';
                    amountField.disabled = false;

                    // CRITICAL FIX: Do NOT set default value here - preserve whatever is in the field
                    // Only update state to match the field value
                    const currentValue = AppUtils.unformatCurrency(amountField.value || '0');
                    CalculatorState.formData.ohProcessingFee = currentValue > 0 ? currentValue.toString() : '0';
                } else {
                    amountContainer.style.display = 'none';
                    amountField.disabled = true;

                    // Fix: Don't force the value to 0 if checkbox is unchecked but there's a value
                    // This preserves the processing fee value even when checkbox state is inconsistent
                    const currentValue = AppUtils.unformatCurrency(amountField.value || '0');
                    if (currentValue > 0) {
                        // Keep the existing value, but mark checkbox as should be checked
                        console.log('OH Processing Fee UI Fix: Preserving $' + currentValue + ' processing fee and checking checkbox');
                        if (this.dom.chargeOHProcessingFee) {
                            this.dom.chargeOHProcessingFee.checked = true;
                        }
                        CalculatorState.formData.chargeOHProcessingFee = true;
                        CalculatorState.formData.ohProcessingFee = currentValue.toString();
                        // Re-show the container since we're keeping the fee
                        amountContainer.style.display = 'block';
                        amountField.disabled = false;
                    } else if (loanState === 'OH' && !chargeFee) {
                        // Only set to 0 if there's truly no value and checkbox is unchecked
                        amountField.value = AppUtils.formatCurrencyInput('0');
                        CalculatorState.formData.ohProcessingFee = '0';
                    }
                }
            }
        },

        toggleOHCalculationMethod: function() {
            const calculationMethod = this.dom.ohCalculationMethod ? this.dom.ohCalculationMethod.value : 'annual';
            const sixMonthRateContainer = this.dom.ohSixMonthRateContainer;
            const annualRateContainer = this.dom.ohAnnualRateContainer;
            const loanState = CalculatorState.formData.loanState;

            if (loanState === 'OH') {
                if (calculationMethod === '6month') {
                    // Show 6-month rate field
                    if (sixMonthRateContainer) sixMonthRateContainer.style.display = 'block';
                    // Hide annual rate field
                    if (annualRateContainer) annualRateContainer.style.display = 'none';
                } else {
                    // Hide 6-month rate field
                    if (sixMonthRateContainer) sixMonthRateContainer.style.display = 'none';
                    // Show annual rate field
                    if (annualRateContainer) annualRateContainer.style.display = 'block';
                    // Reset the 6-month rate to default when not using 6-month method
                    if (this.dom.ohSixMonthInterestRate) {
                        this.dom.ohSixMonthInterestRate.value = '18';
                        CalculatorState.formData.ohSixMonthInterestRate = '18';
                    }
                }
            }
        },

        toggleKYProcessingFeeAmount: function() {
            const chargeFee = this.dom.chargeKYProcessingFee ? this.dom.chargeKYProcessingFee.checked : false;
            const amountContainer = this.dom.kyProcessingFeeAmountContainer;
            const amountField = this.dom.kyProcessingFee;
            const loanState = CalculatorState.formData.loanState;

            if (amountContainer && amountField) {
                if (loanState === 'KY' && chargeFee) {
                    amountContainer.style.display = 'block';
                    amountField.disabled = false;
                    amountField.value = AppUtils.formatCurrencyInput('100.00'); // Default KY fee
                    CalculatorState.formData.kyProcessingFee = '100.00';
                } else {
                    amountContainer.style.display = 'none';
                    if (loanState === 'KY' && !chargeFee) {
                        amountField.value = AppUtils.formatCurrencyInput('0');
                        CalculatorState.formData.kyProcessingFee = '0';
                    }
                    amountField.disabled = true;
                }
            }
        },
        toggleOHStyleCalc: function() { // For "Other" states
            const isChecked = this.dom.useOHStyleCalc ? this.dom.useOHStyleCalc.checked : false;
            if(this.dom.ohStyleInterestRateContainer) this.dom.ohStyleInterestRateContainer.style.display = isChecked ? 'block' : 'none';
            if(this.dom.ohStyleProcessingFeeContainer) this.dom.ohStyleProcessingFeeContainer.style.display = isChecked ? 'block' : 'none';

            const ilRateDiv = this.dom.ilInterestRate ? this.dom.ilInterestRate.closest('.grid > div') : null;
            if (ilRateDiv) ilRateDiv.style.display = isChecked ? 'none' : 'block';

            const chargeILAdminFeeContainer = this.dom.chargeILAdminFee ? this.dom.chargeILAdminFee.closest('.flex.items-center.gap-2') : null;
            if (chargeILAdminFeeContainer) chargeILAdminFeeContainer.style.display = isChecked ? 'none' : 'flex';

            // Don't uncheck admin fee when simple interest is selected - this was a bug
            // if (isChecked) {
            //     if(this.dom.chargeILAdminFee) this.dom.chargeILAdminFee.checked = false;
            // }
            this.toggleILAdminFeeAmount(); // This will show/hide IL admin fee based on checkbox state
            this.toggleOtherStateProcessingFee(); // Handle visibility of specific processing fee amount
        },

        toggleOtherStateProcessingFee: function() { // For "Other" states using OH-style
            const isChecked = this.dom.chargeOtherStateProcessingFee ? this.dom.chargeOtherStateProcessingFee.checked : false;
            if(this.dom.otherStateProcessingFeeAmountContainer) this.dom.otherStateProcessingFeeAmountContainer.style.display = isChecked ? 'block' : 'none';
            if(!isChecked && this.dom.otherStateProcessingFee) {
                this.dom.otherStateProcessingFee.value = AppUtils.formatCurrencyInput('0');
            } else if (isChecked && this.dom.otherStateProcessingFee) {
                 this.dom.otherStateProcessingFee.value = AppUtils.formatCurrencyInput('100.00'); // Default if charging
            }
        },

        togglePaidFields: function() {
            const isPaid = this.dom.isPaid ? this.dom.isPaid.checked : false;
            if(this.dom.datePaidContainer) this.dom.datePaidContainer.classList.toggle('hidden', !isPaid);
            if(this.dom.actualPayoffReceivedContainer) this.dom.actualPayoffReceivedContainer.classList.toggle('hidden', !isPaid);

            if (isPaid) {
                if (this.dom.datePaid && !this.dom.datePaid.value) this.dom.datePaid.value = AppUtils.formatDateForInput(new Date());
                if (this.dom.payoffDate && this.dom.datePaid) this.dom.payoffDate.value = this.dom.datePaid.value;
                if (this.dom.payoffDate) this.dom.payoffDate.disabled = true;
            } else {
                if (this.dom.payoffDate) this.dom.payoffDate.disabled = CalculatorState.isDefaulted; // Only enable if not also defaulted
                UIUtils.clearError('datePaid'); UIUtils.clearError('actualPayoffReceived');
            }
            this.updateLoanStatusIndicators();
        },

        toggleDefaultFields: function() {
            const isDefaulted = this.dom.isDefaulted ? this.dom.isDefaulted.checked : false;
            const isPaid = this.dom.isPaid ? this.dom.isPaid.checked : false;

            if (isDefaulted && isPaid && this.dom.isPaid) {
                this.dom.isPaid.checked = false; // Cannot be both
                this.togglePaidFields(); // Update paid fields UI
            }

            if(this.dom.defaultTypeContainer) this.dom.defaultTypeContainer.classList.toggle('hidden', !isDefaulted);
            if(this.dom.defaultDateContainer) this.dom.defaultDateContainer.classList.toggle('hidden', !isDefaulted);
            if(this.dom.defaultFieldsRow2) this.dom.defaultFieldsRow2.style.display = isDefaulted ? 'grid' : 'none';
            this.toggleDefaultRecoveredAmount(); // Ensure this is called

            if (isDefaulted) {
                if (this.dom.defaultDate && !this.dom.defaultDate.value) this.dom.defaultDate.value = AppUtils.formatDateForInput(new Date());
                if (this.dom.payoffDate && this.dom.defaultDate) this.dom.payoffDate.value = this.dom.defaultDate.value;
                if (this.dom.payoffDate) this.dom.payoffDate.disabled = true;
            } else {
                if (this.dom.payoffDate) this.dom.payoffDate.disabled = CalculatorState.isPaid; // Only enable if not also paid
                UIUtils.clearError('defaultDate'); UIUtils.clearError('recoveredAmount');
            }
            this.updateLoanStatusIndicators();
        },

        toggleDefaultRecoveredAmount: function() {
            const defaultType = this.dom.defaultType ? this.dom.defaultType.value : '';
            const showRecovered = defaultType === 'partial' && (this.dom.isDefaulted ? this.dom.isDefaulted.checked : false);
            if(this.dom.recoveredAmountContainer) this.dom.recoveredAmountContainer.classList.toggle('hidden', !showRecovered);
            if(this.dom.recoveredAmount) this.dom.recoveredAmount.required = showRecovered;
            if (!showRecovered && this.dom.recoveredAmount) this.dom.recoveredAmount.value = '';
        },

        updateLoanStatusIndicators: function() {
            CalculatorState.updateFromDOM(); // Ensure CalculatorState is up-to-date
            const isPaid = CalculatorState.isPaid;
            const isDefaulted = CalculatorState.isDefaulted;
            const defaultType = CalculatorState.formData.defaultType;
            const isRefinanced = App.currentLoadedLoanForCalc ? !!App.currentLoadedLoanForCalc.isRefinanced : false;
            const currentState = CalculatorState.formData.loanState;

            let statusElementId;
            switch(currentState) {
                case 'CO': statusElementId = 'coLoanStatus'; break;
                case 'IL': statusElementId = 'ilLoanStatus'; break;
                case 'TN': statusElementId = 'tnLoanStatus'; break;
                case 'OH': statusElementId = 'ohLoanStatus'; break;
                case 'KY': statusElementId = 'kyLoanStatus'; break;
                case 'IN': statusElementId = 'ohLoanStatus'; break; // IN uses OH-style form
                default: statusElementId = 'ilLoanStatus'; break; // Fallback to IL status for "other"
            }
            const statusElement = this.dom[statusElementId];
            if (!statusElement) return;

            let statusClass = 'paid-indicator-active';
            let statusText = 'Active';

            if (isRefinanced) {
                statusClass = 'paid-indicator-refinanced'; statusText = 'Refinanced';
            } else if (isPaid) {
                statusClass = 'paid-indicator-paid'; statusText = 'Paid';
            } else if (isDefaulted) {
                statusClass = 'paid-indicator-defaulted';
                statusText = defaultType === 'partial' ? 'Partial Default' : 'Defaulted';
            }
            statusElement.className = `paid-indicator ${statusClass} text-sm px-3 py-1`;
            statusElement.textContent = statusText;
        },

        checkFormEligibility: function() {
            CalculatorState.updateFromDOM(); // Ensure state is current
            const isValid = this.validateAllFields(false, !CalculatorState.isPaid && !CalculatorState.isDefaulted);
            const isLoanEffectivelyClosed = (App.currentLoadedLoanForCalc && (App.currentLoadedLoanForCalc.isPaid || App.currentLoadedLoanForCalc.isRefinanced || App.currentLoadedLoanForCalc.isDefaulted));
            const isAdmin = App.currentUser && App.currentUser.role === 'admin';

            if (this.dom.saveLoanBtn) {
                this.dom.saveLoanBtn.disabled = !isValid || (isLoanEffectivelyClosed && !isAdmin);
            }
            if (this.dom.refinanceLoanBtn) {
                this.dom.refinanceLoanBtn.classList.toggle('hidden', !App.currentLoadedLoanForCalc || isLoanEffectivelyClosed || !isValid);
            }
            this.updateLoanStatusDisplayUIElements(); // Update notices etc.
        },

        updateLoanStatusDisplayUIElements: function() {
            // This function specifically updates the notices like "Paid Notice", "Refinanced Notice" etc.
            // It assumes CalculatorState.isPaid, isRefinanced, etc. are current.
            // It also uses App.currentLoadedLoanForCalc for some refinance details.

            const isPaid = CalculatorState.isPaid;
            const isRefinanced = App.currentLoadedLoanForCalc ? !!App.currentLoadedLoanForCalc.isRefinanced : false;
            const isDefaulted = CalculatorState.isDefaulted;
            const calculationResults = CalculatorState.calculationResults; // Use the stored results

            if(this.dom.loanStatusInfo) {
                this.dom.loanStatusInfo.classList.add('hidden');
                this.dom.loanStatusInfo.textContent = '';
                this.dom.loanStatusInfo.className = 'mb-4 p-3 rounded-md text-sm hidden'; // Reset classes
            }
            if(this.dom.paidNotice) this.dom.paidNotice.classList.add('hidden');
            if(this.dom.refinancedNotice) this.dom.refinancedNotice.classList.add('hidden');
            if(this.dom.defaultedNotice) this.dom.defaultedNotice.classList.add('hidden');
            if(this.dom.cappedNotice) this.dom.cappedNotice.classList.add('hidden');
            if(this.dom.principalFromRolloverInfo) this.dom.principalFromRolloverInfo.classList.add('hidden');


            const isAdmin = App.currentUser && App.currentUser.role === 'admin';
            let isFormEffectivelyDisabled = false;

            if (App.currentLoadedLoanForCalc) {
                if (isRefinanced) { // This loan is an old, closed, refinanced loan
                    const dateRefinancedStr = App.currentLoadedLoanForCalc.dateRefinanced ? AppUtils.formatDateForInput(App.currentLoadedLoanForCalc.dateRefinanced) : 'N/A';
                    const newLoanLink = App.currentLoadedLoanForCalc.refinancedIntoLoanId ? `<a onclick="event.stopPropagation(); App.loadLoanIntoCalculatorExternal('${App.currentLoadedLoanForCalc.refinancedIntoLoanId}')" title="Load new loan">${App.currentLoadedLoanForCalc.refinancedIntoLoanId.substring(0,10)}...</a>` : 'N/A';
                    if(this.dom.loanStatusInfo) {
                        this.dom.loanStatusInfo.innerHTML = `This loan was REFINANCED on ${new Date(dateRefinancedStr+"T00:00:00").toLocaleDateString()}. Rolled into Loan # ${newLoanLink}. Final Amount: ${AppUtils.formatCurrency(App.currentLoadedLoanForCalc.actualPayoffReceived || 0)}`;
                        this.dom.loanStatusInfo.classList.add('bg-indigo-100', 'text-indigo-700', 'dark:bg-indigo-900/30', 'dark:text-indigo-300');
                        this.dom.loanStatusInfo.classList.remove('hidden');
                    }
                    if(this.dom.refinancedNotice) this.dom.refinancedNotice.classList.remove('hidden');
                    if(this.dom.isPaid) this.dom.isPaid.checked = false; // Cannot be paid if refinanced
                    if(this.dom.isDefaulted) this.dom.isDefaulted.checked = false;
                    isFormEffectivelyDisabled = !isAdmin;
                } else if (isPaid) {
                     const datePaidStr = CalculatorState.formData.datePaid ? AppUtils.formatDateForInput(CalculatorState.formData.datePaid) : 'N/A';
                     const paidAmount = CalculatorState.formData.actualPayoffReceived ? parseFloat(CalculatorState.formData.actualPayoffReceived) : (calculationResults ? calculationResults.totalPayoff : 0);
                     if(this.dom.loanStatusInfo) {
                        this.dom.loanStatusInfo.textContent = `This loan was PAID on ${new Date(datePaidStr+"T00:00:00").toLocaleDateString()}. Amount: ${AppUtils.formatCurrency(paidAmount)}`;
                        this.dom.loanStatusInfo.classList.add('bg-green-100', 'text-green-700', 'dark:bg-green-900/30', 'dark:text-green-300');
                        this.dom.loanStatusInfo.classList.remove('hidden');
                     }
                     if(this.dom.paidNotice) this.dom.paidNotice.classList.remove('hidden');
                     isFormEffectivelyDisabled = !isAdmin;
                } else if (isDefaulted) {
                    const dateDefaultedStr = CalculatorState.formData.defaultDate ? AppUtils.formatDateForInput(CalculatorState.formData.defaultDate) : 'N/A';
                    const defaultTypeText = CalculatorState.formData.defaultType === 'partial' ? 'PARTIAL DEFAULT' : 'DEFAULTED';
                    const recoveredText = CalculatorState.formData.defaultType === 'partial' ? `Recovered: ${AppUtils.formatCurrency(CalculatorState.formData.recoveredAmount || 0)}` : 'No recovery.';
                     if(this.dom.loanStatusInfo) {
                        this.dom.loanStatusInfo.textContent = `This loan was marked as ${defaultTypeText} on ${new Date(dateDefaultedStr+"T00:00:00").toLocaleDateString()}. ${recoveredText}`;
                        this.dom.loanStatusInfo.classList.add('bg-red-100', 'text-red-700', 'dark:bg-red-900/30', 'dark:text-red-300');
                        this.dom.loanStatusInfo.classList.remove('hidden');
                     }
                    if(this.dom.defaultedNotice) this.dom.defaultedNotice.classList.remove('hidden');
                    isFormEffectivelyDisabled = !isAdmin;
                } else if (App.currentLoadedLoanForCalc.refinancedFromLoanId) { // This loan IS a refinance product
                     const oldLoanLink = `<a onclick="event.stopPropagation(); App.loadLoanIntoCalculatorExternal('${App.currentLoadedLoanForCalc.refinancedFromLoanId}')" title="Load original loan">${App.currentLoadedLoanForCalc.refinancedFromLoanId.substring(0,10)}...</a>`;
                     if(this.dom.loanStatusInfo) {
                        this.dom.loanStatusInfo.innerHTML = `This loan is a REFINANCE PRODUCT from Loan # ${oldLoanLink}. Rolled over principal: ${AppUtils.formatCurrency(App.currentLoadedLoanForCalc.principalFromRollover || 0)}.`;
                        this.dom.loanStatusInfo.classList.add('bg-blue-100', 'text-blue-700', 'dark:bg-blue-900/30', 'dark:text-blue-300');
                        this.dom.loanStatusInfo.classList.remove('hidden');
                     }
                }
            }

            if(this.dom.isPaid) this.dom.isPaid.disabled = isFormEffectivelyDisabled || (isRefinanced && !isAdmin); // Can't mark a refinanced loan as paid unless admin
            if(this.dom.isDefaulted) this.dom.isDefaulted.disabled = isFormEffectivelyDisabled || (isRefinanced && !isAdmin);


            if (calculationResults && this.dom.cappedNotice) {
                 this.dom.cappedNotice.classList.toggle('hidden', !(calculationResults.exceedsMaxPeriodCap && !isPaid && !isRefinanced && !isDefaulted));
            }

            this.disableFormFieldsForClosedLoan(isFormEffectivelyDisabled);
        },

        disableFormFieldsForClosedLoan: function(isDisabled) {
            const isAdmin = App.currentUser && App.currentUser.role === 'admin';
            const shouldDisable = isDisabled && !isAdmin;

            const fieldsToDisable = [
                'firstName', 'lastName', 'loanNumber', 'loanState',
                'coLoanDate', 'coLoanAmount', 'additionalChargeType', 'additionalCharge',
                'ilLoanDate', 'ilLoanAmount', 'ilInterestRate', 'chargeILAdminFee', 'ilAdminFee',
                'useILSimpleInterest', 'ilSimpleInterestRate', 'useILAnnualCompound', 'ilAnnualCompoundRate',
                'ilAdditionalChargeType', 'ilAdditionalCharge',
                'tnLoanDate', 'tnLoanAmount', 'tnInterestRate', 'chargeTNAnnualFee', 'tnAnnualFeeRate',
                'tnAdditionalChargeType', 'tnAdditionalCharge',
                'ohLoanDate', 'ohLoanAmount', 'ohAnnualInterestRate', 'chargeOHProcessingFee', 'ohProcessingFee',
                'ohAdditionalChargeType', 'ohAdditionalCharge',
                'kyLoanDate', 'kyLoanAmount', 'kyAnnualInterestRate', 'chargeKYProcessingFee', 'kyProcessingFee',
                'kyAdditionalChargeType', 'kyAdditionalCharge',
                'useOHStyleCalc', 'otherStateAnnualRate', 'chargeOtherStateProcessingFee', 'otherStateProcessingFee'
            ];
            fieldsToDisable.forEach(id => {
                if (this.dom[id]) this.dom[id].disabled = shouldDisable;
            });

            // These depend on the state of isPaid/isDefaulted, which themselves might be disabled
            const isPaidChecked = this.dom.isPaid ? this.dom.isPaid.checked : false;
            const isDefaultedChecked = this.dom.isDefaulted ? this.dom.isDefaulted.checked : false;

            if(this.dom.datePaid) this.dom.datePaid.disabled = shouldDisable || !isPaidChecked;
            if(this.dom.actualPayoffReceived) this.dom.actualPayoffReceived.disabled = shouldDisable || !isPaidChecked;

            if(this.dom.defaultType) this.dom.defaultType.disabled = shouldDisable || !isDefaultedChecked;
            if(this.dom.defaultDate) this.dom.defaultDate.disabled = shouldDisable || !isDefaultedChecked;
            if(this.dom.recoveredAmount) this.dom.recoveredAmount.disabled = shouldDisable || !isDefaultedChecked || (this.dom.defaultType && this.dom.defaultType.value !== 'partial');
            if(this.dom.defaultReason) this.dom.defaultReason.disabled = shouldDisable || !isDefaultedChecked;
            if(this.dom.defaultNotes) this.dom.defaultNotes.disabled = shouldDisable || !isDefaultedChecked;


            if(this.dom.payoffDate) this.dom.payoffDate.disabled = shouldDisable || isPaidChecked || isDefaultedChecked;
        },

        // IL Admin Fee Fix - Ensures IL admin fee displays correctly when loans are loaded
        fixILAdminFeeDisplay: function() {
            const state = this.dom.loanState ? this.dom.loanState.value : document.getElementById('loanState')?.value;
            const checkbox = this.dom.chargeILAdminFee || document.getElementById('chargeILAdminFee');
            const input = this.dom.ilAdminFee || document.getElementById('ilAdminFee');
            const loanId = this.dom.currentLoanId ? this.dom.currentLoanId.textContent : document.getElementById('currentLoanId')?.textContent;
            
            if (state === 'IL' && loanId && checkbox && input) {
                // Try to get the loan data from App.allLoans
                let loan = null;
                if (App && App.allLoans && Array.isArray(App.allLoans)) {
                    loan = App.allLoans.find(l => l.id === loanId);
                } else if (typeof allLoans !== 'undefined' && Array.isArray(allLoans)) {
                    loan = allLoans.find(l => l.id === loanId);
                }
                
                if (loan && loan.il_admin_fee && parseFloat(loan.il_admin_fee) > 0) {
                    const adminFeeValue = parseFloat(loan.il_admin_fee);
                    
                    // Set the correct values
                    checkbox.checked = true;
                    input.value = AppUtils.formatCurrencyInput ? AppUtils.formatCurrencyInput(adminFeeValue.toString()) : adminFeeValue.toFixed(2);
                    
                    // Make sure the container is visible
                    const container = input.closest('.mb-4') || input.parentElement;
                    if (container) {
                        container.style.display = 'block';
                        container.style.visibility = 'visible';
                        container.classList.remove('hidden');
                    }
                    
                    // Trigger the toggle function to ensure proper display
                    this.toggleILAdminFeeAmount();
                    
                    return true;
                }
            }
            
            return false;
        },

        // Enhanced loadLoanIntoCalculator method - if it doesn't exist, create it
        loadLoanIntoCalculator: function(loanId) {
            // If the standalone function exists, use it
            if (typeof loadLoanIntoCalculator === 'function') {
                const result = loadLoanIntoCalculator(loanId);
                
                // Apply IL admin fee fix after loading
                setTimeout(() => this.fixILAdminFeeDisplay(), 100);
                setTimeout(() => this.fixILAdminFeeDisplay(), 500);
                
                return result;
            } else {
                // Fallback: just apply the fix if the loan is already loaded
                setTimeout(() => this.fixILAdminFeeDisplay(), 100);
                console.warn('loadLoanIntoCalculator function not found, applied IL admin fee fix only');
            }
        },

        // Sync DOM form elements with CalculatorState after loan is loaded
        syncFormWithCalculatorState: function() {
            console.log('Syncing form with CalculatorState...');
            
            // Basic fields
            if (this.dom.firstName && CalculatorState.formData.firstName !== undefined) {
                this.dom.firstName.value = CalculatorState.formData.firstName;
            }
            if (this.dom.lastName && CalculatorState.formData.lastName !== undefined) {
                this.dom.lastName.value = CalculatorState.formData.lastName;
            }
            if (this.dom.loanNumber && CalculatorState.formData.loanNumber !== undefined) {
                this.dom.loanNumber.value = CalculatorState.formData.loanNumber;
            }
            if (this.dom.loanState && CalculatorState.formData.loanState !== undefined) {
                this.dom.loanState.value = CalculatorState.formData.loanState;
            }
            
            // OH Processing Fee - Critical fix
            if (CalculatorState.formData.loanState === 'OH') {
                console.log('Syncing OH processing fee state:', {
                    chargeOHProcessingFee: CalculatorState.formData.chargeOHProcessingFee,
                    ohProcessingFee: CalculatorState.formData.ohProcessingFee
                });
                
                // Set checkbox state
                if (this.dom.chargeOHProcessingFee) {
                    this.dom.chargeOHProcessingFee.checked = CalculatorState.formData.chargeOHProcessingFee;
                }
                
                // Set processing fee value
                if (this.dom.ohProcessingFee) {
                    this.dom.ohProcessingFee.value = AppUtils.formatCurrencyInput(CalculatorState.formData.ohProcessingFee);
                }
                
                // Set annual interest rate
                if (this.dom.ohAnnualInterestRate) {
                    this.dom.ohAnnualInterestRate.value = CalculatorState.formData.ohAnnualInterestRate;
                }
                
                // Force the toggle to respect the current state
                this.toggleOHProcessingFeeAmount();
            }
            
            // Other state-specific fields
            if (CalculatorState.formData.loanState === 'IL') {
                if (this.dom.chargeILAdminFee) {
                    this.dom.chargeILAdminFee.checked = CalculatorState.formData.chargeILAdminFee;
                }
                if (this.dom.ilAdminFee) {
                    this.dom.ilAdminFee.value = AppUtils.formatCurrencyInput(CalculatorState.formData.ilAdminFee);
                }
                this.toggleILAdminFeeAmount();
            }
            
            if (CalculatorState.formData.loanState === 'TN') {
                if (this.dom.chargeTNAnnualFee) {
                    this.dom.chargeTNAnnualFee.checked = CalculatorState.formData.chargeTNAnnualFee;
                }
                if (this.dom.tnAnnualFeeRate) {
                    this.dom.tnAnnualFeeRate.value = CalculatorState.formData.tnAnnualFeeRate;
                }
                this.toggleTNAnnualFeeRate();
            }
            
            if (CalculatorState.formData.loanState === 'KY') {
                if (this.dom.chargeKYProcessingFee) {
                    this.dom.chargeKYProcessingFee.checked = CalculatorState.formData.chargeKYProcessingFee;
                }
                if (this.dom.kyProcessingFee) {
                    this.dom.kyProcessingFee.value = AppUtils.formatCurrencyInput(CalculatorState.formData.kyProcessingFee);
                }
                this.toggleKYProcessingFeeAmount();
            }
            
            // State-specific date and amount fields
            const state = CalculatorState.formData.loanState.toLowerCase();
            const dateField = this.dom[state + 'LoanDate'];
            const amountField = this.dom[state + 'LoanAmount'];
            
            if (dateField && CalculatorState.formData.loanDate) {
                dateField.value = CalculatorState.formData.loanDate;
            }
            if (amountField && CalculatorState.formData.loanAmount) {
                amountField.value = AppUtils.formatCurrencyInput(CalculatorState.formData.loanAmount);
            }
            
            console.log('Form sync completed');
        },

        populateStateDropdown: function(allowedStates) {
            if (!this.dom.loanState) return;
            const currentValue = this.dom.loanState.value;
            this.dom.loanState.innerHTML = '';

            allowedStates.forEach(stateCode => {
                if (App.ALL_STATES && App.ALL_STATES[stateCode]) { // App.ALL_STATES defined in app.js or config.js
                    const option = document.createElement('option');
                    option.value = stateCode;
                    option.textContent = `${App.ALL_STATES[stateCode]} (${stateCode})`;
                    this.dom.loanState.appendChild(option);
                }
            });
             if (currentValue && allowedStates.includes(currentValue)) {
                this.dom.loanState.value = currentValue;
            } else if (allowedStates.length > 0) {
                this.dom.loanState.value = allowedStates[0];
            }
            this.toggleStateSpecificFields(); // Update UI based on new/restored state
        }

    };

    // Expose some methods to App if needed, or App calls them directly.
    // App.CalculatorUI = window.CalculatorUI; // Or similar pattern

    console.log('calculatorUI.js loaded');

})(window.App, window.UIUtils, window.CalculatorState, window.CalculatorLogic, window.ApiService);
