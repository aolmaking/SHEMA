'use strict';

const assert = require('assert');
const { createFrameCoalescer, computeGroupToolbarBounds } = require('../src/core/group-drag');

(async () => {
  // 1. Coalescer bursts -> at most once per frame interval, delivering latest args
  let calls = [];
  const coalescer = createFrameCoalescer((x) => calls.push(x), 20);
  for (let i = 1; i <= 25; i++) coalescer.schedule(i);
  await new Promise((r) => setTimeout(r, 60));
  assert.ok(calls.length <= 2, `Expected <= 2 coalesced calls for 25 rapid updates, got ${calls.length}`);
  assert.strictEqual(calls[calls.length - 1], 25, 'Expected latest args to win');

  // 2. cancel() stops pending work
  let cancelledCalls = 0;
  const c2 = createFrameCoalescer(() => cancelledCalls++, 30);
  c2.schedule('a');
  c2.schedule('b');
  c2.cancel();
  await new Promise((r) => setTimeout(r, 60));
  assert.strictEqual(cancelledCalls, 0, 'Expected cancelled coalescer not to fire');

  // 3. computeGroupToolbarBounds computes union & clamps inside work area without querying windows
  const area = { x: 0, y: 0, width: 1280, height: 720 };
  const tb = computeGroupToolbarBounds([
    { x: 100, y: 200, width: 60, height: 60 },
    { x: 200, y: 200, width: 60, height: 60 },
  ], area, 240, 48);
  assert.strictEqual(tb.x, 60);
  assert.strictEqual(tb.y, 142);
  assert.deepStrictEqual(tb.union, { x: 100, y: 200, width: 160, height: 60 });

  // Near top edge flips below group
  const tbFlip = computeGroupToolbarBounds([
    { x: 10, y: 10, width: 60, height: 60 },
    { x: 90, y: 10, width: 60, height: 60 },
  ], area, 240, 48);
  assert.strictEqual(tbFlip.x, 8);
  assert.strictEqual(tbFlip.y, 80);

  console.log(`PASS test-p2-2-group-drag-throttle (burstCalls=${calls.length})`);
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
