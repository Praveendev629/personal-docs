/**
 * dropbox.js - Dropbox API integration with refresh token system
 */

const VAULT_FOLDER = '/PrakashsVault';
const TOKEN_CACHE_KEY = 'vault_dropbox_token';
const TOKEN_EXPIRY_KEY = 'vault_dropbox_token_expiry';

let _accessToken = null;
let _tokenExpiry = 0;

/**
 * Get a valid Dropbox access token (uses cached if still valid)
 */
async function getAccessToken() {
  const now = Date.now();

  // Check in-memory cache
  if (_accessToken && _tokenExpiry > now + 60000) return _accessToken;

  // Check sessionStorage cache
  const cachedToken = sessionStorage.getItem(TOKEN_CACHE_KEY);
  const cachedExpiry = parseInt(sessionStorage.getItem(TOKEN_EXPIRY_KEY) || '0');
  if (cachedToken && cachedExpiry > now + 60000) {
    _accessToken = cachedToken;
    _tokenExpiry = cachedExpiry;
    return _accessToken;
  }

  // Fetch fresh token from our serverless endpoint
  const res = await fetch('/api/token');
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Failed to get access token');
  }
  const data = await res.json();
  _accessToken = data.access_token;
  _tokenExpiry = now + (data.expires_in * 1000);

  // Cache in sessionStorage
  sessionStorage.setItem(TOKEN_CACHE_KEY, _accessToken);
  sessionStorage.setItem(TOKEN_EXPIRY_KEY, String(_tokenExpiry));

  return _accessToken;
}

/**
 * Clear cached token (logout)
 */
function clearToken() {
  _accessToken = null;
  _tokenExpiry = 0;
  sessionStorage.removeItem(TOKEN_CACHE_KEY);
  sessionStorage.removeItem(TOKEN_EXPIRY_KEY);
}

/**
 * Ensure the vault folder exists
 */
async function ensureVaultFolder() {
  const token = await getAccessToken();
  const res = await fetch('https://api.dropboxapi.com/2/files/create_folder_v2', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ path: VAULT_FOLDER, autorename: false }),
  });
  // 409 means folder already exists - that's fine
  if (!res.ok && res.status !== 409) {
    const body = await res.json().catch(() => ({}));
    // Check if it's a "path/conflict" error (folder exists)
    if (body?.error?.path?.['.tag'] !== 'conflict') {
      console.warn('Could not create vault folder:', body);
    }
  }
}

/**
 * Upload a file to Dropbox
 * @param {string} fileName - desired file name
 * @param {ArrayBuffer|Blob} fileData - file content
 * @param {Function} onProgress - optional progress callback
 */
async function uploadFile(fileName, fileData, onProgress) {
  const token = await getAccessToken();
  await ensureVaultFolder();

  const path = `${VAULT_FOLDER}/${fileName}`;

  // Convert Blob to ArrayBuffer if needed
  let buffer = fileData;
  if (fileData instanceof Blob) {
    buffer = await fileData.arrayBuffer();
  }

  const res = await fetch('https://content.dropboxapi.com/2/files/upload', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/octet-stream',
      'Dropbox-API-Arg': JSON.stringify({
        path,
        mode: 'overwrite',
        autorename: false,
        mute: false,
      }),
    },
    body: buffer,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error_summary || 'Upload failed');
  }

  return await res.json();
}

/**
 * List all files in the vault folder
 */
async function listFiles() {
  const token = await getAccessToken();
  await ensureVaultFolder();

  const res = await fetch('https://api.dropboxapi.com/2/files/list_folder', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ path: VAULT_FOLDER, recursive: false }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error_summary || 'Failed to list files');
  }

  const data = await res.json();
  let entries = data.entries.filter(e => e['.tag'] === 'file');

  // Handle pagination
  let cursor = data.cursor;
  let hasMore = data.has_more;
  while (hasMore) {
    const continueRes = await fetch('https://api.dropboxapi.com/2/files/list_folder/continue', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ cursor }),
    });
    const continueData = await continueRes.json();
    entries = [...entries, ...continueData.entries.filter(e => e['.tag'] === 'file')];
    cursor = continueData.cursor;
    hasMore = continueData.has_more;
  }

  return entries;
}

/**
 * Delete a file from Dropbox
 * @param {string} filePath - full Dropbox path
 */
async function deleteFile(filePath) {
  const token = await getAccessToken();
  const res = await fetch('https://api.dropboxapi.com/2/files/delete_v2', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ path: filePath }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error_summary || 'Delete failed');
  }
  return true;
}

/**
 * Get a temporary download link for a file
 * @param {string} filePath - full Dropbox path
 */
async function getDownloadLink(filePath) {
  const token = await getAccessToken();
  const res = await fetch('https://api.dropboxapi.com/2/files/get_temporary_link', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ path: filePath }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error_summary || 'Failed to get download link');
  }

  const data = await res.json();
  return data.link;
}

/**
 * Rename / move a file in Dropbox
 * @param {string} fromPath - current path
 * @param {string} newName - new file name (not full path)
 */
async function renameFile(fromPath, newName) {
  const token = await getAccessToken();
  const toPath = `${VAULT_FOLDER}/${newName}`;

  const res = await fetch('https://api.dropboxapi.com/2/files/move_v2', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from_path: fromPath,
      to_path: toPath,
      autorename: false,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error_summary || 'Rename failed');
  }

  return await res.json();
}

/**
 * Test connection to Dropbox
 */
async function testConnection() {
  const token = await getAccessToken();
  const res = await fetch('https://api.dropboxapi.com/2/users/get_current_account', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Connection test failed');
  return await res.json();
}

window.DropboxAPI = {
  getAccessToken,
  clearToken,
  uploadFile,
  listFiles,
  deleteFile,
  getDownloadLink,
  renameFile,
  testConnection,
  VAULT_FOLDER,
};
