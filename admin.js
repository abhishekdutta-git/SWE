/**
 * Shyama Watch & Electronics — Admin Module
 * Handles admin dashboard: all entries view, editing, staff management, analytics.
 */

const Admin = (() => {

  let currentFilter = { search: '', status: 'all', staff: 'all' };

  // ===== RENDER DASHBOARD =====

  async function renderDashboard() {
    const container = document.getElementById('admin-section');
    const stats = await DB.getStats();

    const allEntriesHtml = await renderAllEntries();
    const staffMgmtHtml = await renderStaffManagement();

    container.innerHTML = `
      <div class="stats-grid animate-slide-up">
        <div class="stat-card accent">
          <div class="stat-value">${stats.total}</div>
          <div class="stat-label">Total Reports</div>
        </div>
        <div class="stat-card danger">
          <div class="stat-value">${stats.pending}</div>
          <div class="stat-label">Pending Return</div>
        </div>
        <div class="stat-card success">
          <div class="stat-value">${stats.returned}</div>
          <div class="stat-label">Returned</div>
        </div>
        <div class="stat-card info">
          <div class="stat-value">${stats.staffCount}</div>
          <div class="stat-label">Staff Members</div>
        </div>
      </div>

      <div class="tab-nav" role="tablist">
        <button class="tab-btn active" data-tab="admin-all-entries" role="tab" id="tab-all-entries">📋 All Entries</button>
        <button class="tab-btn" data-tab="admin-staff-mgmt" role="tab" id="tab-staff-mgmt">👥 Staff Management</button>
      </div>

      <div id="admin-all-entries" class="tab-content active">
        ${allEntriesHtml}
      </div>

      <div id="admin-staff-mgmt" class="tab-content">
        ${staffMgmtHtml}
      </div>
    `;

    attachAdminEvents();
  }

  // ===== ALL ENTRIES VIEW =====

  async function renderAllEntries() {
    const stocks = await DB.getAllStocks();
    const staffUsers = await DB.getStaffUsers();

    const staffOptions = staffUsers.map(s =>
      `<option value="${s.id}" ${currentFilter.staff === s.id ? 'selected' : ''}>${App.escapeHtml(s.name)} (${App.escapeHtml(s.userId)})</option>`
    ).join('');

    const filterBar = `
      <div class="filter-bar">
        <div class="search-input-wrapper">
          <span class="search-icon">🔍</span>
          <input type="text" class="form-input" id="admin-search" placeholder="Search items, models, serial numbers..." value="${App.escapeHtml(currentFilter.search)}">
        </div>
        <select class="form-select filter-select" id="admin-filter-status">
          <option value="all" ${currentFilter.status === 'all' ? 'selected' : ''}>All Status</option>
          <option value="pending" ${currentFilter.status === 'pending' ? 'selected' : ''}>Pending Return</option>
          <option value="returned" ${currentFilter.status === 'returned' ? 'selected' : ''}>Returned</option>
        </select>
        <select class="form-select filter-select" id="admin-filter-staff">
          <option value="all" ${currentFilter.staff === 'all' ? 'selected' : ''}>All Staff</option>
          ${staffOptions}
        </select>
      </div>
    `;

    // Filter stocks
    let filtered = [...stocks];

    if (currentFilter.search) {
      const q = currentFilter.search.toLowerCase();
      filtered = filtered.filter(s =>
        s.itemName.toLowerCase().includes(q) ||
        s.model.toLowerCase().includes(q) ||
        s.serialNumber.toLowerCase().includes(q) ||
        s.enteredBy.name.toLowerCase().includes(q) ||
        s.enteredBy.userId.toLowerCase().includes(q)
      );
    }

    if (currentFilter.status === 'pending') {
      filtered = filtered.filter(s => !s.isReturned);
    } else if (currentFilter.status === 'returned') {
      filtered = filtered.filter(s => s.isReturned);
    }

    if (currentFilter.staff !== 'all') {
      filtered = filtered.filter(s => s.enteredBy.uid === currentFilter.staff);
    }

    // Sort newest first
    filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    if (filtered.length === 0) {
      return `
        ${filterBar}
        <div class="card">
          <div class="empty-state">
            <span class="icon">📭</span>
            <h3>${stocks.length === 0 ? 'No Entries Yet' : 'No Results Found'}</h3>
            <p>${stocks.length === 0 ? 'No damaged stock has been reported by staff yet.' : 'Try adjusting your search or filters.'}</p>
          </div>
        </div>
      `;
    }

    const rows = filtered.map(stock => {
      const undetectedDays = DB.calculateUndetectedDuration(stock);
      const returnDays = DB.calculateReturnDuration(stock);
      const pendingDays = DB.calculatePendingDuration(stock);

      const returnStatus = stock.isReturned
        ? `<span class="badge badge-success">✓ Returned</span>`
        : `<span class="badge badge-danger">⏳ Pending</span>`;

      const durationDisplay = stock.isReturned
        ? `<span class="duration ${App.getDurationClass(returnDays)}">${returnDays} day${returnDays !== 1 ? 's' : ''}</span>`
        : `<span class="duration duration-long">${pendingDays} day${pendingDays !== 1 ? 's' : ''} (ongoing)</span>`;

      return `
        <tr>
          <td>
            <strong>${App.escapeHtml(stock.itemName)}</strong>
            <br><span style="font-size:0.72rem;color:var(--text-muted)">${App.escapeHtml(stock.category)}</span>
          </td>
          <td>${App.escapeHtml(stock.model)}</td>
          <td><code style="font-size:0.78rem;background:var(--bg-input);padding:2px 6px;border-radius:4px;">${App.escapeHtml(stock.serialNumber)}</code></td>
          <td>${stock.quantity}</td>
          <td>${App.formatDate(stock.dateOfArrival)}</td>
          <td>${App.formatDate(stock.dateDefectFound)}</td>
          <td><span class="duration ${App.getDurationClass(undetectedDays)}">${undetectedDays} day${undetectedDays !== 1 ? 's' : ''}</span></td>
          <td>${returnStatus}</td>
          <td>${stock.isReturned ? App.formatDate(stock.dateReturned) : '—'}</td>
          <td>${durationDisplay}</td>
          <td>
            <strong>${App.escapeHtml(stock.enteredBy.name)}</strong>
            <br><span style="font-size:0.72rem;color:var(--text-muted)">${App.escapeHtml(stock.enteredBy.userId)}</span>
          </td>
          <td>
            <div style="display:flex;gap:4px;">
              <button class="btn btn-secondary btn-sm btn-admin-view" data-id="${stock.id}" title="View Details">👁</button>
              <button class="btn btn-secondary btn-sm btn-admin-edit" data-id="${stock.id}" title="Edit">✏️</button>
              <button class="btn btn-danger btn-sm btn-admin-delete" data-id="${stock.id}" title="Delete">🗑</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    return `
      ${filterBar}
      <div class="card">
        <div class="card-header">
          <h3 class="card-title"><span class="icon">📊</span> All Damaged Stock Reports</h3>
          <span class="badge badge-accent">${filtered.length} of ${stocks.length}</span>
        </div>
        <div class="table-wrapper">
          <table class="data-table" id="admin-entries-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Model</th>
                <th>Serial No.</th>
                <th>Qty</th>
                <th>Arrival</th>
                <th>Defect Found</th>
                <th>Undetected</th>
                <th>Status</th>
                <th>Returned</th>
                <th>Return Duration</th>
                <th>Entered By</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  // ===== STAFF MANAGEMENT =====

  async function renderStaffManagement() {
    const staffUsers = await DB.getStaffUsers();

    let staffCards;
    if (staffUsers.length === 0) {
      staffCards = `<div class="empty-state"><span class="icon">👤</span><h3>No Staff</h3><p>Create your first staff account.</p></div>`;
    } else {
      // Use Promise.all to fetch entry counts for all staff in parallel
      const staffWithEntries = await Promise.all(
        staffUsers.map(async (staff) => {
          const entries = await DB.getStocksByStaff(staff.id);
          return { staff, entryCount: entries.length };
        })
      );

      staffCards = staffWithEntries.map(({ staff, entryCount }) => {
        const initials = staff.name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2);

        return `
          <div class="staff-card">
            <div class="staff-info">
              <div class="staff-avatar">${initials}</div>
              <div>
                <div class="staff-name">${App.escapeHtml(staff.name)}</div>
                <div class="staff-id">${App.escapeHtml(staff.userId)} · ${entryCount} entries</div>
              </div>
            </div>
            <div class="staff-actions">
              <button class="btn btn-secondary btn-sm btn-edit-staff" data-id="${staff.id}">✏️ Edit</button>
              <button class="btn btn-danger btn-sm btn-delete-staff" data-id="${staff.id}">🗑</button>
            </div>
          </div>
        `;
      }).join('');
    }

    return `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title"><span class="icon">👥</span> Staff Members</h3>
          <button class="btn btn-primary btn-sm" id="btn-add-staff">➕ Add Staff</button>
        </div>
        ${staffCards}
      </div>
    `;
  }

  // ===== EVENT HANDLERS =====

  function attachAdminEvents() {
    // Tab switching
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab).classList.add('active');
      });
    });

    // Search
    const searchInput = document.getElementById('admin-search');
    if (searchInput) {
      let debounce;
      searchInput.addEventListener('input', () => {
        clearTimeout(debounce);
        debounce = setTimeout(() => {
          currentFilter.search = searchInput.value;
          refreshEntries();
        }, 300);
      });
    }

    // Filters
    const statusFilter = document.getElementById('admin-filter-status');
    if (statusFilter) {
      statusFilter.addEventListener('change', () => {
        currentFilter.status = statusFilter.value;
        refreshEntries();
      });
    }

    const staffFilter = document.getElementById('admin-filter-staff');
    if (staffFilter) {
      staffFilter.addEventListener('change', () => {
        currentFilter.staff = staffFilter.value;
        refreshEntries();
      });
    }

    // Action buttons
    document.querySelectorAll('.btn-admin-view').forEach(btn => {
      btn.addEventListener('click', () => showViewModal(btn.dataset.id));
    });

    document.querySelectorAll('.btn-admin-edit').forEach(btn => {
      btn.addEventListener('click', () => showEditModal(btn.dataset.id));
    });

    document.querySelectorAll('.btn-admin-delete').forEach(btn => {
      btn.addEventListener('click', () => showDeleteConfirm(btn.dataset.id));
    });

    // Staff management
    const addStaffBtn = document.getElementById('btn-add-staff');
    if (addStaffBtn) {
      addStaffBtn.addEventListener('click', showAddStaffModal);
    }

    document.querySelectorAll('.btn-edit-staff').forEach(btn => {
      btn.addEventListener('click', () => showEditStaffModal(btn.dataset.id));
    });

    document.querySelectorAll('.btn-delete-staff').forEach(btn => {
      btn.addEventListener('click', () => showDeleteStaffConfirm(btn.dataset.id));
    });
  }

  async function refreshEntries() {
    const container = document.getElementById('admin-all-entries');
    if (container) {
      container.innerHTML = await renderAllEntries();
      // Re-attach entry-specific events
      document.querySelectorAll('.btn-admin-view').forEach(btn => {
        btn.addEventListener('click', () => showViewModal(btn.dataset.id));
      });
      document.querySelectorAll('.btn-admin-edit').forEach(btn => {
        btn.addEventListener('click', () => showEditModal(btn.dataset.id));
      });
      document.querySelectorAll('.btn-admin-delete').forEach(btn => {
        btn.addEventListener('click', () => showDeleteConfirm(btn.dataset.id));
      });

      // Re-attach filter events
      const searchInput = document.getElementById('admin-search');
      if (searchInput) {
        let debounce;
        searchInput.addEventListener('input', () => {
          clearTimeout(debounce);
          debounce = setTimeout(() => {
            currentFilter.search = searchInput.value;
            refreshEntries();
          }, 300);
        });
        searchInput.focus();
      }

      const statusFilter = document.getElementById('admin-filter-status');
      if (statusFilter) {
        statusFilter.addEventListener('change', () => {
          currentFilter.status = statusFilter.value;
          refreshEntries();
        });
      }

      const staffFilter = document.getElementById('admin-filter-staff');
      if (staffFilter) {
        staffFilter.addEventListener('change', () => {
          currentFilter.staff = staffFilter.value;
          refreshEntries();
        });
      }
    }
  }

  // ===== VIEW DETAIL MODAL =====

  async function showViewModal(stockId) {
    const stock = await DB.getStockById(stockId);
    if (!stock) return;

    const undetectedDays = DB.calculateUndetectedDuration(stock);
    const returnDays = DB.calculateReturnDuration(stock);
    const pendingDays = DB.calculatePendingDuration(stock);

    const modal = document.getElementById('modal-overlay');

    modal.innerHTML = `
      <div class="modal modal-lg">
        <div class="modal-header">
          <h3>📦 Stock Details</h3>
          <button class="modal-close" id="modal-close-btn">&times;</button>
        </div>
        <div class="modal-body">
          <div class="detail-grid">
            <div class="detail-item">
              <div class="detail-label">Item Name</div>
              <div class="detail-value">${App.escapeHtml(stock.itemName)}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">Category</div>
              <div class="detail-value">${App.escapeHtml(stock.category)}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">Model</div>
              <div class="detail-value">${App.escapeHtml(stock.model)}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">Serial Number</div>
              <div class="detail-value">${App.escapeHtml(stock.serialNumber)}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">Quantity</div>
              <div class="detail-value">${stock.quantity}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">Date of Arrival</div>
              <div class="detail-value">${App.formatDate(stock.dateOfArrival)}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">Date Defect Found</div>
              <div class="detail-value">${App.formatDate(stock.dateDefectFound)}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">Undetected Duration</div>
              <div class="detail-value"><span class="duration ${App.getDurationClass(undetectedDays)}">${undetectedDays} day${undetectedDays !== 1 ? 's' : ''}</span></div>
            </div>
            <div class="detail-item">
              <div class="detail-label">Return Status</div>
              <div class="detail-value">${stock.isReturned ? '<span class="badge badge-success">✓ Returned</span>' : '<span class="badge badge-danger">⏳ Pending</span>'}</div>
            </div>
            <div class="detail-item">
              <div class="detail-label">${stock.isReturned ? 'Return Duration' : 'Pending Since Detection'}</div>
              <div class="detail-value">
                ${stock.isReturned
                  ? `<span class="duration ${App.getDurationClass(returnDays)}">${returnDays} day${returnDays !== 1 ? 's' : ''}</span>`
                  : `<span class="duration duration-long">${pendingDays} day${pendingDays !== 1 ? 's' : ''} (ongoing)</span>`
                }
              </div>
            </div>
            ${stock.isReturned ? `
            <div class="detail-item">
              <div class="detail-label">Date Returned</div>
              <div class="detail-value">${App.formatDate(stock.dateReturned)}</div>
            </div>` : ''}
            <div class="detail-item">
              <div class="detail-label">Entered By</div>
              <div class="detail-value">${App.escapeHtml(stock.enteredBy.name)} <span style="color:var(--text-muted)">(${App.escapeHtml(stock.enteredBy.userId)})</span></div>
            </div>
            <div class="detail-item">
              <div class="detail-label">Entry Date</div>
              <div class="detail-value">${App.formatDateTime(stock.createdAt)}</div>
            </div>
          </div>
          ${stock.remarks ? `
          <div class="detail-item" style="margin-top:var(--space-md)">
            <div class="detail-label">Remarks</div>
            <div class="detail-value">${App.escapeHtml(stock.remarks)}</div>
          </div>` : ''}
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" id="modal-close-footer">Close</button>
          <button class="btn btn-primary" id="modal-edit-from-view" data-id="${stock.id}">✏️ Edit</button>
        </div>
      </div>
    `;

    modal.classList.add('visible');

    document.getElementById('modal-close-btn').addEventListener('click', () => modal.classList.remove('visible'));
    document.getElementById('modal-close-footer').addEventListener('click', () => modal.classList.remove('visible'));
    document.getElementById('modal-edit-from-view').addEventListener('click', () => {
      modal.classList.remove('visible');
      showEditModal(stockId);
    });
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('visible');
    });
  }

  // ===== EDIT STOCK MODAL =====

  async function showEditModal(stockId) {
    const stock = await DB.getStockById(stockId);
    if (!stock) return;

    const today = new Date().toISOString().split('T')[0];
    const modal = document.getElementById('modal-overlay');

    modal.innerHTML = `
      <div class="modal modal-lg">
        <div class="modal-header">
          <h3>✏️ Edit Stock Entry</h3>
          <button class="modal-close" id="modal-close-btn">&times;</button>
        </div>
        <div class="modal-body">
          <form id="edit-stock-form" novalidate>
            <div class="form-group">
              <label class="form-label">Category *</label>
              <select class="form-select" id="edit-category" required>
                <option value="Electronics" ${stock.category === 'Electronics' ? 'selected' : ''}>Electronics</option>
                <option value="Watches" ${stock.category === 'Watches' ? 'selected' : ''}>Watches</option>
                <option value="Furniture" ${stock.category === 'Furniture' ? 'selected' : ''}>Furniture</option>
                <option value="Accessories" ${stock.category === 'Accessories' ? 'selected' : ''}>Accessories</option>
                <option value="Other" ${stock.category === 'Other' ? 'selected' : ''}>Other</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Item Name *</label>
              <input type="text" class="form-input" id="edit-item-name" value="${App.escapeHtml(stock.itemName)}" required>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Model *</label>
                <input type="text" class="form-input" id="edit-model" value="${App.escapeHtml(stock.model)}" required>
              </div>
              <div class="form-group">
                <label class="form-label">Serial Number *</label>
                <input type="text" class="form-input" id="edit-serial" value="${App.escapeHtml(stock.serialNumber)}" required>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Quantity *</label>
              <input type="number" class="form-input" id="edit-quantity" value="${stock.quantity}" min="1" required>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Date of Arrival *</label>
                <input type="date" class="form-input" id="edit-arrival-date" value="${stock.dateOfArrival}" max="${today}" required>
              </div>
              <div class="form-group">
                <label class="form-label">Date Defect Found *</label>
                <input type="date" class="form-input" id="edit-defect-date" value="${stock.dateDefectFound}" max="${today}" required>
              </div>
            </div>
            <div class="form-row">
              <div class="form-group">
                <label class="form-label">Return Status</label>
                <select class="form-select" id="edit-return-status">
                  <option value="false" ${!stock.isReturned ? 'selected' : ''}>Pending</option>
                  <option value="true" ${stock.isReturned ? 'selected' : ''}>Returned</option>
                </select>
              </div>
              <div class="form-group" id="edit-return-date-group" style="${stock.isReturned ? '' : 'opacity:0.5;pointer-events:none;'}">
                <label class="form-label">Date Returned</label>
                <input type="date" class="form-input" id="edit-return-date" value="${stock.dateReturned || ''}" max="${today}">
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Remarks</label>
              <textarea class="form-textarea" id="edit-remarks">${App.escapeHtml(stock.remarks || '')}</textarea>
            </div>
          </form>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" id="modal-cancel-btn">Cancel</button>
          <button class="btn btn-primary" id="modal-save-btn">💾 Save Changes</button>
        </div>
      </div>
    `;

    modal.classList.add('visible');

    // Return status toggle
    const returnStatusSelect = document.getElementById('edit-return-status');
    const returnDateGroup = document.getElementById('edit-return-date-group');
    returnStatusSelect.addEventListener('change', () => {
      if (returnStatusSelect.value === 'true') {
        returnDateGroup.style.opacity = '1';
        returnDateGroup.style.pointerEvents = 'auto';
        if (!document.getElementById('edit-return-date').value) {
          document.getElementById('edit-return-date').value = today;
        }
      } else {
        returnDateGroup.style.opacity = '0.5';
        returnDateGroup.style.pointerEvents = 'none';
      }
    });

    // Close
    document.getElementById('modal-close-btn').addEventListener('click', () => modal.classList.remove('visible'));
    document.getElementById('modal-cancel-btn').addEventListener('click', () => modal.classList.remove('visible'));

    // Save
    document.getElementById('modal-save-btn').addEventListener('click', async () => {
      const isReturned = document.getElementById('edit-return-status').value === 'true';
      const updates = {
        category: document.getElementById('edit-category').value,
        itemName: document.getElementById('edit-item-name').value.trim(),
        model: document.getElementById('edit-model').value.trim(),
        serialNumber: document.getElementById('edit-serial').value.trim(),
        quantity: parseInt(document.getElementById('edit-quantity').value, 10),
        dateOfArrival: document.getElementById('edit-arrival-date').value,
        dateDefectFound: document.getElementById('edit-defect-date').value,
        isReturned: isReturned,
        dateReturned: isReturned ? document.getElementById('edit-return-date').value : null,
        remarks: document.getElementById('edit-remarks').value.trim()
      };

      // Validate
      if (!updates.itemName || !updates.model || !updates.serialNumber || !updates.dateOfArrival || !updates.dateDefectFound) {
        App.showToast('Please fill in all required fields', 'error');
        return;
      }
      if (new Date(updates.dateDefectFound) < new Date(updates.dateOfArrival)) {
        App.showToast('Defect date cannot be before arrival date', 'error');
        return;
      }
      if (isReturned && !updates.dateReturned) {
        App.showToast('Please enter the return date', 'error');
        return;
      }

      try {
        const user = Auth.getCurrentUser();
        await DB.updateStock(stockId, updates, user.id);
        App.showToast('Entry updated successfully!', 'success');
        modal.classList.remove('visible');
        await renderDashboard();
      } catch (err) {
        App.showToast('Error: ' + err.message, 'error');
      }
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('visible');
    });
  }

  // ===== DELETE STOCK CONFIRM =====

  async function showDeleteConfirm(stockId) {
    const stock = await DB.getStockById(stockId);
    if (!stock) return;

    const modal = document.getElementById('modal-overlay');

    modal.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h3>🗑 Delete Entry</h3>
          <button class="modal-close" id="modal-close-btn">&times;</button>
        </div>
        <div class="modal-body">
          <div class="confirm-icon">
            <span class="icon">⚠️</span>
          </div>
          <div class="confirm-message">
            Are you sure you want to delete the entry for<br>
            <strong>${App.escapeHtml(stock.itemName)}</strong> (${App.escapeHtml(stock.model)})?
          </div>
          <div class="confirm-warning">
            This action cannot be undone.
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" id="modal-cancel-btn">Cancel</button>
          <button class="btn btn-danger" id="modal-delete-btn">🗑 Delete</button>
        </div>
      </div>
    `;

    modal.classList.add('visible');

    document.getElementById('modal-close-btn').addEventListener('click', () => modal.classList.remove('visible'));
    document.getElementById('modal-cancel-btn').addEventListener('click', () => modal.classList.remove('visible'));
    document.getElementById('modal-delete-btn').addEventListener('click', async () => {
      try {
        await DB.deleteStock(stockId);
        App.showToast('Entry deleted', 'success');
        modal.classList.remove('visible');
        await renderDashboard();
      } catch (err) {
        App.showToast('Error: ' + err.message, 'error');
      }
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('visible');
    });
  }

  // ===== ADD STAFF MODAL =====

  function showAddStaffModal() {
    const modal = document.getElementById('modal-overlay');

    modal.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h3>➕ Add New Staff</h3>
          <button class="modal-close" id="modal-close-btn">&times;</button>
        </div>
        <div class="modal-body">
          <form id="add-staff-form" novalidate>
            <div class="form-group">
              <label class="form-label">Full Name *</label>
              <input type="text" class="form-input" id="new-staff-name" placeholder="e.g. Amit Verma" required>
            </div>
            <div class="form-group">
              <label class="form-label">User ID *</label>
              <input type="text" class="form-input" id="new-staff-userid" placeholder="e.g. staff003" required>
              <div class="form-error" id="userid-error">This User ID already exists</div>
            </div>
            <div class="form-group">
              <label class="form-label">Password *</label>
              <div class="password-wrapper">
                <input type="password" class="form-input" id="new-staff-password" placeholder="Enter password" required>
                <button type="button" class="password-toggle" id="toggle-password">👁</button>
              </div>
            </div>
          </form>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" id="modal-cancel-btn">Cancel</button>
          <button class="btn btn-primary" id="modal-create-staff-btn">✓ Create Account</button>
        </div>
      </div>
    `;

    modal.classList.add('visible');

    // Password toggle
    const toggleBtn = document.getElementById('toggle-password');
    toggleBtn.addEventListener('click', () => {
      const pwdInput = document.getElementById('new-staff-password');
      pwdInput.type = pwdInput.type === 'password' ? 'text' : 'password';
      toggleBtn.textContent = pwdInput.type === 'password' ? '👁' : '🙈';
    });

    // Close
    document.getElementById('modal-close-btn').addEventListener('click', () => modal.classList.remove('visible'));
    document.getElementById('modal-cancel-btn').addEventListener('click', () => modal.classList.remove('visible'));

    // Create
    document.getElementById('modal-create-staff-btn').addEventListener('click', async () => {
      const name = document.getElementById('new-staff-name').value.trim();
      const userId = document.getElementById('new-staff-userid').value.trim();
      const password = document.getElementById('new-staff-password').value;

      if (!name || !userId || !password) {
        App.showToast('Please fill in all fields', 'error');
        return;
      }

      if (password.length < 4) {
        App.showToast('Password must be at least 4 characters', 'error');
        return;
      }

      try {
        await DB.createUser({ name, userId, password, role: 'staff' });
        App.showToast(`Staff account "${userId}" created!`, 'success');
        modal.classList.remove('visible');
        await renderDashboard();
      } catch (err) {
        if (err.message.includes('already exists')) {
          document.getElementById('userid-error').classList.add('visible');
        }
        App.showToast('Error: ' + err.message, 'error');
      }
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('visible');
    });
  }

  // ===== EDIT STAFF MODAL =====

  async function showEditStaffModal(staffId) {
    const staff = await DB.getUserById(staffId);
    if (!staff) return;

    const modal = document.getElementById('modal-overlay');

    modal.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h3>✏️ Edit Staff</h3>
          <button class="modal-close" id="modal-close-btn">&times;</button>
        </div>
        <div class="modal-body">
          <form id="edit-staff-form" novalidate>
            <div class="form-group">
              <label class="form-label">Full Name *</label>
              <input type="text" class="form-input" id="edit-staff-name" value="${App.escapeHtml(staff.name)}" required>
            </div>
            <div class="form-group">
              <label class="form-label">User ID *</label>
              <input type="text" class="form-input" id="edit-staff-userid" value="${App.escapeHtml(staff.userId)}" required>
            </div>
            <div class="form-group">
              <label class="form-label">New Password (leave blank to keep current)</label>
              <div class="password-wrapper">
                <input type="password" class="form-input" id="edit-staff-password" placeholder="Leave blank to keep current">
                <button type="button" class="password-toggle" id="toggle-edit-password">👁</button>
              </div>
            </div>
          </form>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" id="modal-cancel-btn">Cancel</button>
          <button class="btn btn-primary" id="modal-save-staff-btn">💾 Save</button>
        </div>
      </div>
    `;

    modal.classList.add('visible');

    const toggleEditBtn = document.getElementById('toggle-edit-password');
    toggleEditBtn.addEventListener('click', () => {
      const pwdInput = document.getElementById('edit-staff-password');
      pwdInput.type = pwdInput.type === 'password' ? 'text' : 'password';
      toggleEditBtn.textContent = pwdInput.type === 'password' ? '👁' : '🙈';
    });

    document.getElementById('modal-close-btn').addEventListener('click', () => modal.classList.remove('visible'));
    document.getElementById('modal-cancel-btn').addEventListener('click', () => modal.classList.remove('visible'));

    document.getElementById('modal-save-staff-btn').addEventListener('click', async () => {
      const name = document.getElementById('edit-staff-name').value.trim();
      const userId = document.getElementById('edit-staff-userid').value.trim();
      const password = document.getElementById('edit-staff-password').value;

      if (!name || !userId) {
        App.showToast('Name and User ID are required', 'error');
        return;
      }

      try {
        const updates = { name, userId };
        if (password) {
          if (password.length < 4) {
            App.showToast('Password must be at least 4 characters', 'error');
            return;
          }
          updates.password = password;
        }
        await DB.updateUser(staffId, updates);
        App.showToast('Staff updated!', 'success');
        modal.classList.remove('visible');
        await renderDashboard();
      } catch (err) {
        App.showToast('Error: ' + err.message, 'error');
      }
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('visible');
    });
  }

  // ===== DELETE STAFF CONFIRM =====

  async function showDeleteStaffConfirm(staffId) {
    const staff = await DB.getUserById(staffId);
    if (!staff) return;

    const entries = await DB.getStocksByStaff(staffId);
    const modal = document.getElementById('modal-overlay');

    modal.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h3>🗑 Delete Staff Account</h3>
          <button class="modal-close" id="modal-close-btn">&times;</button>
        </div>
        <div class="modal-body">
          <div class="confirm-icon">
            <span class="icon">⚠️</span>
          </div>
          <div class="confirm-message">
            Delete staff account <strong>${App.escapeHtml(staff.name)}</strong> (${App.escapeHtml(staff.userId)})?
            ${entries.length > 0 ? `<br><br><span style="color:var(--warning)">This staff has ${entries.length} stock entries. The entries will be preserved but the account will be removed.</span>` : ''}
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" id="modal-cancel-btn">Cancel</button>
          <button class="btn btn-danger" id="modal-delete-btn">🗑 Delete</button>
        </div>
      </div>
    `;

    modal.classList.add('visible');

    document.getElementById('modal-close-btn').addEventListener('click', () => modal.classList.remove('visible'));
    document.getElementById('modal-cancel-btn').addEventListener('click', () => modal.classList.remove('visible'));
    document.getElementById('modal-delete-btn').addEventListener('click', async () => {
      try {
        await DB.deleteUser(staffId);
        App.showToast('Staff account deleted', 'success');
        modal.classList.remove('visible');
        await renderDashboard();
      } catch (err) {
        App.showToast('Error: ' + err.message, 'error');
      }
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('visible');
    });
  }

  // ===== PUBLIC API =====

  return {
    renderDashboard
  };
})();
