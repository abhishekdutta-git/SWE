/**
 * Shyama Watch & Electronics — Main App Router & Utilities
 * Handles initialization, navigation, and shared utility functions.
 */

const App = (() => {

  // ===== INITIALIZATION =====

  async function init() {
    // Show a loading state while Firebase initializes
    const loginSection = document.getElementById('login-section');
    if (loginSection) {
      loginSection.querySelector('.login-card h2').textContent = 'Connecting...';
    }

    try {
      // Initialize Firebase database (creates default admin if needed)
      await DB.init();

      // Check for existing session
      const user = Auth.init();

      if (user) {
        showDashboard(user);
      } else {
        showLogin();
      }
    } catch (err) {
      console.error('[App] Initialization failed:', err);
      if (loginSection) {
        loginSection.querySelector('.login-card h2').textContent = 'Sign In';
      }
      showLogin();
      showToast('Failed to connect to database. Please check your internet connection.', 'error');
    }

    // Register service worker
    registerServiceWorker();
  }

  // ===== NAVIGATION =====

  function showLogin() {
    document.getElementById('app-header').classList.add('section-hidden');
    document.getElementById('login-section').classList.remove('section-hidden');
    document.getElementById('staff-section').classList.add('section-hidden');
    document.getElementById('admin-section').classList.add('section-hidden');

    // Reset login card title
    const loginCard = document.querySelector('.login-card h2');
    if (loginCard) loginCard.textContent = 'Sign In';

    attachLoginEvents();
  }

  function showDashboard(user) {
    document.getElementById('login-section').classList.add('section-hidden');
    document.getElementById('app-header').classList.remove('section-hidden');

    // Update header
    document.getElementById('header-user-name').textContent = user.name;
    const roleEl = document.getElementById('header-user-role');
    roleEl.textContent = user.role.toUpperCase();
    roleEl.className = `header-user-role role-${user.role}`;

    // Show/hide change password button for admin
    const changePwdBtn = document.getElementById('btn-change-password');
    if (changePwdBtn) {
      if (user.role === 'admin') {
        changePwdBtn.style.display = 'flex';
      } else {
        changePwdBtn.style.display = 'none';
      }
    }

    // Attach header button events (logout + change password)
    attachHeaderEvents();

    if (user.role === 'admin') {
      document.getElementById('staff-section').classList.add('section-hidden');
      document.getElementById('admin-section').classList.remove('section-hidden');
      Admin.renderDashboard();
    } else {
      document.getElementById('admin-section').classList.add('section-hidden');
      document.getElementById('staff-section').classList.remove('section-hidden');
      Staff.renderDashboard();
    }
  }

  // ===== HEADER EVENTS (Logout + Change Password) =====

  function attachHeaderEvents() {
    // Change password button
    const changePwdBtn = document.getElementById('btn-change-password');
    if (changePwdBtn) {
      const newChangePwd = changePwdBtn.cloneNode(true);
      changePwdBtn.parentNode.replaceChild(newChangePwd, changePwdBtn);

      newChangePwd.addEventListener('click', () => {
        showChangePasswordModal();
      });
    }

    // Logout button
    const logoutBtn = document.getElementById('btn-logout');
    if (logoutBtn) {
      const newLogout = logoutBtn.cloneNode(true);
      logoutBtn.parentNode.replaceChild(newLogout, logoutBtn);

      newLogout.addEventListener('click', () => {
        Auth.logout();
        showToast('Logged out successfully', 'success');
        showLogin();
        // Clear form
        document.getElementById('login-userid').value = '';
        document.getElementById('login-password').value = '';
      });
    }
  }

  // ===== LOGIN EVENTS =====

  function attachLoginEvents() {
    const form = document.getElementById('login-form');
    const errorEl = document.getElementById('login-error');

    if (form) {
      // Remove existing listeners by cloning
      const newForm = form.cloneNode(true);
      form.parentNode.replaceChild(newForm, form);

      newForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const userId = document.getElementById('login-userid').value.trim();
        const password = document.getElementById('login-password').value;

        if (!userId || !password) {
          showLoginError('Please enter both User ID and Password');
          return;
        }

        // Disable button while authenticating
        const loginBtn = document.getElementById('btn-login');
        const originalText = loginBtn.innerHTML;
        loginBtn.disabled = true;
        loginBtn.innerHTML = '⏳ Signing in...';

        try {
          const user = await Auth.login(userId, password);
          errorEl.classList.remove('visible');
          showToast(`Welcome back, ${user.name}!`, 'success');
          showDashboard(user);
        } catch (err) {
          showLoginError(err.message);
        } finally {
          loginBtn.disabled = false;
          loginBtn.innerHTML = originalText;
        }
      });
    }

    // Password toggle
    const toggleBtn = document.getElementById('login-password-toggle');
    if (toggleBtn) {
      const newToggle = toggleBtn.cloneNode(true);
      toggleBtn.parentNode.replaceChild(newToggle, toggleBtn);

      newToggle.addEventListener('click', () => {
        const pwdInput = document.getElementById('login-password');
        pwdInput.type = pwdInput.type === 'password' ? 'text' : 'password';
        newToggle.textContent = pwdInput.type === 'password' ? '👁' : '🙈';
      });
    }
  }

  function showLoginError(message) {
    const errorEl = document.getElementById('login-error');
    errorEl.textContent = message;
    errorEl.classList.add('visible');
  }

  // ===== CHANGE PASSWORD MODAL =====

  function showChangePasswordModal() {
    const modal = document.getElementById('modal-overlay');
    if (!modal) return;

    modal.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h3>🔑 Change Admin Password</h3>
          <button class="modal-close" id="modal-close-btn">&times;</button>
        </div>
        <div class="modal-body">
          <form id="change-password-form" novalidate autocomplete="off">
            <div class="form-group">
              <label class="form-label" for="change-pwd-current">Current Password *</label>
              <div class="password-wrapper">
                <input type="password" class="form-input" id="change-pwd-current" placeholder="Enter current password" autocomplete="current-password" required>
                <button type="button" class="password-toggle" id="toggle-current-pwd">👁</button>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="change-pwd-new">New Password *</label>
              <div class="password-wrapper">
                <input type="password" class="form-input" id="change-pwd-new" placeholder="Enter new password (min. 4 chars)" autocomplete="new-password" required>
                <button type="button" class="password-toggle" id="toggle-new-pwd">👁</button>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label" for="change-pwd-confirm">Confirm New Password *</label>
              <div class="password-wrapper">
                <input type="password" class="form-input" id="change-pwd-confirm" placeholder="Confirm new password" autocomplete="new-password" required>
                <button type="button" class="password-toggle" id="toggle-confirm-pwd">👁</button>
              </div>
            </div>
          </form>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" id="modal-cancel-btn">Cancel</button>
          <button class="btn btn-primary" id="modal-submit-pwd-btn">💾 Update Password</button>
        </div>
      </div>
    `;

    modal.classList.add('visible');

    const setupToggle = (toggleId, inputId) => {
      const toggle = document.getElementById(toggleId);
      const input = document.getElementById(inputId);
      if (toggle && input) {
        toggle.addEventListener('click', () => {
          input.type = input.type === 'password' ? 'text' : 'password';
          toggle.textContent = input.type === 'password' ? '👁' : '🙈';
        });
      }
    };

    setupToggle('toggle-current-pwd', 'change-pwd-current');
    setupToggle('toggle-new-pwd', 'change-pwd-new');
    setupToggle('toggle-confirm-pwd', 'change-pwd-confirm');

    const closeBtn = document.getElementById('modal-close-btn');
    const cancelBtn = document.getElementById('modal-cancel-btn');
    const closeModal = () => modal.classList.remove('visible');

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    if (cancelBtn) cancelBtn.addEventListener('click', closeModal);

    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal();
    });

    const submitBtn = document.getElementById('modal-submit-pwd-btn');
    if (submitBtn) {
      submitBtn.addEventListener('click', async () => {
        const currentPwd = document.getElementById('change-pwd-current').value;
        const newPwd = document.getElementById('change-pwd-new').value;
        const confirmPwd = document.getElementById('change-pwd-confirm').value;

        if (!currentPwd || !newPwd || !confirmPwd) {
          showToast('Please fill in all fields', 'error');
          return;
        }

        if (newPwd.length < 4) {
          showToast('New password must be at least 4 characters', 'error');
          return;
        }

        if (newPwd !== confirmPwd) {
          showToast('New passwords do not match', 'error');
          return;
        }

        if (newPwd === currentPwd) {
          showToast('New password cannot be the same as the current password', 'error');
          return;
        }

        const currentUser = Auth.getCurrentUser();
        if (!currentUser) {
          showToast('Session expired, please login again', 'error');
          showLogin();
          closeModal();
          return;
        }

        try {
          const authUser = await DB.authenticateUser(currentUser.userId, currentPwd);
          if (!authUser) {
            showToast('Current password is incorrect', 'error');
            return;
          }

          await DB.updateUser(currentUser.id, { password: newPwd });
          showToast('Password updated successfully!', 'success');
          closeModal();
        } catch (err) {
          showToast('Error: ' + err.message, 'error');
        }
      });
    }
  }


  // ===== TOAST NOTIFICATIONS =====

  function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const icons = {
      success: '✅',
      error: '❌',
      warning: '⚠️',
      info: 'ℹ️'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <span class="toast-icon">${icons[type] || icons.info}</span>
      <span>${escapeHtml(message)}</span>
    `;

    container.appendChild(toast);

    // Auto-remove after 4 seconds
    setTimeout(() => {
      toast.classList.add('toast-exit');
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 300);
    }, 4000);
  }

  // ===== UTILITY FUNCTIONS =====

  function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return dateStr;
    }
  }

  function formatDateTime(dateStr) {
    if (!dateStr) return '—';
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return dateStr;
    }
  }

  function getDurationClass(days) {
    if (days > 30) return 'duration-long';
    if (days > 7) return 'duration-medium';
    return 'duration-short';
  }

  // ===== SERVICE WORKER =====

  function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js')
        .then(() => console.log('[App] Service Worker registered'))
        .catch(err => console.log('[App] SW registration failed:', err));
    }
  }

  // ===== PUBLIC API =====

  return {
    init,
    showToast,
    escapeHtml,
    formatDate,
    formatDateTime,
    getDurationClass,
    showLogin,
    showDashboard
  };
})();

// Start the app when DOM is ready
document.addEventListener('DOMContentLoaded', App.init);
