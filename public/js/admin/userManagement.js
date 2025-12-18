// User Management Tab Logic (Admin Only)

// Assumes `allUsers` and `currentUser` are made available by auth.js or app.js
// Assumes `ALL_STATES` is available (e.g. from auth.js or utils.js)
// Assumes `showMessage`, `showConfirmation`, `showLoading`, `hideLoading` are available from ui.js
// Assumes `populateUserStatePermissions`, `handleUserFormSubmit`, `deleteUser` are available from auth.js


/**
 * Renders the table of users in the User Management tab.
 * This function is called after users are loaded by `loadUsersForAdmin` (likely in api.js or auth.js).
 */
function renderUsersTable() {
    const tbody = document.getElementById('usersTableBody');
    const noUsersState = document.getElementById('noUsersState');

    if (!tbody || !noUsersState) {
        console.error("User management table elements not found.");
        return;
    }
    tbody.innerHTML = '';

    // Filter out the current user from the list if allUsers is available and populated
    const usersToDisplay = (typeof allUsers !== 'undefined' && Array.isArray(allUsers))
        ? allUsers.filter(user => user.id !== (currentUser ? currentUser.id : null))
        : [];

    if (usersToDisplay.length === 0) {
        noUsersState.classList.remove('hidden');
        return;
    }
    noUsersState.classList.add('hidden');

    usersToDisplay.forEach(user => {
        const row = tbody.insertRow();
        row.className = 'user-row border-b dark:border-slate-700 hover:bg-gray-50 dark:hover:bg-slate-700/50'; // Added border and hover
        row.innerHTML = `
            <td class="border dark:border-slate-600 p-2">${user.firstName || ''} ${user.lastName || ''}</td>
            <td class="border dark:border-slate-600 p-2">${user.username}</td>
            <td class="border dark:border-slate-600 p-2">${user.email || ''}</td>
            <td class="border dark:border-slate-600 p-2">${user.role}</td>
            <td class="border dark:border-slate-600 p-2">${user.lastLogin ? new Date(user.lastLogin).toLocaleString() : 'Never'}</td>
            <td class="border dark:border-slate-600 p-2 text-center">
                <button onclick="openUserForm('${user.id}')" class="bg-blue-500 hover:bg-blue-600 text-white px-2 py-1 rounded text-xs mr-1 dark:bg-blue-600 dark:hover:bg-blue-500">Edit</button>
                ${user.id !== (currentUser ? currentUser.id : null) ? `<button onclick="deleteUser('${user.id}')" class="bg-red-500 hover:bg-red-600 text-white px-2 py-1 rounded text-xs dark:bg-red-600 dark:hover:bg-red-500">Delete</button>` : ''}
            </td>
        `;
    });
}

/**
 * Opens the user form modal, optionally pre-filling it with a user's data for editing.
 * @param {string|null} [userId=null] - The ID of the user to edit. If null, opens form for adding a new user.
 */
function openUserForm(userId = null) {
    const form = document.getElementById('userForm');
    const userIdInput = document.getElementById('userId');
    const passwordHint = document.getElementById('passwordHint');
    const userFormTitle = document.getElementById('userFormTitle');
    const userPasswordInput = document.getElementById('userPassword');
    const userFormModal = document.getElementById('userFormModal');

    if (!form || !userIdInput || !passwordHint || !userFormTitle || !userPasswordInput || !userFormModal) {
        console.error("User form modal elements not found.");
        return;
    }

    form.reset(); // Clear previous form data
    userIdInput.value = '';
    passwordHint.classList.toggle('hidden', !userId);

    if (userId) {
        const user = (typeof allUsers !== 'undefined' && Array.isArray(allUsers)) ? allUsers.find(u => u.id == userId) : null;
        if (!user) {
            if(typeof showMessage === 'function') showMessage('User not found.', 'error');
            return;
        }
        userFormTitle.textContent = 'Edit User';
        userIdInput.value = user.id;
        document.getElementById('userFirstName').value = user.firstName || '';
        document.getElementById('userLastName').value = user.lastName || '';
        document.getElementById('userUsername').value = user.username || '';
        document.getElementById('userEmail').value = user.email || '';
        document.getElementById('userRole').value = user.role || 'user';
        userPasswordInput.placeholder = "Leave blank to keep current";
        userPasswordInput.required = false;
    } else {
        userFormTitle.textContent = 'Add New User';
        userPasswordInput.placeholder = "Required";
        userPasswordInput.required = true;
    }

    // Populate state permissions checkboxes
    if (typeof populateUserStatePermissions === 'function') {
        populateUserStatePermissions(userId); // from auth.js
    } else {
        console.warn("populateUserStatePermissions function not found. State permissions may not be editable.");
    }

    userFormModal.classList.remove('hidden');
}

/**
 * Closes the user form modal.
 */
function closeUserForm() {
    const userFormModal = document.getElementById('userFormModal');
    if (userFormModal) {
        userFormModal.classList.add('hidden');
    }
}

// Initialization for User Management tab (e.g., attaching event listeners)
// This would typically be called when the User Management tab is switched to,
// or once on page load if the tab might be initially visible.
function initializeUserManagementTab() {
    // The form submission is handled by `handleUserFormSubmit` in auth.js,
    // which is attached to the form in app.js or directly in the HTML.
    // Delete buttons in the table call `deleteUser` from auth.js directly.
    // `loadUsersForAdmin` (from api.js/auth.js) should be called when switching to this tab.
    if (currentUser && currentUser.role === 'admin' && typeof loadUsersForAdmin === 'function') {
         // loadUsersForAdmin(); // This will fetch users and then call renderUsersTable
    }
}
