'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');

// 1. No eager startup creation of peekWin
assert.ok(
  !/setTimeout\(\s*\(\)\s*=>\s*\{\s*try\s*\{\s*getOrCreatePeekWindow\(\)/.test(mainSrc),
  'peekWin must be created lazily, not eagerly 800ms after startup'
);

// 2. All BrowserWindow webPreferences must use backgroundThrottling: true
const matches = [...mainSrc.matchAll(/backgroundThrottling\s*:\s*(true|false)/g)];
assert.ok(matches.length >= 6, `Expected >= 6 BrowserWindow backgroundThrottling entries, got ${matches.length}`);
const disabled = matches.filter((m) => m[1] === 'false');
assert.strictEqual(disabled.length, 0, `Found ${disabled.length} window(s) with backgroundThrottling: false`);

// 3. startMarqueeMode handles lazy did-finish-load safely
const startMarquee = mainSrc.match(/function startMarqueeMode\([\s\S]*?\n\}/);
assert.ok(startMarquee && startMarquee[0].includes('did-finish-load'), 'startMarqueeMode must guard first-load IPC');

console.log(`PASS test-p2-9-lazy-helpers (windowsWithThrottlingTrue=${matches.length})`);
