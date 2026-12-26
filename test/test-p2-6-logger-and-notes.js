'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createAsyncLogger } = require('../src/core/async-logger');

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shema-p2-6-'));
const logFile = path.join(tmpDir, 'app-debug.log');

(async () => {
  try {
    // 1. Async buffered logging writes without sync blocking
    const logger = createAsyncLogger(() => logFile, { maxBytes: 400, flushDelayMs: 20 });
    for (let i = 0; i < 5; i++) logger.log(`line-${i} ${'a'.repeat(40)}`);
    await logger.flush();
    assert.ok(fs.existsSync(logFile), 'Log file should be created asynchronously');
    const c1 = fs.readFileSync(logFile, 'utf8');
    assert.ok(c1.includes('line-0') && c1.includes('line-4'));

    // 2. Rotation triggers when exceeding maxBytes
    for (let i = 5; i < 15; i++) logger.log(`line-${i} ${'b'.repeat(40)}`);
    await logger.flush();
    assert.ok(fs.existsSync(`${logFile}.1`), 'Expected rotated .1 log file');
    const sz = fs.statSync(logFile).size;
    assert.ok(sz <= 1024, `Expected active log bounded, got ${sz} bytes`);

    // 3. main.js debugLog has no appendFileSync, notes:set writes no plaintext .backup.json
    const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
    assert.ok(!mainSrc.includes('appendFileSync'), 'main.js must not call appendFileSync');
    const notesSet = mainSrc.match(/ipcMain\.handle\('notes:set'[\s\S]*?\n  \}\);/);
    assert.ok(notesSet, 'Expected notes:set handler in main.js');
    assert.ok(!notesSet[0].includes('.backup.json'), 'notes:set must not write plaintext .backup.json copy');
    assert.ok(!notesSet[0].includes('writeFileSync'), 'notes:set must not call writeFileSync directly');

    console.log(`PASS test-p2-6-logger-and-notes (activeBytes=${sz})`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
