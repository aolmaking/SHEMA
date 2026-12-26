'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Store } = require('../src/core/store');
const { HabitsManager } = require('../src/core/habits');

const tmpFile = path.join(os.tmpdir(), `shema-p5-3-${process.pid}-${Date.now()}.json`);
const store = new Store(tmpFile, { habits: [], logs: {} });
const hm = new HabitsManager(store, () => ({}));

try {
  const habit = hm.saveHabit({
    title: 'Daily Reading',
    type: 'boolean',
    difficulty: 'hard',
    frequency: 'daily',
  });
  const id = habit.id;

  // 1. Strict calendar streak: Mon done, Tue done, Wed missed (unlogged), Thu done => current=1, longest=2
  const logs = store.get('logs', {});
  logs['2026-12-21'] = { habits: { [id]: { status: 'done', value: 1 } } };
  logs['2026-12-22'] = { habits: { [id]: { status: 'done', value: 1 } } };
  // 2026-12-23 intentionally missing!
  logs['2026-12-24'] = { habits: { [id]: { status: 'done', value: 1 } } };
  store.set('logs', logs);

  const s1 = hm.calculateStreak(id, '2026-12-24');
  assert.strictEqual(s1.current, 1, `Expected current=1 after missed day, got ${s1.current}`);
  assert.strictEqual(s1.longest, 2, `Expected longest=2, got ${s1.longest}`);

  // Skip preserves streak without breaking
  logs['2026-12-25'] = { habits: { [id]: { status: 'skip', value: 0 } } };
  logs['2026-12-26'] = { habits: { [id]: { status: 'done', value: 1 } } };
  store.set('logs', logs);
  const sSkip = hm.calculateStreak(id, '2026-12-26');
  assert.strictEqual(sSkip.current, 2, `Expected skip to preserve streak (current=2), got ${sSkip.current}`);

  // If today is not logged yet, yesterday's streak stays alive
  const sTodayPending = hm.calculateStreak(id, '2026-12-27');
  assert.strictEqual(sTodayPending.current, 2, `Expected unlogged today to keep yesterday streak alive (2), got ${sTodayPending.current}`);

  // Two unlogged days after 2026-12-26 => streak breaks to 0 on 2026-12-28
  const sBroken = hm.calculateStreak(id, '2026-12-28');
  assert.strictEqual(sBroken.current, 0, `Expected broken streak current=0 on 2026-12-28, got ${sBroken.current}`);
  assert.strictEqual(sBroken.longest, 2, `Expected longest=2 preserved, got ${sBroken.longest}`);

  // 2. Exact undo ledger: changing habit difficulty between check & uncheck must reverse exact awarded XP/coins
  const gBefore = hm.getGamification();
  const xpBefore = gBefore.xp;
  const coinsBefore = gBefore.coins;
  const dateUndo = '2026-12-20';
  hm.saveHabitStatus(dateUndo, id, 'done', 1);
  // Mutate difficulty from hard -> easy before undoing!
  hm.saveHabit({ id, difficulty: 'easy' });
  hm.saveHabitStatus(dateUndo, id, 'none', 0);
  const gAfter = hm.getGamification();
  assert.strictEqual(gAfter.xp, xpBefore, `Exact undo must restore XP (${xpBefore}), got ${gAfter.xp}`);
  assert.strictEqual(gAfter.coins, coinsBefore, `Exact undo must restore coins (${coinsBefore}), got ${gAfter.coins}`);

  // 3. Multi-level addXp reversal (level-up + negative XP while loop)
  const lvlBefore = hm.getGamification();
  const up = hm.addXp(300, 10);
  assert.ok(up.level > lvlBefore.level, 'addXp(300) should level up');
  const back = hm.addXp(-300, -(10 + (up.levelUpBonusCoins || 0)));
  assert.strictEqual(back.level, lvlBefore.level, `Reversing exact XP must return to level ${lvlBefore.level}, got ${back.level}`);
  assert.strictEqual(back.xp, lvlBefore.xp, `Reversing exact XP must return to xp ${lvlBefore.xp}, got ${back.xp}`);

  // 4. Paired analytics arrays: mood/stress correlation must only pair days that have BOTH mood and stress
  const aLogs = {
    '2026-11-01': { habits: {}, sleep: { durationHours: 7 }, mood: { rating: 1 } }, // no stress
    '2026-11-02': { habits: {}, sleep: { durationHours: 7 }, mood: { rating: 2 }, stress: { level: 5 } },
    '2026-11-03': { habits: {}, sleep: { durationHours: 7 }, mood: { rating: 4 }, stress: { level: 3 } },
    '2026-11-04': { habits: {}, sleep: { durationHours: 7 }, mood: { rating: 5 }, stress: { level: 2 } },
  };
  store.set('logs', aLogs);
  const analytics = hm.computeAnalytics('2026-11');
  const expectedR = HabitsManager.pearsonCorrelation([2, 4, 5], [5, 3, 2]);
  assert.strictEqual(analytics.correlations.moodAndStress, expectedR,
    `moodAndStress correlation must pair same-day values (${expectedR}), got ${analytics.correlations.moodAndStress}`);

  // 5. main.js registers single habitsManager listeners and calls stopScheduler() on quit
  const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  const hcCount = (mainSrc.match(/habitsManager\.on\('habits-changed'/g) || []).length;
  const lcCount = (mainSrc.match(/habitsManager\.on\('log-changed'/g) || []).length;
  const guCount = (mainSrc.match(/habitsManager\.on\('gamification-updated'/g) || []).length;
  assert.strictEqual(hcCount, 1, `Expected 1 habits-changed listener, found ${hcCount}`);
  assert.strictEqual(lcCount, 1, `Expected 1 log-changed listener, found ${lcCount}`);
  assert.strictEqual(guCount, 1, `Expected 1 gamification-updated listener, found ${guCount}`);
  const quitBlock = mainSrc.slice(mainSrc.indexOf("app.on('before-quit'"));
  assert.ok(quitBlock.includes('habitsManager.stopScheduler()'), 'before-quit must call habitsManager.stopScheduler()');

  console.log('PASS test-p5-3-habits-correctness');
} finally {
  fs.rmSync(tmpFile, { force: true });
}
