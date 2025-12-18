# Enhanced State Calculator System

## Overview

The enhanced state calculator system provides a modular, configuration-driven approach to managing loan calculations across different states. This system makes adding new states much easier and ensures consistency across all state implementations.

## Key Components

### 1. StateConfigs.js
Centralized configuration for all state-specific rules and parameters:
- Interest calculation methods
- Fee structures (admin, processing, annual)
- Special features (minimum return, compound interest)
- Database field mappings

### 2. EnhancedBaseCalculator.js
Enhanced base class that provides:
- State configuration integration
- Common fee calculation methods
- Standardized result formatting
- Minimum return rule application

### 3. StateCalculatorTemplate.js
Template file for creating new state calculators quickly and consistently.

### 4. StateUIGenerator.js
Automatically generates UI elements and database migrations for new states.

### 5. addNewState.js Script
Interactive command-line tool for adding new states with guided setup.

## Architecture Benefits

### For Developers
- **Consistent Interface**: All calculators follow the same patterns
- **Configuration-Driven**: Business rules are centralized, not scattered in code
- **Easy Testing**: Standardized structure makes unit testing simpler
- **Less Duplication**: Common functionality is shared across calculators

### For Adding New States
- **Rapid Development**: New states can be added in minutes, not hours
- **Reduced Errors**: Template-based approach prevents common mistakes
- **Automatic UI Generation**: Form fields and migrations generated automatically
- **Built-in Documentation**: Setup instructions created automatically

### For Maintenance
- **Single Source of Truth**: All state rules in one configuration file
- **Easy Updates**: Changes to business rules require minimal code changes
- **Clear Dependencies**: State-specific logic is clearly separated

## Current State Support

### Illinois (IL)
- **Calculation Methods**: 6-month periods, simple interest, annual compound
- **Fees**: Admin fee (5% of principal, max $75)
- **Features**: Multiple calculation methods, additional charges

### Ohio (OH)
- **Calculation Methods**: Annual compound (45% default)
- **Fees**: Processing fee ($100 default, earns interest)
- **Features**: Minimum return (10%), processing fee added to principal

### Tennessee (TN)
- **Calculation Methods**: Annual compound (24% default)
- **Fees**: Annual fee (percentage of principal)
- **Features**: Annual fees, additional charges

### Colorado (CO)
- **Calculation Methods**: Annual compound (36% default)
- **Fees**: None currently configured
- **Features**: Additional charges

### Kentucky (KY)
- **Calculation Methods**: Annual compound (36% default)
- **Fees**: Processing fee ($100 default)
- **Features**: Additional charges

## Adding a New State

### Method 1: Interactive Script (Recommended)
```bash
node scripts/addNewState.js
```

The script will guide you through:
1. Basic state information (code, name)
2. Interest calculation method and rate
3. Fee structure configuration
4. Special features setup
5. Automatic file generation

### Method 2: Manual Configuration

1. **Add to StateConfigs.js**:
```javascript
CA: {
    name: 'California',
    calculationMethods: {
        annualCompound: {
            enabled: true,
            defaultRate: 0.30,
            databaseField: 'ca_annual_interest_rate'
        }
    },
    fees: {
        adminFee: { enabled: false },
        processingFee: {
            enabled: true,
            databaseField: 'ca_processing_fee',
            defaultAmount: 150.00,
            addsToPrincipal: false
        }
    },
    features: {
        hasAdditionalCharges: true
    }
}
```

2. **Create Calculator File**:
```javascript
// CaliforniaCalculator.js
const EnhancedBaseCalculator = require('./EnhancedBaseCalculator');

class CaliforniaCalculator extends EnhancedBaseCalculator {
    constructor(loanConfig) {
        super('CA', loanConfig);
    }

    calculate(loan, payoffDate) {
        const { principal, loanDate } = this.validate(loan, payoffDate);
        
        const processingFee = this.calculateProcessingFee(loan);
        const additionalCharges = this.calculateAdditionalCharges(loan);
        
        const totalInterest = this.calculateCaliforniaInterest(loan, principal, loanDate, payoffDate);
        
        return this.buildStandardResult({
            principal,
            processingFee,
            totalInterest,
            additionalCharges
        });
    }

    calculateCaliforniaInterest(loan, principal, loanDate, payoffDate) {
        // California-specific interest calculation
        const annualRate = loan.ca_annual_interest_rate || 0.30;
        const daysDiff = this.calculateDaysBetween(loanDate, payoffDate);
        const yearsDiff = daysDiff / 365;
        
        return principal * annualRate * yearsDiff;
    }
}

module.exports = CaliforniaCalculator;
```

3. **Update CalculatorFactory.js**:
```javascript
case 'CA':
    return new CaliforniaCalculator(loanConfig);
```

4. **Database Migration**:
```sql
ALTER TABLE loans
  ADD COLUMN ca_processing_fee DECIMAL(10, 2) DEFAULT NULL,
  ADD COLUMN ca_annual_interest_rate DECIMAL(5, 4) DEFAULT NULL;
```

## Configuration Options

### Calculation Methods
- **sixMonthPeriods**: Illinois-style 6-month period calculations
- **simpleInterest**: Simple annual interest
- **annualCompound**: Compound annual interest
- **custom**: Define your own calculation method

### Fee Types
- **adminFee**: Administrative fees (typically percentage of principal)
- **processingFee**: Fixed processing fees
- **annualFee**: Annual fees (like Tennessee)

### Special Features
- **hasMinimumReturn**: Enforce minimum return percentage
- **processingFeeEarnsInterest**: Processing fee added to principal
- **hasMultipleCalculationMethods**: Support multiple calculation types
- **hasAdditionalCharges**: Support additional charges at payoff

## Testing

### Unit Tests
```javascript
const CaliforniaCalculator = require('./CaliforniaCalculator');

test('California calculator basic functionality', () => {
    const calculator = new CaliforniaCalculator({});
    const loan = {
        loanAmount: 1000,
        loanDate: '2023-01-01',
        ca_processing_fee: 150,
        ca_annual_interest_rate: 0.30
    };
    
    const result = calculator.calculate(loan, new Date('2024-01-01'));
    
    expect(result.principal).toBe(1000);
    expect(result.processingFee).toBe(150);
    expect(result.totalInterest).toBe(300); // 30% for 1 year
});
```

### Integration Tests
Test the complete workflow:
1. Loan creation with new state
2. Payoff calculation
3. Refinancing (if applicable)
4. Database analysis inclusion

## Best Practices

### Configuration
- Keep business rules in StateConfigs.js, not in calculator code
- Use descriptive field names in database mappings
- Document any special business rules in comments

### Calculator Implementation
- Inherit from EnhancedBaseCalculator for consistency
- Use the helper methods for fee calculations
- Build results with buildStandardResult() for consistency
- Add state-specific validation in validate() method if needed

### Database Design
- Use consistent naming: `{state}_field_name`
- Include appropriate data types and constraints
- Consider indexing frequently queried fields

### UI Integration
- Use StateUIGenerator for consistent form fields
- Include helpful placeholder text and validation
- Provide clear explanations of fee structures

## Troubleshooting

### Common Issues

**Calculator not found**: Make sure the calculator is added to CalculatorFactory.js

**Database errors**: Ensure migration has been run and fields exist

**Configuration errors**: Validate StateConfigs.js syntax and structure

**UI issues**: Check that form field names match database field names

### Debugging
Enable debug logging in calculations:
```javascript
console.log('State Config:', this.getStateConfig());
console.log('Calculation inputs:', { principal, loanDate, payoffDate });
```

## Migration Guide

### From Old System
1. Existing calculators continue to work unchanged
2. New states should use the enhanced system
3. Gradually migrate existing states to use StateConfigs

### Breaking Changes
- None - the system is designed to be backward compatible
- Enhanced features are opt-in through configuration

## Future Enhancements

### Planned Features
- Dynamic UI generation based on configuration
- Advanced validation rules in configuration
- Multi-tenant support for different configurations
- Regulatory compliance checking
- Automatic documentation generation

### Extension Points
- Custom calculation method plugins
- Custom fee type handlers
- State-specific validation rules
- Custom UI field types

## Support

For questions or issues with the state calculator system:
1. Check this documentation
2. Review existing state implementations for examples
3. Use the interactive addNewState.js script for guidance
4. Test changes thoroughly before deployment

The enhanced state calculator system provides a solid foundation for managing complex multi-state loan calculations while maintaining simplicity and consistency.