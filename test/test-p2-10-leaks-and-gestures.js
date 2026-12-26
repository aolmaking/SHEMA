'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const mainSrc = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const shellSrc = fs.readFileSync(path.join(root, 'windows/js/shell.js'), 'utf8');

// 1. Execute real cleanupGestureForSender from main.js behaviorally
const fnMatch = mainSrc.match(/function cleanupGestureForSender\(senderId\) \{[\s\S]*?\n\}/);
assert.ok(fnMatch, 'Expected cleanupGestureForSender in main.js');
let cleared = 0;
let cancelledToolbar = 0;
const gestures = new Map();
gestures.set(77, {
  kind: 'drag',
  hoverTimer: { id: 1 },
});
gestures.set(88, {
  kind: 'groupDrag',
  hoverTimer: null,
});

const ctx = {
  gestures,
  clearTimeout: () => { cleared++; },
  _groupToolbarCoalescer: { cancel: () => { cancelledToolbar++; } },
};
vm.createContext(ctx);
vm.runInContext(fnMatch[0], ctx);

assert.strictEqual(ctx.cleanupGestureForSender(77), true);
assert.strictEqual(gestures.has(77), false);
assert.strictEqual(cleared, 1);
assert.strictEqual(ctx.cleanupGestureForSender(88), true);
assert.strictEqual(gestures.has(88), false);
assert.strictEqual(cancelledToolbar, 1);
assert.strictEqual(ctx.cleanupGestureForSender(999), false);

// 2. Verify shell.js unsubscribes previous onSelectionChanged before re-subscribing
assert.ok(shellSrc.includes('window.__unsubSelectionChanged'), 'shell.js must dedupe onSelectionChanged listener');

// 3. Verify main.js hooks cleanupGestureForSender on webContents destroyed & window closed
assert.ok(mainSrc.includes("contents.once('destroyed', () => cleanupGestureForSender(wcId))"), 'main.js must clean gestures on webContents destroyed');

console.log('PASS test-p2-10-leaks-and-gestures');
