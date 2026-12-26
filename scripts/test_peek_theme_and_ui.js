'use strict';
const fs = require('fs');
const path = require('path');
const assert = require('assert');

console.log('Testing Peek Window Theme & Modern UI Overhaul...');

const peekHtmlPath = path.join(__dirname, '..', 'windows', 'peek.html');
const peekHtml = fs.readFileSync(peekHtmlPath, 'utf8');
const peekJsPath = path.join(__dirname, '..', 'windows', 'js', 'peek.js');
const peekJs = fs.readFileSync(peekJsPath, 'utf8');

const mainJsPath = path.join(__dirname, '..', 'main.js');
const mainJs = fs.readFileSync(mainJsPath, 'utf8');

// 1. Check base.css link and external script (P3.1 CSP hardening)
assert(peekHtml.includes('<link rel="stylesheet" href="css/base.css">'), 'peek.html must link css/base.css');
assert(peekHtml.includes('<script src="js/peek.js"></script>'), 'peek.html must load external js/peek.js');

// 2. Check dynamic theme and accent handling in JS (with P3.1 input validation)
assert(peekJs.includes("root.setAttribute('data-theme', String(theme))"), 'peek.js must dynamically set data-theme');
assert(peekJs.includes("root.style.setProperty('--accent', accent.trim())"), 'peek.js must dynamically set --accent');

// 3. Check modern UI elements in peek.html / peek.js
const combined = peekHtml + '\n' + peekJs;
assert(combined.includes('pomo-ring-svg'), 'peek must include Pomodoro SVG ring');
assert(combined.includes('cal-peek-date-badge'), 'peek must include Calendar date badge');
assert(combined.includes('peek-progress-track'), 'peek must include universal progress track');
assert(combined.includes('peek-live-dot'), 'peek must include pulsing live dot');
assert(combined.includes('⤢ انقر للاستعادة'), 'peek must include sleek restore hint');

// 4. Check main.js win:showPeek enriched data payload
assert(mainJs.includes("currentTheme = settings.get('theme')"), 'main.js must read current theme');
assert(mainJs.includes("currentAccent = settings.get('accent')"), 'main.js must read current accent');
assert(mainJs.includes("theme: currentTheme"), 'main.js must send theme in peek:load');
assert(mainJs.includes("accent: currentAccent"), 'main.js must send accent in peek:load');
assert(mainJs.includes("pomodoro.snapshot()"), 'main.js must read live pomodoro snapshot');

console.log('🎉 ALL PEEK WINDOW THEME & MODERN UI TESTS PASSED 100%!');
