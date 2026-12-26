'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Store } = require('../src/core/store');
const { HabitsManager } = require('../src/core/habits');
const { AtlasEngine } = require('../src/core/atlas/atlas-engine');
const { AtlasStore } = require('../src/core/atlas/atlas-store');
const { buildMiroContextPayload } = require('../src/core/atlas/atlas-ai');
const paths = require('../src/core/paths');

const root = path.join(__dirname, '..');
const tmpHabits = path.join(os.tmpdir(), `shema-p5-4-h-${process.pid}-${Date.now()}.json`);
const tmpAtlas = path.join(os.tmpdir(), `shema-p5-4-a-${process.pid}-${Date.now()}.json`);

try {
  // 1. Real HabitsManager API in buildMiroContextPayload (getHabits + getAllLogs)
  const hStore = new Store(tmpHabits, { habits: [], logs: {} });
  const hm = new HabitsManager(hStore, () => ({}));
  const h = hm.saveHabit({ title: 'Evening Reading', type: 'boolean', frequency: 'daily' });
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  hm.saveHabitStatus(todayStr, h.id, 'done', 1, '', true);
  const ctx = buildMiroContextPayload({}, hm, 'en');
  const expectedTotal = hm.getHabits(false).length;
  assert.strictEqual(ctx.habits.today.total, expectedTotal, `buildMiroContextPayload must read real getHabits(), got total=${ctx.habits.today.total}`);
  assert.strictEqual(ctx.habits.today.completedCount, 1, `buildMiroContextPayload must read real getAllLogs(), got completed=${ctx.habits.today.completedCount}`);

  // 2. deleteHabit emits habit-deleted
  let deletedId = null;
  hm.on('habit-deleted', ({ habitId }) => { deletedId = habitId; });
  hm.deleteHabit(h.id);
  assert.strictEqual(deletedId, h.id, 'HabitsManager.deleteHabit must emit habit-deleted');

  // 3. Skills become obtainable (microStepsCount tracked from HABIT_MICRO_STEP events)
  const engine = new AtlasEngine({ storePath: tmpAtlas, getSettings: () => ({}) });
  engine.bridgeHabitsManager(hm);
  const h2 = hm.saveHabit({ title: 'Walk', type: 'boolean', frequency: 'daily' });
  for (let i = 1; i <= 3; i++) {
    hm.saveHabitStatus(`2026-12-0${i}`, h2.id, 'done', 1, '', true);
  }
  const state = engine.getDashboardState('en');
  const microSkill = (state.astrolabe?.skills || []).find((s) => s.id === 'SKL-ADAP-01');
  assert.ok(microSkill, 'Expected SKL-ADAP-01 in astrolabe skills');
  assert.strictEqual(microSkill.isUnlocked, true, `SKL-ADAP-01 should unlock after 3 micro-steps, current=${microSkill.requirement?.current}`);

  // 4. AtlasStore default filename matches paths.atlas (atlas.json)
  const defaultStore = new AtlasStore();
  assert.strictEqual(path.basename(defaultStore.store.file), path.basename(paths.atlas),
    `AtlasStore default file must be ${path.basename(paths.atlas)}, got ${path.basename(defaultStore.store.file)}`);

  // 5. AtlasEngine passes contextPayload to Gemini calls
  const engSrc = fs.readFileSync(path.join(root, 'src/core/atlas/atlas-engine.js'), 'utf8');
  assert.ok(/\bcontextPayload[,:]/.test(engSrc), 'atlas-engine.js must pass contextPayload to Gemini AI calls');
  assert.ok(!engSrc.includes('getAllHabits'), 'atlas-engine.js must not call non-existent getAllHabits');

  // 6. No duplicate DOM IDs in windows/habits-dashboard.html
  const html = fs.readFileSync(path.join(root, 'windows/habits-dashboard.html'), 'utf8');
  const ids = {};
  for (const m of html.matchAll(/\bid="([^"]+)"/g)) {
    ids[m[1]] = (ids[m[1]] || 0) + 1;
  }
  const dups = Object.entries(ids).filter(([, c]) => c > 1);
  assert.deepStrictEqual(dups, [], `Duplicate DOM IDs found in habits-dashboard.html: ${JSON.stringify(dups)}`);

  // 7. atlas-enemies.js left untouched on disk (D3)
  assert.ok(fs.existsSync(path.join(root, 'src/core/atlas/atlas-enemies.js')), 'atlas-enemies.js must stay on disk per D3');

  console.log('PASS test-p5-4-atlas-fixes');
} finally {
  fs.rmSync(tmpHabits, { force: true });
  fs.rmSync(tmpAtlas, { force: true });
}
