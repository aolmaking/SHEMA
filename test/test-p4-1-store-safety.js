'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { Store } = require('../src/core/store');

(async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'shema-p4-1-'));
  try {
    // 1. UTF-8 BOM loads cleanly without creating a .corrupt-* copy
    const bomFile = path.join(tmpDir, 'bom-settings.json');
    const bomPayload = JSON.stringify({ theme: 'glass', note: 'hello' }, null, 2);
    fs.writeFileSync(bomFile, Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), Buffer.from(bomPayload, 'utf8')]));
    const bomStore = new Store(bomFile, { theme: 'default' });
    assert.strictEqual(bomStore.get('theme'), 'glass', 'BOM-prefixed JSON must parse cleanly');
    const corruptCopies = fs.readdirSync(tmpDir).filter((f) => f.includes('.corrupt-'));
    assert.strictEqual(corruptCopies.length, 0, 'BOM-prefixed JSON must NOT create .corrupt-* files');

    // 2. Interrupted write (renameSync throws EPERM): _pending stays true, retry recovers
    const retryFile = path.join(tmpDir, 'retry.json');
    const s = new Store(retryFile, { count: 0 });
    s.set('count', 42);
    const origRename = fs.renameSync;
    let failOnce = true;
    fs.renameSync = (from, to) => {
      if (failOnce && to === retryFile) {
        failOnce = false;
        const err = new Error('Simulated AV lock');
        err.code = 'EPERM';
        throw err;
      }
      return origRename(from, to);
    };
    try {
      const ok = s.flush();
      assert.strictEqual(ok, false, 'flush() must return false when renameSync fails');
      assert.strictEqual(s._pending, true, '_pending must stay true after failed renameSync');
      // Next flush succeeds and writes 42
      const ok2 = s.flush();
      assert.strictEqual(ok2, true, 'retry flush() must return true');
      assert.strictEqual(s._pending, false, '_pending clears only after successful rename');
      assert.strictEqual(JSON.parse(fs.readFileSync(retryFile, 'utf8')).count, 42);
    } finally {
      fs.renameSync = origRename;
    }

    // 3. reload({ discardPending: true }) replaces in-memory data completely (not shallow merge)
    s.set('extraStale', 'should-disappear');
    fs.writeFileSync(retryFile, JSON.stringify({ count: 99 }, null, 2), 'utf8');
    const res = s.reload({ discardPending: true });
    assert.strictEqual(res.ok, true, 'reload() must succeed on valid disk JSON');
    assert.strictEqual(s.get('count'), 99, 'reload() must pick up disk value');
    assert.strictEqual('extraStale' in s.data, false, 'reload() must fully replace in-memory data, not merge stale keys');

    // 4. reload() leaves existing in-memory data intact if disk file is corrupt
    fs.writeFileSync(retryFile, '{not valid json!!!', 'utf8');
    const badRes = s.reload({ discardPending: true });
    assert.strictEqual(badRes.ok, false, 'reload() must return ok: false on corrupt JSON');
    assert.strictEqual(s.get('count'), 99, 'reload() must keep existing in-memory data when disk JSON is corrupt');

    console.log('PASS test-p4-1-store-safety');
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
