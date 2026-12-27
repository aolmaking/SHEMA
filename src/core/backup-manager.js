'use strict';
/**
 * Backup Manager — Local Automated Snapshots & Self-Healing Engine
 *
 * Provides resilient, zero-cloud local backup vaults with:
 * - Automated rotating snapshots (milestone, hourly, on-change, setup, shutdown)
 * - Self-healing auto-recovery from corruption, truncation, or sudden data loss
 * - AES-256-GCM tamper-evident authenticated storage
 * - Zero Telemetry / Local-only storage strictly bounded in userData/backups/
 */

const fs = require('fs');
const path = require('path');
const paths = require('./paths');
const { SecurityVault, defaultVault } = require('./security-vault');

const SNAPSHOT_EXTENSION = '.shemabak';
const MAX_SNAPSHOTS_PER_STORE = 10;
const MIN_AUTO_INTERVAL_MS = 3 * 60 * 1000; // 3 minutes between auto snapshots per store
const MIN_EXPORT_PASSWORD_LEN = 8;
const LEGACY_IMPORT_PASSWORD = 'shema-secure';
const ALLOWED_STORES = new Set([
  'settings',
  'habits',
  'atlas',
  'todos',
  'notes',
  'calendarEvents',
  'pomodoro',
  'quranState',
  'hadithState',
  'emails',
  'photoState',
  'dispatchQueue',
]);

function isPathInsideDir(candidatePath, baseDir) {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(candidatePath);
  return resolvedTarget.startsWith(resolvedBase + path.sep);
}

function resolveAllowedStorePath(storeKey, baseDir = paths.root) {
  if (typeof storeKey !== 'string' || !ALLOWED_STORES.has(storeKey)) return null;
  const baseName = paths[storeKey] ? path.basename(paths[storeKey]) : `${storeKey}.json`;
  const target = baseDir === paths.root && paths[storeKey]
    ? paths[storeKey]
    : path.join(baseDir, baseName);
  if (!isPathInsideDir(target, baseDir)) return null;
  return target;
}

class BackupManager {
  constructor(options = {}) {
    this.backupDir = options.backupDir || paths.backups;
    this.vault = options.vault || defaultVault;
    this._lastSnapshotTime = new Map();
    this._ensureDir();
  }

  _ensureDir() {
    try {
      if (!fs.existsSync(this.backupDir)) {
        fs.mkdirSync(this.backupDir, { recursive: true });
      }
    } catch (_) {}
  }

  /**
   * Sanitizes store identifier to eliminate path traversal attacks.
   */
  _storeId(storePathOrName) {
    const raw = path.basename(storePathOrName, path.extname(storePathOrName));
    return this.vault.sanitizeStoreName(raw);
  }

  /**
   * Creates an encrypted snapshot of a store's data.
   *
   * @param {string} storePathOrName
   * @param {object} data
   * @param {'auto'|'milestone'|'manual'|'setup'|'shutdown'} reason
   * @param {boolean} force
   * @returns {string|null} Path to the created snapshot, or null if skipped
   */
  createSnapshot(storePathOrName, data, reason = 'auto', force = false) {
    if (!data || typeof data !== 'object') return null;

    const storeId = this._storeId(storePathOrName);
    const now = Date.now();

    // Debounce auto snapshots to prevent disk thrashing (unless force is true)
    if (reason === 'auto' && !force) {
      const last = this._lastSnapshotTime.get(storeId) || 0;
      if (now - last < MIN_AUTO_INTERVAL_MS) {
        return null;
      }
    }

    this._ensureDir();

    const payload = JSON.stringify({
      version: 1,
      store: storeId,
      timestamp: now,
      reason,
      data,
    });

    const envelope = this.vault.encrypt(payload);
    const serialized = JSON.stringify(envelope, null, 2);
    const fileName = `${storeId}_${now}_${reason}${SNAPSHOT_EXTENSION}`;
    const filePath = path.join(this.backupDir, fileName);

    // Atomic write
    const tmpPath = `${filePath}.${process.pid}.tmp`;
    try {
      fs.writeFileSync(tmpPath, serialized, 'utf8');
      fs.renameSync(tmpPath, filePath);
      this._lastSnapshotTime.set(storeId, now);
      this.pruneOldSnapshots(storeId);
      return filePath;
    } catch (err) {
      try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (_) {}
      console.error(`[BackupManager] Failed to create snapshot for ${storeId}:`, err);
      return null;
    }
  }

  /**
   * Non-blocking encrypted snapshot creation (uses async PBKDF2 + async file I/O).
   * Keeps the exact same SHEMA_VAULT_GCM_V1 envelope and filename format.
   *
   * @param {string} storePathOrName
   * @param {object} data
   * @param {'auto'|'milestone'|'manual'|'setup'|'shutdown'} reason
   * @param {boolean} force
   * @returns {Promise<string|null>}
   */
  async createSnapshotAsync(storePathOrName, data, reason = 'auto', force = false) {
    if (!data || typeof data !== 'object') return null;

    const storeId = this._storeId(storePathOrName);
    const now = Date.now();

    if (reason === 'auto' && !force) {
      const last = this._lastSnapshotTime.get(storeId) || 0;
      if (now - last < MIN_AUTO_INTERVAL_MS) {
        return null;
      }
      // Reserve timestamp immediately to avoid duplicate concurrent async snapshots.
      this._lastSnapshotTime.set(storeId, now);
    }

    this._ensureDir();

    const payload = JSON.stringify({
      version: 1,
      store: storeId,
      timestamp: now,
      reason,
      data,
    });

    const fileName = `${storeId}_${now}_${reason}${SNAPSHOT_EXTENSION}`;
    const filePath = path.join(this.backupDir, fileName);
    const tmpPath = `${filePath}.${process.pid}.tmp`;

    try {
      const envelope = await this.vault.encryptAsync(payload);
      const serialized = JSON.stringify(envelope, null, 2);
      await fs.promises.writeFile(tmpPath, serialized, 'utf8');
      await fs.promises.rename(tmpPath, filePath);
      this._lastSnapshotTime.set(storeId, now);
      this.pruneOldSnapshots(storeId);
      return filePath;
    } catch (err) {
      if (reason === 'auto' && !force && this._lastSnapshotTime.get(storeId) === now) {
        this._lastSnapshotTime.delete(storeId);
      }
      try { await fs.promises.unlink(tmpPath); } catch (_) {}
      console.error(`[BackupManager] Failed to create async snapshot for ${storeId}:`, err);
      return null;
    }
  }

  /**
   * Scans and returns all available snapshots for a given store (or all stores),
   * sorted from newest to oldest.
   *
   * @param {string|null} filterStoreName
   * @returns {Array<{ id: string, store: string, timestamp: number, reason: string, path: string, size: number }>}
   */
  listSnapshots(filterStoreName = null) {
    this._ensureDir();
    const filterId = filterStoreName ? this._storeId(filterStoreName) : null;

    try {
      const files = fs.readdirSync(this.backupDir);
      const list = [];

      for (const file of files) {
        if (!file.endsWith(SNAPSHOT_EXTENSION)) continue;

        // Pattern: storeId_timestamp_reason.shemabak
        const match = file.slice(0, -SNAPSHOT_EXTENSION.length).match(/^(.+)_(\d{10,15})_(.+)$/);
        if (!match) continue;

        const store = match[1];
        if (filterId && store !== filterId) continue;

        const timestamp = parseInt(match[2], 10);
        const reason = match[3];
        const fullPath = path.join(this.backupDir, file);

        try {
          const stat = fs.statSync(fullPath);
          list.push({
            id: file,
            store,
            timestamp: isNaN(timestamp) ? stat.mtimeMs : timestamp,
            reason: reason || 'unknown',
            path: fullPath,
            size: stat.size,
          });
        } catch (_) {}
      }

      list.sort((a, b) => b.timestamp - a.timestamp);
      return list;
    } catch (err) {
      console.error('[BackupManager] Failed to list snapshots:', err);
      return [];
    }
  }

  /**
   * Automatically attempts recovery for a corrupted, empty, or lost store file.
   * Walks through historical snapshots from newest to oldest until an
   * authentic, untampered snapshot is decrypted successfully.
   *
   * @param {string} storePathOrName
   * @returns {object|null} Recovered data object or null if recovery not possible
   */
  autoRecover(storePathOrName) {
    const storeId = this._storeId(storePathOrName);
    const snapshots = this.listSnapshots(storeId);

    if (snapshots.length === 0) {
      return null;
    }

    console.warn(`[BackupManager] ⚠️ Attempting self-healing recovery for store "${storeId}"...`);

    for (const snap of snapshots) {
      try {
        const raw = fs.readFileSync(snap.path, 'utf8');
        const decrypted = this.vault.decrypt(raw);
        const parsed = JSON.parse(decrypted);

        if (parsed && typeof parsed.data === 'object' && parsed.store === storeId) {
          console.log(`[BackupManager] ✅ Successfully auto-recovered "${storeId}" from snapshot "${snap.id}" (${new Date(snap.timestamp).toISOString()})`);
          return parsed.data;
        }
      } catch (err) {
        console.warn(`[BackupManager] Skipping damaged/tampered snapshot "${snap.id}": ${err.message}`);
      }
    }

    console.error(`[BackupManager] ❌ All snapshots for "${storeId}" failed recovery checks.`);
    return null;
  }

  /**
   * Prunes oldest snapshots for a store to maintain bounded local storage size.
   */
  pruneOldSnapshots(storeId) {
    const snapshots = this.listSnapshots(storeId);
    if (snapshots.length <= MAX_SNAPSHOTS_PER_STORE) return;

    const toDelete = snapshots.slice(MAX_SNAPSHOTS_PER_STORE);
    for (const snap of toDelete) {
      try {
        fs.unlinkSync(snap.path);
      } catch (_) {}
    }
  }

  /**
   * Exports an encrypted, password-protected archive bundle of all current stores.
   * @param {string} password
   * @param {string|null} destinationPath
   * @param {object|null} customStores
   * @returns {{ success: boolean, path: string|null, envelope: object, size: number }}
   */
  exportEncryptedArchive(password, destinationPath = null, customStores = null) {
    if (!password || typeof password !== 'string' || password.length < MIN_EXPORT_PASSWORD_LEN) {
      throw new Error(`Security Error: Export requires a secure password of at least ${MIN_EXPORT_PASSWORD_LEN} characters`);
    }

    const storesToBundle = Array.from(ALLOWED_STORES);

    const bundleData = customStores && typeof customStores === 'object' ? { ...customStores } : {};
    if (customStores === null) {
      for (const key of storesToBundle) {
        if (bundleData[key]) continue;
        const p = paths[key];
        if (p && fs.existsSync(p)) {
          try {
            const raw = fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '');
            bundleData[key] = JSON.parse(raw);
          } catch (_) {}
        }
      }
    }

    if (Object.keys(bundleData).length === 0) {
      throw new Error('No data stores available to export');
    }

    const payload = JSON.stringify({
      shemaBackupVersion: 1,
      createdAt: new Date().toISOString(),
      hostname: require('os').hostname(),
      stores: bundleData,
    });

    const envelope = this.vault.encrypt(payload, password);
    const serialized = JSON.stringify(envelope, null, 2);

    if (destinationPath) {
      const dir = path.dirname(destinationPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(destinationPath, serialized, 'utf8');
    }

    return {
      success: true,
      path: destinationPath,
      envelope,
      size: Buffer.byteLength(serialized, 'utf8'),
    };
  }

  /**
   * Imports and restores an encrypted archive bundle.
   * @param {string|Buffer} bundlePathOrBuffer
   * @param {string} password
   * @param {string|null} targetDir Optional directory to restore files into (defaults to paths.root)
   * @returns {{ success: boolean, restoredCount: number, errors: string[] }}
   */
  importEncryptedArchive(bundlePathOrBuffer, password, targetDir = null, options = {}) {
    let rawStr;
    if (Buffer.isBuffer(bundlePathOrBuffer)) {
      rawStr = bundlePathOrBuffer.toString('utf8');
    } else if (typeof bundlePathOrBuffer === 'string') {
      if (!fs.existsSync(bundlePathOrBuffer)) {
        throw new Error('Backup file not found');
      }
      rawStr = fs.readFileSync(bundlePathOrBuffer, 'utf8').replace(/^\uFEFF/, '');
    } else {
      throw new Error('Invalid bundle input');
    }

    const allowLegacy = Boolean(options && options.allowLegacyPassword);
    let decrypted = null;
    let legacyPasswordWarning = false;
    if (typeof password === 'string' && password.length > 0) {
      try {
        decrypted = this.vault.decrypt(rawStr, password);
      } catch (err) {
        if (allowLegacy && password === LEGACY_IMPORT_PASSWORD) {
          throw new Error(`Authentication failed: Invalid password or corrupted archive (${err.message})`);
        }
        throw new Error(`Authentication failed: Invalid password or corrupted archive (${err.message})`);
      }
      if (password === LEGACY_IMPORT_PASSWORD) legacyPasswordWarning = true;
    } else if (allowLegacy) {
      try {
        decrypted = this.vault.decrypt(rawStr, LEGACY_IMPORT_PASSWORD);
        legacyPasswordWarning = true;
      } catch (err) {
        throw new Error(`Authentication failed: Invalid password or corrupted archive (${err.message})`);
      }
    } else {
      throw new Error('Authentication failed: Password required to import archive');
    }

    const bundle = JSON.parse(decrypted);

    if (!bundle || !bundle.stores || typeof bundle.stores !== 'object') {
      throw new Error('Invalid backup archive structure');
    }

    const destBase = targetDir ? path.resolve(targetDir) : path.resolve(paths.root);
    let restoredCount = 0;
    const errors = [];

    for (const [key, storeData] of Object.entries(bundle.stores)) {
      const targetPath = resolveAllowedStorePath(key, destBase);
      if (!targetPath) {
        errors.push(`Rejected invalid or disallowed store key: ${key}`);
        continue;
      }

      try {
        // Create pre-restore snapshot of existing data if present
        if (fs.existsSync(targetPath)) {
          try {
            const curRaw = fs.readFileSync(targetPath, 'utf8').replace(/^\uFEFF/, '');
            this.createSnapshot(targetPath, JSON.parse(curRaw), 'pre_import', true);
          } catch (_) {}
        }

        const serialized = JSON.stringify(storeData, null, 2);
        const parentDir = path.dirname(targetPath);
        if (!fs.existsSync(parentDir)) fs.mkdirSync(parentDir, { recursive: true });

        const tmp = `${targetPath}.${process.pid}.tmp`;
        fs.writeFileSync(tmp, serialized, 'utf8');
        fs.renameSync(tmp, targetPath);

        // Also create milestone snapshot of newly imported data
        this.createSnapshot(targetPath, storeData, 'milestone', true);
        restoredCount++;
      } catch (err) {
        errors.push(`Failed restoring ${key}: ${err.message}`);
      }
    }

    return {
      success: restoredCount > 0,
      restoredCount,
      errors,
      legacyPasswordWarning,
    };
  }

  /**
   * Restores a specific snapshot by filename or path strictly inside `this.backupDir`.
   */
  restoreSnapshot(snapshotIdOrPath, destinationStorePath = null) {
    if (typeof snapshotIdOrPath !== 'string' || !snapshotIdOrPath.trim() || snapshotIdOrPath.includes('\0')) {
      throw new Error('Invalid snapshot identifier');
    }
    const fullPath = path.isAbsolute(snapshotIdOrPath)
      ? path.resolve(snapshotIdOrPath)
      : path.resolve(this.backupDir, snapshotIdOrPath);

    if (!isPathInsideDir(fullPath, this.backupDir)) {
      throw new Error('Invalid snapshot path: traversal or path outside backupDir is forbidden');
    }

    if (!fs.existsSync(fullPath)) {
      throw new Error(`Snapshot not found: ${fullPath}`);
    }

    const raw = fs.readFileSync(fullPath, 'utf8').replace(/^\uFEFF/, '');
    const decrypted = this.vault.decrypt(raw);
    const parsed = JSON.parse(decrypted);

    if (!parsed || !parsed.data || typeof parsed.data !== 'object' || !parsed.store) {
      throw new Error('Corrupted or invalid snapshot envelope.');
    }

    let targetPath = destinationStorePath ? path.resolve(destinationStorePath) : null;
    if (!targetPath) {
      targetPath = resolveAllowedStorePath(parsed.store, paths.root);
      if (!targetPath) {
        throw new Error(`Invalid store identifier in snapshot: ${parsed.store}`);
      }
    } else if (!isPathInsideDir(targetPath, paths.root) && path.dirname(targetPath) !== path.dirname(path.resolve(this.backupDir))) {
      throw new Error('Invalid restore destination outside allowed directory');
    }

    // Atomic write
    const tmp = `${targetPath}.${process.pid}.restore.tmp`;
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(parsed.data, null, 2), 'utf8');
    fs.renameSync(tmp, targetPath);

    return {
      success: true,
      store: parsed.store,
      targetPath,
      timestamp: parsed.timestamp,
    };
  }

  /**
   * Ensures a baseline snapshot exists for a healthy store if none exists yet.
   */
  ensureBaselineSnapshot(storePathOrName, data) {
    if (!data || typeof data !== 'object') return null;
    const storeId = this._storeId(storePathOrName);
    const existing = this.listSnapshots(storeId);
    if (existing.length === 0) {
      return this.createSnapshot(storePathOrName, data, 'baseline', true);
    }
    return null;
  }

  /**
   * Returns comprehensive vault health and stats.
   */
  getStats() {
    this._ensureDir();
    const all = this.listSnapshots();
    const byStore = {};
    let totalBytes = 0;

    for (const snap of all) {
      byStore[snap.store] = (byStore[snap.store] || 0) + 1;
      totalBytes += snap.size || 0;
    }

    return {
      backupDir: this.backupDir,
      totalSnapshots: all.length,
      byStore,
      totalSizeBytes: totalBytes,
      lastSnapshot: all.length > 0 ? new Date(all[0].timestamp).toISOString() : null,
      isEncrypted: true,
      zeroTelemetry: true,
    };
  }
}

const defaultBackupManager = new BackupManager();

module.exports = {
  BackupManager,
  defaultBackupManager,
  ALLOWED_STORES,
  MIN_EXPORT_PASSWORD_LEN,
  LEGACY_IMPORT_PASSWORD,
  resolveAllowedStorePath,
  isPathInsideDir,
};
