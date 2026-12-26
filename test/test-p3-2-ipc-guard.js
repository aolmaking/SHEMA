'use strict';

const assert = require('assert');
const path = require('path');
const { pathToFileURL } = require('url');
const {
  getSenderPage,
  assertSenderPage,
  sanitizeSettingsPatch,
  isSafeExternalUrl,
} = require('../src/core/ipc-guard');

const winDir = path.resolve(__dirname, '..', 'windows');
const ev = (file) => ({
  senderFrame: { url: pathToFileURL(path.join(winDir, file)).href },
});

// 1. peek.html is BLOCKED from sensitive IPC channels
for (const [ch, allowed] of [
  ['email:openAttachment', ['email.html', 'email-view.html']],
  ['photo:get', ['photo.html', 'settings.html']],
  ['backup:export-archive', ['settings.html', 'habits-dashboard.html']],
  ['settings:reset', ['settings.html']],
  ['settings:set', ['settings.html', 'todo.html']],
]) {
  assert.throws(
    () => assertSenderPage(ev('peek.html'), allowed, ch, winDir),
    /IPC access denied/,
    `peek.html must be blocked from ${ch}`
  );
}

// 2. External or spoofed path URLs are ALWAYS blocked
for (const badUrl of [
  'https://evil.example/settings.html',
  'file:///C:/temp/settings.html',
  'javascript:alert(1)',
  '',
]) {
  const badEv = { senderFrame: { url: badUrl } };
  assert.strictEqual(getSenderPage(badEv, winDir), null, `Expected null for ${badUrl}`);
  assert.throws(() => assertSenderPage(badEv, ['settings.html'], 'settings:reset', winDir), /IPC access denied/);
}

// 3. Legitimate callers succeed
assert.strictEqual(assertSenderPage(ev('email-view.html'), ['email.html', 'email-view.html'], 'email:openAttachment', winDir), 'email-view.html');
assert.strictEqual(assertSenderPage(ev('settings.html'), ['settings.html'], 'settings:reset', winDir), 'settings.html');
assert.strictEqual(assertSenderPage(ev('photo.html'), ['photo.html', 'settings.html'], 'photo:get', winDir), 'photo.html');

// 4. sanitizeSettingsPatch strips protected keys & rejects non-objects
const sanitized = sanitizeSettingsPatch({
  theme: 'glass',
  widgets: { evil: true },
  folders: { evil: true },
  initialized: false,
  layoutVersion: 999,
});
assert.deepStrictEqual(sanitized, { theme: 'glass' });
assert.throws(() => sanitizeSettingsPatch(null), /expected plain object/);
assert.throws(() => sanitizeSettingsPatch(['a']), /expected plain object/);

// 5. isSafeExternalUrl blocks dangerous schemes
assert.strictEqual(isSafeExternalUrl('https://example.com'), true);
assert.strictEqual(isSafeExternalUrl('mailto:test@example.com'), true);
assert.strictEqual(isSafeExternalUrl('file:///C:/Windows/System32/cmd.exe'), false);
assert.strictEqual(isSafeExternalUrl('javascript:alert(1)'), false);
assert.strictEqual(isSafeExternalUrl('ms-msdt:/id PCWDiagnostic'), false);

console.log('PASS test-p3-2-ipc-guard');
