'use strict';

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');

// Extract real getFolders() and pruneFolders() from main.js to execute behaviorally
const fnMatch = mainSrc.match(/function getFolders\(\) \{[\s\S]*?\n\}\s*\nfunction pruneFolders\(\) \{[\s\S]*?\n\}/);
assert.ok(fnMatch, 'Expected getFolders() and pruneFolders() in main.js');

let setCalls = 0;
let destroyed = [];
const data = {
  folders: {
    bad_small: { id: 'bad_small', widgetIds: ['todo'] },
    bad_null: null,
    good: { id: 'good', widgetIds: ['todo', 'quran'], bounds: { x: 1, y: 2, width: 144, height: 144 } },
  },
  widgets: {
    todo: { visible: true },
    quran: { visible: true },
  },
};

const ctx = {
  settings: {
    get: (k) => data[k],
    set: (k, v) => { setCalls++; data[k] = v; },
  },
  widgetSetting: (id) => data.widgets[id],
  WIDGETS: { todo: {}, quran: {} },
  destroyWidget: (id) => destroyed.push(id),
};
vm.createContext(ctx);
vm.runInContext(fnMatch[0], ctx);

// 1. getFolders() MUST be pure: zero settings.set, zero destroyWidget, zero deletion
const snapshotBefore = JSON.stringify(data.folders);
const readResult = ctx.getFolders();
assert.strictEqual(setCalls, 0, 'getFolders() must not call settings.set()');
assert.strictEqual(destroyed.length, 0, 'getFolders() must not call destroyWidget()');
assert.strictEqual(JSON.stringify(data.folders), snapshotBefore, 'getFolders() must not mutate folders');
assert.ok(readResult.good && readResult.bad_small, 'getFolders() returns stored object verbatim');

// 2. pruneFolders() performs the cleanup explicitly
const pruned = ctx.pruneFolders();
assert.strictEqual(setCalls, 1, 'pruneFolders() should persist modified folders');
assert.deepStrictEqual(destroyed, ['bad_small'], 'pruneFolders() should destroy <2-widget folder');
assert.ok(!pruned.bad_small && !pruned.bad_null && pruned.good, 'pruneFolders() keeps only valid folders');

// 3. win:resizeMove must NOT call getFolder( or getFolders(
const rzMatch = mainSrc.match(/ipcMain\.on\('win:resizeMove'[\s\S]*?\n  \}\);/);
assert.ok(rzMatch, 'Expected win:resizeMove handler');
assert.ok(!rzMatch[0].includes('getFolder('), 'win:resizeMove must use cached itemCount instead of getFolder()');
assert.ok(!rzMatch[0].includes('getFolders('), 'win:resizeMove must not call getFolders()');

console.log('PASS test-p2-1-pure-folders');
