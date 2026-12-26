'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');

// 1. Verify syntax of all modified JS files and inline script in peek.html
for (const rel of ['windows/js/folder.js', 'windows/js/settings.js', 'windows/js/habits-dashboard.js', 'windows/js/photo.js']) {
  const src = fs.readFileSync(path.join(root, rel), 'utf8');
  new vm.Script(src, { filename: rel });
}
const peekHtml = fs.readFileSync(path.join(root, 'windows/peek.html'), 'utf8');
const scriptMatch = peekHtml.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(scriptMatch, 'Expected inline script in peek.html');
new vm.Script(scriptMatch[1], { filename: 'windows/peek.html' });

// 2. folder.js uses minute-aligned setTimeout (no 1s setInterval)
const folderSrc = fs.readFileSync(path.join(root, 'windows/js/folder.js'), 'utf8');
assert.ok(!folderSrc.includes('setInterval(tickClock, 1000)'), 'folder.js must not poll clock every 1s');
assert.ok(folderSrc.includes('scheduleNextClockTick'), 'folder.js must schedule minute-aligned clock ticks');

// 3. peek.html builds clock DOM once and updates textContent/transform while visible
assert.ok(peekHtml.includes('if (document.hidden) return;'), 'peek.html clock tick must skip when hidden');
const clockCase = peekHtml.match(/case 'clock':[\s\S]*?break;/);
assert.ok(clockCase, 'Expected clock case in peek.html');
const innerHtmlWrites = (clockCase[0].match(/\.innerHTML\s*=/g) || []).length;
assert.strictEqual(innerHtmlWrites, 1, 'peek.html clock must write innerHTML once, not inside updateClockDigits');
assert.ok(clockCase[0].includes('hmEl.textContent'), 'peek.html clock must update textContent in place');

// 4. settings.js guards OpenWA polling on visible OpenWA section
const settingsSrc = fs.readFileSync(path.join(root, 'windows/js/settings.js'), 'utf8');
assert.ok(settingsSrc.includes('isOpenWaTabVisible'), 'settings.js must poll OpenWA only when its tab is visible');

// 5. habits-dashboard.js spores check document.hidden
const hdSrc = fs.readFileSync(path.join(root, 'windows/js/habits-dashboard.js'), 'utf8');
assert.ok(/function renderSpores\(\) \{\s*if \(document\.hidden/.test(hdSrc), 'renderSpores must stop on document.hidden');

// 6. photo.js caches panRect on mousedown and uses it in mousemove
const photoSrc = fs.readFileSync(path.join(root, 'windows/js/photo.js'), 'utf8');
assert.ok(photoSrc.includes('panRect = img.getBoundingClientRect()'), 'photo.js must cache rect on mousedown');

console.log('PASS test-p2-8-timers-and-layout');
