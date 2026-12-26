'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

// 1. pomodoro.js must invoke lang() instead of comparing the function reference to 'ar'
const pomoSrc = fs.readFileSync(path.join(root, 'windows/js/pomodoro.js'), 'utf8');
assert.ok(!/\blang\s*===\s*'ar'/.test(pomoSrc), 'pomodoro.js must call lang() instead of comparing function to "ar"');
assert.ok(pomoSrc.includes("lang() === 'ar'"), 'pomodoro.js must use lang() === "ar"');

// 2. preload.js must not expose dead group:move channel with no main.js handler
const preloadSrc = fs.readFileSync(path.join(root, 'preload.js'), 'utf8');
const mainSrc = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
if (preloadSrc.includes("'group:move'")) {
  assert.ok(mainSrc.includes("ipcMain.handle('group:move'"), 'preload group:move must have a matching ipcMain handler');
}

// 3. win:showPeek must match real store schemas (habits.getLog().habits, todo.text, notes.body, email.user/unread, quran.ayah, language)
const peekBlockMatch = mainSrc.match(/ipcMain\.handle\('win:showPeek'[\s\S]*?\n  \}\);/);
assert.ok(peekBlockMatch, 'win:showPeek handler must exist');
const peekBlock = peekBlockMatch[0];

assert.ok(peekBlock.includes("settings.get('language')"), 'win:showPeek must read settings.get("language")');
assert.ok(peekBlock.includes('getLog(today)?.habits'), 'win:showPeek habits must read .habits from getLog(today)');
assert.ok(peekBlock.includes('t.text || t.title'), 'win:showPeek todo must read t.text before t.title');
assert.ok(peekBlock.includes('activeNote?.body || activeNote?.content'), 'win:showPeek notes must read body before content');
assert.ok(!peekBlock.includes('emailCfg.accounts'), 'win:showPeek email must not reference non-existent emailCfg.accounts');
assert.ok(peekBlock.includes('Boolean(m.unread)'), 'win:showPeek email must read m.unread (not !m.read)');
assert.ok(peekBlock.includes('q?.ayah?.surahName'), 'win:showPeek quran must read q.ayah.surahName');

console.log('PASS test-p5-2-peek-pomodoro-group');
