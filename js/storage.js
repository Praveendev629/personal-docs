/**
 * storage.js - File operations layer wrapping Dropbox API
 */

const METADATA_KEY = 'vault_file_metadata';
const IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp', 'heic', 'heif'];
const DOC_EXTS = ['pdf', 'doc', 'docx', 'txt', 'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'odt', 'rtf'];

/**
 * Get file extension (lowercase)
 */
function getExtension(name) {
  return name.split('.').pop().toLowerCase();
}

/**
 * Determine file category
 */
function getFileCategory(name) {
  const ext = getExtension(name);
  if (IMAGE_EXTS.includes(ext)) return 'image';
  if (DOC_EXTS.includes(ext)) return 'document';
  return 'other';
}

/**
 * Load metadata cache from localStorage
 */
function loadMetadata() {
  try {
    return JSON.parse(localStorage.getItem(METADATA_KEY) || '{}');
  } catch { return {}; }
}

/**
 * Save metadata cache to localStorage
 */
function saveMetadata(meta) {
  localStorage.setItem(METADATA_KEY, JSON.stringify(meta));
}

/**
 * Fetch and return all files from Dropbox, enriched with local metadata
 */
async function fetchAllFiles() {
  const entries = await window.DropboxAPI.listFiles();
  const meta = loadMetadata();

  return entries.map(entry => {
    const name = entry.name;
    const ext = getExtension(name);
    const category = getFileCategory(name);
    const cached = meta[entry.id] || {};

    return {
      id: entry.id,
      name,
      path: entry.path_lower,
      displayName: cached.displayName || name,
      extension: ext,
      category,
      size: entry.size,
      serverModified: entry.server_modified,
      clientModified: entry.client_modified,
      uploadedAt: cached.uploadedAt || entry.server_modified,
    };
  });
}

/**
 * Upload a file and store metadata
 * @param {File} file - browser File object
 * @param {string} desiredName - name chosen by user
 */
async function uploadFile(file, desiredName) {
  const result = await window.DropboxAPI.uploadFile(desiredName, file);
  
  // Cache metadata
  const meta = loadMetadata();
  meta[result.id] = {
    displayName: desiredName,
    uploadedAt: new Date().toISOString(),
  };
  saveMetadata(meta);

  return {
    id: result.id,
    name: result.name,
    path: result.path_lower,
    displayName: desiredName,
    extension: getExtension(desiredName),
    category: getFileCategory(desiredName),
    size: result.size,
    serverModified: result.server_modified,
    uploadedAt: new Date().toISOString(),
  };
}

/**
 * Delete a file
 */
async function deleteFile(fileObj) {
  await window.DropboxAPI.deleteFile(fileObj.path);
  // Remove from local metadata
  const meta = loadMetadata();
  delete meta[fileObj.id];
  saveMetadata(meta);
}

/**
 * Download a file - triggers browser download
 */
async function downloadFile(fileObj) {
  const link = await window.DropboxAPI.getDownloadLink(fileObj.path);
  const a = document.createElement('a');
  a.href = link;
  a.download = fileObj.displayName || fileObj.name;
  a.target = '_blank';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Rename a file
 * @param {Object} fileObj - current file object
 * @param {string} newName - new display name (with extension)
 */
async function renameFile(fileObj, newName) {
  const result = await window.DropboxAPI.renameFile(fileObj.path, newName);

  // Update metadata
  const meta = loadMetadata();
  // The old id is gone; use new id
  delete meta[fileObj.id];
  if (result?.metadata?.id) {
    meta[result.metadata.id] = {
      displayName: newName,
      uploadedAt: fileObj.uploadedAt,
    };
  }
  saveMetadata(meta);

  return {
    ...fileObj,
    id: result?.metadata?.id || fileObj.id,
    name: newName,
    path: result?.metadata?.path_lower || `${window.DropboxAPI.VAULT_FOLDER}/${newName}`.toLowerCase(),
    displayName: newName,
    extension: getExtension(newName),
    category: getFileCategory(newName),
  };
}

/**
 * Format bytes to human-readable
 */
function formatSize(bytes) {
  if (!bytes) return '—';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

/**
 * Format date string
 */
function formatDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

window.VaultStorage = {
  fetchAllFiles,
  uploadFile,
  deleteFile,
  downloadFile,
  renameFile,
  getFileCategory,
  getExtension,
  formatSize,
  formatDate,
  IMAGE_EXTS,
  DOC_EXTS,
};
