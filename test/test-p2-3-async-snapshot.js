'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { performance } = require('perf_hooks');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shema-p2-3-'));
process.env.WIDGETS_DATA_DIR = tmpDir;

const { SecurityVault } = require('../src/core/security-vault');
const { BackupManager } = require('../src/core/backup-manager');
const { Store } = require('../src/core/store');

(async () => {
  try {
    const vault = new SecurityVault();
    const bm = new BackupManager({ backupDir: path.join(tmpDir, 'backups'), vault });

    // 1. Envelope compatibility: encryptAsync -> sync decrypt, sync encrypt -> sync decrypt
    const secretObj = { ok: true, sample: 'hello-world', n: 42 };
    const envAsync = await vault.encryptAsync(JSON.stringify(secretObj));
    const envSync = vault.encrypt(JSON.stringify(secretObj));
    assert.strictEqual(envAsync.magic, 'SHEMA_VAULT_GCM_V1');
    assert.strictEqual(envAsync.version, 1);
    assert.deepStrictEqual(JSON.parse(vault.decrypt(envAsync)), secretObj);
    assert.deepStrictEqual(JSON.parse(vault.decrypt(envSync)), secretObj);

    // 2. Non-blocking Store.flush() off the gesture path
    const storeFile = path.join(tmpDir, 'settings.json');
    const store = new Store(storeFile, { count: 0 }, { backupManager: bm });
    store.set('payload', 'x'.repeat(20000));
    const t0 = performance.now();
    store.flush();
    const flushMs = performance.now() - t0;
    assert.ok(flushMs < 50, `Expected non-blocking Store.flush() < 50ms, got ${flushMs.toFixed(1)}ms`);

    // 3. Wait for async snapshot to land and verify it decrypts via legacy autoRecover
    await new Promise((r) => setTimeout(r, 400));
    const snaps = bm.listSnapshots('settings');
    assert.strictEqual(snaps.length, 1, 'Expected 1 async snapshot to be written');
    const recovered = bm.autoRecover(storeFile);
    assert.strictEqual(recovered.payload.length, 20000);

    // 4. Duplicate rapid auto snapshots are deduped even while async
    const dup = await bm.createSnapshotAsync(storeFile, { count: 2 }, 'auto');
    assert.strictEqual(dup, null, 'Expected rapid auto snapshot to be throttled');

    console.log(`PASS test-p2-3-async-snapshot (flushMs=${flushMs.toFixed(2)}ms)`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
