'use strict';
(function () {
  let isDrawing = false;
  let startX = 0;
  let startY = 0;
  const box = document.getElementById('marqueeBox');
  const hintEl = document.getElementById('marqueeHint');

  async function applyMarqueeLang() {
    let isEn = false;
    try { isEn = (await window.widgets?.settings?.get?.())?.language === 'en'; } catch {}
    if (isEn) {
      document.title = 'Marquee Selection';
      document.documentElement.dir = 'ltr';
      document.documentElement.lang = 'en';
      if (hintEl) hintEl.textContent = 'Drag with mouse to select widgets as a block • Esc to cancel';
    } else {
      document.title = 'تحديد مستطيلي';
      document.documentElement.dir = 'rtl';
      document.documentElement.lang = 'ar';
      if (hintEl) hintEl.textContent = 'اسحب بالماوس لتحديد مجموعة الودجات ككتلة واحدة • Esc للإلغاء';
    }
  }
  applyMarqueeLang();

  function updateBox(curX, curY) {
    const left = Math.min(startX, curX);
    const top = Math.min(startY, curY);
    const width = Math.abs(curX - startX);
    const height = Math.abs(curY - startY);
    box.style.left = left + 'px';
    box.style.top = top + 'px';
    box.style.width = width + 'px';
    box.style.height = height + 'px';
    window.widgets?.marquee?.update?.({ x: left, y: top, width, height });
  }

  function finish() {
    if (!isDrawing) return;
    isDrawing = false;
    const left = parseInt(box.style.left || '0', 10);
    const top = parseInt(box.style.top || '0', 10);
    const width = parseInt(box.style.width || '0', 10);
    const height = parseInt(box.style.height || '0', 10);
    box.style.display = 'none';
    window.widgets?.marquee?.end?.({ x: left, y: top, width, height });
  }

  if (window.widgets?.win?.onMarqueeInit) {
    window.widgets.win.onMarqueeInit((pt) => {
      if (pt && typeof pt.sx === 'number') {
        isDrawing = true;
        startX = pt.sx;
        startY = pt.sy;
        box.style.display = 'block';
        updateBox(pt.sx, pt.sy);
      }
    });
  }

  document.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    isDrawing = true;
    startX = e.screenX;
    startY = e.screenY;
    box.style.display = 'block';
    updateBox(e.screenX, e.screenY);
  });
  document.addEventListener('pointermove', (e) => { if (isDrawing) updateBox(e.screenX, e.screenY); });
  document.addEventListener('pointerup', finish);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      isDrawing = false;
      box.style.display = 'none';
      window.widgets?.marquee?.cancel?.();
    }
  });
})();
