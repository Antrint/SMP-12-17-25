# Revert Paid Loan to Active Feature

## Overview

This feature allows administrators to revert a loan that was marked as paid back to active status. This is useful when a loan was incorrectly marked as paid or when payoff information needs to be corrected.

## Why This Approach?

When a loan is marked as paid, the system records:
- `isPaid = 1`
- `datePaid` - the date the loan was paid off
- `actualPayoffReceived` - the amount received

Simply editing these fields on a paid loan would not properly recalculate interest and other charges. The correct workflow is:

1. **Revert** the loan back to active status
2. **Modify** the loan details as needed in the calculator
3. **Re-mark** the loan as paid with the correct payoff information

This ensures all interest calculations are properly tracked.

## Access Control

**Admin-only feature** - Only users with `role === 'admin'` can:
- See the "Revert Active" button in the loan table
- Execute the revert API endpoint

### Server-side Protection
```javascript
router.post('/:id/revert-to-active', requireAuth, requireAdmin, asyncHandler(async (req, res) => {
    // Located in routes/loanRoutes.js - mounted at /api/loans
    // Full path: POST /api/loans/:id/revert-to-active
}));
```

### Client-side Protection
```javascript
function getAdminActionsHtml(loan, currentUser) {
    if (!currentUser || currentUser.role !== 'admin') {
        return '<span class="text-xs text-gray-400 dark:text-slate-500">N/A</span>';
    }
    // Show admin buttons...
}
```

## What the Revert Does

When a loan is reverted to active:

1. Sets `isPaid = 0`
2. Clears `datePaid` (sets to NULL)
3. Clears `actualPayoffReceived` (sets to NULL)
4. Updates `lastModified` timestamp
5. Records `modifiedBy` with the admin's user ID
6. Creates an audit log entry with previous values
7. Invalidates the loan cache

## API Endpoint

### POST `/api/loans/:id/revert-to-active`

**Authentication Required**: Yes (admin only)

**Request**:
- No body required
- Loan ID in URL parameter

**Response (Success)**:
```json
{
    "success": true,
    "message": "Loan 25CO.501 has been reverted to active status",
    "loan": {
        "id": "loan_xxx",
        "isPaid": 0,
        "datePaid": null,
        "actualPayoffReceived": null,
        // ... other loan fields
    }
}
```

**Response (Error - Loan not found)**:
```json
{
    "error": "Loan not found"
}
```

**Response (Error - Loan not paid)**:
```json
{
    "error": "Loan is not marked as paid"
}
```

## UI Location

The "Revert Active" button appears in:
1. **Database Tab** - In the "Admin" column of the loans table (for paid loans only)
2. **Card View** - In the admin actions section of each loan card (for paid loans only)

## Audit Trail

All revert actions are logged in the `audit_logs` table with:
- `table_name`: 'loans'
- `record_id`: loan ID
- `action`: 'UPDATE'
- `field_name`: 'isPaid,datePaid,actualPayoffReceived'
- `old_value`: JSON of previous values
- `new_value`: JSON of new values (isPaid: 0, datePaid: null, actualPayoffReceived: null)
- `changed_by`: admin user ID

## Files Modified

### Routes
- `routes/loanRoutes.js` - Added revert endpoint

### Frontend
- `public/calculator-original.html`:
  - `getAdminActionsHtml()` - Shows "Revert Active" button for paid loans
  - `revertPaidLoanToActive()` - Handles the revert action with confirmation
  - `checkFormEligibility()` - Allows admins to save closed loans

## Implementation Date

December 2025
