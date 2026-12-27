'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Store } = require('../src/core/store');
const { HabitsManager } = require('../src/core/habits');
const { ClassroomEngine } = require('../src/core/classroom');

const root = path.join(__dirname, '..');

// 1. P3.11: habits-dashboard.js escapes habitName / hName / routine and validates hex color
const hdSrc = fs.readFileSync(path.join(root, 'windows/js/habits-dashboard.js'), 'utf8');
assert.ok(hdSrc.includes('window.UI.esc(habitName ||'), 'weekly habit row must escape habitName');
assert.ok(hdSrc.includes('window.UI.esc(hName ||'), 'compact habit row must escape hName');

// 2. P5.2 + M1 + M7 in main.js
const mainSrc = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
assert.ok(!mainSrc.includes('ahmed.120230011@ejust.edu.eg'), 'M7: personal email example removed from main.js');
assert.ok(mainSrc.includes('modeLabels[snap.mode]') && mainSrc.includes("focus: 'جلسة تركيز'"), 'P5.2: peek modeLabels uses focus key');
assert.ok(mainSrc.includes('webRequest.onHeadersReceived'), 'M1: HTTP-level CSP response header hook registered');

// 3. P5.3 + M5: undo reverses stats/mana, boss/HP removed while habit data stays intact
const tmpHabits = path.join(os.tmpdir(), `shema-cleanup-${process.pid}-${Date.now()}.json`);
try {
  const store = new Store(tmpHabits, { habits: [], logs: {} });
  const hm = new HabitsManager(store, () => ({}));
  const h = hm.saveHabit({ title: 'Study', type: 'boolean', category: 'learning', difficulty: 'medium', frequency: 'daily' });
  const g0 = hm.getGamification();
  assert.strictEqual(g0.boss, null, 'M5: boss system removed');
  assert.strictEqual(g0.hp, null, 'M5: HP system removed');
  assert.strictEqual(hm.getBoss(), null, 'M5: getBoss returns null');
  assert.strictEqual(hm.attackBoss(50).removed, true, 'M5: attackBoss is disabled no-op');
  assert.strictEqual(hm.modifyHp(-20).removed, true, 'M5: modifyHp is disabled no-op');

  hm.saveHabitStatus('2026-12-26', h.id, 'done', 1);
  const gDone = hm.getGamification();
  assert.ok(gDone.stats.int > g0.stats.int, 'done increments stat');
  assert.ok(gDone.mana > g0.mana, 'done increments mana');

  hm.saveHabitStatus('2026-12-26', h.id, 'none', 0);
  const gUndo = hm.getGamification();
  assert.strictEqual(gUndo.xp, g0.xp, 'undo restores exact XP');
  assert.strictEqual(gUndo.coins, g0.coins, 'undo restores exact coins');
  assert.strictEqual(gUndo.stats.int, g0.stats.int, 'undo restores exact stats');
  assert.strictEqual(gUndo.mana, g0.mana, 'undo restores exact mana');
  assert.ok(hm.getHabits(false).some((x) => x.id === h.id), 'M5: habit data preserved');
} finally {
  fs.rmSync(tmpHabits, { force: true });
}

// 4. P5.7: classroom.js line 631 uses != null instead of !== undefined
const crSrc = fs.readFileSync(path.join(root, 'src/core/classroom.js'), 'utf8');
assert.ok(!/assignedGrade\s*!==\s*undefined|draftGrade\s*!==\s*undefined/.test(crSrc), 'classroom.js must never treat null grade as submitted');

// 5. P5.9: quran/selector.js hijriDate uses local timezone (no hardcoded timeZone: 'UTC')
const selSrc = fs.readFileSync(path.join(root, 'src/quran/selector.js'), 'utf8');
assert.ok(!/timeZone:\s*'UTC'/.test(selSrc), 'quran/selector.js hijriDate must use local timezone');

// 6. P5.10: photo.js persists droppedVirtualImage via localStorage
const photoSrc = fs.readFileSync(path.join(root, 'windows/js/photo.js'), 'utf8');
assert.ok(photoSrc.includes('DROPPED_IMG_STORAGE_KEY') && photoSrc.includes('localStorage.setItem'), 'photo.js must persist droppedVirtualImage');

// 7. M2: pomodoro.js calls unref() on timer
const pomoSrc = fs.readFileSync(path.join(root, 'src/core/pomodoro.js'), 'utf8');
assert.ok(pomoSrc.includes('if (this.timer.unref) this.timer.unref();'), 'pomodoro.js timer must call unref()');

// 8. M4: autostart.js handles darwin LaunchAgents instead of Windows Startup folder
const autoSrc = fs.readFileSync(path.join(root, 'src/core/autostart.js'), 'utf8');
assert.ok(autoSrc.includes("process.platform === 'darwin'") && autoSrc.includes('LaunchAgents'), 'autostart.js must handle macOS LaunchAgents');

console.log('PASS test-p7-cleanup');
