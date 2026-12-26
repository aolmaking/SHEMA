'use strict';

const path = require('path');

const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024; // 25 MB

const DANGEROUS_EXTENSIONS = new Set([
  '.exe', '.msi', '.msp', '.bat', '.cmd', '.ps1', '.psm1', '.psd1',
  '.vbs', '.vbe', '.js', '.jse', '.wsf', '.wsh', '.hta', '.lnk',
  '.scr', '.pif', '.reg', '.com', '.dll', '.cpl', '.jar', '.py',
  '.sh', '.appx', '.msix', '.inf', '.scf', '.url', '.iso', '.img',
]);

const SAFE_OPEN_EXTENSIONS = new Set([
  '.pdf', '.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.avif',
  '.txt', '.csv', '.md', '.json',
]);

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

function sanitizeAttachmentName(rawName) {
  if (typeof rawName !== 'string' || !rawName.trim()) return 'attachment.dat';
  let name = rawName.replace(/[\0-\x1f\x7f]/g, '');
  // Normalize both POSIX and Windows separators before basename.
  name = name.replace(/\\/g, '/');
  name = path.posix.basename(name);
  name = name.replace(/[<>:"/\\|?*]/g, '_').replace(/\.+$/g, '').trim();
  if (!name || name === '.' || name === '..') return 'attachment.dat';
  if (WINDOWS_RESERVED.test(name)) name = `_${name}`;
  if (name.length > 180) {
    const ext = path.extname(name).slice(0, 20);
    name = name.slice(0, 180 - ext.length) + ext;
  }
  return name;
}

function isDangerousExtension(filename) {
  const ext = path.extname(String(filename || '')).toLowerCase();
  return DANGEROUS_EXTENSIONS.has(ext);
}

function isSafeOpenExtension(filename) {
  const ext = path.extname(String(filename || '')).toLowerCase();
  return SAFE_OPEN_EXTENSIONS.has(ext);
}

function resolveSafeAttachmentPath(baseDir, rawName) {
  const resolvedBase = path.resolve(baseDir);
  const safeName = sanitizeAttachmentName(rawName);
  const target = path.resolve(resolvedBase, safeName);
  const prefix = resolvedBase.endsWith(path.sep) ? resolvedBase : resolvedBase + path.sep;
  if (!target.startsWith(prefix)) {
    throw new Error('Blocked unsafe attachment path');
  }
  return { safeName, target };
}

function decodeBoundedBase64(base64, maxBytes = MAX_ATTACHMENT_BYTES) {
  if (typeof base64 !== 'string' || !base64.length) {
    throw new Error('Attachment content is empty');
  }
  // Rough upper bound before decoding to prevent OOM
  const estBytes = Math.ceil((base64.length * 3) / 4);
  if (estBytes > maxBytes + 1024) {
    throw new Error(`Attachment exceeds ${Math.round(maxBytes / (1024 * 1024))} MB limit`);
  }
  const buf = Buffer.from(base64, 'base64');
  if (buf.length > maxBytes) {
    throw new Error(`Attachment exceeds ${Math.round(maxBytes / (1024 * 1024))} MB limit`);
  }
  return buf;
}

module.exports = {
  MAX_ATTACHMENT_BYTES,
  DANGEROUS_EXTENSIONS,
  SAFE_OPEN_EXTENSIONS,
  sanitizeAttachmentName,
  isDangerousExtension,
  isSafeOpenExtension,
  resolveSafeAttachmentPath,
  decodeBoundedBase64,
};
