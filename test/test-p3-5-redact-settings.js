'use strict';

const assert = require('assert');
const { redactSettings, mergeSectionPreservingSecrets } = require('../src/core/redact-settings');

const raw = {
  theme: 'glass',
  email: { host: 'imap.example.com', user: 'u@example.com', pass: 'HARMLESS_TEST_PASS_1' },
  classroom: {
    clientId: 'cid',
    clientSecret: 'HARMLESS_TEST_SECRET_2',
    accessToken: 'HARMLESS_TEST_TOKEN_3',
    refreshToken: 'HARMLESS_TEST_REFRESH_4',
  },
  whatsapp: { provider: 'openwa', apiKey: '' },
  atlas: { aiEnabled: true, apiKey: 'HARMLESS_TEST_GEMINI_5' },
};

const pub = redactSettings(raw);
const pubJson = JSON.stringify(pub);

// 1. No secret values survive in publicSettings()
for (const tok of ['HARMLESS_TEST_PASS_1', 'HARMLESS_TEST_SECRET_2', 'HARMLESS_TEST_TOKEN_3', 'HARMLESS_TEST_REFRESH_4', 'HARMLESS_TEST_GEMINI_5']) {
  assert.ok(!pubJson.includes(tok), `Leaked secret token in publicSettings: ${tok}`);
}

// 2. Boolean "has*" flags accurately reflect presence
assert.strictEqual(pub.email.hasPass, true);
assert.strictEqual(pub.classroom.hasClientSecret, true);
assert.strictEqual(pub.classroom.hasAccessToken, true);
assert.strictEqual(pub.classroom.hasRefreshToken, true);
assert.strictEqual(pub.whatsapp.hasApiKey, false);
assert.strictEqual(pub.atlas.hasApiKey, true);

// 3. Original store object was NOT mutated
assert.strictEqual(raw.email.pass, 'HARMLESS_TEST_PASS_1');

// 4. Blank incoming value preserves existing secret; explicit null clears it; new value updates it
const kept = mergeSectionPreservingSecrets('email', raw.email, { pass: '', hasPass: true, host: 'imap2.example.com' });
assert.strictEqual(kept.pass, 'HARMLESS_TEST_PASS_1');
assert.strictEqual(kept.host, 'imap2.example.com');
assert.strictEqual('hasPass' in kept, false);

const cleared = mergeSectionPreservingSecrets('email', raw.email, { pass: null });
assert.strictEqual(cleared.pass, '');

const updated = mergeSectionPreservingSecrets('email', raw.email, { pass: 'NEW_VAL' });
assert.strictEqual(updated.pass, 'NEW_VAL');

console.log('PASS test-p3-5-redact-settings');
