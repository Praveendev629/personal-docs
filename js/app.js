/**
 * app.js - Main application logic
 */

let allFiles = [];
let currentView = 'all'; // 'all' | 'images' | 'documents'
let isInitialized = false;

// ─── Init ─────────────────────────────────────────────────────────────────────

async function init() {
  registerServiceWorker();
  setupEventListeners();
  setupNavigation();
  setupPWAPrompt();

  // Connect action handlers for ui.js
  VaultUI.handleDownload = handleDownload;
  VaultUI.handleRename = handleRename;
  VaultUI.handleDelete = handleDelete;

  // Load files
  await loadFiles();
  isInitialized = true;
}

async function loadFiles() {
  VaultUI.setLoading(true, 'Connecting to vault...');
  try {
    allFiles = await VaultStorage.fetchAllFiles();
    renderCurrentView();
    VaultUI.updateCounts(allFiles);
  } catch (err) {
    console.error('Load error:', err);
    VaultUI.showToast('Failed to load files: ' + err.message, 'error');
    showConnectionError(err.message);
  } finally {
    VaultUI.setLoading(false);
  }
}

function showConnectionError(message) {
  const container = document.getElementById('file-grid');
  if (container) {
    container.innerHTML = `
      <div class="empty-state empty-state--error">
        <i class="fa-solid fa-triangle-exclamation"></i>
        <p>Connection failed</p>
        <span>${message}</span>
        <button class="btn btn--primary mt-2" onclick="loadFiles()">
          <i class="fa-solid fa-rotate-right"></i> Retry
        </button>
      </div>
    `;
  }
}

// ─── Rendering ────────────────────────────────────────────────────────────────

function renderCurrentView() {
  let files;
  switch (currentView) {
    case 'images':    files = allFiles.filter(f => f.category === 'image'); break;
    case 'documents': files = allFiles.filter(f => f.category === 'document'); break;
    default:          files = allFiles; break;
  }
  VaultUI.renderFileGrid(files, 'file-grid');
  updateViewTitle();
}

function updateViewTitle() {
  const titleEl = document.getElementById('view-title');
  const subtitleEl = document.getElementById('view-subtitle');
  const titles = {
    all:       { title: "Praveen's Vault", subtitle: `${allFiles.length} file${allFiles.length !== 1 ? 's' : ''}` },
    images:    { title: 'Images',    subtitle: `${allFiles.filter(f=>f.category==='image').length} image${allFiles.filter(f=>f.category==='image').length !== 1 ? 's' : ''}` },
    documents: { title: 'Documents', subtitle: `${allFiles.filter(f=>f.category==='document').length} document${allFiles.filter(f=>f.category==='document').length !== 1 ? 's' : ''}` },
  };
  const { title, subtitle } = titles[currentView] || titles.all;
  if (titleEl) titleEl.textContent = title;
  if (subtitleEl) subtitleEl.textContent = subtitle;
}

// ─── File Operations ──────────────────────────────────────────────────────────

async function handleUpload(file) {
  if (!file) return;

  // Check file type
  const ext = file.name.split('.').pop().toLowerCase();
  const allowed = [...VaultStorage.IMAGE_EXTS, ...VaultStorage.DOC_EXTS];
  if (!allowed.includes(ext)) {
    VaultUI.showToast(`File type ".${ext}" is not supported`, 'warning');
    return;
  }

  // Prompt user to rename before upload
  VaultUI.showUploadRenameDialog(file.name, async (finalName) => {
    VaultUI.setLoading(true, `Uploading "${finalName}"...`);
    try {
      const uploaded = await VaultStorage.uploadFile(file, finalName);
      allFiles.unshift(uploaded);
      renderCurrentView();
      VaultUI.updateCounts(allFiles);
      VaultUI.showToast(`"${finalName}" uploaded successfully!`, 'success');
    } catch (err) {
      console.error('Upload error:', err);
      VaultUI.showToast('Upload failed: ' + err.message, 'error');
    } finally {
      VaultUI.setLoading(false);
    }
  });
}

async function handleDownload(fileId) {
  const file = allFiles.find(f => f.id === fileId);
  if (!file) return;

  VaultUI.setLoading(true, `Preparing download...`);
  try {
    await VaultStorage.downloadFile(file);
    VaultUI.showToast(`Downloading "${file.displayName || file.name}"`, 'success');
  } catch (err) {
    VaultUI.showToast('Download failed: ' + err.message, 'error');
  } finally {
    VaultUI.setLoading(false);
  }
}

async function handleDelete(fileId) {
  const file = allFiles.find(f => f.id === fileId);
  if (!file) return;

  VaultUI.showDeleteDialog(file.displayName || file.name, async () => {
    VaultUI.setLoading(true, `Deleting "${file.displayName || file.name}"...`);
    try {
      await VaultStorage.deleteFile(file);
      allFiles = allFiles.filter(f => f.id !== fileId);
      renderCurrentView();
      VaultUI.updateCounts(allFiles);
      VaultUI.showToast(`"${file.displayName || file.name}" deleted`, 'info');
    } catch (err) {
      VaultUI.showToast('Delete failed: ' + err.message, 'error');
    } finally {
      VaultUI.setLoading(false);
    }
  });
}

async function handleRename(fileId) {
  const file = allFiles.find(f => f.id === fileId);
  if (!file) return;

  VaultUI.showRenameDialog(file.displayName || file.name, async (newName) => {
    VaultUI.setLoading(true, `Renaming file...`);
    try {
      const renamed = await VaultStorage.renameFile(file, newName);
      allFiles = allFiles.map(f => f.id === fileId ? renamed : f);
      renderCurrentView();
      VaultUI.showToast(`Renamed to "${newName}"`, 'success');
    } catch (err) {
      VaultUI.showToast('Rename failed: ' + err.message, 'error');
    } finally {
      VaultUI.setLoading(false);
    }
  });
}

// ─── Navigation ────────────────────────────────────────────────────────────────

function setupNavigation() {
  document.querySelectorAll('.bottom-nav__item[data-view]').forEach(btn => {
    btn.addEventListener('click', () => {
      const view = btn.dataset.view;
      if (view === 'settings') { showSettings(); return; }
      currentView = view;
      VaultUI.setActiveNav(view);
      renderCurrentView();
    });
  });
  VaultUI.setActiveNav('all');
}

function showSettings() {
  VaultUI.showModal({
    title: 'Settings',
    body: `
      <div class="settings-panel">
        <div class="settings-item">
          <i class="fa-brands fa-dropbox"></i>
          <div>
            <strong>Dropbox Storage</strong>
            <p>Files are stored in <code>/PrakashsVault</code> on Dropbox</p>
          </div>
        </div>
        <div class="settings-item">
          <i class="fa-solid fa-rotate-right"></i>
          <div>
            <strong>Refresh Files</strong>
            <p>Reload file list from Dropbox</p>
          </div>
          <button class="btn btn--ghost btn--sm" onclick="VaultUI.hideModal(); loadFiles();">Refresh</button>
        </div>
        <div class="settings-item">
          <i class="fa-solid fa-trash-can"></i>
          <div>
            <strong>Clear Local Cache</strong>
            <p>Remove cached tokens and metadata</p>
          </div>
          <button class="btn btn--ghost btn--sm btn--danger-ghost" onclick="clearCache()">Clear</button>
        </div>
      </div>
    `,
    confirmLabel: 'Done',
    cancelLabel: 'Close',
    onConfirm: () => {},
  });
}

function clearCache() {
  sessionStorage.clear();
  localStorage.removeItem('vault_file_metadata');
  DropboxAPI.clearToken();
  VaultUI.hideModal();
  VaultUI.showToast('Cache cleared. Reloading...', 'info');
  setTimeout(() => loadFiles(), 1000);
}

// ─── Event Listeners ──────────────────────────────────────────────────────────

function setupEventListeners() {
  // Upload button
  const uploadBtn = document.getElementById('upload-btn');
  const fileInput = document.getElementById('file-input');

  if (uploadBtn) {
    uploadBtn.addEventListener('click', () => fileInput && fileInput.click());
  }

  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) handleUpload(file);
      // Reset so same file can be re-selected
      fileInput.value = '';
    });
  }

  // Close modal on backdrop click
  const modalOverlay = document.getElementById('modal-overlay');
  if (modalOverlay) {
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) VaultUI.hideModal();
    });
  }

  // Drag & drop on main area
  const dropZone = document.getElementById('drop-zone');
  if (dropZone) {
    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropZone.classList.add('drag-over');
    });
    dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
    dropZone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropZone.classList.remove('drag-over');
      const file = e.dataTransfer.files?.[0];
      if (file) handleUpload(file);
    });
  }
}

// ─── PWA & Service Worker ─────────────────────────────────────────────────────

function registerServiceWorker() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js')
      .then(reg => console.log('SW registered:', reg.scope))
      .catch(err => console.warn('SW registration failed:', err));
  }
}

let deferredPrompt = null;

function setupPWAPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPrompt = e;
    const banner = document.getElementById('install-banner');
    if (banner) {
      banner.classList.add('show');
      banner.querySelector('#install-accept')?.addEventListener('click', async () => {
        banner.classList.remove('show');
        if (deferredPrompt) {
          deferredPrompt.prompt();
          const { outcome } = await deferredPrompt.userChoice;
          deferredPrompt = null;
        }
      });
      banner.querySelector('#install-dismiss')?.addEventListener('click', () => {
        banner.classList.remove('show');
      });
    }
  });
}

// ─── Start ─────────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', init);
