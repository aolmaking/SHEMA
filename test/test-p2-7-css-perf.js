'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const css = fs.readFileSync(path.join(__dirname, '..', 'windows', 'css', 'base.css'), 'utf8');

// 1. Validate balanced braces across base.css (catches broken CSS blocks)
let depth = 0;
let inComment = false;
for (let i = 0; i < css.length; i++) {
  if (!inComment && css[i] === '/' && css[i + 1] === '*') { inComment = true; i++; continue; }
  if (inComment && css[i] === '*' && css[i + 1] === '/') { inComment = false; i++; continue; }
  if (inComment) continue;
  if (css[i] === '{') depth++;
  else if (css[i] === '}') {
    depth--;
    assert.ok(depth >= 0, `Unmatched closing brace at char ${i} in base.css`);
  }
}
assert.strictEqual(depth, 0, `Unclosed brace(s) in base.css (depth=${depth})`);

// 2. Parse top-level rule blocks (outside comments)
const stripped = css.replace(/\/\*[\s\S]*?\*\//g, '');
const rules = [];
const re = /([^{}@][^{}]*)\{([^{}]*)\}/g;
let m;
while ((m = re.exec(stripped)) !== null) {
  rules.push({ sel: m[1].trim(), body: m[2] });
}

function findRule(predicate) {
  return rules.find((r) => predicate(r.sel, r.body));
}

// 3. Verify D5 invariants
assert.ok(
  findRule((s, b) => s.includes('body.dragging') && s.includes('body.resizing') && /backdrop-filter\s*:\s*none/i.test(b)),
  'Drag and resize must disable backdrop-filter'
);
assert.ok(
  findRule((s, b) => s.includes('body.dragging .plate::after') && s.includes('body.resizing .plate::after') && /display\s*:\s*none/i.test(b) && /background-image\s*:\s*none/i.test(b)),
  'Drag and resize must disable grain (.plate::after)'
);
assert.ok(
  findRule((s, b) => s.trim() === 'body.dragging .plate' && /transform\s*:\s*none/i.test(b) && /box-shadow\s*:\s*none/i.test(b)),
  'Drag .plate must drop transform scale and large box-shadow'
);
assert.ok(
  findRule((s, b) => s.includes(':root[data-dormant="1"] *') && /animation\s*:\s*none/i.test(b) && /animation-play-state\s*:\s*paused/i.test(b)),
  'Dormant/hidden windows must pause/disable all animations'
);
assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'), 'prefers-reduced-motion rule must remain present');

console.log(`PASS test-p2-7-css-perf (parsedRules=${rules.length})`);
