'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

// 1. main.js folder:set must reject overwriting protected fields: id, widgetIds, bounds
const mainSrc = fs.readFileSync(path.join(root, 'main.js'), 'utf8');
const folderSetMatch = mainSrc.match(/ipcMain\.handle\('folder:set'[\s\S]*?\n  \}\);/);
assert.ok(folderSetMatch, 'folder:set handler must exist');
const folderSetBlock = folderSetMatch[0];
assert.ok(!/const updated = \{ \.\.\.cur, \.\.\.\(data \|\| \{\}\) \};/.test(folderSetBlock),
  'folder:set must not blindly spread data over cur (would overwrite id/widgetIds/bounds)');
assert.ok(/delete\s+\w+\.id/.test(folderSetBlock) || /id:\s*cur\.id/.test(folderSetBlock) || /sanitized/.test(folderSetBlock),
  'folder:set must protect id, widgetIds, and bounds');

// 2. photo.js must preserve slideshow position when folder path has not changed
const photoSrc = fs.readFileSync(path.join(root, 'windows/js/photo.js'), 'utf8');
assert.ok(photoSrc.includes('currentFolderPath'), 'photo.js must track currentFolderPath to preserve slideshow position');
assert.ok(!/\bfolderIndex\s*=\s*0;\s*\r?\n\s*const initial = await window\.widgets\.photo\.get\(folderPhotos\[0\]\)/.test(photoSrc),
  'photo.js must not unconditionally reset folderIndex to 0 on every syncState');

// 3. photo.js must preserve dropped images across unrelated settings updates
assert.ok(photoSrc.includes('droppedVirtualImage'), 'photo.js must preserve virtual dropped image across unrelated syncState');
assert.ok(photoSrc.includes('stopSlideshow'), 'photo.js must stop slideshow when a single image is dropped');

console.log('PASS test-p5-10-folder-photo');
