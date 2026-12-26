'use strict';

const assert = require('assert');
const { performance } = require('perf_hooks');
const geo = require('../src/core/geometry');

(async () => {
  // 1. First call MUST return immediately (non-blocking) with valid defaults
  const t0 = performance.now();
  const immediate = geo.getDesktopGridMetrics();
  const firstCallMs = performance.now() - t0;
  assert.ok(firstCallMs < 20, `Expected non-blocking getDesktopGridMetrics() < 20ms, got ${firstCallMs.toFixed(2)}ms`);
  assert.ok(immediate.cellW >= 60 && immediate.cellW <= 84);
  assert.ok(immediate.cellH >= 60 && immediate.cellH <= 84);

  // 2. Async prefetch completes and caches real OS metrics
  const prefetched = await geo.prefetchDesktopGridMetrics();
  assert.ok(prefetched.cellW >= 60 && prefetched.cellW <= 84);
  assert.ok(prefetched.cellH >= 60 && prefetched.cellH <= 84);
  assert.strictEqual(geo.getDesktopGridMetrics().cellW, prefetched.cellW);
  assert.strictEqual(geo.getDesktopGridMetrics().cellH, prefetched.cellH);

  console.log(`PASS test-p2-4-async-grid-metrics (firstCallMs=${firstCallMs.toFixed(3)}ms, prefetched=${prefetched.cellW}x${prefetched.cellH})`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
