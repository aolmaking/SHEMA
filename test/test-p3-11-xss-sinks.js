'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { sanitizeTafsirHtml } = require('../src/quran/normalize');

const root = path.join(__dirname, '..');

// 1. Tafsir sanitizer handles quoted '>' inside attributes, unclosed <script>, and <svg>/<math>
assert.strictEqual(sanitizeTafsirHtml('<p title="x>y">hello</p>'), '<p>hello</p>', 'Must not leak quoted > attribute text');
assert.strictEqual(sanitizeTafsirHtml('<script>alert(1)'), '', 'Must drop unclosed <script> content');
assert.strictEqual(sanitizeTafsirHtml('<svg onload="alert(1)"><script>x</script></svg>text'), 'text', 'Must strip svg/script content');
assert.strictEqual(sanitizeTafsirHtml('<math><mtext>x</mtext></math>ok'), 'ok', 'Must strip math content');
assert.strictEqual(sanitizeTafsirHtml('<b onmouseover="alert(1)">تفسير</b>'), '<b>تفسير</b>');

// 2. email.js banner uses DOM APIs (no innerHTML interpolation of parsed.detail)
const emailSrc = fs.readFileSync(path.join(root, 'windows/js/email.js'), 'utf8');
assert.ok(!emailSrc.includes('banner.innerHTML ='), 'email.js error banner must not use innerHTML');

// 3. settings.js search summary uses textContent via el() (no innerHTML with ${query})
const settingsSrc = fs.readFileSync(path.join(root, 'windows/js/settings.js'), 'utf8');
assert.ok(!settingsSrc.includes('summary.innerHTML ='), 'settings.js search summary must not use innerHTML');

// 4. notes.js uses DOMParser + sanitizeNoteHtml allowlist
const notesSrc = fs.readFileSync(path.join(root, 'windows/js/notes.js'), 'utf8');
assert.ok(notesSrc.includes('new DOMParser().parseFromString'), 'notes.js plainTextOf must use DOMParser');
assert.ok(notesSrc.includes('sanitizeNoteHtml(formatted)'), 'notes.js markdownToRichHtml must sanitize raw HTML');

// 5. habits.js & habits-dashboard.js verified sinks escaped / textContent
const habitsSrc = fs.readFileSync(path.join(root, 'windows/js/habits.js'), 'utf8');
assert.ok(habitsSrc.includes('UI.esc(habitTitle'), 'habits.js mini bujo must escape habitTitle');
const hdSrc = fs.readFileSync(path.join(root, 'windows/js/habits-dashboard.js'), 'utf8');
assert.ok(hdSrc.includes('textSpan.textContent = String(n.note'), 'habits-dashboard.js notes history must use textContent');

console.log('PASS test-p3-11-xss-sinks');
