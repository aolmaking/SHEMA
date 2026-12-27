'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { BackupManager } = require('../src/core/backup-manager');
const { SecurityVault } = require('../src/core/security-vault');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shema-p4-4to7-'));
try {
  const backupDir = path.join(tmpDir, 'backups');
  const targetDir = path.join(tmpDir, 'restored');
  fs.mkdirSync(backupDir, { recursive: true });
  fs.mkdirSync(targetDir, { recursive: true });
  const vault = new SecurityVault();
  const bm = new BackupManager({ backupDir, vault });

  // 1. P4.4: export rejects missing/short password and rejects empty store bundle (NO dummy secret)
  assert.throws(() => bm.exportEncryptedArchive('', null, { settings: { theme: 'dark' } }), /password/i);
  assert.throws(() => bm.exportEncryptedArchive('1234', null, { settings: { theme: 'dark' } }), /8/);
  assert.throws(() => bm.exportEncryptedArchive('StrongPass!2026', null, {}), /No data stores/i);

  // 2. P4.4: legacy 'shema-secure' archive can still be IMPORTED ONLY with warning
  const legacyArchive = path.join(tmpDir, 'legacy.shemabak');
  const legacyEnv = vault.encrypt(JSON.stringify({
    shemaBackupVersion: 1,
    stores: { notes: { items: [{ id: 'n1', body: 'hi' }], activeId: 'n1' } },
  }), 'shema-secure');
  fs.writeFileSync(legacyArchive, JSON.stringify(legacyEnv), 'utf8');

  const legRes = bm.importEncryptedArchive(legacyArchive, '', targetDir, { allowLegacyPassword: true });
  assert.strictEqual(legRes.success, true);
  assert.strictEqual(legRes.legacyPasswordWarning, true, 'Legacy shema-secure import must set legacyPasswordWarning');
  assert.ok(fs.existsSync(path.join(targetDir, 'notes.json')));

  // Without allowLegacyPassword, blank password fails
  assert.throws(() => bm.importEncryptedArchive(legacyArchive, '', targetDir), /password|Authentication failed/i);

  // 3. P4.5: path traversal keys in import archive are rejected and never written outside targetDir
  const evilArchive = path.join(tmpDir, 'evil.shemabak');
  const evilEnv = vault.encrypt(JSON.stringify({
    shemaBackupVersion: 1,
    stores: {
      '../../escaped': { pwned: true },
      unknownArbitraryKey: { pwned: true },
      todos: { items: [{ id: 't1', text: 'Safe', done: false }] },
    },
  }), 'StrongPass!2026');
  fs.writeFileSync(evilArchive, JSON.stringify(evilEnv), 'utf8');
  const evilRes = bm.importEncryptedArchive(evilArchive, 'StrongPass!2026', targetDir);
  assert.strictEqual(evilRes.restoredCount, 1, 'Only allowlisted store todos should restore');
  assert.strictEqual(evilRes.errors.length, 2, 'Traversal and unknown keys must be rejected');
  assert.strictEqual(fs.existsSync(path.join(tmpDir, 'escaped.json')), false, 'Must not escape targetDir');

  // 4. P4.5: restoreSnapshot rejects traversal IDs and absolute paths outside backupDir
  assert.throws(() => bm.restoreSnapshot('../outside.shemabak'), /traversal|outside|Invalid/i);
  assert.throws(() => bm.restoreSnapshot(path.join(tmpDir, 'evil.shemabak')), /outside|Invalid|backupDir/i);

  // 5. P4.6: main.js import-archive uses reload({ discardPending: true }) instead of shallow merge()
  const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  const importBlock = mainSrc.match(/ipcMain\.handle\('backup:import-archive'[\s\S]*?\n  \}\);/);
  assert.ok(importBlock, 'backup:import-archive must exist');
  assert.ok(!importBlock[0].includes('settings.merge('), 'import-archive must not shallow-merge settings');
  assert.ok(importBlock[0].includes('reload({ discardPending: true })'), 'import-archive must call reload({ discardPending: true })');
  assert.ok(importBlock[0].includes('calendarEventsStore'), 'import-archive must reload calendarEventsStore');
  assert.ok(importBlock[0].includes('dispatchQueueStore'), 'import-archive must reload dispatchQueueStore');
  assert.ok(!mainSrc.includes("password || 'shema-secure'"), 'main.js must not silently default to shema-secure');

  // 6. P4.7: paths.js defaults to ~/.shema (not ~/.mirqat-widgets)
  const pathsSrc = fs.readFileSync(path.join(__dirname, '..', 'src/core/paths.js'), 'utf8');
  assert.ok(pathsSrc.includes("'.shema'"), 'paths.js fallback must use .shema');

  console.log('PASS test-p4-4-to-7-backup-safety');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
