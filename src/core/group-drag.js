'use strict';

/**
 * Pure helpers for coalescing high-frequency group drag & marquee updates.
 */

function createFrameCoalescer(fn, intervalMs = 16) {
  let timer = null;
  let lastArgs = null;
  let hasPending = false;
  let lastRun = 0;

  function runNow() {
    timer = null;
    if (!hasPending) return;
    hasPending = false;
    const args = lastArgs;
    lastArgs = null;
    lastRun = Date.now();
    fn(...args);
  }

  function schedule(...args) {
    lastArgs = args;
    hasPending = true;
    if (timer) return;
    const elapsed = Date.now() - lastRun;
    const delay = elapsed >= intervalMs ? 0 : (intervalMs - elapsed);
    timer = setTimeout(runNow, delay);
    if (timer.unref) timer.unref();
  }

  function flush() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    runNow();
  }

  function cancel() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    hasPending = false;
    lastArgs = null;
  }

  return { schedule, flush, cancel };
}

function computeGroupToolbarBounds(rects, area, tbW = 240, tbH = 48) {
  if (!Array.isArray(rects) || rects.length === 0) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const b of rects) {
    if (!b) continue;
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  if (minX === Infinity) return null;
  const groupCenterX = (minX + maxX) / 2;
  let tbX = Math.round(groupCenterX - tbW / 2);
  let tbY = Math.round(minY - tbH - 10);
  if (area) {
    if (tbY < area.y + 8) {
      tbY = Math.round(maxY + 10);
    }
    tbX = Math.max(area.x + 8, Math.min(area.x + area.width - tbW - 8, tbX));
  }
  return { x: tbX, y: tbY, width: tbW, height: tbH, union: { x: minX, y: minY, width: maxX - minX, height: maxY - minY } };
}

module.exports = { createFrameCoalescer, computeGroupToolbarBounds };
