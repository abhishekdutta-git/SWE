/**
 * Shyama Watch & Electronics — Staff Module
 * Handles staff dashboard: new entry form, my entries list, return marking.
 */

const Staff = (() => {

  // ===== RENDER DASHBOARD =====

  async function renderDashboard() {
    const user = Auth.getCurrentUser();
    const container = document.getElementById('staff-section');
    const stocks = await DB.getStocksByStaff(user.id);
    const pendingCount = stocks.filter(s => !s.isReturned).length;
    const returnedCount = stocks.filter(s => s.isReturned).length;

    container.innerHTML = `
      <div class="stats-grid animate-slide-up">
        <div class="stat-card accent">
          <div class="stat-value">${stocks.length}</div>
          <div class="stat-label">Total Entries</div>
        </div>
        <div class="stat-card danger">
          <div class="stat-value">${pendingCount}</div>
          <div class="stat-label">Pending Return</div>
        </div>
        <div class="stat-card success">
          <div class="stat-value">${returnedCount}</div>
          <div class="stat-label">Returned</div>
        </div>
      </div>

      <div class="tab-nav" role="tablist">
        <button class="tab-btn active" data-tab="staff-new-entry" role="tab" id="tab-new-entry">➕ New Entry</button>
        <button class="tab-btn" data-tab="staff-my-entries" role="tab" id="tab-my-entries">📋 My Entries</button>
      </div>

      <div id="staff-new-entry" class="tab-content active">
        ${renderNewEntryForm()}
      </div>

      <div id="staff-my-entries" class="tab-content">
        ${renderMyEntries(stocks)}
      </div>
    `;

    attachStaffEvents();
  }

  // ===== NEW ENTRY FORM =====

  function renderNewEntryForm() {
    const today = new Date().toISOString().split('T')[0];

    return `
      <div class="card animate-fade-in">
        <div class="card-header">
          <h3 class="card-title"><span class="icon">📦</span> Report Damaged Stock</h3>
        </div>
        <form id="stock-entry-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="entry-category">Category *</label>
            <select class="form-select" id="entry-category" required>
              <option value="">Select category...</option>
              <option value="Electronics">Electronics</option>
              <option value="Watches">Watches</option>
              <option value="Furniture">Furniture</option>
              <option value="Accessories">Accessories</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label" for="entry-item-name">Item Name *</label>
            <input type="text" class="form-input" id="entry-item-name" placeholder="e.g. Samsung LED TV" required>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="entry-model">Model *</label>
              <input type="text" class="form-input" id="entry-model" placeholder="e.g. UA43T5500" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="entry-serial">Serial Number *</label>
              <input type="text" class="form-input" id="entry-serial" placeholder="e.g. SN2024XYZ" required>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="entry-quantity">Number of Items *</label>
            <input type="number" class="form-input" id="entry-quantity" min="1" value="1" required>
          </div>

          <div class="form-row">
            <div class="form-group">
              <label class="form-label" for="entry-arrival-date">Date of Arrival *</label>
              <input type="date" class="form-input" id="entry-arrival-date" max="${today}" required>
            </div>
            <div class="form-group">
              <label class="form-label" for="entry-defect-date">Date Defect Found *</label>
              <input type="date" class="form-input" id="entry-defect-date" max="${today}" required>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label" for="entry-remarks">Remarks (Optional)</label>
            <textarea class="form-textarea" id="entry-remarks" placeholder="Describe the damage or defect..."></textarea>
          </div>

          <button type="submit" class="btn btn-primary btn-block" id="btn-submit-entry">
            📤 Submit Damaged Stock Report
          </button>
        </form>
      </div>
    `;
  }

  // ===== MY ENTRIES TABLE =====

  function renderMyEntries(stocks) {
    if (stocks.length === 0) {
      return `
        <div class="card">
          <div class="empty-state">
            <span class="icon">📭</span>
            <h3>No Entries Yet</h3>
            <p>You haven't reported any damaged stock items. Use the "New Entry" tab to add one.</p>
          </div>
        </div>
      `;
    }

    // Sort by creation date, newest first
    const sorted = [...stocks].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const rows = sorted.map(stock => {
      const undetectedDays = DB.calculateUndetectedDuration(stock);
      const returnStatus = stock.isReturned
        ? `<span class="badge badge-success">✓ Returned</span>`
        : `<span class="badge badge-danger">⏳ Pending</span>`;

      const returnAction = stock.isReturned
        ? `<span class="text-muted" style="font-size:0.78rem;color:var(--text-muted);">${App.formatDate(stock.dateReturned)}</span>`
        : `<button class="btn btn-success btn-sm btn-mark-returned" data-id="${stock.id}">✓ Mark Returned</button>`;

      return `
        <tr>
          <td>
            <strong>${App.escapeHtml(stock.itemName)}</strong>
            <br><span style="font-size:0.75rem;color:var(--text-muted)">${App.escapeHtml(stock.category)}</span>
          </td>
          <td>${App.escapeHtml(stock.model)}</td>
          <td><code style="font-size:0.8rem;background:var(--bg-input);padding:2px 6px;border-radius:4px;">${App.escapeHtml(stock.serialNumber)}</code></td>
          <td>${stock.quantity}</td>
          <td>${App.formatDate(stock.dateOfArrival)}</td>
          <td>${App.formatDate(stock.dateDefectFound)}</td>
          <td><span class="duration ${App.getDurationClass(undetectedDays)}">${undetectedDays} day${undetectedDays !== 1 ? 's' : ''}</span></td>
          <td>${returnStatus}</td>
          <td>${returnAction}</td>
        </tr>
      `;
    }).join('');

    return `
      <div class="card">
        <div class="card-header">
          <h3 class="card-title"><span class="icon">📋</span> My Damaged Stock Entries</h3>
          <span class="badge badge-accent">${stocks.length} total</span>
        </div>
        <div class="table-wrapper">
          <table class="data-table" id="staff-entries-table">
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
                <th>Action</th>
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

  // ===== EVENT HANDLERS =====

  function attachStaffEvents() {
    // Tab switching
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById(btn.dataset.tab).classList.add('active');
      });
    });

    // Form submission
    const form = document.getElementById('stock-entry-form');
    if (form) {
      form.addEventListener('submit', handleFormSubmit);
    }

    // Arrival date change — update defect date min
    const arrivalInput = document.getElementById('entry-arrival-date');
    const defectInput = document.getElementById('entry-defect-date');
    if (arrivalInput && defectInput) {
      arrivalInput.addEventListener('change', () => {
        defectInput.min = arrivalInput.value;
        if (defectInput.value && defectInput.value < arrivalInput.value) {
          defectInput.value = arrivalInput.value;
        }
      });
    }

    // Mark returned buttons
    document.querySelectorAll('.btn-mark-returned').forEach(btn => {
      btn.addEventListener('click', () => showReturnModal(btn.dataset.id));
    });
  }

  function handleFormSubmit(e) {
    e.preventDefault();

    // Validate
    const formData = getFormData();
    if (!validateForm(formData)) return;

    // Show confirmation modal
    showConfirmationModal(formData);
  }

  function getFormData() {
    return {
      category: document.getElementById('entry-category').value,
      itemName: document.getElementById('entry-item-name').value,
      model: document.getElementById('entry-model').value,
      serialNumber: document.getElementById('entry-serial').value,
      quantity: document.getElementById('entry-quantity').value,
      dateOfArrival: document.getElementById('entry-arrival-date').value,
      dateDefectFound: document.getElementById('entry-defect-date').value,
      remarks: document.getElementById('entry-remarks').value
    };
  }

  function validateForm(data) {
    if (!data.category) {
      App.showToast('Please select a category', 'error');
      return false;
    }
    if (!data.itemName.trim()) {
      App.showToast('Please enter the item name', 'error');
      return false;
    }
    if (!data.model.trim()) {
      App.showToast('Please enter the model', 'error');
      return false;
    }
    if (!data.serialNumber.trim()) {
      App.showToast('Please enter the serial number', 'error');
      return false;
    }
    if (!data.quantity || parseInt(data.quantity) < 1) {
      App.showToast('Quantity must be at least 1', 'error');
      return false;
    }
    if (!data.dateOfArrival) {
      App.showToast('Please enter the date of arrival', 'error');
      return false;
    }
    if (!data.dateDefectFound) {
      App.showToast('Please enter the date when defect was found', 'error');
      return false;
    }
    if (new Date(data.dateDefectFound) < new Date(data.dateOfArrival)) {
      App.showToast('Defect date cannot be before arrival date', 'error');
      return false;
    }
    return true;
  }

  // ===== CONFIRMATION MODAL =====

  function showConfirmationModal(formData) {
    const modal = document.getElementById('modal-overlay');
    const undetectedDays = Math.ceil(
      (new Date(formData.dateDefectFound) - new Date(formData.dateOfArrival)) / (1000 * 60 * 60 * 24)
    );

    modal.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h3>⚠️ Confirm Submission</h3>
          <button class="modal-close" id="modal-close-btn">&times;</button>
        </div>
        <div class="modal-body">
          <div class="confirm-icon">
            <span class="icon">📋</span>
          </div>
          <div class="confirm-message">
            <strong>Are you sure you want to submit this damaged stock report?</strong>
            <br><br>
            You will <strong>not be able to edit</strong> these details after submission. Only an admin can modify them.
          </div>

          <div style="margin: var(--space-lg) 0; padding: var(--space-md); background: var(--bg-glass); border: 1px solid var(--border); border-radius: var(--radius-sm);">
            <div class="detail-grid">
              <div class="detail-item">
                <div class="detail-label">Item Name</div>
                <div class="detail-value">${App.escapeHtml(formData.itemName)}</div>
              </div>
              <div class="detail-item">
                <div class="detail-label">Category</div>
                <div class="detail-value">${App.escapeHtml(formData.category)}</div>
              </div>
              <div class="detail-item">
                <div class="detail-label">Model</div>
                <div class="detail-value">${App.escapeHtml(formData.model)}</div>
              </div>
              <div class="detail-item">
                <div class="detail-label">Serial Number</div>
                <div class="detail-value">${App.escapeHtml(formData.serialNumber)}</div>
              </div>
              <div class="detail-item">
                <div class="detail-label">Quantity</div>
                <div class="detail-value">${formData.quantity}</div>
              </div>
              <div class="detail-item">
                <div class="detail-label">Undetected Duration</div>
                <div class="detail-value">${undetectedDays} day${undetectedDays !== 1 ? 's' : ''}</div>
              </div>
              <div class="detail-item">
                <div class="detail-label">Date of Arrival</div>
                <div class="detail-value">${App.formatDate(formData.dateOfArrival)}</div>
              </div>
              <div class="detail-item">
                <div class="detail-label">Defect Found</div>
                <div class="detail-value">${App.formatDate(formData.dateDefectFound)}</div>
              </div>
            </div>
            ${formData.remarks ? `<div class="detail-item" style="margin-top:var(--space-sm)"><div class="detail-label">Remarks</div><div class="detail-value">${App.escapeHtml(formData.remarks)}</div></div>` : ''}
          </div>

          <div class="confirm-warning">
            ⚠️ This action cannot be undone by you. Contact admin to make changes.
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" id="modal-cancel-btn">Cancel</button>
          <button class="btn btn-primary" id="modal-confirm-btn">✓ Yes, Submit</button>
        </div>
      </div>
    `;

    modal.classList.add('visible');

    // Event listeners
    document.getElementById('modal-close-btn').addEventListener('click', () => {
      modal.classList.remove('visible');
    });
    document.getElementById('modal-cancel-btn').addEventListener('click', () => {
      modal.classList.remove('visible');
    });
    document.getElementById('modal-confirm-btn').addEventListener('click', async () => {
      await submitEntry(formData);
      modal.classList.remove('visible');
    });

    // Close on overlay click
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('visible');
    });
  }

  async function submitEntry(formData) {
    try {
      const user = Auth.getCurrentUser();
      await DB.createStock(formData, user);
      App.showToast('Damaged stock report submitted successfully!', 'success');
      await renderDashboard(); // Refresh
    } catch (err) {
      App.showToast('Error: ' + err.message, 'error');
    }
  }

  // ===== RETURN MODAL =====

  async function showReturnModal(stockId) {
    const stock = await DB.getStockById(stockId);
    if (!stock) return;

    const today = new Date().toISOString().split('T')[0];
    const modal = document.getElementById('modal-overlay');

    modal.innerHTML = `
      <div class="modal">
        <div class="modal-header">
          <h3>✓ Mark as Returned</h3>
          <button class="modal-close" id="modal-close-btn">&times;</button>
        </div>
        <div class="modal-body">
          <div class="confirm-message">
            Mark <strong>${App.escapeHtml(stock.itemName)}</strong> (${App.escapeHtml(stock.model)}) as returned?
          </div>

          <div class="form-group" style="margin-top: var(--space-lg);">
            <label class="form-label" for="return-date">Date of Return *</label>
            <input type="date" class="form-input" id="return-date" value="${today}" min="${stock.dateDefectFound}" max="${today}" required>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-secondary" id="modal-cancel-btn">Cancel</button>
          <button class="btn btn-success" id="modal-confirm-return">✓ Confirm Return</button>
        </div>
      </div>
    `;

    modal.classList.add('visible');

    document.getElementById('modal-close-btn').addEventListener('click', () => {
      modal.classList.remove('visible');
    });
    document.getElementById('modal-cancel-btn').addEventListener('click', () => {
      modal.classList.remove('visible');
    });
    document.getElementById('modal-confirm-return').addEventListener('click', async () => {
      const returnDate = document.getElementById('return-date').value;
      if (!returnDate) {
        App.showToast('Please select a return date', 'error');
        return;
      }
      try {
        const user = Auth.getCurrentUser();
        await DB.markStockReturned(stockId, returnDate, user.id);
        App.showToast('Item marked as returned!', 'success');
        modal.classList.remove('visible');
        await renderDashboard(); // Refresh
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
