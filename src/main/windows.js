'use strict';

/**
 * Secondary window lifecycle & broadcast controller.
 */
function createWindowManager({ windows, secondaryWindow, primaryArea, settings }) {
  let tafsirWin = null;
  let hadithWin = null;
  let taskWin = null;
  let eventWin = null;
  let settingsWin = null;
  let emailViewWin = null;
  let habitsDashboardWin = null;

  function openTafsir(key) {
    if (tafsirWin && !tafsirWin.isDestroyed()) {
      tafsirWin.webContents.send('tafsir:load', key);
      tafsirWin.show();
      tafsirWin.focus();
      return tafsirWin;
    }
    const area = primaryArea();
    tafsirWin = secondaryWindow({
      width: Math.min(600, Math.round(area.width * 0.5)),
      height: Math.min(700, Math.round(area.height * 0.86)),
      minWidth: 380, minHeight: 360,
      file: 'tafsir.html', query: { key }, label: 'tafsir',
      alwaysOnTop: settings.get('alwaysOnTop'),
    });
    tafsirWin.on('closed', () => { tafsirWin = null; });
    return tafsirWin;
  }

  function openHadith(id) {
    if (hadithWin && !hadithWin.isDestroyed()) {
      hadithWin.webContents.send('hadith:load', id);
      hadithWin.show();
      hadithWin.focus();
      return hadithWin;
    }
    const area = primaryArea();
    hadithWin = secondaryWindow({
      width: Math.min(600, Math.round(area.width * 0.5)),
      height: Math.min(700, Math.round(area.height * 0.86)),
      minWidth: 380, minHeight: 360,
      file: 'hadith.html', query: { id }, label: 'hadith',
      alwaysOnTop: settings.get('alwaysOnTop'),
    });
    hadithWin.on('closed', () => { hadithWin = null; });
    return hadithWin;
  }

  function openTask(id) {
    if (taskWin && !taskWin.isDestroyed()) {
      taskWin.webContents.send('task:load', id);
      taskWin.show();
      taskWin.focus();
      return taskWin;
    }
    taskWin = secondaryWindow({
      width: 420, height: 600, minWidth: 340, minHeight: 380,
      file: 'task.html', query: { id }, label: 'task',
      alwaysOnTop: settings.get('alwaysOnTop'),
    });
    taskWin.on('closed', () => { taskWin = null; });
    return taskWin;
  }

  function openEventWindow(opts = {}) {
    const query = {};
    if (typeof opts === 'string') {
      query.id = opts;
    } else if (typeof opts === 'object' && opts !== null) {
      if (opts.id || opts.eventId) query.id = opts.id || opts.eventId;
      if (opts.date || opts.defaultDate) query.date = opts.date || opts.defaultDate;
      if (opts.title || opts.defaultTitle) query.title = opts.title || opts.defaultTitle;
    }

    if (eventWin && !eventWin.isDestroyed()) {
      eventWin.webContents.send('event:load', opts);
      eventWin.show();
      eventWin.focus();
      return eventWin;
    }
    const area = primaryArea();
    eventWin = secondaryWindow({
      width: Math.min(540, Math.round(area.width * 0.48)),
      height: Math.min(740, Math.round(area.height * 0.90)),
      minWidth: 420, minHeight: 480,
      file: 'event.html', query: Object.keys(query).length ? query : null, label: 'event',
      alwaysOnTop: settings.get('alwaysOnTop'),
    });
    eventWin.on('closed', () => { eventWin = null; });
    return eventWin;
  }

  function openSettings(section) {
    if (settingsWin && !settingsWin.isDestroyed()) {
      if (section) settingsWin.webContents.send('settings:section', section);
      settingsWin.show();
      settingsWin.focus();
      return settingsWin;
    }
    const area = primaryArea();
    settingsWin = secondaryWindow({
      width: 660,
      height: Math.min(780, Math.round(area.height * 0.94)),
      minWidth: 500, minHeight: 480,
      file: 'settings.html', query: section ? { section } : null, label: 'settings',
    });
    settingsWin.on('closed', () => { settingsWin = null; });
    return settingsWin;
  }

  function openEmailViewer(dataOrUid) {
    const uid = typeof dataOrUid === 'object' && dataOrUid !== null ? dataOrUid.uid : (typeof dataOrUid === 'string' || typeof dataOrUid === 'number' ? dataOrUid : '');
    const payload = typeof dataOrUid === 'object' && dataOrUid !== null ? dataOrUid : { uid: String(dataOrUid || '') };
    const targetMode = payload.mode || (payload.reply ? 'reply' : (uid ? 'read' : 'compose'));
    if (emailViewWin && !emailViewWin.isDestroyed()) {
      emailViewWin.webContents.send('email-view:load', { ...payload, mode: targetMode });
      emailViewWin.show();
      emailViewWin.focus();
      return emailViewWin;
    }
    const area = primaryArea();
    emailViewWin = secondaryWindow({
      width: Math.min(840, Math.round(area.width * 0.65)),
      height: Math.min(820, Math.round(area.height * 0.90)),
      minWidth: 480, minHeight: 440,
      file: 'email-view.html',
      query: {
        uid: String(uid || ''),
        subject: String(payload.subject || ''),
        from: String(payload.from || ''),
        fromEmail: String(payload.fromEmail || ''),
        date: String(payload.date || ''),
        reply: payload.reply ? '1' : '0',
        mode: String(targetMode),
      },
      label: 'email-view',
      alwaysOnTop: settings.get('alwaysOnTop'),
    });
    emailViewWin.on('closed', () => { emailViewWin = null; });
    return emailViewWin;
  }

  function openHabitsDashboardWindow(opts = {}) {
    if (habitsDashboardWin && !habitsDashboardWin.isDestroyed()) {
      habitsDashboardWin.webContents.send('habits:dashboard-opts', opts);
      habitsDashboardWin.show();
      habitsDashboardWin.focus();
      return habitsDashboardWin;
    }
    const area = primaryArea();
    habitsDashboardWin = secondaryWindow({
      width: Math.min(1160, Math.round(area.width * 0.90)),
      height: Math.min(880, Math.round(area.height * 0.92)),
      minWidth: 720, minHeight: 520,
      file: 'habits-dashboard.html',
      label: 'habits-dashboard',
      alwaysOnTop: settings.get('alwaysOnTop'),
    });
    if (opts && Object.keys(opts).length > 0) {
      habitsDashboardWin.webContents.once('did-finish-load', () => {
        try {
          if (habitsDashboardWin && !habitsDashboardWin.isDestroyed()) {
            habitsDashboardWin.webContents.send('habits:dashboard-opts', opts);
          }
        } catch (_) { }
      });
    }
    habitsDashboardWin.on('closed', () => { habitsDashboardWin = null; });
    return habitsDashboardWin;
  }

  function allWindows() {
    const list = windows ? [...windows.values()] : [];
    for (const w of [tafsirWin, taskWin, hadithWin, eventWin, settingsWin, emailViewWin, habitsDashboardWin]) {
      if (w && !w.isDestroyed()) list.push(w);
    }
    return list.filter((w) => w && !w.isDestroyed());
  }

  function broadcast(channel, payload) {
    for (const w of allWindows()) {
      try {
        if (!w.isDestroyed() && w.webContents && !w.webContents.isDestroyed()) {
          w.webContents.send(channel, payload);
        }
      } catch { }
    }
  }

  function applyWindowLevel() {
    const onTop = Boolean(settings.get('alwaysOnTop'));
    for (const w of allWindows()) w.setAlwaysOnTop(onTop);
  }

  return {
    openTafsir,
    openHadith,
    openTask,
    openEventWindow,
    openSettings,
    openEmailViewer,
    openHabitsDashboardWindow,
    allWindows,
    broadcast,
    applyWindowLevel,
    getSecondary: () => ({ tafsirWin, hadithWin, taskWin, eventWin, settingsWin, emailViewWin, habitsDashboardWin }),
  };
}

module.exports = { createWindowManager };
