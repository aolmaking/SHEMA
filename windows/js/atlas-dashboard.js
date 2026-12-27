'use strict';
/* Lazy-loaded Living Atlas dashboard module (extracted from habits-dashboard.js in P6.3). */
window.AtlasDashboard = {
  create(deps) {
    const { $, $$, state, switchTab, el, icon, t, lang, digits } = deps;
    let atlasState = null;

  /* ==================================================================== *
   * 8. THE LIVING ATLAS (أطلس العوالم الحيّة) RENDERING
   * ==================================================================== */

  
  /* ==================================================================== *
   * THE LIVING ATLAS VERSION 2: MASTER ROGUELIKE & RPG ENGINE LOGIC
   * ==================================================================== */

  // 1. Spore Canvas Animation
  let _sporeAnimationId = null;
  function initAtlasSporeCanvas() {
    const canvas = document.getElementById('atlasSporeCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (_sporeAnimationId) {
      cancelAnimationFrame(_sporeAnimationId);
      _sporeAnimationId = null;
    }

    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width || 900;
    canvas.height = rect.height || 340;

    const count = 35;
    const particles = [];
    for (let i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        radius: Math.random() * 2.4 + 1.2,
        alpha: Math.random() * 0.6 + 0.35,
        speedY: -(Math.random() * 0.45 + 0.2),
        speedX: (Math.random() - 0.5) * 0.3,
        hue: Math.random() > 0.4 ? '56, 189, 248' : '251, 191, 36',
        osc: Math.random() * Math.PI * 2,
        oscSpeed: Math.random() * 0.025 + 0.015,
      });
    }

    function renderSpores() {
      if (document.hidden || !document.getElementById('pane-atlas')?.classList.contains('active')) {
        _sporeAnimationId = null;
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.osc += p.oscSpeed;
        p.y += p.speedY;
        p.x += Math.sin(p.osc) * 0.45 + p.speedX;

        if (p.y < -10) {
          p.y = canvas.height + 10;
          p.x = Math.random() * canvas.width;
        }
        if (p.x < -10) p.x = canvas.width + 10;
        if (p.x > canvas.width + 10) p.x = -10;

        const pulseAlpha = Math.max(0.1, p.alpha + Math.sin(p.osc * 2) * 0.25);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.hue}, ${pulseAlpha})`;
        ctx.shadowBlur = 8;
        ctx.shadowColor = `rgba(${p.hue}, 0.8)`;
        ctx.fill();
      }
      _sporeAnimationId = requestAnimationFrame(renderSpores);
    }
    renderSpores();
  }


  /* ==================================================================== *
   * THE LIVING ATLAS V2: RETRO RPG AUDIO & GAME MODAL SYSTEMS
   * ==================================================================== */

  let _atlasAudioCtx = null;
  function getAtlasAudioCtx() {
    if (!_atlasAudioCtx && typeof window !== 'undefined') {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        _atlasAudioCtx = new AudioContextClass();
      }
    }
    return _atlasAudioCtx;
  }

  function playAtlasSound(type) {
    try {
      const ctx = getAtlasAudioCtx();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume();
      const now = ctx.currentTime;

      if (type === 'strike') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(80, now + 0.16);
        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.16);
        osc.start(now);
        osc.stop(now + 0.16);
      } else if (type === 'card' || type === 'draw') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(520, now);
        osc.frequency.exponentialRampToValueAtTime(780, now + 0.1);
        gain.gain.setValueAtTime(0.18, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
        osc.start(now);
        osc.stop(now + 0.1);
      } else if (type === 'gold' || type === 'coin') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(988, now);
        osc.frequency.setValueAtTime(1318, now + 0.08);
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.24);
        osc.start(now);
        osc.stop(now + 0.24);
      } else if (type === 'chest' || type === 'level_up') {
        [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq, now + i * 0.07);
          gain.gain.setValueAtTime(0.2, now + i * 0.07);
          gain.gain.exponentialRampToValueAtTime(0.01, now + i * 0.07 + 0.22);
          osc.start(now + i * 0.07);
          osc.stop(now + i * 0.07 + 0.22);
        });
      }
    } catch (_) {}
  }

  // Global Realm Subview Switching Function
  function switchAtlasView(targetView) {
    if (!targetView) return;
    const subviews = [
      { id: 'atlasSubViewMap', view: 'map' },
      { id: 'atlasSubViewTrials', view: 'trials' },
      { id: 'atlasSubViewSkills', view: 'skills' },
      { id: 'atlasSubViewWorkshop', view: 'workshop' },
      { id: 'atlasSubViewBazaar', view: 'bazaar' },
      { id: 'atlasSubViewChronicles', view: 'chronicles' },
      { id: 'atlasSubViewMiro', view: 'miro' },
      { id: 'atlasSubViewGallery', view: 'gallery' },
    ];

    document.querySelectorAll('.atlas-subnav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.atlasView === targetView);
    });

    subviews.forEach(s => {
      const el = document.getElementById(s.id);
      if (el) {
        el.style.display = (s.view === targetView) ? 'block' : 'none';
      }
    });

    const pane = document.getElementById('pane-atlas');
    if (pane) pane.scrollTop = 0;

    // Trigger fresh rendering
    if (targetView === 'gallery') {
      try { renderAtlasGallery(); } catch (_) {}
    } else if (targetView === 'trials') {
      try { renderAtlasTacticalStage(window._lastAtlasState, state.habits); } catch (_) {}
    }

    try { playAtlasSound('card'); } catch (_) {}
  }

  // RPG 15-Slot Inventory Modal Items & Inspection
  const ATLAS_INVENTORY_ITEMS = [
    { id: 'inv_1', name: 'سيف الخطوة الأولى (Hero Blade)', icon: '🗡️', type: 'سلاح', stat: '+2 إرادة', desc: 'سيف صقيل من حديد الملاذ العتيق يمنح عزيمة الخطوات الأولى ودحر التردد.' },
    { id: 'inv_2', name: 'درع الصمود الخشبي (Wooden Bulwark)', icon: '🛡️', type: 'درع', stat: '+3 حصانة', desc: 'منحوت من خشب غابات الهمس يصد رياح التردد والتكاسل ويحمي السلسلة.' },
    { id: 'inv_3', name: 'عباءة الغابة والترحال (Wanderer Cloak)', icon: '🧥', type: 'رداء', stat: '+5% تجدد', desc: 'نسيج أخضر منيع يقي من تقلبات المزاج ويمنح تجدداً حيوياً مستمراً.' },
    { id: 'inv_4', name: 'خاتم السكينة الذهبي (Ring of Serenity)', icon: '💍', type: 'خاتم', stat: '+10% ذهب', desc: 'خاتم مبارك يعزز الهدوء الداخلي ويضاعف ذهب الملاذ عند إتمام العادات.' },
    { id: 'inv_5', name: 'حذاء المسير المستمر (Boots of Persistence)', icon: '👢', type: 'حذاء', stat: '+1 سرعة', desc: 'حذاء جلدي متين يعينك على استكمال المسير اليومي دون انقطاع.' },
    { id: 'inv_6', name: 'قارورة إكسير النشاط (Elixir of Vitality)', icon: '🧪', type: 'جرعة', stat: '+15 HP', desc: 'جرعة أعشاب طبيعية تنعش البدن وتعيد شحن طاقة الحيوية والنشاط.' },
    { id: 'inv_7', name: 'مخطوطة خرائط النسيج (Weave Scroll)', icon: '📜', type: 'أثر', stat: 'كشف الأسرار', desc: 'مخطوطة أثرية تدل على معالم الأقاليم والشظايا الخفية في الخريطة.' },
    { id: 'inv_8', name: 'بلورة الطاقة المضيئة (Energy Shard)', icon: '💎', type: 'جوهرة', stat: '+1 نقطة تركيز', desc: 'جوهرة سماوية تشع بنور الانضباط تمنح نقطة تركيز إضافية في رقعة اليوم.' },
    { id: 'inv_9', name: 'مفتاح خزائن الأطلس (Atlas Key)', icon: '🗝️', type: 'مفتاح', stat: 'فتح الصناديق', desc: 'مفتاح نحاسي عتيق يفتح الصناديق والمحاريب المغلقة في عالم الأطلس.' },
    { id: 'inv_10', name: 'صرة ذهب الملاذ (Haven Gold Pouch)', icon: '💰', type: 'عملة', stat: 'مدخرات الملاذ', desc: 'تحفظ مدخراتك المكتسبة من إنجازاتك الصادقة لترميم مرافق الملاذ.' },
    { id: 'inv_11', name: 'جمرة الموقد الأبدية (Hearth Ember)', icon: '🪵', type: 'أثر', stat: '+10% ثبات', desc: 'جمرة دافئة من موقد الملاذ الأول تبعث الأمل والألفة وتشجع على البداية.' },
    { id: 'inv_12', name: 'فطر البصيرة الغابي (Insight Shroom)', icon: '🍄', type: 'عشب', stat: 'صفاء ذهني', desc: 'فطر نادر ينمو قرب أطلال الصرح يوقظ الانتباه الصافي والتركيز الهادئ.' },
    { id: 'inv_13', name: 'تميمة حجر كيدو (Kedo Stone Amulet)', icon: '🪨', type: 'تميمة', stat: 'بركة الحجارة', desc: 'حجر مقدس ينبض بالحياة متصل بعفاريت الحجارة الـ 16 الحارسة للملاذ.' },
    { id: 'inv_14', name: 'ريشة الصقر الملكي (Pip Feather)', icon: '🪶', type: 'تذكار', stat: 'شجاعة الإقدام', desc: 'هدية من الفارس الصغير بيب تمنح شجاعة الإقدام في اللحظات الحرجة.' },
    { id: 'inv_15', name: 'قنديل النور الهادئ (Lantern of Tranquility)', icon: '🪔', type: 'قنديل', stat: 'طرد الشتات', desc: 'يبدد ظلمات القلق والشتات وينير دروب المساء الهادئة قبل النوم.' }
  ];

  
  // ── THE LIVING ATLAS: CHARACTER CUSTOMIZER SYSTEM ──
  const ATLAS_CHARACTER_ARCHETYPES = [
    {
      id: 'wayfinder_pilgrim',
      file: '06_the_wayfinder_pilgrim_journey.jpg',
      titleAr: 'سالك الدرب الأخضر',
      titleEn: 'Verdant Wayfinder',
      descAr: 'رحالة العوالم القديمة بعصا البلورة وعباءة الغابة، خطوته تبدد الضباب.',
      descEn: 'Pilgrim of ancient realms with glowing staff and forest cloak.'
    },
    {
      id: 'bulwark_knight',
      file: '31_isometric_grid_world_wayfinder_pedestal.jpg',
      titleAr: 'فارس الصخر والملاذ',
      titleEn: 'Stone Bulwark Knight',
      descAr: 'حارس صامد بدرع صخري عتيق وسيف الإرادة، يثبت في وجه العواصف.',
      descEn: 'Resolute guardian with stone shield and blade of willpower.'
    },
    {
      id: 'sir_pip',
      file: '29_bird_knight_with_greatsword_companion.jpg',
      titleAr: 'الفارس بيب الجسور',
      titleEn: 'Sir Pip Avian Knight',
      descAr: 'فارس طائر صغير بحجمه عظيم بعزيمته، يحمل سيفاً يفوق قامته.',
      descEn: 'Small avian knight wielding a greatsword with fearless resolve.'
    },
    {
      id: 'starlight_scholar',
      file: '07_cartographer_study_haven_library.jpg',
      titleAr: 'عالم ضياء النجوم',
      titleEn: 'Starlight Scholar',
      descAr: 'حكيم المخطوطات والأسطرلاب الفلكي، يحلل العادات ويفك شفرات الأنماط.',
      descEn: 'Sage of ancient scrolls and astrolabes, deciphering habits.'
    },
    {
      id: 'sage_toad',
      file: '21_woodland_sage_toad_turnaround_sheet.jpg',
      titleAr: 'حكيم الغابة الضفدع',
      titleEn: 'Woodland Sage Toad',
      descAr: 'الشيخ الحكيم بالقبعة القرمزية والغليون الخشبي، يعلمك الأناة والهدوء.',
      descEn: 'Wise woodland elder with red hood and pipe, teaching serenity.'
    },
    {
      id: 'miro_shifter',
      file: '27_miro_shadow_spirit_poses_character_sheet.jpg',
      titleAr: 'شبح ضياء الظل',
      titleEn: 'Miro Starlight Shifter',
      descAr: 'كائن نوراني يتحول بخفة بين أطياف النور والظل، متقبلاً كل العثرات.',
      descEn: 'Luminous spirit shifting gracefully between starlight and shadow.'
    }
  ];

  const ATLAS_MANTLE_COLORS = [
    { id: 'forest', nameAr: 'الغابة الزمردية', nameEn: 'Verdant Forest', hex: '#10b981', glow: 'rgba(16, 185, 129, 0.6)' },
    { id: 'azure', nameAr: 'الأزرق السماوي', nameEn: 'Celestial Azure', hex: '#0ea5e9', glow: 'rgba(14, 165, 233, 0.6)' },
    { id: 'amber', nameAr: 'الذهبي الوهاج', nameEn: 'Radiant Amber', hex: '#f59e0b', glow: 'rgba(245, 158, 11, 0.6)' },
    { id: 'crimson', nameAr: 'القرمزي الملكي', nameEn: 'Royal Crimson', hex: '#f43f5e', glow: 'rgba(244, 63, 94, 0.6)' },
    { id: 'violet', nameAr: 'البنفسجي النجمي', nameEn: 'Astral Violet', hex: '#8b5cf6', glow: 'rgba(139, 92, 246, 0.6)' },
    { id: 'slate', nameAr: 'الحجري العتيق', nameEn: 'Ancient Slate', hex: '#64748b', glow: 'rgba(100, 116, 139, 0.6)' }
  ];

  const ATLAS_WAYFINDER_TITLES = [
    { ar: 'غارس الخطوة الأولى', en: 'Planter of the First Step' },
    { ar: 'سالك البدايات', en: 'The Dawn Wayfinder' },
    { ar: 'حارس الملاذ الحي', en: 'Haven Sentinel' },
    { ar: 'مستكشف الآثار العتيقة', en: 'Relic Seeker' },
    { ar: 'رائد الخطوات الثابتة', en: 'Steady Vanguard' },
    { ar: 'نساج النور والحكمة', en: 'Light Weaver' },
    { ar: 'سيد الإرادة والهدوء', en: 'Master of Serene Will' }
  ];

  function getSavedWayfinderAvatar() {
    try {
      const raw = localStorage.getItem('atlas_wayfinder_avatar');
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {
      archetypeId: 'wayfinder_pilgrim',
      mantleId: 'forest',
      title: 'غارس الخطوة الأولى'
    };
  }

  function saveWayfinderAvatar(data) {
    try {
      localStorage.setItem('atlas_wayfinder_avatar', JSON.stringify(data));
    } catch (_) {}
  }

  function applyWayfinderAvatarVisuals(avatar, isEn = false) {
    const arch = ATLAS_CHARACTER_ARCHETYPES.find(a => a.id === avatar.archetypeId) || ATLAS_CHARACTER_ARCHETYPES[0];
    const mantle = ATLAS_MANTLE_COLORS.find(m => m.id === avatar.mantleId) || ATLAS_MANTLE_COLORS[0];

    const heroImg = document.getElementById('atlasHeroSpriteArt');
    if (heroImg) heroImg.src = `../assets/brand/living-atlas/${arch.file}`;

    const tacticalImg = document.getElementById('atlasTacticalHeroImg');
    if (tacticalImg) tacticalImg.src = `../assets/brand/living-atlas/${arch.file}`;

    const badge = document.getElementById('atlasHeroMantleBadge');
    if (badge) {
      badge.style.backgroundColor = mantle.hex;
      badge.style.boxShadow = `0 0 10px ${mantle.hex}`;
      badge.title = isEn ? mantle.nameEn : mantle.nameAr;
    }

    const halo = document.getElementById('atlasWayfinderHalo');
    if (halo) {
      halo.style.boxShadow = `0 0 35px ${mantle.glow}`;
    }

    if (avatar.title) {
      const titleEl = document.getElementById('atlasWayfinderTitle');
      if (titleEl) titleEl.textContent = avatar.title;
    }
  }

  function initAtlasCharacterCustomizer(wf = {}, isEn = false) {
    const customizerModal = document.getElementById('atlasCharacterCustomizerModal');
    const closeBtn = document.getElementById('atlasCustomizerCloseBtn');
    const cancelBtn = document.getElementById('atlasCustomizerCancelBtn');
    const saveBtn = document.getElementById('atlasCustomizerSaveBtn');
    const grid = document.getElementById('atlasArchetypesGrid');
    const mantlePalette = document.getElementById('atlasMantlePalette');
    const titleSelect = document.getElementById('atlasCustomizerTitleSelect');

    const openTriggers = [
      document.getElementById('atlasCustomizeHeroBtn'),
      document.getElementById('atlasCustomHeroPill'),
      document.getElementById('atlasWayfinderAvatarBox')
    ];

    let currentAvatar = getSavedWayfinderAvatar();
    applyWayfinderAvatarVisuals(currentAvatar, isEn);

    let tempArchetype = currentAvatar.archetypeId;
    let tempMantle = currentAvatar.mantleId;
    let tempTitle = currentAvatar.title;

    function renderCustomizerUI() {
      // 1. Archetype Cards
      if (grid) {
        grid.innerHTML = '';
        ATLAS_CHARACTER_ARCHETYPES.forEach(arch => {
          const card = document.createElement('div');
          card.className = 'archetype-card' + (arch.id === tempArchetype ? ' selected' : '');
          card.innerHTML = `
            <span class="arch-check">✓</span>
            <img class="arch-thumb" src="../assets/brand/living-atlas/${arch.file}" alt="${isEn ? arch.titleEn : arch.titleAr}">
            <div class="arch-title">${isEn ? arch.titleEn : arch.titleAr}</div>
            <div class="arch-desc">${isEn ? arch.descEn : arch.descAr}</div>
          `;
          card.onclick = () => {
            tempArchetype = arch.id;
            grid.querySelectorAll('.archetype-card').forEach(c => c.classList.remove('selected'));
            card.classList.add('selected');
            try { playAtlasSound('card'); } catch (_) {}
          };
          grid.appendChild(card);
        });
      }

      // 2. Mantle Palette Chips
      if (mantlePalette) {
        mantlePalette.innerHTML = '';
        ATLAS_MANTLE_COLORS.forEach(m => {
          const chip = document.createElement('div');
          chip.className = 'mantle-color-chip' + (m.id === tempMantle ? ' selected' : '');
          chip.style.backgroundColor = m.hex;
          chip.title = isEn ? m.nameEn : m.nameAr;
          chip.onclick = () => {
            tempMantle = m.id;
            mantlePalette.querySelectorAll('.mantle-color-chip').forEach(c => c.classList.remove('selected'));
            chip.classList.add('selected');
            try { playAtlasSound('card'); } catch (_) {}
          };
          mantlePalette.appendChild(chip);
        });
      }

      // 3. Title Options
      if (titleSelect) {
        titleSelect.innerHTML = '';
        ATLAS_WAYFINDER_TITLES.forEach(tItem => {
          const opt = document.createElement('option');
          opt.value = isEn ? tItem.en : tItem.ar;
          opt.textContent = isEn ? tItem.en : tItem.ar;
          if (opt.value === tempTitle) opt.selected = true;
          titleSelect.appendChild(opt);
        });
      }
    }

    const openCustomizer = () => {
      currentAvatar = getSavedWayfinderAvatar();
      tempArchetype = currentAvatar.archetypeId;
      tempMantle = currentAvatar.mantleId;
      tempTitle = currentAvatar.title;
      renderCustomizerUI();
      if (customizerModal) customizerModal.hidden = false;
      try { playAtlasSound('card'); } catch (_) {}
    };

    openTriggers.forEach(btn => {
      if (btn) btn.onclick = (e) => {
        e.stopPropagation();
        openCustomizer();
      };
    });

    if (closeBtn && customizerModal) closeBtn.onclick = () => { customizerModal.hidden = true; };
    if (cancelBtn && customizerModal) cancelBtn.onclick = () => { customizerModal.hidden = true; };

    if (saveBtn && customizerModal) {
      saveBtn.onclick = () => {
        const chosenTitle = titleSelect ? titleSelect.value : tempTitle;
        const newAvatar = {
          archetypeId: tempArchetype,
          mantleId: tempMantle,
          title: chosenTitle
        };
        saveWayfinderAvatar(newAvatar);
        applyWayfinderAvatarVisuals(newAvatar, isEn);
        customizerModal.hidden = true;
        try { playAtlasSound('level_up'); } catch (_) {}

        // Add log entry
        const logEntries = document.getElementById('atlasJourneyLogEntries');
        if (logEntries) {
          const entry = document.createElement('div');
          entry.className = 'log-entry sys';
          entry.innerHTML = isEn
            ? '🎨 <strong>Hero Customized:</strong> New archetype and mantle applied.'
            : '🎨 <strong>تخصيص البطل:</strong> تم اعتماد المظهر الجديد والوشاح بنجاح.';
          logEntries.prepend(entry);
        }
      };
    }
  }

  function initAtlasGameModals() {
    // 1. Inventory Modal Wiring
    const invModal = document.getElementById('atlasInventoryModal');
    const invCloseBtn = document.getElementById('atlasInventoryCloseBtn');
    const invDoneBtn = document.getElementById('atlasInventoryDoneBtn');
    const invGrid = document.getElementById('atlasModalInventoryGrid');
    const inspectTitle = document.getElementById('atlasInspectTitle');
    const inspectDesc = document.getElementById('atlasInspectDesc');

    if (invCloseBtn && invModal) invCloseBtn.onclick = () => { invModal.hidden = true; };
    if (invDoneBtn && invModal) invDoneBtn.onclick = () => { invModal.hidden = true; };

    if (invGrid) {
      invGrid.innerHTML = '';
      ATLAS_INVENTORY_ITEMS.forEach((item, idx) => {
        const slot = document.createElement('div');
        slot.className = 'inv-slot-modal' + (idx === 0 ? ' selected' : '');
        slot.innerHTML = `
          <span class="slot-item-icon">${item.icon}</span>
          <span class="slot-item-name">${item.name.split(' ')[0]}</span>
          <span class="slot-item-stat">${item.stat}</span>
        `;
        slot.onclick = () => {
          invGrid.querySelectorAll('.inv-slot-modal').forEach(s => s.classList.remove('selected'));
          slot.classList.add('selected');
          if (inspectTitle) inspectTitle.innerHTML = `${item.icon} <strong>${item.name}</strong> <span class="badge-type">[${item.type}]</span>`;
          if (inspectDesc) inspectDesc.innerHTML = `<p>${item.desc}</p><div class="item-stat-row">⚡ الأثر الميكانيكي: <strong>${item.stat}</strong></div>`;
          try { playAtlasSound('card'); } catch (_) {}
        };
        invGrid.appendChild(slot);
      });
    }

    // 2. Treasure Chest Modal Wiring
    const chestModal = document.getElementById('atlasTreasureChestModal');
    const chestCloseBtn = document.getElementById('atlasChestCloseBtn');
    const chestLeaveBtn = document.getElementById('atlasChestLeaveBtn');
    const chestOpenBtn = document.getElementById('atlasChestOpenBtn');
    const chestReveal = document.getElementById('atlasChestRewardReveal');

    if (chestCloseBtn && chestModal) chestCloseBtn.onclick = () => { chestModal.hidden = true; };
    if (chestLeaveBtn && chestModal) chestLeaveBtn.onclick = () => { chestModal.hidden = true; };

    if (chestOpenBtn && chestModal) {
      chestOpenBtn.onclick = () => {
        chestOpenBtn.disabled = true;
        chestOpenBtn.textContent = '✨ تم الفتح بنجاح!';
        if (chestReveal) chestReveal.style.display = 'block';
        try { playAtlasSound('chest'); } catch (_) {}

        // Add 25 Haven Gold to HUD
        const goldEl = document.getElementById('atlasHudGoldVal');
        if (goldEl) {
          const cur = parseInt(goldEl.textContent, 10) || 0;
          goldEl.textContent = cur + 25;
        }

        // Add log entry
        const logEntries = document.getElementById('atlasJourneyLogEntries');
        if (logEntries) {
          const entry = document.createElement('div');
          entry.className = 'log-entry rew';
          entry.innerHTML = '🎁 <strong>فتح كنز:</strong> نلت 25 ذهب ملاذ وبلورة طاقة نقية!';
          logEntries.prepend(entry);
        }

        setTimeout(() => {
          chestModal.hidden = true;
          chestOpenBtn.disabled = false;
          chestOpenBtn.textContent = (state.language === 'en') ? '✨ Open Chest' : '✨ فتح الصندوق';
          if (chestReveal) chestReveal.style.display = 'none';
        }, 2200);
      };
    }

    // 3. Level Up Draft Modal Wiring
    const levelModal = document.getElementById('atlasLevelUpModal');
    const levelCloseBtn = document.getElementById('atlasLevelUpCloseBtn');
    const levelSkipBtn = document.getElementById('atlasLevelUpSkipBtn');
    const levelDraftGrid = document.getElementById('atlasLevelUpCardsDraft');

    if (levelCloseBtn && levelModal) levelCloseBtn.onclick = () => { levelModal.hidden = true; };
    if (levelSkipBtn && levelModal) levelSkipBtn.onclick = () => { levelModal.hidden = true; };

    const isEnDraft = (state.language === 'en');
    const draftOptions = [
      { id: 'c_bash', name: isEnDraft ? 'Bash Strike' : 'ضربة السحق', archetype: 'strike', cost: '2⚡', icon: '🔨', effect: isEnDraft ? 'Complete two steps with +2 Shield' : 'إنجاز خطوتين متتاليتين مع +2 حصانة', rewards: '+20 XP | +8 ذهب' },
      { id: 'c_pommel', name: isEnDraft ? 'Pommel Strike' : 'طعنة الاستمرار', archetype: 'strike', cost: '1⚡', icon: '🗡️', effect: isEnDraft ? 'Quick resolve + draw focus card' : 'إنجاز سريع وسحب بطاقة تركيز إضافية', rewards: '+15 XP | +5 ذهب' },
      { id: 'c_shrug', name: isEnDraft ? 'Shrug It Off' : 'درع التماسك', archetype: 'defend', cost: '1⚡', icon: '🛡️', effect: isEnDraft ? 'Gain 8 shield and dismiss guilt' : 'كسب 8 حصانة درع وصرف أي شعور بالذنب', rewards: '+12 XP | +4 ذهب' }
    ];

    if (levelDraftGrid) {
      levelDraftGrid.innerHTML = '';
      draftOptions.forEach(opt => {
        const dCard = document.createElement('div');
        dCard.className = 'action-card draft-card';
        dCard.innerHTML = `
          <div class="card-wax-seal"></div>
          <span class="card-energy-badge">${opt.cost}</span>
          <span class="card-archetype-tag ${opt.archetype}">${opt.archetype}</span>
          <div class="card-art-box"><span class="card-art-symbol">${opt.icon}</span></div>
          <div class="card-body">
            <div class="card-habit-title">${opt.name}</div>
            <div class="card-habit-meta">${opt.effect}</div>
          </div>
          <div class="card-rewards-line"><span>${opt.rewards}</span></div>
          <button type="button" class="btn-card-execute">✨ اختيار البطاقة</button>
        `;
        dCard.querySelector('.btn-card-execute').onclick = () => {
          try { playAtlasSound('level_up'); } catch (_) {}
          const logEntries = document.getElementById('atlasJourneyLogEntries');
          if (logEntries) {
            const entry = document.createElement('div');
            entry.className = 'log-entry sys';
            entry.innerHTML = `⭐ <strong>ارتقاء بالرتبة:</strong> ضممت ${opt.name} إلى يد أفعالك التكتيكية!`;
            logEntries.prepend(entry);
          }
          levelModal.hidden = true;
        };
        levelDraftGrid.appendChild(dCard);
      });
    }
  }

  // 14-Button Utility Belt Wiring (Matching Image 7)
  function initAtlasUtilityBelt() {
    const invBtn = document.getElementById('atlasUtilInvBtn');
    if (invBtn) invBtn.onclick = () => {
      const modal = document.getElementById('atlasInventoryModal');
      if (modal) modal.hidden = false;
      try { playAtlasSound('card'); } catch (_) {}
    };

    const chestBtn = document.getElementById('atlasUtilChestBtn');
    if (chestBtn) chestBtn.onclick = () => {
      const modal = document.getElementById('atlasTreasureChestModal');
      if (modal) modal.hidden = false;
      try { playAtlasSound('card'); } catch (_) {}
    };

    const levelBtn = document.getElementById('atlasUtilLevelBtn');
    if (levelBtn) levelBtn.onclick = () => {
      const modal = document.getElementById('atlasLevelUpModal');
      if (modal) modal.hidden = false;
      try { playAtlasSound('card'); } catch (_) {}
    };

    const shopBtn = document.getElementById('atlasUtilShopBtn');
    if (shopBtn) shopBtn.onclick = () => switchAtlasView('bazaar');

    const mapBtn = document.getElementById('atlasUtilMapBtn');
    if (mapBtn) mapBtn.onclick = () => switchAtlasView('map');

    const combatBtn = document.getElementById('atlasUtilCombatBtn');
    if (combatBtn) combatBtn.onclick = () => switchAtlasView('trials');

    const tomeBtn = document.getElementById('atlasUtilTomeBtn');
    if (tomeBtn) tomeBtn.onclick = () => switchAtlasView('chronicles');

    const astrolabeBtn = document.getElementById('atlasUtilAstrolabeBtn');
    if (astrolabeBtn) astrolabeBtn.onclick = () => switchAtlasView('skills');

    const forgeBtn = document.getElementById('atlasUtilForgeBtn');
    if (forgeBtn) forgeBtn.onclick = () => switchAtlasView('workshop');

    const miroBtn = document.getElementById('atlasUtilMiroBtn');
    if (miroBtn) miroBtn.onclick = () => switchAtlasView('miro');

    const galleryBtn = document.getElementById('atlasUtilGalleryBtn');
    if (galleryBtn) galleryBtn.onclick = () => switchAtlasView('gallery');
  }

  // 2. Render Top RPG Game HUD
  function renderAtlasGameHud(atlasState, habits = []) {
    try {
      const goldValEl = $('#atlasHudGoldVal');
      const gold = atlasState?.currencies?.havenGold ?? atlasState?.wayfinder?.havenGold ?? 0;
      if (goldValEl) goldValEl.textContent = gold;

      const floorEl = $('#atlasHudFloorText');
      const wfLevel = atlasState?.wayfinder?.level || 1;
      if (floorEl) {
        floorEl.textContent = (state.language === 'en') ? `Haven Floor ${wfLevel}` : (wfLevel === 1 ? 'الملاذ الأول' : `الملاذ ${wfLevel}`);
      }

      const dToday = (typeof todayStr === 'function' ? todayStr() : formatLocalDate(new Date()));
      const activeHabits = (habits || []).filter(h => !h.archived);
      let completedCount = 0;
      const todayLogs = state.logs?.[dToday]?.habits || {};
      activeHabits.forEach(h => {
        const log = todayLogs[h.id];
        if (log && (log.status === 'done' || log.status === 'skip' || log.status === 'partial')) {
          completedCount++;
        }
      });

      const totalCount = activeHabits.length || 1;
      const completionPct = Math.round((completedCount / totalCount) * 100);

      const hpFillEl = $('#atlasHudHpFill');
      const hpTextEl = $('#atlasHudHpText');
      const hpVal = Math.max(20, Math.min(50, 20 + Math.round(completionPct * 0.3)));
      if (hpFillEl) hpFillEl.style.width = `${(hpVal / 50) * 100}%`;
      if (hpTextEl) hpTextEl.textContent = `${hpVal} / 50`;

      const statHpEl = $('#atlasStatHp');
      if (statHpEl) statHpEl.textContent = `${hpVal}/50`;

      const heroLevelEl = $('#atlasHeroLevelTag');
      if (heroLevelEl) heroLevelEl.textContent = (state.language === 'en') ? `Lv. ${wfLevel}` : `المستوى ${wfLevel}`;

      const statWillEl = $('#atlasStatWill');
      if (statWillEl) statWillEl.textContent = (state.language === 'en') ? `${6 + wfLevel * 2} ATK` : `${6 + wfLevel * 2} هجوم`;

      const statShieldEl = $('#atlasStatShield');
      if (statShieldEl) statShieldEl.textContent = (state.language === 'en') ? `${completedCount * 3} Block` : `${completedCount * 3} درع`;
    } catch (err) {
      console.warn('[Atlas] Error in renderAtlasGameHud:', err);
    }
  }

  // 3. Render Tactical Action Cards Deck & Journey Route
  function renderAtlasTacticalStage(atlasState, habits = []) {
    try {
      const deckGrid = $('#atlasActionCardsGrid');
      const counterBadge = $('#atlasCardsCounter');
      const logEntries = $('#atlasJourneyLogEntries');
      if (!deckGrid) return;

      deckGrid.innerHTML = '';
      const dToday = (typeof todayStr === 'function' ? todayStr() : formatLocalDate(new Date()));
      const activeHabits = (habits || []).filter(h => !h.archived);
      const todayLogs = state.logs?.[dToday]?.habits || {};

      // Filter pending habits for today
      const pendingHabits = activeHabits.filter(h => {
        const log = todayLogs[h.id];
        return !(log && (log.status === 'done' || log.status === 'skip'));
      });

      if (counterBadge) {
        counterBadge.textContent = `${pendingHabits.length} بطاقة نشطة اليوم`;
      }

      if (pendingHabits.length === 0) {
        deckGrid.innerHTML = `
          <div class="action-cards-empty">
            <div class="empty-icon">🏆</div>
            <div class="empty-title">تم تطهير رقعة اليوم بالكامل!</div>
            <div class="empty-sub">الملاذ ينعم بالأمان والسكينة؛ أنجزت جميع عاداتك وأضاءت النجوم دروب الرحلة.</div>
          </div>
        `;
      } else {
        pendingHabits.forEach((habit, idx) => {
          const card = document.createElement('div');
          card.className = 'action-card';

          let archetype = 'strike';
          const isEnCard = (state.language === 'en');
          let archetypeName = isEnCard ? '⚔️ Strike of Will' : '⚔️ ضربة إرادة';
          let cardIcon = '⚔️';
          let cardDesc = 'توجيه ضربة حاسمة للتردد والتسويف';
          const cat = (habit.category || habit.routine || '').toLowerCase();
          if (cat.includes('health') || cat.includes('صحة') || cat.includes('رياضة') || cat.includes('طعام')) {
            archetype = 'nourish';
            archetypeName = isEnCard ? '🌿 Vital Nourish' : '🌿 غذاء وحيوية';
            cardIcon = '🌱';
            cardDesc = 'تجديد طاقة البدن والسكينة الحيوية';
          } else if (cat.includes('focus') || cat.includes('deep') || cat.includes('عمل') || cat.includes('تركيز') || cat.includes('برمجة')) {
            archetype = 'channel';
            archetypeName = isEnCard ? '✨ Deep Channel' : '✨ تركيز عميق';
            cardIcon = '⚡';
            cardDesc = 'استحضار الحضور الذهني وصقل المهارة';
          } else if (cat.includes('evening') || cat.includes('مساء') || cat.includes('نوم') || cat.includes('شكر')) {
            archetype = 'defend';
            archetypeName = isEnCard ? '🛡️ Shield & Defend' : '🛡️ حماية وثبات';
            cardIcon = '🛡️';
            cardDesc = 'تحصين مكاسب اليوم والاسترخاء الهادئ';
          }

          card.innerHTML = `
            <div class="card-wax-seal"></div>
            <span class="card-energy-badge" title="طاقة التفعيل">1⚡</span>
            <span class="card-archetype-tag ${archetype}">${archetypeName}</span>
            <div class="card-art-box">
              <span class="card-art-symbol">${cardIcon}</span>
            </div>
            <div class="card-body">
              <div class="card-habit-title">${habit.title || 'عادة بلا عنوان'}</div>
              <div class="card-habit-meta">${cardDesc}</div>
            </div>
            <div class="card-rewards-line">
              <span>🪙 +5 ذهب</span>
              <span>✨ +15 XP</span>
              <span>🌿 +1 تتابع</span>
            </div>
            <button type="button" class="btn-card-execute" data-habit-id="${habit.id}">
              ${isEnCard ? '⚡ Execute Action' : '⚡ تنفيذ الفعل'}
            </button>
          `;

          const execBtn = card.querySelector('.btn-card-execute');
          if (execBtn) {
            execBtn.onclick = async (e) => {
              e.stopPropagation();
              execBtn.disabled = true;
              execBtn.textContent = '⏳ جاري الإنجاز...';

              if (window.widgets?.habits?.saveStatus) {
                try {
                  await window.widgets.habits.saveStatus({
                    dateStr: dToday,
                    habitId: habit.id,
                    status: 'done',
                    value: null,
                  });
                } catch (err) {
                  console.warn('[Atlas] Failed to save status via IPC:', err);
                }
              }

              if (!state.logs[dToday]) state.logs[dToday] = { habits: {} };
              if (!state.logs[dToday].habits) state.logs[dToday].habits = {};
              state.logs[dToday].habits[habit.id] = { status: 'done', value: null };

              try { if (typeof playDashboardChime === 'function') playDashboardChime(); } catch (_) {}

              if (logEntries) {
                const entry = document.createElement('div');
                entry.className = 'log-entry action';
                entry.textContent = `⚔️ ضربة إرادة حاسمة! أنجزت "${habit.title}"! +15 خبرة، +5 ذهب الملاذ.`;
                logEntries.appendChild(entry);
                logEntries.scrollTop = logEntries.scrollHeight;
              }

              card.style.transform = 'translateY(-20px) scale(0.9) rotate(-4deg)';
              card.style.opacity = '0';
              setTimeout(() => {
                renderAtlasPane();
              }, 250);
            };
          }

          deckGrid.appendChild(card);
        });
      }

      // Update Journey Route Path Nodes
      const completedCount = activeHabits.length - pendingHabits.length;
      const progressPct = activeHabits.length ? (completedCount / activeHabits.length) : 0;
      const pathProgTag = $('#atlasPathProgressTag');
      if (pathProgTag) {
        pathProgTag.textContent = `${completedCount} / ${activeHabits.length} محطات منجزة`;
      }

      const nodes = document.querySelectorAll('.journey-node');
      const connectors = document.querySelectorAll('.track-connector');
      nodes.forEach((node, idx) => {
        const stepReq = (idx + 1) / nodes.length;
        if (progressPct >= stepReq) {
          node.classList.add('completed');
          node.classList.remove('active');
        } else if (progressPct >= (idx / nodes.length)) {
          node.classList.add('active');
          node.classList.remove('completed');
        } else {
          node.classList.remove('completed', 'active');
        }
      });

      connectors.forEach((conn, idx) => {
        const req = (idx + 1) / connectors.length;
        if (progressPct >= req) {
          conn.classList.add('filled');
        } else {
          conn.classList.remove('filled');
        }
      });
    } catch (err) {
      console.warn('[Atlas] Error in renderAtlasTacticalStage:', err);
    }
  }

  // 4. Companions & Mentors Dialogues
  function initAtlasCompanions(wf = {}, isEn = false) {
    try {
      // Sir Pip the Brave Bird Knight (Artwork 29)
      const pipEl = $('#atlasCompanionSirPip');
      const pipBubble = $('#pipDialogueBubble');
      if (pipEl && pipBubble) {
        pipEl.onclick = () => {
          const quotesAr = [
            `"سيفي الصخري وسيف إرادتك واحد.. اضرب ضربتك الأولى الآن يا ${wf.name || 'بطل'}!"`,
            `"لا يهم صغر حجم الخطوة، المهم أنها نحو الأمام ولن نتراجع!"`,
            `"الشجاعة الحقيقية تبدأ عندما تقول للتردد: أنا أتقدم رغم الخوف!"`,
            `"تاج الثبات لا يُهدى في الملاذ، بل يُصنع بالصمود اليومي!"`
          ];
          const quotesEn = [
            `"My greatsword strikes with your will, ${wf.name || 'Hero'}!"`,
            `"No step is too small; keep marching forward!"`,
            `"Courage begins the moment you defy hesitation!"`
          ];
          const list = isEn ? quotesEn : quotesAr;
          pipBubble.textContent = list[Math.floor(Math.random() * list.length)];
          pipBubble.style.display = 'block';
          pipEl.classList.remove('action-bounce');
          void pipEl.offsetWidth;
          pipEl.classList.add('action-bounce');
          clearTimeout(pipEl._timer);
          pipEl._timer = setTimeout(() => { pipBubble.style.display = 'none'; }, 4000);
        };
      }

      // Woodland Sage Toad (Artwork 21)
      const toadEl = $('#atlasCompanionSageToad');
      const toadBubble = $('#toadDialogueBubble');
      if (toadEl && toadBubble) {
        toadEl.onclick = () => {
          const quotesAr = [
            `"الهدوء جذر القوة، والمداومة تصنع الجبال الشامخة يا سالك الدرب."`,
            `"لا تتعجل نضج الثمار؛ كل عادة بذرة نسقيها بالصبر والأناة."`,
            `"خفف حملك وابدأ بما تيسر اليوم.. القليل الدائم يفيض بالبركة."`,
            `"النهر يجري بقطراته، وعالم الأطلس يزدهر بصباحك الصادق."`
          ];
          const quotesEn = [
            `"Calmness is the root of strength; consistency shapes mountains."`,
            `"Do not rush the fruit; each habit is a seed tended by patience."`,
            `"Lighten your load and take what is easy today."`
          ];
          const list = isEn ? quotesEn : quotesAr;
          toadBubble.textContent = list[Math.floor(Math.random() * list.length)];
          toadBubble.style.display = 'block';
          toadEl.classList.remove('action-bounce');
          void toadEl.offsetWidth;
          toadEl.classList.add('action-bounce');
          clearTimeout(toadEl._timer);
          toadEl._timer = setTimeout(() => { toadBubble.style.display = 'none'; }, 4000);
        };
      }

      // Haven Fellow Pilgrims Campfire Gathering (Artwork 33)
      const pilgrimsEl = $('#atlasPilgrimsCamp');
      const pilgrimsBubble = $('#pilgrimsDialogueBubble');
      if (pilgrimsEl && pilgrimsBubble) {
        pilgrimsEl.onclick = () => {
          const travelerQuotes = [
            'الراصد الفلكي: "نجوم الملاذ اصطفت اليوم لتبشرك بانفراجة في مسار التركيز."',
            'عشاب الغابة: "جمعت لك أوراق السكينة من أطلال الملاذ.. تنفس بعمق وابدأ خطوتك."',
            'رحالة الجسور الحجرية: "عبرت مئات الوديان، ولم أجد أثبت من خطوة يومية هادئة."',
            'حارسة الموقد: "شعلة الملاذ لا تنطفئ طالما أنك تعود إليها كل مساء بسلام."'
          ];
          pilgrimsBubble.textContent = travelerQuotes[Math.floor(Math.random() * travelerQuotes.length)];
          pilgrimsBubble.style.display = 'block';
          clearTimeout(pilgrimsEl._timer);
          pilgrimsEl._timer = setTimeout(() => { pilgrimsBubble.style.display = 'none'; }, 4200);
        };
      }

      // Wayfinder Avatar Emote Bubble
      const wfBox = $('#atlasWayfinderAvatarBox');
      const emoteBubble = $('#wayfinderEmoteBubble');
      if (wfBox && emoteBubble) {
        wfBox.onclick = () => {
          wfBox.classList.remove('cheer');
          void wfBox.offsetWidth;
          wfBox.classList.add('cheer');

          const quotesAr = [
            `"مع كل خطوة صادقة، ينير الأطلس وتتراجع العتمة!"`,
            `"الملاذ يزدهر بصبرك واستمرارك يا ${wf.name || 'مستكشف'}!"`,
            `"خطوة صغيرة اليوم تصنع مجداً كبيراً غداً!"`,
            `"المستكشف مستعد دائماً، ولا مكان لليأس في ملاذنا!"`,
            `"الاستمرار الهادئ يفكك أكبر العقبات!"`
          ];
          const quotesEn = [
            `"With every true step, the Weave lights up!"`,
            `"The Haven blossoms with your patience and grit, ${wf.name || 'Wayfinder'}!"`,
            `"A small step today builds a great sanctuary tomorrow!"`,
            `"The Wayfinder is always ready; despair has no home here!"`
          ];
          const list = isEn ? quotesEn : quotesAr;
          emoteBubble.textContent = list[Math.floor(Math.random() * list.length)];
          emoteBubble.style.display = 'block';
          clearTimeout(wfBox._emoteTimer);
          wfBox._emoteTimer = setTimeout(() => { emoteBubble.style.display = 'none'; }, 4000);
        };
      }
    } catch (err) {
      console.warn('[Atlas] Error in initAtlasCompanions:', err);
    }
  }

  // 5. Cylindrical Territory Map Scrolls Interactivity (Artwork 22)
  function initAtlasTerritoryScrolls(isEn = false) {
    try {
      const scrolls = document.querySelectorAll('.cylindrical-scroll');
      const dioramaTitle = $('#atlasDioramaTitle');
      const dioramaImg = $('#atlasDioramaImg');
      const dioramaDesc = $('#atlasDioramaDesc');

      const territoryData = {
        haven: {
          title: 'أطلال الملاذ الأول &bull; The Verdant Haven',
          img: '../assets/brand/living-atlas/24_isometric_floating_land_dioramas.jpg',
          desc: 'منصة إيزومترية عائمة تضم معالم الملاذ والمدرجات الحجرية العتيقة المحمية بدرع النور.'
        },
        whispering_woods: {
          title: 'غابات الهمس والينابيع &bull; Whispering Woods',
          img: '../assets/brand/living-atlas/04_storybook_map_forest_runes.jpg',
          desc: 'مسارات الغابة العتيقة الممهدة بالأحجار الساحرة وينابيع الصفاء الذهني.'
        },
        ironfrost_peaks: {
          title: 'قمم الصقيع ودروب العزيمة &bull; Ironfrost Peaks',
          img: '../assets/brand/living-atlas/03_the_crossroads_stone_bridges.jpg',
          desc: 'مسارات الصخر والجسور المعلقة؛ تتطلب تثبيت العادات ومضاعفة درع الصمود.'
        },
        sunken_spires: {
          title: 'الأبراج الغارقة وأفق النجوم &bull; Sunken Spires',
          img: '../assets/brand/living-atlas/08_world_tree_radiant_city.jpg',
          desc: 'صروح النور الكبرى وأفق شجرة العالم الشامخة حيث الاستقرار التلقائي التام.'
        }
      };

      scrolls.forEach(scroll => {
        scroll.onclick = () => {
          scrolls.forEach(s => s.classList.remove('active'));
          scroll.classList.add('active');
          const terr = scroll.dataset.territory;
          if (territoryData[terr]) {
            if (dioramaTitle) dioramaTitle.innerHTML = territoryData[terr].title;
            if (dioramaImg) dioramaImg.src = territoryData[terr].img;
            if (dioramaDesc) dioramaDesc.textContent = territoryData[terr].desc;
          }
        };
      });
    } catch (err) {
      console.warn('[Atlas] Error in initAtlasTerritoryScrolls:', err);
    }
  }

  // 6. Pixel Grimoire / Open Book UI Rendering
  function renderAtlasGrimoire(atlasState, isEn = false) {
    const quoteEl = $('#atlasGrimoireMiroQuote');
    if (quoteEl && atlasState?.miro?.dialogue) {
      quoteEl.textContent = `"${atlasState.miro.dialogue}"`;
    }
  }

  // 7. Living Stone Golems (Kedo Spirits) in Sanctuary (Artwork 32)
  function renderAtlasGolems(isEn = false) {
    try {
      const relicsGrid = $('#atlasSanctuaryRelicsGrid');
      if (!relicsGrid) return;
      if (relicsGrid.querySelector('.kedo-golem-spirit')) return;

      const golemNames = [
        'حارس النور الرخامي', 'عفريت الطحلب الوادع', 'صخرة السكينة الكبرى', 'بلورة الغابة الخضراء',
        'حارس موقد الملاذ', 'روح النبع الرقراق', 'صخرة العزيمة العتيقة', 'كائن الأغصان المتسلقة',
        'روح البوابة الحجرية', 'حارس الدروب الترابية', 'بلورة الصفاء الذهني', 'عفريت الأوراق الذهبية',
        'صانع الجسور الصخرية', 'حارس الآثار الخاملة', 'روح النسيم العابر', 'عملاق الملاذ النائم'
      ];

      const golemIcons = ['🗿', '🪨', '🌿', '💎', '🏺', '🪴', '🔮', '✨', '🍃', '🪵', '🕯️', '🛡️', '⚔️', '🧭', '📜', '👑'];

      golemNames.forEach((name, i) => {
        const golem = document.createElement('div');
        golem.className = 'kedo-golem-spirit';
        golem.innerHTML = `
          <div class="golem-avatar-frame">
            <img class="golem-art-thumb" src="../assets/brand/living-atlas/32_living_stone_golems_kedo_spirits.jpg" alt="${name}" loading="lazy">
            <span class="golem-element-badge">${golemIcons[i % golemIcons.length]}</span>
          </div>
          <span class="kedo-golem-name">${name}</span>
          <span class="kedo-golem-status">🌱 ${i < 4 ? 'مستيقظ وحارس الملاذ' : 'ساكن يتأمل النسيج'}</span>
          <div class="golem-whisper" style="display: none;">"أحرس ثباتك يا مستكشف الدرب.. استمرارك الصادق يوقظ حجارة الملاذ."</div>
        `;

        golem.onclick = () => {
          golem.classList.remove('golem-rumble');
          void golem.offsetWidth;
          golem.classList.add('golem-rumble');
          const whisper = golem.querySelector('.golem-whisper');
          if (whisper) {
            whisper.style.display = 'block';
            setTimeout(() => { whisper.style.display = 'none'; }, 3200);
          }
        };

        relicsGrid.appendChild(golem);
      });
    } catch (err) {
      console.warn('[Atlas] Error in renderAtlasGolems:', err);
    }
  }

  // 8. The Official 34-Artwork Reference Gallery
  const ATLAS_REFERENCE_ARTWORKS = [
    {
      num: '01',
      file: '01_world_panorama_floating_islands.jpg',
      titleAr: 'The Grand Living Atlas Panorama (بانوراما الأطلس الحي الكبرى)',
      titleEn: 'The Grand Living Atlas Panorama & Floating Islands',
      tag: 'البانوراما العامة لعالم الأطلس',
      desc: 'البانوراما العامة لعالم الأطلس والجزر العائمة ومقياس التقدم الكلي؛ المرجع الأساسي لهوية الأفق المفتوح والتناغم البيئي.'
    },
    {
      num: '02',
      file: '02_living_map_parchment_aethelia.jpg',
      titleAr: 'The Lands of Aethelia — Core Map (خريطة قارة إيثيليا الأساسية)',
      titleEn: 'The Lands of Aethelia Interactive Map',
      tag: 'خريطة النسيج والملاذ التفاعلية',
      desc: 'خريطة قارة إيثيليا التفاعلية بأسلوب الرق الأثري المشع؛ توضح تموضع الملاذ الأول والأقاليم الأربعة المترابطة.'
    },
    {
      num: '03',
      file: '03_the_crossroads_stone_bridges.jpg',
      titleAr: 'The Crossroads (مفترق الطرق والجسور الحجرية العتيقة)',
      titleEn: 'The Crossroads & Ancient Stone Bridges',
      tag: 'ترابط الروتينات وتكديس العادات',
      desc: 'مفترق الطرق والجسور الحجرية المعلقة؛ يجسد تكديس العادات اليومية وتكامل المسارات السلوكية في مكان واحد.'
    },
    {
      num: '04',
      file: '04_storybook_map_forest_runes.jpg',
      titleAr: 'The Forest Region Map & Rune Trails (خريطة دروب الغابة والرقع الساحرة)',
      titleEn: 'Storybook Forest Map & Luminous Runes',
      tag: 'خرائط الأقاليم الفرعية',
      desc: 'خريطة مرسومة يدوياً بأسلوب القصص المصورة العتيقة؛ مسارات ممهدة بالأحجار ونقاط استراحة متناثرة بين الأشجار.'
    },
    {
      num: '05',
      file: '05_verdant_ruins_mossy_path.jpg',
      titleAr: 'The Verdant Ruins (أطلال الغابة العتيقة ومسار الطحالب)',
      titleEn: 'Verdant Ruins & The Mossy Path',
      tag: 'تفكيك ركام البدايات والتردد',
      desc: 'المرجع البصري للأطلال المكسوة بالطحالب؛ ترمز إلى البدايات الهادئة وتجاوز الركام السلوكي القديم بسلام.'
    },
    {
      num: '06',
      file: '06_the_wayfinder_pilgrim_journey.jpg',
      titleAr: 'The Wayfinder & The Glowing Wisps (رحلة المستكشف وأنوار الدرب)',
      titleEn: 'The Wayfinder Pilgrim Journey',
      tag: 'رحلة المستكشف ومسار النور',
      desc: 'المستكشف يتقدم عبر المرج الأخضر متتبعاً ومضات النور؛ يمثل الحركة اليومية الصادقة نحو الأهداف الحقيقية.'
    },
    {
      num: '07',
      file: '07_cartographer_study_haven_library.jpg',
      titleAr: 'The Cartographer\'s Hall (قاعة الخرائط ومكتبة الملاذ العريقة)',
      titleEn: 'The Cartographer\'s Study & Haven Library',
      tag: 'بيئة التركيز والتوثيق والهدوء',
      desc: 'المكتبة العريقة ذات الأرفف الخشبية الشاهقة وخرائط النجوم؛ بيئة التركيز العميق وتدوين الاستبصارات اليومية.'
    },
    {
      num: '08',
      file: '08_world_tree_radiant_city.jpg',
      titleAr: 'The World Tree & Radiant Haven (شجرة العالم الكبرى والملاذ المشع)',
      titleEn: 'The World Tree & The Radiant City',
      tag: 'مرحلة الاستقرار والتمكين الكبرى',
      desc: 'شجرة العالم الكبرى المظلة على الوادي الذهبي؛ تمثل بلوغ العادات مرحلة الاستقرار التلقائي التام.'
    },
    {
      num: '09',
      file: '09_astrolabe_skill_tree_medallion.jpg',
      titleAr: 'The Astrolabe Skill Tree (أسطرلاب المهارات وميدالية الكفاءات)',
      titleEn: 'The Celestial Astrolabe Behavioral Skill Tree',
      tag: 'أسطرلاب المهارات السلوكية',
      desc: 'أسطرلاب نحاسي فلكي ذو حلقات دوارة؛ المرجع البصري والروحي لشجرة المهارات السلوكية غير المدفوعة.'
    },
    {
      num: '10',
      file: '10_shadow_confrontation_ink_wash.jpg',
      titleAr: 'Encountering the Great Shadow (مواجهة الظلال الكبرى دون لوم)',
      titleEn: 'Confronting the Colossal Shadow Spirit',
      tag: 'تفكيك المقاومة والأنماط المعيقة',
      desc: 'مواجهة سلمية واعية بين المستكشف والكيان الظلي العملاق بأسلوب الحبر المائي؛ تفكيك المقاومة بالاحتواء لا بالقتال.'
    },
    {
      num: '11',
      file: '11_enchanted_archway_waymark.jpg',
      titleAr: 'The Living Waymark (علامة الطريق الحية وقوس البداية)',
      titleEn: 'The Enchanted Archway & Living Waymark',
      tag: 'علامات الإنجاز ونقاط التثبيت',
      desc: 'قوس صخري نابت عليه الفروع يتوسطه كائن النور؛ رمز لنقاط التثبيت والعلامات السلوكية المحفزة.'
    },
    {
      num: '12',
      file: '12_woodland_echoes_shadow_spirits.jpg',
      titleAr: 'The Woodland Echoes (أصداء الغابة والتعافي الذاتي الواعي)',
      titleEn: 'Woodland Echoes & Shadow Spirits',
      tag: 'الاستشفاء وتصحيح المسار',
      desc: 'المستكشف يتأمل بهدوء في أعماق الغابة مع أرواح الظل اللطيفة؛ فلسفة التقبل الذاتي واستئناف المسير دون جلد للذات.'
    },
    {
      num: '13',
      file: '13_miro_starlight_spirit_official.jpg',
      titleAr: 'Miro Official Reference (طائر الحبر ونور النجوم — الرفيق ميرو)',
      titleEn: 'Miro the Starlight Spirit Companion',
      tag: 'الرفيق ميرو وطائر الحبر المضيء',
      desc: 'المرجع البصري الرسمي والمعتمد حصرياً لشخصية الرفيق ميرو: كائن النور وطائر الحبر المشع ذو الهالة النجمية.'
    },
    {
      num: '14',
      file: '14_arco_mossy_entrance_wayfinder.jpg',
      titleAr: 'Arco Ancient Temple & Wayfinder (معبد أركو العتيق والمستكشف)',
      titleEn: 'Arco Ancient Temple & Pixel Wayfinder Character',
      tag: 'تجسيد شخصية المستكشف البكسلية',
      desc: 'المرجع البصري الأساسي لتجسيد شخصية المستكشف البكسلي القائم أمام معبد الغابة العتيق المكسو بالطحالب مع اليراعات السحرية.'
    },
    {
      num: '15',
      file: '15_sword_pedestal_godrays.jpg',
      titleAr: 'Sword on Stone Pedestal with God Rays (سيف الصرح وحزم النور)',
      titleEn: 'Sword on Stone Pedestal with Sunbeams',
      tag: 'أشعة الشمس الإلهية ومحراب النصب',
      desc: 'المرجع الأساسي لأشعة الشمس الإلهية المتلألئة (God Rays) المتدفقة عبر غصون الغابة؛ صرح النُّصُب ومحراب التثبيت والاستقرار.'
    },
    {
      num: '16',
      file: '16_colossal_ancient_arches_canopy.jpg',
      titleAr: 'Colossal Ancient Arches & Canopy (الأقواس الحجرية والمظلة الكبرى)',
      titleEn: 'Colossal Ancient Arches & Forest Canopy',
      tag: 'بانوراما مسرح الملاذ الحي',
      desc: 'الخلفية البانورامية الرئيسية لمسرح الملاذ الحي: أقواس معمارية مهيبة تعانق الأشجار العملاقة وضوء الصباح الضبابي.'
    },
    {
      num: '17',
      file: '17_giant_stone_face_ruins.jpg',
      titleAr: 'Colossal Stone Face Sanctuary (وجه الصرح الحجري العملاق)',
      titleEn: 'Colossal Stone Face in the Overgrown Ruins',
      tag: 'أطلال المحاكمات والعقبات الكبرى',
      desc: 'المرجع البصري لصرح المحاكمات والعقبات الكبرى: وجه صخري عملاق نابت عليه الأعشاب واللبلاب يواجهه المستكشف بهيبة وسلام.'
    },
    {
      num: '18',
      file: '18_nature_reclaims_sanctuary.jpg',
      titleAr: 'Nature Reclaims Architecture (الطبيعة تستعيد العمارة القديمة)',
      titleEn: 'Nature Reclaiming Train Station & Architecture',
      tag: 'سوق غنائم الملاذ والاستشفاء',
      desc: 'المرجع البصري لسوق غنائم الملاذ ومحطات السكينة: عمارة عتيقة مكسوة بالأوراق الخضراء تتغلغل فيها شمس الصباح الحيوية.'
    },
    {
      num: '19',
      file: '19_overgrown_creeping_vines_border.png',
      titleAr: 'Overgrown Creeping Vines & Border Foliage (الإطار النباتي الزاحف)',
      titleEn: 'Creeping Pixel Vines & Border Foliage',
      tag: 'الإطار الزاحف خارج حدود النافذة',
      desc: 'المرجع الدقيق والحصري لأنيميشن الفروع النباتية والأوراق والبراعم الزاحفة على حواف النافذة الفائضة خارج الحدود بعدة مليمترات.'
    },
    {
      num: '20',
      file: '20_rpg_roguelike_master_layout_slay_the_spire.jpg',
      titleAr: 'Tactical Roguelike Master Layout (الهيكل التكتيكي العام للعبة)',
      titleEn: 'Master Tactical Roguelike RPG Layout (Slay the Spire Style)',
      tag: 'مسرح المعركة والأفعال وشريط الـ HUD',
      desc: 'المرجع الشامل للإصدار الثاني: شريط الـ HUD العلوي (صحة، طاقة، ذهب، مفاتيح، رتب)، بطاقة البطل التكتيكية، شبكة بطاقات الأفعال، ومخزن العتاد ومسار العقد.'
    },
    {
      num: '21',
      file: '21_woodland_sage_toad_turnaround_sheet.jpg',
      titleAr: 'Woodland Sage & Mentor (حكيم الغابة ومعلم الدرب)',
      titleEn: 'Woodland Sage Toad Turnaround Sheet & Character Design',
      tag: 'معلم ومستشار الملاذ عند الموقد',
      desc: 'المرجع الكامل لشخصية الضفدع الحكيم بالقبعة الحمراء والعباءة وعصا الترحال؛ حكيم المشورة والهدوء في الملاذ.'
    },
    {
      num: '22',
      file: '22_rolled_cylindrical_maps_territory_scrolls.jpg',
      titleAr: 'Rolled Cylindrical Territory Scrolls (لفائف الأقاليم الأسطوانية)',
      titleEn: 'Cylindrical Rolled Territory Map Scrolls with Brass Buckles',
      tag: 'محدد الأقاليم والفصول السردية',
      desc: 'لفائف الخرائط الأسطوانية بالأحزمة الجلدية وبوصلات النحاس؛ نظام تفاعلي لاختيار خريطة الإقليم واستعراض فصول الرحلة.'
    },
    {
      num: '23',
      file: '23_rpg_iconography_sheet_items_relics.jpg',
      titleAr: 'RPG Items & Relics Iconography (دليل أيقونات المقتنيات)',
      titleEn: 'Master RPG Items, Relics & Equipment Iconography Sheet',
      tag: 'مخزن العتاد والمقتنيات السحرية',
      desc: 'دليل الأيقونات الموحدة للحقيبة والعتاد: فوانيس، قوارير أكسير، مفاتيح، خناجر، بوصلات، خرائط، كتب سحرية، ودروع.'
    },
    {
      num: '24',
      file: '24_isometric_floating_land_dioramas.jpg',
      titleAr: 'Isometric Floating Territory Dioramas (ديوراما الأقاليم العائمة)',
      titleEn: 'Isometric Floating Land Dioramas & Micro-Environments',
      tag: 'منصات التضاريس الإيزومترية',
      desc: 'منصات التضاريس العائمة بنظام البلاطات الإيزومترية: أطلال حجرية، أكواخ، بوابات عتيقة، ومسارات ممهدة بالأحجار المتدرجة.'
    },
    {
      num: '25',
      file: '25_adventure_quest_pinned_parchment_map.jpg',
      titleAr: 'Adventure Quest Pinned Parchment Board (لوحة المهام المثبتة)',
      titleEn: 'Pinned Parchment Adventure Board & Dotted Route',
      tag: 'لوحة المهام ومسار العقد المنقط',
      desc: 'لوحة المهام الخشبية بالخريطة المثبتة بالدبابيس والأختام الشمعية ومسار النقاط الاستكشافية المتتالية لمهام اليوم.'
    },
    {
      num: '26',
      file: '26_isometric_village_haven_settlement.jpg',
      titleAr: 'Isometric Village Settlement (مستوطنة وقرية الملاذ)',
      titleEn: 'Isometric Haven Settlement & Low-Poly Village Diorama',
      tag: 'تطور مرافق وقرية الملاذ الحي',
      desc: 'بيوت ومباني قرية الملاذ الإيزومترية مع الأشجار المكعبة؛ تمثل المستوى المتقدم لتطور منشآت ومرافق الملاذ مع إنجازات اللاعب.'
    },
    {
      num: '27',
      file: '27_miro_shadow_spirit_poses_character_sheet.jpg',
      titleAr: 'Miro Spirit Stances & Character Sheet (وضعيات الرفيق ميرو الست)',
      titleEn: 'Miro Starlight Spirit 6 Character Stances & Poses',
      tag: 'الوضعيات التعبيرية الست للرفيق ميرو',
      desc: 'المرجع الرسمي لوضعيات ميرو الست: وضعية التأمل، الطيران المشع، الفضول والاستكشاف، الاستتار والتحصين، الاحتفال، والسكينة الهادئة.'
    },
    {
      num: '28',
      file: '28_hand_drawn_rpg_relics_equipment_sheet.jpg',
      titleAr: 'Hand-Drawn RPG Equipment & Relics (مقتنيات ودروع الأطلس اليدوية)',
      titleEn: 'Hand-Drawn RPG Relics, Shields & Equipment Lineup',
      tag: 'خزانة الدروع والمقتنيات اليدوية',
      desc: 'المقتنيات اليدوية الرقيقة: الدروع الخشبية المطوقة بالنحاس، المخطوطات المقفلة، الأجرام البلورية، الفؤوس، وقوارير الشفاء.'
    },
    {
      num: '29',
      file: '29_bird_knight_with_greatsword_companion.jpg',
      titleAr: 'Sir Pip the Brave Bird Knight (الفارس الصغير بسيف الصخرة)',
      titleEn: 'Sir Pip the Brave Bird Knight Companion with Greatsword',
      tag: 'رفيق الدرب الشجاع ومحفز الخطوة الأولى',
      desc: 'المرجع المعتمد لشخصية السير بيب (Sir Pip): الفارس الصغير بعباءته الصوفية وتاجه وسيفه الصخري العملاق؛ رمز الإقدام وتحدي التردد.'
    },
    {
      num: '30',
      file: '30_pixel_art_grimoire_open_book_ui.jpg',
      titleAr: 'Pixel Art Grimoire & Open Tome (كتاب الأطلس المفتوح)',
      titleEn: 'Pixel Art Open Grimoire UI with Leather Bookmark Ribbons',
      tag: 'سجل الأطلس واليوميات بأسلوب الكتاب المفتوح',
      desc: 'واجهة الكتاب الأثري المفتوح بالشارات الجلدية والأشرطة الملونة؛ المرجع الرئيسي لسجل الأطلس، اليوميات، وحكمة ميرو.'
    },
    {
      num: '31',
      file: '31_isometric_grid_world_wayfinder_pedestal.jpg',
      titleAr: 'Isometric Grid World with Wayfinder Pedestal (منصة المستكشف الشبكية)',
      titleEn: 'Isometric Grid World & Moving Wayfinder Character Pedestal',
      tag: 'حركة المستكشف على شبكة العالم',
      desc: 'خريطة الشبكة الإيزومترية ذات القلاع والأبراج مع منصة المستكشف الدائرية المتحركة؛ محاكاة نقلة اللاعب بين الأقاليم.'
    },
    {
      num: '32',
      file: '32_living_stone_golems_kedo_spirits.jpg',
      titleAr: 'Living Stone Spirits & Kedo Golems (عفاريت الحجارة الحية)',
      titleEn: '16 Living Stone Golems & Mossy Kedo Spirits of the Haven',
      tag: 'عفاريت الحجارة الحية في الصرح والملاذ',
      desc: 'كائنات حجرية رقيقة تنبت عليها الطحالب والبلورات؛ تسكن صرح الملاذ وتتفاعل مع الآثار الخاملة والمحاكمات المكتملة.'
    },
    {
      num: '33',
      file: '33_traveler_pilgrims_haven_fellows_lineup.jpg',
      titleAr: 'Haven Fellow Pilgrims Lineup (موكب رفاق وحكماء الملاذ)',
      titleEn: 'Lineup of 24 Diverse RPG Pilgrim Travelers & Haven Companions',
      tag: 'موكب الرفاق والزوار حول موقد الملاذ',
      desc: 'تشكيلة من 24 شخصية ومسافر أسطوري من شعوب مختلفة؛ يزورون موقد الملاذ ليشاركونك الحكمة والقصص والبركات.'
    },
    {
      num: '34',
      file: '34_master_rpg_ui_kit_parchments_seals.jpg',
      titleAr: 'Master RPG UI Kit with Wax Seals (حقيبة أدوات واجهات الـ RPG)',
      titleEn: 'Master RPG UI Kit: Parchment Cards, Wax Seals, Buttons & Gauges',
      tag: 'حقيبة أدوات واجهات الـ RPG الكاملة',
      desc: 'الأختام الشمعية، الأشرطة الخشبية، بطاقات الرق المهترئة، مؤشرات الطاقة الجوهرية، والأزرار؛ مرجع تفاصيل الواجهات الحية.'
    }
  ];

  function renderAtlasGallery() {
    const grid = document.getElementById('atlasGalleryGrid');
    if (!grid) return;
    grid.innerHTML = '';

    const countBadge = document.getElementById('atlasGalleryCountBadge');
    if (countBadge) countBadge.textContent = `${ATLAS_REFERENCE_ARTWORKS.length} لوحة مرجعية`;

    ATLAS_REFERENCE_ARTWORKS.forEach(item => {
      const card = document.createElement('div');
      card.className = 'atlas-gallery-item';
      card.innerHTML = `
        <div class="gallery-thumb-wrap">
          <img class="gallery-thumb-img" src="../assets/brand/living-atlas/${item.file}" alt="${item.titleAr}" loading="lazy">
          <span class="gallery-num-badge">#${item.num}</span>
        </div>
        <div class="gallery-meta">
          <div class="gallery-title-ar">${item.titleAr}</div>
          <div class="gallery-title-en">${item.titleEn}</div>
          <div class="gallery-desc">${item.desc}</div>
          <span class="gallery-role-tag">${item.tag}</span>
        </div>
      `;

      card.onclick = () => {
        const modal = document.getElementById('atlasGalleryLightboxModal');
        const img = document.getElementById('atlasLightboxImg');
        const title = document.getElementById('atlasLightboxTitle');
        const desc = document.getElementById('atlasLightboxDesc');
        if (modal && img) {
          img.src = `../assets/brand/living-atlas/${item.file}`;
          if (title) title.textContent = `[${item.num}] ${item.titleAr}`;
          if (desc) desc.innerHTML = `<strong>${item.tag}</strong><br>${item.desc}`;
          modal.hidden = false;
        }
      };

      grid.appendChild(card);
    });

    const closeBtn = document.getElementById('atlasLightboxCloseBtn');
    const modal = document.getElementById('atlasGalleryLightboxModal');
    if (closeBtn && modal) {
      closeBtn.onclick = () => { modal.hidden = true; };
      modal.onclick = (e) => { if (e.target === modal) modal.hidden = true; };
    }
  }

  async function renderAtlasPane() {
    const isEn = (state.language === 'en');
    let atlasState = null;
    try {
      if (window.widgets?.atlas?.getState) {
        atlasState = await window.widgets.atlas.getState(state.language || 'ar');
      }
    } catch (e) {
      console.warn('[Atlas] Failed to load atlas state:', e);
    }

    if (!atlasState) {
      atlasState = {
        wayfinder: { level: 1, titleAr: 'غارس الخطوة الأولى', titleEn: 'Wayfinder Initiate', havenGold: 0, xpInCurrentLevel: 0, currentLevelRequired: 300, progressPercent: 0, affinities: { VIT: 0, WIS: 0, SER: 0, DIS: 0 } },
        havenFacilities: { cartographyHall: { level: 1 }, personalAlcove: { level: 1 }, hearthBalcony: { level: 1 }, herbarium: { level: 1 } },
        miro: { dialogue: isEn ? 'Welcome to the First Haven... your steps illuminate the Weave.' : 'أهلاً بك في الملاذ الأول... خطواتك الصادقة تضيء النسيج وتطرد العتمة.', svgSprite: '' },
        unlockedClues: [],
        foreshadowing: null,
      };
    }

    const wf = atlasState.wayfinder || {};

    // V2: Render Game HUD, Tactical Deck, Companions, Scrolls & Gallery
    window._lastAtlasState = atlasState;
    try { initAtlasUtilityBelt(); } catch (e) { console.warn(e); }
    try { initAtlasGameModals(); } catch (e) { console.warn(e); }
    try { initAtlasSporeCanvas(); } catch (e) { console.warn(e); }
    try { renderAtlasGameHud(atlasState, state.habits); } catch (e) { console.warn(e); }
    try { renderAtlasTacticalStage(atlasState, state.habits); } catch (e) { console.warn(e); }
    try { initAtlasCharacterCustomizer(wf, isEn); } catch (e) { console.warn(e); }
    try { initAtlasCompanions(wf, isEn); } catch (e) { console.warn(e); }
    try { initAtlasTerritoryScrolls(isEn); } catch (e) { console.warn(e); }
    try { renderAtlasGrimoire(atlasState, isEn); } catch (e) { console.warn(e); }
    try { renderAtlasGolems(isEn); } catch (e) { console.warn(e); }
    try { renderAtlasGallery(); } catch (e) { console.warn(e); }

    const refreshDeckBtn = $('#atlasRefreshDeckBtn');
    if (refreshDeckBtn) {
      refreshDeckBtn.onclick = () => renderAtlasTacticalStage(atlasState, state.habits);
    }
    const bazaarQuickBtn = $('#atlasOpenBazaarQuickBtn');
    if (bazaarQuickBtn) {
      bazaarQuickBtn.onclick = () => switchTab('atlas');
    }

    const miro = atlasState.miro || {};

    // 1. Wayfinder Header & Sovereign Name
    const nameEl = $('#atlasWayfinderName');
    if (nameEl) {
      nameEl.textContent = wf.name || (isEn ? 'Wayfinder' : 'مستكشف الدرب');
      nameEl.onclick = () => {
        const modal = $('#atlasInductionModal');
        const input = $('#atlasInductionNameInput');
        if (input) input.value = wf.name && wf.name !== 'مستكشف الدرب' ? wf.name : '';
        if (modal) {
          modal.hidden = false;
          if (input) input.focus();
        }
      };
    }

    // Auto-prompt induction onboarding on first visit if not yet named
    if (wf.isNamed === false && !state._atlasInductionPrompted) {
      state._atlasInductionPrompted = true;
      const modal = $('#atlasInductionModal');
      const input = $('#atlasInductionNameInput');
      if (input) input.value = '';
      if (modal) modal.hidden = false;
    }

    const inductionModal = $('#atlasInductionModal');
    const inductionInput = $('#atlasInductionNameInput');
    const inductionSubmit = $('#atlasInductionSubmitBtn');
    const inductionSkip = $('#atlasInductionSkipBtn');
    const inductionClose = $('#atlasInductionCloseBtn');

    if (inductionSubmit) {
      inductionSubmit.onclick = async () => {
        const chosen = (inductionInput ? inductionInput.value : '').trim();
        if (chosen && window.widgets?.atlas?.setWayfinderName) {
          try {
            await window.widgets.atlas.setWayfinderName(chosen);
            if (inductionModal) inductionModal.hidden = true;
            renderAtlasPane();
          } catch (err) {
            console.error('[Atlas] Failed to save wayfinder name:', err);
          }
        }
      };
    }
    if (inductionInput) {
      inductionInput.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (inductionSubmit) inductionSubmit.click();
        }
      };
    }
    if (inductionSkip) {
      inductionSkip.onclick = () => {
        if (inductionModal) inductionModal.hidden = true;
      };
    }
    if (inductionClose) {
      inductionClose.onclick = () => {
        if (inductionModal) inductionModal.hidden = true;
      };
    }

    const lvlEl = $('#atlasWayfinderLevel');
    if (lvlEl) lvlEl.textContent = `Level ${wf.level || 1}`;

    const titleEl = $('#atlasWayfinderTitle');
    if (titleEl) titleEl.textContent = isEn ? (wf.titleEn || wf.titleAr) : (wf.titleAr || 'غارس الخطوة الأولى');

    const goldEl = $('#atlasHavenGold');
    if (goldEl) goldEl.textContent = String(wf.havenGold || 0);
    const goldLbl = $('.atlas-gold-lbl');
    if (goldLbl) goldLbl.textContent = isEn ? 'Haven Gold' : 'ذهب الملاذ';

    // Dynamic Haven Visual Evolution based on completed projects
    const heroEl = $('.atlas-haven-hero');
    if (heroEl) {
      const completed = atlasState.completedProjects || [];
      heroEl.classList.toggle('haven-lanterns-lit', completed.includes('REKINDLE_HAVEN_LANTERNS'));
      heroEl.classList.toggle('haven-observatory-active', completed.includes('RESTORE_CELESTIAL_OBSERVATORY'));
      heroEl.classList.toggle('haven-garden-blooming', completed.includes('PLANT_HARMONY_GARDEN'));
      heroEl.classList.toggle('haven-forge-ignited', completed.includes('ERECT_WISDOM_FORGE'));
    }

    // Living Materials Counters
    const mats = wf.livingMaterials || {};
    const aetherEl = $('#atlasAetherCount'); if (aetherEl) aetherEl.textContent = String(mats.aetherShards || 0);
    const manuEl = $('#atlasManuscriptCount'); if (manuEl) manuEl.textContent = String(mats.manuscriptScraps || 0);
    const seedsEl = $('#atlasSeedsCount'); if (seedsEl) seedsEl.textContent = String(mats.seedsOfLight || 0);

    const xpCurEl = $('#atlasXpCurrent');
    if (xpCurEl) xpCurEl.textContent = String(wf.xpInCurrentLevel || 0);

    const xpReqEl = $('#atlasXpRequired');
    if (xpReqEl) xpReqEl.textContent = String(wf.currentLevelRequired || 300);

    const xpPctEl = $('#atlasXpPct');
    if (xpPctEl) xpPctEl.textContent = `${wf.progressPercent || 0}%`;

    const xpFillEl = $('#atlasXpFill');
    if (xpFillEl) xpFillEl.style.width = `${Math.min(100, Math.max(0, wf.progressPercent || 0))}%`;

    // 2. Affinities
    const aff = wf.affinities || {};
    const vitEl = $('#atlasVitScore'); if (vitEl) vitEl.textContent = String(aff.VIT || 0);
    const wisEl = $('#atlasWisScore'); if (wisEl) wisEl.textContent = String(aff.WIS || 0);
    const serEl = $('#atlasSerScore'); if (serEl) serEl.textContent = String(aff.SER || 0);
    const disEl = $('#atlasDisScore'); if (disEl) disEl.textContent = String(aff.DIS || 0);

    // 3. Miro Avatar & Speech (Brand Artwork + Starlight Sparkle)
    const miroBox = $('#atlasMiroAvatarBox');
    if (miroBox) {
      if (miro && miro.svgSprite) {
        miroBox.innerHTML = miro.svgSprite;
      } else {
        miroBox.innerHTML = `
          <div class="atlas-miro-spirit-img"></div>
          <span class="atlas-miro-starlight-sparkle">✨</span>
        `;
      }
      miroBox.onclick = async () => {
        try {
          if (window.widgets?.atlas?.getMiroDialogue) {
            const nextDiag = await window.widgets.atlas.getMiroDialogue({
              state: 'CELEBRATING',
              context: { lang: state.language || 'ar', wayfinderName: wf.name },
            });
            const sp = $('#atlasMiroSpeech');
            if (sp && nextDiag) sp.textContent = `"${nextDiag}"`;
          }
        } catch (_) { }
      };
    }
    const speechEl = $('#atlasMiroSpeech');
    if (speechEl) {
      speechEl.textContent = `"${miro.dialogue || (isEn ? 'Welcome to the First Haven!' : 'أهلاً بك في الملاذ الأول!')}"`;
    }

    const interactBtn = $('#atlasMiroInteractBtn');
    if (interactBtn) {
      interactBtn.onclick = async () => {
        try {
          if (window.widgets?.atlas?.getMiroDialogue) {
            const nextDiag = await window.widgets.atlas.getMiroDialogue({
              state: 'CURIOUS_REFLECTIVE',
              context: { lang: state.language || 'ar' },
              context: { lang: state.language || 'ar', wayfinderName: wf.name },
            });
            if (speechEl && nextDiag) speechEl.textContent = `"${nextDiag}"`;
          }
        } catch { }
      };
    }

    // 4. Foreshadowing banner
    const bannerEl = $('#atlasForeshadowingBanner');
    const bannerTxtEl = $('#atlasForeshadowingText');
    if (atlasState.foreshadowing && bannerEl && bannerTxtEl) {
      bannerEl.style.display = 'flex';
      bannerTxtEl.textContent = atlasState.foreshadowing.hint;
    } else if (bannerEl) {
      bannerEl.style.display = 'none';
    }

    // 5. Facilities List
    const facilitiesListEl = $('#atlasFacilitiesList');
    if (facilitiesListEl) {
      facilitiesListEl.innerHTML = '';
      const facilitiesMeta = [
        { id: 'cartographyHall', icon: '🗺️', nameAr: 'قاعة الخرائط والأطلس', nameEn: 'Cartography Hall', descAr: 'توسيع كشف الطرق', descEn: 'Expands trail revelation' },
        { id: 'personalAlcove', icon: '📚', nameAr: 'مكتبة الملاذ (خلوة المستكشف)', nameEn: 'Personal Alcove', descAr: 'حفظ المخطوطات والتوثيق', descEn: 'Manuscript archive' },
        { id: 'hearthBalcony', icon: '🔥', nameAr: 'شرفة المشكاة والموقد', nameEn: 'Hearth Balcony', descAr: 'إشعال فوانيس الملاذ لراحة ميرو', descEn: 'Lanterns for Miro' },
        { id: 'herbarium', icon: '🌿', nameAr: 'حديقة السكينة والأعشاب', nameEn: 'The Herbarium', descAr: 'استشفاء وتجديد الطاقة', descEn: 'Rest and vitality' },
      ];

      facilitiesMeta.forEach(f => {
        const facData = (atlasState.havenFacilities && atlasState.havenFacilities[f.id]) || { level: 1 };
        const lvl = facData.level || 1;
        const upgradeCost = lvl * 40;
        const canAfford = (wf.havenGold || 0) >= upgradeCost && lvl < 5;

        const row = document.createElement('div');
        row.className = 'atlas-facility-row';
        row.innerHTML = `
          <div class="facility-main">
            <span class="facility-icon">${f.icon}</span>
            <div>
              <div class="facility-title">${isEn ? f.nameEn : f.nameAr} <span class="facility-level-badge">Lvl ${lvl}</span></div>
              <div style="font-size: 10px; color: var(--text-muted);">${isEn ? f.descEn : f.descAr}</div>
            </div>
          </div>
          <button type="button" class="facility-upgrade-btn" ${canAfford ? '' : 'disabled'}>
            ${lvl >= 5 ? (isEn ? 'Max' : 'مكتمل') : `🪙 ${upgradeCost} ${isEn ? 'Gold' : 'ذهب'}`}
          </button>
        `;

        const btn = row.querySelector('.facility-upgrade-btn');
        if (btn && canAfford) {
          btn.onclick = async () => {
            btn.disabled = true;
            try {
              if (window.widgets?.atlas?.upgradeFacility) {
                const res = await window.widgets.atlas.upgradeFacility(f.id);
                if (res?.ok) renderAtlasPane();
              }
            } catch (err) {
              console.error('[Atlas] Upgrade failed:', err);
            }
          };
        }

        facilitiesListEl.appendChild(row);
      });
    }

    // 6. Mystery Clues Grid
    const cluesGridEl = $('#atlasCluesGrid');
    if (cluesGridEl) {
      cluesGridEl.innerHTML = '';
      const unlockedClues = atlasState.unlockedClues || [];
      const cluesCountEl = $('#atlasCluesCount');
      if (cluesCountEl) cluesCountEl.textContent = `${unlockedClues.length} / 6 ${isEn ? 'Shards' : 'شظايا'}`;

      if (unlockedClues.length === 0) {
        cluesGridEl.innerHTML = `
          <div class="atlas-clue-card locked" style="grid-column: 1 / -1; text-align: center; padding: 18px;">
            <div class="clue-icon">🔒</div>
            <div class="clue-title">${isEn ? 'The First Shard Awaits' : 'الشظية الأولى بانتظار خطوتك الأولى'}</div>
            <div class="clue-text">${isEn ? 'Complete your very first habit to awaken the Weave.' : 'أنجز أول عادة لك لتوقظ النسيج وتكشف سر انحلال العالم.'}</div>
          </div>
        `;
      } else {
        unlockedClues.forEach(clue => {
          const card = document.createElement('div');
          card.className = 'atlas-clue-card';
          card.innerHTML = `
            <div class="clue-head">
              <span class="clue-icon">📜</span>
              <span class="clue-title">${isEn ? clue.titleEn : clue.titleAr}</span>
            </div>
            <div class="clue-text">${isEn ? clue.loreEn : clue.loreAr}</div>
          `;
          cluesGridEl.appendChild(card);
        });
      }
    }

    // 7. Sub-Navigation Tabs Switching
    const subnavBtns = document.querySelectorAll('.atlas-subnav-btn');
    subnavBtns.forEach(btn => {
      btn.onclick = () => {
        const targetView = btn.dataset.atlasView;
        subnavBtns.forEach(b => b.classList.toggle('active', b === btn));
        const subviews = [
          { id: 'atlasSubViewMap', view: 'map' },
          { id: 'atlasSubViewSkills', view: 'skills' },
          { id: 'atlasSubViewWorkshop', view: 'workshop' },
          { id: 'atlasSubViewTrials', view: 'trials' },
          { id: 'atlasSubViewChronicles', view: 'chronicles' },
          { id: 'atlasSubViewBazaar', view: 'bazaar' },
          { id: 'atlasSubViewMiro', view: 'miro' },
          { id: 'atlasSubViewGallery', view: 'gallery' },
        ];
        subviews.forEach(s => {
          const el = $(`#${s.id}`);
          if (el) el.style.display = (s.view === targetView) ? 'block' : 'none';
        });
      };
    });

    // Guarantee rich subviews fallbacks if backend state is initializing
    if (!atlasState.astrolabe) {
      atlasState.astrolabe = {
        unlockedCount: 2,
        totalCount: 5,
        skills: [
          { id: 'sk_vit', icon: '🌱', titleAr: 'يقظة الفجر الحيوية', titleEn: 'Dawn Awakening', isUnlocked: true, requirement: { labelAr: 'إنجاز عادة بدنية' }, mechanicalEffectAr: '+10% سرعة تجدد الحيوية' },
          { id: 'sk_wis', icon: '📜', titleAr: 'بصيرة التدبر والتأمل', titleEn: 'Insight Contemplation', isUnlocked: true, requirement: { labelAr: 'إنجاز ورد يومي' }, mechanicalEffectAr: '+15% اكتساب ذهب الملاذ' },
          { id: 'sk_ser', icon: '✨', titleAr: 'سكينة المساء الهادئ', titleEn: 'Evening Serenity', isUnlocked: false, requirement: { labelAr: 'جلسة هدوء مسائية' }, mechanicalEffectAr: 'حماية السلاسل من الانقطاع' },
          { id: 'sk_dis', icon: '⚔️', titleAr: 'عزيمة الخطوة الحاسمة', titleEn: 'Decisive Strike', isUnlocked: false, requirement: { labelAr: 'إتمام 3 عادات متتالية' }, mechanicalEffectAr: 'مضاعفة نقاط الخبرة' },
          { id: 'sk_fel', icon: '🤝', titleAr: 'ميثاق رفقاء الدرب', titleEn: 'Fellowship Accord', isUnlocked: false, requirement: { labelAr: 'مشاركة حكمة مع ميرو' }, mechanicalEffectAr: 'فتح حوارات خاصة مع الرفاق' }
        ]
      };
    }

    if (!atlasState.craftingProjects) {
      atlasState.craftingProjects = [
        { id: 'proj_terrace', icon: '🏛️', titleAr: 'ترميم مدرج الملاذ الحجري', titleEn: 'Sanctuary Terrace', isCompleted: false, canAfford: true, descriptionAr: 'إعادة بناء منصة الحجر العتيقة وتطهيرها من العتمة', cost: { aetherShards: 15, manuscriptScraps: 10, seedsOfLight: 5 }, benefitAr: 'زيادة سعة طاقة التركيز +1' },
        { id: 'proj_tome', icon: '📚', titleAr: 'تجليد مخطوطات الحكمة', titleEn: 'Tome Binding', isCompleted: true, canAfford: false, descriptionAr: 'حفظ سجلات المستكشفين في مجلد جلدي مذهب', cost: { aetherShards: 10, manuscriptScraps: 15, seedsOfLight: 0 }, benefitAr: 'كشف شظايا أسرار إضافية' },
        { id: 'proj_herbarium', icon: '🌿', titleAr: 'حديقة الأعشاب والسكينة', titleEn: 'Haven Herbarium', isCompleted: false, canAfford: false, descriptionAr: 'غرس بذور النور لتوليد إكسيرات استعادة الحيوية', cost: { aetherShards: 5, manuscriptScraps: 5, seedsOfLight: 20 }, benefitAr: 'تجديد 15 نقطة صحة يومياً' },
        { id: 'proj_beacon', icon: '🗼', titleAr: 'منارة إشعاع النور الكبرى', titleEn: 'Radiance Beacon', isCompleted: false, canAfford: false, descriptionAr: 'إيقاظ البرج الأسطوري لإضاءة آفاق شجرة العالم', cost: { aetherShards: 25, manuscriptScraps: 20, seedsOfLight: 15 }, benefitAr: 'فتح إقليم الأبراج الغارقة' }
      ];
    }

    if (!atlasState.trials) {
      atlasState.trials = [
        { id: 'trial_seven_dawns', titleAr: 'محاكمة السبعة فجرًا (Seven Dawns)', icon: '🛡️', currentSteps: 4, targetSteps: 7, isCompleted: false, descriptionAr: 'تثبيت عادة الصباح الباكر لسبعة أيام متتالية', rewardGold: 50, rewardXp: 120 },
        { id: 'trial_instant_strike', titleAr: 'محاكمة كسر التسويف (Instant Action)', icon: '⚔️', currentSteps: 6, targetSteps: 10, isCompleted: false, descriptionAr: 'البدء الفوري في أول 5 دقائق دون مماطلة', rewardGold: 70, rewardXp: 150 },
        { id: 'trial_evening_peace', titleAr: 'محاكمة صفاء المساء (Evening Peace)', icon: '🏛️', currentSteps: 5, targetSteps: 5, isCompleted: true, descriptionAr: 'إغلاق الشاشات والاسترخاء الهادئ قبل النوم', rewardGold: 40, rewardXp: 100 }
      ];
    }

    if (!atlasState.obstacles) {
      atlasState.obstacles = [
        { id: 'obs_fog', titleAr: 'ضباب التشتت الرقمي (Digital Fog)', icon: '🌫️', currentTier: 2, statusAr: 'المرحلة 2: التثبيت والاستقرار', descriptionAr: 'مقاومة الإشعارات العشوائية وحصر التصفح في أوقات محددة' },
        { id: 'obs_inertia', titleAr: 'صخرة التسويف والتردد (Rock of Inertia)', icon: '🪨', currentTier: 1, statusAr: 'المرحلة 1: الانفراج الأول', descriptionAr: 'تقسيم المهام الثقيلة إلى خطوات صغرى (Micro-Steps)' },
        { id: 'obs_fatigue', titleAr: 'سحاب الإرهاق وتقلب المزاج (Cloud of Fatigue)', icon: '🌧️', currentTier: 3, statusAr: 'المرحلة 3: الإتقان والتحول لأثر خامل', descriptionAr: 'النوم الكافي والراحة دون لوم النفس أو جلد الذات' }
      ];
    }

    if (!atlasState.rewards) {
      atlasState.rewards = [
        { id: 'rew_coffee', title: 'فنجان قهوة مختصة في مقهى هادئ', icon: '☕', cost: 50, canRedeem: true, isCustom: false },
        { id: 'rew_book', title: 'شراء كتاب فكري أو أدبي ملهم', icon: '📚', cost: 120, canRedeem: false, isCustom: false },
        { id: 'rew_walk', title: 'نزهة في أحضان الطبيعة والحدائق لساعتين', icon: '🌲', cost: 80, canRedeem: true, isCustom: false },
        { id: 'rew_gaming', title: 'جلسة ألعاب استرخاء بلا شعور بالذنب', icon: '🎮', cost: 60, canRedeem: true, isCustom: false },
        { id: 'rew_bath', title: 'جلسة استرخاء وراحة كاملة', icon: '🛁', cost: 40, canRedeem: true, isCustom: false }
      ];
    }

    if (!atlasState.chronicles) {
      atlasState.chronicles = [
        { id: 'chron_1', chapter: 1, titleAr: 'الفصل الأول: يقظة الملاذ وانطلاق الدرب', textAr: 'أضاءت خطواتك الأولى أرجاء الملاذ العتيق وارتفعت راية الاستمرار والصمود.', dateStr: 'اليوم', icon: '🌟' },
        { id: 'chron_2', chapter: 1, titleAr: 'همس ميرو الأول: طرد عتمة التردد', textAr: 'حين تختار الفعل الصادق، يتراجع ظل التسويف وينبثق نور الإنجاز في أفق الأطلس.', dateStr: 'أمس', icon: '🕊️' },
        { id: 'chron_3', chapter: 1, titleAr: 'تثبيت الوتد: ميثاق الاستمرار بلا لوم', textAr: 'العادة ليست عبئاً نثقله باللوم، بل رفيق دافئ ينمو بالرفق والاستمرار.', dateStr: 'منذ يومين', icon: '🏰' }
      ];
    }

    // 8. Phase 2: Astrolabe Behavioral Skills Grid
    const skillsGridEl = $('#atlasSkillsGrid');
    if (skillsGridEl && atlasState.astrolabe) {
      skillsGridEl.innerHTML = '';
      const skillsList = atlasState.astrolabe.skills || [];
      const skillsCountEl = $('#atlasSkillsCount');
      if (skillsCountEl) {
        skillsCountEl.textContent = `${atlasState.astrolabe.unlockedCount || 0} / ${atlasState.astrolabe.totalCount || 5} ${isEn ? 'Skills Active' : 'مهارات مفعلة'}`;
      }

      skillsList.forEach(skill => {
        const card = document.createElement('div');
        card.className = `atlas-skill-card ${skill.isUnlocked ? 'unlocked' : 'locked'}`;
        const req = skill.requirement || {};
        const rewardText = skill.materialReward
          ? Object.entries(skill.materialReward).map(([k, v]) => `+${v} ${k}`).join(', ')
          : '';

        card.innerHTML = `
          <div class="skill-header">
            <div class="skill-badge-group">
              <span class="skill-icon">${skill.icon}</span>
              <span class="skill-title">${isEn ? skill.titleEn : skill.titleAr}</span>
            </div>
            <span class="skill-status-tag ${skill.isUnlocked ? 'unlocked' : 'in-progress'}">
              ${skill.isUnlocked ? (isEn ? 'Unlocked' : 'مفعلة') : (isEn ? 'In Progress' : 'قيد الإنجاز')}
            </span>
          </div>
          <div class="skill-desc">${isEn ? skill.descriptionEn : skill.descriptionAr}</div>
          <div style="font-size: 11px; color: var(--text-muted); font-weight: 600;">
            ${isEn ? (req.labelEn || '') : (req.labelAr || '')}
          </div>
          <div class="skill-effect">
            ⚡ ${isEn ? skill.mechanicalEffectEn : skill.mechanicalEffectAr}
          </div>
        `;
        skillsGridEl.appendChild(card);
      });
    }

    // 9. Phase 2: Haven Restoration Workshop Projects
    const workshopGridEl = $('#atlasWorkshopGrid');
    if (workshopGridEl && atlasState.craftingProjects) {
      workshopGridEl.innerHTML = '';
      const projects = atlasState.craftingProjects || [];
      const completedCount = (atlasState.completedProjects || []).length;
      const projectsCountEl = $('#atlasProjectsCount');
      if (projectsCountEl) {
        projectsCountEl.textContent = `${completedCount} / ${projects.length} ${isEn ? 'Restored' : 'مشاريع مكتملة'}`;
      }

      projects.forEach(project => {
        const card = document.createElement('div');
        card.className = `atlas-workshop-card ${project.isCompleted ? 'completed' : ''}`;
        const cost = project.cost || {};

        card.innerHTML = `
          <div class="workshop-head">
            <div class="workshop-title-wrap">
              <span class="workshop-icon">${project.icon}</span>
              <span class="workshop-title">${isEn ? project.titleEn : project.titleAr}</span>
            </div>
            ${project.isCompleted ? `<span style="font-size: 11px; font-weight: 700; color: #15803d;">✅ ${isEn ? 'Restored' : 'تم الترميم'}</span>` : ''}
          </div>
          <div class="workshop-desc" style="font-size: 11.5px; color: var(--text-muted); line-height: 1.4;">
            ${isEn ? project.descriptionEn : project.descriptionAr}
          </div>
          <div class="workshop-cost-row">
            ${cost.aetherShards > 0 ? `<span class="workshop-cost-tag">💎 ${cost.aetherShards} ${isEn ? 'Crystals' : 'بلورات طاقة'}</span>` : ''}
            ${cost.manuscriptScraps > 0 ? `<span class="workshop-cost-tag">📜 ${cost.manuscriptScraps} ${isEn ? 'Scraps' : 'مخطوط'}</span>` : ''}
            ${cost.seedsOfLight > 0 ? `<span class="workshop-cost-tag">🌱 ${cost.seedsOfLight} ${isEn ? 'Seeds' : 'بذور'}</span>` : ''}
          </div>
          <div class="workshop-benefit">
            ✨ ${isEn ? project.benefitEn : project.benefitAr}
          </div>
          ${!project.isCompleted ? `
            <button type="button" class="workshop-craft-btn" ${project.canAfford ? '' : 'disabled'}>
              ${project.canAfford ? (isEn ? 'Craft & Restore' : 'رمّم الآن') : (isEn ? 'Materials Needed' : 'المواد غير كافية')}
            </button>
          ` : ''}
        `;

        const craftBtn = card.querySelector('.workshop-craft-btn');
        if (craftBtn && project.canAfford) {
          craftBtn.onclick = async () => {
            craftBtn.disabled = true;
            try {
              if (window.widgets?.atlas?.craftProject) {
                card.classList.add('card-action-success-fx');
                const res = await window.widgets.atlas.craftProject(project.id);
                if (res?.ok) {
                  setTimeout(() => renderAtlasPane(), 350);
                }
              }
            } catch (err) {
              console.error('[Atlas] Crafting failed:', err);
              craftBtn.disabled = false;
            }
          };
        }

        workshopGridEl.appendChild(card);
      });
    }

    // 10. Phase 2: Miro Alcove Multi-Modal Consultations
    const miroModeBtns = document.querySelectorAll('.miro-mode-btn');
    const miroBoxTitle = $('#atlasMiroConsultationTitle');
    const miroBoxContent = $('#atlasMiroConsultationContent');

    miroModeBtns.forEach(btn => {
      btn.onclick = async () => {
        const modeKey = btn.dataset.mode;
        btn.style.transform = 'scale(0.96)';
        setTimeout(() => { btn.style.transform = ''; }, 150);

        try {
          if (window.widgets?.atlas?.consultMiro) {
            const consultation = await window.widgets.atlas.consultMiro({
              modeKey,
              lang: state.language || 'ar',
            });
            if (consultation) {
              if (miroBoxTitle) miroBoxTitle.textContent = isEn ? consultation.titleEn : consultation.titleAr;
              if (miroBoxContent) miroBoxContent.textContent = `"${consultation.dialogue}"`;
              if (speechEl) speechEl.textContent = `"${consultation.dialogue}"`;
            }
          }
        } catch (err) {
          console.error('[Atlas] Miro consultation failed:', err);
        }
      };
    });

    // Interactive Ask Miro directly
    const askInput = $('#atlasMiroAskInput');
    const askBtn = $('#atlasMiroAskBtn');
    if (askBtn && askInput) {
      const handleAsk = async () => {
        const question = askInput.value.trim();
        if (!question) return;
        askBtn.disabled = true;
        const prevText = miroBoxContent ? miroBoxContent.textContent : '';
        if (miroBoxContent) miroBoxContent.textContent = isEn ? '"Miro is reflecting on the Weave..."' : '"ميرو يتأمل النسيج الحي ويصيغ المشورة..."';
        try {
          if (window.widgets?.atlas?.consultMiro) {
            const consultation = await window.widgets.atlas.consultMiro({
              modeKey: 'reflection',
              lang: state.language || 'ar',
              userQuestion: question,
            });
            if (consultation && consultation.dialogue) {
              if (miroBoxTitle) miroBoxTitle.textContent = isEn ? (consultation.isAiGenerated ? '✨ Miro AI Counsel' : consultation.titleEn) : (consultation.isAiGenerated ? '✨ مشورة ميرو الذكية' : consultation.titleAr);
              if (miroBoxContent) miroBoxContent.textContent = `"${consultation.dialogue}"`;
              if (speechEl) speechEl.textContent = `"${consultation.dialogue}"`;
              askInput.value = '';
            }
          }
        } catch (err) {
          console.error('[Atlas] Miro AI consultation failed:', err);
          if (miroBoxContent) miroBoxContent.textContent = prevText;
        } finally {
          askBtn.disabled = false;
        }
      };

      askBtn.onclick = handleAsk;
      askInput.onkeydown = (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          handleAsk();
        }
      };
    }

    // Daily Micro-Quest (مسار اليوم المقترح) Wiring
    const questCard = $('#atlasMiroDailyQuestCard');
    const questTitle = $('#atlasQuestTitle');
    const questDesc = $('#atlasQuestDesc');
    const questCompleteBtn = $('#atlasMiroCompleteQuestBtn');
    const questGenerateBtn = $('#atlasMiroDailyQuestBtn');

    const updateQuestCard = (quest) => {
      if (!questCard) return;
      if (!quest) {
        questCard.style.display = 'none';
        return;
      }
      questCard.style.display = 'flex';
      if (questTitle) questTitle.textContent = isEn ? quest.titleEn : quest.titleAr;
      if (questDesc) questDesc.textContent = isEn ? quest.descriptionEn : quest.descriptionAr;
      if (questCompleteBtn) {
        if (quest.completed) {
          questCompleteBtn.textContent = isEn ? '✓ Completed Today' : '✓ منجز لليوم';
          questCompleteBtn.classList.add('completed');
          questCompleteBtn.disabled = true;
        } else {
          questCompleteBtn.textContent = isEn ? '✨ Complete Daily Path' : '✨ إنجاز مسار اليوم';
          questCompleteBtn.classList.remove('completed');
          questCompleteBtn.disabled = false;
        }
      }
    };

    if (atlasState.miro?.dailyQuest) {
      updateQuestCard(atlasState.miro.dailyQuest);
    } else if (questCard) {
      questCard.style.display = 'none';
    }

    if (questGenerateBtn) {
      questGenerateBtn.onclick = async () => {
        questGenerateBtn.disabled = true;
        try {
          if (window.widgets?.atlas?.generateDailyQuest) {
            const quest = await window.widgets.atlas.generateDailyQuest(state.language || 'ar');
            if (quest) {
              updateQuestCard(quest);
              questCard.classList.add('card-action-success-fx');
              setTimeout(() => questCard.classList.remove('card-action-success-fx'), 1000);
            }
          }
        } catch (err) {
          console.error('[Atlas] Daily quest generation failed:', err);
        } finally {
          questGenerateBtn.disabled = false;
        }
      };
    }

    if (questCompleteBtn) {
      questCompleteBtn.onclick = async () => {
        questCompleteBtn.disabled = true;
        try {
          if (window.widgets?.atlas?.completeDailyQuest) {
            const res = await window.widgets.atlas.completeDailyQuest();
            if (res?.ok) {
              questCard.classList.add('card-action-success-fx');
              if (speechEl) speechEl.textContent = isEn ? '"Bravo! You fulfilled the daily path and preserved momentum."' : '"رائع! أتممت مسار اليوم وحفظت تدفق الزخم بامتياز."';
              setTimeout(() => renderAtlasPane(), 400);
            }
          }
        } catch (err) {
          console.error('[Atlas] Complete daily quest failed:', err);
          questCompleteBtn.disabled = false;
        }
      };
    }

    // Wisdom Archive (سجل استشارات ميرو) Drawer Wiring
    const historyBtn = $('#atlasMiroHistoryBtn');
    const historyDrawer = $('#atlasMiroHistoryDrawer');
    const historyCloseBtn = $('#atlasMiroHistoryCloseBtn');
    const historyList = $('#atlasMiroHistoryList');

    const renderHistoryDrawer = async () => {
      if (!historyList) return;
      historyList.innerHTML = '';
      let history = atlasState.miro?.consultationHistory || [];
      if (window.widgets?.atlas?.getMiroHistory) {
        try {
          const freshHistory = await window.widgets.atlas.getMiroHistory();
          if (Array.isArray(freshHistory)) history = freshHistory;
        } catch (_) { }
      }

      if (history.length === 0) {
        historyList.innerHTML = `
          <div style="font-size: 12px; color: #94a3b8; text-align: center; padding: 16px;">
            ${isEn ? 'No consultations archived yet. Ask Miro anything anytime.' : 'لم تُسجل استشارات بعد... اسأل ميرو أو استشره في أي وقت.'}
          </div>
        `;
        return;
      }

      history.forEach(item => {
        const entryEl = document.createElement('div');
        entryEl.className = 'history-entry';
        const timeStr = item.timestamp ? new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
        entryEl.innerHTML = `
          ${item.userQuestion ? `<div class="history-entry-q">❓ ${item.userQuestion}</div>` : ''}
          <div class="history-entry-a">✨ "${item.dialogue}"</div>
          <div class="history-entry-meta">
            <span>🏷️ ${isEn ? (item.titleEn || item.modeKey) : (item.titleAr || item.modeKey)}</span>
            ${item.isAiGenerated ? '<span style="color: #38bdf8;">• ✨ AI</span>' : ''}
            <span>• ⏰ ${timeStr}</span>
          </div>
        `;
        historyList.appendChild(entryEl);
      });
    };

    if (historyBtn && historyDrawer) {
      historyBtn.onclick = () => {
        const isHidden = historyDrawer.style.display === 'none';
        historyDrawer.style.display = isHidden ? 'block' : 'none';
        if (isHidden) renderHistoryDrawer();
      };
    }

    if (historyCloseBtn && historyDrawer) {
      historyCloseBtn.onclick = () => {
        historyDrawer.style.display = 'none';
      };
    }

    // 11. Phase 3: Major Trials (Boss Replacement with Luminous Progression)
    const trialsGridEl = $('#atlasTrialsGrid');
    if (trialsGridEl && Array.isArray(atlasState.trials)) {
      trialsGridEl.innerHTML = '';
      atlasState.trials.forEach(trial => {
        const card = document.createElement('div');
        card.className = `atlas-trial-card ${trial.isCompleted ? 'completed' : ''}`;
        const rew = trial.rewards || {};
        const canClaim = !trial.isCompleted && (trial.currentSteps >= trial.requiredSteps);

        card.innerHTML = `
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <div style="display: flex; align-items: center; gap: 10px;">
              <span style="font-size: 24px; filter: drop-shadow(0 0 6px #38bdf8);">${trial.icon}</span>
              <div>
                <div style="font-size: 13.5px; font-weight: 800; color: #f8fafc;">${isEn ? trial.titleEn : trial.titleAr}</div>
                <div style="font-size: 10.5px; color: #94a3b8;">🏛️ ${isEn ? trial.monumentNameEn : trial.monumentNameAr}</div>
              </div>
            </div>
            ${trial.isCompleted ? `<span style="font-size: 11px; font-weight: 800; color: #34d399; background: rgba(52, 211, 153, 0.15); padding: 3px 8px; border-radius: 6px; border: 1px solid rgba(52, 211, 153, 0.4);">✅ ${isEn ? 'Conquered' : 'مكتملة ومُشيدة'}</span>` : ''}
          </div>
          <div style="font-size: 11.5px; color: #cbd5e1; line-height: 1.5;">${isEn ? trial.descriptionEn : trial.descriptionAr}</div>
          <div class="trial-progress-bar">
            <div class="trial-progress-fill" style="width: ${trial.progressPercent || 0}%"></div>
          </div>
          <div style="display: flex; align-items: center; justify-content: space-between; font-size: 11px; font-weight: 700;">
            <span style="color: #94a3b8;">${trial.currentSteps} / ${trial.requiredSteps} ${isEn ? 'Faithful Steps' : 'خطوات صادقة'}</span>
            <span style="color: #38bdf8;">${trial.progressPercent}%</span>
          </div>
          <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px; margin-top: 4px;">
            <div style="display: flex; gap: 6px; flex-wrap: wrap;">
              ${rew.havenGold ? `<span class="workshop-cost-tag">🪙 +${rew.havenGold}</span>` : ''}
              ${rew.aetherShards ? `<span class="workshop-cost-tag">💎 +${rew.aetherShards}</span>` : ''}
              ${rew.manuscriptScraps ? `<span class="workshop-cost-tag">📜 +${rew.manuscriptScraps}</span>` : ''}
              ${rew.seedsOfLight ? `<span class="workshop-cost-tag">🌱 +${rew.seedsOfLight}</span>` : ''}
            </div>
            ${canClaim ? `
              <button type="button" class="dash-action-btn primary trial-claim-btn" style="padding: 4px 12px; font-size: 11px;">
                🏆 ${isEn ? 'Claim Monument' : 'استلام النصب والمكافأة'}
              </button>
            ` : ''}
          </div>
        `;

        const claimBtn = card.querySelector('.trial-claim-btn');
        if (claimBtn) {
          claimBtn.onclick = async () => {
            claimBtn.disabled = true;
            try {
              if (window.widgets?.atlas?.completeTrial) {
                card.classList.add('card-action-success-fx');
                const res = await window.widgets.atlas.completeTrial(trial.id);
                if (res?.ok) {
                  if (speechEl) speechEl.textContent = isEn ? `"Monument erect! A major milestone carved into the Haven."` : `"ارتفع نُصب الملاذ! خطوة تاريخية كبرى أضاءت عوالم الأطلس."`;
                  setTimeout(() => renderAtlasPane(), 400);
                }
              }
            } catch (err) {
              console.error('[Atlas] Complete trial failed:', err);
              claimBtn.disabled = false;
            }
          };
        }

        trialsGridEl.appendChild(card);
      });
    }

    // 12. Phase 3: Living Obstacles & 3-Tier Dynamic Progression
    const obstaclesGridEl = $('#atlasObstaclesGrid');
    if (obstaclesGridEl && Array.isArray(atlasState.obstacles)) {
      obstaclesGridEl.innerHTML = '';
      atlasState.obstacles.forEach(obs => {
        const card = document.createElement('div');
        card.className = `atlas-obstacle-card ${obs.isDormantRelic ? 'relic' : ''}`;
        const tier = obs.currentTier || 0;

        const strategiesOptions = (obs.availableStrategies || []).map(s => `
          <option value="${s.id}">${isEn ? s.nameEn : s.nameAr}</option>
        `).join('');

        card.innerHTML = `
          <div style="display: flex; align-items: center; justify-content: space-between;">
            <div style="font-size: 13.5px; font-weight: 800; color: #f8fafc;">${isEn ? obs.nameEn : obs.nameAr}</div>
            <span class="obstacle-tier-badge tier-${tier}">
              ${obs.isDormantRelic ? (isEn ? '🏺 Dormant Relic' : '🏺 أثر تاريخي خامل') : (isEn ? `Tier ${tier}/3` : `المرحلة ${tier}/3`)}
            </span>
          </div>
          <div style="font-size: 11.5px; color: #cbd5e1; line-height: 1.5;">${isEn ? obs.descriptionEn : obs.descriptionAr}</div>
          
          <div class="obstacle-stepper">
            <div class="stepper-step ${tier >= 1 ? 'completed' : (tier === 0 ? 'active' : '')}">${isEn ? '1. Breakthrough ⚡' : '1. الانفراج ⚡'}</div>
            <div class="stepper-step ${tier >= 2 ? 'completed' : (tier === 1 ? 'active' : '')}">${isEn ? '2. Stabilize 🛡️' : '2. التثبيت 🛡️'}</div>
            <div class="stepper-step ${tier >= 3 ? 'completed' : (tier === 2 ? 'active' : '')}">${isEn ? '3. Dormant 🏺' : '3. أثر خامل 🏺'}</div>
          </div>

          ${!obs.isDormantRelic ? `
            <div style="display: flex; gap: 8px; margin-top: 6px; flex-wrap: wrap;">
              <select class="obstacle-strategy-select" style="flex: 1;">
                ${strategiesOptions}
              </select>
              <button type="button" class="obstacle-advance-btn">${isEn ? 'Apply Strategy ➔' : 'تطبيق الاستراتيجية ➔'}</button>
            </div>
          ` : `
            <div style="font-size: 11px; color: #c084fc; background: rgba(168, 85, 247, 0.12); border: 1px solid rgba(168, 85, 247, 0.35); padding: 6px 10px; border-radius: 8px; line-height: 1.4;">
              🏛️ ${isEn ? 'Preserved peacefully in the Haven Relics Vault as a beacon of lifelong calm.' : 'رُوّض بنجاح وتحول إلى أثر تاريخي هادئ في خزانة الملاذ؛ يمنحك ثباتاً وسكينة دائمة.'}
            </div>
          `}
        `;

        const advBtn = card.querySelector('.obstacle-advance-btn');
        const sel = card.querySelector('.obstacle-strategy-select');
        if (advBtn && sel) {
          advBtn.onclick = async () => {
            advBtn.disabled = true;
            try {
              if (window.widgets?.atlas?.advanceObstacle) {
                card.classList.add('card-action-success-fx');
                const res = await window.widgets.atlas.advanceObstacle({
                  obstacleKey: obs.id,
                  strategyKey: sel.value,
                });
                if (res?.ok) {
                  setTimeout(() => renderAtlasPane(), 400);
                }
              }
            } catch (err) {
              console.error('[Atlas] Advance obstacle failed:', err);
              advBtn.disabled = false;
            }
          };
        }

        obstaclesGridEl.appendChild(card);
      });
    }

    // 13. Haven Sanctuary: Monuments & Dormant Relics Vault Rendering
    const sanctuaryMonumentsGrid = $('#atlasSanctuaryMonumentsGrid');
    if (sanctuaryMonumentsGrid) {
      sanctuaryMonumentsGrid.innerHTML = '';
      const monuments = atlasState.havenFacilities?.monuments || [];
      if (monuments.length === 0) {
        sanctuaryMonumentsGrid.innerHTML = `
          <div style="font-size: 11.5px; color: #94a3b8; text-align: center; padding: 12px; line-height: 1.5;">
            ${isEn ? 'No monuments erected yet. Fulfill Major Trials to raise landmarks in the Haven.' : 'لم يرتفع نُصب بعد... أنجز المحاكمات الكبرى لتشييد شواهد الملاذ الشامخة.'}
          </div>
        `;
      } else {
        monuments.forEach(m => {
          const item = document.createElement('div');
          item.className = 'monument-display-card';
          item.innerHTML = `
            <div class="monument-icon">${m.icon || '🏛️'}</div>
            <div>
              <div class="monument-title">${isEn ? (m.nameEn || m.nameAr) : (m.nameAr || m.nameEn)}</div>
              <div class="monument-desc">${isEn ? (m.loreEn || 'A lasting beacon of personal excellence.') : (m.loreAr || 'شاهد خالد على الاستقامة والسعي الصادق.')}</div>
            </div>
          `;
          sanctuaryMonumentsGrid.appendChild(item);
        });
      }
    }

    const sanctuaryRelicsGrid = $('#atlasSanctuaryRelicsGrid');
    if (sanctuaryRelicsGrid) {
      sanctuaryRelicsGrid.innerHTML = '';
      const relics = atlasState.obstaclesState?.dormantRelics || [];
      if (relics.length === 0) {
        sanctuaryRelicsGrid.innerHTML = `
          <div style="font-size: 11.5px; color: #94a3b8; text-align: center; padding: 12px; line-height: 1.5;">
            ${isEn ? 'No dormant relics archived yet. Master obstacles to Stage 3 to preserve them peacefully.' : 'لا توجد آثار خاملة بعد... روّض العراقيل إلى المستوى الثالث لتحويلها إلى آثار سلام.'}
          </div>
        `;
      } else {
        relics.forEach(rel => {
          const item = document.createElement('div');
          item.className = 'relic-display-card';
          const rName = typeof rel === 'string' ? rel : (rel.name || rel.id);
          item.innerHTML = `
            <div class="relic-icon">🏺</div>
            <div>
              <div class="relic-title">${rName}</div>
              <div class="relic-note">${isEn ? 'Mastered friction resting peacefully in the vault.' : 'عائق تم ترويضه بالكامل واستقر كأثر حكمة وسلام.'}</div>
            </div>
          `;
          sanctuaryRelicsGrid.appendChild(item);
        });
      }
    }

    // 14. Phase 3: Chronicles Journal
    const chroniclesListEl = $('#atlasChroniclesList');
    if (chroniclesListEl && Array.isArray(atlasState.chronicles)) {
      chroniclesListEl.innerHTML = '';
      if (atlasState.chronicles.length === 0) {
        chroniclesListEl.innerHTML = `
          <div style="text-align: center; color: var(--text-muted); font-size: 12px; padding: 20px;">
            ${isEn ? 'The chronicle pages await your first steps in the First Haven.' : 'صفحات السجل بانتظار خطواتك الأولى لتسطير فصول الأطلس.'}
          </div>
        `;
      } else {
        atlasState.chronicles.slice(0, 30).forEach(entry => {
          const item = document.createElement('div');
          item.className = 'atlas-chronicle-item';
          const timeStr = entry.timestamp ? new Date(entry.timestamp).toLocaleDateString(state.language === 'en' ? 'en-US' : 'ar-EG', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
          item.innerHTML = `
            <div class="chronicle-item-head">
              <span class="chronicle-item-title"><span>${entry.icon || '📜'}</span> <span>${entry.title || ''}</span></span>
              <span class="chronicle-item-time">${timeStr}</span>
            </div>
            <div class="chronicle-item-text">${entry.text || ''}</div>
          `;
          chroniclesListEl.appendChild(item);
        });
      }
    }

    // 15. Phase 3: Rewards Bazaar (Real-World Intrinsic Flourishing)
    const bazaarGridEl = $('#atlasBazaarGrid');
    if (bazaarGridEl && Array.isArray(atlasState.rewards)) {
      bazaarGridEl.innerHTML = '';
      atlasState.rewards.forEach(r => {
        const card = document.createElement('div');
        card.className = 'atlas-bazaar-card';
        const isCustom = r.isCustom || (!String(r.id).startsWith('PRESET_'));
        const goldDeficit = Math.max(0, (r.cost || 0) - (wf.havenGold || 0));

        card.innerHTML = `
          <div class="bazaar-card-head" style="display: flex; align-items: center; justify-content: space-between;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="font-size: 22px;">${r.icon || '🎁'}</span>
              <span style="font-size: 13.5px; font-weight: 800; color: #f8fafc;">${isEn ? (r.titleEn || r.titleAr) : (r.titleAr || r.titleEn)}</span>
            </div>
            <div style="display: flex; align-items: center; gap: 6px;">
              <span style="font-size: 12px; font-weight: 800; color: #fde047; background: rgba(251, 191, 36, 0.15); padding: 2px 8px; border-radius: 6px; border: 1px solid rgba(251, 191, 36, 0.4);">🪙 ${r.cost}</span>
              ${isCustom ? `<button type="button" class="bazaar-delete-btn" title="${isEn ? 'Delete Custom Reward' : 'حذف المكافأة'}">✕</button>` : ''}
            </div>
          </div>
          <div style="font-size: 11.5px; color: #cbd5e1; line-height: 1.4;">${isEn ? (r.descriptionEn || r.descriptionAr) : (r.descriptionAr || r.descriptionEn)}</div>
          <button type="button" class="bazaar-redeem-btn" ${r.canAfford ? '' : 'disabled'}>
            ${r.canAfford ? (isEn ? 'Redeem Treat 🪙' : 'استرداد المكافأة 🪙') : (isEn ? `Need ${goldDeficit} more gold` : `ينقصك ${goldDeficit} ذهب`)}
          </button>
        `;

        const delBtn = card.querySelector('.bazaar-delete-btn');
        if (delBtn) {
          delBtn.onclick = async () => {
            if (await window.UI.confirmDelete({ title: isEn ? 'Delete this custom reward?' : 'هل تريد حذف هذه المكافأة المخصصة؟' })) {
              try {
                if (window.widgets?.atlas?.deleteReward) {
                  await window.widgets.atlas.deleteReward(r.id);
                  renderAtlasPane();
                }
              } catch (err) {
                console.error('[Atlas] Delete reward failed:', err);
              }
            }
          };
        }

        const redeemBtn = card.querySelector('.bazaar-redeem-btn');
        if (redeemBtn && r.canAfford) {
          redeemBtn.onclick = async () => {
            redeemBtn.disabled = true;
            try {
              if (window.widgets?.atlas?.redeemReward) {
                card.classList.add('card-action-success-fx');
                const res = await window.widgets.atlas.redeemReward(r.id);
                if (res?.ok) {
                  if (speechEl) speechEl.textContent = isEn ? `"Splendid! Enjoy your well-earned reward."` : `"هنيئاً لك! استمتع بمكافأتك المستحقة بكل بهجة وسرور."`;
                  setTimeout(() => renderAtlasPane(), 400);
                }
              }
            } catch (err) {
              console.error('[Atlas] Redeem failed:', err);
              redeemBtn.disabled = false;
            }
          };
        }

        bazaarGridEl.appendChild(card);
      });
    }

    const openRewardBtn = $('#atlasOpenRewardModalBtn');
    if (openRewardBtn) {
      openRewardBtn.onclick = () => {
        const modal = $('#addRewardModal');
        if (modal) modal.hidden = false;
      };
    }

    // 15. Phase 3: Miro Memory & Privacy Sovereignty
    const miroMem = atlasState.miroMemory || {};
    const dims = miroMem.dimensions || {};
    const kEl = $('#miroDimKnowledge'); if (kEl) kEl.textContent = `${isEn ? 'Level' : 'المستوى'} ${dims.knowledge || 1}`;
    const rEl = $('#miroDimRelationship'); if (rEl) rEl.textContent = `${isEn ? 'Level' : 'المستوى'} ${dims.relationship || 1}`;
    const eEl = $('#miroDimExpression'); if (eEl) eEl.textContent = `${isEn ? 'Level' : 'المستوى'} ${dims.expression || 1}`;

    const notesListEl = $('#atlasMiroNotesList');
    if (notesListEl) {
      notesListEl.innerHTML = '';
      const notes = miroMem.notes || [];
      if (notes.length === 0) {
        notesListEl.innerHTML = `
          <div style="font-size: 11px; color: var(--text-muted); padding: 8px;">
            ${isEn ? 'No personal context notes saved. Miro observes only what you explicitly provide.' : 'لا توجد ملاحظات شخصية محفوظة. لا يسجل ميرو إلا ما تدونه بنفسك.'}
          </div>
        `;
      } else {
        notes.forEach(note => {
          const row = document.createElement('div');
          row.className = 'miro-note-item';
          row.innerHTML = `
            <span>"${note.text}"</span>
            <button type="button" class="icon-btn" title="${isEn ? 'Delete Note' : 'حذف الملاحظة'}" style="font-size: 11px; color: #ef4444;">✕</button>
          `;
          const delBtn = row.querySelector('.icon-btn');
          if (delBtn) {
            delBtn.onclick = async () => {
              try {
                if (window.widgets?.atlas?.deleteMiroNote) {
                  await window.widgets.atlas.deleteMiroNote(note.id);
                  renderAtlasPane();
                }
              } catch (err) {
                console.error('[Atlas] Delete note failed:', err);
              }
            };
          }
          notesListEl.appendChild(row);
        });
      }
    }

    const addNoteBtn = $('#atlasMiroAddNoteBtn');
    const noteInput = $('#atlasMiroNoteInput');
    if (addNoteBtn && noteInput) {
      addNoteBtn.onclick = async () => {
        const text = (noteInput.value || '').trim();
        if (!text) return;
        noteInput.value = '';
        try {
          if (window.widgets?.atlas?.addMiroNote) {
            await window.widgets.atlas.addMiroNote({ text });
            renderAtlasPane();
          }
        } catch (err) {
          console.error('[Atlas] Add note failed:', err);
        }
      };
    }

    const resetMemBtn = $('#atlasMiroResetMemoryBtn');
    if (resetMemBtn) {
      resetMemBtn.onclick = async () => {
        const confirmed = await window.UI.confirmDialog(isEn ? 'Reset Miro memory? Your habit records will remain untouched.' : 'هل تريد مسح ذاكرة ميرو والملاحظات؟ ستبقى سجلات عاداتك وإنجازاتك سالمة بالكامل.');
        if (confirmed) {
          try {
            if (window.widgets?.atlas?.resetMiroMemory) {
              await window.widgets.atlas.resetMiroMemory();
              renderAtlasPane();
            }
          } catch (err) {
            console.error('[Atlas] Reset memory failed:', err);
          }
        }
      };
    }
  }


    return {
      render: () => renderAtlasPane(),
      getState: () => atlasState,
    };
  },
};
