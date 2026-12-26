'use strict';

const path = require('path');

function fmtRemaining(ms) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function createTrayController({
  app,
  Tray,
  Menu,
  nativeImage,
  appRoot,
  T,
  WIDGETS,
  titleOf,
  widgetSetting,
  setWidgetVisible,
  broadcast,
  publicSettings,
  pomodoro,
  refreshQuran,
  bringToFront,
  resetLayout,
  arrangeMiniWidgets,
  startMarqueeMode,
  selectAllMiniWidgets,
  openSettings,
  onQuit,
}) {
  let tray = null;

  function trayImage() {
    const img = nativeImage.createFromPath(path.join(appRoot, 'assets', 'tray.png'));
    return img.isEmpty() ? nativeImage.createEmpty() : img.resize({ width: 16, height: 16 });
  }

  function updateTrayTooltip() {
    if (!tray) return;
    const snap = pomodoro.snapshot();
    if (snap.status === 'running' || snap.status === 'paused') {
      const name = snap.mode === 'focus' ? snap.config.label : T(`mode.${snap.mode}`);
      const state = snap.status === 'paused' ? T('tray.paused') : '';
      tray.setToolTip(`${T('app')}\n${name}: ${fmtRemaining(snap.remaining)}${state}`);
    } else {
      tray.setToolTip(T('app'));
    }
  }

  function rebuildTray() {
    if (!tray) return;
    const snap = pomodoro.snapshot();
    const widgetItems = Object.keys(WIDGETS).filter((id) => id !== 'folder').map((id) => ({
      label: titleOf(id),
      type: 'checkbox',
      checked: Boolean(widgetSetting(id)?.visible),
      click: (i) => {
        setWidgetVisible(id, i.checked);
        broadcast('settings:changed', publicSettings());
      },
    }));
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: T('app'), enabled: false },
      { type: 'separator' },
      ...widgetItems,
      { type: 'separator' },
      {
        label: T(snap.status === 'running' ? 'tray.timerPause' : snap.status === 'paused' ? 'tray.timerResume' : 'tray.timerStart'),
        accelerator: 'Ctrl+Alt+P',
        click: () => pomodoro.toggle(),
      },
      { label: T('tray.timerReset'), click: () => pomodoro.reset() },
      { label: T('menu.newAyah'), accelerator: 'Ctrl+Alt+Q', click: () => refreshQuran(true) },
      { type: 'separator' },
      { label: T('tray.front'), accelerator: 'Ctrl+Alt+W', click: bringToFront },
      { label: T('tray.arrange'), click: resetLayout },
      { label: T('tray.arrangeMini') || 'محاذاة الأيقونات مع الشبكة', click: () => arrangeMiniWidgets() },
      { label: '🔲 تحديد مستطيلي للأيقونات (Marquee Select)', click: () => startMarqueeMode() },
      { label: '⊞ تحديد جميع الأيقونات ككتلة واحدة', click: () => selectAllMiniWidgets() },
      { label: T('menu.settings'), click: () => openSettings() },
      { type: 'separator' },
      { label: T('tray.quit'), click: () => { if (onQuit) onQuit(); app.quit(); } },
    ]));
  }

  function createTray() {
    tray = new Tray(trayImage());
    tray.on('click', bringToFront);
    tray.on('double-click', () => openSettings());
    updateTrayTooltip();
    rebuildTray();
    return tray;
  }

  return {
    trayImage,
    fmtRemaining,
    updateTrayTooltip,
    rebuildTray,
    createTray,
    getTray: () => tray,
  };
}

module.exports = {
  fmtRemaining,
  createTrayController,
};
