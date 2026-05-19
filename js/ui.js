/**
 * ui.js - Rendering and UI interactions
 */

// Icon map by extension
const EXT_ICONS = {
  pdf:  { icon: 'fa-file-pdf',       color: '#ef4444' },
  doc:  { icon: 'fa-file-word',      color: '#3b82f6' },
  docx: { icon: 'fa-file-word',      color: '#3b82f6' },
  txt:  { icon: 'fa-file-lines',     color: '#a78bfa' },
  xls:  { icon: 'fa-file-excel',     color: '#22c55e' },
  xlsx: { icon: 'fa-file-excel',     color: '#22c55e' },
  ppt:  { icon: 'fa-file-powerpoint',color: '#f97316' },
  pptx: { icon: 'fa-file-powerpoint',color: '#f97316' },
  csv:  { icon: 'fa-file-csv',       color: '#22c55e' },
  jpg:  { icon: 'fa-file-image',     color: '#ec4899' },
  jpeg: { icon: 'fa-file-image',     color: '#ec4899' },
  png:  { icon: 'fa-file-image',     color: '#ec4899' },
  gif:  { icon: 'fa-file-image',     color: '#ec4899' },
  webp: { icon: 'fa-file-image',     color: '#ec4899' },
  svg:  { icon: 'fa-file-image',     color: '#ec4899' },
  heic: { icon: 'fa-file-image',     color: '#ec4899' },
  default: { icon: 'fa-file',        color: '#a78bfa' },
};

function getFileIcon(ext) {
  return EXT_ICONS[ext] || EXT_ICONS.default;
}

/**
 * Render a file card
 */
function renderFileCard(file) {
  const { icon, color } = getFileIcon(file.extension);
  const size = window.VaultStorage.formatSize(file.size);
  const date = window.VaultStorage.formatDate(file.uploadedAt);
  const isImage = file.category === 'image';

  return `
    <div class="file-card" data-id="${file.id}" data-path="${file.path}" data-name="${file.displayName || file.name}">
      <div class="file-card__icon" style="color: ${color}">
        <i class="fa-solid ${icon}"></i>
      </div>
      <div class="file-card__info">
        <span class="file-card__name" title="${file.displayName || file.name}">${file.displayName || file.name}</span>
        <span class="file-card__meta">
          <span class="file-card__ext">${file.extension.toUpperCase()}</span>
          <span class="file-card__size">${size}</span>
        </span>
        <span class="file-card__date"><i class="fa-regular fa-calendar"></i> ${date}</span>
      </div>
      <div class="file-card__actions">
        <button class="btn-action btn-download" title="Download" onclick="VaultUI.handleDownload('${file.id}')">
          <i class="fa-solid fa-download"></i>
        </button>
        <button class="btn-action btn-rename" title="Rename" onclick="VaultUI.handleRename('${file.id}')">
          <i class="fa-solid fa-pen-to-square"></i>
        </button>
        <button class="btn-action btn-delete" title="Delete" onclick="VaultUI.handleDelete('${file.id}')">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    </div>
  `;
}

/**
 * Render the file grid for a given list
 */
function renderFileGrid(files, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (!files || files.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-vault"></i>
        <p>No files here yet</p>
        <span>Tap the upload button to add files</span>
      </div>
    `;
    return;
  }

  container.innerHTML = files.map(f => renderFileCard(f)).join('');
}

/**
 * Show/hide loading overlay
 */
function setLoading(show, message = 'Loading...') {
  const overlay = document.getElementById('loading-overlay');
  const msg = document.getElementById('loading-message');
  if (overlay) overlay.classList.toggle('active', show);
  if (msg) msg.textContent = message;
}

/**
 * Show toast notification
 */
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast--${type}`;
  const iconMap = { success: 'fa-circle-check', error: 'fa-circle-xmark', info: 'fa-circle-info', warning: 'fa-triangle-exclamation' };
  toast.innerHTML = `<i class="fa-solid ${iconMap[type] || iconMap.info}"></i> <span>${message}</span>`;
  container.appendChild(toast);

  requestAnimationFrame(() => toast.classList.add('show'));
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 400);
  }, 3500);
}

/**
 * Show a modal dialog
 */
function showModal({ title, body, confirmLabel = 'Confirm', cancelLabel = 'Cancel', onConfirm, danger = false }) {
  const modal = document.getElementById('modal-overlay');
  const modalTitle = document.getElementById('modal-title');
  const modalBody = document.getElementById('modal-body');
  const confirmBtn = document.getElementById('modal-confirm');
  const cancelBtn = document.getElementById('modal-cancel');

  modalTitle.textContent = title;
  modalBody.innerHTML = body;
  confirmBtn.textContent = confirmLabel;
  confirmBtn.className = danger ? 'btn btn--danger' : 'btn btn--primary';

  // Remove old listeners
  const newConfirm = confirmBtn.cloneNode(true);
  const newCancel = cancelBtn.cloneNode(true);
  confirmBtn.parentNode.replaceChild(newConfirm, confirmBtn);
  cancelBtn.parentNode.replaceChild(newCancel, cancelBtn);

  newConfirm.addEventListener('click', () => {
    hideModal();
    if (onConfirm) onConfirm();
  });
  newCancel.addEventListener('click', hideModal);

  modal.classList.add('active');
  // Focus first input if present
  setTimeout(() => {
    const input = modal.querySelector('input');
    if (input) { input.focus(); input.select(); }
  }, 100);
}

function hideModal() {
  document.getElementById('modal-overlay').classList.remove('active');
}

/**
 * Show rename dialog
 */
function showRenameDialog(currentName, onConfirm) {
  const ext = currentName.includes('.') ? '.' + currentName.split('.').pop() : '';
  const baseName = currentName.includes('.') ? currentName.slice(0, currentName.lastIndexOf('.')) : currentName;

  showModal({
    title: 'Rename File',
    body: `
      <div class="form-group">
        <label for="rename-input">New file name</label>
        <div class="rename-input-wrap">
          <input type="text" id="rename-input" class="form-input" value="${baseName}" placeholder="Enter file name" />
          <span class="rename-ext">${ext}</span>
        </div>
      </div>
    `,
    confirmLabel: 'Rename',
    onConfirm: () => {
      const input = document.getElementById('rename-input');
      const newBase = input ? input.value.trim() : baseName;
      if (newBase) onConfirm(newBase + ext);
    }
  });

  // Allow Enter key to confirm
  setTimeout(() => {
    const input = document.getElementById('rename-input');
    if (input) {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          document.getElementById('modal-confirm').click();
        }
      });
    }
  }, 150);
}

/**
 * Show post-upload rename dialog
 */
function showUploadRenameDialog(originalName, onConfirm) {
  const ext = originalName.includes('.') ? '.' + originalName.split('.').pop() : '';
  const baseName = originalName.includes('.') ? originalName.slice(0, originalName.lastIndexOf('.')) : originalName;

  showModal({
    title: 'Save File As',
    body: `
      <div class="form-group">
        <p class="modal-hint"><i class="fa-solid fa-file-circle-plus"></i> Give your file a name before saving</p>
        <label for="rename-input">File name</label>
        <div class="rename-input-wrap">
          <input type="text" id="rename-input" class="form-input" value="${baseName}" placeholder="Enter file name" />
          <span class="rename-ext">${ext}</span>
        </div>
      </div>
    `,
    confirmLabel: 'Upload & Save',
    cancelLabel: 'Cancel',
    onConfirm: () => {
      const input = document.getElementById('rename-input');
      const newBase = input ? input.value.trim() : baseName;
      if (newBase) onConfirm(newBase + ext);
    }
  });

  setTimeout(() => {
    const input = document.getElementById('rename-input');
    if (input) {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          document.getElementById('modal-confirm').click();
        }
      });
    }
  }, 150);
}

/**
 * Show delete confirm dialog
 */
function showDeleteDialog(fileName, onConfirm) {
  showModal({
    title: 'Delete File',
    body: `<p>Are you sure you want to delete <strong>"${fileName}"</strong>? This cannot be undone.</p>`,
    confirmLabel: 'Delete',
    cancelLabel: 'Cancel',
    danger: true,
    onConfirm,
  });
}

/**
 * Update bottom nav active state
 */
function setActiveNav(view) {
  document.querySelectorAll('.bottom-nav__item').forEach(el => {
    el.classList.toggle('active', el.dataset.view === view);
  });
}

/**
 * Update file counts in nav badges
 */
function updateCounts(files) {
  const images = files.filter(f => f.category === 'image').length;
  const docs = files.filter(f => f.category === 'document').length;
  const imgBadge = document.getElementById('badge-images');
  const docBadge = document.getElementById('badge-docs');
  if (imgBadge) imgBadge.textContent = images || '';
  if (docBadge) docBadge.textContent = docs || '';
}

window.VaultUI = {
  renderFileGrid,
  setLoading,
  showToast,
  showModal,
  hideModal,
  showRenameDialog,
  showUploadRenameDialog,
  showDeleteDialog,
  setActiveNav,
  updateCounts,
  getFileIcon,
  // These will be set by app.js
  handleDownload: null,
  handleRename: null,
  handleDelete: null,
};
