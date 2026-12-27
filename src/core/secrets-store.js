'use strict';
/**
 * OS-keychain (`safeStorage`) secret storage, idempotent migration, and explicit rollback.
 *
 * On disk:
 *   secrets.enc.json -> { version: 1, backend: 'safeStorage', entries: { 'section.key': '<base64>' } }
 *   settings.json    -> secret fields blanked to '' with secretsVersion: 1
 *
 * In memory:
 *   settings.data keeps decrypted values so existing engines work unchanged while
 *   publicSettings() continues redacting via redactSettings().
 */

const fs = require('fs');
const path = require('path');
const { SECRET_FIELDS } = require('./redact-settings');

function writeFileAtomic(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, content, 'utf8');
  fs.renameSync(tmp, filePath);
}

function readJsonSafe(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  return JSON.parse(raw);
}

function canUseSafeStorage(safeStorage) {
  try {
    return Boolean(
      safeStorage &&
      typeof safeStorage.isEncryptionAvailable === 'function' &&
      safeStorage.isEncryptionAvailable() &&
      typeof safeStorage.encryptString === 'function' &&
      typeof safeStorage.decryptString === 'function'
    );
  } catch {
    return false;
  }
}

function readSecretsEnvelope(secretsPath) {
  const parsed = readJsonSafe(secretsPath);
  if (!parsed || typeof parsed !== 'object' || typeof parsed.entries !== 'object') {
    return { version: 1, backend: 'safeStorage', entries: {} };
  }
  return {
    version: 1,
    backend: parsed.backend || 'safeStorage',
    entries: { ...parsed.entries },
  };
}

function listSecretPaths() {
  const list = [];
  for (const [section, pairs] of Object.entries(SECRET_FIELDS)) {
    for (const [key] of pairs) {
      list.push({ section, key, id: `${section}.${key}` });
    }
  }
  return list;
}

/**
 * EXPLICIT ROLLBACK HELPER (tested BEFORE migration is wired in main.js).
 * Decrypts all entries in `secrets.enc.json` and writes them back into `settings.json`
 * atomically so older builds can read `settings.json` directly again.
 * NEVER deletes `secrets.enc.json`.
 */
function rollbackSecretsToSettings({ settingsPath, secretsPath, safeStorage }) {
  if (!canUseSafeStorage(safeStorage)) {
    return { ok: false, restoredKeys: [], error: 'safeStorage is not available' };
  }
  if (!fs.existsSync(secretsPath)) {
    return { ok: true, restoredKeys: [], skipped: true, error: null };
  }
  let settingsObj;
  try {
    settingsObj = readJsonSafe(settingsPath) || {};
  } catch (err) {
    return { ok: false, restoredKeys: [], error: `Failed reading settings.json: ${err.message}` };
  }
  let envelope;
  try {
    envelope = readSecretsEnvelope(secretsPath);
  } catch (err) {
    return { ok: false, restoredKeys: [], error: `Failed reading secrets.enc.json: ${err.message}` };
  }

  const restoredKeys = [];
  try {
    for (const { section, key, id } of listSecretPaths()) {
      const b64 = envelope.entries[id];
      if (!b64) continue;
      const decrypted = safeStorage.decryptString(Buffer.from(b64, 'base64'));
      if (!settingsObj[section] || typeof settingsObj[section] !== 'object') {
        settingsObj[section] = {};
      }
      settingsObj[section][key] = decrypted;
      restoredKeys.push(id);
    }
    delete settingsObj.secretsVersion;
    delete settingsObj.secretsMigratedAt;
    writeFileAtomic(settingsPath, JSON.stringify(settingsObj, null, 2));
    return { ok: true, restoredKeys, error: null };
  } catch (err) {
    return { ok: false, restoredKeys, error: `Rollback failed: ${err.message}` };
  }
}

/**
 * Returns decrypted secrets map `{ 'section.key': 'plaintext' }`.
 */
function loadDecryptedSecrets({ secretsPath, safeStorage }) {
  const out = {};
  if (!canUseSafeStorage(safeStorage) || !fs.existsSync(secretsPath)) return out;
  const envelope = readSecretsEnvelope(secretsPath);
  for (const [id, b64] of Object.entries(envelope.entries)) {
    if (!b64) continue;
    try {
      out[id] = safeStorage.decryptString(Buffer.from(b64, 'base64'));
    } catch (err) {
      console.error(`[secrets-store] Failed decrypting ${id}:`, err.message);
    }
  }
  return out;
}

/**
 * Hydrates decrypted secret entries into an in-memory settings object.
 */
function hydrateSettingsInMemory(settingsObj, decryptedMap) {
  if (!settingsObj || typeof settingsObj !== 'object' || !decryptedMap) return settingsObj;
  for (const { section, key, id } of listSecretPaths()) {
    if (decryptedMap[id]) {
      if (!settingsObj[section] || typeof settingsObj[section] !== 'object') {
        settingsObj[section] = {};
      }
      if (!settingsObj[section][key]) {
        settingsObj[section][key] = decryptedMap[id];
      }
    }
  }
  return settingsObj;
}

/**
 * Returns a copy of settings with all SECRET_FIELDS blanked for disk persistence.
 */
function stripSecretsForDisk(settingsObj) {
  const out = settingsObj && typeof settingsObj === 'object' ? { ...settingsObj } : {};
  for (const [section, pairs] of Object.entries(SECRET_FIELDS)) {
    if (out[section] && typeof out[section] === 'object') {
      const copy = { ...out[section] };
      for (const [key] of pairs) {
        if (copy[key]) copy[key] = '';
      }
      out[section] = copy;
    }
  }
  return out;
}

/**
 * Persists a single secret (or clears it when value === '' / null) into secrets.enc.json.
 */
function saveSecretEntry({ secretsPath, safeStorage, section, key, value }) {
  if (!canUseSafeStorage(safeStorage)) return { ok: false, skipped: true };
  const envelope = readSecretsEnvelope(secretsPath);
  const id = `${section}.${key}`;
  if (value === null || value === '') {
    delete envelope.entries[id];
  } else {
    envelope.entries[id] = safeStorage.encryptString(String(value)).toString('base64');
  }
  writeFileAtomic(secretsPath, JSON.stringify(envelope, null, 2));
  return { ok: true };
}

/**
 * Idempotent migration of plaintext secrets from `settings.json` into `secrets.enc.json`.
 * 1. Writes `secrets.enc.json` atomically FIRST.
 * 2. Re-reads & decrypts every migrated key to verify byte-for-byte match.
 * 3. ONLY after verification succeeds, rewrites `settings.json` with secret fields blanked.
 */
function migrateSecretsToSafeStorage({ settingsPath, secretsPath, safeStorage }) {
  if (!canUseSafeStorage(safeStorage)) {
    return { ok: false, skipped: true, migratedKeys: [], error: 'safeStorage is not available' };
  }
  if (!fs.existsSync(settingsPath)) {
    return { ok: true, skipped: true, migratedKeys: [], error: null };
  }

  let settingsObj;
  try {
    settingsObj = readJsonSafe(settingsPath) || {};
  } catch (err) {
    return { ok: false, skipped: false, migratedKeys: [], error: `Failed reading settings.json: ${err.message}` };
  }

  let envelope;
  try {
    envelope = readSecretsEnvelope(secretsPath);
  } catch (err) {
    return { ok: false, skipped: false, migratedKeys: [], error: `Failed reading secrets.enc.json: ${err.message}` };
  }

  const toVerify = {};
  const migratedKeys = [];
  for (const { section, key, id } of listSecretPaths()) {
    const val = settingsObj?.[section]?.[key];
    if (typeof val === 'string' && val.length > 0) {
      envelope.entries[id] = safeStorage.encryptString(val).toString('base64');
      toVerify[id] = val;
      migratedKeys.push(id);
    }
  }

  if (migratedKeys.length === 0) {
    return { ok: true, skipped: true, migratedKeys: [], error: null };
  }

  // Step 1: Write secrets.enc.json atomically FIRST (settings.json untouched!)
  try {
    writeFileAtomic(secretsPath, JSON.stringify(envelope, null, 2));
  } catch (err) {
    return { ok: false, skipped: false, migratedKeys: [], error: `Failed writing secrets.enc.json: ${err.message}` };
  }

  // Step 2: Re-read & verify round-trip decrypt matches original plaintext byte-for-byte
  try {
    const written = readSecretsEnvelope(secretsPath);
    for (const [id, expectedPlain] of Object.entries(toVerify)) {
      const b64 = written.entries[id];
      if (!b64) throw new Error(`Missing persisted entry for ${id}`);
      const actual = safeStorage.decryptString(Buffer.from(b64, 'base64'));
      if (actual !== expectedPlain) throw new Error(`Round-trip mismatch for ${id}`);
    }
  } catch (err) {
    return { ok: false, skipped: false, migratedKeys: [], error: `Verification failed; settings.json left untouched: ${err.message}` };
  }

  // Step 3: ONLY now rewrite settings.json with secret fields blanked
  try {
    const cleaned = stripSecretsForDisk(settingsObj);
    cleaned.secretsVersion = 1;
    cleaned.secretsMigratedAt = new Date().toISOString();
    writeFileAtomic(settingsPath, JSON.stringify(cleaned, null, 2));
    return { ok: true, skipped: false, migratedKeys, error: null };
  } catch (err) {
    return { ok: false, skipped: false, migratedKeys, error: `Failed rewriting settings.json (secrets.enc.json verified): ${err.message}` };
  }
}

module.exports = {
  canUseSafeStorage,
  listSecretPaths,
  migrateSecretsToSafeStorage,
  rollbackSecretsToSettings,
  loadDecryptedSecrets,
  hydrateSettingsInMemory,
  stripSecretsForDisk,
  saveSecretEntry,
};
