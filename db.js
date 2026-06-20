/**
 * Shyama Watch & Electronics — Data Layer (Firebase Realtime Database)
 * Handles all CRUD operations for users and damaged stock entries.
 * All database operations are async and return Promises.
 * Session management stays in localStorage (per-browser, by design).
 */

const DB = (() => {
  const KEYS = {
    SESSION: 'sw_current_user'
  };

  let db = null;

  // ===== INITIALIZATION =====

  async function init() {
    db = firebase.database();

    // Check if default admin user exists; if not, create it
    const usersSnap = await db.ref('users').orderByChild('userId').equalTo('admin').once('value');
    if (!usersSnap.exists()) {
      const adminId = generateId();
      await db.ref('users/' + adminId).set({
        id: adminId,
        userId: 'admin',
        name: 'Koushik Dey',
        password: hashPassword('koushikadmin'),
        role: 'admin',
        createdAt: new Date().toISOString()
      });
      console.log('[DB] Default admin user created in Firebase.');
    }

    console.log('[DB] Firebase database initialized.');
  }

  // ===== HELPERS =====

  function generateId() {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
  }

  // Simple hash for demo purposes (NOT cryptographically secure)
  function hashPassword(password) {
    let hash = 0;
    for (let i = 0; i < password.length; i++) {
      const char = password.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return 'h_' + Math.abs(hash).toString(36);
  }

  // ===== USER OPERATIONS =====

  async function getAllUsers() {
    const snapshot = await db.ref('users').once('value');
    const users = [];
    snapshot.forEach(child => {
      users.push(child.val());
    });
    return users;
  }

  async function getStaffUsers() {
    const users = await getAllUsers();
    return users.filter(u => u.role === 'staff');
  }

  async function getUserById(id) {
    const snap = await db.ref('users/' + id).once('value');
    return snap.exists() ? snap.val() : null;
  }

  async function getUserByUserId(userId) {
    const snapshot = await db.ref('users').orderByChild('userId').equalTo(userId).once('value');
    let user = null;
    snapshot.forEach(child => {
      user = child.val();
    });
    return user;
  }

  async function authenticateUser(userId, password) {
    const user = await getUserByUserId(userId);
    if (!user) return null;
    if (user.password !== hashPassword(password)) return null;
    // Return user without password
    const { password: _, ...safeUser } = user;
    return safeUser;
  }

  async function createUser(userData) {
    // Check if userId already exists
    const existingUser = await getUserByUserId(userData.userId);
    if (existingUser) {
      throw new Error('User ID already exists');
    }

    const newUser = {
      id: generateId(),
      userId: userData.userId,
      name: userData.name,
      password: hashPassword(userData.password),
      role: userData.role || 'staff',
      createdAt: new Date().toISOString()
    };

    await db.ref('users/' + newUser.id).set(newUser);

    const { password: _, ...safeUser } = newUser;
    return safeUser;
  }

  async function updateUser(id, updates) {
    const snap = await db.ref('users/' + id).once('value');
    if (!snap.exists()) throw new Error('User not found');

    const user = snap.val();

    // If changing userId, check it doesn't already exist
    if (updates.userId && updates.userId !== user.userId) {
      const existing = await getUserByUserId(updates.userId);
      if (existing) {
        throw new Error('User ID already exists');
      }
    }

    if (updates.password) {
      updates.password = hashPassword(updates.password);
    }

    const updatedUser = { ...user, ...updates };
    await db.ref('users/' + id).set(updatedUser);
    return updatedUser;
  }

  async function deleteUser(id) {
    const snap = await db.ref('users/' + id).once('value');
    if (!snap.exists()) throw new Error('User not found');
    await db.ref('users/' + id).remove();
  }

  // ===== SESSION (stays in localStorage — per-browser, by design) =====

  function setSession(user) {
    localStorage.setItem(KEYS.SESSION, JSON.stringify(user));
  }

  function getSession() {
    try {
      return JSON.parse(localStorage.getItem(KEYS.SESSION));
    } catch {
      return null;
    }
  }

  function clearSession() {
    localStorage.removeItem(KEYS.SESSION);
  }

  // ===== DAMAGED STOCK OPERATIONS =====

  async function getAllStocks() {
    const snapshot = await db.ref('stocks').once('value');
    const stocks = [];
    snapshot.forEach(child => {
      stocks.push(child.val());
    });
    return stocks;
  }

  async function getStockById(id) {
    const snap = await db.ref('stocks/' + id).once('value');
    return snap.exists() ? snap.val() : null;
  }

  async function getStocksByStaff(staffUid) {
    const stocks = await getAllStocks();
    return stocks.filter(s => s.enteredBy.uid === staffUid);
  }

  async function createStock(stockData, staffUser) {
    const newStock = {
      id: generateId(),
      itemName: stockData.itemName.trim(),
      category: stockData.category,
      model: stockData.model.trim(),
      serialNumber: stockData.serialNumber.trim(),
      quantity: parseInt(stockData.quantity, 10),
      dateOfArrival: stockData.dateOfArrival,
      dateDefectFound: stockData.dateDefectFound,
      isReturned: false,
      dateReturned: null,
      remarks: stockData.remarks ? stockData.remarks.trim() : '',
      enteredBy: {
        uid: staffUser.id,
        userId: staffUser.userId,
        name: staffUser.name
      },
      createdAt: new Date().toISOString(),
      lastModifiedBy: null
    };

    await db.ref('stocks/' + newStock.id).set(newStock);
    return newStock;
  }

  async function updateStock(id, updates, modifiedByUid) {
    const snap = await db.ref('stocks/' + id).once('value');
    if (!snap.exists()) throw new Error('Stock entry not found');

    const stock = snap.val();
    const updated = {
      ...stock,
      ...updates,
      lastModifiedBy: modifiedByUid || stock.lastModifiedBy
    };

    await db.ref('stocks/' + id).set(updated);
    return updated;
  }

  async function markStockReturned(id, dateReturned, modifiedByUid) {
    return updateStock(id, {
      isReturned: true,
      dateReturned: dateReturned
    }, modifiedByUid);
  }

  async function deleteStock(id) {
    const snap = await db.ref('stocks/' + id).once('value');
    if (!snap.exists()) throw new Error('Stock entry not found');
    await db.ref('stocks/' + id).remove();
  }

  // ===== ANALYTICS =====

  async function getStats() {
    const stocks = await getAllStocks();
    const staffUsers = await getStaffUsers();
    const total = stocks.length;
    const returned = stocks.filter(s => s.isReturned).length;
    const pending = total - returned;
    const staffCount = staffUsers.length;

    return { total, returned, pending, staffCount };
  }

  function calculateUndetectedDuration(stock) {
    const arrival = new Date(stock.dateOfArrival);
    const detected = new Date(stock.dateDefectFound);
    const diffMs = detected - arrival;
    return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  }

  function calculateReturnDuration(stock) {
    if (!stock.isReturned || !stock.dateReturned) return null;
    const detected = new Date(stock.dateDefectFound);
    const returned = new Date(stock.dateReturned);
    const diffMs = returned - detected;
    return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  }

  function calculatePendingDuration(stock) {
    if (stock.isReturned) return null;
    const detected = new Date(stock.dateDefectFound);
    const now = new Date();
    const diffMs = now - detected;
    return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  }

  // ===== RESET (for testing) =====

  async function resetDatabase() {
    await db.ref('users').remove();
    await db.ref('stocks').remove();
    localStorage.removeItem(KEYS.SESSION);
    await init();
  }

  // ===== PUBLIC API =====

  return {
    init,
    generateId,
    // Users
    getAllUsers,
    getStaffUsers,
    getUserById,
    getUserByUserId,
    authenticateUser,
    createUser,
    updateUser,
    deleteUser,
    // Session
    setSession,
    getSession,
    clearSession,
    // Stocks
    getAllStocks,
    getStockById,
    getStocksByStaff,
    createStock,
    updateStock,
    markStockReturned,
    deleteStock,
    // Analytics
    getStats,
    calculateUndetectedDuration,
    calculateReturnDuration,
    calculatePendingDuration,
    // Reset
    resetDatabase
  };
})();
