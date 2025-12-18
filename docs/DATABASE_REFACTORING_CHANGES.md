# Database Refactoring Changes

**Date:** December 12, 2025
**Based on:** External AI security and architecture analysis

---

## Summary

This document describes the database and security refactoring changes implemented to address 6 issues identified in an external code review.

---

## Changes Implemented

### 1. Fixed Schema Conflict (NOT NULL vs ON DELETE SET NULL)

**Problem:** The `loans` table had `createdBy INTEGER NOT NULL` with `ON DELETE SET NULL` foreign key constraint - a logical contradiction.

**Solution:**
- Changed `ON DELETE SET NULL` to `ON DELETE RESTRICT` for `createdBy` and `modifiedBy` in the loans table
- Removed `NOT NULL` constraint from `created_by` in `user_state_permissions` table
- Removed `NOT NULL` constraint from `changed_by` in `audit_logs` table
- Added `getLoanCount()` method to `models/user.js` to check for associated loans before user deletion
- Added user deletion protection in `routes/userRoutes.js` to prevent deleting users with loan associations

**Files Modified:**
- `db/index.js` (new unified database module)
- `models/user.js`
- `routes/userRoutes.js`

---

### 2. Unified Database Modules

**Problem:** Two competing database modules (`db.js` and `config/pooledDb.js`) caused confusion and potential inconsistency.

**Solution:**
- Created `/db/index.js` as the single source of truth for database access
- Converted `db.js` and `config/pooledDb.js` to re-export wrappers for backward compatibility
- `DATABASE_PATH` now consistently read from environment variable

**Files Created:**
- `db/index.js` - Unified database module with:
  - Connection pool management
  - Table initialization with corrected FK constraints
  - Async database methods (`dbAsync.run`, `dbAsync.get`, `dbAsync.all`)
  - Graceful shutdown handlers

**Files Modified:**
- `db.js` - Now a re-export wrapper
- `config/pooledDb.js` - Now a re-export wrapper

---

### 3. Centralized Permission Enforcement

**Problem:** Permission checks were scattered throughout the codebase with no central enforcement.

**Solution:**
- Created `/middleware/userScope.js` with centralized permission functions
- Updated `LoanModel` to accept `scope` parameter for state-based filtering
- Updated all loan routes to use `attachUserScope` middleware

**New Middleware (`middleware/userScope.js`):**
```javascript
attachUserScope(req, res, next)    // Attaches user permissions to request
requireStateAccess(req, res, next) // Requires user to have at least one state
buildStateFilter(userScope, alias) // Builds SQL WHERE clause for state filtering
hasStateAccess(userScope, state)   // Checks if user can access a specific state
canAccessLoan(userScope, loan)     // Checks if user can access a specific loan
```

**Model Changes (`models/loan.js`):**
- `findAll(options)` - Now accepts `options.scope` for state filtering
- `findAllPaginated(options)` - Now accepts `options.scope` for state filtering
- `checkLoanAccess(loanId, userScope)` - New method to verify loan access
- `findByIdWithScope(id, userScope)` - New method with built-in access check

**Route Changes (`routes/loanRoutes.js`):**
All loan routes now include `attachUserScope` middleware and check permissions:
- `GET /` - Filters loans by user's allowed states
- `GET /paginated` - Filters loans by user's allowed states
- `GET /:id` - Verifies user can access the loan's state
- `POST /` - Verifies user can create loans for the state
- `PUT /:id` - Verifies user can update the loan and any state changes
- `DELETE /:id` - Verifies user can delete the loan
- `POST /:id/calculate-payoff` - Verifies user can access the loan
- `POST /refinance` - Verifies access to old loan and permission for new state
- `POST /import` - Verifies permission for all states in import
- `GET /:id/transactions` - Verifies user can access the loan
- `GET /:id/audit-logs` - Verifies user can access the loan

---

### 4. Improved Session Security

**Problem:** Session configuration lacked some security best practices.

**Solution:**

**Session Configuration (`server.js`):**
```javascript
app.use(session({
    name: 'smp.sid',           // Custom name (hides technology stack)
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,              // Refresh expiry on each request
    cookie: {
        secure: config.isProduction,
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 24 * 60 * 60 * 1000,
        path: '/'
    }
}));
```

**Login Security (`routes/authRoutes.js`):**
- Added session regeneration on login (prevents session fixation attacks)
- Added tracking of login time, IP address, and user agent in session
- Updated logout to use new cookie name

---

### 5. Locked Down CORS and Added CSRF Protection

**Problem:** CORS was wide open (`app.use(cors())`) with no CSRF protection.

**Solution:**

**CORS Configuration (`server.js`):**
```javascript
const corsOptions = {
    origin: config.isProduction
        ? (process.env.ALLOWED_ORIGINS || '').split(',').filter(Boolean)
        : true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    maxAge: 86400
};
app.use(cors(corsOptions));
```

**CSRF Protection (`middleware/csrf.js`):**
- `generateCsrfToken(req)` - Generates and stores CSRF token in session
- `attachCsrfToken(req, res, next)` - Attaches token to response
- `validateCsrfToken(req, res, next)` - Validates token on state-changing requests
- `csrfTokenEndpoint(req, res)` - API endpoint to get current token

**New Endpoint:**
- `GET /api/csrf-token` - Returns CSRF token for authenticated users

**Note:** CSRF validation is currently in "warning mode" (logs but doesn't block) to allow gradual rollout. Uncomment the return statements in `validateCsrfToken` to enforce.

---

### 6. Removed Mock/Random Data from Dashboard

**Problem:** Dashboard endpoint used `Math.random()` for trends and hardcoded values for charts.

**Solution:**

**Before (Mock Data):**
```javascript
const activeLoansChange = Math.floor(Math.random() * 10 - 5);
const collectionRate = 85 + Math.floor(Math.random() * 10);
const performanceLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'];
const performanceData = [150000, 175000, 190000, 185000, 200000, total];
```

**After (Real Data):**
- **activeLoansChange:** Calculated by comparing loans added in last 30 days vs previous 30 days
- **collectionRate:** Calculated from actual paid loans / total closed loans in last 30 days
- **performanceLabels:** Actual last 6 months (e.g., "Jul", "Aug", "Sep", "Oct", "Nov", "Dec")
- **performanceData:** Real monthly loan principal totals
- **collectionsData:** Real monthly collection amounts from paid loans

---

## Files Summary

### New Files
| File | Description |
|------|-------------|
| `db/index.js` | Unified database module |
| `middleware/userScope.js` | Centralized permission enforcement |
| `middleware/csrf.js` | CSRF protection middleware |

### Modified Files
| File | Changes |
|------|---------|
| `db.js` | Converted to re-export wrapper |
| `config/pooledDb.js` | Converted to re-export wrapper |
| `models/loan.js` | Added scope parameter, access checking methods |
| `models/user.js` | Added `getLoanCount()` method |
| `routes/loanRoutes.js` | Added userScope middleware to all routes |
| `routes/userRoutes.js` | Added user deletion protection |
| `routes/authRoutes.js` | Added session regeneration, updated cookie name |
| `server.js` | Updated session config, CORS, CSRF, dashboard |
| `test-database/test-server.js` | Updated session config |

---

## Backup

A backup was created before applying these changes:
- **File:** `backups/multi_state_loans_backup_pre_refactor_20251212.db`
- **Size:** 4.8 MB
- **Contents:** 1,316 loans, 6 users

**To restore if needed:**
```bash
cp backups/multi_state_loans_backup_pre_refactor_20251212.db multi_state_loans.db
```

---

## Testing

All changes were tested on a separate test server (port 3001) before being applied to the main server (port 3000).

**Verified functionality:**
- Login/logout
- Loan CRUD operations
- Loan payoff calculations
- User management
- State permissions
- Dashboard with real data

---

## Environment Variables

New/updated environment variables:
- `DATABASE_PATH` - Path to SQLite database (required)
- `ALLOWED_ORIGINS` - Comma-separated list of allowed CORS origins (production only)
