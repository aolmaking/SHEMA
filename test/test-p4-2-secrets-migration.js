'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Store } = require('../src/core/store');
const {
  migrateSecretsToSafeStorage,
  rollbackSecretsToSettings,
  loadDecryptedSecrets,
  hydrateSettingsInMemory,
} = require('../src/core/secrets-store');

// Deterministic mock of Electron safeStorage (AES-256-GCM in memory)
function createMockSafeStorage({ available = true, corruptDecrypt = false } = {}) {
  const key = crypto.randomBytes(32);
  return {
    isEncryptionAvailable: () => available,
    encryptString: (str) => {
      const iv = crypto.randomBytes(12);
      const c = crypto.createCipheriv('aes-256-gcm', key, iv);
      const enc = Buffer.concat([c.update(str, 'utf8'), c.final()]);
      const tag = c.getAuthTag();
      return Buffer.concat([iv, tag, enc]);
    },
    decryptString: (buf) => {
      if (corruptDecrypt) return 'CORRUPTED';
      const iv = buf.subarray(0, 12);
      const tag = buf.subarray(12, 28);
      const enc = buf.subarray(28);
      const d = crypto.createDecipheriv('aes-256-gcm', key, iv);
      d.setAuthTag(tag);
      return Buffer.concat([d.update(enc), d.final()]).toString('utf8');
    },
  };
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shema-p4-2-'));
try {
  const settingsPath = path.join(tmpDir, 'settings.json');
  const secretsPath = path.join(tmpDir, 'secrets.enc.json');
  const original = {
    theme: 'glass',
    language: 'ar',
    email: { enabled: true, user: 'demo@example.com', pass: 'FAKE_EMAIL_PASS_123' },
    classroom: { enabled: true, clientSecret: 'FAKE_CR_SECRET', accessToken: 'FAKE_CR_ACCESS', refreshToken: 'FAKE_CR_REFRESH' },
    whatsapp: { enabled: false, apiKey: 'FAKE_WA_KEY_456' },
    atlas: { aiEnabled: false, apiKey: 'FAKE_GEMINI_KEY_789' },
  };
  fs.writeFileSync(settingsPath, JSON.stringify(original, null, 2), 'utf8');

  // 1. Unavailable safeStorage: skips cleanly, never blanks plaintext
  const unavail = migrateSecretsToSafeStorage({
    settingsPath,
    secretsPath,
    safeStorage: createMockSafeStorage({ available: false }),
  });
  assert.strictEqual(unavail.ok, false);
  assert.strictEqual(unavail.skipped, true);
  assert.strictEqual(JSON.parse(fs.readFileSync(settingsPath, 'utf8')).email.pass, 'FAKE_EMAIL_PASS_123');

  // 2. Round-trip verification failure leaves settings.json completely untouched
  const badVerify = migrateSecretsToSafeStorage({
    settingsPath,
    secretsPath,
    safeStorage: createMockSafeStorage({ corruptDecrypt: true }),
  });
  assert.strictEqual(badVerify.ok, false);
  assert.strictEqual(JSON.parse(fs.readFileSync(settingsPath, 'utf8')).email.pass, 'FAKE_EMAIL_PASS_123');
  fs.rmSync(secretsPath, { force: true });

  // 3. Migrate -> verify disk blanked -> verify hydrated in-memory read
  const safeStorage = createMockSafeStorage();
  const m1 = migrateSecretsToSafeStorage({ settingsPath, secretsPath, safeStorage });
  assert.strictEqual(m1.ok, true);
  assert.strictEqual(m1.migratedKeys.length, 6);
  const diskAfter = JSON.parse(fs.readFileSync(settingsPath, 'utf8'));
  assert.strictEqual(diskAfter.email.pass, '', 'email.pass must be blanked on disk');
  assert.strictEqual(diskAfter.classroom.refreshToken, '', 'refreshToken must be blanked on disk');
  assert.strictEqual(diskAfter.atlas.apiKey, '', 'atlas.apiKey must be blanked on disk');
  assert.strictEqual(diskAfter.secretsVersion, 1);

  const rawEnc = fs.readFileSync(secretsPath, 'utf8');
  assert.ok(!rawEnc.includes('FAKE_EMAIL_PASS_123'), 'secrets.enc.json must not contain plaintext');

  // Hydrate into memory works
  const decrypted = loadDecryptedSecrets({ secretsPath, safeStorage });
  const hydrated = hydrateSettingsInMemory(structuredClone(diskAfter), decrypted);
  assert.strictEqual(hydrated.email.pass, 'FAKE_EMAIL_PASS_123');
  assert.strictEqual(hydrated.atlas.apiKey, 'FAKE_GEMINI_KEY_789');

  // 4. Second run of migration is a pure no-op (idempotent)
  const m2 = migrateSecretsToSafeStorage({ settingsPath, secretsPath, safeStorage });
  assert.strictEqual(m2.ok, true);
  assert.strictEqual(m2.skipped, true);
  assert.strictEqual(m2.migratedKeys.length, 0);

  // 5. Rule #2: Rollback restores settings.json so OLD Store code reads every secret directly!
  const rb = rollbackSecretsToSettings({ settingsPath, secretsPath, safeStorage });
  assert.strictEqual(rb.ok, true);
  assert.strictEqual(rb.restoredKeys.length, 6);
  assert.ok(fs.existsSync(secretsPath), 'rollback must NEVER delete secrets.enc.json');
  const oldCodeStore = new Store(settingsPath, {});
  assert.strictEqual(oldCodeStore.get('email').pass, 'FAKE_EMAIL_PASS_123');
  assert.strictEqual(oldCodeStore.get('classroom').clientSecret, 'FAKE_CR_SECRET');
  assert.strictEqual(oldCodeStore.get('classroom').accessToken, 'FAKE_CR_ACCESS');
  assert.strictEqual(oldCodeStore.get('classroom').refreshToken, 'FAKE_CR_REFRESH');
  assert.strictEqual(oldCodeStore.get('whatsapp').apiKey, 'FAKE_WA_KEY_456');
  assert.strictEqual(oldCodeStore.get('atlas').apiKey, 'FAKE_GEMINI_KEY_789');
  assert.strictEqual('secretsVersion' in oldCodeStore.data, false);

  // 6. Simulated crash after writing secrets.enc.json (plaintext still in settings.json): re-run completes cleanly
  const m3 = migrateSecretsToSafeStorage({ settingsPath, secretsPath, safeStorage });
  assert.strictEqual(m3.ok, true);
  assert.strictEqual(m3.migratedKeys.length, 6);
  assert.strictEqual(JSON.parse(fs.readFileSync(settingsPath, 'utf8')).email.pass, '');

  console.log('PASS test-p4-2-secrets-migration');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
