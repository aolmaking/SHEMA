'use strict';

const assert = require('assert');
const { EventEmitter } = require('events');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const mainSrc = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');

const m = mainSrc.match(/let openwaStartPromise = null;[\s\S]*?\nasync function stopOpenWaServer\(\) \{[\s\S]*?\n\}/);
assert.ok(m, 'Expected startOpenWaServer and stopOpenWaServer block in main.js');
assert.ok(!m[0].includes('execSync'), 'stopOpenWaServer must not use execSync');
assert.ok(!m[0].includes('2785'), 'stopOpenWaServer must not blindly kill port 2785');

(async () => {
  let spawnCount = 0;
  let killedPids = [];
  let online = false;

  const ctx = {
    openwaChildProcess: null,
    checkOpenWaOnline: async () => ({ online }),
    getOpenWaPaths: () => ({ dir: 'C:\\fake', script: 'C:\\fake\\server.js' }),
    ensureOpenWaApiKey: () => 'test-openwa-key',
    getOpenWaAuthDir: () => 'C:\\fake\\openwa-auth',
    getNodeExecutable: () => 'node',
    debugLog: () => {},
    fs: { existsSync: () => true },
    process: { platform: 'win32', env: {} },
    setTimeout,
    clearTimeout,
    require: (name) => {
      assert.strictEqual(name, 'child_process');
      return {
        spawn: () => {
          spawnCount++;
          const child = new EventEmitter();
          child.pid = 4242 + spawnCount;
          child.killed = false;
          child.exitCode = null;
          child.signalCode = null;
          child.kill = () => {
            child.killed = true;
            child.exitCode = 0;
            killedPids.push(child.pid);
            setImmediate(() => child.emit('exit', 0));
          };
          online = true;
          return child;
        },
        execFile: () => { throw new Error('Should not need taskkill after clean SIGTERM'); },
      };
    },
  };
  vm.createContext(ctx);
  vm.runInContext(m[0], ctx);

  // 1. Concurrent startOpenWaServer() calls spawn ONLY ONCE
  const [r1, r2, r3] = await Promise.all([
    ctx.startOpenWaServer(),
    ctx.startOpenWaServer(),
    ctx.startOpenWaServer(),
  ]);
  assert.strictEqual(spawnCount, 1, `Expected 1 spawn for 3 concurrent calls, got ${spawnCount}`);
  assert.ok(r1.ok && r2.ok && r3.ok);

  // 2. stopOpenWaServer() kills ONLY our own child PID asynchronously
  const stopRes = await ctx.stopOpenWaServer();
  assert.strictEqual(stopRes.status, 'STOPPED');
  assert.deepStrictEqual(killedPids, [4243]);
  assert.strictEqual(ctx.openwaChildProcess, null);

  console.log('PASS test-p2-11-openwa-lifecycle');
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
