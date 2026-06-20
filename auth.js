/**
 * Shyama Watch & Electronics — Authentication Module
 * Handles login, logout, session management, and route protection.
 */

const Auth = (() => {
  let currentUser = null;

  function init() {
    // Restore session if exists (localStorage — synchronous)
    currentUser = DB.getSession();
    return currentUser;
  }

  async function login(userId, password) {
    const user = await DB.authenticateUser(userId, password);
    if (!user) {
      throw new Error('Invalid User ID or Password');
    }
    currentUser = user;
    DB.setSession(user);
    return user;
  }

  function logout() {
    currentUser = null;
    DB.clearSession();
  }

  function getCurrentUser() {
    return currentUser;
  }

  function isLoggedIn() {
    return currentUser !== null;
  }

  function isAdmin() {
    return currentUser && currentUser.role === 'admin';
  }

  function isStaff() {
    return currentUser && currentUser.role === 'staff';
  }

  function requireAuth() {
    if (!isLoggedIn()) {
      throw new Error('Authentication required');
    }
    return currentUser;
  }

  function requireAdmin() {
    requireAuth();
    if (!isAdmin()) {
      throw new Error('Admin access required');
    }
    return currentUser;
  }

  return {
    init,
    login,
    logout,
    getCurrentUser,
    isLoggedIn,
    isAdmin,
    isStaff,
    requireAuth,
    requireAdmin
  };
})();
