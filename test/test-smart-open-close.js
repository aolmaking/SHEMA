'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const geo = require('../src/core/geometry');

const ROOT = path.resolve(__dirname, '..');
const AREA = { x: 0, y: 0, width: 1280, height: 720 };

// 1. Strict validators block corrupted iconBounds / prevNormalBounds
assert.strictEqual(typeof geo.isIconBounds, 'function', 'geo.isIconBounds must be exported');
assert.strictEqual(typeof geo.isNormalBounds, 'function', 'geo.isNormalBounds must be exported');
assert.strictEqual(geo.isIconBounds({ x: 991, y: 16, width: 56, height: 56 }), true);
assert.strictEqual(geo.isIconBounds({ x: 916, y: 316, width: 264, height: 386 }), false, 'corrupted todo iconBounds must be rejected');
assert.strictEqual(geo.isIconBounds({ x: 991, y: 166, width: 276, height: 160 }), false, 'corrupted email iconBounds must be rejected');
assert.strictEqual(geo.isNormalBounds({ x: 996, y: 0, width: 284, height: 166 }), true);
assert.strictEqual(geo.isNormalBounds({ x: 991, y: 16, width: 56, height: 56 }), false, 'icon bounds must not be stored as prevNormalBounds');

// 2. Touching / snugly stacked real layout (quran y:0..166, email y:169..337, todo y:334..720)
//    must NOT jump sideways or away from the screen edge when reopened!
const quranHome = { x: 996, y: 0, width: 284, height: 166 };
const emailHome = { x: 998, y: 169, width: 282, height: 168 };
const todoHome = { x: 1016, y: 334, width: 264, height: 386 };

assert.strictEqual(geo.hasSignificantOverlap(quranHome, emailHome, 4), false, '3px gap must not count as overlap');
assert.strictEqual(geo.hasSignificantOverlap(emailHome, todoHome, 4), false, '3px edge graze must be tolerated on restore');
assert.strictEqual(geo.hasSignificantOverlap(quranHome, { x: 1000, y: 20, width: 280, height: 160 }, 4), true, 'deep overlap must count');

// Reopening quran from its icon near the top-right must restore EXACT saved home (y=0, right=1280)
const quranIcon = { x: 991, y: 16, width: 56, height: 56 };
const expandTarget = geo.resolveExpandTarget(quranIcon, quranHome, [284, 166], AREA);
assert.deepStrictEqual(expandTarget, quranHome, 'Reopening near saved home must restore exact prevNormalBounds with zero jump');

// Reopening quran with respectOverlap=true against snugly stacked email & todo must NOT kick quran sideways!
const resolvedQuran = geo.resolveSmartOpenBounds(expandTarget, AREA, [emailHome, todoHome], {
  respectOverlap: true,
  gap: 4,
  touchTolerance: 4,
});
assert.deepStrictEqual(resolvedQuran, quranHome, 'Snugly stacked neighbors must not eject quran into another column');

// Reopening email with respectOverlap=true against quran & todo (3px graze) must stay put!
const resolvedEmail = geo.resolveSmartOpenBounds(emailHome, AREA, [quranHome, todoHome], {
  respectOverlap: true,
  gap: 4,
  touchTolerance: 4,
});
assert.deepStrictEqual(resolvedEmail, emailHome, '3px edge graze on restore must stay put instead of jumping across screen');

// True deep overlap when respectOverlap=true MUST resolve cleanly with minimal displacement
const colliding = { x: 1000, y: 350, width: 264, height: 200 };
const resolvedCollide = geo.resolveSmartOpenBounds(colliding, AREA, [todoHome], {
  respectOverlap: true,
  gap: 4,
  touchTolerance: 4,
});
assert.strictEqual(geo.hasSignificantOverlap(resolvedCollide, todoHome, 0), false, 'Real overlap must be resolved');

// Dragged icon (> 140px away from old home) must expand anchored at its NEW area (edgeMargin = 0)
const movedIcon = { x: 16, y: 16, width: 56, height: 56 };
const expandMoved = geo.resolveExpandTarget(movedIcon, quranHome, [284, 166], AREA);
assert.strictEqual(expandMoved.x, 16, 'Moved icon on left half expands anchored at its new x');
assert.strictEqual(expandMoved.y, 16, 'Moved icon expands anchored at its new y');
assert.strictEqual(expandMoved.width, 284);
assert.strictEqual(expandMoved.height, 166);

// 3. Minimizing a widget with corrupted iconBounds must ignore corrupted bounds & stay on its own edge side!
const minEmail = geo.resolveSmartMinimizeBounds(
  emailHome,
  { x: 991, y: 166, width: 276, height: 160 }, // corrupted!
  AREA,
  [],
  { snapEnabled: false, iconSize: 56 }
);
assert.strictEqual(minEmail.width, 56);
assert.strictEqual(minEmail.height, 56);
assert.strictEqual(minEmail.x, emailHome.x + emailHome.width - 56, 'Right-edge widget minimizes into right-edge column');
assert.strictEqual(minEmail.y, emailHome.y, 'Minimize keeps widget top y when free placement');

const minTodo = geo.resolveSmartMinimizeBounds(
  todoHome,
  { x: 916, y: 316, width: 264, height: 386 }, // corrupted!
  AREA,
  [],
  { snapEnabled: false, iconSize: 56 }
);
assert.strictEqual(minTodo.width, 56);
assert.strictEqual(minTodo.height, 56);
assert.strictEqual(minTodo.x, todoHome.x + todoHome.width - 56, 'Todo minimizes into right-edge column instead of jumping 100px left');
assert.strictEqual(minTodo.y, todoHome.y);

// Minimizing with valid saved iconBounds returns directly to that icon slot
const minQuran = geo.resolveSmartMinimizeBounds(
  quranHome,
  quranIcon,
  AREA,
  [],
  { snapEnabled: false, iconSize: 56 }
);
assert.deepStrictEqual(minQuran, quranIcon, 'Valid saved iconBounds must be reused cleanly');

// Minimizing with snapEnabled respects grid AND ignores nearby open widgets (only checks mini icon collisions)
const minSnapped = geo.resolveSmartMinimizeBounds(
  emailHome,
  null,
  AREA,
  [todoHome, quranHome],
  { snapEnabled: true, grid: { cellW: 68, cellH: 68, marginX: 16, marginY: 16, iconW: 56, iconH: 56 }, iconSize: 56 }
);
assert.strictEqual(minSnapped.width, 56);
assert.strictEqual(minSnapped.height, 56);
assert(minSnapped.x >= 980, `Open neighbors must not kick minimized right-edge icon far left (got x=${minSnapped.x})`);

// 4. main.js invariants: atomic transition, bounds validation in patchWidget, setBounds BEFORE setMaximumSize on minimize
const mainSrc = fs.readFileSync(path.join(ROOT, 'main.js'), 'utf8');
assert(mainSrc.includes('function runAtomicBoundsTransition('), 'main.js must define runAtomicBoundsTransition');
assert(mainSrc.includes('win._inModeTransition'), 'main.js persist() must skip during _inModeTransition');
assert(mainSrc.includes('geo.isIconBounds('), 'main.js must validate iconBounds strictly');
assert(mainSrc.includes('geo.isNormalBounds('), 'main.js must validate prevNormalBounds strictly');

const minBranch = mainSrc.slice(mainSrc.indexOf('SMART MINIMIZE'), mainSrc.indexOf('SMART MINIMIZE') + 2600);
const setBoundsIdx = minBranch.indexOf('win.setBounds(next)');
const setMaxIdx = minBranch.indexOf('win.setMaximumSize(90, 90)');
assert(setBoundsIdx > 0 && setMaxIdx > 0 && setBoundsIdx < setMaxIdx,
  'Minimize must call win.setBounds(next) BEFORE win.setMaximumSize(90, 90) so Windows never clamps/shrinks at the old position first');

// 5. shell.js must not prematurely mutate the full-size window DOM into a tiny icon before toggleMini runs
const shellSrc = fs.readFileSync(path.join(ROOT, 'windows', 'js', 'shell.js'), 'utf8');
const minClickMatch = shellSrc.match(/id:\s*'minimizeBtn'[\s\S]{0,700}/);
assert(minClickMatch, 'shell.js must define minimizeBtn');
assert(!/if\s*\(isMini\)\s*\{\s*prepareDOMForExpand\(\);\s*\}\s*else\s*\{\s*prepareDOMForMini\(\);\s*\}\s*if\s*\(window\.widgets\?\.win\?\.toggleMini\)/.test(minClickMatch[0]),
  'shell.js must let main.js trigger prepare-mini/expand during atomic transition instead of shrinking DOM prematurely');

console.log('PASS test-smart-open-close');
