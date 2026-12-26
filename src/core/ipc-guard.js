'use strict';

const path = require('path');
const { pathToFileURL } = require('url');

const PROTECTED_SETTINGS_KEYS = new Set(['widgets', 'folders', 'initialized', 'layoutVersion', '__proto__', 'constructor', 'prototype']);

/**
 * Returns the lowercase HTML basename if the IPC sender is loaded from inside `windowsDir`.
 * Returns null for any external, tampered, or missing sender URL.
 */
function getSenderPage(event, windowsDir) {
  try {
    const rawUrl = event?.senderFrame?.url || event?.sender?.getURL?.() || '';
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    if (windowsDir) {
      const base = pathToFileURL(path.resolve(windowsDir) + path.sep).href.toLowerCase();
      if (!rawUrl.toLowerCase().startsWith(base)) return null;
    } else if (!rawUrl.toLowerCase().startsWith('file://')) {
      return null;
    }
    const clean = rawUrl.split('?')[0].split('#')[0];
    const file = path.basename(clean).toLowerCase();
    return file.endsWith('.html') ? file : null;
  } catch {
    return null;
  }
}

/**
 * Throws if sender is not an allowed HTML page inside `windowsDir`.
 */
function assertSenderPage(event, allowedPages, channel, windowsDir) {
  const page = getSenderPage(event, windowsDir);
  if (!page || !allowedPages.includes(page)) {
    throw new Error(`IPC access denied on "${channel}" from sender "${page || 'unknown'}"`);
  }
  return page;
}

function assertPlainObject(val, label = 'payload') {
  if (!val || typeof val !== 'object' || Array.isArray(val)) {
    throw new Error(`Invalid ${label}: expected plain object`);
  }
  return val;
}

function sanitizeSettingsPatch(patch) {
  assertPlainObject(patch, 'settings patch');
  const clean = {};
  for (const [k, v] of Object.entries(patch)) {
    if (PROTECTED_SETTINGS_KEYS.has(k)) continue;
    clean[k] = v;
  }
  return clean;
}

function isSafeExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  try {
    const u = new URL(rawUrl.trim());
    return u.protocol === 'https:' || u.protocol === 'http:' || u.protocol === 'mailto:';
  } catch {
    return false;
  }
}

module.exports = {
  PROTECTED_SETTINGS_KEYS,
  getSenderPage,
  assertSenderPage,
  assertPlainObject,
  sanitizeSettingsPatch,
  isSafeExternalUrl,
};
