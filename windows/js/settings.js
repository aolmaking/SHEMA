'use strict';
/* Settings window. Every control writes through immediately, so the widgets
   update while the user is still dragging a slider. */

const { $, el, icon, boot, closeWindow, applySettings, debounce, t, strings, lang, digits } = window.UI;
const $$ = (typeof window.UI?.$$ === 'function') ? window.UI.$$ : (sel, root = document) => Array.from(root.querySelectorAll(sel));

// i18n dictionary moved to windows/i18n/settings-{ar,en}.json and loaded via js/settings-i18n.js

const en = () => lang() === 'en';

let s = {};
let sources = null;
let catalog = {};

const WIDGET_ORDER = ['clock', 'pomodoro', 'calendar', 'habits', 'quran', 'todo', 'notes', 'email', 'photo'];
const FONT_ITEMS = [...WIDGET_ORDER, 'tafsir', 'hadith', 'task', 'settings'];

// Font choices; each card previews itself in its own face.
const FONT_CHOICES = {
  fontUi: [
    ['plex', 'IBM Plex', "'IBM Plex Sans Arabic'"], ['cairo', 'Cairo', "'Cairo'"], ['tajawal', 'Tajawal', "'Tajawal'"],
    ['almarai', 'Almarai', "'Almarai'"], ['readex', 'Readex Pro', "'Readex Pro'"], ['kufi', 'Noto Kufi', "'Noto Kufi Arabic'"],
    ['messiri', 'El Messiri', "'El Messiri'"], ['naskh', 'Noto Naskh', "'Noto Naskh Arabic'"], ['system', 'Segoe UI', "'Segoe UI'"],
  ],
  fontRead: [
    ['naskh', 'Noto Naskh', "'Noto Naskh Arabic'"], ['amiri', 'Amiri', "'Amiri'"], ['scheherazade', 'Scheherazade', "'Scheherazade New'"],
    ['plex', 'IBM Plex', "'IBM Plex Sans Arabic'"], ['cairo', 'Cairo', "'Cairo'"], ['tajawal', 'Tajawal', "'Tajawal'"],
    ['readex', 'Readex Pro', "'Readex Pro'"], ['kufi', 'Noto Kufi', "'Noto Kufi Arabic'"],
  ],
  fontQuran: [
    ['amiri-quran', 'Amiri Quran', "'Amiri Quran'"], ['scheherazade', 'Scheherazade', "'Scheherazade New'"],
    ['amiri', 'Amiri', "'Amiri'"], ['naskh', 'Noto Naskh', "'Noto Naskh Arabic'"],
  ],
  fontNum: [
    ['plex', 'IBM Plex', "'IBM Plex Sans Arabic'"], ['outfit', 'Outfit', "'Outfit'"], ['readex', 'Readex Pro', "'Readex Pro'"],
    ['cairo', 'Cairo', "'Cairo'"], ['kufi', 'Noto Kufi', "'Noto Kufi Arabic'"], ['tajawal', 'Tajawal', "'Tajawal'"],
    ['system', 'Segoe UI', "'Segoe UI'"],
  ],
};
const SAMPLES = {
  get fontUi() { return en() ? 'Aa Bb 123' : 'أبجد هوز Aa'; },
  get fontRead() { return en() ? 'Reading Text' : 'حُسنُ الخُلُق'; },
  get fontQuran() { return 'أَبْجَدْ هَوَّزْ'; },
  get fontNum() { return '12:45'; },
};
const TINTS = ['', '#7FB2E5', '#8FD3C1', '#F2C27B', '#E8A0B4', '#B7A6E8', '#2B3A55', '#FFFFFF'];
const LOOK_DEFAULTS = {
  fontUi: 'plex', fontRead: 'naskh', fontQuran: 'amiri-quran', fontNum: 'plex',
  uiWeight: 400, numWeight: 300, numSpacing: -0.02, lineHeight: 1,
  density: 'normal', edge: 1, borderWidth: 1, grain: true, hover: 1, motion: 1,
  tint: '', tintStrength: 0.25, contrast: 'normal', sheenRadius: 240,
  fontColor: 'inherit',
};
const THEMES = ['glass', 'waterglass', 'smoke', 'midnight', 'daylight', 'sand', 'aurora', 'cyber', 'oled', 'notebook'];
const HIDE_CHOICES = [0, 1, 3, 6, 12, 24, 48, 168];
const INTERVALS = [1, 3, 4, 6, 8, 12, 24];

// Vivid, curated Apple/macOS-inspired rich accent palettes
const ACCENTS = [
  '#2563EB', '#0284C7', '#059669', '#10B981',
  '#D97706', '#EA580C', '#E11D48', '#C026D3',
  '#7C3AED', '#4F46E5', '#475569', '#3E7CBE',
];

// Rich typography font colors (presets + custom color picker + inherit/auto chip)
const FONT_COLORS = [
  '#000000', '#111827', '#374151', '#64748B',
  '#FFFFFF', '#F1F5F9', '#FEF3C7',
  '#F59E0B', '#10B981', '#06B6D4',
  '#38BDF8', '#3B82F6', '#8B5CF6', '#EC4899', '#EF4444',
];

const push = debounce(async (patch) => {
  s = await window.widgets.settings.set(patch);
  applySettings(s);
}, 90);

/** Update locally first so the window itself reacts without waiting. */
function set(patch, { immediate = false } = {}) {
  Object.assign(s, patch);
  applySettings(s);
  if (immediate) {
    window.widgets.settings.set(patch).then((next) => { s = next; applySettings(s); });
  } else {
    push(patch);
  }
}

function setGroup(key, patch) {
  s[key] = { ...(s[key] || {}), ...patch };
  set({ [key]: { ...s[key] } }, { immediate: true });
}

const pct = (v) => `${digits(v)}%`;

/* ---------- appearance scope state & helpers ---------- */

let currentScope = 'global';

const PARENT_WIDGET = {
  'habits-dashboard': 'habits',
  'task': 'todo',
  'event': 'calendar',
  'email-view': 'email',
  'tafsir': 'quran',
  'hadith': 'quran',
};

function getScopedStyles(scope = currentScope) {
  if (scope === 'global') return null;
  const parent = PARENT_WIDGET[scope];
  return Object.assign({}, (parent ? s.widgetStyles?.[parent] : null) || {}, s.widgetStyles?.[scope] || {});
}

function getEffectiveTheme(scope = currentScope) {
  if (scope === 'global') return s.theme || 'glass';
  const parent = PARENT_WIDGET[scope];
  return s.widgetStyles?.[scope]?.theme || (parent && s.widgetStyles?.[parent]?.theme) || s.theme || 'glass';
}

function getEffectiveAccent(scope = currentScope) {
  if (scope === 'global') return s.accent || '#3E7CBE';
  const parent = PARENT_WIDGET[scope];
  return s.widgetStyles?.[scope]?.accent || (parent && s.widgetStyles?.[parent]?.accent) || s.accent || '#3E7CBE';
}

function getEffectiveRadius(scope = currentScope) {
  if (scope === 'global') return s.radius ?? 22;
  const parent = PARENT_WIDGET[scope];
  const r = s.widgetStyles?.[scope]?.radius ?? (parent ? s.widgetStyles?.[parent]?.radius : undefined);
  return (r !== undefined && r !== null && r !== 'inherit') ? Number(r) : (s.radius ?? 22);
}

function getEffectiveGlass(scope = currentScope) {
  if (scope === 'global') {
    return s.glass?.widgets ?? 0.12;
  }
  const parent = PARENT_WIDGET[scope];
  const ws = s.widgetStyles?.[scope] || (parent ? s.widgetStyles?.[parent] : null);
  if (ws && ws.glass !== undefined && ws.glass !== null && ws.glass !== 'inherit') {
    return Number(ws.glass);
  }
  const FULL_WINDOWS = ['tafsir', 'settings', 'task', 'hadith', 'email-view', 'habits-dashboard', 'event'];
  if (FULL_WINDOWS.includes(scope)) {
    return s.glass?.windows ?? 0.75;
  }
  return s.glass?.widgets ?? 0.12;
}

function getEffectiveScale(scope = currentScope) {
  if (scope === 'global') return 1;
  const parent = PARENT_WIDGET[scope];
  const ws = s.widgetStyles?.[scope] || (parent ? s.widgetStyles?.[parent] : null);
  if (ws && ws.fontScale !== undefined && ws.fontScale !== null && ws.fontScale !== 'inherit') {
    return Number(ws.fontScale);
  }
  return 1;
}

function getEffectiveFont(key, scope = currentScope) {
  const l = look();
  if (scope === 'global') return l[key] || LOOK_DEFAULTS[key];
  const parent = PARENT_WIDGET[scope];
  const ws = s.widgetStyles?.[scope] || (parent ? s.widgetStyles?.[parent] : null);
  if (ws && ws[key] && ws[key] !== 'inherit') {
    return ws[key];
  }
  return l[key] || LOOK_DEFAULTS[key];
}

function getEffectiveLookProp(key, scope = currentScope) {
  const l = look();
  if (scope === 'global') return l[key];
  const parent = PARENT_WIDGET[scope];
  const ws = s.widgetStyles?.[scope] || (parent ? s.widgetStyles?.[parent] : null);
  if (ws && ws[key] !== undefined && ws[key] !== null && ws[key] !== 'inherit') {
    return ws[key];
  }
  return l[key];
}

function getEffectiveFontColor(scope = currentScope) {
  const val = getEffectiveLookProp('fontColor', scope);
  return val || 'inherit';
}

function saveScopedStyle(key, value) {
  if (currentScope === 'global') return;
  s.widgetStyles = s.widgetStyles || {};
  s.widgetStyles[currentScope] = s.widgetStyles[currentScope] || {};
  if (value === 'inherit' || value === undefined || value === null) {
    delete s.widgetStyles[currentScope][key];
    if (Object.keys(s.widgetStyles[currentScope]).length === 0) {
      delete s.widgetStyles[currentScope];
    }
  } else {
    s.widgetStyles[currentScope][key] = value;
  }
  set({ widgetStyles: { ...s.widgetStyles } }, { immediate: true });
}

function syncAppearanceScopeUI() {
  const select = $('#appearanceScopeSelect');
  if (select && select.value !== currentScope) {
    select.value = currentScope;
  }

  const isGlobal = currentScope === 'global';
  const pill = $('#scopeStatusPill');
  const resetBtn = $('#scopeResetBtn');
  const hintText = $('#scopeHintText');
  const glassWidgetsRow = $('#glassWidgetsRow');
  const glassWindowsRow = $('#glassWindowsRow');
  const scopeGlassRow = $('#scopeGlassRow');
  const scopeFontScaleRow = $('#scopeFontScaleRow');

  const curStyle = !isGlobal ? s.widgetStyles?.[currentScope] : null;
  const hasCustom = Boolean(curStyle && Object.keys(curStyle).length > 0);

  if (isGlobal) {
    if (pill) {
      pill.textContent = t('s.scopeStatusGlobal');
      pill.classList.remove('is-custom');
    }
    if (resetBtn) resetBtn.style.display = 'none';
    if (hintText) hintText.textContent = t('s.scopeHintGlobal');
    if (glassWidgetsRow) glassWidgetsRow.style.display = '';
    if (glassWindowsRow) glassWindowsRow.style.display = '';
    if (scopeGlassRow) scopeGlassRow.style.display = 'none';
    if (scopeFontScaleRow) scopeFontScaleRow.style.display = 'none';
  } else {
    let targetName = currentScope;
    if (select) {
      const opt = select.querySelector(`option[value="${currentScope}"]`);
      if (opt) targetName = opt.textContent.trim();
    }

    if (pill) {
      if (hasCustom) {
        pill.textContent = t('s.scopeStatusCustom');
        pill.classList.add('is-custom');
      } else {
        pill.textContent = t('s.scopeStatusInherit');
        pill.classList.remove('is-custom');
      }
    }
    if (resetBtn) {
      resetBtn.style.display = hasCustom ? '' : 'none';
      resetBtn.textContent = t('s.resetToGlobal');
    }
    if (hintText) {
      hintText.textContent = hasCustom
        ? t('s.scopeHintCustom', { name: targetName })
        : t('s.scopeHintInherit');
    }
    if (glassWidgetsRow) glassWidgetsRow.style.display = 'none';
    if (glassWindowsRow) glassWindowsRow.style.display = 'none';
    if (scopeGlassRow) {
      scopeGlassRow.style.display = '';
      const gVal = Math.round(getEffectiveGlass() * 100);
      const input = $('#scopeGlass');
      const out = $('#scopeGlassOut');
      if (input) input.value = String(gVal);
      if (out) out.textContent = pct(gVal);
    }
    if (scopeFontScaleRow) {
      scopeFontScaleRow.style.display = '';
      const scVal = Math.round(getEffectiveScale() * 100);
      const input = $('#scopeFontScale');
      const out = $('#scopeFontScaleOut');
      if (input) input.value = String(scVal);
      if (out) out.textContent = pct(scVal);
    }
  }

  // Pure 100% Transparency option specifically for Clock widget
  const isClock = currentScope === 'clock';
  const scopeClockRow = $('#scopeClockPureTransparentRow');
  const scopeClockHint = $('#scopeClockPureTransparentHint');
  if (scopeClockRow) {
    scopeClockRow.style.display = isClock ? '' : 'none';
    if (isClock) {
      const sw = $('#scopeClockPureTransparent');
      const isUltra = s.clock?.ultraTransparent !== false;
      if (sw) {
        sw.classList.toggle('on', isUltra);
        if (!sw._bound) {
          sw._bound = true;
          sw.onclick = () => {
            const next = !(s.clock?.ultraTransparent !== false);
            setGroup('clock', { ultraTransparent: next });
            sw.classList.toggle('on', next);
            syncAppearanceScopeUI();
            const secSwitch = $('#clockUltraTransparent');
            if (secSwitch) secSwitch.classList.toggle('on', next);
          };
        }
      }
      if (scopeGlassRow) {
        const input = $('#scopeGlass');
        if (input) input.disabled = isUltra;
        scopeGlassRow.style.opacity = isUltra ? '0.45' : '1';
        const out = $('#scopeGlassOut');
        if (out && isUltra) out.textContent = `${pct(Math.round(getEffectiveGlass() * 100))} (100% شفاف)`;
      }
    }
  }
  if (scopeClockHint) {
    scopeClockHint.style.display = isClock ? '' : 'none';
  }

  // Pure 100% Transparency option specifically for Pomodoro widget
  const isPomodoro = currentScope === 'pomodoro';
  const scopePomoRow = $('#scopePomodoroPureTransparentRow');
  const scopePomoHint = $('#scopePomodoroPureTransparentHint');
  if (scopePomoRow) {
    scopePomoRow.style.display = isPomodoro ? '' : 'none';
    if (isPomodoro) {
      const sw = $('#scopePomodoroPureTransparent');
      const isUltra = s.pomodoro?.ultraTransparent === true;
      if (sw) {
        sw.classList.toggle('on', isUltra);
        if (!sw._bound) {
          sw._bound = true;
          sw.onclick = () => {
            const next = !(s.pomodoro?.ultraTransparent === true);
            setGroup('pomodoro', { ultraTransparent: next });
            sw.classList.toggle('on', next);
            syncAppearanceScopeUI();
            const secSwitch = $('#pUltraTransparent');
            if (secSwitch) secSwitch.classList.toggle('on', next);
          };
        }
      }
      if (scopeGlassRow) {
        const input = $('#scopeGlass');
        if (input) input.disabled = isUltra;
        scopeGlassRow.style.opacity = isUltra ? '0.45' : '1';
        const out = $('#scopeGlassOut');
        if (out && isUltra) out.textContent = `${pct(Math.round(getEffectiveGlass() * 100))} (100% شفاف)`;
      }
    }
  }
  if (scopePomoHint) {
    scopePomoHint.style.display = isPomodoro ? '' : 'none';
  }

  if (!isClock && !isPomodoro && scopeGlassRow) {
    const input = $('#scopeGlass');
    if (input) input.disabled = false;
    scopeGlassRow.style.opacity = '1';
  }

  markThemes();
  markSwatches();
  markFontColorSwatches();

  // Update Radius
  const rad = getEffectiveRadius();
  const radInput = $('#radius');
  const radOut = $('#radiusOut');
  if (radInput) radInput.value = String(rad);
  if (radOut) radOut.textContent = `${digits(rad)}px`;

  // Update Font Cards
  markFontCards();

  // Update Typography
  syncTypographyControls();

  // Update Look & Motion
  syncLookControls();

  // Sync with Widgets tab selector if open
  if ($('#wStyleSelect') && !isGlobal && currentScope !== 'settings') {
    $('#wStyleSelect').value = currentScope;
    if (typeof window._updateWStyleSelectTab === 'function') {
      window._updateWStyleSelectTab(currentScope);
    }
  }
}

/* ---------- builders ---------- */

function buildThemes() {
  const curTheme = getEffectiveTheme();
  $('#themes').replaceChildren(...THEMES.map((id) =>
    el('button', {
      class: `theme-card${curTheme === id ? ' on' : ''}`,
      dataset: { theme: id },
      title: t(`s.th.${id}`),
      onclick: () => {
        if (currentScope === 'global') {
          set({ theme: id }, { immediate: true });
        } else {
          saveScopedStyle('theme', id);
        }
        markThemes();
        syncAppearanceScopeUI();
      },
    },
      el('div', { class: `theme-swatch sw-${id}` }),
      el('span', { class: 'theme-name', text: t(`s.th.${id}`) })
    )
  ));
}

function markThemes() {
  const activeTheme = getEffectiveTheme();
  document.querySelectorAll('.theme-card').forEach((c) =>
    c.classList.toggle('on', c.dataset.theme === activeTheme));
}

function buildSwatches() {
  const curAccent = getEffectiveAccent().toLowerCase();
  $('#swatches').replaceChildren(...ACCENTS.map((c) =>
    el('button', {
      class: `swatch${curAccent === c.toLowerCase() ? ' on' : ''}`,
      style: `background:${c}`,
      dataset: { color: c },
      title: c,
      onclick: () => { setAccent(c); },
    })
  ));
}

function markSwatches() {
  const color = getEffectiveAccent();
  document.querySelectorAll('#swatches .swatch').forEach((n) =>
    n.classList.toggle('on', n.dataset.color.toLowerCase() === color.toLowerCase()));
  if ($('#accentPick')) $('#accentPick').value = color;
  if ($('#accentHex')) $('#accentHex').textContent = color.toUpperCase();
}

function setAccent(color) {
  if (currentScope === 'global') {
    set({ accent: color }, { immediate: true });
  } else {
    saveScopedStyle('accent', color);
  }
  markSwatches();
  syncAppearanceScopeUI();
}

function buildFontColorSwatches() {
  const swatchesEl = $('#fontColorSwatches');
  if (!swatchesEl) return;
  const curColor = (getEffectiveFontColor() || 'inherit').toLowerCase();
  swatchesEl.replaceChildren(...FONT_COLORS.map((c) =>
    el('button', {
      class: `swatch font-color-swatch${curColor === c.toLowerCase() ? ' on' : ''}`,
      style: `background:${c};${c === '#FFFFFF' || c === '#F1F5F9' ? 'box-shadow:inset 0 0 0 1px #cbd5e1;' : ''}`,
      dataset: { color: c },
      title: c,
      onclick: () => { setFontColor(c); },
    })
  ));
}

function markFontColorSwatches() {
  const color = (getEffectiveFontColor() || 'inherit').toLowerCase();
  const isInherit = color === 'inherit' || !color;
  document.querySelectorAll('#fontColorSwatches .swatch').forEach((n) =>
    n.classList.toggle('on', !isInherit && n.dataset.color.toLowerCase() === color));
  const resetBtn = $('#fontColorResetBtn');
  if (resetBtn) resetBtn.classList.toggle('active', isInherit);
  if ($('#fontColorPick')) {
    $('#fontColorPick').value = isInherit ? '#000000' : color;
  }
  if ($('#fontColorHex')) {
    $('#fontColorHex').textContent = isInherit ? t('s.fontColorDefault') : color.toUpperCase();
  }
  const wSelect = $('#wStyleFontColor');
  if (wSelect) {
    wSelect.value = isInherit ? 'inherit' : color;
  }
}

function setFontColor(color) {
  if (currentScope === 'global') {
    if (color === 'inherit') {
      const l = { ...(s.look || {}) };
      delete l.fontColor;
      setGroup('look', l);
    } else {
      setGroup('look', { fontColor: color });
    }
  } else {
    saveScopedStyle('fontColor', color);
  }
  markFontColorSwatches();
  syncAppearanceScopeUI();
}

function switchEl(id, value, onToggle) {
  const b = typeof id === 'string' ? $(id) : id;
  b.setAttribute('aria-checked', value ? 'true' : 'false');
  b.onclick = () => {
    const next = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', next ? 'true' : 'false');
    onToggle(next);
  };
}

function range(id, outId, value, format, onInput) {
  const r = typeof id === 'string' ? $(id) : id;
  const o = typeof outId === 'string' ? $(outId) : outId;
  r.value = String(value);
  o.textContent = format(value);
  r.oninput = () => {
    const v = Number(r.value);
    o.textContent = format(v);
    onInput(v);
  };
}

function hoursLabel(h) {
  if (h === 0) return t('s.never');
  if (h === 1) return t('s.hour1');
  if (h === 24) return t('s.day1');
  if (h === 48) return t('s.days2');
  if (h === 168) return t('s.week');
  return t(h <= 10 ? 's.hours' : 's.hoursMany', { n: digits(h) });
}

function buildGlass() {
  const g = s.glass || {};
  range('#glassWidgets', '#glassWidgetsOut', Math.round((g.widgets ?? 0.12) * 100), pct,
    (v) => setGroup('glass', { widgets: v / 100 }));
  range('#glassWindows', '#glassWindowsOut', Math.round((g.windows ?? 0.75) * 100), pct,
    (v) => setGroup('glass', { windows: v / 100 }));
}

function buildFonts() {
  const scales = s.fontScales || {};
  const names = { tafsir: t('s.f.tafsir'), hadith: t('s.f.hadith'), task: t('s.f.task'), settings: t('s.f.settings') };
  $('#fontRows').replaceChildren(...FONT_ITEMS.map((id) => {
    const input = el('input', { type: 'range', min: '70', max: '180', step: '5', id: `font-${id}` });
    const out = el('output');
    const row = el('div', { class: 'row' },
      el('label', { for: `font-${id}`, text: names[id] || (catalog[id] && catalog[id].title) || id }), input, out);
    range(input, out, Math.round((scales[id] ?? 1) * 100), pct, (v) => setGroup('fontScales', { [id]: v / 100 }));
    return row;
  }));
}

function buildTodo() {
  if ($('#todoSortBy')) {
    $('#todoSortBy').value = s.todoSortBy || 'free';
    $('#todoSortBy').onchange = (e) => set({ todoSortBy: e.target.value });
  }
  if ($('#todoMoveDoneToBottom')) {
    switchEl('#todoMoveDoneToBottom', s.todoMoveDoneToBottom !== false, (v) => set({ todoMoveDoneToBottom: v }));
  }
  const sel = $('#hideDone');
  const cur = Number(s.todo?.hideDoneAfterHours) || 0;
  sel.replaceChildren(...HIDE_CHOICES.map((h) => el('option', { value: String(h), selected: h === cur }, hoursLabel(h))));
  sel.onchange = (e) => setGroup('todo', { hideDoneAfterHours: Number(e.target.value) });
}


function buildClassroom() {
  const cr = s.classroom || {};
  switchEl('#crEnabled', Boolean(cr.enabled), (v) => setGroup('classroom', { enabled: v }));
  if ($('#crClientId')) $('#crClientId').value = cr.clientId || '';
  if ($('#crClientSecret')) $('#crClientSecret').value = cr.clientSecret || '';
  if ($('#crIcalUrl')) $('#crIcalUrl').value = cr.iCalUrl || '';
  switchEl('#crPreventDone', cr.preventDoneIfNotTurnedIn !== false, (v) => setGroup('classroom', { preventDoneIfNotTurnedIn: v }));
  switchEl('#crShowSubmissionBadge', Boolean(s.crShowSubmissionBadge), (v) => set({ crShowSubmissionBadge: v }));
  switchEl('#crShowCourseBadge', s.crShowCourseBadge !== false, (v) => set({ crShowCourseBadge: v }));
  switchEl('#crShowLinkBtn', s.crShowLinkBtn !== false, (v) => set({ crShowLinkBtn: v }));
  switchEl('#crCourseInTitle', Boolean(s.crCourseInTitle), (v) => set({ crCourseInTitle: v }));
  switchEl('#crShowNotificationsBtn', s.crShowNotificationsBtn !== false, (v) => set({ crShowNotificationsBtn: v }));
  if ($('#crUserEmail')) $('#crUserEmail').value = cr.userEmail || '';
  if ($('#crUserEmail')) $('#crUserEmail').onchange = (e) => setGroup('classroom', { userEmail: e.target.value.trim() });

  const hint = $('#crStatusHint');
  if (hint) {
    if (cr.accessToken || cr.refreshToken) {
      hint.textContent = t('s.crSyncSuccess', { added: 0, updated: 0 });
      hint.style.color = '#10b981';
    } else if (cr.iCalUrl) {
      hint.textContent = t('s.crIcalHint');
      hint.style.color = 'var(--ink-2)';
    } else {
      hint.textContent = '—';
      hint.style.color = '';
    }
  }

  if ($('#crClientId')) $('#crClientId').onchange = (e) => setGroup('classroom', { clientId: e.target.value.trim() });
  if ($('#crClientSecret')) $('#crClientSecret').onchange = (e) => setGroup('classroom', { clientSecret: e.target.value.trim() });
  if ($('#crIcalUrl')) $('#crIcalUrl').onchange = (e) => setGroup('classroom', { iCalUrl: e.target.value.trim() });

  if ($('#crLoginBtn')) {
    $('#crLoginBtn').onclick = async () => {
      const btn = $('#crLoginBtn');
      const clientId = ($('#crClientId')?.value || '').trim();
      const clientSecret = ($('#crClientSecret')?.value || '').trim();
      if (!clientId) {
        if (hint) {
          hint.textContent = t('s.crClientId');
          hint.style.color = '#ef4444';
        }
        return;
      }
      btn.disabled = true;
      if (hint) {
        hint.textContent = t('s.crSyncing');
        hint.style.color = 'var(--accent)';
      }
      try {
        const res = await window.widgets.classroom.startAuth({ clientId, clientSecret });
        if (res && res.ok) {
          if (hint) {
            hint.textContent = t('s.crSyncSuccess', { added: 0, updated: 0 });
            hint.style.color = '#10b981';
          }
        }
      } catch (err) {
        if (hint) {
          hint.textContent = err.message;
          hint.style.color = '#ef4444';
        }
      } finally {
        btn.disabled = false;
      }
    };
  }

  if ($('#crSyncBtn')) {
    $('#crSyncBtn').onclick = async () => {
      const btn = $('#crSyncBtn');
      btn.disabled = true;
      if (hint) {
        hint.textContent = t('s.crSyncing');
        hint.style.color = 'var(--accent)';
      }
      try {
        const res = await window.widgets.classroom.sync();
        if (res && res.ok) {
          if (hint) {
            hint.textContent = t('s.crSyncSuccess', { added: res.added || 0, updated: res.updated || 0 });
            hint.style.color = '#10b981';
          }
        } else if (hint) {
          hint.textContent = res?.error ? res.error : t('s.crSyncEmpty');
          hint.style.color = 'var(--ink-2)';
        }
      } catch (err) {
        if (hint) {
          hint.textContent = err.message;
          hint.style.color = '#ef4444';
        }
      } finally {
        btn.disabled = false;
      }
    };
  }

  // Automatic Hidden Courses Switch & Auto-List Manager
  const filterSwitch = $('#crFilterHiddenCourses');
  const autoCoursesBox = $('#crAutoCoursesBox');
  const autoCoursesList = $('#crAutoCoursesList');
  const autoCoursesStatus = $('#crAutoCoursesStatus');
  const toggleViewBtn = $('#crToggleCoursesViewBtn');
  const toggleIcon = $('#crToggleCoursesIcon');

  let isFilterActive = (cr.filterHiddenCourses !== false);
  let isListExpanded = !isFilterActive; // Automatically expanded when master filter is OFF ("لو شيلته")

  function updateCollapseUI() {
    if (autoCoursesList) {
      autoCoursesList.style.display = isListExpanded ? 'flex' : 'none';
    }
    if (toggleIcon) {
      toggleIcon.textContent = isListExpanded ? '▲' : '▼';
    }
    if (toggleViewBtn) {
      toggleViewBtn.setAttribute('aria-expanded', isListExpanded ? 'true' : 'false');
    }
  }

  function updateMasterFilterUI(active) {
    isFilterActive = active;
    if (!active) {
      // User disabled master filter: automatically expand list as requested:
      // "زرار لو شيلته تظهر قائمة بالكورسات الي تم تحديد انها hidden تلقائياً كل واحدة قدامها زرار on/off"
      isListExpanded = true;
    }
    updateCollapseUI();
    renderCoursesList();
  }

  if (filterSwitch) {
    switchEl(filterSwitch, isFilterActive, (v) => {
      setGroup('classroom', { filterHiddenCourses: v });
      updateMasterFilterUI(v);
    });
  }

  if (toggleViewBtn) {
    toggleViewBtn.onclick = () => {
      isListExpanded = !isListExpanded;
      updateCollapseUI();
    };
  }

  let enrolledCoursesCache = Array.isArray(cr.knownCourses) ? [...cr.knownCourses] : [];

  function renderCoursesList() {
    if (!autoCoursesList) return;
    const hidden = (s.classroom?.hiddenCourses || []).map((x) => String(x).toLowerCase().trim());

    // Merge cached courses and any courses that are already in hiddenCourses
    const courseMap = new Map();
    for (const c of enrolledCoursesCache) {
      if (c && c.name) courseMap.set(String(c.name).toLowerCase().trim(), c);
    }
    for (const h of (s.classroom?.hiddenCourses || [])) {
      const low = String(h).toLowerCase().trim();
      if (!courseMap.has(low)) {
        courseMap.set(low, { id: h, name: h, section: '' });
      }
    }
    const allCourses = Array.from(courseMap.values());

    if (!allCourses.length) {
      autoCoursesList.replaceChildren(el('div', {
        class: 'cr-auto-courses-empty',
        text: (cr.accessToken || cr.refreshToken) ? t('s.crAutoCoursesLoading') : t('s.crAutoCoursesEmpty'),
      }));
      if (autoCoursesStatus) autoCoursesStatus.textContent = '';
      return;
    }

    const hiddenCount = allCourses.filter((c) =>
      hidden.some((h) =>
        String(c.id).toLowerCase().trim() === h ||
        String(c.name).toLowerCase().trim() === h ||
        String(c.name).toLowerCase().trim().includes(h) ||
        h.includes(String(c.name).toLowerCase().trim())
      )
    ).length;

    if (autoCoursesStatus) {
      autoCoursesStatus.textContent = isFilterActive
        ? `(${t('s.crFilterActive')} ${hiddenCount} ${t('s.crOf')} ${allCourses.length})`
        : `(${hiddenCount} ${t('s.crMarkedHidden')} ${allCourses.length})`;
      autoCoursesStatus.style.color = isFilterActive && hiddenCount > 0 ? 'var(--accent)' : 'var(--ink-2)';
    }

    autoCoursesList.replaceChildren(...allCourses.map((course) => {
      const isHidden = hidden.some((h) =>
        String(course.id).toLowerCase().trim() === h ||
        String(course.name).toLowerCase().trim() === h ||
        String(course.name).toLowerCase().trim().includes(h) ||
        h.includes(String(course.name).toLowerCase().trim())
      );

      const switchBtn = el('button', {
        type: 'button',
        class: 'switch',
        role: 'switch',
        title: isHidden ? t('s.crCourseHiddenBadge') : t('s.crCourseVisibleBadge'),
      });

      switchEl(switchBtn, isHidden, (nextIsHidden) => {
        let currentHidden = [...(s.classroom?.hiddenCourses || [])];
        if (nextIsHidden) {
          if (!currentHidden.includes(course.name)) {
            currentHidden.push(course.name);
          }
        } else {
          currentHidden = currentHidden.filter((x) => {
            const low = String(x).toLowerCase().trim();
            return low !== String(course.name).toLowerCase().trim() && low !== String(course.id).toLowerCase().trim();
          });
        }
        setGroup('classroom', { hiddenCourses: currentHidden });
        renderCoursesList();
      });

      const row = el('div', { class: `cr-auto-course-row${isHidden ? ' is-hidden' : ''}` },
        el('div', { class: 'cr-auto-course-info' },
          el('div', { class: 'cr-auto-course-name' },
            el('span', { class: 'cr-auto-course-icon', text: isHidden ? '🚫' : '📚' }),
            el('span', { text: course.name })
          ),
          course.section ? el('div', { class: 'cr-auto-course-sec', text: course.section }) : null
        ),
        el('div', { class: 'cr-auto-course-action' },
          el('span', {
            class: `cr-auto-course-badge ${isHidden ? 'badge-hidden' : 'badge-visible'}`,
            text: isHidden ? t('s.crCourseHiddenBadge') : t('s.crCourseVisibleBadge')
          }),
          switchBtn
        )
      );
      return row;
    }));
  }

  // Initial UI sync
  updateCollapseUI();
  renderCoursesList();

  // Automatic background fetch of enrolled courses
  (async () => {
    try {
      if (window.widgets?.classroom?.courses) {
        const res = await window.widgets.classroom.courses();
        if (res && res.ok && Array.isArray(res.courses) && res.courses.length) {
          enrolledCoursesCache = res.courses;
          setGroup('classroom', { knownCourses: res.courses });
          renderCoursesList();
        }
      }
    } catch (e) {
      console.warn('Background courses sync error:', e);
    }
  })();
}

function buildSuperUrgentAndWhatsApp() {
  const su = s.superUrgent || {};
  switchEl('#suEnabled', su.enabled !== false, (v) => setGroup('superUrgent', { enabled: v }));
  if ($('#suHours')) $('#suHours').value = String(su.thresholdHours || 3);
  if ($('#suDesktopInterval')) $('#suDesktopInterval').value = String(su.desktopIntervalMinutes || 15);

  if ($('#suHours')) $('#suHours').onchange = (e) => setGroup('superUrgent', { thresholdHours: Number(e.target.value) });
  if ($('#suDesktopInterval')) $('#suDesktopInterval').onchange = (e) => setGroup('superUrgent', { desktopIntervalMinutes: Number(e.target.value) });

  const wa = s.whatsapp || {};
  const currentProvider = wa.provider || 'openwa';
  switchEl('#waEnabled', Boolean(wa.enabled), (v) => setGroup('whatsapp', { enabled: v }));
  if ($('#waProvider')) $('#waProvider').value = currentProvider;

  // ── Multi-Number Dynamic List ──
  let phoneNumbers = [];
  if (Array.isArray(wa.phoneNumbers) && wa.phoneNumbers.length > 0) {
    phoneNumbers = wa.phoneNumbers.map((p) => String(p).trim()).filter(Boolean);
  } else if (wa.phone) {
    phoneNumbers = String(wa.phone).split(/[,;\n]+/).map((p) => p.trim()).filter(Boolean);
  }
  if (!phoneNumbers.length) phoneNumbers = [''];

  function saveNumbers() {
    const cleaned = phoneNumbers.map((p) => p.trim()).filter(Boolean);
    setGroup('whatsapp', {
      phoneNumbers: cleaned,
      phone: cleaned.join(', '),
    });
  }

  function renderPhoneRows() {
    const list = $('#waNumbersList');
    if (!list) return;
    list.replaceChildren();
    phoneNumbers.forEach((num, idx) => {
      const row = el('div', { class: 'wa-phone-row' });
      const iconSpan = el('span', { class: 'wa-phone-icon', text: '📱' });
      const input = el('input', {
        class: 'field ltr wa-phone-input',
        type: 'tel',
        dir: 'ltr',
        placeholder: '2010xxxxxxxx',
        value: num,
      });
      input.oninput = (e) => {
        phoneNumbers[idx] = e.target.value.trim();
        saveNumbers();
      };
      const delBtn = el('button', {
        class: 'wa-phone-del-btn',
        type: 'button',
        title: t('s.waDelPhoneTitle'),
        onclick: () => {
          if (phoneNumbers.length > 1) {
            phoneNumbers.splice(idx, 1);
          } else {
            phoneNumbers[0] = '';
          }
          renderPhoneRows();
          saveNumbers();
        },
      }, '✕');
      row.append(iconSpan, input, delBtn);
      list.append(row);
    });
  }
  renderPhoneRows();

  if ($('#waAddPhoneBtn')) {
    $('#waAddPhoneBtn').onclick = () => {
      phoneNumbers.push('');
      renderPhoneRows();
      const inputs = document.querySelectorAll('.wa-phone-input');
      if (inputs.length) inputs[inputs.length - 1].focus();
    };
  }

  // ── Groups Browser / Picker ──
  async function loadGroupsList() {
    const listEl = $('#waGroupsList');
    if (!listEl) return;
    listEl.replaceChildren(el('p', { class: 'hint', text: t('s.waGroupsLoading') }));
    try {
      const res = await window.widgets.openwa.groups();
      if (!res.ok || !res.groups || !res.groups.length) {
        listEl.replaceChildren(el('p', { class: 'hint', text: res.error || t('s.waGroupsEmpty') }));
        return;
      }
      listEl.replaceChildren();
      res.groups.forEach((g) => {
        const item = el('div', {
          style: 'display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; background: var(--field); border-radius: var(--radius-sm); border: 1px solid var(--border-subtle, rgba(255,255,255,0.05)); font-size: 12px;',
        });
        const info = el('div', { style: 'display: flex; flex-direction: column; min-width: 0; flex: 1; margin-inline-end: 8px;' },
          el('span', { style: 'font-weight: 700; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;', text: g.name }),
          el('span', { style: 'font-size: 10.5px; color: var(--ink-3); font-family: monospace; direction: ltr;', text: g.id })
        );
        const addBtn = el('button', {
          class: 'btn small accent',
          type: 'button',
          style: 'padding: 2px 8px; font-size: 11px;',
          text: t('s.waAddGroupBtn'),
          title: t('s.waAddGroupTitle'),
          onclick: () => {
            if (!phoneNumbers.includes(g.id)) {
              if (phoneNumbers.length === 1 && !phoneNumbers[0]) {
                phoneNumbers[0] = g.id;
              } else {
                phoneNumbers.push(g.id);
              }
              renderPhoneRows();
              saveNumbers();
            }
          },
        });
        item.append(info, addBtn);
        listEl.append(item);
      });
    } catch (err) {
      listEl.replaceChildren(el('p', { class: 'hint', text: `${en() ? 'Error' : 'خطأ'}: ${err.message}` }));
    }
  }

  if ($('#waBrowseGroupsBtn')) {
    $('#waBrowseGroupsBtn').onclick = () => {
      const drawer = $('#waGroupsDrawer');
      if (!drawer) return;
      if (drawer.style.display === 'none') {
        drawer.style.display = 'block';
        loadGroupsList();
      } else {
        drawer.style.display = 'none';
      }
    };
  }
  if ($('#waGroupsRefreshBtn')) {
    $('#waGroupsRefreshBtn').onclick = () => loadGroupsList();
  }

  // ── Sender Identity & Group Support ──
  if ($('#waSenderName')) {
    $('#waSenderName').value = wa.senderName || 'Assignment';
    $('#waSenderName').oninput = (e) => {
      setGroup('whatsapp', { senderName: e.target.value.trim() });
      updatePreview();
    };
  }

  switchEl('#waSendToGroup', Boolean(wa.sendToGroup), (v) => {
    setGroup('whatsapp', { sendToGroup: v });
    if ($('#waGroupRow')) $('#waGroupRow').style.display = v ? 'flex' : 'none';
  });
  if ($('#waGroupRow')) $('#waGroupRow').style.display = wa.sendToGroup ? 'flex' : 'none';
  if ($('#waGroupId')) {
    $('#waGroupId').value = wa.groupId || '';
    $('#waGroupId').oninput = (e) => setGroup('whatsapp', { groupId: e.target.value.trim() });
  }

  // ── WhatsApp Smart Multi-Channel Routing Hub ──
  const waRoutes = wa.routes || {};
  const channels = [
    { key: 'superUrgent', modeId: '#waChanSuperUrgentMode', wrapId: '#waChanSuperUrgentInputWrap', inputId: '#waChanSuperUrgentRecipient', legacyFallback: s.superUrgent?.whatsappRecipient },
    { key: 'habitsReports', modeId: '#waChanHabitsReportsMode', wrapId: '#waChanHabitsReportsInputWrap', inputId: '#waChanHabitsReportsRecipient', legacyFallback: s.habits?.waRecipientOverride },
    { key: 'habitReminders', modeId: '#waChanHabitRemindersMode', wrapId: '#waChanHabitRemindersInputWrap', inputId: '#waChanHabitRemindersRecipient' },
    { key: 'calendarEvents', modeId: '#waChanCalendarMode', wrapId: '#waChanCalendarInputWrap', inputId: '#waChanCalendarRecipient', legacyFallback: s.calendar?.whatsappOverrideRecipient },
  ];

  channels.forEach(({ key, modeId, wrapId, inputId, legacyFallback }) => {
    const route = waRoutes[key] || {};
    const modeEl = $(modeId);
    const wrapEl = $(wrapId);
    const inputEl = $(inputId);
    if (!modeEl || !wrapEl || !inputEl) return;

    const useCustom = Boolean(route.useCustom || (!route.useCustom && route.recipient) || (!route.useCustom && legacyFallback));
    const recipient = route.recipient || legacyFallback || '';

    modeEl.value = useCustom ? 'custom' : 'default';
    wrapEl.style.display = useCustom ? 'block' : 'none';
    inputEl.value = recipient;

    const saveRoute = () => {
      if (!s.whatsapp) s.whatsapp = {};
      if (!s.whatsapp.routes) s.whatsapp.routes = {};
      s.whatsapp.routes[key] = {
        ...s.whatsapp.routes[key],
        useCustom: modeEl.value === 'custom',
        recipient: inputEl.value.trim(),
      };
      setGroup('whatsapp', { routes: s.whatsapp.routes });
    };

    modeEl.onchange = () => {
      wrapEl.style.display = modeEl.value === 'custom' ? 'block' : 'none';
      saveRoute();
    };

    inputEl.oninput = () => {
      saveRoute();
    };
  });

  // Channel Testing Handlers
  const suTestBtn = $('#waChanSuperUrgentTestBtn');
  const suTestStatus = $('#waChanSuperUrgentTestStatus');
  if (suTestBtn) {
    suTestBtn.onclick = async () => {
      suTestBtn.disabled = true;
      if (suTestStatus) {
        suTestStatus.style.color = 'var(--ink-3)';
        suTestStatus.textContent = en() ? '⏳ Testing...' : '⏳ جاري الاختبار...';
      }
      try {
        const modeEl = $('#waChanSuperUrgentMode');
        const inputEl = $('#waChanSuperUrgentRecipient');
        const isCustom = modeEl && modeEl.value === 'custom';
        const targetRecip = isCustom && inputEl ? inputEl.value.trim() : (wa.phone || '');
        const res = await window.widgets.whatsapp.test({
          ...wa,
          phone: targetRecip,
          phoneNumbers: targetRecip ? [targetRecip] : [],
        });
        if (res?.ok) {
          if (suTestStatus) {
            suTestStatus.style.color = '#10b981';
            suTestStatus.textContent = en() ? '✅ Sent!' : '✅ تم الإرسال!';
          }
        } else {
          if (suTestStatus) {
            suTestStatus.style.color = '#ef4444';
            suTestStatus.textContent = en() ? `❌ Failed: ${res?.error || ''}` : `❌ فشل: ${res?.error || ''}`;
          }
        }
      } catch (err) {
        if (suTestStatus) {
          suTestStatus.style.color = '#ef4444';
          suTestStatus.textContent = `❌ ${err.message || 'Error'}`;
        }
      } finally {
        suTestBtn.disabled = false;
        setTimeout(() => { if (suTestStatus) suTestStatus.textContent = ''; }, 4000);
      }
    };
  }

  const hrTestBtn = $('#waChanHabitsReportsTestBtn');
  const hrTestStatus = $('#waChanHabitsReportsTestStatus');
  if (hrTestBtn) {
    hrTestBtn.onclick = async () => {
      hrTestBtn.disabled = true;
      if (hrTestStatus) {
        hrTestStatus.style.color = 'var(--ink-3)';
        hrTestStatus.textContent = en() ? '⏳ Testing...' : '⏳ جاري الاختبار...';
      }
      try {
        const modeEl = $('#waChanHabitsReportsMode');
        const inputEl = $('#waChanHabitsReportsRecipient');
        const isCustom = modeEl && modeEl.value === 'custom';
        const customRecip = isCustom && inputEl ? inputEl.value.trim() : null;
        const res = await (window.widgets?.habits?.sendWaReport
          ? window.widgets.habits.sendWaReport({ type: 'daily', recipient: customRecip, lang: s.language || 'ar' })
          : { ok: false, error: 'unavailable' });
        if (res?.ok || res?.success) {
          if (hrTestStatus) {
            hrTestStatus.style.color = '#10b981';
            hrTestStatus.textContent = en() ? '✅ Sent!' : '✅ تم الإرسال!';
          }
        } else {
          if (hrTestStatus) {
            hrTestStatus.style.color = '#ef4444';
            hrTestStatus.textContent = en() ? `❌ Failed: ${res?.error || ''}` : `❌ فشل: ${res?.error || ''}`;
          }
        }
      } catch (err) {
        if (hrTestStatus) {
          hrTestStatus.style.color = '#ef4444';
          hrTestStatus.textContent = `❌ ${err.message || 'Error'}`;
        }
      } finally {
        hrTestBtn.disabled = false;
        setTimeout(() => { if (hrTestStatus) hrTestStatus.textContent = ''; }, 4000);
      }
    };
  }

  const calTestBtn = $('#waChanCalendarTestBtn');
  const calTestStatus = $('#waChanCalendarTestStatus');
  if (calTestBtn) {
    calTestBtn.onclick = async () => {
      calTestBtn.disabled = true;
      if (calTestStatus) {
        calTestStatus.style.color = 'var(--ink-3)';
        calTestStatus.textContent = en() ? '⏳ Testing...' : '⏳ جاري الاختبار...';
      }
      try {
        const modeEl = $('#waChanCalendarMode');
        const inputEl = $('#waChanCalendarRecipient');
        const isCustom = modeEl && modeEl.value === 'custom';
        const customRecip = isCustom && inputEl ? inputEl.value.trim() : null;
        const testEvent = {
          title: en() ? 'Upcoming Meeting / Occasion' : 'موعد / مناسبة هامة في التقويم',
          date: new Date().toISOString().slice(0, 10),
          time: '12:00',
          category: 'work',
        };
        const res = await (window.widgets?.calendar?.testEventWhatsApp
          ? window.widgets.calendar.testEventWhatsApp({ event: testEvent, overrideRecipient: customRecip })
          : { ok: false, error: 'unavailable' });
        if (res?.ok || res?.success) {
          if (calTestStatus) {
            calTestStatus.style.color = '#10b981';
            calTestStatus.textContent = en() ? '✅ Sent!' : '✅ تم الإرسال!';
          }
        } else {
          if (calTestStatus) {
            calTestStatus.style.color = '#ef4444';
            calTestStatus.textContent = en() ? `❌ Failed: ${res?.error || ''}` : `❌ فشل: ${res?.error || ''}`;
          }
        }
      } catch (err) {
        if (calTestStatus) {
          calTestStatus.style.color = '#ef4444';
          calTestStatus.textContent = `❌ ${err.message || 'Error'}`;
        }
      } finally {
        calTestBtn.disabled = false;
        setTimeout(() => { if (calTestStatus) calTestStatus.textContent = ''; }, 4000);
      }
    };
  }

  // ── Habit Reminders: Scope Switcher (All Habits vs Specific Habit) & Interactive Habits List ──
  const setupHabitRemindersCustomizer = async () => {
    const habitRoute = (wa.routes && wa.routes.habitReminders) || {};
    let activeScope = habitRoute.scope || 'all';

    const scopeAllBtn = $('#waHabitScopeAllBtn');
    const scopeSpecificBtn = $('#waHabitScopeSpecificBtn');
    const allWrap = $('#waHabitAllWrap');
    const specificWrap = $('#waHabitSpecificWrap');

    const updateScopeUI = (scope, save = false) => {
      activeScope = scope;
      if (scopeAllBtn) scopeAllBtn.classList.toggle('on', scope === 'all');
      if (scopeSpecificBtn) scopeSpecificBtn.classList.toggle('on', scope === 'specific');
      if (allWrap) allWrap.style.display = scope === 'all' ? 'block' : 'none';
      if (specificWrap) specificWrap.style.display = scope === 'specific' ? 'block' : 'none';

      if (save) {
        if (!s.whatsapp) s.whatsapp = {};
        if (!s.whatsapp.routes) s.whatsapp.routes = {};
        if (!s.whatsapp.routes.habitReminders) s.whatsapp.routes.habitReminders = { useCustom: false, recipient: '' };
        s.whatsapp.routes.habitReminders.scope = scope;
        setGroup('whatsapp', { routes: s.whatsapp.routes });
      }
    };

    if (scopeAllBtn) scopeAllBtn.onclick = () => updateScopeUI('all', true);
    if (scopeSpecificBtn) scopeSpecificBtn.onclick = () => updateScopeUI('specific', true);

    updateScopeUI(activeScope, false);

    let cachedHabits = [];
    const habitPickerSelect = $('#waHabitPickerSelect');
    const habitsScrollList = $('#waHabitsScrollList');
    const habitsCountEl = $('#waHabitsListCount');
    const selectedCard = $('#waHabitSelectedCard');
    const selIcon = $('#waHabitSelectedIcon');
    const selTitle = $('#waHabitSelectedTitle');
    const selTimeBadge = $('#waHabitSelectedTimeBadge');
    const itemModeSelect = $('#waHabitSelectedItemMode');
    const itemCustomWrap = $('#waHabitSelectedItemCustomWrap');
    const itemCustomRecipient = $('#waHabitSelectedItemCustomRecipient');
    const saveIndicator = $('#waHabitItemSaveIndicator');
    const testBtn = $('#waHabitItemTestBtn');
    const testStatus = $('#waHabitItemTestStatus');

    // Quick Habit Controls in All Habits view
    const quickHabitSelect = $('#waQuickHabitSelect');
    const quickHabitMode = $('#waQuickHabitMode');
    const quickHabitRecipient = $('#waQuickHabitRecipient');
    const quickHabitSaveIndicator = $('#waQuickHabitSaveIndicator');
    const quickHabitTestBtn = $('#waQuickHabitTestBtn');
    const quickHabitTestStatus = $('#waQuickHabitTestStatus');
    const btnOpenHabitMsgModalAll = $('#btnOpenHabitMsgModalAll');
    const btnOpenHabitMsgModalSpecific = $('#btnOpenHabitMsgModalSpecific');

    // Smart Habit Message Formulator Modal Elements
    const habitMsgModal = $('#waHabitMsgModal');
    const habitModalHabitBadge = $('#waHabitModalHabitBadge');
    const habitModalSub = $('#waHabitModalSub');
    const habitModalTemplate = $('#waHabitModalTemplate');
    const habitModalPreviewText = $('#waHabitModalPreviewText');
    const habitModalPreviewContact = $('#waHabitModalPreviewContact');
    const habitModalPreviewTime = $('#waHabitModalPreviewTime');
    const habitModalSaveBtn = $('#waHabitModalSaveBtn');
    const habitModalTestSendBtn = $('#waHabitModalTestSendBtn');
    const habitModalStatus = $('#waHabitModalStatus');
    const habitMsgModalCloseBtn = $('#waHabitMsgModalCloseBtn');
    const habitModalCloseBtn2 = $('#waHabitModalCloseBtn2');

    let currentSelectedHabitId = null;

    const showSavedIndicator = () => {
      if (!saveIndicator) return;
      saveIndicator.textContent = en() ? '✓ Saved for habit' : '✓ تم الحفظ للعادة';
      saveIndicator.style.opacity = '1';
      setTimeout(() => { if (saveIndicator) saveIndicator.style.opacity = '0'; }, 1800);
    };

    const showQuickSavedIndicator = () => {
      if (!quickHabitSaveIndicator) return;
      quickHabitSaveIndicator.textContent = en() ? '✓ Saved for habit' : '✓ تم الحفظ للعادة';
      quickHabitSaveIndicator.style.opacity = '1';
      setTimeout(() => { if (quickHabitSaveIndicator) quickHabitSaveIndicator.style.opacity = '0'; }, 1800);
    };

    const updateSelectedHabitCard = (habit) => {
      if (!habit) {
        if (selectedCard) selectedCard.style.display = 'none';
        return;
      }
      if (selectedCard) selectedCard.style.display = 'block';
      currentSelectedHabitId = habit.id;

      if (selIcon) selIcon.textContent = habit.icon || '⭐';
      if (selTitle) selTitle.textContent = (en() && habit.titleEn) ? habit.titleEn : (habit.title || '');
      if (selTimeBadge) {
        if (habit.reminderEnabled && habit.reminderTime) {
          selTimeBadge.textContent = `⏰ ${habit.reminderTime}`;
          selTimeBadge.className = 'badge-mini success';
        } else {
          selTimeBadge.textContent = en() ? 'Disabled' : 'معطل';
          selTimeBadge.className = 'badge-mini muted';
        }
      }

      const hasCustom = Boolean(habit.reminderRecipient && habit.reminderRecipient.trim());
      if (itemModeSelect) itemModeSelect.value = hasCustom ? 'custom' : 'default';
      if (itemCustomWrap) itemCustomWrap.style.display = hasCustom ? 'block' : 'none';
      if (itemCustomRecipient) itemCustomRecipient.value = habit.reminderRecipient || '';
      if (testStatus) testStatus.textContent = '';

      if (quickHabitSelect) quickHabitSelect.value = habit.id;
      if (quickHabitMode) quickHabitMode.value = hasCustom ? 'custom' : 'default';
      if (quickHabitRecipient) {
        quickHabitRecipient.style.display = hasCustom ? 'block' : 'none';
        quickHabitRecipient.value = habit.reminderRecipient || '';
      }
    };

    const renderHabits = () => {
      if (!habitsScrollList || !habitPickerSelect) return;
      habitsScrollList.innerHTML = '';
      habitPickerSelect.innerHTML = '';
      if (quickHabitSelect) quickHabitSelect.innerHTML = '';

      if (cachedHabits.length === 0) {
        if (habitsCountEl) habitsCountEl.textContent = '(0)';
        const emptyMsg = document.createElement('div');
        emptyMsg.className = 'empty-hint';
        emptyMsg.style.cssText = 'padding: 10px; text-align: center; color: var(--ink-faint); font-size: 11px;';
        emptyMsg.textContent = en()
          ? 'No habits added yet. You can add habits from the Habits widget.'
          : 'لا توجد عادات مضافة حالياً. يمكنك إضافة عادات من ودجت العادات.';
        habitsScrollList.appendChild(emptyMsg);

        const opt = document.createElement('option');
        opt.value = '';
        opt.textContent = en() ? '-- No habits found --' : '-- لا توجد عادات مضافة --';
        habitPickerSelect.appendChild(opt);

        if (quickHabitSelect) {
          const qOpt = document.createElement('option');
          qOpt.value = '';
          qOpt.textContent = en() ? '-- No habits found --' : '-- لا توجد عادات مضافة --';
          quickHabitSelect.appendChild(qOpt);
        }

        if (selectedCard) selectedCard.style.display = 'none';
        return;
      }

      if (habitsCountEl) habitsCountEl.textContent = `(${cachedHabits.length})`;

      if (!currentSelectedHabitId || !cachedHabits.some(h => h.id === currentSelectedHabitId)) {
        currentSelectedHabitId = cachedHabits[0].id;
      }

      cachedHabits.forEach((h) => {
        const title = (en() && h.titleEn) ? h.titleEn : (h.title || '');
        const timeStr = h.reminderEnabled && h.reminderTime ? `⏰ ${h.reminderTime}` : (en() ? 'Off' : 'معطل');
        const recipTag = h.reminderRecipient ? `📱 ${h.reminderRecipient}` : `🌐 ${en() ? 'Default' : 'الافتراضي'}`;

        const opt = document.createElement('option');
        opt.value = h.id;
        opt.textContent = `${h.icon || '⭐'} ${title} (${timeStr}) [${recipTag}]`;
        if (h.id === currentSelectedHabitId) opt.selected = true;
        habitPickerSelect.appendChild(opt);

        if (quickHabitSelect) {
          const qOpt = document.createElement('option');
          qOpt.value = h.id;
          qOpt.textContent = `${h.icon || '⭐'} ${title} (${timeStr}) [${recipTag}]`;
          if (h.id === currentSelectedHabitId) qOpt.selected = true;
          quickHabitSelect.appendChild(qOpt);
        }

        const row = document.createElement('div');
        row.className = `wa-habit-row-item${h.id === currentSelectedHabitId ? ' active' : ''}`;
        row.setAttribute('data-id', h.id);

        const mainDiv = document.createElement('div');
        mainDiv.className = 'wa-habit-row-main';
        const iconSpan = document.createElement('span');
        iconSpan.style.fontSize = '14px';
        iconSpan.textContent = h.icon || '⭐';
        const titleSpan = document.createElement('span');
        titleSpan.className = 'wa-habit-row-title';
        titleSpan.textContent = title;
        mainDiv.appendChild(iconSpan);
        mainDiv.appendChild(titleSpan);

        const badgesDiv = document.createElement('div');
        badgesDiv.className = 'wa-habit-row-badges';
        const timeBadge = document.createElement('span');
        timeBadge.className = `badge-mini ${h.reminderEnabled && h.reminderTime ? 'success' : 'muted'}`;
        timeBadge.textContent = timeStr;
        const recipBadge = document.createElement('span');
        recipBadge.className = `badge-mini ${h.reminderRecipient ? 'success' : 'muted'}`;
        recipBadge.textContent = recipTag;
        badgesDiv.appendChild(timeBadge);
        badgesDiv.appendChild(recipBadge);

        row.appendChild(mainDiv);
        row.appendChild(badgesDiv);

        row.onclick = () => {
          currentSelectedHabitId = h.id;
          habitPickerSelect.value = h.id;
          updateSelectedHabitCard(h);
          document.querySelectorAll('.wa-habit-row-item').forEach(el => el.classList.remove('active'));
          row.classList.add('active');
        };

        habitsScrollList.appendChild(row);
      });

      const selectedHabit = cachedHabits.find(h => h.id === currentSelectedHabitId) || cachedHabits[0];
      updateSelectedHabitCard(selectedHabit);
    };

    habitPickerSelect.onchange = () => {
      currentSelectedHabitId = habitPickerSelect.value;
      const targetHabit = cachedHabits.find(h => h.id === currentSelectedHabitId);
      updateSelectedHabitCard(targetHabit);
      document.querySelectorAll('.wa-habit-row-item').forEach(el => {
        el.classList.toggle('active', el.getAttribute('data-id') === currentSelectedHabitId);
      });
    };

    if (itemModeSelect) {
      itemModeSelect.onchange = () => {
        const isCustom = itemModeSelect.value === 'custom';
        if (itemCustomWrap) itemCustomWrap.style.display = isCustom ? 'block' : 'none';
        const targetHabit = cachedHabits.find(h => h.id === currentSelectedHabitId);
        if (!targetHabit) return;

        if (!isCustom) {
          targetHabit.reminderRecipient = '';
          if (itemCustomRecipient) itemCustomRecipient.value = '';
          if (window.widgets?.habits?.saveHabit) {
            window.widgets.habits.saveHabit(targetHabit);
          }
          showSavedIndicator();
          renderHabits();
        } else {
          if (itemCustomRecipient) itemCustomRecipient.focus();
        }
      };
    }

    let recipientDebounce = null;
    if (itemCustomRecipient) {
      itemCustomRecipient.oninput = () => {
        clearTimeout(recipientDebounce);
        recipientDebounce = setTimeout(() => {
          const targetHabit = cachedHabits.find(h => h.id === currentSelectedHabitId);
          if (!targetHabit) return;
          targetHabit.reminderRecipient = itemCustomRecipient.value.trim();
          if (window.widgets?.habits?.saveHabit) {
            window.widgets.habits.saveHabit(targetHabit);
          }
          showSavedIndicator();
          const row = document.querySelector(`.wa-habit-row-item[data-id="${targetHabit.id}"]`);
          if (row) {
            const badges = row.querySelector('.wa-habit-row-badges');
            if (badges) {
              const recipTag = targetHabit.reminderRecipient ? `📱 ${targetHabit.reminderRecipient}` : `🌐 ${en() ? 'Default' : 'الافتراضي'}`;
              const lastBadge = badges.querySelector('.badge-mini:last-child');
              if (lastBadge) {
                lastBadge.className = `badge-mini ${targetHabit.reminderRecipient ? 'success' : 'muted'}`;
                lastBadge.textContent = recipTag;
              }
            }
          }
        }, 300);
      };
    }

    if (quickHabitSelect) {
      quickHabitSelect.onchange = () => {
        currentSelectedHabitId = quickHabitSelect.value;
        const targetHabit = cachedHabits.find(h => h.id === currentSelectedHabitId);
        updateSelectedHabitCard(targetHabit);
        if (habitPickerSelect) habitPickerSelect.value = currentSelectedHabitId;
        document.querySelectorAll('.wa-habit-row-item').forEach(el => {
          el.classList.toggle('active', el.getAttribute('data-id') === currentSelectedHabitId);
        });
      };
    }

    if (quickHabitMode) {
      quickHabitMode.onchange = () => {
        const isCustom = quickHabitMode.value === 'custom';
        if (quickHabitRecipient) quickHabitRecipient.style.display = isCustom ? 'block' : 'none';
        const targetHabit = cachedHabits.find(h => h.id === currentSelectedHabitId);
        if (!targetHabit) return;

        if (!isCustom) {
          targetHabit.reminderRecipient = '';
          if (quickHabitRecipient) quickHabitRecipient.value = '';
          if (itemCustomRecipient) itemCustomRecipient.value = '';
          if (itemModeSelect) itemModeSelect.value = 'default';
          if (itemCustomWrap) itemCustomWrap.style.display = 'none';
          if (window.widgets?.habits?.saveHabit) {
            window.widgets.habits.saveHabit(targetHabit);
          }
          showQuickSavedIndicator();
          showSavedIndicator();
          renderHabits();
        } else {
          if (quickHabitRecipient) quickHabitRecipient.focus();
        }
      };
    }

    let quickRecipientDebounce = null;
    if (quickHabitRecipient) {
      quickHabitRecipient.oninput = () => {
        clearTimeout(quickRecipientDebounce);
        quickRecipientDebounce = setTimeout(() => {
          const targetHabit = cachedHabits.find(h => h.id === currentSelectedHabitId);
          if (!targetHabit) return;
          targetHabit.reminderRecipient = quickHabitRecipient.value.trim();
          if (itemCustomRecipient) itemCustomRecipient.value = targetHabit.reminderRecipient;
          if (window.widgets?.habits?.saveHabit) {
            window.widgets.habits.saveHabit(targetHabit);
          }
          showQuickSavedIndicator();
          showSavedIndicator();
          renderHabits();
        }, 300);
      };
    }

    if (quickHabitTestBtn) {
      quickHabitTestBtn.onclick = async () => {
        const targetHabit = cachedHabits.find(h => h.id === currentSelectedHabitId) || cachedHabits[0];
        if (!targetHabit) {
          if (quickHabitTestStatus) {
            quickHabitTestStatus.style.color = '#ef4444';
            quickHabitTestStatus.textContent = en() ? 'No habit selected' : 'لم يتم اختيار عادة';
          }
          return;
        }
        quickHabitTestBtn.disabled = true;
        if (quickHabitTestStatus) {
          quickHabitTestStatus.style.color = 'var(--ink-3)';
          quickHabitTestStatus.textContent = en() ? '⏳ Sending test...' : '⏳ جاري إرسال التجربة...';
        }
        try {
          const isCustom = quickHabitMode?.value === 'custom';
          const customRecip = isCustom && quickHabitRecipient ? quickHabitRecipient.value.trim() : null;
          const res = await (window.widgets?.habits?.testHabitReminder
            ? window.widgets.habits.testHabitReminder({ habitId: targetHabit.id, lang: s.language || 'ar', recipient: customRecip })
            : { ok: false, error: 'unavailable' });
          if (res?.ok || res?.success) {
            if (quickHabitTestStatus) {
              quickHabitTestStatus.style.color = '#10b981';
              quickHabitTestStatus.textContent = en() ? '✅ Sent successfully!' : '✅ تم الإرسال بنجاح!';
            }
          } else {
            if (quickHabitTestStatus) {
              quickHabitTestStatus.style.color = '#ef4444';
              quickHabitTestStatus.textContent = en() ? `❌ Failed: ${res?.error || 'error'}` : `❌ فشل: ${res?.error || 'خطأ'}`;
            }
          }
        } catch (err) {
          if (quickHabitTestStatus) {
            quickHabitTestStatus.style.color = '#ef4444';
            quickHabitTestStatus.textContent = `❌ ${err.message || 'Error'}`;
          }
        } finally {
          quickHabitTestBtn.disabled = false;
          setTimeout(() => { if (quickHabitTestStatus) quickHabitTestStatus.textContent = ''; }, 4000);
        }
      };
    }

    // Smart Habit Message Formulator Modal Logic
    const getDefaultHabitTemplate = (h) => {
      const isEn = en();
      if (isEn) {
        return `⏰ *[HABIT REMINDER]* {habit}\n\n🔥 *Current Streak:* {streak} days! Keep the momentum strong!\n🎯 Target: {target}\n\n💡 Every single step counts towards mastery. You've got this! ✨\n✅ Mark it done in Mirqat Widgets!`;
      }
      return `⏰ *[تذكير بموعد العادة]* {habit}\n\n🔥 *سلسلة الالتزام:* {streak} أيام متواصلة! استمر ولا تقطع السلسلة!\n📌 الهدف اليومي: {target}\n\n💡 استعن بالله ولا تعجز، خطوة واحدة تصنع فارقاً عظيماً في يومك! ✨\n✅ سجّلها في تطبيق مرقاة عند الإنجاز!`;
    };

    const updateHabitModalLivePreview = (habit) => {
      if (!habitModalPreviewText || !habitModalTemplate) return;
      const h = habit || cachedHabits.find(x => x.id === currentSelectedHabitId) || cachedHabits[0];
      if (!h) return;
      const title = (en() && h.titleEn) ? h.titleEn : (h.title || '');
      let targetStr = '';
      if (h.type === 'percentage') targetStr = `${h.targetValue || 100}%`;
      else if (h.type === 'rating') targetStr = '5 ⭐';
      else if (h.targetValue) targetStr = `${h.targetValue} ${en() ? (h.unitEn || h.unit || '') : (h.unit || '')}`.trim();
      else targetStr = en() ? 'Daily Goal' : 'الهدف اليومي';

      let text = habitModalTemplate.value || '';
      const streakNum = h.streak || 0;
      const streakText = streakNum > 0
        ? (en() ? `🔥 *Current Streak:* ${streakNum} days! Keep the momentum going!` : `🔥 *سلسلة الالتزام:* ${streakNum} أيام متواصلة! استمر ولا تقطع السلسلة!`)
        : (en() ? `🌱 *Start your streak today!* Every great journey begins with a single step.` : `🌱 *ابدأ سلسلتك اليوم!* خطوة واحدة تصنع فارقاً عظيماً.`);

      const rendered = text
        .replace(/{habit}/g, `${h.icon || '⭐'} *${title}*`)
        .replace(/{habitTitle}/g, title)
        .replace(/{icon}/g, h.icon || '⭐')
        .replace(/{target}/g, targetStr)
        .replace(/{streak}/g, String(streakNum))
        .replace(/{streakText}/g, streakText)
        .replace(/{time}/g, h.reminderTime || '08:00')
        .replace(/{cue}/g, h.triggerCue || (en() ? 'Anchor Cue' : 'المحفز المرتبط'))
        .replace(/{note}/g, h.notes || '');

      let html = rendered
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/\*(.*?)\*/g, '<strong>$1</strong>')
        .replace(/_(.*?)_/g, '<em>$1</em>')
        .replace(/~(.*?)~/g, '<del>$1</del>')
        .replace(/\n/g, '<br>');

      habitModalPreviewText.innerHTML = html;
      if (habitModalPreviewContact) habitModalPreviewContact.textContent = `${h.icon || '⭐'} ${title}`;
      if (habitModalPreviewTime) habitModalPreviewTime.textContent = `${h.reminderTime || '08:00'} ✓✓`;
    };

    const openHabitMsgModal = (habitId) => {
      const h = cachedHabits.find(x => x.id === habitId) || cachedHabits[0];
      if (!h || !habitMsgModal) return;
      currentSelectedHabitId = h.id;
      const title = (en() && h.titleEn) ? h.titleEn : (h.title || '');
      if (habitModalHabitBadge) habitModalHabitBadge.textContent = `${h.icon || '⭐'} ${title}`;
      if (habitModalSub) habitModalSub.textContent = en() ? `Customize WhatsApp reminder format for: ${title}` : `تخصيص الصياغة الذكية لعادة: ${title}`;
      if (habitModalTemplate) {
        habitModalTemplate.value = h.reminderTemplate || h.reminderCustomText || getDefaultHabitTemplate(h);
      }
      if (habitModalStatus) habitModalStatus.textContent = '';
      updateHabitModalLivePreview(h);
      habitMsgModal.hidden = false;
    };

    const closeHabitMsgModal = () => {
      if (habitMsgModal) habitMsgModal.hidden = true;
    };

    if (btnOpenHabitMsgModalAll) btnOpenHabitMsgModalAll.onclick = () => openHabitMsgModal(currentSelectedHabitId);
    if (btnOpenHabitMsgModalSpecific) btnOpenHabitMsgModalSpecific.onclick = () => openHabitMsgModal(currentSelectedHabitId);
    if (habitMsgModalCloseBtn) habitMsgModalCloseBtn.onclick = closeHabitMsgModal;
    if (habitModalCloseBtn2) habitModalCloseBtn2.onclick = closeHabitMsgModal;
    if (habitMsgModal) {
      habitMsgModal.onclick = (e) => {
        if (e.target === habitMsgModal) closeHabitMsgModal();
      };
    }

    if (habitModalTemplate) {
      habitModalTemplate.oninput = () => updateHabitModalLivePreview();
    }

    // Presets Buttons
    const setPreset = (tpl) => {
      if (habitModalTemplate) {
        habitModalTemplate.value = tpl;
        updateHabitModalLivePreview();
      }
    };

    $('#waHabitPresetMotivational')?.addEventListener('click', () => {
      setPreset(en()
        ? `⏰ *[HABIT REMINDER]* {habit}\n\n🔥 *Current Streak:* {streak} days! Keep the momentum strong!\n🎯 Target: {target}\n\n💡 Every single step counts towards mastery. You've got this! ✨\n✅ Mark it done in Mirqat Widgets!`
        : `⏰ *[تذكير بموعد العادة]* {habit}\n\n🔥 *سلسلة الالتزام:* {streak} أيام متواصلة! استمر ولا تقطع السلسلة!\n📌 الهدف اليومي: {target}\n\n💡 استعن بالله ولا تعجز، خطوة واحدة تصنع فارقاً عظيماً في يومك! ✨\n✅ سجّلها في تطبيق مرقاة عند الإنجاز!`);
    });

    $('#waHabitPresetSpiritual')?.addEventListener('click', () => {
      setPreset(en()
        ? `⏰ *[BLESSED ROUTINE REMINDER]* {habit}\n\n🌸 Time for: *{habit}*\n🎯 Daily Target: {target}\n\n🌿 Consistency is the key to enduring barakah.\nMay this habit bring focus, peace, and growth to your day. 🤲`
        : `⏰ *[تذكير بالورد والطاعة]* {habit}\n\n🌸 موعدك الآن مع: *{habit}*\n📌 المقدار المستهدف: {target}\n\n🌿 _"أحب الأعمال إلى الله أدومها وإن قل"_\nبارك الله في وقتك وعملك وجعله في ميزان حسناتك. 🤲`);
    });

    $('#waHabitPresetDetailed')?.addEventListener('click', () => {
      setPreset(en()
        ? `⏰ *[DAILY HABIT CHECK]* {habit}\n\n🎯 *Target:* {target}\n⏰ *Scheduled Time:* {time}\n🔥 *Streak:* {streak} days\n📌 *Anchor Cue:* {cue}\n\n📝 *Notes:* {note}\n✅ Log your completion once done!`
        : `⏰ *[تذكير الإنجاز اليومي]* {habit}\n\n🎯 *الهدف المستهدف:* {target}\n⏰ *وقت التنفيذ المحدد:* {time}\n🔥 *أيام الالتزام المتصلة:* {streak} يوم\n📌 *المحفز المرتبط:* {cue}\n\n📝 *ملاحظة:* {note}\n✅ بانتظار إتمامك لتسجيل النتيجة في النظام!`);
    });

    $('#waHabitPresetMinimal')?.addEventListener('click', () => {
      setPreset(en()
        ? `⏰ Time for: *{habit}* ({target})\n🔥 Streak: {streak} days! Let's get it done! ✅`
        : `⏰ حان الآن موعد: *{habit}* ({target})\n🔥 رصيدك: {streak} يوم متواصل! انطلق لإنجازها الآن! ✅`);
    });

    // Tag Insertion
    document.querySelectorAll('#waHabitModalTagsList .wa-tag-chip').forEach(chip => {
      chip.onclick = () => {
        const tag = chip.dataset.tag;
        if (!tag || !habitModalTemplate) return;
        const start = habitModalTemplate.selectionStart || habitModalTemplate.value.length;
        const end = habitModalTemplate.selectionEnd || habitModalTemplate.value.length;
        const cur = habitModalTemplate.value;
        habitModalTemplate.value = cur.slice(0, start) + tag + cur.slice(end);
        habitModalTemplate.selectionStart = habitModalTemplate.selectionEnd = start + tag.length;
        habitModalTemplate.focus();
        updateHabitModalLivePreview();
      };
    });

    // Save in Modal
    if (habitModalSaveBtn) {
      habitModalSaveBtn.onclick = () => {
        const targetHabit = cachedHabits.find(x => x.id === currentSelectedHabitId);
        if (!targetHabit || !habitModalTemplate) return;
        targetHabit.reminderTemplate = habitModalTemplate.value.trim();
        targetHabit.reminderCustomText = targetHabit.reminderTemplate;
        if (window.widgets?.habits?.saveHabit) {
          window.widgets.habits.saveHabit(targetHabit);
        }
        if (habitModalStatus) {
          habitModalStatus.style.color = '#10b981';
          habitModalStatus.textContent = en() ? '✓ Saved template for habit!' : '✓ تم حفظ الصياغة للعادة بنجاح!';
        }
        showSavedIndicator();
        showQuickSavedIndicator();
      };
    }

    // Test Send in Modal
    if (habitModalTestSendBtn) {
      habitModalTestSendBtn.onclick = async () => {
        const targetHabit = cachedHabits.find(x => x.id === currentSelectedHabitId);
        if (!targetHabit) return;
        if (habitModalTemplate) {
          targetHabit.reminderTemplate = habitModalTemplate.value.trim();
          targetHabit.reminderCustomText = targetHabit.reminderTemplate;
          if (window.widgets?.habits?.saveHabit) {
            await window.widgets.habits.saveHabit(targetHabit);
          }
        }
        habitModalTestSendBtn.disabled = true;
        if (habitModalStatus) {
          habitModalStatus.style.color = 'var(--ink-3)';
          habitModalStatus.textContent = en() ? '⏳ Sending test...' : '⏳ جاري إرسال التنبيه...';
        }
        try {
          const res = await (window.widgets?.habits?.testHabitReminder
            ? window.widgets.habits.testHabitReminder({ habitId: targetHabit.id, lang: s.language || 'ar' })
            : { ok: false, error: 'unavailable' });
          if (res?.ok || res?.success) {
            if (habitModalStatus) {
              habitModalStatus.style.color = '#10b981';
              habitModalStatus.textContent = en() ? '✅ Sent successfully to WhatsApp!' : '✅ تم الإرسال بنجاح إلى واتساب!';
            }
          } else {
            if (habitModalStatus) {
              habitModalStatus.style.color = '#ef4444';
              habitModalStatus.textContent = en() ? `❌ Failed: ${res?.error || 'error'}` : `❌ فشل: ${res?.error || 'خطأ'}`;
            }
          }
        } catch (err) {
          if (habitModalStatus) {
            habitModalStatus.style.color = '#ef4444';
            habitModalStatus.textContent = `❌ ${err.message || 'Error'}`;
          }
        } finally {
          habitModalTestSendBtn.disabled = false;
        }
      };
    }

    if (testBtn) {
      testBtn.onclick = async () => {
        const targetHabit = cachedHabits.find(h => h.id === currentSelectedHabitId);
        if (!targetHabit) return;
        testBtn.disabled = true;
        if (testStatus) testStatus.textContent = en() ? '⏳ Sending...' : '⏳ جاري الإرسال...';
        try {
          const res = await (window.widgets?.habits?.testHabitReminder
            ? window.widgets.habits.testHabitReminder({ habitId: targetHabit.id, lang: s.language || 'ar' })
            : { ok: false, error: 'unavailable' });
          if (res?.ok || res?.success) {
            if (testStatus) {
              testStatus.style.color = '#10b981';
              testStatus.textContent = en() ? '✅ Sent successfully!' : '✅ تم الإرسال بنجاح!';
            }
          } else {
            if (testStatus) {
              testStatus.style.color = '#ef4444';
              testStatus.textContent = en() ? `❌ Failed: ${res?.error || 'error'}` : `❌ فشل: ${res?.error || 'خطأ'}`;
            }
          }
        } catch (err) {
          if (testStatus) {
            testStatus.style.color = '#ef4444';
            testStatus.textContent = `❌ ${err.message || 'Error'}`;
          }
        } finally {
          testBtn.disabled = false;
          setTimeout(() => { if (testStatus) testStatus.textContent = ''; }, 4000);
        }
      };
    }

    const refreshHabits = async () => {
      try {
        if (window.widgets?.habits?.getState) {
          const state = await window.widgets.habits.getState();
          cachedHabits = (state?.habits || []).filter(h => !h.archived);
        } else if (window.widgets?.habits?.getHabits) {
          const list = await window.widgets.habits.getHabits(true);
          cachedHabits = (list || []).filter(h => !h.archived);
        }
      } catch (err) {
        console.warn('Failed to load habits for WhatsApp settings:', err);
      }
      renderHabits();
    };

    renderHabits();
    window.__refreshWaHabits = refreshHabits;
    await refreshHabits();

    if (window.widgets?.habits?.onChange) {
      window.widgets.habits.onChange((newList) => {
        if (Array.isArray(newList)) {
          cachedHabits = newList.filter(h => !h.archived);
          renderHabits();
        }
      });
    }
  };

  setupHabitRemindersCustomizer();

  // ── Interactive Template Builder, Presets & Live Preview ──
  const PRESETS_AR = {
    quick: '🚨 تنبيه تسليم عاجل!\n📌 المهمة: {taskTitle}\n📚 المادة: {courseName}\n⏳ المتبقي: {timeLeft}\n🔗 رابط المهمة: {link}',
    detailed: '📚 مقرر: {courseName}\n📌 التكليف: {taskTitle}\n⚠️ درجة الأهمية: {priority}\n⏳ الموعد النهائي: {deadline} (متبقي {timeLeft})\n🔗 الرابط المباشر للتسليم: {link}',
    formal: 'السلام عليكم ورحمة الله وبركاته،\nإشعار رسمي من {senderName}:\nلديك تكليف جديد مطلوب تسليمه لمادة {courseName}.\n📌 عنوان التكليف: "{taskTitle}"\n⏳ آخر موعد لقبول الحل: {deadline} ({timeLeft})\n🔗 يرجى مراجعة المهمة وتسليمها عبر الرابط:\n{link}',
  };

  const PRESETS_EN = {
    quick: '🚨 Urgent Assignment Alert!\n📌 Task: {taskTitle}\n📚 Course: {courseName}\n⏳ Time Left: {timeLeft}\n🔗 Link: {link}',
    detailed: '📚 Course: {courseName}\n📌 Task: {taskTitle}\n⚠️ Urgency: {priority}\n⏳ Deadline: {deadline} ({timeLeft} remaining)\n🔗 Submission Link: {link}',
    formal: 'Hello,\nFormal Notification from {senderName}:\nYou have an upcoming assignment due for {courseName}.\n📌 Title: "{taskTitle}"\n⏳ Final Deadline: {deadline} ({timeLeft})\n🔗 Please review and submit via:\n{link}',
  };

  const currentPresets = () => (en() ? PRESETS_EN : PRESETS_AR);

  function applyPreset(text) {
    const editor = $('#waTemplate');
    if (!editor) return;
    editor.value = text;
    setGroup('whatsapp', { template: text });
    updatePreview();
  }

  if ($('#waPresetQuick')) $('#waPresetQuick').onclick = () => applyPreset(currentPresets().quick);
  if ($('#waPresetDetailed')) $('#waPresetDetailed').onclick = () => applyPreset(currentPresets().detailed);
  if ($('#waPresetFormal')) $('#waPresetFormal').onclick = () => applyPreset(currentPresets().formal);

  // Click tag chips to insert into template
  const chips = document.querySelectorAll('.wa-tag-chip');
  chips.forEach((chip) => {
    chip.onclick = () => {
      const tag = chip.dataset.tag;
      const editor = $('#waTemplate');
      if (!editor || !tag) return;
      const start = editor.selectionStart || editor.value.length;
      const end = editor.selectionEnd || editor.value.length;
      const val = editor.value;
      editor.value = val.slice(0, start) + tag + val.slice(end);
      editor.focus();
      editor.selectionStart = editor.selectionEnd = start + tag.length;
      setGroup('whatsapp', { template: editor.value });
      updatePreview();
    };
  });

  function updatePreview() {
    const editor = $('#waTemplate');
    const previewText = $('#waPreviewText');
    const contactEl = $('#waPreviewSenderName');
    const defaultSender = en() ? 'Assignment' : 'مساعد المهام';
    const sender = ($('#waSenderName')?.value || '').trim() || defaultSender;
    if (contactEl) contactEl.textContent = sender;

    const template = (editor?.value || '').trim() || currentPresets().quick;
    const formatted = template
      .replace(/\{taskTitle\}/g, en() ? 'Database Project (Deliverable 2)' : 'مشروع قواعد البيانات (Deliverable 2)')
      .replace(/\{courseName\}/g, en() ? 'Software Engineering' : 'هندسة البرمجيات')
      .replace(/\{deadline\}/g, en() ? 'Tomorrow, 11:59 PM' : 'غداً، 11:59 م')
      .replace(/\{timeLeft\}/g, en() ? '23 hrs 15 mins' : '23 ساعة و 15 دقيقة')
      .replace(/\{priority\}/g, en() ? 'High Urgency 🚨' : 'عاجلة جداً 🚨')
      .replace(/\{link\}/g, 'https://classroom.google.com/c/demo')
      .replace(/\{senderName\}/g, sender);

    if (previewText) previewText.textContent = formatted;

    const previewTime = $('#waPreviewTime');
    if (previewTime) {
      previewTime.textContent = en() ? '11:59 PM ✓✓' : '11:59 م ✓✓';
    }
  }

  const isDefaultArPreset = !wa.template || Object.values(PRESETS_AR).includes(wa.template);
  const isDefaultEnPreset = Object.values(PRESETS_EN).includes(wa.template);
  let initialTemplate = wa.template;
  if (!initialTemplate) {
    initialTemplate = currentPresets().quick;
  } else if (en() && isDefaultArPreset) {
    initialTemplate = PRESETS_EN.quick;
  } else if (!en() && isDefaultEnPreset) {
    initialTemplate = PRESETS_AR.quick;
  }

  if ($('#waTemplate')) {
    $('#waTemplate').value = initialTemplate;
    $('#waTemplate').oninput = (e) => {
      setGroup('whatsapp', { template: e.target.value.trim() });
      updatePreview();
    };
  }
  updatePreview();

  if ($('#waApiKey')) $('#waApiKey').value = wa.apiKey || '';
  if ($('#waGatewayUrl')) $('#waGatewayUrl').value = wa.gatewayUrl || 'http://localhost:2785';
  if ($('#waSessionId')) $('#waSessionId').value = wa.sessionId || 'default';
  if ($('#waFrequency')) $('#waFrequency').value = String(wa.frequencyMinutes ?? 15);

  // OpenWA local server state & polling
  let openwaPollTimer = null;
  const updateOpenWaServerStatus = async () => {
    if (!window.widgets?.openwa) return;
    try {
      const res = await window.widgets.openwa.status();
      const badge = $('#waServerBadge');
      const qrBox = $('#waQrBox');
      const qrImg = $('#waQrImg');
      if (!badge) return;

      if (!res || !res.online) {
        badge.textContent = t('s.waStatusStopped');
        badge.className = 'wa-status-pill stopped';
        if (qrBox) qrBox.style.display = 'none';
        return;
      }

      if (res.connected) {
        badge.textContent = t('s.waStatusConnected');
        badge.className = 'wa-status-pill connected';
        if (qrBox) qrBox.style.display = 'none';
      } else if (res.needsQr || res.status === 'SCAN_QR_CODE') {
        badge.textContent = t('s.waStatusScan');
        badge.className = 'wa-status-pill scan';
        if (qrBox && qrImg) {
          qrBox.style.display = 'block';
          const qrData = await window.widgets.openwa.qr();
          if (qrData?.qr && qrImg.src !== qrData.qr) qrImg.src = qrData.qr;
        }
      } else {
        badge.textContent = t('s.waStatusChecking');
        badge.className = 'wa-status-pill';
        if (qrBox) qrBox.style.display = 'none';
      }
    } catch {
      const badge = $('#waServerBadge');
      if (badge) {
        badge.textContent = t('s.waStatusError');
        badge.className = 'wa-status-pill stopped';
      }
    }
  };

  const isOpenWaTabVisible = () => {
    if (document.hidden) return false;
    const fields = $('#waOpenWaFields');
    return Boolean(fields && fields.offsetParent !== null);
  };

  const startOpenWaPolling = () => {
    if (openwaPollTimer) clearInterval(openwaPollTimer);
    if (isOpenWaTabVisible()) updateOpenWaServerStatus();
    openwaPollTimer = setInterval(() => {
      if (isOpenWaTabVisible()) updateOpenWaServerStatus();
    }, 2500);
  };
  window.addEventListener('beforeunload', () => {
    if (openwaPollTimer) { clearInterval(openwaPollTimer); openwaPollTimer = null; }
  });

  const updateProviderUI = (prov) => {
    const isCallMeBot = prov === 'callmebot';
    if ($('#waCallMeBotFields')) $('#waCallMeBotFields').style.display = isCallMeBot ? 'block' : 'none';
    if ($('#waOpenWaFields')) $('#waOpenWaFields').style.display = isCallMeBot ? 'none' : 'block';
    if (isCallMeBot) {
      if (openwaPollTimer) { clearInterval(openwaPollTimer); openwaPollTimer = null; }
    } else {
      startOpenWaPolling();
    }
  };
  updateProviderUI(currentProvider);

  if ($('#waProvider')) {
    $('#waProvider').onchange = (e) => {
      const prov = e.target.value;
      updateProviderUI(prov);
      setGroup('whatsapp', { provider: prov });
    };
  }

  switchEl('#waAutoStartServer', wa.autoStartServer !== false, (v) => setGroup('whatsapp', { autoStartServer: v }));

  if ($('#waStartServerBtn')) {
    $('#waStartServerBtn').onclick = async () => {
      const btn = $('#waStartServerBtn');
      const badge = $('#waServerBadge');
      btn.disabled = true;
      if (badge) {
        badge.textContent = t('s.waStatusStarting');
        badge.className = 'wa-status-pill';
      }
      try {
        await window.widgets.openwa.start();
        setTimeout(updateOpenWaServerStatus, 1000);
      } catch {
        if (badge) {
          badge.textContent = t('s.waStatusError');
          badge.className = 'wa-status-pill stopped';
        }
      } finally {
        btn.disabled = false;
      }
    };
  }

  if ($('#waStopServerBtn')) {
    $('#waStopServerBtn').onclick = async () => {
      const btn = $('#waStopServerBtn');
      btn.disabled = true;
      try {
        await window.widgets.openwa.stop();
        setTimeout(updateOpenWaServerStatus, 500);
      } finally {
        btn.disabled = false;
      }
    };
  }

  if ($('#waRefreshStatusBtn')) {
    $('#waRefreshStatusBtn').onclick = () => updateOpenWaServerStatus();
  }

  if ($('#waOpenQrBrowserBtn')) {
    $('#waOpenQrBrowserBtn').onclick = () => {
      window.widgets.openExternal('http://localhost:2785/scan');
    };
  }

  if ($('#waOpenBotBtn')) {
    $('#waOpenBotBtn').onclick = () => {
      window.widgets.openExternal('https://wa.me/34623786449?text=I+allow+callmebot+to+send+me+messages');
    };
  }

  if ($('#waOpenBot2Btn')) {
    $('#waOpenBot2Btn').onclick = () => {
      window.widgets.openExternal('https://wa.me/34623912204?text=I+allow+callmebot+to+send+me+messages');
    };
  }

  if ($('#waOpenHelpLink')) {
    $('#waOpenHelpLink').onclick = () => {
      window.widgets.openExternal('https://www.callmebot.com/blog/free-api-whatsapp-messages/');
    };
  }

  if ($('#waApiKey')) $('#waApiKey').onchange = (e) => setGroup('whatsapp', { apiKey: e.target.value.trim() });
  if ($('#waGatewayUrl')) $('#waGatewayUrl').onchange = (e) => setGroup('whatsapp', { gatewayUrl: e.target.value.trim() });
  if ($('#waSessionId')) $('#waSessionId').onchange = (e) => setGroup('whatsapp', { sessionId: e.target.value.trim() });
  if ($('#waFrequency')) $('#waFrequency').onchange = (e) => setGroup('whatsapp', { frequencyMinutes: Number(e.target.value) });

  if ($('#waTestBtn')) {
    $('#waTestBtn').onclick = async () => {
      const btn = $('#waTestBtn');
      const status = $('#waTestStatus');
      const provider = ($('#waProvider')?.value || 'openwa').toLowerCase();
      const validNumbers = phoneNumbers.map((p) => p.trim()).filter(Boolean);
      const isGroup = $('#waSendToGroup')?.getAttribute('aria-checked') === 'true';
      const groupId = ($('#waGroupId')?.value || '').trim();

      if (!validNumbers.length && (!isGroup || !groupId)) {
        if (status) {
          status.textContent = t('s.waPhone');
          status.style.color = '#ef4444';
        }
        return;
      }
      btn.disabled = true;
      if (status) {
        status.textContent = t('s.waTesting');
        status.style.color = 'var(--accent)';
      }
      try {
        const cfg = {
          provider,
          phoneNumbers: validNumbers,
          phone: validNumbers.join(', '),
          sendToGroup: isGroup,
          groupId,
          senderName: ($('#waSenderName')?.value || '').trim(),
          template: ($('#waTemplate')?.value || '').trim(),
          apiKey: ($('#waApiKey')?.value || '').trim(),
          gatewayUrl: ($('#waGatewayUrl')?.value || '').trim() || 'http://localhost:2785',
          sessionId: ($('#waSessionId')?.value || '').trim() || 'default',
        };
        const res = await window.widgets.whatsapp.test(cfg);
        if (res && res.ok) {
          if (status) {
            status.textContent = t('s.waTestOk');
            status.style.color = '#10b981';
          }
        } else if (status) {
          status.textContent = t('s.waTestFail', { err: res?.error || 'Error' });
          status.style.color = '#ef4444';
        }
      } catch (err) {
        if (status) {
          status.textContent = t('s.waTestFail', { err: err.message });
          status.style.color = '#ef4444';
        }
      } finally {
        btn.disabled = false;
      }
    };
  }
}

function buildInterval() {
  const sel = $('#interval');
  sel.replaceChildren(...INTERVALS.map((h) => el('option', { value: String(h) },
    h === 1 ? t('s.everyHour') : t(h <= 10 ? 's.everyHours' : 's.everyHoursMany', { n: digits(h) }))));
  sel.value = String(s.quranIntervalHours ?? 6);
}

function buildTafsirPicker() {
  const sel = $('#tafsir');
  const list = (sources && sources.editions) || [];
  sel.replaceChildren(...list.map((e) =>
    el('option', { value: e.slug, selected: e.slug === s.tafsir }, en() ? `${e.en} · ${e.ar}` : e.ar)
  ));
  updateTafsirNote();
}

function updateTafsirNote() {
  const list = (sources && sources.editions) || [];
  const cur = list.find((e) => e.slug === s.tafsir);
  $('#tafsirNote').textContent = cur
    ? (en() ? [cur.authorEn || cur.en] : [cur.authorAr, cur.noteAr]).filter(Boolean).join(' — ')
    : '';
}

function buildTranslationPicker() {
  const sel = $('#translation');
  const list = (sources && sources.translations) || [];
  sel.replaceChildren(...list.map((x) =>
    el('option', { value: x.slug, selected: x.slug === s.translation }, en() ? x.en : x.ar)
  ));
  $('#trRow').hidden = !s.showTranslation;
}

function buildSources() {
  if (!sources) return;
  const rows = [
    [t('s.srcText'), `${en() ? sources.text.en : sources.text.ar} — ${sources.text.scriptAr}`],
    [t('s.srcVerify'), t('s.srcVerifyVal', { name: en() ? sources.verifier.en : sources.verifier.ar })],
    [t('s.srcTafsir'), t('s.srcTafsirVal', { n: digits(sources.editions.length) })],
    [t('s.srcHadith'), t('s.srcHadithVal')],
  ];
  $('#sources').replaceChildren(...rows.map(([k, v]) =>
    el('div', { class: 'src-row' },
      el('span', { class: 'src-key', text: k }),
      el('span', { class: 'src-val', text: v })
    )
  ));
}

/**
 * One row per widget: name, size preset, exact width × height, a lock that
 * stops it moving or resizing, and a show/hide switch.
 */
function buildWidgetRows() {
  const w = s.widgets || {};
  const ids = WIDGET_ORDER.filter((id) => catalog[id]);
  const isAr = lang() === 'ar';
  const sizeLabels = {
    icon: isAr ? 'أيقونة' : 'Icon',
    xs: isAr ? 'صغير جدًا' : 'Extra small',
    s: isAr ? 'صغير' : 'Small',
    m: isAr ? 'متوسط' : 'Medium',
    l: isAr ? 'كبير' : 'Large',
    xl: isAr ? 'كبير جدًا' : 'Extra large',
    wide: isAr ? 'عريض' : 'Wide banner',
    tall: isAr ? 'طولي' : 'Tall tower',
    max: isAr ? 'موسع كامل' : 'Expanded max',
  };
  const widgetLabels = {
    clock: isAr ? '⏰ الساعة ومواقيت الصلاة' : '⏰ Clock & Prayer',
    pomodoro: isAr ? '⏳ مؤقت التركيز وبومودورو' : '⏳ Focus & Pomodoro',
    calendar: isAr ? '🗓️ التقويم والمناسبات' : '🗓️ Calendar & Events',
    habits: isAr ? '🔥 متتبع العادات والعافية' : '🔥 Habits Tracker',
    quran: isAr ? '📖 المصحف الشريف والورد' : '📖 Quran & Tafsir',
    todo: isAr ? '📋 قائمة المهام والكلاسرووم' : '📋 Tasks & Classroom',
    notes: isAr ? '📝 الملاحظات السريعة' : '📝 Notes',
    email: isAr ? '📬 البريد الإلكتروني' : '📬 Email',
    photo: isAr ? '🖼️ إطار الصور' : '🖼️ Photo Frame',
  };

  $('#widgetRows').replaceChildren(...ids.map((id) => {
    const cap = id[0].toUpperCase() + id.slice(1);
    const info = catalog[id];
    const cleanId = String(id).replace(/^w\./, '');
    const size = el('select', { class: 'picker size', id: `size${cap}`, title: t('s.size') },
      ...info.sizes.map((k) => {
        const rawK = String(k).replace(/^(s\.)?size\./, '');
        const label = sizeLabels[rawK] || (rawK === 'icon' ? (isAr ? 'أيقونة' : 'Icon') : (sizeLabels[k] || (t(`s.size.${rawK}`) !== `s.size.${rawK}` ? t(`s.size.${rawK}`) : (t(`size.${rawK}`) !== `size.${rawK}` ? t(`size.${rawK}`) : rawK))));
        return el('option', { value: rawK, selected: (w[id]?.size || w[cleanId]?.size || 'm') === rawK }, label);
      }));
    size.addEventListener('change', () => window.widgets.widgetSize(id, size.value));

    const b = info.bounds || {};
    const num = (axis) => {
      const input = el('input', {
        class: 'field num dim', type: 'number', id: `${axis === 'w' ? 'width' : 'height'}${cap}`, step: '10',
        min: String(info.min ? info.min[axis === 'w' ? 0 : 1] : 120),
        title: t(axis === 'w' ? 's.width' : 's.height'),
        value: String((axis === 'w' ? b.width : b.height) || ''),
      });
      input.addEventListener('change', async () => {
        const W = Number(document.getElementById(`width${cap}`).value);
        const H = Number(document.getElementById(`height${cap}`).value);
        const next = await window.widgets.widgetBounds(id, W, H);
        if (next) {
          document.getElementById(`width${cap}`).value = String(next.width);
          document.getElementById(`height${cap}`).value = String(next.height);
        }
      });
      return input;
    };

    const lock = el('button', {
      class: `icon-btn lock${w[id]?.locked ? ' on' : ''}`, id: `lock${cap}`, title: t('s.lockTitle'),
      onclick: async () => {
        const next = !document.getElementById(`lock${cap}`).classList.contains('on');
        document.getElementById(`lock${cap}`).classList.toggle('on', next);
        await window.widgets.widgetLock(id, next);
      },
    }, icon('pin'));

    const fallbackTitle = (cleanId === 'habits' ? (isAr ? 'متتبع العادات' : 'Habits Tracker') : info.title);
    const titleText = widgetLabels[cleanId] || widgetLabels[id] || (t(`w.${cleanId}`) !== `w.${cleanId}` ? t(`w.${cleanId}`) : (t(`w.${id}`) !== `w.${id}` ? t(`w.${id}`) : fallbackTitle));
    const sw = el('button', { class: 'switch', id: `w${cap}`, role: 'switch' });
    const row = el('div', { class: 'row switch-row widget-row' },
      el('label', { for: `w${cap}`, text: titleText }),
      size,
      el('span', { class: 'dims' }, num('w'), el('span', { class: 'times', text: '×' }), num('h')),
      lock,
      sw
    );
    switchEl(sw, w[id]?.visible, (v) => window.widgets.widgetsVisible(id, v));
    return row;
  }));
}

async function syncWidgetRows() {
  const w = s.widgets || {};
  try { catalog = await window.widgets.catalog(); } catch { /* keep the old one */ }
  for (const id of Object.keys(catalog)) {
    const cap = id[0].toUpperCase() + id.slice(1);
    const sw = document.getElementById(`w${cap}`);
    const size = document.getElementById(`size${cap}`);
    const lock = document.getElementById(`lock${cap}`);
    if (sw) sw.setAttribute('aria-checked', w[id]?.visible ? 'true' : 'false');
    if (size && w[id]?.size) size.value = w[id].size;
    if (lock) lock.classList.toggle('on', Boolean(w[id]?.locked));
    const b = catalog[id].bounds;
    for (const key of ['width', 'height']) {
      const input = document.getElementById(`${key}${cap}`);
      if (input && b && document.activeElement !== input) input.value = String(b[key]);
    }
  }

  const ovSwitch = $('#preventOpenWidgetsOverlap');
  if (ovSwitch) {
    const on = Boolean(s.preventOpenWidgetsOverlap);
    ovSwitch.classList.toggle('on', on);
    ovSwitch.setAttribute('aria-checked', on ? 'true' : 'false');
  }

  syncWidgetEnableSwitches();
}

const WIDGET_ENABLE_MAP = {
  clock: 'enableClockWidget',
  pomodoro: 'enablePomodoroWidget',
  calendar: 'enableCalendarWidget',
  habits: 'habitsEnabled',
  quran: 'enableQuranWidget',
  todo: 'enableTodoWidget',
  notes: 'enableNotesWidget',
  email: 'emailEnabled',
  photo: 'enablePhotoWidget',
};

function isWidgetEnabled(id) {
  const w = s.widgets || {};
  if (id === 'habits' && (w.habits?.visible === undefined || w.habits?.visible === null)) {
    return s.habits?.enabled !== false;
  }
  if (id === 'email' && (w.email?.visible === undefined || w.email?.visible === null)) {
    return Boolean(s.email?.enabled);
  }
  return Boolean(w[id]?.visible);
}

function syncWidgetEnableSwitches() {
  for (const [id, elId] of Object.entries(WIDGET_ENABLE_MAP)) {
    const btn = document.getElementById(elId);
    if (!btn) continue;
    btn.setAttribute('aria-checked', isWidgetEnabled(id) ? 'true' : 'false');
  }
}

function wireWidgetEnableSwitches() {
  for (const [id, elId] of Object.entries(WIDGET_ENABLE_MAP)) {
    const btn = document.getElementById(elId);
    if (!btn) continue;
    switchEl(btn, isWidgetEnabled(id), async (next) => {
      await window.widgets.widgetsVisible(id, next);
      if (id === 'habits') {
        await setGroup('habits', { enabled: next });
      } else if (id === 'email') {
        await setGroup('email', { enabled: next });
      }
      if (s.widgets && s.widgets[id]) {
        s.widgets[id].visible = next;
      }
      syncWidgetEnableSwitches();
      syncWidgetRows();
    });
  }
}

/* ---------- fonts ---------- */

function look() {
  return { ...LOOK_DEFAULTS, ...(s.look || {}) };
}

function buildFontCards() {
  for (const [key, list] of Object.entries(FONT_CHOICES)) {
    const curFont = getEffectiveFont(key);
    $(`#${key}`).replaceChildren(...list.map(([id, name, family]) => el('button', {
      class: `font-card${curFont === id ? ' on' : ''}`,
      dataset: { font: id },
      title: name,
      onclick: () => {
        if (currentScope === 'global') {
          setGroup('look', { [key]: id });
        } else {
          saveScopedStyle(key, id);
        }
        for (const c of document.querySelectorAll(`#${key} .font-card`)) c.classList.toggle('on', c.dataset.font === id);
        syncAppearanceScopeUI();
      },
    },
      el('span', { class: 'font-sample', style: `font-family:${family}`, text: SAMPLES[key] }),
      el('span', { class: 'font-name', text: name }))));
  }
}

function markFontCards() {
  for (const key of Object.keys(FONT_CHOICES)) {
    const curFont = getEffectiveFont(key);
    for (const c of document.querySelectorAll(`#${key} .font-card`)) {
      c.classList.toggle('on', c.dataset.font === curFont);
    }
  }
}

function syncTypographyControls() {
  const curUi = getEffectiveLookProp('uiWeight');
  const curNum = getEffectiveLookProp('numWeight');
  const curSpacing = getEffectiveLookProp('numSpacing');
  const curLH = getEffectiveLookProp('lineHeight');

  const sel = $('#uiWeight');
  if (sel) sel.value = String(curUi ?? 400);

  const numW = $('#numWeight');
  const numWOut = $('#numWeightOut');
  if (numW) numW.value = String(curNum ?? 300);
  if (numWOut) numWOut.textContent = digits(curNum ?? 300);

  const numS = $('#numSpacing');
  const numSOut = $('#numSpacingOut');
  const spVal = Math.round((curSpacing ?? -0.02) * 100);
  if (numS) numS.value = String(spVal);
  if (numSOut) numSOut.textContent = digits(spVal);

  const lh = $('#lineHeight');
  const lhOut = $('#lineHeightOut');
  const lhVal = Math.round((curLH ?? 1) * 100);
  if (lh) lh.value = String(lhVal);
  if (lhOut) lhOut.textContent = pct(lhVal);
}

function buildTypography() {
  const cur = look();
  const sel = $('#uiWeight');
  sel.replaceChildren(...[300, 400, 500, 600].map((w) => el('option', { value: String(w), selected: cur.uiWeight === w }, t(`s.w${w}`))));
  sel.onchange = (e) => {
    const val = Number(e.target.value);
    if (currentScope === 'global') setGroup('look', { uiWeight: val });
    else saveScopedStyle('uiWeight', val);
    syncAppearanceScopeUI();
  };
  range('#numWeight', '#numWeightOut', cur.numWeight, (v) => digits(v), (v) => {
    if (currentScope === 'global') setGroup('look', { numWeight: v });
    else saveScopedStyle('numWeight', v);
    syncAppearanceScopeUI();
  });
  range('#numSpacing', '#numSpacingOut', Math.round(cur.numSpacing * 100), (v) => digits(v), (v) => {
    if (currentScope === 'global') setGroup('look', { numSpacing: v / 100 });
    else saveScopedStyle('numSpacing', v / 100);
    syncAppearanceScopeUI();
  });
  range('#lineHeight', '#lineHeightOut', Math.round(cur.lineHeight * 100), pct, (v) => {
    if (currentScope === 'global') setGroup('look', { lineHeight: v / 100 });
    else saveScopedStyle('lineHeight', v / 100);
    syncAppearanceScopeUI();
  });

  buildFontColorSwatches();
  markFontColorSwatches();

  if ($('#fontColorPick') && !$('#fontColorPick')._bound) {
    $('#fontColorPick')._bound = true;
    $('#fontColorPick').addEventListener('input', (e) => setFontColor(e.target.value));
  }
  if ($('#fontColorResetBtn') && !$('#fontColorResetBtn')._bound) {
    $('#fontColorResetBtn')._bound = true;
    $('#fontColorResetBtn').addEventListener('click', () => setFontColor('inherit'));
  }
}

/* ---------- glass and motion ---------- */

function syncLookControls() {
  const curTint = getEffectiveLookProp('tint') || '';
  const curTintStrength = Math.round((getEffectiveLookProp('tintStrength') ?? 0.25) * 100);
  const curEdge = Math.round((getEffectiveLookProp('edge') ?? 1) * 100);
  const curHover = Math.round((getEffectiveLookProp('hover') ?? 1) * 100);
  const curSheen = getEffectiveLookProp('sheenRadius') ?? 240;
  const curBorderWidth = getEffectiveLookProp('borderWidth') ?? 1;
  const curMotion = getEffectiveLookProp('motion') ?? 1;
  const curDensity = getEffectiveLookProp('density') || 'normal';
  const curContrast = getEffectiveLookProp('contrast') || 'normal';
  const curGrain = getEffectiveLookProp('grain') !== false;

  for (const n of document.querySelectorAll('#tintSwatches .swatch')) {
    n.classList.toggle('on', (n.dataset.color || '') === curTint);
  }

  const ts = $('#tintStrength');
  const tsOut = $('#tintStrengthOut');
  if (ts) ts.value = String(curTintStrength);
  if (tsOut) tsOut.textContent = pct(curTintStrength);

  const ed = $('#edge');
  const edOut = $('#edgeOut');
  if (ed) ed.value = String(curEdge);
  if (edOut) edOut.textContent = pct(curEdge);

  const hv = $('#hover');
  const hvOut = $('#hoverOut');
  if (hv) hv.value = String(curHover);
  if (hvOut) hvOut.textContent = pct(curHover);

  const sh = $('#sheenRadius');
  const shOut = $('#sheenRadiusOut');
  if (sh) sh.value = String(curSheen);
  if (shOut) shOut.textContent = `${digits(curSheen)}px`;

  if ($('#borderWidth')) $('#borderWidth').value = String(curBorderWidth);
  if ($('#motion')) $('#motion').value = String(curMotion);
  if ($('#density')) $('#density').value = curDensity;
  if ($('#contrast')) $('#contrast').value = curContrast;
  if ($('#grain')) $('#grain').setAttribute('aria-checked', curGrain ? 'true' : 'false');
}

function buildLook() {
  const cur = look();
  $('#tintSwatches').replaceChildren(...TINTS.map((c) => el('button', {
    class: `swatch tint${(cur.tint || '') === c ? ' on' : ''}${c ? '' : ' none'}`,
    style: c ? `background:${c}` : '',
    dataset: { color: c },
    title: c || t('s.tintNone'),
    onclick: () => {
      if (currentScope === 'global') setGroup('look', { tint: c });
      else saveScopedStyle('tint', c);
      for (const n of document.querySelectorAll('#tintSwatches .swatch')) n.classList.toggle('on', n.dataset.color === c);
      syncAppearanceScopeUI();
    },
  })));
  range('#tintStrength', '#tintStrengthOut', Math.round(cur.tintStrength * 100), pct, (v) => {
    if (currentScope === 'global') setGroup('look', { tintStrength: v / 100 });
    else saveScopedStyle('tintStrength', v / 100);
    syncAppearanceScopeUI();
  });
  range('#edge', '#edgeOut', Math.round(cur.edge * 100), pct, (v) => {
    if (currentScope === 'global') setGroup('look', { edge: v / 100 });
    else saveScopedStyle('edge', v / 100);
    syncAppearanceScopeUI();
  });
  range('#hover', '#hoverOut', Math.round(cur.hover * 100), pct, (v) => {
    if (currentScope === 'global') setGroup('look', { hover: v / 100 });
    else saveScopedStyle('hover', v / 100);
    syncAppearanceScopeUI();
  });
  range('#sheenRadius', '#sheenRadiusOut', cur.sheenRadius !== undefined ? cur.sheenRadius : 240, (v) => `${digits(v)}px`, (v) => {
    if (currentScope === 'global') setGroup('look', { sheenRadius: v });
    else saveScopedStyle('sheenRadius', v);
    syncAppearanceScopeUI();
  });
  $('#borderWidth').value = String(cur.borderWidth);
  $('#borderWidth').onchange = (e) => {
    const val = Number(e.target.value);
    if (currentScope === 'global') setGroup('look', { borderWidth: val });
    else saveScopedStyle('borderWidth', val);
    syncAppearanceScopeUI();
  };
  $('#motion').value = String(cur.motion);
  $('#motion').onchange = (e) => {
    const val = Number(e.target.value);
    if (currentScope === 'global') setGroup('look', { motion: val });
    else saveScopedStyle('motion', val);
    syncAppearanceScopeUI();
  };
  $('#density').value = cur.density;
  $('#density').onchange = (e) => {
    const val = e.target.value;
    if (currentScope === 'global') setGroup('look', { density: val });
    else saveScopedStyle('density', val);
    syncAppearanceScopeUI();
  };
  $('#contrast').value = cur.contrast;
  $('#contrast').onchange = (e) => {
    const val = e.target.value;
    if (currentScope === 'global') setGroup('look', { contrast: val });
    else saveScopedStyle('contrast', val);
    syncAppearanceScopeUI();
  };
  switchEl('#grain', cur.grain, (v) => {
    if (currentScope === 'global') setGroup('look', { grain: v });
    else saveScopedStyle('grain', v);
    syncAppearanceScopeUI();
  });
}

/* ---------- eco & laptop battery saver ---------- */

let currentEcoScope = 'global';
let ecoPowerSubscribed = false;

const ECO_WIDGET_LIST = [
  { id: 'clock', icon: '⏰', nameAr: 'الساعة', nameEn: 'Clock' },
  { id: 'pomodoro', icon: '⏳', nameAr: 'بومودورو', nameEn: 'Pomodoro' },
  { id: 'calendar', icon: '📅', nameAr: 'التقويم', nameEn: 'Calendar' },
  { id: 'todo', icon: '📋', nameAr: 'المهام', nameEn: 'To-Do List' },
  { id: 'habits', icon: '🌱', nameAr: 'العادات', nameEn: 'Habits' },
  { id: 'quran', icon: '📖', nameAr: 'المصحف', nameEn: 'Quran' },
  { id: 'notes', icon: '📝', nameAr: 'الملاحظات', nameEn: 'Notes' },
  { id: 'email', icon: '📬', nameAr: 'البريد', nameEn: 'Email' },
  { id: 'photo', icon: '🖼️', nameAr: 'الصور', nameEn: 'Photo Frame' },
  { id: 'folder', icon: '📁', nameAr: 'الصندوق', nameEn: 'Folder' },
];

function getWidgetEcoConfig(wid) {
  if (!s.eco || !s.eco.widgets) return null;
  return s.eco.widgets[wid] || null;
}

function getEffectiveWidgetEco(wid) {
  const eco = s.eco || { mode: 'auto', sleepMini: true, pauseOnLock: true, lightShaders: true };
  const globalMode = eco.mode || 'auto';
  const globalSleepMini = eco.sleepMini !== false;
  const globalPauseOnLock = eco.pauseOnLock !== false;
  const globalLightShaders = eco.lightShaders !== false;

  if (!wid || wid === 'global') {
    return {
      mode: globalMode,
      sleepMini: globalSleepMini,
      pauseOnLock: globalPauseOnLock,
      lightShaders: globalLightShaders,
      isCustom: false,
      rawCustom: {},
    };
  }

  const custom = getWidgetEcoConfig(wid) || {};
  const hasCustom = Boolean(s.eco?.widgets?.[wid] && Object.keys(s.eco.widgets[wid]).length > 0);
  const mode = (custom.mode && custom.mode !== 'inherit') ? custom.mode : globalMode;
  const sleepMini = (custom.sleepMini !== undefined && custom.sleepMini !== 'inherit')
    ? custom.sleepMini !== false
    : globalSleepMini;
  const pauseOnLock = (custom.pauseOnLock !== undefined && custom.pauseOnLock !== 'inherit')
    ? custom.pauseOnLock !== false
    : globalPauseOnLock;
  const lightShaders = (custom.lightShaders !== undefined && custom.lightShaders !== 'inherit')
    ? custom.lightShaders !== false
    : globalLightShaders;

  return {
    mode,
    sleepMini,
    pauseOnLock,
    lightShaders,
    isCustom: hasCustom,
    rawCustom: custom,
  };
}

function updateEcoLiveBadge(powerStatus) {
  const badge = $('#ecoLiveBadge');
  if (!badge) return;
  const eff = getEffectiveWidgetEco(currentEcoScope);
  const mode = eff.mode;
  const onBat = Boolean(powerStatus?.onBattery);

  badge.className = 'eco-live-badge';
  if (onBat) {
    badge.classList.add('is-battery');
    badge.textContent = t('s.ecoBadgeBattery');
  } else if (mode === 'always') {
    badge.classList.add('is-always');
    badge.textContent = t('s.ecoBadgeAlways');
  } else {
    badge.classList.add('is-ac');
    badge.textContent = t('s.ecoBadgeAc');
  }
}

function setEcoProp(prop, value) {
  if (currentEcoScope === 'global') {
    setGroup('eco', { [prop]: value });
  } else {
    const curEco = s.eco || {};
    const curWidgets = { ...(curEco.widgets || {}) };
    const curWid = { ...(curWidgets[currentEcoScope] || {}) };

    if (value === 'inherit') {
      delete curWid[prop];
    } else {
      curWid[prop] = value;
    }

    if (Object.keys(curWid).length === 0) {
      delete curWidgets[currentEcoScope];
    } else {
      curWidgets[currentEcoScope] = curWid;
    }

    setGroup('eco', { widgets: curWidgets });
  }
  syncEcoScopeUI();
  renderEcoMatrixGrid();
  if (window.widgets?.power?.getStatus) {
    window.widgets.power.getStatus().then(updateEcoLiveBadge).catch(() => { });
  }
}

function resetEcoScope() {
  if (currentEcoScope === 'global') return;
  const curEco = s.eco || {};
  const curWidgets = { ...(curEco.widgets || {}) };
  delete curWidgets[currentEcoScope];
  setGroup('eco', { widgets: curWidgets });
  syncEcoScopeUI();
  renderEcoMatrixGrid();
  if (window.widgets?.power?.getStatus) {
    window.widgets.power.getStatus().then(updateEcoLiveBadge).catch(() => { });
  }
}

function syncEcoScopeUI() {
  const scopeSel = $('#ecoScopeSelect');
  if (scopeSel && scopeSel.value !== currentEcoScope) {
    scopeSel.value = currentEcoScope;
  }

  const pill = $('#ecoScopeStatusPill');
  const resetBtn = $('#ecoScopeResetBtn');
  const hintEl = $('#ecoScopeHintText');
  const modeSel = $('#ecoMode');
  const inheritOpt = $('#ecoModeInheritOpt');

  const eff = getEffectiveWidgetEco(currentEcoScope);

  if (currentEcoScope === 'global') {
    if (inheritOpt) inheritOpt.style.display = 'none';
    if (pill) {
      pill.textContent = t('s.scopeStatusGlobal');
      pill.classList.remove('custom');
    }
    if (resetBtn) resetBtn.style.display = 'none';
    if (hintEl) hintEl.textContent = t('s.ecoScopeGlobalHint');
    if (modeSel) modeSel.value = eff.mode;
  } else {
    if (inheritOpt) inheritOpt.style.display = '';
    const isCustom = eff.isCustom;
    if (pill) {
      pill.textContent = isCustom ? t('s.scopeStatusCustom') : t('s.scopeStatusInherit');
      pill.classList.toggle('custom', isCustom);
    }
    if (resetBtn) resetBtn.style.display = isCustom ? 'inline-flex' : 'none';
    if (hintEl) hintEl.textContent = isCustom ? t('s.ecoScopeWidgetHint') : t('s.ecoScopeFollowsHint');
    if (modeSel) {
      modeSel.value = (eff.rawCustom && eff.rawCustom.mode !== undefined) ? eff.rawCustom.mode : 'inherit';
    }
  }

  const setSwitch = (id, val) => {
    const b = $(id);
    if (b) b.setAttribute('aria-checked', val ? 'true' : 'false');
  };

  setSwitch('#ecoSleepMini', eff.sleepMini !== false);
  setSwitch('#ecoPauseOnLock', eff.pauseOnLock !== false);
  setSwitch('#ecoLightShaders', eff.lightShaders !== false);
}

function renderEcoMatrixGrid() {
  const grid = $('#ecoMatrixGrid');
  if (!grid) return;
  grid.innerHTML = '';

  const isEn = en();

  for (const w of ECO_WIDGET_LIST) {
    const eff = getEffectiveWidgetEco(w.id);
    const chip = document.createElement('div');
    chip.className = `eco-matrix-chip ${eff.isCustom ? 'is-custom' : 'is-inherited'} ${currentEcoScope === w.id ? 'is-active' : ''}`;
    chip.title = isEn ? `Click to configure ${w.nameEn}` : `اضغط لضبط ${w.nameAr}`;

    let modeText = '';
    if (eff.mode === 'off') modeText = isEn ? 'Off' : 'معطل';
    else if (eff.mode === 'always') modeText = isEn ? 'Always Eco' : 'توفير دائم';
    else modeText = isEn ? 'Auto (Battery)' : 'تلقائي';

    const sleepText = eff.sleepMini ? (isEn ? 'Freeze Mini' : 'تجميد مصغر') : (isEn ? 'Active Mini' : 'نشط أثناء التصغير');

    chip.innerHTML = `
      <div class="eco-matrix-chip-head">
        <span class="eco-matrix-chip-name">${w.icon} ${isEn ? w.nameEn : w.nameAr}</span>
        <span class="eco-matrix-chip-badge ${eff.isCustom ? 'custom' : 'inherit'}">
          ${eff.isCustom ? t('s.ecoCustomBadge') : t('s.ecoInheritBadge')}
        </span>
      </div>
      <div class="eco-matrix-chip-status">
        ${modeText} • ${sleepText}
      </div>
    `;

    chip.onclick = () => {
      currentEcoScope = w.id;
      syncEcoScopeUI();
      renderEcoMatrixGrid();
      const sec = document.getElementById('sec-eco');
      if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    };

    grid.appendChild(chip);
  }
}

function buildEcoControls() {
  const scopeSel = $('#ecoScopeSelect');
  if (scopeSel) {
    scopeSel.value = currentEcoScope;
    scopeSel.onchange = (e) => {
      currentEcoScope = e.target.value;
      syncEcoScopeUI();
      renderEcoMatrixGrid();
      if (window.widgets?.power?.getStatus) {
        window.widgets.power.getStatus().then(updateEcoLiveBadge).catch(() => { });
      }
    };
  }

  const resetBtn = $('#ecoScopeResetBtn');
  if (resetBtn) {
    resetBtn.onclick = () => resetEcoScope();
  }

  const modeSel = $('#ecoMode');
  if (modeSel) {
    modeSel.onchange = (e) => {
      setEcoProp('mode', e.target.value);
    };
  }

  const bindSwitch = (id, prop) => {
    const b = $(id);
    if (!b) return;
    b.onclick = () => {
      const curVal = b.getAttribute('aria-checked') === 'true';
      const nextVal = !curVal;
      b.setAttribute('aria-checked', nextVal ? 'true' : 'false');
      setEcoProp(prop, nextVal);
    };
  };

  bindSwitch('#ecoSleepMini', 'sleepMini');
  bindSwitch('#ecoPauseOnLock', 'pauseOnLock');
  bindSwitch('#ecoLightShaders', 'lightShaders');

  syncEcoScopeUI();
  renderEcoMatrixGrid();

  if (window.widgets?.power?.getStatus) {
    window.widgets.power.getStatus().then(updateEcoLiveBadge).catch(() => { });
  }
  if (!ecoPowerSubscribed && window.widgets?.power?.onStatus) {
    ecoPowerSubscribed = true;
    window.widgets.power.onStatus(updateEcoLiveBadge);
  }
}

/* ---------- ayah or hadith ---------- */

function buildInspiration() {
  const mode = s.inspiration || 'quran';
  for (const b of document.querySelectorAll('#inspiration button')) {
    b.classList.toggle('on', b.dataset.mode === mode);
    b.onclick = () => {
      set({ inspiration: b.dataset.mode }, { immediate: true });
      for (const x of document.querySelectorAll('#inspiration button')) x.classList.toggle('on', x === b);
    };
  }
}

function buildClock() {
  const c = s.clock || {};
  $('#clockStyle').value = c.style || 'ring';
  $('#clockStyle').onchange = (e) => setGroup('clock', { style: e.target.value });
  switchEl('#hour12', c.hour12 !== false, (v) => setGroup('clock', { hour12: v }));
  switchEl('#seconds', c.seconds !== false, (v) => setGroup('clock', { seconds: v }));
  switchEl('#clockUltraTransparent', c.ultraTransparent !== false, (v) => {
    setGroup('clock', { ultraTransparent: v });
    const appSwitch = $('#scopeClockPureTransparent');
    if (appSwitch) appSwitch.classList.toggle('on', v);
    syncAppearanceScopeUI();
  });

  if ($('#clockDefaultTab')) {
    $('#clockDefaultTab').value = c.defaultTab || 'clock';
    $('#clockDefaultTab').onchange = (e) => setGroup('clock', { defaultTab: e.target.value });
  }

  switchEl('#clockAlarmSound', c.alarmSound !== false, (v) => setGroup('clock', { alarmSound: v }));

  if ($('#clockSnoozeDuration')) {
    $('#clockSnoozeDuration').value = String(c.snoozeDuration || 5);
    $('#clockSnoozeDuration').onchange = (e) => setGroup('clock', { snoozeDuration: Number(e.target.value) });
  }

  switchEl('#clockTimerSound', c.timerSound !== false, (v) => setGroup('clock', { timerSound: v }));

  if ($('#clockTimerDefaultSec')) {
    $('#clockTimerDefaultSec').value = String(c.timerDefaultSec || 300);
    $('#clockTimerDefaultSec').onchange = (e) => setGroup('clock', { timerDefaultSec: Number(e.target.value) });
  }

  switchEl('#clockDesktopNotify', c.desktopNotify !== false, (v) => setGroup('clock', { desktopNotify: v }));

  const zones = c.zones || [];
  for (let i = 0; i < 3; i++) {
    const sel = $(`#zone${i}`);
    sel.replaceChildren(
      el('option', { value: '' }, '—'),
      ...window.CITIES.map(([z]) => el('option', { value: z, selected: zones[i] === z }, window.cityName(z))));
    sel.value = zones[i] || '';
    sel.onchange = () => {
      const next = [0, 1, 2].map((k) => $(`#zone${k}`).value).filter(Boolean);
      setGroup('clock', { zones: [...new Set(next)] });
    };
  }
}

function hijriPreview() {
  const adj = Number(s.calendar?.hijriAdjust) || 0;
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + adj);
  const tag = en() ? 'en-u-ca-islamic-umalqura-nu-latn' : 'ar-SA-u-ca-islamic-umalqura-nu-latn';
  const text = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
  $('#hijriNote').textContent = t('s.hijriNote', { date: text });
}

function buildCalendar() {
  const c = s.calendar || {};
  if ($('#calViewMode')) {
    $('#calViewMode').value = c.viewMode || 'month';
    $('#calViewMode').onchange = (e) => setGroup('calendar', { viewMode: e.target.value });
  }
  const names = new Intl.DateTimeFormat(window.UI.locale(), { weekday: 'long' });
  if ($('#calWeekStart')) {
    $('#calWeekStart').replaceChildren(...[6, 0, 1].map((d) =>
      el('option', { value: String(d) }, names.format(new Date(2023, 0, 1 + d)))));
    $('#calWeekStart').value = String(c.weekStart ?? 6);
    $('#calWeekStart').onchange = (e) => setGroup('calendar', { weekStart: Number(e.target.value) });
  }
  if ($('#calHijri')) {
    switchEl('#calHijri', c.hijri !== false, (v) => setGroup('calendar', { hijri: v }));
  }
  if ($('#calHijriAdjust')) {
    $('#calHijriAdjust').value = String(c.hijriAdjust ?? 0);
    $('#calHijriAdjust').onchange = (e) => setGroup('calendar', { hijriAdjust: Number(e.target.value) });
  }
  if ($('#calVisualStyle')) {
    $('#calVisualStyle').value = c.visualStyle || 'modern';
    $('#calVisualStyle').onchange = (e) => setGroup('calendar', { visualStyle: e.target.value });
  }
  if ($('#calHighlightWeekend')) {
    switchEl('#calHighlightWeekend', c.highlightWeekend !== false, (v) => setGroup('calendar', { highlightWeekend: v }));
  }
  if ($('#calShowRedDot')) {
    switchEl('#calShowRedDot', c.showRedDot !== false, (v) => setGroup('calendar', { showRedDot: v }));
  }
  if ($('#calShowDayActions')) {
    switchEl('#calShowDayActions', c.showDayActions !== false, (v) => setGroup('calendar', { showDayActions: v }));
  }
  if ($('#calPopupTheme')) {
    $('#calPopupTheme').value = c.popupTheme || 'dark';
    $('#calPopupTheme').onchange = (e) => setGroup('calendar', { popupTheme: e.target.value });
  }
  if ($('#calPopupRadius')) {
    $('#calPopupRadius').value = c.popupRadius || 'rounded';
    $('#calPopupRadius').onchange = (e) => setGroup('calendar', { popupRadius: e.target.value });
  }
  if ($('#calPopupGlow')) {
    $('#calPopupGlow').value = c.popupGlow || 'radiant';
    $('#calPopupGlow').onchange = (e) => setGroup('calendar', { popupGlow: e.target.value });
  }
  if ($('#calShowTasksOnCalendar')) {
    switchEl('#calShowTasksOnCalendar', c.showTasksOnCalendar !== false, (v) => setGroup('calendar', { showTasksOnCalendar: v }));
  }
  if ($('#calShowHabitsOnCalendar')) {
    switchEl('#calShowHabitsOnCalendar', c.showHabitsOnCalendar === true, (v) => setGroup('calendar', { showHabitsOnCalendar: v }));
  }
  if ($('#goToCalWaSetupBtn')) {
    $('#goToCalWaSetupBtn').onclick = () => {
      switchTab('setup', 'sec-setup-calendar-wa');
    };
  }

  buildCalendarWhatsAppSetup();
}

function buildCalendarWhatsAppSetup() {
  const c = s.calendar || {};
  if ($('#calWaEnabled')) {
    switchEl('#calWaEnabled', c.eventsWaEnabled !== false, (v) => setGroup('calendar', { eventsWaEnabled: v }));
  }
  if ($('#calWaDefaultTiming')) {
    $('#calWaDefaultTiming').value = c.waDefaultTiming || 'morning_of';
    $('#calWaDefaultTiming').onchange = (e) => setGroup('calendar', { waDefaultTiming: e.target.value });
  }
  if ($('#calWaOverrideRecipient')) {
    $('#calWaOverrideRecipient').value = c.waRecipient || '';
    $('#calWaOverrideRecipient').oninput = (e) => setGroup('calendar', { waRecipient: e.target.value.trim() });
  }

  const CAL_PRESETS_AR = {
    greeting: '🎂 *تذكير مناسبة سعيدة: {title}* 🎂\n\n📅 التاريخ: {date}\n⏰ الوقت: {time}\n{notes}\n🎉 أطيب التهاني والأمنيات بيوم مبارك وسعيد!',
    formal: '💼 *تذكير بموعد هام: {title}* 💼\n\n📅 الموعد: {date}\n⏰ التوقيت: {time}\n📌 النوع: {category}\n{notes}\n🔔 تذكير لتنظيم جدول الأعمال والتحضير.',
    brief: '📌 *تذكير سريع: {title}*\nالتاريخ: {date} ({time})\n{notes}',
  };

  const CAL_PRESETS_EN = {
    greeting: '🎂 *Happy Occasion Reminder: {title}* 🎂\n\n📅 Date: {date}\n⏰ Time: {time}\n{notes}\n🎉 Wishing you a wonderful and blessed day!',
    formal: '💼 *Important Event Reminder: {title}* 💼\n\n📅 Date: {date}\n⏰ Time: {time}\n📌 Type: {category}\n{notes}\n🔔 Reminder to prepare and arrive on schedule.',
    brief: '📌 *Quick Reminder: {title}*\nDate: {date} ({time})\n{notes}',
  };

  const calPresets = () => (en() ? CAL_PRESETS_EN : CAL_PRESETS_AR);

  function applyCalPreset(text) {
    const editor = $('#calWaTemplate');
    if (!editor) return;
    editor.value = text;
    setGroup('calendar', { waTemplate: text });
    updateCalPreview();
  }

  if ($('#calWaPresetGreeting')) $('#calWaPresetGreeting').onclick = () => applyCalPreset(calPresets().greeting);
  if ($('#calWaPresetFormal')) $('#calWaPresetFormal').onclick = () => applyCalPreset(calPresets().formal);
  if ($('#calWaPresetBrief')) $('#calWaPresetBrief').onclick = () => applyCalPreset(calPresets().brief);

  // Click tag chips to insert into calendar template
  const chips = document.querySelectorAll('#calWaTagsList .wa-tag-chip');
  chips.forEach((chip) => {
    chip.onclick = () => {
      const tag = chip.dataset.calTag;
      const editor = $('#calWaTemplate');
      if (!editor || !tag) return;
      const start = editor.selectionStart || editor.value.length;
      const end = editor.selectionEnd || editor.value.length;
      const val = editor.value;
      editor.value = val.slice(0, start) + tag + val.slice(end);
      editor.focus();
      editor.selectionStart = editor.selectionEnd = start + tag.length;
      setGroup('calendar', { waTemplate: editor.value });
      updateCalPreview();
    };
  });

  function updateCalPreview() {
    const editor = $('#calWaTemplate');
    const bubble = $('#calWaBubblePreview');
    if (!bubble) return;

    const template = (editor?.value || '').trim() || calPresets().greeting;
    const formatted = template
      .replace(/\{title\}/g, en() ? 'Annual Tech Conference' : 'مؤتمر الذكاء الاصطناعي السنوي')
      .replace(/\{date\}/g, en() ? 'October 25, 2026' : '٢٥ أكتوبر ٢٠٢٦')
      .replace(/\{time\}/g, '09:00 AM')
      .replace(/\{category\}/g, en() ? 'Conference 🎙️' : 'مؤتمر / ندوة 🎙️')
      .replace(/\{notes\}/g, en() ? 'Hall A - Main Auditorium' : 'القاعة الكبرى - مبنى المؤتمرات')
      .replace(/\{countdown\}/g, en() ? 'In 3 days' : 'باقي 3 أيام');

    bubble.innerHTML = '';
    const textNode = el('div', { class: 'wa-bubble-text', style: 'white-space: pre-wrap; font-size: 13px; line-height: 1.5;' }, formatted);
    const metaNode = el('div', { class: 'wa-bubble-time', style: 'font-size: 10px; color: rgba(255,255,255,0.4); text-align: left; margin-top: 4px;' }, '09:00 ص ✓✓');
    bubble.append(textNode, metaNode);
  }

  if ($('#calWaTemplate')) {
    $('#calWaTemplate').value = c.waTemplate || calPresets().greeting;
    $('#calWaTemplate').oninput = (e) => {
      setGroup('calendar', { waTemplate: e.target.value });
      updateCalPreview();
    };
  }
  updateCalPreview();

  // Test WhatsApp Sender for Calendar
  if ($('#calWaTestBtn')) {
    $('#calWaTestBtn').onclick = async () => {
      const statusEl = $('#calWaTestStatus');
      if (statusEl) {
        statusEl.textContent = 'جارٍ الإرسال... ⏳';
        statusEl.className = 'hint inline';
      }
      try {
        const dummyEvent = {
          id: 'test-cal-' + Date.now(),
          title: en() ? 'Test Calendar Reminder' : 'تذكير تجريبي بمناسبة',
          category: 'birthday',
          date: new Date().toISOString().slice(0, 10),
          time: '10:00',
          notes: en() ? 'This is a test notification from Mirqat Calendar.' : 'هذه رسالة اختبار تجريبية لتأكيد وصول تذكيرات التقويم.',
        };
        const overrideRecipient = $('#calWaOverrideRecipient')?.value?.trim() || '';
        const res = await window.widgets.calendar?.testEventWhatsApp?.({
          event: dummyEvent,
          overrideRecipient,
        });
        if (res && res.ok) {
          if (statusEl) {
            statusEl.textContent = t('s.calWaTestSuccess');
            statusEl.className = 'hint inline success';
          }
        } else {
          if (statusEl) {
            statusEl.textContent = t('s.calWaTestFailed') + (res?.error || 'خطأ غير معروف');
            statusEl.className = 'hint inline error';
          }
        }
      } catch (err) {
        if (statusEl) {
          statusEl.textContent = t('s.calWaTestFailed') + (err.message || String(err));
          statusEl.className = 'hint inline error';
        }
      }
    };
  }
}

function buildHabits() {
  const h = s.habits || {};
  if ($('#habitsEnabled')) {
    switchEl('#habitsEnabled', isWidgetEnabled('habits'), async (v) => {
      await window.widgets.widgetsVisible('habits', v);
      await setGroup('habits', { enabled: v });
      if (s.widgets?.habits) s.widgets.habits.visible = v;
      syncWidgetEnableSwitches();
      syncWidgetRows();
    });
  }
  if ($('#habitsTheme')) {
    const val = (h.theme === 'bujo' ? 'notebook' : h.theme) || 'match';
    $('#habitsTheme').value = val;
    $('#habitsTheme').onchange = (e) => setGroup('habits', { theme: e.target.value });
  }
  if ($('#habitsDefaultView')) {
    $('#habitsDefaultView').value = h.defaultView || 'today';
    $('#habitsDefaultView').onchange = (e) => setGroup('habits', { defaultView: e.target.value });
  }
  if ($('#habitsWeekStart')) {
    $('#habitsWeekStart').value = h.weekStart || 'sat';
    $('#habitsWeekStart').onchange = (e) => setGroup('habits', { weekStart: e.target.value });
  }
  if ($('#habitsGridDotStyle')) {
    $('#habitsGridDotStyle').value = h.gridDotStyle || 'glow_dot';
    $('#habitsGridDotStyle').onchange = (e) => setGroup('habits', { gridDotStyle: e.target.value });
  }
  if ($('#habitsShowDailyTotals')) {
    switchEl('#habitsShowDailyTotals', h.showDailyTotals !== false, (v) => setGroup('habits', { showDailyTotals: v }));
  }
  if ($('#habitsShowStreak')) {
    switchEl('#habitsShowStreak', h.showStreak !== false, (v) => setGroup('habits', { showStreak: v }));
  }
  if ($('#habitsShowStrength')) {
    switchEl('#habitsShowStrength', h.showStrength !== false, (v) => setGroup('habits', { showStrength: v }));
  }
  if ($('#habitsShowUrgency')) {
    switchEl('#habitsShowUrgency', Boolean(h.showUrgency), (v) => setGroup('habits', { showUrgency: v }));
  }
  if ($('#habitsShowProgressBar')) {
    switchEl('#habitsShowProgressBar', h.showProgressBar !== false, (v) => setGroup('habits', { showProgressBar: v }));
  }
  if ($('#habitsShowMiniStrip')) {
    switchEl('#habitsShowMiniStrip', h.showMiniStrip !== false, (v) => setGroup('habits', { showMiniStrip: v }));
  }
  if ($('#habitsShowRoutineFilters')) {
    switchEl('#habitsShowRoutineFilters', h.showRoutineFilters !== false, (v) => setGroup('habits', { showRoutineFilters: v }));
  }
  if ($('#habitsShowFooterCheckin')) {
    switchEl('#habitsShowFooterCheckin', h.showFooterCheckin !== false, (v) => setGroup('habits', { showFooterCheckin: v }));
  }
  if ($('#habitsShowQuickJournal')) {
    switchEl('#habitsShowQuickJournal', h.showQuickJournal !== false, (v) => setGroup('habits', { showQuickJournal: v }));
  }
  if ($('#habitsSoundEffects')) {
    switchEl('#habitsSoundEffects', h.soundEffects !== false, (v) => setGroup('habits', { soundEffects: v }));
  }
  if ($('#habitsConfettiCelebration')) {
    switchEl('#habitsConfettiCelebration', h.confettiCelebration !== false, (v) => setGroup('habits', { confettiCelebration: v }));
  }
  if ($('#habitsProgressRingStyle')) {
    $('#habitsProgressRingStyle').value = h.progressRingStyle || 'gradient_bar';
    $('#habitsProgressRingStyle').onchange = (e) => setGroup('habits', { progressRingStyle: e.target.value });
  }
  if ($('#habitsSmartRoutineAnchor')) {
    switchEl('#habitsSmartRoutineAnchor', h.smartRoutineAnchor !== false, (v) => setGroup('habits', { smartRoutineAnchor: v }));
  }
  if ($('#habitsDailyMotivationalQuote')) {
    switchEl('#habitsDailyMotivationalQuote', h.dailyMotivationalQuote !== false, (v) => setGroup('habits', { dailyMotivationalQuote: v }));
  }
  if ($('#habitsForgivingStreak')) {
    switchEl('#habitsForgivingStreak', h.forgivingStreak !== false, (v) => setGroup('habits', { forgivingStreak: v }));
  }
  if ($('#habitsGraceDays')) {
    $('#habitsGraceDays').value = String(h.graceDays ?? 1);
    $('#habitsGraceDays').onchange = (e) => setGroup('habits', { graceDays: Number(e.target.value) });
  }
  if ($('#habitsSleepTargetHours')) {
    $('#habitsSleepTargetHours').value = String(h.sleepTargetHours || 8.0);
    $('#habitsSleepTargetHours').onchange = (e) => setGroup('habits', { sleepTargetHours: Number(e.target.value) });
  }
  if ($('#habitsSleepWarningMin')) {
    $('#habitsSleepWarningMin').value = String(h.sleepWarningMin || 6.0);
    $('#habitsSleepWarningMin').onchange = (e) => setGroup('habits', { sleepWarningMin: Number(e.target.value) });
  }
  if ($('#habitsTargetBedtime')) {
    $('#habitsTargetBedtime').value = h.targetBedtime || '23:30';
    $('#habitsTargetBedtime').onchange = (e) => setGroup('habits', { targetBedtime: e.target.value });
  }
  if ($('#habitsTargetWakeTime')) {
    $('#habitsTargetWakeTime').value = h.targetWakeTime || '07:30';
    $('#habitsTargetWakeTime').onchange = (e) => setGroup('habits', { targetWakeTime: e.target.value });
  }
  if ($('#habitsMoodScaleType')) {
    $('#habitsMoodScaleType').value = h.moodScaleType || '5_smileys';
    $('#habitsMoodScaleType').onchange = (e) => setGroup('habits', { moodScaleType: e.target.value });
  }
  if ($('#habitsTrackStress')) {
    switchEl('#habitsTrackStress', h.trackStress !== false, (v) => setGroup('habits', { trackStress: v }));
  }
  if ($('#habitsTrackScreenTime')) {
    switchEl('#habitsTrackScreenTime', h.trackScreenTime !== false, (v) => setGroup('habits', { trackScreenTime: v }));
  }
  if ($('#habitsSyncToTodo')) {
    switchEl('#habitsSyncToTodo', h.syncToTodo !== false, (v) => setGroup('habits', { syncToTodo: v }));
  }
  if ($('#habitsSyncToCalendar')) {
    switchEl('#habitsSyncToCalendar', h.syncToCalendar !== false, (v) => setGroup('habits', { syncToCalendar: v }));
  }
  if ($('#habitsWaEveningPrompt')) {
    switchEl('#habitsWaEveningPrompt', Boolean(h.waEveningPrompt), (v) => setGroup('habits', { waEveningPrompt: v }));
  }
  if ($('#habitsWaEveningTime')) {
    $('#habitsWaEveningTime').value = h.waEveningTime || '21:30';
    $('#habitsWaEveningTime').onchange = (e) => setGroup('habits', { waEveningTime: e.target.value });
  }
  if ($('#habitsWaWeeklyDigest')) {
    switchEl('#habitsWaWeeklyDigest', Boolean(h.waWeeklyDigest), (v) => setGroup('habits', { waWeeklyDigest: v }));
  }
  if ($('#habitsWaMonthlyReport')) {
    switchEl('#habitsWaMonthlyReport', h.waMonthlyReport !== false, (v) => setGroup('habits', { waMonthlyReport: v }));
  }
  if ($('#habitsGamificationEnabled')) {
    switchEl('#habitsGamificationEnabled', h.gamificationEnabled !== false, (v) => setGroup('habits', { gamificationEnabled: v }));
  }
  if ($('#habitsShowPomodoroShortcut')) {
    switchEl('#habitsShowPomodoroShortcut', h.showPomodoroShortcut !== false, (v) => setGroup('habits', { showPomodoroShortcut: v }));
  }
  if ($('#habitsWaRecipientOverride')) {
    $('#habitsWaRecipientOverride').value = h.waRecipientOverride || '';
    $('#habitsWaRecipientOverride').oninput = (e) => setGroup('habits', { waRecipientOverride: e.target.value.trim() });
  }
  if ($('#habitsWaReportLang')) {
    $('#habitsWaReportLang').value = h.reportLang || 'ar';
    $('#habitsWaReportLang').onchange = (e) => setGroup('habits', { reportLang: e.target.value });
  }

  const habitsWaTestReportBtn = $('#habitsWaTestReportBtn');
  const habitsWaTestReportStatus = $('#habitsWaTestReportStatus');
  if (habitsWaTestReportBtn) {
    habitsWaTestReportBtn.onclick = async () => {
      habitsWaTestReportBtn.disabled = true;
      if (habitsWaTestReportStatus) {
        habitsWaTestReportStatus.style.color = 'var(--ink-3)';
        habitsWaTestReportStatus.textContent = en() ? '⏳ Sending test report...' : '⏳ جاري إرسال التقرير...';
      }
      try {
        const customRecip = $('#habitsWaRecipientOverride')?.value.trim() || null;
        const res = await (window.widgets?.habits?.sendWaReport
          ? window.widgets.habits.sendWaReport({ type: 'daily', recipient: customRecip, lang: h.reportLang || s.language || 'ar' })
          : { ok: false, error: 'unavailable' });
        if (res?.ok || res?.success) {
          if (habitsWaTestReportStatus) {
            habitsWaTestReportStatus.style.color = '#10b981';
            habitsWaTestReportStatus.textContent = en() ? '✅ Report sent successfully!' : '✅ تم إرسال التقرير بنجاح!';
          }
        } else {
          if (habitsWaTestReportStatus) {
            habitsWaTestReportStatus.style.color = '#ef4444';
            habitsWaTestReportStatus.textContent = en() ? `❌ Failed: ${res?.error || 'error'}` : `❌ فشل: ${res?.error || 'خطأ'}`;
          }
        }
      } catch (err) {
        if (habitsWaTestReportStatus) {
          habitsWaTestReportStatus.style.color = '#ef4444';
          habitsWaTestReportStatus.textContent = `❌ ${err.message || 'Error'}`;
        }
      } finally {
        habitsWaTestReportBtn.disabled = false;
        setTimeout(() => { if (habitsWaTestReportStatus) habitsWaTestReportStatus.textContent = ''; }, 4000);
      }
    };
  }

  if ($('#habitsOpenManagerForRemindersBtn')) {
    $('#habitsOpenManagerForRemindersBtn').onclick = () => {
      if (window.widgets?.win?.openHabitsDashboard) {
        window.widgets.win.openHabitsDashboard({ tab: 'manager' });
      }
    };
  }
  if ($('#habitsActiveRemindersCount') && window.widgets?.habits?.getState) {
    window.widgets.habits.getState().then((st) => {
      const habitsList = st?.habits || [];
      const count = habitsList.filter((hb) => hb && hb.reminderEnabled).length;
      if (count > 0) {
        $('#habitsActiveRemindersCount').textContent = en()
          ? `${count} active reminder${count > 1 ? 's' : ''}`
          : `${count} تذكير نشط`;
      }
    }).catch(() => { });
  }
}

function buildPomodoro() {
  const p = s.pomodoro || {};
  const num = (id, key) => {
    const input = $(id);
    input.value = String(p[key]);
    input.onchange = () => {
      const lo = Number(input.min);
      const hi = Number(input.max);
      const v = Math.min(hi, Math.max(lo, Math.round(Number(input.value) || lo)));
      input.value = String(v);
      setGroup('pomodoro', { [key]: v });
    };
  };
  num('#pFocus', 'focus');
  num('#pShort', 'short');
  num('#pLong', 'long');
  num('#pEvery', 'every');
  const label = p.label || '';
  $('#pLabel').value = en() && label === 'مذاكرة' ? 'Study' : label;
  $('#pLabel').oninput = (e) => { const v = e.target.value.trim(); if (v) setGroup('pomodoro', { label: v }); };
  switchEl('#pAutoBreaks', p.autoBreaks, (v) => setGroup('pomodoro', { autoBreaks: v }));
  switchEl('#pAutoFocus', p.autoFocus, (v) => setGroup('pomodoro', { autoFocus: v }));
  switchEl('#pSound', p.sound, (v) => setGroup('pomodoro', { sound: v }));
  switchEl('#pNotify', p.notify, (v) => setGroup('pomodoro', { notify: v }));
  switchEl('#pUltraTransparent', p.ultraTransparent === true, (v) => {
    setGroup('pomodoro', { ultraTransparent: v });
    const appSwitch = $('#scopePomodoroPureTransparent');
    if (appSwitch) appSwitch.classList.toggle('on', v);
    syncAppearanceScopeUI();
  });
  range('#pVolume', '#pVolumeOut', Math.round((p.volume ?? 0.6) * 100), pct,
    (v) => setGroup('pomodoro', { volume: v / 100 }));
}

/* ---------- email ---------- */

const EMAIL_PROVIDERS = {
  gmail: { host: 'imap.gmail.com', port: 993, secure: true },
  outlook: { host: 'outlook.office365.com', port: 993, secure: true },
  yahoo: { host: 'imap.mail.yahoo.com', port: 993, secure: true },
  icloud: { host: 'imap.mail.me.com', port: 993, secure: true },
  custom: { host: '', port: 993, secure: true },
};

function buildEmail() {
  const em = s.email || {};
  switchEl('#emailEnabled', isWidgetEnabled('email'), async (v) => {
    await window.widgets.widgetsVisible('email', v);
    await setGroup('email', { enabled: v });
    if (s.widgets?.email) s.widgets.email.visible = v;
    syncWidgetEnableSwitches();
    syncWidgetRows();
  });

  const prov = $('#emailProvider');
  prov.value = em.provider || 'gmail';
  const customRows = $('#emailCustomRows');
  customRows.hidden = prov.value !== 'custom';

  prov.onchange = (e) => {
    const val = e.target.value;
    customRows.hidden = val !== 'custom';
    const preset = EMAIL_PROVIDERS[val] || EMAIL_PROVIDERS.custom;
    if (val !== 'custom') {
      $('#emailHost').value = preset.host;
      $('#emailPort').value = String(preset.port);
      switchEl('#emailSecure', preset.secure, (v) => setGroup('email', { secure: v }));
      setGroup('email', { provider: val, host: preset.host, port: preset.port, secure: preset.secure });
    } else {
      setGroup('email', { provider: 'custom' });
    }
  };

  const user = $('#emailUser');
  user.value = em.user || '';
  const pass = $('#emailPass');
  pass.value = em.pass || '';

  const saveEmailCreds = () => {
    const u = user.value.trim();
    const p = pass.value;
    setGroup('email', { user: u, pass: p, enabled: Boolean(u && p) });
  };
  user.onchange = saveEmailCreds;
  user.oninput = saveEmailCreds;
  pass.onchange = saveEmailCreds;
  pass.oninput = saveEmailCreds;

  const host = $('#emailHost');
  host.value = em.host || (EMAIL_PROVIDERS[prov.value] || {}).host || '';
  host.onchange = (e) => setGroup('email', { host: e.target.value.trim() });

  const port = $('#emailPort');
  port.value = String(em.port || (EMAIL_PROVIDERS[prov.value] || {}).port || 993);
  port.onchange = (e) => setGroup('email', { port: Number(e.target.value) || 993 });

  switchEl('#emailSecure', em.secure !== false, (v) => setGroup('email', { secure: v }));

  const interval = $('#emailInterval');
  interval.value = String(em.interval || 3);
  interval.onchange = (e) => setGroup('email', { interval: Number(e.target.value) || 3 });

  switchEl('#emailNotify', em.notify !== false, (v) => setGroup('email', { notify: v }));
  switchEl('#emailSound', em.sound !== false, (v) => setGroup('email', { sound: v }));

  const readAction = $('#emailReadAction');
  if (readAction) {
    readAction.value = em.readAction || 'keep';
    readAction.onchange = (e) => setGroup('email', { readAction: e.target.value });
  }

  switchEl('#emailOpenInWindow', Boolean(em.openInWindow), (v) => setGroup('email', { openInWindow: v }));

  const appPassLink = $('#emailAppPassLink');
  if (appPassLink) {
    appPassLink.onclick = (e) => {
      e.preventDefault();
      window.widgets.openExternal('https://myaccount.google.com/apppasswords');
    };
  }

  $('#emailTestBtn').onclick = async () => {
    const status = $('#emailTestStatus');
    status.textContent = t('s.emailTesting');
    status.style.color = 'var(--ink-3)';
    try {
      const cfg = {
        provider: prov.value,
        user: user.value.trim(),
        pass: pass.value,
        host: host.value.trim(),
        port: Number(port.value) || 993,
        secure: $('#emailSecure').getAttribute('aria-checked') === 'true',
      };
      if (cfg.user && cfg.pass) {
        await setGroup('email', { ...cfg, enabled: true });
        if (isWidgetEnabled('email') === false) {
          await window.widgets.widgetsVisible('email', true);
        }
      }
      const res = await window.widgets.email.test(cfg);
      if (res && res.ok) {
        status.textContent = t('s.emailSuccess', { count: digits(res.count), unseen: digits(res.unseen) });
        status.style.color = 'var(--accent)';
      } else {
        status.textContent = (res && res.error) || t('s.failedConnect');
        status.style.color = '#ef4444';
      }
    } catch (err) {
      status.textContent = err.message || t('s.connError');
      status.style.color = '#ef4444';
    }
  };

  const goToBrowserBtn = $('#emailGoToBrowserSetupBtn');
  if (goToBrowserBtn) {
    goToBrowserBtn.onclick = () => {
      switchTab('setup');
      setTimeout(() => {
        const sec = $('#sec-setup-browser');
        if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 50);
    };
  }
}

function syncEmail() {
  const em = s.email || {};
  switchEl('#emailEnabled', isWidgetEnabled('email'), async (v) => {
    await window.widgets.widgetsVisible('email', v);
    await setGroup('email', { enabled: v });
    if (s.widgets?.email) s.widgets.email.visible = v;
    syncWidgetEnableSwitches();
    syncWidgetRows();
  });
  $('#emailProvider').value = em.provider || 'gmail';
  $('#emailCustomRows').hidden = $('#emailProvider').value !== 'custom';
  $('#emailUser').value = em.user || '';
  $('#emailPass').value = em.pass || '';
  $('#emailHost').value = em.host || '';
  $('#emailPort').value = String(em.port || 993);
  switchEl('#emailSecure', em.secure !== false, (v) => setGroup('email', { secure: v }));
  $('#emailInterval').value = String(em.interval || 3);
  switchEl('#emailNotify', em.notify !== false, (v) => setGroup('email', { notify: v }));
  switchEl('#emailSound', em.sound !== false, (v) => setGroup('email', { sound: v }));
  if ($('#emailReadAction')) $('#emailReadAction').value = em.readAction || 'keep';
  switchEl('#emailOpenInWindow', Boolean(em.openInWindow), (v) => setGroup('email', { openInWindow: v }));
}

/* ---------- browser & chrome account setup (setting up tab) ---------- */

async function buildBrowserSetup() {
  const modeSel = $('#browserMode');
  const profSel = $('#browserChromeProfile');
  const customEmailRow = $('#browserCustomEmailRow');
  const customEmail = $('#browserCustomEmail');
  const testBtn = $('#browserTestBtn');
  const testStatus = $('#browserTestStatus');
  const profRows = $('#browserChromeProfileRows');

  if (!modeSel || !profSel) return;

  const currentBrowser = s.browser || {};
  modeSel.value = currentBrowser.mode || 'chrome_profile';

  function updateModeUI() {
    if (profRows) {
      profRows.style.display = modeSel.value === 'chrome_profile' ? 'block' : 'none';
    }
  }
  updateModeUI();

  modeSel.onchange = (e) => {
    const val = e.target.value;
    updateModeUI();
    setGroup('browser', { mode: val });
  };

  try {
    profSel.innerHTML = `<option value="">${t('s.browserDetecting') || 'جاري فحص حسابات كروم...'}</option>`;
    const data = await window.widgets.browser?.getProfiles?.();
    const profiles = data?.profiles || [];

    profSel.innerHTML = '';
    if (profiles.length === 0) {
      const opt = document.createElement('option');
      opt.value = 'Default';
      opt.textContent = 'Google Chrome (الحساب الافتراضي / Default Profile)';
      profSel.appendChild(opt);
    } else {
      profiles.forEach((p) => {
        const opt = document.createElement('option');
        opt.value = p.folder;
        let label = '';
        if (p.email && p.name && p.name !== p.email) {
          label = `${p.name} — ${p.email}`;
        } else if (p.email) {
          label = p.email;
        } else {
          label = p.name || p.folder;
        }
        opt.textContent = `${p.folder === 'Default' ? '👤 ' : '🎓 '}${label} (${p.folder})`;
        profSel.appendChild(opt);
      });
    }

    const customOpt = document.createElement('option');
    customOpt.value = 'custom';
    customOpt.textContent = t('s.browserCustomOption') || '⚙️ إدخال حساب آخر يدوياً...';
    profSel.appendChild(customOpt);

    const savedProf = currentBrowser.chromeProfile;
    const savedEmail = currentBrowser.userEmail;

    if (savedProf && Array.from(profSel.options).some((o) => o.value === savedProf)) {
      profSel.value = savedProf;
    } else if (savedEmail) {
      const matched = profiles.find((p) => p.email && p.email.toLowerCase() === savedEmail.toLowerCase());
      if (matched) {
        profSel.value = matched.folder;
      } else {
        profSel.value = 'custom';
      }
    } else {
      const ejustProf = profiles.find((p) => p.email && p.email.includes('ejust'));
      if (ejustProf) {
        profSel.value = ejustProf.folder;
        setGroup('browser', { chromeProfile: ejustProf.folder, userEmail: ejustProf.email });
      } else if (profiles.length > 0) {
        profSel.value = profiles[0].folder;
        setGroup('browser', { chromeProfile: profiles[0].folder, userEmail: profiles[0].email || '' });
      }
    }

    if (customEmailRow) {
      customEmailRow.style.display = profSel.value === 'custom' ? 'flex' : 'none';
    }
  } catch (err) {
    console.error('Failed to load Chrome profiles:', err);
  }

  profSel.onchange = (e) => {
    const val = e.target.value;
    if (customEmailRow) {
      customEmailRow.style.display = val === 'custom' ? 'flex' : 'none';
    }
    if (val !== 'custom') {
      const optText = profSel.options[profSel.selectedIndex]?.textContent || '';
      setGroup('browser', { chromeProfile: val, userEmail: optText });
    }
  };

  if (customEmail) {
    customEmail.value = currentBrowser.userEmail || '';
    customEmail.onchange = (e) => {
      setGroup('browser', { userEmail: e.target.value.trim() });
    };
  }

  if (testBtn) {
    testBtn.onclick = async () => {
      if (testStatus) {
        testStatus.textContent = '⏳ جاري الفتح...';
        testStatus.style.color = 'var(--ink-sub)';
      }
      try {
        const selectedFolder = profSel.value === 'custom' ? 'Default' : profSel.value;
        const res = await window.widgets.browser?.test?.({
          url: 'https://myaccount.google.com/',
          profileFolder: selectedFolder,
        });
        if (testStatus) {
          testStatus.textContent = '✓ ' + (t('s.browserTestSuccess') || 'تم الفتح بنجاح في كروم بالحساب المحدد!');
          testStatus.style.color = '#10b981';
          setTimeout(() => { if (testStatus) testStatus.textContent = ''; }, 4500);
        }
      } catch (err) {
        if (testStatus) {
          testStatus.textContent = '✕ ' + err.message;
          testStatus.style.color = '#ef4444';
        }
      }
    };
  }
}

function syncBrowserSetup() {
  const currentBrowser = s.browser || {};
  const modeSel = $('#browserMode');
  if (modeSel) modeSel.value = currentBrowser.mode || 'chrome_profile';
  const profRows = $('#browserChromeProfileRows');
  if (profRows && modeSel) {
    profRows.style.display = modeSel.value === 'chrome_profile' ? 'block' : 'none';
  }
  const profSel = $('#browserChromeProfile');
  if (profSel && currentBrowser.chromeProfile) {
    if (Array.from(profSel.options).some((o) => o.value === currentBrowser.chromeProfile)) {
      profSel.value = currentBrowser.chromeProfile;
    }
  }
  const customEmail = $('#browserCustomEmail');
  if (customEmail && currentBrowser.userEmail) {
    customEmail.value = currentBrowser.userEmail;
  }
}

function syncAtlasAiSetup() {
  const atlas = s.atlas || {};
  const enabledBtn = $('#atlasAiEnabled');
  if (enabledBtn) {
    const isEn = Boolean(atlas.aiEnabled);
    enabledBtn.setAttribute('aria-checked', String(isEn));
    enabledBtn.classList.toggle('active', isEn);
  }
  const fields = $('#atlasAiFields');
  if (fields) {
    fields.style.display = (atlas.aiEnabled ?? false) ? 'block' : 'none';
  }
  const keyInput = $('#atlasApiKey');
  if (keyInput && atlas.apiKey !== undefined && keyInput !== document.activeElement) {
    keyInput.value = atlas.apiKey || '';
  }
  const modelSel = $('#atlasAiModel');
  if (modelSel && atlas.model) {
    modelSel.value = atlas.model;
  }
  const badge = $('#atlasAiStatusBadge');
  if (badge) {
    if (!atlas.aiEnabled) {
      badge.textContent = en() ? '⏸️ Miro Paused' : '⏸️ ميرو متوقف';
      badge.style.color = 'var(--ink-2, #94a3b8)';
      badge.style.borderColor = 'rgba(255,255,255,0.15)';
      badge.style.background = 'rgba(255,255,255,0.05)';
    } else if (atlas.apiKey && atlas.apiKey.trim().length > 10) {
      badge.textContent = en() ? '✨ Miro Ready' : '✨ ميرو جاهز';
      badge.style.color = '#38bdf8';
      badge.style.borderColor = 'rgba(56, 189, 248, 0.4)';
      badge.style.background = 'rgba(56, 189, 248, 0.15)';
    } else {
      badge.textContent = en() ? '⚠️ Needs API Key' : '⚠️ بانتظار المفتاح';
      badge.style.color = '#fbbf24';
      badge.style.borderColor = 'rgba(251, 191, 36, 0.4)';
      badge.style.background = 'rgba(251, 191, 36, 0.15)';
    }
  }
}

function wireAtlasAiSetup() {
  const enabledBtn = $('#atlasAiEnabled');
  if (enabledBtn) {
    enabledBtn.onclick = () => {
      const cur = s.atlas?.aiEnabled ?? false;
      const next = !cur;
      set({ atlas: { ...(s.atlas || {}), aiEnabled: next } });
      syncAtlasAiSetup();
    };
  }

  const keyInput = $('#atlasApiKey');
  if (keyInput) {
    keyInput.addEventListener('input', debounce((e) => {
      set({ atlas: { ...(s.atlas || {}), apiKey: e.target.value.trim() } });
      syncAtlasAiSetup();
    }, 250));
  }

  const toggleVisBtn = $('#atlasApiKeyToggleVisibility');
  if (toggleVisBtn && keyInput) {
    toggleVisBtn.onclick = () => {
      if (keyInput.type === 'password') {
        keyInput.type = 'text';
        toggleVisBtn.textContent = '🔒';
      } else {
        keyInput.type = 'password';
        toggleVisBtn.textContent = '👁️';
      }
    };
  }

  const modelSel = $('#atlasAiModel');
  if (modelSel) {
    modelSel.addEventListener('change', (e) => {
      set({ atlas: { ...(s.atlas || {}), model: e.target.value } });
    });
  }

  const testBtn = $('#atlasAiTestBtn');
  const testStatus = $('#atlasAiTestStatus');
  if (testBtn) {
    testBtn.onclick = async () => {
      const atlas = s.atlas || {};
      const key = keyInput ? keyInput.value.trim() : (atlas.apiKey || '');
      const model = modelSel ? modelSel.value : (atlas.model || 'gemini-flash-lite-latest');
      if (!key) {
        if (testStatus) {
          testStatus.textContent = en() ? '❌ Please enter a Gemini API Key first.' : '❌ يرجى إدخال مفتاح Gemini API أولاً.';
          testStatus.style.color = '#ef4444';
        }
        return;
      }

      testBtn.disabled = true;
      if (testStatus) {
        testStatus.textContent = en() ? '⚡ Testing connection...' : '⚡ جارٍ اختبار الاتصال بميرو والنموذج...';
        testStatus.style.color = '#38bdf8';
      }

      try {
        const res = await window.widgets.atlas.testAi({ apiKey: key, model });
        if (res && res.ok) {
          if (testStatus) {
            testStatus.textContent = `✅ ${res.message || (en() ? 'Connection successful!' : 'تم الاتصال بنجاح!')}`;
            testStatus.style.color = '#10b981';
          }
          syncAtlasAiSetup();
        } else {
          if (testStatus) {
            testStatus.textContent = `❌ ${res?.error || (en() ? 'Connection failed' : 'فشل الاتصال')}`;
            testStatus.style.color = '#ef4444';
          }
        }
      } catch (err) {
        if (testStatus) {
          testStatus.textContent = `❌ ${err.message || 'Error'}`;
          testStatus.style.color = '#ef4444';
        }
      } finally {
        testBtn.disabled = false;
      }
    };
  }
}

/* ---------- photo ---------- */

function buildPhoto() {
  const ph = s.photo || {};
  const mode = $('#photoMode');
  if (mode) mode.value = ph.mode || 'single';

  const singleRow = $('#photoFileRow');
  const pathLabel = $('#photoPath');
  const folderRow = $('#photoFolderRow');
  const folderLabel = $('#photoFolder');

  const updateModeVisibility = (m) => {
    if (singleRow) singleRow.hidden = m === 'folder';
    if (folderRow) folderRow.hidden = m !== 'folder';
  };
  if (mode) updateModeVisibility(mode.value);

  if (mode) {
    mode.onchange = (e) => {
      const val = e.target.value;
      updateModeVisibility(val);
      setGroup('photo', { mode: val });
    };
  }

  if (pathLabel) {
    if ('value' in pathLabel) pathLabel.value = ph.path || '';
    else pathLabel.textContent = ph.path || '—';
  }

  const pickFileBtn = $('#photoFilePick');
  if (pickFileBtn) {
    pickFileBtn.onclick = async () => {
      const res = await window.widgets.photo?.pick?.();
      if (res && res.path) {
        if (pathLabel) {
          if ('value' in pathLabel) pathLabel.value = res.path;
          else pathLabel.textContent = res.path;
        }
        setGroup('photo', { mode: 'single', path: res.path });
      }
    };
  }

  if (folderLabel) {
    if ('value' in folderLabel) folderLabel.value = ph.folder || '';
    else folderLabel.textContent = ph.folder || '—';
  }

  const pickFolderBtn = $('#photoFolderPick');
  if (pickFolderBtn) {
    pickFolderBtn.onclick = async () => {
      const res = await window.widgets.photo?.pickFolder?.();
      if (res && res.folder) {
        if (folderLabel) {
          if ('value' in folderLabel) folderLabel.value = res.folder;
          else folderLabel.textContent = res.folder;
        }
        setGroup('photo', { mode: 'folder', folder: res.folder });
      }
    };
  }

  const interval = $('#photoInterval');
  if (interval) {
    interval.value = String(ph.interval || 60);
    interval.onchange = (e) => setGroup('photo', { interval: Number(e.target.value) || 60 });
  }

  const fit = $('#photoFit');
  if (fit) {
    fit.value = ph.fit || 'cover';
    fit.onchange = (e) => setGroup('photo', { fit: e.target.value });
  }

  if ($('#photoShowCaption')) switchEl('#photoShowCaption', Boolean(ph.showCaption), (v) => setGroup('photo', { showCaption: v }));

  if ($('#photoZoom')) range('#photoZoom', '#photoZoomOut', ph.zoom !== undefined ? Math.round(ph.zoom * 100) : 100, pct, (v) => setGroup('photo', { zoom: v / 100 }));
  if ($('#photoPosX')) range('#photoPosX', '#photoPosXOut', ph.posX !== undefined ? ph.posX : 50, pct, (v) => setGroup('photo', { posX: v }));
  if ($('#photoPosY')) range('#photoPosY', '#photoPosYOut', ph.posY !== undefined ? ph.posY : 50, pct, (v) => setGroup('photo', { posY: v }));

  const rot = $('#photoRotate');
  if (rot) {
    rot.value = String(ph.rotate || 0);
    rot.onchange = (e) => setGroup('photo', { rotate: Number(e.target.value) || 0 });
  }

  if ($('#photoBrightness')) range('#photoBrightness', '#photoBrightnessOut', ph.brightness !== undefined ? ph.brightness : 100, pct, (v) => setGroup('photo', { brightness: v }));
  if ($('#photoContrast')) range('#photoContrast', '#photoContrastOut', ph.contrast !== undefined ? ph.contrast : 100, pct, (v) => setGroup('photo', { contrast: v }));

  if ($('#photoGrayscale')) switchEl('#photoGrayscale', Boolean(ph.grayscale), (v) => setGroup('photo', { grayscale: v }));

  const shape = $('#photoShape');
  if (shape) {
    shape.value = ph.shape || 'rounded';
    shape.onchange = (e) => setGroup('photo', { shape: e.target.value });
  }

  const resetBtn = $('#photoResetAdjust');
  if (resetBtn) {
    resetBtn.onclick = () => {
      const resetValues = {
        zoom: 1,
        posX: 50,
        posY: 50,
        rotate: 0,
        brightness: 100,
        contrast: 100,
        grayscale: false,
        shape: 'rounded',
      };
      setGroup('photo', resetValues);
      s.photo = { ...(s.photo || {}), ...resetValues };
      syncPhoto();
    };
  }
}

function syncPhoto() {
  const ph = s.photo || {};
  const mode = $('#photoMode');
  if (mode) mode.value = ph.mode || 'single';

  const singleRow = $('#photoFileRow');
  const pathLabel = $('#photoPath');
  const folderRow = $('#photoFolderRow');
  const folderLabel = $('#photoFolder');

  if (singleRow && mode) singleRow.hidden = mode.value === 'folder';
  if (pathLabel) {
    if ('value' in pathLabel) pathLabel.value = ph.path || '';
    else pathLabel.textContent = ph.path || '—';
  }
  if (folderRow && mode) folderRow.hidden = mode.value !== 'folder';
  if (folderLabel) {
    if ('value' in folderLabel) folderLabel.value = ph.folder || '';
    else folderLabel.textContent = ph.folder || '—';
  }

  if ($('#photoInterval')) $('#photoInterval').value = String(ph.interval || 60);
  if ($('#photoFit')) $('#photoFit').value = ph.fit || 'cover';
  if ($('#photoShowCaption')) switchEl('#photoShowCaption', Boolean(ph.showCaption), (v) => setGroup('photo', { showCaption: v }));

  const zoomVal = ph.zoom !== undefined ? Math.round(ph.zoom * 100) : 100;
  if ($('#photoZoom')) $('#photoZoom').value = String(zoomVal);
  if ($('#photoZoomOut')) $('#photoZoomOut').textContent = pct(zoomVal);

  const posXVal = ph.posX !== undefined ? ph.posX : 50;
  if ($('#photoPosX')) $('#photoPosX').value = String(posXVal);
  if ($('#photoPosXOut')) $('#photoPosXOut').textContent = pct(posXVal);

  const posYVal = ph.posY !== undefined ? ph.posY : 50;
  if ($('#photoPosY')) $('#photoPosY').value = String(posYVal);
  if ($('#photoPosYOut')) $('#photoPosYOut').textContent = pct(posYVal);

  if ($('#photoRotate')) $('#photoRotate').value = String(ph.rotate || 0);

  const brightVal = ph.brightness !== undefined ? ph.brightness : 100;
  if ($('#photoBrightness')) $('#photoBrightness').value = String(brightVal);
  if ($('#photoBrightnessOut')) $('#photoBrightnessOut').textContent = pct(brightVal);

  const contrastVal = ph.contrast !== undefined ? ph.contrast : 100;
  if ($('#photoContrast')) $('#photoContrast').value = String(contrastVal);
  if ($('#photoContrastOut')) $('#photoContrastOut').textContent = pct(contrastVal);

  if ($('#photoGrayscale')) switchEl('#photoGrayscale', Boolean(ph.grayscale), (v) => setGroup('photo', { grayscale: v }));
  if ($('#photoShape')) $('#photoShape').value = ph.shape || 'rounded';
}

function buildFolderSettings() {
  const fSettings = s.folderSettings || {};
  const wsFolder = s.widgetStyles?.folder || {};

  const currentRadius = fSettings.radius ?? wsFolder.radius ?? 24;
  const currentBlur = fSettings.blur ?? 34;
  const currentOpacity = fSettings.opacity ?? 24;
  const currentBorderWidth = fSettings.borderWidth ?? wsFolder.borderWidth ?? 1;
  const currentBorderOpacity = fSettings.borderOpacity ?? 38;
  const currentAvoidCollisions = fSettings.collisionAvoidance !== false;
  const currentShowTitles = Boolean(fSettings.showCompactTitles);
  const currentDragGlow = fSettings.dragGlow !== false;

  const sliderRadius = $('#folderRadiusSlider');
  const badgeRadius = $('#folderRadiusBadge');
  const sliderBlur = $('#folderBlurSlider');
  const badgeBlur = $('#folderBlurBadge');
  const sliderOpacity = $('#folderOpacitySlider');
  const badgeOpacity = $('#folderOpacityBadge');
  const sliderBorderW = $('#folderBorderWidthSlider');
  const badgeBorderW = $('#folderBorderWidthBadge');
  const sliderBorderO = $('#folderBorderOpacitySlider');
  const badgeBorderO = $('#folderBorderOpacityBadge');
  const previewSquircle = $('#folderPreviewSquircle');

  function updatePreview() {
    if (!previewSquircle) return;
    const r = sliderRadius ? sliderRadius.value : currentRadius;
    const b = sliderBlur ? sliderBlur.value : currentBlur;
    const op = sliderOpacity ? sliderOpacity.value : currentOpacity;
    const bw = sliderBorderW ? sliderBorderW.value : currentBorderWidth;
    const bo = sliderBorderO ? sliderBorderO.value : currentBorderOpacity;

    previewSquircle.style.setProperty('--preview-radius', `${r}px`);
    previewSquircle.style.setProperty('--preview-blur', `${b}px`);
    previewSquircle.style.setProperty('--preview-opacity', String(op));
    previewSquircle.style.setProperty('--preview-border-width', `${bw}px`);
    previewSquircle.style.setProperty('--preview-border-opacity', String(Number(bo) / 100));

    // Update preset buttons active state
    document.querySelectorAll('.folder-presets-row .preset-btn').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.radius) === Number(r));
    });
  }

  function saveFolderField(key, value) {
    s.folderSettings = s.folderSettings || {};
    s.folderSettings[key] = value;
    if (key === 'radius' || key === 'borderWidth') {
      s.widgetStyles = s.widgetStyles || {};
      s.widgetStyles.folder = s.widgetStyles.folder || {};
      s.widgetStyles.folder[key] = value;
    }
    set({
      folderSettings: { ...s.folderSettings },
      widgetStyles: { ...s.widgetStyles }
    }, { immediate: true });
    updatePreview();
  }

  // Radius slider
  if (sliderRadius) {
    sliderRadius.value = String(currentRadius);
    if (badgeRadius) badgeRadius.textContent = `${digits(currentRadius)}px`;
    sliderRadius.oninput = (e) => {
      const val = Number(e.target.value);
      if (badgeRadius) badgeRadius.textContent = `${digits(val)}px`;
      updatePreview();
      saveFolderField('radius', val);
    };
  }

  // Preset buttons
  document.querySelectorAll('.folder-presets-row .preset-btn').forEach(btn => {
    btn.onclick = () => {
      const r = Number(btn.dataset.radius);
      if (sliderRadius) sliderRadius.value = String(r);
      if (badgeRadius) badgeRadius.textContent = `${digits(r)}px`;
      saveFolderField('radius', r);
    };
  });

  // Blur slider
  if (sliderBlur) {
    sliderBlur.value = String(currentBlur);
    if (badgeBlur) badgeBlur.textContent = `${digits(currentBlur)}px`;
    sliderBlur.oninput = (e) => {
      const val = Number(e.target.value);
      if (badgeBlur) badgeBlur.textContent = `${digits(val)}px`;
      updatePreview();
      saveFolderField('blur', val);
    };
  }

  // Opacity slider
  if (sliderOpacity) {
    sliderOpacity.value = String(currentOpacity);
    if (badgeOpacity) badgeOpacity.textContent = `${digits(currentOpacity)}%`;
    sliderOpacity.oninput = (e) => {
      const val = Number(e.target.value);
      if (badgeOpacity) badgeOpacity.textContent = `${digits(val)}%`;
      updatePreview();
      saveFolderField('opacity', val);
    };
  }

  // Border width slider
  if (sliderBorderW) {
    sliderBorderW.value = String(currentBorderWidth);
    if (badgeBorderW) badgeBorderW.textContent = `${digits(currentBorderWidth)}px`;
    sliderBorderW.oninput = (e) => {
      const val = Number(e.target.value);
      if (badgeBorderW) badgeBorderW.textContent = `${digits(val)}px`;
      updatePreview();
      saveFolderField('borderWidth', val);
    };
  }

  // Border opacity slider
  if (sliderBorderO) {
    sliderBorderO.value = String(currentBorderOpacity);
    if (badgeBorderO) badgeBorderO.textContent = `${digits(currentBorderOpacity)}%`;
    sliderBorderO.oninput = (e) => {
      const val = Number(e.target.value);
      if (badgeBorderO) badgeBorderO.textContent = `${digits(val)}%`;
      updatePreview();
      saveFolderField('borderOpacity', val);
    };
  }

  // Switches
  const currentSnapGrid = s.snapToDesktopGrid !== false;
  switchEl('#snapToDesktopGrid', currentSnapGrid, (v) => {
    s.snapToDesktopGrid = v;
    set({ snapToDesktopGrid: v }, { immediate: true });
  });

  switchEl('#folderCollisionAvoidance', currentAvoidCollisions, (v) => {
    saveFolderField('collisionAvoidance', v);
  });

  switchEl('#folderShowCompactTitles', currentShowTitles, (v) => {
    saveFolderField('showCompactTitles', v);
  });

  switchEl('#folderDragGlow', currentDragGlow, (v) => {
    saveFolderField('dragGlow', v);
  });

  // Reset button
  const btnReset = $('#btnResetFolderSettings');
  if (btnReset) {
    btnReset.onclick = () => {
      const defaults = {
        radius: 24,
        blur: 34,
        opacity: 24,
        borderWidth: 1,
        borderOpacity: 38,
        showCompactTitles: false,
        dragGlow: true,
        collisionAvoidance: true,
      };
      s.folderSettings = { ...defaults };
      s.snapToDesktopGrid = true;
      if (s.widgetStyles?.folder) {
        s.widgetStyles.folder.radius = 24;
        s.widgetStyles.folder.borderWidth = 1;
      }
      set({
        snapToDesktopGrid: true,
        folderSettings: { ...s.folderSettings },
        widgetStyles: { ...s.widgetStyles }
      }, { immediate: true });

      const snapSwitch = $('#snapToDesktopGrid');
      if (snapSwitch) {
        snapSwitch.classList.add('on');
        snapSwitch.setAttribute('aria-checked', 'true');
      }

      if (sliderRadius) sliderRadius.value = '24';
      if (badgeRadius) badgeRadius.textContent = '24px';
      if (sliderBlur) sliderBlur.value = '34';
      if (badgeBlur) badgeBlur.textContent = '34px';
      if (sliderOpacity) sliderOpacity.value = '24';
      if (badgeOpacity) badgeOpacity.textContent = '24%';
      if (sliderBorderW) sliderBorderW.value = '1';
      if (badgeBorderW) badgeBorderW.textContent = '1px';
      if (sliderBorderO) sliderBorderO.value = '38';
      if (badgeBorderO) badgeBorderO.textContent = '38%';

      updatePreview();
    };
  }

  updatePreview();
}

let currentTab = 'appearance';
let previousTab = 'appearance';

const SECTION_TAB_MAP = {
  appearance: 'appearance',
  'fonts-family': 'appearance',
  look: 'appearance',
  'widget-styles': 'widgets',
  fonts: 'widgets',
  widgets: 'widgets',
  notes: 'widgets',
  folder: 'folder',
  calendar: 'calendar',
  'calendar-views': 'calendar',
  'calendar-style': 'calendar',
  'calendar-smart': 'calendar',
  habits: 'habits',
  'habits-style': 'habits',
  'habits-streaks': 'habits',
  'habits-sleep-mood': 'habits',
  'habits-integration': 'habits',
  'habits-whatsapp': 'habits',
  todo: 'todo',
  superurgent: 'todo',
  classroom: 'todo',
  whatsapp: 'setup',
  clock: 'time',
  pomodoro: 'time',
  quran: 'inspiration',
  hadith: 'inspiration',
  email: 'media',
  photo: 'media',
  eco: 'setup',
  'setup-eco': 'setup',
  'setup-classroom': 'setup',
  'setup-whatsapp': 'setup',
  'setup-calendar-wa': 'setup',
  'setup-email': 'setup',
  setup: 'setup',
};

const TAB_CATEGORY_MAP = {
  appearance: 'appearance',
  widgets: 'widgets',
  todo: 'widgets',
  habits: 'widgets',
  calendar: 'widgets',
  time: 'widgets',
  inspiration: 'widgets',
  media: 'widgets',
  folder: 'widgets',
  setup: 'setup',
};

let lastWidgetTab = 'todo';

function switchTab(tabId, targetId = null) {
  if (currentTab !== 'setup') previousTab = currentTab;
  currentTab = tabId;

  const cat = TAB_CATEGORY_MAP[tabId] || (tabId === 'setup' ? 'setup' : (tabId === 'appearance' ? 'appearance' : 'widgets'));
  if (cat === 'widgets') {
    lastWidgetTab = tabId;
  }

  // Update Category buttons
  document.querySelectorAll('.nav-cat-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.cat === cat || b.dataset.tab === tabId);
  });

  // Toggle Sub-Nav
  const subNav = $('#widgetsSubNav');
  if (subNav) {
    subNav.style.display = (cat === 'widgets') ? 'flex' : 'none';
  }

  const tabs = document.querySelectorAll('.nav-tab');
  for (const t of tabs) {
    t.classList.toggle('active', t.dataset.tab === tabId);
  }

  const panes = document.querySelectorAll('.tab-pane');
  for (const p of panes) {
    p.classList.toggle('active', p.dataset.pane === tabId);
  }

  updateSummaryStatuses();
  if (window.__refreshWaHabits) window.__refreshWaHabits();

  if (targetId) {
    setTimeout(() => {
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        el.classList.remove('flash');
        void el.offsetWidth;
        el.classList.add('flash');
      }
    }, 70);
  } else {
    const body = document.querySelector('.body.scroll');
    if (body) body.scrollTop = 0;
  }
}

function jumpTo(section) {
  const clean = section.replace(/^sec-/, '');
  const tab = SECTION_TAB_MAP[clean] || 'appearance';
  let targetId = document.getElementById(`sec-${clean}`) ? `sec-${clean}` : null;
  if (!targetId && (clean === 'whatsapp' || clean === 'setup-whatsapp')) targetId = 'sec-setup-whatsapp';
  if (!targetId && clean === 'setup-classroom') targetId = 'sec-setup-classroom';
  if (!targetId && clean === 'setup-email') targetId = 'sec-setup-email';
  if (!targetId && clean === 'classroom') targetId = 'sec-classroom';
  if (!targetId && clean === 'notes') targetId = 'sec-widgets';
  switchTab(tab, targetId);
}

function updateSummaryStatuses() {
  const crStatusEl = $('#crSummaryStatus');
  if (crStatusEl) {
    const cr = s.classroom || {};
    if (!cr.enabled) {
      crStatusEl.textContent = t('s.statusDisabled');
      crStatusEl.className = 'setup-launch-status';
    } else if (cr.userEmail) {
      crStatusEl.textContent = `${t('s.statusConnected')} (${cr.userEmail})`;
      crStatusEl.className = 'setup-launch-status connected';
    } else if (cr.accessToken || cr.refreshToken) {
      crStatusEl.textContent = `${t('s.statusConnected')} (Google)`;
      crStatusEl.className = 'setup-launch-status connected';
    } else if (cr.iCalUrl) {
      crStatusEl.textContent = `${t('s.statusConnected')} (iCal)`;
      crStatusEl.className = 'setup-launch-status connected';
    } else {
      crStatusEl.textContent = t('s.statusDisconnectedPrompt');
      crStatusEl.className = 'setup-launch-status disconnected';
    }
  }

  const waStatusEl = $('#waSummaryStatus');
  if (waStatusEl) {
    const wa = s.whatsapp || {};
    if (!wa.enabled) {
      waStatusEl.textContent = t('s.statusDisabled');
      waStatusEl.className = 'setup-launch-status';
    } else if (wa.provider === 'openwa') {
      waStatusEl.textContent = t('s.waStatusOpenWa');
      waStatusEl.className = 'setup-launch-status connected';
    } else if (wa.provider === 'callmebot') {
      waStatusEl.textContent = wa.apiKey ? t('s.waStatusCallMeBotReady') : t('s.waStatusCallMeBotKey');
      waStatusEl.className = wa.apiKey ? 'setup-launch-status connected' : 'setup-launch-status disconnected';
    }
  }

  const emailStatusEl = $('#emailSummaryStatus');
  if (emailStatusEl) {
    const em = s.email || {};
    if (!em.enabled) {
      emailStatusEl.textContent = t('s.statusDisabled');
      emailStatusEl.className = 'setup-launch-status';
    } else if (em.user) {
      emailStatusEl.textContent = `${t('s.statusConnected')}: ${em.user}`;
      emailStatusEl.className = 'setup-launch-status connected';
    } else {
      emailStatusEl.textContent = t('s.statusDisconnected');
      emailStatusEl.className = 'setup-launch-status disconnected';
    }
  }
}

function buildPerWidgetStyles() {
  const select = $('#wStyleSelect');
  if (!select) return;

  function updateForWidget(widgetId) {
    const styles = s.widgetStyles || {};
    const wStyle = styles[widgetId] || {};

    if ($('#wStyleTheme')) $('#wStyleTheme').value = wStyle.theme || 'inherit';
    if ($('#wStyleAccent')) $('#wStyleAccent').value = wStyle.accent || 'inherit';
    if ($('#wStyleFontColor')) $('#wStyleFontColor').value = wStyle.fontColor || 'inherit';
    if ($('#wStyleFontUi')) $('#wStyleFontUi').value = wStyle.fontUi || 'inherit';
    if ($('#wStyleFontNum')) $('#wStyleFontNum').value = wStyle.fontNum || 'inherit';
    if ($('#wStyleFontRead')) $('#wStyleFontRead').value = wStyle.fontRead || 'inherit';
    if ($('#wStyleFontQuran')) $('#wStyleFontQuran').value = wStyle.fontQuran || 'inherit';
    if ($('#wStyleUiWeight')) $('#wStyleUiWeight').value = (wStyle.uiWeight !== undefined && wStyle.uiWeight !== null) ? String(wStyle.uiWeight) : 'inherit';
    if ($('#wStyleNumWeight')) $('#wStyleNumWeight').value = (wStyle.numWeight !== undefined && wStyle.numWeight !== null) ? String(wStyle.numWeight) : 'inherit';
    if ($('#wStyleFontScale')) $('#wStyleFontScale').value = (wStyle.fontScale !== undefined && wStyle.fontScale !== null) ? String(wStyle.fontScale) : 'inherit';
    if ($('#wStyleGlass')) $('#wStyleGlass').value = (wStyle.glass !== undefined && wStyle.glass !== null) ? String(wStyle.glass) : 'inherit';
    if ($('#wStyleRadius')) $('#wStyleRadius').value = (wStyle.radius !== undefined && wStyle.radius !== null) ? String(wStyle.radius) : 'inherit';
    if ($('#wStyleCardSurface')) $('#wStyleCardSurface').value = wStyle.cardSurface || 'inherit';
    if ($('#wStyleBorderGlow')) $('#wStyleBorderGlow').value = wStyle.borderGlow || 'inherit';
    if ($('#wStyleDensity')) $('#wStyleDensity').value = wStyle.density || 'inherit';
    if ($('#wStyleEdge')) $('#wStyleEdge').value = (wStyle.edge !== undefined && wStyle.edge !== null) ? String(wStyle.edge) : 'inherit';
    if ($('#wStyleBorderWidth')) $('#wStyleBorderWidth').value = (wStyle.borderWidth !== undefined && wStyle.borderWidth !== null) ? String(wStyle.borderWidth) : 'inherit';
    if ($('#wStyleMotion')) $('#wStyleMotion').value = (wStyle.motion !== undefined && wStyle.motion !== null) ? String(wStyle.motion) : 'inherit';
    if ($('#wStyleContrast')) $('#wStyleContrast').value = wStyle.contrast || 'inherit';
    if ($('#wStyleGrain')) $('#wStyleGrain').value = (wStyle.grain !== undefined && wStyle.grain !== null) ? String(wStyle.grain) : 'inherit';
    if ($('#wStyleTint')) $('#wStyleTint').value = wStyle.tint || 'inherit';
    if ($('#wStyleTintStrength')) $('#wStyleTintStrength').value = (wStyle.tintStrength !== undefined && wStyle.tintStrength !== null) ? String(wStyle.tintStrength) : 'inherit';

    const hasNum = ['clock', 'pomodoro', 'calendar', 'todo', 'habits', 'habits-dashboard', 'event', 'task'].includes(widgetId);
    const hasRead = ['quran', 'tafsir', 'hadith', 'notes', 'email', 'email-view'].includes(widgetId);
    const hasQuran = ['quran', 'tafsir'].includes(widgetId);

    if ($('#wStyleFontNumRow')) $('#wStyleFontNumRow').style.display = hasNum ? '' : 'none';
    if ($('#wStyleNumWeightRow')) $('#wStyleNumWeightRow').style.display = hasNum ? '' : 'none';
    if ($('#wStyleFontReadRow')) $('#wStyleFontReadRow').style.display = hasRead ? '' : 'none';
    if ($('#wStyleFontQuranRow')) $('#wStyleFontQuranRow').style.display = hasQuran ? '' : 'none';
  }

  window._updateWStyleSelectTab = updateForWidget;

  select.addEventListener('change', (e) => {
    updateForWidget(e.target.value);
    if ($('#appearanceScopeSelect')) {
      $('#appearanceScopeSelect').value = e.target.value;
      currentScope = e.target.value;
      syncAppearanceScopeUI();
    }
  });

  function saveWStyle(key, value) {
    const widgetId = select.value;
    s.widgetStyles = s.widgetStyles || {};
    s.widgetStyles[widgetId] = s.widgetStyles[widgetId] || {};
    if (value === 'inherit') {
      delete s.widgetStyles[widgetId][key];
      if (Object.keys(s.widgetStyles[widgetId]).length === 0) {
        delete s.widgetStyles[widgetId];
      }
    } else {
      s.widgetStyles[widgetId][key] = value;
    }
    set({ widgetStyles: s.widgetStyles }, { immediate: true });
    syncAppearanceScopeUI();
  }

  $('#wStyleTheme')?.addEventListener('change', (e) => saveWStyle('theme', e.target.value));
  $('#wStyleAccent')?.addEventListener('change', (e) => saveWStyle('accent', e.target.value));
  $('#wStyleFontColor')?.addEventListener('change', (e) => saveWStyle('fontColor', e.target.value));
  $('#wStyleFontUi')?.addEventListener('change', (e) => saveWStyle('fontUi', e.target.value));
  $('#wStyleFontNum')?.addEventListener('change', (e) => saveWStyle('fontNum', e.target.value));
  $('#wStyleFontRead')?.addEventListener('change', (e) => saveWStyle('fontRead', e.target.value));
  $('#wStyleFontQuran')?.addEventListener('change', (e) => saveWStyle('fontQuran', e.target.value));
  $('#wStyleUiWeight')?.addEventListener('change', (e) => saveWStyle('uiWeight', e.target.value === 'inherit' ? 'inherit' : Number(e.target.value)));
  $('#wStyleNumWeight')?.addEventListener('change', (e) => saveWStyle('numWeight', e.target.value === 'inherit' ? 'inherit' : Number(e.target.value)));
  $('#wStyleFontScale')?.addEventListener('change', (e) => saveWStyle('fontScale', e.target.value === 'inherit' ? 'inherit' : Number(e.target.value)));
  $('#wStyleGlass')?.addEventListener('change', (e) => saveWStyle('glass', e.target.value === 'inherit' ? 'inherit' : Number(e.target.value)));
  $('#wStyleRadius')?.addEventListener('change', (e) => saveWStyle('radius', e.target.value === 'inherit' ? 'inherit' : Number(e.target.value)));
  $('#wStyleCardSurface')?.addEventListener('change', (e) => saveWStyle('cardSurface', e.target.value));
  $('#wStyleBorderGlow')?.addEventListener('change', (e) => saveWStyle('borderGlow', e.target.value));
  $('#wStyleDensity')?.addEventListener('change', (e) => saveWStyle('density', e.target.value));
  $('#wStyleEdge')?.addEventListener('change', (e) => saveWStyle('edge', e.target.value === 'inherit' ? 'inherit' : Number(e.target.value)));
  $('#wStyleBorderWidth')?.addEventListener('change', (e) => saveWStyle('borderWidth', e.target.value === 'inherit' ? 'inherit' : Number(e.target.value)));
  $('#wStyleMotion')?.addEventListener('change', (e) => saveWStyle('motion', e.target.value === 'inherit' ? 'inherit' : Number(e.target.value)));
  $('#wStyleContrast')?.addEventListener('change', (e) => saveWStyle('contrast', e.target.value));
  $('#wStyleGrain')?.addEventListener('change', (e) => saveWStyle('grain', e.target.value === 'inherit' ? 'inherit' : (e.target.value === 'true')));
  $('#wStyleTint')?.addEventListener('change', (e) => saveWStyle('tint', e.target.value));
  $('#wStyleTintStrength')?.addEventListener('change', (e) => saveWStyle('tintStrength', e.target.value === 'inherit' ? 'inherit' : Number(e.target.value)));

  $('#wStyleResetBtn')?.addEventListener('click', () => {
    const widgetId = select.value;
    s.widgetStyles = s.widgetStyles || {};
    delete s.widgetStyles[widgetId];
    set({ widgetStyles: s.widgetStyles }, { immediate: true });
    updateForWidget(widgetId);
    syncAppearanceScopeUI();
    const st = $('#wStyleStatus');
    if (st) {
      st.textContent = t('s.wStyleResetDone');
      setTimeout(() => { if (st.isConnected) st.textContent = ''; }, 2000);
    }
  });

  updateForWidget(select.value || 'clock');
}

let tabsWired = false;
function wireTabs() {
  if (tabsWired) return;
  tabsWired = true;

  document.querySelectorAll('.nav-cat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.cat;
      if (cat === 'appearance') {
        switchTab('appearance');
      } else if (cat === 'setup') {
        switchTab('setup');
      } else if (cat === 'widgets') {
        switchTab(lastWidgetTab || 'todo');
      }
    });
  });

  const tabs = document.querySelectorAll('.nav-tab');
  for (const tab of tabs) {
    tab.addEventListener('click', () => {
      if (tab.dataset.tab) {
        if (TAB_CATEGORY_MAP[tab.dataset.tab] === 'widgets') {
          lastWidgetTab = tab.dataset.tab;
        }
        switchTab(tab.dataset.tab);
      }
    });
  }

  $('#btnGoToPerWidgetStyle')?.addEventListener('click', () => {
    switchTab('widgets', 'sec-widget-styles');
  });

  $('#openCrSetupBtn')?.addEventListener('click', () => {
    switchTab('setup', 'sec-setup-classroom');
  });
  $('#openWaSetupBtn')?.addEventListener('click', () => {
    switchTab('setup', 'sec-setup-whatsapp');
  });
  $('#openEmailSetupBtn')?.addEventListener('click', () => {
    switchTab('setup', 'sec-setup-email');
  });
  $('#setupBackBtn')?.addEventListener('click', () => {
    switchTab(previousTab || 'appearance');
  });
}

let searchWired = false;
function initSettingsSearch() {
  if (searchWired) return;
  const input = document.getElementById('settingsSearchInput');
  const clearBtn = document.getElementById('searchClearBtn');
  const summary = document.getElementById('searchResultsSummary');
  if (!input) return;
  searchWired = true;

  const performSearch = (q) => {
    const query = (q || '').trim().toLowerCase();
    if (clearBtn) clearBtn.style.display = query ? 'block' : 'none';

    if (!query) {
      if (summary) summary.style.display = 'none';
      document.querySelectorAll('.tab-pane .group, .scope-box').forEach((el) => {
        el.style.display = '';
        el.classList.remove('search-matched');
      });
      document.querySelectorAll('.nav-tab').forEach((t) => t.classList.remove('has-search-match'));
      document.querySelectorAll('.nav-cat-btn').forEach((b) => b.classList.remove('has-search-match'));
      return;
    }

    let totalMatches = 0;
    let firstMatchingTab = null;
    const tabsMap = {};

    document.querySelectorAll('.tab-pane').forEach((pane) => {
      const tabId = pane.dataset.pane;
      let paneMatches = 0;

      pane.querySelectorAll('.group, .scope-box').forEach((group) => {
        const text = (group.textContent || '').toLowerCase();
        if (text.includes(query)) {
          group.style.display = '';
          group.classList.add('search-matched');
          paneMatches++;
          totalMatches++;
        } else {
          group.style.display = 'none';
          group.classList.remove('search-matched');
        }
      });

      tabsMap[tabId] = paneMatches;
      if (paneMatches > 0 && !firstMatchingTab) {
        firstMatchingTab = tabId;
      }
    });

    document.querySelectorAll('.nav-tab').forEach((tab) => {
      const count = tabsMap[tab.dataset.tab] || 0;
      tab.classList.toggle('has-search-match', count > 0);
    });

    document.querySelectorAll('.nav-cat-btn').forEach((catBtn) => {
      const cat = catBtn.dataset.cat;
      let hasMatch = false;
      if (cat === 'appearance' && (tabsMap['appearance'] > 0)) hasMatch = true;
      else if (cat === 'setup' && (tabsMap['setup'] > 0)) hasMatch = true;
      else if (cat === 'widgets') {
        hasMatch = ['todo', 'habits', 'calendar', 'time', 'inspiration', 'media', 'folder', 'widgets'].some((k) => tabsMap[k] > 0);
      }
      catBtn.classList.toggle('has-search-match', hasMatch);
    });

    if (summary) {
      summary.style.display = 'block';
      if (totalMatches > 0) {
        summary.replaceChildren(el('span', { class: 'badge-pill', style: 'font-size:11px;', text: `🔍 وُجدت ${digits(totalMatches)} نتيجة مطابقة` }));
      } else {
        summary.replaceChildren(el('span', { class: 'badge-pill warn', style: 'font-size:11px;', text: `⚠️ لا توجد نتائج مطابقة لـ "${query}"` }));
      }
    }

    if (firstMatchingTab && (!tabsMap[currentTab] || tabsMap[currentTab] === 0)) {
      switchTab(firstMatchingTab);
    }
  };

  input.addEventListener('input', (e) => performSearch(e.target.value));
  clearBtn?.addEventListener('click', () => {
    input.value = '';
    performSearch('');
    input.focus();
  });
}

/* ---------- wiring ---------- */

function wire() {
  wireTabs();
  initSettingsSearch();
  buildPerWidgetStyles();
  updateSummaryStatuses();
  if (window.__refreshWaHabits) window.__refreshWaHabits();
  wireSetupGuideModals();
  wireAtlasAiSetup();
  wireWidgetEnableSwitches();

  $('#headIcon').append(icon('gear'));
  $('#closeBtn').append(icon('close'));
  $('#closeBtn').addEventListener('click', () => closeWindow({ hideOnly: true }));

  // ── Quick Top Header Language Switcher (عربي / EN) & #language sync ──
  const curLang = s.language || (document.documentElement.lang === 'en' ? 'en' : 'ar');
  const btnAr = $('#langBtnAr');
  const btnEn = $('#langBtnEn');
  const syncLangButtons = (target) => {
    const isEn = target === 'en';
    if (btnAr) btnAr.classList.toggle('active', !isEn);
    if (btnEn) btnEn.classList.toggle('active', isEn);
  };
  syncLangButtons(curLang);

  const applyAppLanguage = async (newLang) => {
    if (s.language === newLang) return;
    syncLangButtons(newLang);
    if ($('#language')) $('#language').value = newLang;
    await window.widgets.settings.set({ language: newLang });
  };

  if (btnAr) btnAr.onclick = () => applyAppLanguage('ar');
  if (btnEn) btnEn.onclick = () => applyAppLanguage('en');

  $('#language').value = s.language || 'auto';
  $('#language').addEventListener('change', async (e) => {
    syncLangButtons(e.target.value);
    // Save first; every window then reloads itself in the new language.
    await window.widgets.settings.set({ language: e.target.value });
  });
  $('#numeralsRow').hidden = en();

  $('#appearanceScopeSelect')?.addEventListener('change', (e) => {
    currentScope = e.target.value;
    syncAppearanceScopeUI();
  });

  $('#scopeResetBtn')?.addEventListener('click', () => {
    if (currentScope !== 'global' && s.widgetStyles?.[currentScope]) {
      delete s.widgetStyles[currentScope];
      set({ widgetStyles: { ...s.widgetStyles } }, { immediate: true });
      syncAppearanceScopeUI();
      const pill = $('#scopeStatusPill');
      if (pill) {
        pill.textContent = t('s.wStyleResetDone');
        setTimeout(() => { if (pill.isConnected) syncAppearanceScopeUI(); }, 1600);
      }
    }
  });

  buildThemes();
  buildSwatches();
  $('#accentPick').value = s.accent || '#3E7CBE';
  $('#accentHex').textContent = (s.accent || '').toUpperCase();
  $('#accentPick').addEventListener('input', (e) => setAccent(e.target.value));

  buildGlass();
  range('#radius', '#radiusOut', getEffectiveRadius(), (v) => `${digits(v)}px`, (v) => {
    if (currentScope === 'global') set({ radius: v });
    else saveScopedStyle('radius', v);
    syncAppearanceScopeUI();
  });

  range('#scopeGlass', '#scopeGlassOut', Math.round(getEffectiveGlass() * 100), pct, (v) => {
    saveScopedStyle('glass', v / 100);
    syncAppearanceScopeUI();
  });

  range('#scopeFontScale', '#scopeFontScaleOut', Math.round(getEffectiveScale() * 100), pct, (v) => {
    saveScopedStyle('fontScale', v / 100);
    syncAppearanceScopeUI();
  });

  syncAppearanceScopeUI();

  buildFonts();
  buildFontCards();
  buildTypography();
  buildLook();
  buildEcoControls();
  buildInspiration();
  buildWidgetRows();
  buildTodo();
  buildClassroom();
  buildSuperUrgentAndWhatsApp();
  buildClock();
  buildCalendar();
  buildHabits();
  buildPomodoro();
  buildEmail();
  buildBrowserSetup();
  buildPhoto();
  buildInterval();
  $('#numerals').value = s.numerals || 'latn';
  $('#numerals').addEventListener('change', (e) => set({ numerals: e.target.value }, { immediate: true }));
  switchEl('#onTop', s.alwaysOnTop, (v) => set({ alwaysOnTop: v }, { immediate: true }));
  switchEl('#autoStart', s.autoStart, (v) => set({ autoStart: v }, { immediate: true }));
  switchEl('#preventOpenWidgetsOverlap', Boolean(s.preventOpenWidgetsOverlap), (v) => set({ preventOpenWidgetsOverlap: v }, { immediate: true }));

  $('#resetLayout').addEventListener('click', () => window.widgets.resetLayout());

  $('#interval').addEventListener('change', (e) =>
    set({ quranIntervalHours: Number(e.target.value) }, { immediate: true }));

  $('#tafsir').addEventListener('change', (e) => {
    set({ tafsir: e.target.value }, { immediate: true });
    updateTafsirNote();
  });

  switchEl('#showTr', s.showTranslation, (v) => {
    set({ showTranslation: v }, { immediate: true });
    $('#trRow').hidden = !v;
  });
  $('#translation').addEventListener('change', (e) =>
    set({ translation: e.target.value }, { immediate: true }));

  $('#prefetch').addEventListener('click', async (e) => {
    const out = $('#prefetchOut');
    e.target.disabled = true;
    out.textContent = t('s.preparing');
    try {
      const r = await window.widgets.quran.prefetch();
      out.textContent = t('s.prepared', { ayat: digits(r.cache.ayat), tafsir: digits(r.cache.tafsir) });
    } catch {
      out.textContent = t('s.prepareFailed');
    }
    e.target.disabled = false;
  });

  $('#prefetchHadith').addEventListener('click', async (e) => {
    const out = $('#prefetchHadithOut');
    e.target.disabled = true;
    out.textContent = t('s.preparing');
    try {
      const r = await window.widgets.hadith.prefetch();
      out.textContent = t('s.preparedHadith', { n: digits(r.cache.verified) });
    } catch {
      out.textContent = t('s.prepareFailed');
    }
    e.target.disabled = false;
  });

  $('#resetAll').addEventListener('click', async (e) => {
    const b = e.currentTarget;
    if (!b.dataset.armed) {
      b.dataset.armed = '1';
      b.textContent = t('s.confirm');
      setTimeout(() => {
        if (!b.isConnected) return;
        delete b.dataset.armed;
        b.textContent = t('s.resetAll');
      }, 2600);
      return;
    }
    s = await window.widgets.settings.reset();
    applySettings(s);
    delete b.dataset.armed;
    b.textContent = t('s.resetDone');
    refreshControls();
    setTimeout(() => { if (b.isConnected) b.textContent = t('s.resetAll'); }, 1600);
  });

  window.widgets.settings.onChange((next) => {
    s = next;
    applySettings(s);
    syncWidgetRows();
    syncEmail();
    syncBrowserSetup();
    syncAtlasAiSetup();
    syncPhoto();
    updateSummaryStatuses();
    if (window.__refreshWaHabits) window.__refreshWaHabits();
    buildPerWidgetStyles();
  });
  window.widgets.win.onSection(jumpTo);
}

function wireSetupGuideModals() {
  const modal = $('#setupGuideModal');
  const titleEl = $('#setupGuideTitle');
  const subEl = $('#setupGuideSub');
  const bodyEl = $('#setupGuideBody');
  const closeBtn = $('#setupGuideCloseBtn');
  const gotItBtn = $('#setupGuideGotItBtn');

  if (!modal) return;

  const hideGuide = () => { modal.hidden = true; };
  closeBtn?.addEventListener('click', hideGuide);
  gotItBtn?.addEventListener('click', hideGuide);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) hideGuide();
  });

  function renderGuideCards(steps) {
    bodyEl.replaceChildren();
    steps.forEach((st) => {
      const card = el('div', { class: st.alert ? 'setup-guide-alert' : (st.tip ? 'setup-guide-tip' : 'setup-guide-step') });
      if (st.alert || st.tip) {
        card.append(
          el('div', { style: 'display: flex; gap: 8px; align-items: flex-start;' },
            el('span', { style: 'font-size: 16px; flex-shrink: 0;', text: st.num }),
            el('div', {},
              el('div', { style: 'font-weight: 700; margin-bottom: 4px;', text: st.title }),
              el('div', { style: 'line-height: 1.5;', text: st.desc })
            )
          )
        );
      } else {
        const num = el('div', { class: 'setup-step-num', text: st.num });
        const content = el('div', { class: 'setup-step-content' },
          el('div', { class: 'setup-step-title', text: st.title }),
          el('div', { class: 'setup-step-desc', text: st.desc })
        );
        card.append(num, content);
      }
      bodyEl.append(card);
    });
  }

  function openGuide(type) {
    if (type === 'classroom') {
      titleEl.textContent = en() ? 'Google Classroom Setup Guide' : 'دليل إعداد Google Classroom';
      subEl.textContent = en() ? 'Step-by-step instructions for OAuth & ICS Calendar' : 'خطوات بسيطة لربط الواجبات تلقائياً وحل مشكلة التحقق';

      const steps = en() ? [
        { num: '1', title: 'Google Cloud Console', desc: 'Visit console.cloud.google.com and create a new project.' },
        { num: '2', title: 'Enable Google Classroom API', desc: 'Go to APIs & Services > Library, search for Google Classroom API and click Enable.' },
        { num: '3', title: 'OAuth Consent Screen & Test Users', desc: 'Select External, and on Test Users page add your Google account email.' },
        { num: '4', title: 'Create Desktop OAuth Credentials', desc: 'In Credentials, create OAuth client ID of type "Desktop App", then paste Client ID and Secret below.' },
        { num: '💡', alert: true, title: 'Notice about Google Verification across reboots', desc: 'When your GCP project is in "Testing" mode, Google refresh tokens expire after 7 days or upon device IP changes. To avoid repeated verification challenges, publish the project or use the iCal feed below!' },
        { num: '📅', tip: true, title: 'Easiest Alternative: iCal Calendar Feed', desc: 'Open Google Calendar > Classroom calendar settings > copy "Secret address in iCal format" and paste it into the iCal field below. No developer credentials needed!' },
      ] : [
        { num: '١', title: 'الدخول إلى Google Cloud Console', desc: 'توجه إلى الرابط (console.cloud.google.com) وقم بإنشاء مشروع جديد باسم ميرقات أو أي اسم تفضله.' },
        { num: '٢', title: 'تفعيل Google Classroom API', desc: 'من القائمة الجانبية اختر APIs & Services ثم Library، وابحث عن Google Classroom API واضغط تفعيل (Enable).' },
        { num: '٣', title: 'شاشة الموافقة وإضافة البريد كمستخدم تجريبي', desc: 'من قسم OAuth consent screen اختر نوع External، وفي صفحة Test users أضف بريدك الإلكتروني.' },
        { num: '٤', title: 'إنشاء معرّف الاعتماد (Desktop App)', desc: 'من Credentials اختر Create Credentials > OAuth client ID واختر نوع التطبيق Desktop App. انسخ Client ID و Client Secret والصقهما في الخانات أدناه واضغط "تسجيل الدخول والتخويل".' },
        { num: '⚠️', alert: true, title: 'توضيح هام جداً حول مشكلة إعادة التحقق (Verification Issue)', desc: 'إذا كان مشروعك في وضع التجربة (Testing) لدى Google، فإن جوجل تلغي صلاحية الـ Refresh Token كل 7 أيام أو عند إعادة فتح الجهاز برقم IP جديد كإجراء أمني وقائي. لتفادي ذلك يمكنك إما نقل المشروع لحالة Production، أو ببساطة استخدام خيار رابط تقويم iCal أدناه.' },
        { num: '📅', tip: true, title: 'البديل الأسهل والأسرع (رابط تقويم iCal)', desc: 'افتح تقويم Google المرتبط بحسابك المدرسي/الجامعي > إعدادات التقويم الخاص بالفصل > انسخ "العنوان السري بتنسيق iCal" وضعه في خانة iCal أدناه. سيعمل فورياً دون الحاجة لأي مفاتيح مطورين!' },
      ];

      renderGuideCards(steps);
    } else if (type === 'calendar-wa') {
      titleEl.textContent = en() ? 'Calendar Events WhatsApp Dispatcher Guide' : 'دليل إرسال تبريكات ومواعيد التقويم عبر واتساب';
      subEl.textContent = en() ? 'Automated occasion greetings and calendar alerts via WhatsApp' : 'خطوات ضبط الإرسال التلقائي للتهاني والمناسبات عبر خادم واتساب';

      const steps = en() ? [
        { num: '1', title: 'Enable Feature & Timing', desc: 'Toggle "Send event greetings & alerts via WhatsApp" and select your preferred schedule (e.g. morning of event at 9:00 AM).' },
        { num: '2', title: 'Set Recipient Number or Group ID', desc: 'Specify your international phone number (+...) or WhatsApp Group ID to receive occasion notifications.' },
        { num: '3', title: 'Customize Template & Dynamic Tags', desc: 'Use tags such as {title}, {date}, and {countdown} to generate personalized greeting text automatically for every occasion.' },
        { num: '🚀', tip: true, title: 'Live Preview & Instant Test', desc: 'Review the live preview bubble below and click "Send Test Message" to verify immediate delivery.' },
      ] : [
        { num: '١', title: 'تفعيل الميزة واختيار التوقيت المناسب', desc: 'قم بتفعيل زر "إرسال رسائل وتبريكات المناسبات عبر واتساب" واختر التوقيت المفضل (مثلاً: صباح يوم المناسبة في الساعة 9:00 صباحاً لتصل التهنئة في أول اليوم).' },
        { num: '٢', title: 'تحديد المستلم الافتراضي أو المجموعات', desc: 'في خانة "الرقم أو المجموعة البديلة"، يمكنك كتابة رقم هاتفك أو رقم العائلة بالصيغة الدولية (+20...)، أو كتابة معرّف أي مجموعة واتساب تود توجيه التهاني إليها.' },
        { num: '٣', title: 'تخصيص قالب الرسالة والوسوم الذكية', desc: 'يمكنك كتابة نص التهنئة والضغط على أزرار الوسوم مثل {title} لاسم المناسبة، {date} للتاريخ، و {countdown} للعد التنازلي ليتم استبدالها آلياً بنص مخصص لكل حدث.' },
        { num: '🚀', tip: true, title: 'زر التجربة والمعاينة الفورية', desc: 'راجع شكل الفقاعة التفاعلية في الأسفل، ثم اضغط على زر "تجربة إرسال رسالة واتساب الآن" للتأكد من وصول الرسالة فوراً لهاتفك بنجاح.' },
      ];

      renderGuideCards(steps);
    } else if (type === 'browser') {
      titleEl.textContent = en() ? 'Default Browser & Dedicated Chrome Account Guide' : 'دليل متصفح فتح الروابط وحساب Google Chrome المعتمد';
      subEl.textContent = en() ? 'Ensure links and emails open in your intended Google Chrome profile' : 'توجيه الروابط ورسائل البريد إلى حساب كروم الدراسي أو الشخصي الصحيح';

      const steps = en() ? [
        { num: '1', title: 'Why dedicate a Chrome profile?', desc: 'Avoid opening academic Classroom links or emails in random personal profiles, which triggers access denied or account confusion.' },
        { num: '2', title: 'Automatic Chrome Profile Detection', desc: 'The app scans your local Chrome installation and lists all configured profiles (university, work, personal).' },
        { num: '3', title: 'Manual Email Override (If Needed)', desc: 'If your profile is not listed automatically, type your account email directly into the manual field.' },
        { num: '⚡', tip: true, title: 'Instant Profile Test', desc: 'Click "Test Link With This Profile" to ensure links launch smoothly in the correct account profile.' },
      ] : [
        { num: '١', title: 'لماذا تحدد حساب Google Chrome معتمد؟', desc: 'لتفادي مشكلة فتح روابط منصات الجامعة (كلاسرووم / بوابة التعليم) أو روابط البريد في نافذة متصفح تستخدم بريد شخصي عشوائي، مما يسبب رفض الدخول أو طلب تسجيل خروج.' },
        { num: '٢', title: 'الكشف التلقائي عن حسابات كروم المثبتة', desc: 'يقوم البرنامج تلقائياً بالبحث في ملفات Google Chrome المحلية واقتراح حساباتك المسجلة (مثل حساب الجامعة وحسابك الشخصي).' },
        { num: '٣', title: 'إدخال البريد الإلكتروني يدوياً (عند الحاجة)', desc: 'إذا لم يظهر اسم الحساب في القائمة المنسدلة، يمكنك كتابة بريدك الإلكتروني في خانة البريد اليدوي وسيتعرف البرنامج على البروفايل فوراً.' },
        { num: '⚡', tip: true, title: 'اختبار الفتح الفوري', desc: 'اضغط على زر "تجربة فتح رابط بهذا الحساب" للتأكد من أن نافذة كروم تفتح مباشرة بالحساب المعتمد بدون الحاجة للتبديل اليدوي بين الحسابات.' },
      ];

      renderGuideCards(steps);
    } else if (type === 'eco') {
      titleEl.textContent = en() ? 'Laptop Battery & Eco Power Saver Guide' : 'دليل وضع توفير الطاقة والبطارية للابتوب (Eco Mode)';
      subEl.textContent = en() ? 'Extend laptop battery life and reduce CPU utilization by up to 40%' : 'إطالة عمر بطارية اللابتوب وتخفيف استهلاك المعالج بنسبة تصل إلى 40%';

      const steps = en() ? [
        { num: '1', title: 'Smart Battery Detection', desc: 'Monitors the Windows battery API. The moment you unplug your charger, Eco Mode activates automatically.' },
        { num: '2', title: 'Power Saving Measures', desc: 'Freezes inactive mini widgets, disables heavy blur shaders, and relaxes animation cycles to keep your laptop cool and quiet.' },
        { num: '3', title: 'Per-Widget Custom Exclusions', desc: 'Want a specific widget to stay fully animated? You can customize or exempt individual widgets in the matrix below.' },
        { num: '🔋', tip: true, title: 'Operating Modes', desc: 'Select "Auto (Battery only)", "Always On" for older hardware, or "Off" for maximum visual fidelity.' },
      ] : [
        { num: '١', title: 'كيف يعمل الوضع التلقائي الذكي؟', desc: 'يراقب التطبيق موصل الشاحن عبر واجهة نظام Windows الرسمية. فور فصل الشاحن والعمل على البطارية، يتحول التطبيق تلقائياً لوضع توفير الطاقة.' },
        { num: '٢', title: 'ما هي الإجراءات التي يتم تفعيلها لحفظ الطاقة؟', desc: 'يتم تجميد الودجات المصغرة وغير المرئية، وإيقاف تأثيرات الشيدرز الضبابية العميقة (Heavy Blur)، وتقليل تردد تحديث الثواني، مما يخفض حرارة الجهاز واستهلاك المعالج.' },
        { num: '٣', title: 'جدول التحكم الفردي في الودجات', desc: 'إذا كنت تفضل بقاء ودجت معين بكامل رونقه وبلوره حتى أثناء العمل على البطارية، يمكنك الضغط عليه في جدول الودجات واستثنائه من التوفير.' },
        { num: '🔋', tip: true, title: 'خيارات التشغيل الدائم أو الإيقاف', desc: 'يمكنك اختيار "تلقائي مع البطارية"، أو "تفعيل دائم" للأجهزة الضعيفة، أو "إيقاف التوفير" لأقصى أداء بصري.' },
      ];

      renderGuideCards(steps);
    } else if (type === 'whatsapp') {
      titleEl.textContent = en() ? 'WhatsApp & OpenWA Setup Guide' : 'دليل إعداد WhatsApp وخادم OpenWA';
      subEl.textContent = en() ? 'Local server pairing & privacy facts' : 'خطوات تشغيل الخادم والربط بأمان كامل';

      const steps = en() ? [
        { num: '1', title: 'Start Native OpenWA Server', desc: 'Click "Start OpenWA Server Now" below. The server runs purely locally on 127.0.0.1:2785.' },
        { num: '2', title: 'Scan QR Code from Phone', desc: 'Open WhatsApp on your mobile phone > Linked Devices > Link a Device, and scan the QR code displayed.' },
        { num: '3', title: 'Add Numbers or Groups', desc: 'Enter recipient international phone numbers or select groups from your participating groups list.' },
        { num: '🔒', tip: true, title: 'Security & Privacy Guarantee', desc: 'OpenWA runs strictly on your own computer loopback interface (127.0.0.1). Zero chats or numbers are sent to third parties.' },
      ] : [
        { num: '١', title: 'تشغيل خادم OpenWA المحلي', desc: 'اضغط على زر "تشغيل خادم OpenWA الآن" أدناه. الخادم مبني بتقنية خفيفة تستهلك أقل من 35 ميجابايت من الذاكرة.' },
        { num: '٢', title: 'مسح رمز الاستجابة السريعة (QR Code)', desc: 'افتح تطبيق واتساب في هاتفك > الأجهزة المرتبطة > ربط جهاز، وامسح رمز الـ QR الذي يظهر في المربع أدناه أو في المتصفح.' },
        { num: '٣', title: 'إضافة الأرقام ومجموعات الواتساب', desc: 'أضف أرقامك أو استخدم زر "تصفح المجموعات" لاختيار أي مجموعة تريد إرسال التنبيهات المدرسية أو الجامعية إليها.' },
        { num: '🛡️', tip: true, title: 'ضمان الأمان والخصوصية بنسبة 100%', desc: 'الخادم يعمل محلياً فقط على جهازك (127.0.0.1) ولا يتصل بأي خوادم خارجية مشبوهة، ولا يتم إرسال أي أرقام أو محادثات خارج حاسوبك إطلاقاً.' },
      ];

      renderGuideCards(steps);
    } else if (type === 'calendar-wa') {
      titleEl.textContent = en() ? 'Calendar Events WhatsApp Dispatcher Guide' : 'دليل إرسال تبريكات ومواعيد التقويم عبر واتساب';
      subEl.textContent = en() ? 'Automated occasion greetings and calendar alerts via WhatsApp' : 'خطوات ضبط الإرسال التلقائي للتهاني والمناسبات عبر خادم واتساب';

      const steps = en() ? [
        { num: '1', title: 'Enable Feature & Timing', desc: 'Toggle "Send event greetings & alerts via WhatsApp" and select your preferred schedule (e.g. morning of event at 9:00 AM).' },
        { num: '2', title: 'Set Recipient Number or Group ID', desc: 'Specify your international phone number (+...) or WhatsApp Group ID to receive occasion notifications.' },
        { num: '3', title: 'Customize Template & Dynamic Tags', desc: 'Use tags such as {title}, {date}, and {countdown} to generate personalized greeting text automatically for every occasion.' },
        { num: '🚀', tip: true, title: 'Live Preview & Instant Test', desc: 'Review the live preview bubble below and click "Send Test Message" to verify immediate delivery.' },
      ] : [
        { num: '١', title: 'تفعيل الميزة واختيار التوقيت المناسب', desc: 'قم بتفعيل زر "إرسال رسائل وتبريكات المناسبات عبر واتساب" واختر التوقيت المفضل (مثلاً: صباح يوم المناسبة في الساعة 9:00 صباحاً لتصل التهنئة في أول اليوم).' },
        { num: '٢', title: 'تحديد المستلم الافتراضي أو المجموعات', desc: 'في خانة "الرقم أو المجموعة البديلة"، يمكنك كتابة رقم هاتفك أو رقم العائلة بالصيغة الدولية (+20...)، أو كتابة معرّف أي مجموعة واتساب تود توجيه التهاني إليها.' },
        { num: '٣', title: 'تخصيص قالب الرسالة والوسوم الذكية', desc: 'يمكنك كتابة نص التهنئة والضغط على أزرار الوسوم مثل {title} لاسم المناسبة، {date} للتاريخ، و {countdown} للعد التنازلي ليتم استبدالها آلياً بنص مخصص لكل حدث.' },
        { num: '🚀', tip: true, title: 'زر التجربة والمعاينة الفورية', desc: 'راجع شكل الفقاعة التفاعلية في الأسفل، ثم اضغط على زر "تجربة إرسال رسالة واتساب الآن" للتأكد من وصول الرسالة فوراً لهاتفك بنجاح.' },
      ];

      renderGuideCards(steps);
    } else if (type === 'browser') {
      titleEl.textContent = en() ? 'Default Browser & Dedicated Chrome Account Guide' : 'دليل متصفح فتح الروابط وحساب Google Chrome المعتمد';
      subEl.textContent = en() ? 'Ensure links and emails open in your intended Google Chrome profile' : 'توجيه الروابط ورسائل البريد إلى حساب كروم الدراسي أو الشخصي الصحيح';

      const steps = en() ? [
        { num: '1', title: 'Why dedicate a Chrome profile?', desc: 'Avoid opening academic Classroom links or emails in random personal profiles, which triggers access denied or account confusion.' },
        { num: '2', title: 'Automatic Chrome Profile Detection', desc: 'The app scans your local Chrome installation and lists all configured profiles (university, work, personal).' },
        { num: '3', title: 'Manual Email Override (If Needed)', desc: 'If your profile is not listed automatically, type your account email directly into the manual field.' },
        { num: '⚡', tip: true, title: 'Instant Profile Test', desc: 'Click "Test Link With This Profile" to ensure links launch smoothly in the correct account profile.' },
      ] : [
        { num: '١', title: 'لماذا تحدد حساب Google Chrome معتمد؟', desc: 'لتفادي مشكلة فتح روابط منصات الجامعة (كلاسرووم / بوابة التعليم) أو روابط البريد في نافذة متصفح تستخدم بريد شخصي عشوائي، مما يسبب رفض الدخول أو طلب تسجيل خروج.' },
        { num: '٢', title: 'الكشف التلقائي عن حسابات كروم المثبتة', desc: 'يقوم البرنامج تلقائياً بالبحث في ملفات Google Chrome المحلية واقتراح حساباتك المسجلة (مثل حساب الجامعة وحسابك الشخصي).' },
        { num: '٣', title: 'إدخال البريد الإلكتروني يدوياً (عند الحاجة)', desc: 'إذا لم يظهر اسم الحساب في القائمة المنسدلة، يمكنك كتابة بريدك الإلكتروني في خانة البريد اليدوي وسيتعرف البرنامج على البروفايل فوراً.' },
        { num: '⚡', tip: true, title: 'اختبار الفتح الفوري', desc: 'اضغط على زر "تجربة فتح رابط بهذا الحساب" للتأكد من أن نافذة كروم تفتح مباشرة بالحساب المعتمد بدون الحاجة للتبديل اليدوي بين الحسابات.' },
      ];

      renderGuideCards(steps);
    } else if (type === 'eco') {
      titleEl.textContent = en() ? 'Laptop Battery & Eco Power Saver Guide' : 'دليل وضع توفير الطاقة والبطارية للابتوب (Eco Mode)';
      subEl.textContent = en() ? 'Extend laptop battery life and reduce CPU utilization by up to 40%' : 'إطالة عمر بطارية اللابتوب وتخفيف استهلاك المعالج بنسبة تصل إلى 40%';

      const steps = en() ? [
        { num: '1', title: 'Smart Battery Detection', desc: 'Monitors the Windows battery API. The moment you unplug your charger, Eco Mode activates automatically.' },
        { num: '2', title: 'Power Saving Measures', desc: 'Freezes inactive mini widgets, disables heavy blur shaders, and relaxes animation cycles to keep your laptop cool and quiet.' },
        { num: '3', title: 'Per-Widget Custom Exclusions', desc: 'Want a specific widget to stay fully animated? You can customize or exempt individual widgets in the matrix below.' },
        { num: '🔋', tip: true, title: 'Operating Modes', desc: 'Select "Auto (Battery only)", "Always On" for older hardware, or "Off" for maximum visual fidelity.' },
      ] : [
        { num: '١', title: 'كيف يعمل الوضع التلقائي الذكي؟', desc: 'يراقب التطبيق موصل الشاحن عبر واجهة نظام Windows الرسمية. فور فصل الشاحن والعمل على البطارية، يتحول التطبيق تلقائياً لوضع توفير الطاقة.' },
        { num: '٢', title: 'ما هي الإجراءات التي يتم تفعيلها لحفظ الطاقة؟', desc: 'يتم تجميد الودجات المصغرة وغير المرئية، وإيقاف تأثيرات الشيدرز الضبابية العميقة (Heavy Blur)، وتقليل تردد تحديث الثواني، مما يخفض حرارة الجهاز واستهلاك المعالج.' },
        { num: '٣', title: 'جدول التحكم الفردي في الودجات', desc: 'إذا كنت تفضل بقاء ودجت معين بكامل رونقه وبلوره حتى أثناء العمل على البطارية، يمكنك الضغط عليه في جدول الودجات واستثنائه من التوفير.' },
        { num: '🔋', tip: true, title: 'خيارات التشغيل الدائم أو الإيقاف', desc: 'يمكنك اختيار "تلقائي مع البطارية"، أو "تفعيل دائم" للأجهزة الضعيفة، أو "إيقاف التوفير" لأقصى أداء بصري.' },
      ];

      renderGuideCards(steps);
    } else if (type === 'email') {
      titleEl.textContent = en() ? 'Email IMAP Setup & Security Guide' : 'دليل إعداد البريد وحل مشكلة المصادقة';
      subEl.textContent = en() ? 'App Passwords and secure IMAP connection' : 'شرح استخدام كلمات مرور التطبيقات (App Passwords)';

      const steps = en() ? [
        { num: '1', title: 'Why standard passwords fail?', desc: 'Modern providers (Gmail, Outlook, Yahoo) enforce 2-Step Verification and block direct account password logins on desktop IMAP clients.' },
        { num: '2', title: 'Generate an App Password (16 Letters)', desc: 'Go to your Google Account > Security > 2-Step Verification > App passwords. Create one for "Desktop Widgets" and copy the 16-letter code.' },
        { num: '3', title: 'Paste into Settings', desc: 'Enter your email address and paste the 16-letter App Password into the Password field, then click "Test Connection".' },
        { num: '⚡', tip: true, title: 'Spam & Rate Limiting Safety', desc: 'The app only fetches message headers on interval, preserving your battery and network. It connects directly via encrypted TLS 993.' },
      ] : [
        { num: '١', title: 'لماذا يفشل تسجيل الدخول بكلمة المرور العادية؟', desc: 'بسبب تفعيل التحقق بخطوتين (2-Step Verification)، تمنع أنظمة Google و Microsoft تسجيل الدخول بكلمة مرور الحساب الرئيسية في أي برنامج خارجي كإجراء وقائي.' },
        { num: '٢', title: 'الحل الرسمي: توليد "كلمة مرور التطبيقات" (App Password)', desc: 'افتح حساب Google > الأمان > التحقق بخطوتين > في الأسفل اختر "كلمات مرور التطبيقات" (App Passwords)، وأنشئ كلمة مرور جديدة مكونة من 16 حرفاً.' },
        { num: '٣', title: 'إدخال كلمة المرور واختبار الاتصال', desc: 'انسخ الـ 16 حرفاً وضعها في خانة كلمة المرور أدناه، ثم اضغط على زر "اختبار الاتصال". سيتصل البرنامج فورياً ويصبح جاهزاً لتلقي الرسائل.' },
        { num: '🛡️', tip: true, title: 'الأمان ومعدل الفحص وتفادي حظر البريد', desc: 'التطبيق متصل مباشرة بخادم IMAP الرسمي المشفر بتشفير TLS (المنفذ 993). لا يتم جلب سوى ترويسة الرسائل فقط، والفحص يتم بفواصل زمنية مدروسة مع دعم تقنية Push IDLE الفورية دون استنزاف المعالج أو التسبب في تصنيف الاتصال كـ Spam.' },
      ];

      renderGuideCards(steps);
    } else if (type === 'atlas') {
      titleEl.textContent = en() ? 'The Living Atlas & AI Miro Setup Guide' : 'دليل تفعيل ذكاء أطلس والرفيق ميرو (Gemini AI)';
      subEl.textContent = en() ? 'Connect Miro and dynamic narrative storytelling in 30 seconds' : 'خطوات الحصول على مفتاح API مجاني وربط ميرو في 30 ثانية';

      const steps = en() ? [
        { num: '1', title: 'Get Free Gemini API Key', desc: 'Visit Google AI Studio at (aistudio.google.com) and sign in with your Google account.' },
        { num: '2', title: 'Create API Key', desc: 'Click "Get API key" > "Create API key in new project" (it is completely free with generous daily quotas).' },
        { num: '3', title: 'Paste & Select Model', desc: 'Copy the key (starts with AIzaSy...), paste it into the field below, and choose your preferred model (gemini-1.5-flash is fast and recommended).' },
        { num: '4', title: 'Test Connection', desc: 'Click "Test Connection with Miro & Model". You will see immediate confirmation from Miro!' },
        { num: '🛡️', tip: true, title: '100% Local-First Sovereignty', desc: 'Your API key is stored strictly on your local device in settings.json. Zero telemetry, zero tracking, and your habits are never sent to third-party ad networks.' },
      ] : [
        { num: '١', title: 'الدخول إلى Google AI Studio', desc: 'توجه إلى الرابط الرسمي (aistudio.google.com) وسجل الدخول بحساب Google الخاص بك.' },
        { num: '٢', title: 'إنشاء مفتاح API مجاني', desc: 'اضغط على زر "Get API key" ثم "Create API key" (المفتاح مجاني تماماً بحصة استخدام يومية سخية تكفي الاستخدام اليومي).' },
        { num: '٣', title: 'لصق المفتاح واختيار النموذج', desc: 'انسخ المفتاح (يبدأ بـ AIzaSy...) والصقه في خانة مفتاح Gemini أدناه، واختر النموذج المناسب (gemini-1.5-flash سريع وموصى به).' },
        { num: '٤', title: 'فحص الاتصال الفوري', desc: 'اضغط على زر "فحص الاتصال بميرو والنموذج" للتأكد من جاهزية الرفيق لبدء الحوار وسرد أحداث القصة.' },
        { num: '🛡️', tip: true, title: 'سيادة وخصوصية محلية 100%', desc: 'مفتاحك يُحفظ محلياً فقط على جهازك في ملف الإعدادات. لا تمر أي بيانات عبر خوادم وسيطة، وميرو يعكس عاداتك الواقعية بأمان تام ودون أي حكم أو لوم.' },
      ];

      renderGuideCards(steps);
    }

    modal.hidden = false;
  }

  document.querySelectorAll('.setup-help-btn').forEach((btn) => {
    btn.onclick = (e) => {
      e.stopPropagation();
      const guideType = btn.dataset.guide;
      if (guideType) openGuide(guideType);
    };
  });
}

function refreshControls() {
  markThemes();
  buildSwatches();
  $('#accentPick').value = s.accent;
  $('#accentHex').textContent = (s.accent || '').toUpperCase();
  buildGlass();
  $('#radius').value = String(s.radius ?? 22);
  $('#radiusOut').textContent = `${digits(s.radius ?? 22)}px`;
  buildFonts();
  buildFontCards();
  buildTypography();
  buildLook();
  buildEcoControls();
  buildInspiration();
  buildTodo();
  buildClassroom();
  buildSuperUrgentAndWhatsApp();
  buildInterval();
  $('#numerals').value = s.numerals || 'latn';
  buildTafsirPicker();
  buildTranslationPicker();
  syncWidgetRows();
  buildClock();
  buildCalendar();
  buildHabits();
  buildPomodoro();
  syncEmail();
  syncBrowserSetup();
  syncAtlasAiSetup();
  syncPhoto();
  buildPerWidgetStyles();
  buildFolderSettings();
  updateSummaryStatuses();
  if (window.__refreshWaHabits) window.__refreshWaHabits();
  syncAppearanceScopeUI();
}

boot(async (initial) => {
  s = initial;
  try { sources = await window.widgets.quran.sources(); } catch { sources = null; }
  try { catalog = await window.widgets.catalog(); } catch { catalog = {}; }
  wire();
  buildTafsirPicker();
  buildTranslationPicker();
  buildSources();
  const section = new URLSearchParams(location.search).get('section');
  if (section) setTimeout(() => jumpTo(section), 350);
});
