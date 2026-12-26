'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const V = require('../src/hadith/verify');
const { Pomodoro } = require('../src/core/pomodoro');

const root = path.join(__dirname, '..');

// 1. collectionGradeOk fallback (when Al-Albani is not listed) must reject munkar and shadh
assert.strictEqual(
  V.collectionGradeOk([
    { name: 'Scholar A', grade: 'Hasan' },
    { name: 'Scholar B', grade: 'Munkar' },
  ]),
  false,
  'Fallback grader check must reject Munkar'
);
assert.strictEqual(
  V.collectionGradeOk([
    { name: 'Scholar A', grade: 'Sahih' },
    { name: 'Scholar B', grade: 'Shadh' },
  ]),
  false,
  'Fallback grader check must reject Shadh'
);

// 2. hadith fetcher must expire negative cache (rejected TTL, not permanent)
const hFetcherSrc = fs.readFileSync(path.join(root, 'src/hadith/fetcher.js'), 'utf8');
assert.ok(/REJECTED_TTL_MS/.test(hFetcherSrc), 'hadith/fetcher.js must define REJECTED_TTL_MS for expiring negative cache');
assert.ok(/Date\.now\(\)\s*-\s*\(hit\.at\s*\|\|\s*0\)\s*<\s*REJECTED_TTL_MS/.test(hFetcherSrc),
  'hadith/fetcher.js must expire rejected entries after TTL');

// 3. quran and hadith prefetch must throttle cold-start requests
const qEngineSrc = fs.readFileSync(path.join(root, 'src/quran/engine.js'), 'utf8');
const hEngineSrc = fs.readFileSync(path.join(root, 'src/hadith/engine.js'), 'utf8');
assert.ok(qEngineSrc.includes('PREFETCH_DELAY_MS'), 'quran/engine.js prefetch must throttle cold-start requests');
assert.ok(hEngineSrc.includes('PREFETCH_DELAY_MS'), 'hadith/engine.js prefetch must throttle cold-start requests');

// 4. Pomodoro session that ended before midnight (e.g. 23:55) recovered after midnight credits the day it finished
const tmpPomo = path.join(os.tmpdir(), `shema-p5-9-pomo-${process.pid}-${Date.now()}.json`);
try {
  const p = new Pomodoro(tmpPomo, () => ({ focus: 25, short: 5, long: 15, every: 4, autoBreaks: false, autoFocus: false, sound: false, notify: false }));
  const endsYesterday = new Date(2026, 11, 25, 23, 55, 0).getTime();
  p.store.data.mode = 'focus';
  p.store.data.status = 'running';
  p.store.data.duration = 25 * 60 * 1000;
  p.store.data.endsAt = endsYesterday;
  p.complete({ quiet: true });
  assert.strictEqual(p.store.data.days['2026-12-25']?.sessions, 1,
    'Pomodoro session ending at 23:55 must credit 2026-12-25, not today');
} finally {
  fs.rmSync(tmpPomo, { force: true });
}

console.log('PASS test-p5-9-quran-hadith-pomo');
