'use strict';

const fs = require('fs');
const path = require('path');

/**
 * Asynchronous, buffered, size-capped, single-backup rotating logger.
 * Never performs synchronous disk I/O on the caller's hot path.
 */
function createAsyncLogger(getLogPath, { maxBytes = 2 * 1024 * 1024, flushDelayMs = 250 } = {}) {
  let queue = [];
  let timer = null;
  let writing = false;
  let knownSize = null;
  let cachedPath = null;

  async function drain() {
    timer = null;
    if (writing || queue.length === 0) return;
    writing = true;
    const chunk = queue.join('');
    queue = [];
    try {
      const logPath = getLogPath();
      if (!logPath) return;
      if (logPath !== cachedPath) {
        cachedPath = logPath;
        knownSize = null;
      }
      if (knownSize === null) {
        try {
          const st = await fs.promises.stat(logPath);
          knownSize = st.size;
        } catch {
          knownSize = 0;
        }
      }
      if (knownSize + Buffer.byteLength(chunk, 'utf8') > maxBytes) {
        try { await fs.promises.mkdir(path.dirname(logPath), { recursive: true }); } catch {}
        try {
          await fs.promises.rename(logPath, `${logPath}.1`);
        } catch {
          try { await fs.promises.unlink(logPath); } catch {}
        }
        knownSize = 0;
      } else if (knownSize === 0) {
        try { await fs.promises.mkdir(path.dirname(logPath), { recursive: true }); } catch {}
      }
      await fs.promises.appendFile(logPath, chunk, 'utf8');
      knownSize += Buffer.byteLength(chunk, 'utf8');
    } catch {
      // Never crash the app due to logging I/O failures.
    } finally {
      writing = false;
      if (queue.length > 0 && !timer) {
        timer = setTimeout(drain, flushDelayMs);
        if (timer.unref) timer.unref();
      }
    }
  }

  function log(msg) {
    queue.push(`[${new Date().toISOString()}] ${msg}\n`);
    if (queue.length > 500) {
      queue = queue.slice(-500);
    }
    if (!timer && !writing) {
      timer = setTimeout(drain, flushDelayMs);
      if (timer.unref) timer.unref();
    }
  }

  async function flush() {
    if (timer) { clearTimeout(timer); timer = null; }
    while (writing) {
      await new Promise((r) => setTimeout(r, 10));
    }
    if (queue.length > 0) await drain();
  }

  return { log, flush };
}

module.exports = { createAsyncLogger };
