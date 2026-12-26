'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const {
  sanitizeAttachmentName,
  isDangerousExtension,
  isSafeOpenExtension,
  resolveSafeAttachmentPath,
  decodeBoundedBase64,
} = require('../src/core/attachment-guard');

const baseDir = path.join(os.tmpdir(), 'shema-att-test');

// 1. Path traversal attempts are neutralized strictly inside baseDir
for (const bad of [
  '../../Startup/harmless.bat',
  '..\\..\\Windows\\Temp\\harmless.exe',
  '/etc/passwd',
  'C:\\Windows\\System32\\cmd.exe',
  'a\0b.pdf',
  '..',
  '.',
]) {
  const { safeName, target } = resolveSafeAttachmentPath(baseDir, bad);
  assert.ok(target.startsWith(path.resolve(baseDir) + path.sep), `Escaped baseDir for ${bad}: ${target}`);
  assert.ok(!safeName.includes('..') && !safeName.includes('/') && !safeName.includes('\\'), `Unsafe name kept: ${safeName}`);
}

// 2. Windows reserved device names neutralized
assert.ok(sanitizeAttachmentName('CON.txt').startsWith('_'));
assert.ok(sanitizeAttachmentName('NUL').startsWith('_'));

// 3. Dangerous extensions blocked from auto-open
for (const ext of ['a.exe', 'b.bat', 'c.ps1', 'd.lnk', 'e.vbs', 'f.scr', 'g.js', 'h.hta', 'i.msi']) {
  assert.strictEqual(isDangerousExtension(ext), true, `Should block ${ext}`);
  assert.strictEqual(isSafeOpenExtension(ext), false, `Should not allowlist ${ext}`);
}

// 4. Safe extensions permitted
assert.strictEqual(isDangerousExtension('report.pdf'), false);
assert.strictEqual(isSafeOpenExtension('report.pdf'), true);
assert.strictEqual(isSafeOpenExtension('photo.png'), true);
assert.strictEqual(isSafeOpenExtension('archive.zip'), false); // reveal-only, not auto-open

// 5. Oversized base64 rejected
assert.throws(() => decodeBoundedBase64(Buffer.alloc(2000).toString('base64'), 1000), /exceeds/);
assert.strictEqual(decodeBoundedBase64(Buffer.from('hello').toString('base64'), 1000).toString(), 'hello');

// 6. main.js uses uid+index lookup (ignores caller base64/filename)
const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
const openHandler = mainSrc.match(/ipcMain\.handle\('email:openAttachment'[\s\S]*?\n  \}\);/);
assert.ok(openHandler, 'Expected email:openAttachment handler');
assert.ok(openHandler[0].includes('lookupEmailAttachment(req)'), 'openAttachment must look up by uid+index');
assert.ok(openHandler[0].includes('isDangerousExtension'), 'openAttachment must block dangerous extensions');
assert.ok(openHandler[0].includes('showItemInFolder'), 'openAttachment must reveal non-allowlisted types instead of running');

console.log('PASS test-p3-3-attachment-guard');
