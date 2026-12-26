'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const geo = require('../src/core/geometry');
const { ATLAS_EVENT_TYPES } = require('../src/core/atlas/atlas-constants');
const { AtlasEngine } = require('../src/core/atlas/atlas-engine');

// 1. main.js must have top-level require('os') before backup:export-archive calls os.homedir()
const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
const hasTopLevelOs = /^const os = require\('os'\);/m.test(mainSrc);
assert.ok(hasTopLevelOs, 'main.js must require("os") at top level so backup:export-archive does not throw ReferenceError');

// 2. geo.snapToDesktopGrid with avoidCollisions: true must not crash with TypeError when grid is saturated
const area = { x: 0, y: 0, width: 200, height: 200 };
const saturated = [];
for (let x = 0; x < 200; x += 40) {
  for (let y = 0; y < 200; y += 40) {
    saturated.push({ x, y, width: 56, height: 56 });
  }
}
const snapped = geo.snapToDesktopGrid({ x: 16, y: 16, width: 56, height: 56 }, area, saturated, {
  cellW: 68,
  cellH: 68,
  marginX: 16,
  marginY: 16,
  iconW: 56,
  iconH: 56,
  avoidCollisions: true,
});
assert.ok(Number.isFinite(snapped.x) && Number.isFinite(snapped.y), 'snapToDesktopGrid must return finite coordinates');

// 3. AtlasEngine exemption bridge must emit ATLAS_EVENT_TYPES.HABIT_EXEMPTED (not undefined EXEMPTION_RECORDED)
const tmpAtlas = path.join(os.tmpdir(), `shema-p5-1-${process.pid}-${Date.now()}.json`);
try {
  const engine = new AtlasEngine({ storePath: tmpAtlas, getSettings: () => ({}) });
  const received = [];
  engine.on('atlas:exemption-recorded', (ev) => received.push(ev));
  const { EventEmitter } = require('events');
  const fakeHabits = new EventEmitter();
  engine.bridgeHabitsManager(fakeHabits);
  fakeHabits.emit('log-changed', { habitId: 'h1', dateStr: '2026-12-26', status: 'skip', reason: 'rest' });
  assert.strictEqual(ATLAS_EVENT_TYPES.EXEMPTION_RECORDED, undefined);
  assert.strictEqual(ATLAS_EVENT_TYPES.HABIT_EXEMPTED, 'HABIT_EXEMPTED');
  assert.strictEqual(received.length, 1, 'atlas:exemption-recorded must fire for skipped/exempted habit');
} finally {
  fs.rmSync(tmpAtlas, { force: true });
}

console.log('PASS test-p5-1-runtime-crashes');
