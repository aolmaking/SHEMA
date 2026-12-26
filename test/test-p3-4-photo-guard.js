'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createPhotoGuard } = require('../src/core/photo-guard');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shema-p3-4-'));
const approvedDir = path.join(tmp, 'pics');
const secretDir = path.join(tmp, 'secrets');
fs.mkdirSync(approvedDir, { recursive: true });
fs.mkdirSync(secretDir, { recursive: true });

const validPng = path.join(approvedDir, 'ok.png');
const badSvg = path.join(approvedDir, 'active.svg');
const secretFile = path.join(secretDir, 'settings.json');
const unapprovedImg = path.join(secretDir, 'private.png');
const bigImg = path.join(approvedDir, 'huge.png');

fs.writeFileSync(validPng, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
fs.writeFileSync(badSvg, '<svg onload="alert(1)"/>');
fs.writeFileSync(secretFile, '{"email":{"pass":"dummy-not-real"}}');
fs.writeFileSync(unapprovedImg, Buffer.from([137, 80, 78, 71]));
fs.writeFileSync(bigImg, Buffer.alloc(1024));

(async () => {
  try {
    const g = createPhotoGuard();
    // 1. Seed migrated existing photo path from settings
    g.seedFromSettings({ path: validPng, folder: approvedDir });

    // 2. Arbitrary secret file, unapproved dir, traversal, and active SVG are ALL blocked
    assert.strictEqual(await g.readPhotoAsync(secretFile), null, 'Must block reading settings.json');
    assert.strictEqual(await g.readPhotoAsync(unapprovedImg), null, 'Must block unapproved folder image');
    assert.strictEqual(await g.readPhotoAsync(path.join(approvedDir, '..', 'secrets', 'private.png')), null, 'Must block traversal');
    assert.strictEqual(await g.readPhotoAsync(badSvg), null, 'Must block active SVG inline data URI');
    assert.deepStrictEqual(await g.listFolderAsync(secretDir), { photos: [] }, 'Must block listing unapproved folder');

    // 3. Oversized file rejected
    assert.strictEqual(await g.readPhotoAsync(bigImg, 100), null, 'Must enforce max byte cap');

    // 4. Approved raster image & folder succeed asynchronously
    const res = await g.readPhotoAsync(validPng);
    assert.ok(res && res.src.startsWith('data:image/png;base64,'));
    const list = await g.listFolderAsync(approvedDir);
    assert.ok(list.photos.includes(validPng));
    assert.ok(!list.photos.includes(badSvg), 'SVG must be excluded from folder list');

    console.log('PASS test-p3-4-photo-guard');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
