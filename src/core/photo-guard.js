'use strict';

const fs = require('fs');
const path = require('path');

const MAX_PHOTO_BYTES = 20 * 1024 * 1024; // 20 MB

const ALLOWED_IMAGE_EXTS = new Set([
  '.jpg', '.jpeg', '.png', '.webp', '.gif', '.bmp', '.avif', '.jfif', '.ico', '.tiff',
]);

const MIME_BY_EXT = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.jfif': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
  '.tiff': 'image/tiff',
};

function normalizePath(p) {
  if (typeof p !== 'string' || !p.trim()) return null;
  if (p.includes('\0')) return null;
  return path.resolve(p).toLowerCase();
}

function isAllowedImageExt(filePath) {
  return ALLOWED_IMAGE_EXTS.has(path.extname(String(filePath || '')).toLowerCase());
}

function createPhotoGuard() {
  const approvedFiles = new Set();
  const approvedFolders = new Set();

  function approveFile(filePath) {
    const norm = normalizePath(filePath);
    if (!norm || !isAllowedImageExt(filePath)) return false;
    approvedFiles.add(norm);
    return true;
  }

  function approveFolder(folderPath) {
    const norm = normalizePath(folderPath);
    if (!norm) return false;
    approvedFolders.add(norm);
    return true;
  }

  function seedFromSettings(photoCfg) {
    if (!photoCfg || typeof photoCfg !== 'object') return;
    if (photoCfg.path && isAllowedImageExt(photoCfg.path)) approveFile(photoCfg.path);
    if (photoCfg.folder) approveFolder(photoCfg.folder);
  }

  function isFileApproved(filePath) {
    const norm = normalizePath(filePath);
    if (!norm || !isAllowedImageExt(filePath)) return false;
    if (approvedFiles.has(norm)) return true;
    const parent = path.dirname(norm);
    return approvedFolders.has(parent);
  }

  function isFolderApproved(folderPath) {
    const norm = normalizePath(folderPath);
    return Boolean(norm && approvedFolders.has(norm));
  }

  async function readPhotoAsync(filePath, maxBytes = MAX_PHOTO_BYTES) {
    if (!isFileApproved(filePath)) return null;
    const resolved = path.resolve(filePath);
    const stat = await fs.promises.stat(resolved);
    if (!stat.isFile() || stat.size > maxBytes) return null;
    const ext = path.extname(resolved).toLowerCase();
    const mime = MIME_BY_EXT[ext];
    if (!mime) return null;
    const buf = await fs.promises.readFile(resolved);
    return {
      src: `data:${mime};base64,${buf.toString('base64')}`,
      name: path.basename(resolved),
      path: resolved,
    };
  }

  async function listFolderAsync(folderPath) {
    if (!isFolderApproved(folderPath)) return { photos: [] };
    const resolved = path.resolve(folderPath);
    const entries = await fs.promises.readdir(resolved, { withFileTypes: true });
    const photos = entries
      .filter((ent) => ent.isFile() && isAllowedImageExt(ent.name))
      .map((ent) => path.join(resolved, ent.name));
    return { photos };
  }

  return {
    approveFile,
    approveFolder,
    seedFromSettings,
    isFileApproved,
    isFolderApproved,
    readPhotoAsync,
    listFolderAsync,
  };
}

module.exports = {
  MAX_PHOTO_BYTES,
  ALLOWED_IMAGE_EXTS,
  isAllowedImageExt,
  createPhotoGuard,
};
