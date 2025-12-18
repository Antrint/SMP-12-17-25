// Authentication and User Management Functions

// This will be populated by loadCurrentUser and used by other functions
let currentUser = null;
// ALL_STATES constant has been moved to utils.js

/**
 * Fetches the current user's data from the server and updates the UI.
 * Redirects to login if no user session is found or if an error occurs.
 */
async function loadCurrentUser() {
    if (typeof showLoading === 'function') showLoading('Loading user data...');
    try {
        // Ensure fetchCurrentUserAPI is available from api.js
        if (typeof fetchCurrentUserAPI !== 'function') {
            console.error("fetchCurrentUserAPI is not defined. Cannot load user.");
            if (typeof hideLoading === 'function') hideLoading();
            // Potentially redirect to login or show a critical error
            if (typeof showMessage === 'function') showMessage("Critical error: Auth functions missing.", "error");
            setTimeout(() => window.location.href = window.location.origin + '/login', 3000);
            return;
        }
        currentUser = await fetchCurrentUserAPI(); // API call
        console.log('Loaded current user:', currentUser);

        if (!currentUser || !currentUser.id) {
            if (typeof showMessage === 'function') showMessage('User session invalid. Redirecting to login.', 'error');
            setTimeout(() => window.location.href = window.location.origin + '/login', 2000);
            currentUser = null;
            if (typeof hideLoading === 'function') hideLoading();
            return;
        }
        const userFullNameEl = document.getElementById('userFullName');
        if (userFullNameEl) userFullNameEl.textContent = `${currentUser.firstName} ${currentUser.lastName}`;

        if (currentUser.role === 'admin') {
            document.querySelectorAll('.admin-only').forEach(tab => tab.classList.remove('hidden'));
        }
        if (typeof hideLoading === 'function') hideLoading();
    } catch (error) { // This catch will now handle errors from fetchCurrentUserAPI
        console.error('Error loading user:', error);
        if (typeof showMessage === 'function') showMessage(`Failed to load user: ${error.message}. Redirecting to login.`, 'error');
        currentUser = null;
        if (typeof hideLoading === 'function') hideLoading();
        setTimeout(() => window.location.href = window.location.origin + '/login', 3000);
    }
}

/**
 * Logs out the current user by calling the logout API endpoint.
 * Redirects to the login page on success.
 */
async function logout() {
    if (typeof showLoading === 'function') showLoading('Logging out...');
    try {
        // Ensure logoutAPI is available from api.js
        if (typeof logoutAPI !== 'function') {
            console.error("logoutAPI is not defined.");
            if (typeof hideLoading === 'function') hideLoading();
            if (typeof showMessage === 'function') showMessage("Logout function not available.", "error");
            return;
        }
        const result = await logoutAPI(); // API call
        if (result.success) { // Assuming API returns {success: true} on success
            if (typeof showMessage === 'function') showMessage('Logged out successfully.', 'success');
            currentUser = null;
            window.location.href = window.location.origin + '/login';
        } else {
            if (typeof hideLoading === 'function') hideLoading();
            if (typeof showMessage === 'function') showMessage(result.error || 'Logout failed.', 'error');
        }
    } catch (error) {
        console.error('Logout error:', error);
        if (typeof hideLoading === 'function') hideLoading();
        if (typeof showMessage === 'function') showMessage(`Logout error: ${error.message}`, 'error');
    }
}

/**
 * Handles the submission of the user form (add or edit).
 * @param {Event} event - The form submission event.
 */
async function handleUserFormSubmit(event) {
    event.preventDefault();
    const userId = document.getElementById('userId').value;
    const passwordField = document.getElementById('userPassword');

    const userData = {
        firstName: document.getElementById('userFirstName').value,
        lastName: document.getElementById('userLastName').value,
        username: document.getElementById('userUsername').value,
        email: document.getElementById('userEmail').value,
        role: document.getElementById('userRole').value,
    };

    if (!userId) { // New user
        userData.password = passwordField.value;
        if (!userData.password) {
            if (typeof showMessage === 'function') showMessage('Password is required for new users.', 'error');
            return;
        }
    } else if (passwordField.value) { // Existing user, password changed
        userData.password = passwordField.value;
    }

    const apiPath = userId ? `${window.location.origin}/api/users/${userId}` : `${window.location.origin}/api/users`;
    try {
        // Ensure saveUserAPI and updateUserStatePermissionsAPI are available from api.js
        if (typeof saveUserAPI !== 'function' || typeof updateUserStatePermissionsAPI !== 'function') {
            console.error("Required API functions for user form submission are not defined.");
            if (typeof showMessage === 'function') showMessage("Critical error: User management functions missing.", "error");
            return;
        }

        const result = await saveUserAPI(userData, userId); // API call

        if (result.success) {
            const savedUserId = userId || result.id;
            if (savedUserId) {
                const selectedStates = [];
                document.querySelectorAll('#userStatePermissions input[type="checkbox"]:checked').forEach(checkbox => {
                    selectedStates.push(checkbox.value);
                });
                // Second API call for state permissions
                await updateUserStatePermissionsAPI(savedUserId, selectedStates);
                // Note: Error handling for this second call could be more granular if needed.
            }
            if (typeof showMessage === 'function') showMessage(result.message || `User ${userId ? 'updated' : 'created'} successfully.`);
            if (typeof closeUserForm === 'function') closeUserForm();
            if (typeof loadUsersForAdmin === 'function') await loadUsersForAdmin();
        } else {
            // Error handling from saveUserAPI's response
            console.error('User save error response:', result);
            if (result.details) {
                const errorMessages = Object.entries(result.details).map(([field, message]) => `${field}: ${message}`).join(', ');
                if (typeof showMessage === 'function') showMessage(`Validation errors: ${errorMessages}`, 'error');
            } else {
                if (typeof showMessage === 'function') showMessage(`Error: ${result.error || result.message || 'Could not save user.'}`, 'error');
            }
        }
    } catch (error) { // Catch errors from either API call or other issues
        console.error('Error saving user or permissions:', error);
        if (typeof showMessage === 'function') showMessage(`Operation failed: ${error.message}`, 'error');
    }
}

/**
 * Deletes a user after confirmation. Admin only.
 * @param {string} userId - The ID of the user to delete.
 */
async function deleteUser(userId) {
    if (userId == currentUser.id) { // Note: Using == for potential type coercion, consider === if types are strictly controlled
        if (typeof showMessage === 'function') showMessage('You cannot delete your own account.', 'error');
        return;
    }
    const userToDelete = typeof allUsers !== 'undefined' ? allUsers.find(u => u.id == userId) : null; // Check if allUsers is defined
    if (!userToDelete) {
        if (typeof showMessage === 'function') showMessage('User not found to delete.', 'error');
        return;
    }

    const performDelete = async () => {
        try {
            // Ensure deleteUserAPI is available from api.js
            if (typeof deleteUserAPI !== 'function') {
                console.error("deleteUserAPI is not defined.");
                if (typeof showMessage === 'function') showMessage("Critical error: User deletion function missing.", "error");
                return;
            }
            const result = await deleteUserAPI(userId); // API call
            if (result.success) {
                if (typeof showMessage === 'function') showMessage(result.message || 'User deleted successfully.');
                if (typeof loadUsersForAdmin === 'function') await loadUsersForAdmin();
            } else {
                if (typeof showMessage === 'function') showMessage(`Error: ${result.error || 'Could not delete user.'}`, 'error');
            }
        } catch (error) {
            console.error('Error deleting user:', error);
            if (typeof showMessage === 'function') showMessage(`Delete operation failed: ${error.message}`, 'error');
        }
    };

    if (typeof showConfirmation === 'function') {
        showConfirmation(`Are you sure you want to delete user "${userToDelete.username}"?`, (confirmed) => {
            if (confirmed) performDelete();
        });
    } else if (confirm(`Are you sure you want to delete user "${userToDelete.username}"?`)) { // Fallback
        performDelete();
    }
}

/**
 * Populates the state permission checkboxes in the user form.
 * @param {string|null} userId - The ID of the user being edited, or null for a new user.
 */
function populateUserStatePermissions(userId = null) {
    const container = document.getElementById('userStatePermissions');
    if (!container) return;
    container.innerHTML = ''; // Clear existing checkboxes

    Object.entries(ALL_STATES).forEach(([code, name]) => {
        const div = document.createElement('div');
        div.className = 'flex items-center';
        div.innerHTML = `
            <input type="checkbox" id="state_perm_${code}" value="${code}"
                   class="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 dark:border-slate-500 dark:focus:ring-offset-slate-800 dark:checked:bg-blue-500">
            <label for="state_perm_${code}" class="ml-2 text-sm text-gray-700 dark:text-slate-300">
                ${code} - ${name}
            </label>
        `;
        container.appendChild(div);
    });

    if (userId) {
        loadUserStatePermissions(userId);
    } else {
        // Default permissions for new users (e.g., CO, IL, TN, OH)
        ['CO', 'IL', 'TN', 'OH'].forEach(code => {
            const checkbox = document.getElementById(`state_perm_${code}`);
            if (checkbox) checkbox.checked = true;
        });
    }
}

/**
 * Loads and checks the state permission checkboxes for a given user.
 * @param {string} userId - The ID of the user.
 */
async function loadUserStatePermissions(userId) {
    try {
        // Ensure fetchUserStatePermissionsAPI is available
        if (typeof fetchUserStatePermissionsAPI !== 'function') {
            console.error("fetchUserStatePermissionsAPI is not defined."); return;
        }
        const result = await fetchUserStatePermissionsAPI(userId); // API call
        if (result.success && Array.isArray(result.states)) {
            result.states.forEach(stateCode => {
                const checkbox = document.getElementById(`state_perm_${stateCode}`);
                if (checkbox) checkbox.checked = true;
            });
        }
    } catch (error) { // Catch errors from API call
        console.error('Error loading user state permissions:', error);
        // Optionally show a non-critical error to the user
    }
}

/**
 * Loads the states the current user is allowed to create loans for
 * and populates the main loan state dropdown.
 */
async function loadUserAllowedStates() {
    try {
        // Ensure fetchUserAllowedStatesAPI is available
        if (typeof fetchUserAllowedStatesAPI !== 'function') {
            console.error("fetchUserAllowedStatesAPI is not defined.");
            populateStateDropdown(['CO', 'IL', 'TN', 'OH', 'KY']); // Fallback
            if (typeof populatePortfolioStateDropdown === "function") populatePortfolioStateDropdown();
            return;
        }
        const result = await fetchUserAllowedStatesAPI(); // API call
        if (result.success && Array.isArray(result.allowedStates)) {
            populateStateDropdown(result.allowedStates);
            if (typeof populatePortfolioStateDropdown === "function") populatePortfolioStateDropdown();
        } else {
            if(typeof showMessage === 'function' && result.error) showMessage(`Could not load allowed states: ${result.error}`, 'warn');
            populateStateDropdown(['CO', 'IL', 'TN', 'OH', 'KY']);
            if (typeof populatePortfolioStateDropdown === "function") populatePortfolioStateDropdown();
        }
    } catch (error) { // Catch errors from API call
        console.error('Error loading user allowed states:', error);
        if(typeof showMessage === 'function') showMessage(`Failed to load allowed states: ${error.message}`, 'error');
        populateStateDropdown(['CO', 'IL', 'TN', 'OH', 'KY']);
        if (typeof populatePortfolioStateDropdown === "function") populatePortfolioStateDropdown();
    }
}

/**
 * Populates the main loan state dropdown with allowed states.
 * @param {string[]} allowedStates - An array of state codes (e.g., ['CO', 'IL']).
 */
function populateStateDropdown(allowedStates) {
    const dropdown = document.getElementById('loanState');
    if (!dropdown) return;

    const currentValue = dropdown.value; // Preserve current selection if possible
    dropdown.innerHTML = ''; // Clear existing options

    if (!Array.isArray(allowedStates) || allowedStates.length === 0) {
        // Add a default or placeholder if no states are allowed (should ideally not happen)
        const option = document.createElement('option');
        option.value = "CO"; // Default to CO
        option.textContent = "Colorado (CO)";
        dropdown.appendChild(option);
    } else {
        allowedStates.forEach(stateCode => {
            if (ALL_STATES[stateCode]) {
                const option = document.createElement('option');
                option.value = stateCode;
                option.textContent = `${ALL_STATES[stateCode]} (${stateCode})`;
                dropdown.appendChild(option);
            }
        });
    }

    // Restore previous selection if it's still valid, or set to the first allowed state
    if (currentValue && allowedStates.includes(currentValue)) {
        dropdown.value = currentValue;
    } else if (allowedStates.length > 0) {
        dropdown.value = allowedStates[0];
    } else {
        dropdown.value = "CO"; // Fallback if allowedStates was empty
    }

    // Important: Trigger change to update UI based on selected state
    if (typeof toggleStateSpecificFields === 'function') {
         toggleStateSpecificFields();
    }
}
