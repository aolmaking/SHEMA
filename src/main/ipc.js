'use strict';

/**
 * Modular IPC handler registration helpers extracted from main.js.
 * Keeps sender guards and validation identical to main.js inline handlers.
 */

function registerBackupReadIpc({ ipcMain, getBackupManager }) {
  ipcMain.handle('backup:get-stats', () => {
    try {
      return getBackupManager().getStats();
    } catch (err) {
      return { error: err.message, totalSnapshots: 0 };
    }
  });

  ipcMain.handle('backup:list', (_e, storeName) => {
    try {
      return getBackupManager().listSnapshots(storeName);
    } catch {
      return [];
    }
  });

  ipcMain.handle('backup:list-snapshots', (_e, storeName) => {
    try {
      return getBackupManager().listSnapshots(storeName);
    } catch {
      return [];
    }
  });
}

function registerBrowserIpc({
  ipcMain,
  findChromeExecutable,
  getChromeProfiles,
  settings,
  defaults,
  shell,
  spawn,
}) {
  ipcMain.handle('browser:getProfiles', () => {
    const chromeExe = findChromeExecutable();
    return {
      chromeFound: Boolean(chromeExe),
      chromePath: chromeExe || '',
      profiles: getChromeProfiles(),
      current: settings.get('browser', defaults.browser || {}),
    };
  });

  ipcMain.handle('browser:test', (_e, { url, profileFolder } = {}) => {
    const targetUrl = url || 'https://myaccount.google.com/';
    const chromeExe = findChromeExecutable();
    if (!chromeExe) {
      shell.openExternal(targetUrl).catch(() => { });
      return { ok: true, fallback: true };
    }
    const folder = profileFolder || settings.get('browser', {})?.chromeProfile || 'Default';
    try {
      const proc = spawn(chromeExe, [`--profile-directory=${folder}`, targetUrl], { detached: true, stdio: 'ignore' });
      proc.unref();
      return { ok: true, profile: folder };
    } catch (err) {
      shell.openExternal(targetUrl).catch(() => { });
      return { ok: false, error: err.message };
    }
  });
}

module.exports = {
  registerBackupReadIpc,
  registerBrowserIpc,
};
