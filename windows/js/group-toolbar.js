'use strict';
(function () {
  async function isEnglish() {
    try {
      const s = await window.widgets?.settings?.get?.();
      return s?.language === 'en';
    } catch {
      return false;
    }
  }
  async function applyGroupLang() {
    const isEn = await isEnglish();
    document.documentElement.dir = isEn ? 'ltr' : 'rtl';
    document.documentElement.lang = isEn ? 'en' : 'ar';
    const lbl = document.getElementById('groupBlockLabel');
    if (lbl) lbl.textContent = isEn ? 'Block' : 'كتلة';
    const bG = document.getElementById('btnGrid');
    if (bG) bG.title = isEn ? 'Arrange as grid ⊞' : 'ترتيب كشبكة منتظمة ⊞';
    const bR = document.getElementById('btnRestore');
    if (bR) bR.title = isEn ? 'Restore all normal size ⤢' : 'استعادة الحجم الطبيعي للكل ⤢';
    const bD = document.getElementById('btnDismiss');
    if (bD) bD.title = isEn ? 'Deselect ✕' : 'إلغاء التحديد ✕';
    return isEn;
  }
  applyGroupLang();

  if (window.widgets?.win?.onGroupUpdate) {
    window.widgets.win.onGroupUpdate(async ({ count, theme, accent }) => {
      const isEn = await applyGroupLang();
      if (theme && /^[\w-]+$/.test(String(theme))) document.documentElement.setAttribute('data-theme', theme);
      if (accent && /^#[0-9a-f]{3,8}$/i.test(String(accent))) document.documentElement.style.setProperty('--accent', accent);
      const cnt = document.getElementById('groupCount');
      if (cnt) cnt.textContent = isEn ? `${count} items` : `${count} عناصر`;
    });
  }

  document.getElementById('btnGrid')?.addEventListener('click', () => window.widgets?.group?.arrangeGrid?.());
  document.getElementById('btnRestore')?.addEventListener('click', () => window.widgets?.group?.restoreAll?.());
  document.getElementById('btnDismiss')?.addEventListener('click', () => window.widgets?.group?.dismiss?.());
})();
