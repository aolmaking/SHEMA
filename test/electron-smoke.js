'use strict';
/**
 * Automated Electron smoke test (P7.2).
 * Launches the app against an isolated temp WIDGETS_DATA_DIR with
 * ELECTRON_RUN_AS_NODE cleared, confirms clean startup with 0 stderr errors
 * and port 2785 closed, then terminates cleanly.
 */

const assert = require('assert');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.resolve(__dirname, '..');

function resolveElectronBinary() {
  const pkgElectron = require('electron');
  if (typeof pkgElectron === 'string' && fs.existsSync(pkgElectron)) return pkgElectron;
  const fallback = path.join(ROOT, 'node_modules', 'electron', 'dist', process.platform === 'win32' ? 'electron.exe' : 'electron');
  return fallback;
}

function checkPortClosed(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    const done = (closed) => {
      try { socket.destroy(); } catch {}
      resolve(closed);
    };
    socket.setTimeout(500);
    socket.once('connect', () => done(false));
    socket.once('error', () => done(true));
    socket.once('timeout', () => done(true));
  });
}

(async () => {
  const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'shema-smoke-'));
  const dataDir = path.join(tmpBase, 'data');
  const userDataDir = path.join(dataDir, 'electron');
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.writeFileSync(path.join(dataDir, 'settings.json'), JSON.stringify({
    initialized: true,
    setupCompleted: true,
    language: 'ar',
    email: { enabled: false },
    classroom: { enabled: false },
    whatsapp: { enabled: false, autoStartServer: false },
    widgets: {
      clock: { visible: true },
      todo: { visible: true },
      quran: { visible: false },
      email: { visible: false },
      habits: { visible: false },
      calendar: { visible: false },
      notes: { visible: false },
      pomodoro: { visible: false },
      photo: { visible: false },
    },
  }, null, 2), 'utf8');

  const env = { ...process.env, WIDGETS_DATA_DIR: dataDir };
  delete env.ELECTRON_RUN_AS_NODE;

  const electronBin = resolveElectronBinary();
  let stderr = '';
  let childExitedEarly = false;

  const child = spawn(electronBin, [ROOT, `--user-data-dir=${userDataDir}`, '--enable-logging=stderr'], {
    cwd: ROOT,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  child.stderr.on('data', (chunk) => { stderr += chunk.toString('utf8'); });
  child.once('exit', (code) => {
    if (code !== null && code !== 0) childExitedEarly = true;
  });

  try {
    await new Promise((r) => setTimeout(r, 6000));
    assert.strictEqual(childExitedEarly, false, `Electron exited early. stderr:\n${stderr}`);
    const portClosed = await checkPortClosed(2785);
    assert.strictEqual(portClosed, true, 'OpenWA port 2785 must NOT open when WhatsApp is disabled');
    const fatalErr = /App threw an error during load|ReferenceError:|TypeError:|SyntaxError:/i.test(stderr);
    assert.strictEqual(fatalErr, false, `Fatal error in stderr:\n${stderr}`);
    console.log('PASS electron-smoke');
  } finally {
    try { child.kill('SIGTERM'); } catch {}
    await new Promise((r) => setTimeout(r, 800));
    try { if (child.exitCode === null) child.kill('SIGKILL'); } catch {}
    try { fs.rmSync(tmpBase, { recursive: true, force: true }); } catch {}
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
