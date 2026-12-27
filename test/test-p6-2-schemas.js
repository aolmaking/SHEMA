'use strict';

const assert = require('assert');
const S = require('../src/core/schemas');

// Bounds validation
assert.deepStrictEqual(S.validateBounds({ x: 10.4, y: 20.6, width: 300, height: 200 }), { x: 10, y: 21, width: 300, height: 200 });
assert.strictEqual(S.validateBounds({ x: 0, y: 0, width: -5, height: 10 }), null);
assert.strictEqual(S.validateBounds({ x: NaN, y: 0, width: 10, height: 10 }), null);

// Todo normalization (maps legacy title -> text)
const t = S.normalizeTodoItem({ id: 't1', title: 'Read', done: 1, priority: 'invalid' });
assert.strictEqual(t.text, 'Read');
assert.strictEqual(t.done, true);
assert.strictEqual(t.priority, 'normal');
assert.strictEqual(S.normalizeTodoItem({ text: 'No id' }), null);

// Note normalization (maps legacy content -> body)
const n = S.normalizeNoteItem({ id: 'n1', title: 'Idea', content: 'Hello' });
assert.strictEqual(n.body, 'Hello');
assert.strictEqual(S.normalizeNoteItem({}), null);

// Calendar event normalization (unifies recurrence -> recurring)
const e = S.normalizeCalendarEvent({ id: 'e1', title: 'Rent', date: '2026-01-31', time: '00:30', recurrence: 'monthly' });
assert.strictEqual(e.recurring, 'monthly');
assert.strictEqual(e.time, '00:30');
assert.strictEqual(S.normalizeCalendarEvent({ id: 'e2', date: 'not-a-date' }), null);

// Folder patch protection
const f = S.sanitizeFolderPatch(
  { id: 'hacked', widgetIds: ['evil'], bounds: { x: 999 }, title: 'Work' },
  { id: 'folder_1', widgetIds: ['clock'], bounds: { x: 10, y: 10, width: 144, height: 144 }, title: 'Old' }
);
assert.strictEqual(f.id, 'folder_1');
assert.deepStrictEqual(f.widgetIds, ['clock']);
assert.deepStrictEqual(f.bounds, { x: 10, y: 10, width: 144, height: 144 });
assert.strictEqual(f.title, 'Work');

console.log('PASS test-p6-2-schemas');
