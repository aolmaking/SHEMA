'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');

assert.ok(
  mainSrc.includes("const allowHarness = !app.isPackaged && process.env.SHEMA_ALLOW_HARNESS === '1';"),
  'Harness flags must require !app.isPackaged AND SHEMA_ALLOW_HARNESS=1'
);
assert.ok(
  mainSrc.includes('resolved.startsWith(rootPrefix)'),
  '--run= must restrict resolved path inside repo root'
);

console.log('PASS test-p3-9-harness-guard');
