'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');

assert.ok(!mainSrc.includes('--expose-gc'), 'main.js must not pass --expose-gc in js-flags');
const destroyFn = mainSrc.match(/function destroyWidget\(id\) \{[\s\S]*?\n\}/);
assert.ok(destroyFn, 'Expected destroyWidget in main.js');
assert.ok(!destroyFn[0].includes('global.gc'), 'destroyWidget must not force global.gc()');
assert.ok(!destroyFn[0].includes('clearCache'), 'destroyWidget must not wipe session defaultSession cache globally');

console.log('PASS test-p2-5-no-forced-gc');
