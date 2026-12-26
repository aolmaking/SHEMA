'use strict';

(function () {
  let currentTargetPage = null;
  let liveClockInterval = null;
  let hasReceivedPayload = false;

  function makeEl(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') node.className = String(v);
      else if (k === 'text') node.textContent = String(v);
      else if (k === 'style') node.setAttribute('style', String(v));
      else node.setAttribute(k, v === true ? '' : String(v));
    }
    for (const child of children.flat()) {
      if (child === null || child === undefined || child === false) continue;
      node.append(typeof child === 'object' && child.nodeType ? child : document.createTextNode(String(child)));
    }
    return node;
  }

  function makeSvgEl(tag, attrs = {}) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v !== null && v !== undefined) node.setAttribute(k, String(v));
    }
    return node;
  }

  function isSafeImgSrc(src) {
    if (typeof src !== 'string') return false;
    const s = src.trim();
    return /^data:image\/(png|jpe?g|webp|gif|bmp|avif);base64,/i.test(s) || /^file:\/\//i.test(s);
  }

  function isSafeCssColor(val) {
    return typeof val === 'string' && /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\)|[a-z]+)$/i.test(val.trim());
  }

  function isSafeFontFamily(val) {
    return typeof val === 'string' && val !== 'inherit' && /^[\w\s'",.-]+$/.test(val.trim());
  }

  function replaceChildrenSafe(container, ...nodes) {
    if (typeof container.replaceChildren === 'function') {
      container.replaceChildren(...nodes.flat().filter(Boolean));
    } else {
      while (container.firstChild) container.removeChild(container.firstChild);
      for (const n of nodes.flat().filter(Boolean)) container.append(n);
    }
  }

  const cardEl = document.getElementById('peekCard');
  if (cardEl) {
    cardEl.addEventListener('click', () => {
      if (currentTargetPage && window.widgets?.win?.restoreFromPeek) {
        window.widgets.win.restoreFromPeek(currentTargetPage);
      }
    });
  }

  document.addEventListener('mouseleave', () => {
    if (window.widgets?.win?.hidePeek) window.widgets.win.hidePeek();
  });

  window.addEventListener('blur', () => {
    if (window.widgets?.win?.hidePeek) window.widgets.win.hidePeek();
  });

  window.addEventListener('beforeunload', () => {
    if (liveClockInterval) { clearInterval(liveClockInterval); liveClockInterval = null; }
  });

  if (window.widgets?.win?.onPeekLoad) {
    window.widgets.win.onPeekLoad((payload) => {
      hasReceivedPayload = true;
      renderPeekContent(payload);
    });
  }

  window.addEventListener('DOMContentLoaded', async () => {
    if (!hasReceivedPayload && window.widgets?.win?.getPeekPayload) {
      try {
        const payload = await window.widgets.win.getPeekPayload();
        if (payload && payload.page) {
          hasReceivedPayload = true;
          renderPeekContent(payload);
        }
      } catch {
        /* ignore */
      }
    }
  });

  const PEEK_I18N = {
    ar: {
      clickToRestore: '⤢ انقر للاستعادة',
      clockTitle: 'الساعة والتوقيت العالمي',
      clockSub: 'الوقت اللحظي متزامن بدقة النظام',
      updatedSec: 'محدث بالثواني ({time})',
      calTitle: 'التقويم والأجندة',
      calSub: 'جدولك ومواعيدك اليومية',
      calNoEvents: 'لا توجد مواعيد متبقية لليوم • يوم هادئ',
      calEventsCount: '{n} أحداث مسجلة',
      calScheduled: 'موعد مجدول',
      pomoTitle: 'مؤقت التركيز وبومودورو',
      pomoBreakSub: 'استراحة مستحقة لتجديد الطاقة',
      pomoFocusSub: 'جلسة تركيز عميق على المهمة الحالية',
      pomoBreak: '☕ استراحة',
      pomoFocus: '🎯 تركيز',
      pomoRunning: '▶ قيد التشغيل',
      pomoReady: '⏸ جاهز للبدء',
      pomoCycle: 'جلسة {current} من {total}',
      pomoSessions: '🏆 {n} جلسات اليوم',
      habitsTitle: 'العادات اليومية والعافية',
      habitsSub: '{done} من {total} مكتملة اليوم',
      habitsStreak: 'سلسلة {n} أيام',
      habitsEmpty: 'انقر لبدء تسجيل عاداتك الصحية لليوم ✨',
      habitsTodayScorePrefix: 'إنجاز اليوم: ',
      habitsStatus: '{done}/{total} مكتملة',
      todoTitle: 'قائمة المهام اليومية',
      todoSub: '{pending} مهام متبقية من أصل {total}',
      todoPendingTag: 'باقي {pending}',
      todoUrgent: 'عاجل',
      todoMed: 'متوسط',
      todoNormal: 'عادي',
      todoRegistered: 'مهمة مسجلة',
      todoEmpty: 'لا توجد مهام مسجلة حالياً • يومك منجز تماماً ✨',
      todoRemainingPrefix: 'المتبقي: ',
      todoRemainingSuffix: ' مهام',
      todoDonePct: '{pct}% منجز',
      todoStatus: '{done}/{total} منجزة',
      notesTitle: 'الملاحظات السريعة',
      notesSub: '{n} ملاحظات محفوظة',
      notesWordCount: '{n} كلمة',
      notesQuick: 'ملاحظة سريعة',
      notesSnippetDefault: 'أفكار وتدوينات سريعة لتنظيم العمل والمهام اليومية...',
      notesLastEdit: 'آخر تعديل: {time}',
      notesClickEdit: 'انقر للتحرير ↗',
      notesSaved: '{n} ملاحظات مسجلة',
      quranTitle: 'الورد القرآني وآية اليوم',
      quranAyahTag: 'آية مباركة',
      emailTitle: 'البريد الإلكتروني',
      emailUnreadSub: '{n} رسائل جديدة غير مقروءة',
      emailCleanSub: 'صندوق الوارد نظيف ومحدث',
      emailNewTag: '🔔 {n} جديد',
      emailCleanTag: 'الوارد منظم',
      emailNewSender: 'مرسل جديد',
      emailToday: 'اليوم',
      emailNoSubj: 'بدون موضوع',
      emailCleanEmpty: '✨ صندوق الوارد منظم بالكامل • لا توجد رسائل جديدة',
      emailCleanStatus: 'الوارد نظيف',
      emailUnreadStatus: '{n} غير مقروء',
      photoTitle: 'إطار الصور المختارة',
      photoActiveSub: 'عرض تفاعلي حي للصورة المختارة',
      photoEmptySub: 'لم يتم اختيار صورة بعد',
      photoTag: 'إطار الصور',
      photoDefaultCaption: 'صورة المكتب المختارة',
      photoSubTip: 'انقر للتكبير والتنقل بين الصور وضبط الألوان',
      photoStatus: 'معرض الصور نشط',
      folderTitle: 'المجلد الذكي',
      folderSub: '{n} ويتجات وأدوات مجمعة',
      folderTag: '{n} أدوات',
      folderTip: 'انقر لفتح المجلد واستعراض الأدوات',
      folderContents: 'محتويات المجلد:',
      folderStatus: 'مجلد أدوات سطح المكتب',
      defaultTitle: 'معاينة الودجت السريع',
      defaultSub: 'معاينة تفاعلية حية',
      defaultTag: 'تفاعلي',
      defaultBodyTitle: 'معاينة تفاعلية',
      defaultBodySub: 'انقر في أي مكان للاستعادة الفورية',
      defaultStatus: 'جاهز',
      am: 'صباحاً',
      pm: 'مساءً',
    },
    en: {
      clickToRestore: '⤢ Click to restore',
      clockTitle: 'Clock & World Time',
      clockSub: 'Real-time precision clock',
      updatedSec: 'Updated live ({time})',
      calTitle: 'Calendar & Agenda',
      calSub: 'Daily schedule and events',
      calNoEvents: 'No upcoming events today • Quiet day',
      calEventsCount: '{n} events scheduled',
      calScheduled: 'Scheduled event',
      pomoTitle: 'Focus Timer & Pomodoro',
      pomoBreakSub: 'Well-deserved break to recharge',
      pomoFocusSub: 'Deep focus session on current task',
      pomoBreak: '☕ Break',
      pomoFocus: '🎯 Focus',
      pomoRunning: '▶ Running',
      pomoReady: '⏸ Ready to start',
      pomoCycle: 'Session {current} of {total}',
      pomoSessions: '🏆 {n} sessions today',
      habitsTitle: 'Daily Habits & Wellness',
      habitsSub: '{done} of {total} completed today',
      habitsStreak: '{n}-day streak',
      habitsEmpty: 'Click to start tracking your healthy habits today ✨',
      habitsTodayScorePrefix: 'Today score: ',
      habitsStatus: '{done}/{total} done',
      todoTitle: 'Daily Tasks & To-Do',
      todoSub: '{pending} remaining of {total} tasks',
      todoPendingTag: '{pending} left',
      todoUrgent: 'Urgent',
      todoMed: 'Medium',
      todoNormal: 'Normal',
      todoRegistered: 'Task item',
      todoEmpty: 'No pending tasks • All caught up ✨',
      todoRemainingPrefix: 'Remaining: ',
      todoRemainingSuffix: ' tasks',
      todoDonePct: '{pct}% done',
      todoStatus: '{done}/{total} done',
      notesTitle: 'Quick Notes',
      notesSub: '{n} saved notes',
      notesWordCount: '{n} words',
      notesQuick: 'Quick Note',
      notesSnippetDefault: 'Quick thoughts, journal entries and tasks...',
      notesLastEdit: 'Last edited: {time}',
      notesClickEdit: 'Click to edit ↗',
      notesSaved: '{n} notes saved',
      quranTitle: 'Daily Quran & Reflection',
      quranAyahTag: 'Blessed Ayah',
      emailTitle: 'Email Inbox',
      emailUnreadSub: '{n} unread messages',
      emailCleanSub: 'Inbox is clean and up to date',
      emailNewTag: '🔔 {n} new',
      emailCleanTag: 'Inbox clean',
      emailNewSender: 'New sender',
      emailToday: 'Today',
      emailNoSubj: 'No subject',
      emailCleanEmpty: '✨ Inbox is all caught up • No new emails',
      emailCleanStatus: 'Inbox clean',
      emailUnreadStatus: '{n} unread',
      photoTitle: 'Photo Frame',
      photoActiveSub: 'Live preview of selected photo',
      photoEmptySub: 'No photo selected yet',
      photoTag: 'Photo Frame',
      photoDefaultCaption: 'Desktop Photo',
      photoSubTip: 'Click to expand, browse and adjust image colors',
      photoStatus: 'Photo gallery active',
      folderTitle: 'Smart Folder',
      folderSub: '{n} widgets grouped',
      folderTag: '{n} tools',
      folderTip: 'Click to open folder and browse widgets',
      folderContents: 'Folder contents:',
      folderStatus: 'Desktop widget folder',
      defaultTitle: 'Widget Quick Peek',
      defaultSub: 'Interactive live preview',
      defaultTag: 'Interactive',
      defaultBodyTitle: 'Interactive Preview',
      defaultBodySub: 'Click anywhere to restore immediately',
      defaultStatus: 'Ready',
      am: 'AM',
      pm: 'PM',
    },
  };

  function renderPeekContent({ page, data = {}, theme, accent, fontUi, isRtl } = {}) {
    currentTargetPage = page;

    if (liveClockInterval) {
      clearInterval(liveClockInterval);
      liveClockInterval = null;
    }

    const card = document.getElementById('peekCard');
    if (card) {
      card.classList.remove('peek-animate-in');
      void card.offsetWidth;
      card.classList.add('peek-animate-in');
    }

    const root = document.documentElement;
    if (theme && /^[\w-]+$/.test(String(theme))) root.setAttribute('data-theme', String(theme));
    if (isSafeCssColor(accent)) {
      root.style.setProperty('--accent', accent.trim());
      root.style.setProperty('--accent-soft', `color-mix(in srgb, ${accent.trim()} 20%, transparent)`);
    }
    if (isSafeFontFamily(fontUi)) {
      root.style.setProperty('--font-ui', fontUi.trim());
    }
    if (isRtl !== undefined) {
      root.setAttribute('dir', isRtl ? 'rtl' : 'ltr');
      root.style.setProperty('--dir', isRtl ? '1' : '-1');
      root.style.setProperty('--start', isRtl ? 'right' : 'left');
    }

    const isEn = (isRtl === false) || (root.getAttribute('dir') === 'ltr');
    function tP(k, vars = {}) {
      let str = (PEEK_I18N[isEn ? 'en' : 'ar'] || PEEK_I18N.ar)[k] || k;
      for (const v of Object.keys(vars)) {
        str = str.replace(new RegExp(`\\{${v}\\}`, 'g'), () => String(vars[v]));
      }
      return str;
    }

    const iconEl = document.getElementById('peekIcon');
    const titleEl = document.getElementById('peekTitle');
    const subEl = document.getElementById('peekSub');
    const tagTextEl = document.getElementById('peekTagText');
    const bodyEl = document.getElementById('peekBody');
    const liveStatusEl = document.getElementById('peekLiveStatus');
    const footActionEl = document.getElementById('peekFootActionText');
    if (footActionEl) footActionEl.textContent = tP('clickToRestore');

    const now = new Date();
    const safeData = data && typeof data === 'object' ? data : {};

    switch (page) {
      case 'clock': {
        iconEl.textContent = '⏰';
        titleEl.textContent = tP('clockTitle');
        subEl.textContent = tP('clockSub');
        const tz = String(safeData.tz || Intl.DateTimeFormat().resolvedOptions().timeZone || (isEn ? 'Local' : 'محلي'));
        tagTextEl.textContent = tz.split('/').pop() || tz;

        const hHandEl = makeEl('div', { class: 'clock-analog-hand analog-hand-h' });
        const mHandEl = makeEl('div', { class: 'clock-analog-hand analog-hand-m' });
        const sHandEl = makeEl('div', { class: 'clock-analog-hand analog-hand-s' });
        const hmEl = makeEl('span', { class: 'clock-hm' });
        const secEl = makeEl('span', { class: 'clock-sec' });
        const dateEl = makeEl('div', { class: 'clock-peek-date' });
        const periodEl = makeEl('span', { class: 'clock-chip clock-period' });

        replaceChildrenSafe(bodyEl, makeEl('div', { class: 'clock-peek-container' },
          makeEl('div', { class: 'clock-mini-analog' }, hHandEl, mHandEl, sHandEl, makeEl('div', { class: 'clock-analog-pin' })),
          makeEl('div', { class: 'clock-digital-content' },
            makeEl('div', { class: 'clock-time-huge' }, hmEl, secEl),
            dateEl,
            makeEl('div', { class: 'clock-chips-row' },
              makeEl('span', { class: 'clock-chip accent', text: `🌐 ${tz}` }),
              periodEl
            )
          )
        ));

        function updateClockDigits() {
          if (document.hidden) return;
          const current = new Date();
          const h = current.getHours();
          const m = current.getMinutes();
          const s = current.getSeconds();
          const hStr = String(h % 12 || 12).padStart(2, '0');
          const mStr = String(m).padStart(2, '0');
          const sStr = String(s).padStart(2, '0');
          hHandEl.style.transform = `rotate(${(h % 12) * 30 + m * 0.5}deg)`;
          mHandEl.style.transform = `rotate(${m * 6 + s * 0.1}deg)`;
          sHandEl.style.transform = `rotate(${s * 6}deg)`;
          hmEl.textContent = `${hStr}:${mStr}`;
          secEl.textContent = `:${sStr}`;
          dateEl.textContent = current.toLocaleDateString(isEn ? 'en-US' : 'ar-EG', {
            weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
          });
          periodEl.textContent = h >= 12 ? tP('pm') : tP('am');
          liveStatusEl.textContent = tP('updatedSec', { time: `${hStr}:${mStr}:${sStr}` });
        }
        updateClockDigits();
        liveClockInterval = setInterval(updateClockDigits, 1000);
        break;
      }

      case 'calendar': {
        iconEl.textContent = '📅';
        titleEl.textContent = tP('calTitle');
        subEl.textContent = tP('calSub');
        const dayNum = safeData.dayNum || now.getDate();
        const monthName = String(safeData.monthName || now.toLocaleDateString(isEn ? 'en-US' : 'ar-SA', { month: 'long' }));
        const dayName = String(safeData.weekday || now.toLocaleDateString(isEn ? 'en-US' : 'ar-SA', { weekday: 'long' }));
        const hijri = String(safeData.hijriDate || (isEn ? 'Umm al-Qura Calendar' : 'تقويم أم القرى'));
        tagTextEl.textContent = monthName;

        const events = Array.isArray(safeData.events) ? safeData.events : [];
        const eventCard = events.length > 0
          ? makeEl('div', { class: 'cal-peek-event-card' },
              makeEl('span', { text: '📌' }),
              makeEl('span', { style: 'font-weight:700;', text: String(events[0].title || tP('calScheduled')) }),
              makeEl('span', { style: 'color:var(--accent); font-size:9.5px; margin-inline-start:auto;', text: String(events[0].time || '') })
            )
          : makeEl('div', { class: 'cal-peek-event-card' },
              makeEl('span', { text: '✨' }),
              makeEl('span', { text: tP('calNoEvents') })
            );

        replaceChildrenSafe(bodyEl, makeEl('div', { class: 'cal-peek-wrap' },
          makeEl('div', { class: 'cal-peek-date-badge' },
            makeEl('div', { class: 'cal-peek-month', text: monthName }),
            makeEl('div', { class: 'cal-peek-day', text: String(dayNum) })
          ),
          makeEl('div', { class: 'cal-peek-info' },
            makeEl('div', { class: 'cal-peek-weekday', text: dayName }),
            makeEl('div', { class: 'cal-peek-subdate', text: `﴿ ${hijri} ﴾` }),
            eventCard
          )
        ));
        liveStatusEl.textContent = tP('calEventsCount', { n: events.length });
        break;
      }

      case 'pomodoro': {
        iconEl.textContent = '⏱️';
        titleEl.textContent = tP('pomoTitle');
        const isBreak = safeData.mode === 'short' || safeData.mode === 'long';
        subEl.textContent = isBreak ? tP('pomoBreakSub') : String(safeData.label || tP('pomoFocusSub'));
        const timeStr = String(safeData.time || '25:00');
        const pct = Math.max(0, Math.min(100, Number(safeData.pct) || 0));
        tagTextEl.textContent = isBreak ? tP('pomoBreak') : tP('pomoFocus');

        const circum = 188.5;
        const strokeOffset = Math.max(0, Math.min(circum, circum - (pct / 100) * circum));
        const isRunning = safeData.status === 'running';
        const statusText = isRunning ? tP('pomoRunning') : tP('pomoReady');
        const statusIcon = isBreak ? '☕' : (isRunning ? '🔥' : '⏳');
        const currentCycle = (Number(safeData.cycle) || 0) % 4;

        const svg = makeSvgEl('svg', { class: 'pomo-ring-svg', viewBox: '0 0 72 72' });
        svg.append(makeSvgEl('circle', { class: 'pomo-ring-bg', cx: 36, cy: 36, r: 30 }));
        svg.append(makeSvgEl('circle', { class: 'pomo-ring-fg', cx: 36, cy: 36, r: 30, style: `stroke-dashoffset: ${strokeOffset};` }));

        const dotsRow = makeEl('div', { class: 'pomo-dots-row' },
          [0, 1, 2, 3].map((i) => makeEl('div', { class: `pomo-cycle-dot ${i <= currentCycle ? 'active' : ''}` })),
          makeEl('span', { class: 'pomo-cycle-label', text: tP('pomoCycle', { current: currentCycle + 1, total: 4 }) })
        );

        replaceChildrenSafe(bodyEl, makeEl('div', { class: 'pomo-peek-wrap' },
          makeEl('div', { class: 'pomo-peek-ring-box' }, svg, makeEl('div', { class: 'pomo-ring-center' }, makeEl('span', { text: statusIcon }))),
          makeEl('div', { class: 'pomo-peek-details' },
            makeEl('div', { class: 'pomo-time-huge', text: timeStr }),
            makeEl('div', { class: 'pomo-status-sub', text: statusText }),
            dotsRow
          )
        ));
        liveStatusEl.textContent = tP('pomoSessions', { n: Number(safeData.todaySessions) || 0 });
        break;
      }

      case 'habits': {
        iconEl.textContent = '🔥';
        titleEl.textContent = tP('habitsTitle');
        const pct = Math.max(0, Math.min(100, Number(safeData.pct) || 0));
        const done = Number(safeData.doneCount) || 0;
        const total = Number(safeData.totalCount) || 0;
        const streak = Number(safeData.streak) || 0;
        subEl.textContent = tP('habitsSub', { done, total });
        tagTextEl.textContent = tP('habitsStreak', { n: streak });

        const items = Array.isArray(safeData.items) ? safeData.items : [];
        const checklist = makeEl('div', { class: 'peek-checklist' });
        if (items.length > 0) {
          for (const it of items.slice(0, 3)) {
            const label = `${it.icon ? it.icon + ' ' : ''}${it.name || it.title || (isEn ? 'Habit' : 'عادة يومية')}`;
            checklist.append(makeEl('div', { class: 'peek-check-item' },
              makeEl('span', { class: it.done ? 'peek-badge-check' : 'peek-badge-pending', text: it.done ? '✓' : '' }),
              makeEl('span', { style: it.done ? 'text-decoration:line-through; opacity:0.65;' : '', text: label }),
              it.progressText ? makeEl('span', { style: 'font-size:9px; color:var(--accent); margin-inline-start:auto;', text: String(it.progressText) }) : null
            ));
          }
        } else {
          checklist.append(makeEl('div', { style: 'font-size:11px; color:var(--ink-3); text-align:center; padding:6px 0;', text: tP('habitsEmpty') }));
        }

        replaceChildrenSafe(bodyEl,
          makeEl('div', { class: 'stats-peek-header' },
            makeEl('span', {}, tP('habitsTodayScorePrefix'), makeEl('strong', { text: `${pct}%` })),
            makeEl('span', { class: 'stats-streak-pill', text: `🔥 ${tP('habitsStreak', { n: streak })}` })
          ),
          makeEl('div', { class: 'peek-progress-track' }, makeEl('div', { class: 'peek-progress-fill', style: `width: ${pct}%;` })),
          checklist
        );
        liveStatusEl.textContent = tP('habitsStatus', { done, total });
        break;
      }

      case 'todo': {
        iconEl.textContent = '📋';
        titleEl.textContent = tP('todoTitle');
        const tasks = Array.isArray(safeData.tasks) ? safeData.tasks : [];
        const totalCount = safeData.totalCount !== undefined ? Number(safeData.totalCount) || 0 : tasks.length;
        const pendingCount = safeData.pendingCount !== undefined ? Number(safeData.pendingCount) || 0 : tasks.filter((t) => !t.done).length;
        const doneCount = safeData.doneCount !== undefined ? Number(safeData.doneCount) || 0 : (totalCount - pendingCount);
        const pct = Math.max(0, Math.min(100, safeData.pct !== undefined ? Number(safeData.pct) || 0 : (totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0)));

        subEl.textContent = tP('todoSub', { pending: pendingCount, total: totalCount });
        tagTextEl.textContent = tP('todoPendingTag', { pending: pendingCount });

        const checklist = makeEl('div', { class: 'peek-checklist' });
        if (tasks.length > 0) {
          for (const t of tasks.slice(0, 3)) {
            const priorityClass = t.priority === 'high' ? 'peek-priority-high' : (t.priority === 'med' ? 'peek-priority-med' : 'peek-priority-norm');
            const priorityLabel = t.priority === 'high' ? tP('todoUrgent') : (t.priority === 'med' ? tP('todoMed') : tP('todoNormal'));
            checklist.append(makeEl('div', { class: 'peek-check-item' },
              makeEl('span', { class: t.done ? 'peek-badge-check' : 'peek-badge-pending', text: t.done ? '✓' : '' }),
              makeEl('span', { style: t.done ? 'text-decoration:line-through; opacity:0.6;' : '', text: String(t.title || t.text || tP('todoRegistered')) }),
              t.priority ? makeEl('span', { class: `peek-priority-pill ${priorityClass}`, text: priorityLabel }) : null
            ));
          }
        } else {
          checklist.append(makeEl('div', { style: 'font-size:11px; color:var(--ink-3); text-align:center; padding:6px 0;', text: tP('todoEmpty') }));
        }

        replaceChildrenSafe(bodyEl,
          makeEl('div', { class: 'stats-peek-header' },
            makeEl('span', {}, tP('todoRemainingPrefix'), makeEl('strong', { text: `${pendingCount}${tP('todoRemainingSuffix')}` })),
            makeEl('span', { style: 'color:var(--accent); font-weight:700;', text: tP('todoDonePct', { pct }) })
          ),
          makeEl('div', { class: 'peek-progress-track' }, makeEl('div', { class: 'peek-progress-fill', style: `width: ${pct}%;` })),
          checklist
        );
        liveStatusEl.textContent = tP('todoStatus', { done: doneCount, total: totalCount });
        break;
      }

      case 'notes': {
        iconEl.textContent = '📝';
        titleEl.textContent = tP('notesTitle');
        subEl.textContent = tP('notesSub', { n: Number(safeData.count) || 1 });
        tagTextEl.textContent = tP('notesWordCount', { n: Number(safeData.wordCount) || 0 });

        replaceChildrenSafe(bodyEl, makeEl('div', { class: 'notes-peek-wrap' },
          makeEl('div', { class: 'notes-peek-title-bar' },
            makeEl('span', { text: '📌' }),
            makeEl('span', { text: String(safeData.title || tP('notesQuick')) })
          ),
          makeEl('div', { class: 'notes-peek-snippet', text: String(safeData.snippet || tP('notesSnippetDefault')) }),
          makeEl('div', { class: 'notes-peek-meta' },
            makeEl('span', { text: tP('notesLastEdit', { time: String(safeData.updatedAt || tP('emailToday')) }) }),
            makeEl('span', { style: 'color:var(--accent);', text: tP('notesClickEdit') })
          )
        ));
        liveStatusEl.textContent = tP('notesSaved', { n: Number(safeData.count) || 1 });
        break;
      }

      case 'quran': {
        iconEl.textContent = '📖';
        titleEl.textContent = tP('quranTitle');
        const surah = String(safeData.surah || 'سورة الشرح');
        const ayahNum = safeData.ayahNum ? (isEn ? `Ayah ${safeData.ayahNum}` : `الآية ${safeData.ayahNum}`) : '';
        subEl.textContent = `${surah} ${ayahNum}`;
        tagTextEl.textContent = tP('quranAyahTag');

        replaceChildrenSafe(bodyEl, makeEl('div', { class: 'quran-peek-wrap' },
          makeEl('div', { class: 'quran-peek-badge' }, makeEl('span', { text: `﴿ ${surah}${ayahNum ? ' • ' + ayahNum : ''} ﴾` })),
          makeEl('div', { class: 'quran-peek-text', text: `«${String(safeData.text || 'فَإِنَّ مَعَ الْعُسْرِ يُسْرًا • إِنَّ مَعَ الْعُسْرِ يُسْرًا')}»` }),
          makeEl('div', { class: 'quran-peek-foot', text: `💡 ${String(safeData.tafsir || 'الفرج يعقب الشدة واليسر يعقب العسر')}` })
        ));
        liveStatusEl.textContent = surah;
        break;
      }

      case 'email': {
        iconEl.textContent = '✉️';
        titleEl.textContent = tP('emailTitle');
        const unread = Number(safeData.unread) || 0;
        subEl.textContent = unread > 0 ? tP('emailUnreadSub', { n: unread }) : String(safeData.accountEmail || tP('emailCleanSub'));
        tagTextEl.textContent = unread > 0 ? tP('emailNewTag', { n: unread }) : tP('emailCleanTag');

        const recent = Array.isArray(safeData.recent) ? safeData.recent : [];
        const wrap = makeEl('div', { class: 'email-peek-wrap' });
        if (recent.length > 0) {
          for (const m of recent.slice(0, 2)) {
            const fromStr = String(m.from || tP('emailNewSender'));
            wrap.append(makeEl('div', { class: 'email-peek-item' },
              makeEl('div', { class: 'email-avatar', text: fromStr.charAt(0).toUpperCase() || 'M' }),
              makeEl('div', { class: 'email-content' },
                makeEl('div', { class: 'email-peek-sender' },
                  makeEl('span', { text: fromStr }),
                  makeEl('span', { style: 'color:var(--accent); font-size:9px;', text: String(m.date || tP('emailToday')) })
                ),
                makeEl('div', { class: 'email-peek-subject', text: String(m.subject || tP('emailNoSubj')) })
              )
            ));
          }
        } else {
          wrap.append(makeEl('div', { style: 'font-size:11px; color:var(--ink-3); text-align:center; padding:12px 0;', text: tP('emailCleanEmpty') }));
        }
        replaceChildrenSafe(bodyEl, wrap);
        liveStatusEl.textContent = unread > 0 ? tP('emailUnreadStatus', { n: unread }) : tP('emailCleanStatus');
        break;
      }

      case 'photo': {
        iconEl.textContent = '🖼️';
        titleEl.textContent = tP('photoTitle');
        subEl.textContent = safeData.hasPhoto ? tP('photoActiveSub') : tP('photoEmptySub');
        tagTextEl.textContent = tP('photoTag');

        const frame = makeEl('div', { class: 'photo-peek-frame' });
        if (isSafeImgSrc(safeData.path)) {
          frame.append(makeEl('img', { src: safeData.path, alt: 'Photo' }));
        } else {
          frame.textContent = '🖼️';
        }
        replaceChildrenSafe(bodyEl, makeEl('div', { class: 'photo-peek-wrap' },
          frame,
          makeEl('div', { class: 'photo-peek-info' },
            makeEl('div', { class: 'photo-peek-title', text: String(safeData.caption || tP('photoDefaultCaption')) }),
            makeEl('div', { class: 'photo-peek-sub', text: tP('photoSubTip') })
          )
        ));
        liveStatusEl.textContent = tP('photoStatus');
        break;
      }

      case 'folder': {
        iconEl.textContent = '📁';
        titleEl.textContent = String(safeData.title || tP('folderTitle'));
        const widgets = Array.isArray(safeData.widgets) ? safeData.widgets : [];
        const count = safeData.count !== undefined ? Number(safeData.count) || 0 : widgets.length;
        subEl.textContent = tP('folderSub', { n: count });
        tagTextEl.textContent = tP('folderTag', { n: count });

        const grid = makeEl('div', { class: 'folder-peek-grid' });
        if (widgets.length > 0) {
          for (const w of widgets.slice(0, 6)) {
            grid.append(makeEl('div', { class: 'folder-item-pill' },
              makeEl('span', { text: String(w.icon || '✨') }),
              makeEl('span', { text: String(w.name || w.id || '') })
            ));
          }
        } else {
          grid.append(makeEl('div', { style: 'font-size:11px; color:var(--ink-3); text-align:center; padding:8px 0; width:100%;', text: tP('folderTip') }));
        }
        replaceChildrenSafe(bodyEl, makeEl('div', { class: 'folder-peek-wrap' },
          makeEl('div', { style: 'font-size:10.5px; font-weight:700; color:var(--ink-2);', text: tP('folderContents') }),
          grid
        ));
        liveStatusEl.textContent = tP('folderStatus');
        break;
      }

      default: {
        iconEl.textContent = '✨';
        titleEl.textContent = tP('defaultTitle');
        subEl.textContent = tP('defaultSub');
        tagTextEl.textContent = tP('defaultTag');
        replaceChildrenSafe(bodyEl, makeEl('div', { style: 'text-align:center; padding:14px 0;' },
          makeEl('div', { style: 'font-size:13px; font-weight:700; color:var(--ink);', text: tP('defaultBodyTitle') }),
          makeEl('div', { style: 'font-size:10.5px; color:var(--ink-3); margin-top:4px;', text: tP('defaultBodySub') })
        ));
        liveStatusEl.textContent = tP('defaultStatus');
      }
    }
  }
})();
