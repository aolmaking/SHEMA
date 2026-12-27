'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

// 1. shell.js exposes accessible non-blocking dialog helpers with ARIA & focus restoration
const shellSrc = fs.readFileSync(path.join(root, 'windows/js/shell.js'), 'utf8');
assert.ok(shellSrc.includes("role: 'dialog'"), 'shell.js dialogs must declare role="dialog"');
assert.ok(shellSrc.includes("'aria-modal': 'true'"), 'shell.js dialogs must declare aria-modal="true"');
assert.ok(shellSrc.includes("'aria-labelledby': titleId"), 'shell.js dialogs must label dialog titles');
assert.ok(shellSrc.includes('prevFocus.focus()'), 'shell.js dialogs must restore focus on close');
assert.ok(shellSrc.includes("role: opts.kind === 'error' ? 'alert' : 'status'"), 'UI.notice must expose live status/alert role');
assert.ok(shellSrc.includes('confirmDialog:'), 'window.UI must export confirmDialog');
assert.ok(shellSrc.includes('notice,'), 'window.UI must export notice');
assert.ok(shellSrc.includes('promptDialog,'), 'window.UI must export promptDialog');

// 2. Migrated files contain zero blocking confirm/alert/prompt calls
for (const rel of ['windows/js/email-view.js', 'windows/js/email.js', 'windows/js/event.js', 'windows/js/atlas-dashboard.js']) {
  const src = fs.readFileSync(path.join(root, rel), 'utf8');
  assert.ok(!/(?<![.\w])(alert|confirm|prompt)\(/.test(src), `${rel} must not use blocking alert/confirm/prompt`);
}

console.log('PASS test-p6-6-dialogs-a11y');
