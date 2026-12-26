'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const peekHtml = fs.readFileSync(path.join(root, 'windows/peek.html'), 'utf8');
const peekJs = fs.readFileSync(path.join(root, 'windows/js/peek.js'), 'utf8');

// 1. CSP & external script checks
assert.ok(!/script-src[^;]*unsafe-inline/i.test(peekHtml), 'peek.html CSP must not allow unsafe-inline in script-src');
assert.ok(!/<script(?:\s+[^>]*)?>\s*[^<\s]/.test(peekHtml), 'peek.html must have no inline script body');
assert.ok(peekHtml.includes('<script src="js/peek.js"></script>'), 'peek.html must load external js/peek.js');
assert.ok(!peekJs.includes('.innerHTML'), 'peek.js must not assign innerHTML');

// 2. Behavioral harmless XSS payload test across every peek card type
function makeFakeNode(tag) {
  const node = {
    tagName: tag.toUpperCase(),
    nodeType: 1,
    children: [],
    attrs: {},
    style: { setProperty(k, v) { this[k] = v; } },
    classList: { add() {}, remove() {}, toggle() {} },
    textContent: '',
    get firstChild() { return this.children[0] || null; },
    set innerHTML(_v) { throw new Error('XSS VIOLATION: innerHTML setter called!'); },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k] || null; },
    append(...ns) { this.children.push(...ns); },
    removeChild(n) { this.children = this.children.filter((c) => c !== n); },
    replaceChildren(...ns) { this.children = [...ns]; },
    addEventListener() {},
    offsetWidth: 0,
  };
  return node;
}

const byId = {};
for (const id of ['peekCard', 'peekIcon', 'peekTitle', 'peekSub', 'peekTagText', 'peekBody', 'peekLiveStatus', 'peekFootActionText']) {
  byId[id] = makeFakeNode('div');
}
let onPeekCb = null;
const rootEl = makeFakeNode('html');
const ctx = {
  globalThis: null,
  document: {
    hidden: false,
    documentElement: rootEl,
    getElementById: (id) => byId[id] || makeFakeNode('div'),
    createElement: (tag) => makeFakeNode(tag),
    createElementNS: (_ns, tag) => makeFakeNode(tag),
    createTextNode: (t) => ({ nodeType: 3, textContent: String(t) }),
    addEventListener() {},
  },
  window: {
    addEventListener() {},
    widgets: { win: { onPeekLoad: (cb) => { onPeekCb = cb; }, restoreFromPeek() {}, hidePeek() {} } },
  },
  setInterval: () => 1,
  clearInterval: () => {},
  Intl, Date, Math, RegExp, Object, Array, String, Number, Boolean,
  __xss: 0,
};
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(peekJs, ctx, { filename: 'windows/js/peek.js' });
assert.ok(typeof onPeekCb === 'function', 'peek.js must register onPeekLoad callback');

const payload = '<img src=x onerror="globalThis.__xss=1"><script>globalThis.__xss=2</script>';
const cases = [
  { page: 'email', data: { unread: 1, recent: [{ from: payload, subject: payload, date: payload }] } },
  { page: 'todo', data: { tasks: [{ title: payload, priority: 'high', done: false }] } },
  { page: 'calendar', data: { events: [{ title: payload, time: payload }], hijriDate: payload } },
  { page: 'habits', data: { items: [{ name: payload, icon: payload, progressText: payload }] } },
  { page: 'notes', data: { title: payload, snippet: payload, updatedAt: payload } },
  { page: 'quran', data: { surah: payload, text: payload, tafsir: payload } },
  { page: 'photo', data: { hasPhoto: true, path: 'javascript:globalThis.__xss=3', caption: payload } },
  { page: 'folder', data: { title: payload, widgets: [{ id: payload, name: payload, icon: payload }] } },
];

for (const c of cases) {
  onPeekCb(c);
  assert.strictEqual(ctx.__xss, 0, `XSS payload executed in peek case '${c.page}'`);
}

// Verify photo rejected javascript: src (no <img> created)
onPeekCb({ page: 'photo', data: { hasPhoto: true, path: 'javascript:alert(1)', caption: 'safe' } });
const allNodes = [];
(function walk(n) {
  allNodes.push(n);
  if (n.children) n.children.forEach(walk);
})(byId.peekBody);
assert.strictEqual(allNodes.filter((n) => n.tagName === 'IMG').length, 0, 'Unsafe javascript: photo src must not create <img>');

console.log('PASS test-p3-1-peek-xss');
