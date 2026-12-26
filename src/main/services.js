'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const http = require('http');
const crypto = require('crypto');

/**
 * Discovers installed Google Chrome profiles from Local State.
 */
function getChromeProfiles() {
  const localAppData = process.env.LOCALAPPDATA || '';
  const localStatePath = path.join(localAppData, 'Google', 'Chrome', 'User Data', 'Local State');
  const profiles = [];
  if (fs.existsSync(localStatePath)) {
    try {
      const raw = JSON.parse(fs.readFileSync(localStatePath, 'utf8'));
      const infoCache = raw.profile?.info_cache || {};
      for (const [folderName, data] of Object.entries(infoCache)) {
        profiles.push({
          folder: folderName,
          name: data.name || folderName,
          email: data.user_name || '',
          hostedDomain: data.hosted_domain || '',
          avatarIcon: data.avatar_icon || '',
          isDefault: folderName === 'Default',
        });
      }
    } catch (err) {
      console.error('[browser] Failed to parse Chrome Local State:', err.message);
    }
  }
  return profiles;
}

/**
 * Finds the installed Chrome executable path on Windows.
 */
function findChromeExecutable() {
  const candidates = [
    path.join(process.env.PROGRAMFILES || 'C:\\Program Files', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    path.join(process.env.LOCALAPPDATA || '', 'Google', 'Chrome', 'Application', 'chrome.exe'),
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  ];
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  return null;
}

function getNodeExecutable() {
  if (process.platform !== 'win32') return 'node';
  const candidates = [
    'C:\\Program Files\\nodejs\\node.exe',
    'C:\\Program Files (x86)\\nodejs\\node.exe',
    process.env.NODE_PATH,
  ];
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  return 'node';
}

function createBrowserLauncher({ settings, defaults, shell, debugLog }) {
  const recentOpenedUrls = new Map();

  return function openExternalUrl(url) {
    if (typeof url !== 'string' || !url.trim()) return;
    url = url.trim();

    const now = Date.now();
    const lastTime = recentOpenedUrls.get(url);
    if (lastTime && (now - lastTime) < 1200) {
      debugLog(`[browser] Suppressed duplicate openExternalUrl within ${now - lastTime}ms for: ${url}`);
      return;
    }
    recentOpenedUrls.set(url, now);
    if (recentOpenedUrls.size > 100) {
      for (const [u, t] of recentOpenedUrls.entries()) {
        if (now - t > 10000) recentOpenedUrls.delete(u);
      }
    }

    if (!/^https?:\/\//i.test(url)) {
      shell.openExternal(url).catch((err) => console.error('[browser] shell.openExternal failed:', err.message));
      return;
    }

    const bCfg = settings.get('browser', defaults.browser || {}) || {};
    const mode = bCfg.mode || 'chrome_profile';

    if (mode === 'system') {
      shell.openExternal(url).catch((err) => console.error('[browser] shell.openExternal failed:', err.message));
      return;
    }

    const chromeExe = (bCfg.customPath && fs.existsSync(bCfg.customPath)) ? bCfg.customPath : findChromeExecutable();
    if (!chromeExe) {
      shell.openExternal(url).catch((err) => console.error('[browser] Chrome not found, fallback to shell.openExternal:', err.message));
      return;
    }

    let profileFolder = bCfg.chromeProfile;
    if (!profileFolder && bCfg.userEmail) {
      const profs = getChromeProfiles();
      const found = profs.find((p) => p.email && p.email.toLowerCase() === bCfg.userEmail.toLowerCase());
      if (found) profileFolder = found.folder;
    }

    if (!profileFolder) {
      const emailUser = (settings.get('email', {})?.user || settings.get('classroom', {})?.userEmail || '').trim().toLowerCase();
      if (emailUser) {
        const profs = getChromeProfiles();
        const found = profs.find((p) => p.email && p.email.toLowerCase() === emailUser);
        if (found) profileFolder = found.folder;
      }
    }

    if (!profileFolder) profileFolder = 'Default';

    try {
      const { spawn } = require('child_process');
      const proc = spawn(chromeExe, [`--profile-directory=${profileFolder}`, url], { detached: true, stdio: 'ignore' });
      proc.unref();
    } catch (err) {
      console.error('[browser] spawn Chrome failed, fallback to shell.openExternal:', err.message);
      shell.openExternal(url).catch(() => { });
    }
  };
}

function getOpenWaPaths(appRoot) {
  const candidates = [
    process.env.OPENWA_DIR,
    'C:\\Users\\ahmed\\Apps\\OpenWA-Server',
    path.join(os.homedir(), 'Apps', 'OpenWA-Server'),
    path.join(appRoot, 'src', 'core'),
  ].filter(Boolean);

  for (const dir of candidates) {
    const s1 = path.join(dir, 'server.js');
    if (fs.existsSync(s1)) return { dir, script: s1 };
    const s2 = path.join(dir, 'openwa-server.js');
    if (fs.existsSync(s2) && fs.existsSync(path.join(dir, 'node_modules'))) return { dir, script: s2 };
  }
  return { dir: 'C:\\Users\\ahmed\\Apps\\OpenWA-Server', script: 'C:\\Users\\ahmed\\Apps\\OpenWA-Server\\server.js' };
}

function createOpenWaKeyHelper(settings) {
  return function ensureOpenWaApiKey() {
    const wa = settings.get('whatsapp', {}) || {};
    if (wa.apiKey && String(wa.apiKey).length >= 16) return String(wa.apiKey);
    const token = crypto.randomBytes(32).toString('hex');
    settings.merge({ whatsapp: { ...wa, apiKey: token } });
    return token;
  };
}

function createOpenWaAuthDirHelper({ paths, appRoot, debugLog }) {
  return function getOpenWaAuthDir() {
    const target = path.join(paths.root, 'openwa-auth');
    try {
      if (!fs.existsSync(target)) {
        const legacy = path.join(getOpenWaPaths(appRoot).dir, 'auth_info');
        if (fs.existsSync(legacy) && fs.readdirSync(legacy).length > 0) {
          fs.cpSync(legacy, target, { recursive: true });
          debugLog('Migrated OpenWA auth_info to userData/openwa-auth (original kept).');
        } else {
          fs.mkdirSync(target, { recursive: true });
        }
      }
    } catch (err) {
      debugLog('OpenWA auth dir migration warning: ' + (err?.message || err));
    }
    return target;
  };
}

function createOpenWaStatusChecker({ openwaHeaders }) {
  return function checkOpenWaOnline() {
    return new Promise((resolve) => {
      const req = http.get('http://127.0.0.1:2785/api/sessions/default/status', {
        timeout: 1500,
        headers: openwaHeaders(),
      }, (res) => {
        let b = '';
        res.on('data', (c) => { b += c; });
        res.on('end', () => {
          try {
            const data = JSON.parse(b);
            resolve({ online: true, ...data });
          } catch {
            resolve({ online: true, status: 'UNKNOWN' });
          }
        });
      });
      req.on('error', () => resolve({ online: false, status: 'STOPPED' }));
      req.on('timeout', () => { req.destroy(); resolve({ online: false, status: 'TIMEOUT' }); });
    });
  };
}

module.exports = {
  getChromeProfiles,
  findChromeExecutable,
  getNodeExecutable,
  createBrowserLauncher,
  getOpenWaPaths,
  createOpenWaKeyHelper,
  createOpenWaAuthDirHelper,
  createOpenWaStatusChecker,
};
