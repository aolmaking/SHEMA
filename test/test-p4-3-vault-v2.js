'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { SecurityVault } = require('../src/core/security-vault');

function createMockSafeStorage() {
  const key = crypto.randomBytes(32);
  return {
    isEncryptionAvailable: () => true,
    encryptString: (str) => {
      const iv = crypto.randomBytes(12);
      const c = crypto.createCipheriv('aes-256-gcm', key, iv);
      const enc = Buffer.concat([c.update(str, 'utf8'), c.final()]);
      return Buffer.concat([iv, c.getAuthTag(), enc]);
    },
    decryptString: (buf) => {
      const d = crypto.createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12));
      d.setAuthTag(buf.subarray(12, 28));
      return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString('utf8');
    },
  };
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shema-p4-3-'));
try {
  // 1. Legacy V1 snapshot encrypted without safeStorage
  const legacyVault = new SecurityVault();
  const v1Env = legacyVault.encrypt(JSON.stringify({ hello: 'legacy-v1' }));
  assert.strictEqual(v1Env.magic, 'SHEMA_VAULT_GCM_V1');

  // 2. Configure V2 safeStorage-backed vault
  const keyFilePath = path.join(tmpDir, 'vault.key.enc');
  const v2Vault = new SecurityVault();
  const mk = v2Vault.configureKeyStore({ keyFilePath, safeStorage: createMockSafeStorage() });
  assert.ok(Buffer.isBuffer(mk) && mk.length === 32, 'Master key must be 32 random bytes');
  assert.ok(fs.existsSync(keyFilePath), 'vault.key.enc must be created');

  // 3. New local snapshots use V2
  const v2Env = v2Vault.encrypt(JSON.stringify({ hello: 'new-v2' }));
  assert.strictEqual(v2Env.magic, 'SHEMA_VAULT_GCM_V2');
  assert.deepStrictEqual(JSON.parse(v2Vault.decrypt(v2Env)), { hello: 'new-v2' });

  // 4. V2 vault STILL decrypts legacy V1 snapshots seamlessly
  assert.deepStrictEqual(JSON.parse(v2Vault.decrypt(v1Env)), { hello: 'legacy-v1' });

  // 5. Password-protected user exports stay portable V1 (encrypted with user password)
  const expEnv = v2Vault.encrypt(JSON.stringify({ portable: true }), 'StrongUserPass!9');
  assert.strictEqual(expEnv.magic, 'SHEMA_VAULT_GCM_V1');
  assert.deepStrictEqual(JSON.parse(legacyVault.decrypt(expEnv, 'StrongUserPass!9')), { portable: true });

  // 6. Corrupt vault.key.enc is NOT overwritten
  fs.writeFileSync(keyFilePath, 'not-json-garbage', 'utf8');
  const v2Broken = new SecurityVault();
  const res = v2Broken.configureKeyStore({ keyFilePath, safeStorage: createMockSafeStorage() });
  assert.strictEqual(res, null);
  assert.strictEqual(fs.readFileSync(keyFilePath, 'utf8'), 'not-json-garbage', 'Corrupt vault.key.enc must NOT be overwritten');

  console.log('PASS test-p4-3-vault-v2');
} finally {
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
