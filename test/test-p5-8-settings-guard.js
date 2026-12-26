'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { sanitizeSettingsPatch, ALLOWED_SETTINGS_KEYS } = require('../src/core/ipc-guard');

// 1. Explicit allowlist rejects unknown keys, protected keys, and invalid types
assert.ok(ALLOWED_SETTINGS_KEYS instanceof Set, 'ipc-guard must export ALLOWED_SETTINGS_KEYS Set');
const cleaned = sanitizeSettingsPatch({
  theme: 'glass',
  evilInjectedKey: 'pwned',
  widgets: { clock: { visible: false } },
  folders: {},
  __proto__: { polluted: true },
  quranIntervalHours: 9999, // out of safe range -> dropped or clamped
  alwaysOnTop: 'yes-string', // wrong type -> dropped
  email: 'not-an-object', // wrong type -> dropped
});
assert.strictEqual(cleaned.theme, 'glass');
assert.strictEqual('evilInjectedKey' in cleaned, false, 'Unknown key must be dropped by allowlist');
assert.strictEqual('widgets' in cleaned, false, 'Protected key widgets must be dropped');
assert.strictEqual('folders' in cleaned, false, 'Protected key folders must be dropped');
assert.strictEqual('alwaysOnTop' in cleaned, false, 'Non-boolean alwaysOnTop must be rejected');
assert.strictEqual('email' in cleaned, false, 'Non-object email must be rejected');

// 2. main.js never forcibly sets clean.email.enabled = true and checks email.enabled in syncWidgetServices()
const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
assert.ok(!/clean\.email\.enabled\s*=\s*true/.test(mainSrc), 'settings:set must never forcibly re-enable email');
const syncMatch = mainSrc.match(/function syncWidgetServices\(\) \{[\s\S]{0,600}/);
assert.ok(syncMatch, 'syncWidgetServices must exist');
assert.ok(syncMatch[0].includes('email?.enabled'), 'syncWidgetServices must check settings.data?.email?.enabled');

console.log('PASS test-p5-8-settings-guard');
