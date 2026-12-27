'use strict';

/**
 * Pure geometry & gesture helpers extracted from main.js to keep
 * drag/resize/group-drag hot paths small and testable.
 */

function isMiniBounds(b, savedSetting) {
  return Boolean(
    (b && b.width <= 90 && b.height <= 90) ||
    (savedSetting && (savedSetting.size === 'icon' || savedSetting.isMini))
  );
}

function computeGroupDeltaBounds(groupStarts, dx, dy) {
  const nextRects = [];
  for (const [sId, startB] of Object.entries(groupStarts || {})) {
    nextRects.push({
      id: sId,
      bounds: {
        x: startB.x + dx,
        y: startB.y + dy,
        width: startB.width,
        height: startB.height,
      },
    });
  }
  return nextRects;
}

function clearGestureTimer(g) {
  if (g && g.hoverTimer) {
    clearTimeout(g.hoverTimer);
    g.hoverTimer = null;
  }
}

function createGestureRegistry({ gestures, groupToolbarCoalescer }) {
  function cleanup(senderId) {
    const g = gestures.get(senderId);
    if (!g) return false;
    clearGestureTimer(g);
    if (g.kind === 'groupDrag' && groupToolbarCoalescer) {
      groupToolbarCoalescer.cancel();
    }
    gestures.delete(senderId);
    return true;
  }

  return {
    cleanup,
    get: (senderId) => gestures.get(senderId),
    set: (senderId, state) => gestures.set(senderId, state),
  };
}

module.exports = {
  isMiniBounds,
  computeGroupDeltaBounds,
  clearGestureTimer,
  createGestureRegistry,
};
