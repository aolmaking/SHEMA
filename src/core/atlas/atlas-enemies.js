'use strict';

/**
 * The Living Atlas (أطلس العوالم الحيّة)
 * Region Enemies & Boss System · Version 1.0
 * 
 * Each region features:
 * - Minor enemies: thematic antagonists representing inner/behavioral obstacles
 * - Region Boss: a major antagonist requiring sustained real-life growth to defeat
 * - Defeat conditions tied to real habit/streak/affinity data
 * - Rich narrative backstories in both Arabic and English
 * 
 * Enemies are NOT arbitrary — they mirror real psychological barriers
 * the player must overcome through genuine habit development.
 */

// ============================================================================
// REGION ENEMIES CATALOG
// ============================================================================

const ATLAS_REGION_ENEMIES = Object.freeze({

  // ═══════════════════════════════════════════════════════════════════════════
  // REGION 1: الملاذ الأول (Haven) — Level 1
  // ═══════════════════════════════════════════════════════════════════════════
  haven: {
    regionId: 'haven',
    regionNameAr: 'الملاذ الأول',
    regionNameEn: 'First Haven',
    levelRange: [1, 1],
    minions: [
      {
        id: 'FOG_OF_HESITATION',
        nameAr: 'ضباب التردد',
        nameEn: 'Fog of Hesitation',
        type: 'minion',
        region: 'haven',
        icon: '🌫️',
        storyAr: 'ضباب رمادي شاحب يتسلل من شقوق الأرض في الملاذ الأول، يهمس للمستكشف: "لست مستعداً بعد... ابدأ غداً". يتغذى على التأخير ويزداد كثافة مع كل يوم يمر دون فعل.',
        storyEn: 'A pale grey mist seeping from cracks in Haven\'s ground, whispering: "You\'re not ready yet... start tomorrow." It feeds on delay and grows thicker with each idle day.',
        descAr: 'يمثل حاجز البدء — ذلك الصوت الداخلي الذي يقنعك بتأجيل الخطوة الأولى.',
        descEn: 'Represents the starting barrier — that inner voice convincing you to postpone the first step.',
        defeatCondition: { type: 'habit_completion', count: 3, description: 'أكمل 3 عادات في يوم واحد' },
        rewardsOnDefeat: { xp: 30, gold: 15, shards: 5 },
        artRef: null,
      },
      {
        id: 'WHISPERS_OF_PROCRASTINATION',
        nameAr: 'همسات التسويف',
        nameEn: 'Whispers of Procrastination',
        type: 'minion',
        region: 'haven',
        icon: '👤',
        storyAr: 'ظلال ناعمة تتراقص على جدران الملاذ عند حلول المساء، تغني أغنية مخدرة: "هناك وقت كثير... استرخِ الآن، واعمل لاحقاً". كل ظل يمثل مهمة مؤجلة تراكمت.',
        storyEn: 'Soft shadows dancing on Haven\'s walls at dusk, singing a lulling song: "There\'s plenty of time... relax now, work later." Each shadow is a postponed task piling up.',
        descAr: 'يمثل تراكم التأجيل — كل همسة تضيف مهمة أخرى إلى القائمة المتأخرة.',
        descEn: 'Represents accumulating postponement — each whisper adds another overdue task to the pile.',
        defeatCondition: { type: 'streak', days: 3, description: 'حافظ على سلسلة 3 أيام متتالية' },
        rewardsOnDefeat: { xp: 35, gold: 20, shards: 5 },
        artRef: null,
      },
    ],
    boss: {
      id: 'STONE_THRESHOLD_GUARDIAN',
      nameAr: 'حارس العتبة الحجري',
      nameEn: 'The Stone Threshold Guardian',
      type: 'boss',
      region: 'haven',
      icon: '🗿',
      storyAr: 'تمثال حجري قديم مهيب يقف عند بوابة الملاذ الأول، محاطاً بجذور أشجار متحجرة. لا يتحرك ولا يهاجم — بل يرفض ببساطة أن يفتح الباب. عيناه الحجريتان تراقبان بصمت، تقيسان إن كان المستكشف جاداً حقاً في رحلته أم مجرد زائر عابر. قصته تروي أنه كان مستكشفاً عظيماً فقدَ إيمانه بقدرته على التغيير، فتحوّل هو نفسه إلى حجر — عتبة يجب تخطيها. لا يُهزم بالقوة بل بالإثبات: سبعة أيام متتالية من الالتزام الصادق.',
      storyEn: 'An ancient towering stone statue standing at Haven\'s gate, wrapped in petrified roots. It doesn\'t attack — it simply refuses to open the door. Its stone eyes silently watch, measuring whether the Wayfinder is truly committed or merely a passing visitor. Legend says it was once a great explorer who lost faith in his ability to change, turning himself to stone — a threshold that must be crossed. It\'s not defeated by force but by proof: seven consecutive days of honest commitment.',
      descAr: 'يمثل حاجز البداية الحقيقية — إثبات أنك جاد في التغيير وليس مجرد تجربة عابرة.',
      descEn: 'Represents the barrier of true beginning — proving you\'re serious about change, not just passing through.',
      defeatCondition: {
        type: 'compound',
        conditions: [
          { type: 'streak', days: 7, description: 'حافظ على سلسلة 7 أيام متتالية' },
          { type: 'level', minLevel: 2, description: 'ابلغ المستوى الثاني' },
        ],
      },
      phases: [
        { hp: 30, nameAr: 'المقاومة الصامتة', nameEn: 'Silent Resistance', descAr: 'الحارس لا يتحرك — مقاومته هي الثبات ذاته.' },
        { hp: 40, nameAr: 'اختبار النية', nameEn: 'Trial of Intent', descAr: 'عيناه تتوهجان وتسأل: هل أنت صادق في رحلتك؟' },
        { hp: 30, nameAr: 'الانشقاق', nameEn: 'The Cracking', descAr: 'شقوق تظهر في جسده الحجري — دليل على أنك أثبت نفسك.' },
      ],
      rewardsOnDefeat: { xp: 150, gold: 100, shards: 25, manuscriptScraps: 10 },
      artRef: '17_giant_stone_face_ruins.jpg',
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // REGION 2: غابات الهمس (Whispering Woods) — Levels 2-3
  // ═══════════════════════════════════════════════════════════════════════════
  whispering_woods: {
    regionId: 'whispering_woods',
    regionNameAr: 'غابات الهمس',
    regionNameEn: 'Whispering Woods',
    levelRange: [2, 3],
    minions: [
      {
        id: 'SHADOWS_OF_DOUBT',
        nameAr: 'ظلال الشك',
        nameEn: 'Shadows of Doubt',
        type: 'minion',
        region: 'whispering_woods',
        icon: '👥',
        storyAr: 'مخلوقات من ظلام نقي تتشكل بين أشجار الغابة، تأخذ شكل نسخة معاكسة من المستكشف نفسه. تهمس بكل ما يخشاه: "لن تنجح"، "الآخرون أفضل منك"، "انظر كم حاولت وفشلت". كل شك يغذي ظلاً جديداً.',
        storyEn: 'Pure darkness creatures forming between the forest trees, taking the shape of the Wayfinder\'s inverse self. They whisper every fear: "You won\'t succeed," "Others are better," "Look how many times you tried and failed." Each doubt feeds a new shadow.',
        descAr: 'يمثل الشك الذاتي والمقارنة المدمرة — المعركة مع صوت الناقد الداخلي.',
        descEn: 'Represents self-doubt and destructive comparison — the battle with the inner critic.',
        defeatCondition: { type: 'habit_completion', count: 5, description: 'أكمل 5 عادات مختلفة في يوم واحد' },
        rewardsOnDefeat: { xp: 50, gold: 25, shards: 8 },
        artRef: '12_woodland_echoes_shadow_spirits.jpg',
      },
      {
        id: 'ROOTS_OF_RELAPSE',
        nameAr: 'جذور الارتداد',
        nameEn: 'Roots of Relapse',
        type: 'minion',
        region: 'whispering_woods',
        icon: '🌿',
        storyAr: 'جذور أرضية حية تتحرك ببطء وتلتف حول قدمي المستكشف، تحاول سحبه للخلف نحو أنماطه القديمة. كلما تقدم خطوة شدّته جذور جديدة. ليست شريرة — بل هي نداء الألفة والراحة القديمة التي تقاوم التغيير.',
        storyEn: 'Living ground roots moving slowly, wrapping around the Wayfinder\'s feet, trying to pull them back toward old patterns. For every step forward, new roots tug backward. They\'re not evil — they\'re the call of familiar comfort resisting change.',
        descAr: 'يمثل الارتداد للعادات القديمة — قوة الألفة التي تقاوم كل تغيير جديد.',
        descEn: 'Represents relapse to old habits — the force of familiarity resisting every new change.',
        defeatCondition: { type: 'streak', days: 7, description: 'حافظ على سلسلة 7 أيام متتالية' },
        rewardsOnDefeat: { xp: 55, gold: 30, shards: 8 },
        artRef: null,
      },
      {
        id: 'PHANTOMS_OF_COMPARISON',
        nameAr: 'أشباح المقارنة',
        nameEn: 'Phantoms of Comparison',
        type: 'minion',
        region: 'whispering_woods',
        icon: '👻',
        storyAr: 'أشباح شفافة تظهر بين الأشجار، تأخذ أشكال أشخاص يبدون أكثر نجاحاً وإنجازاً. تعرض إنجازاتهم الخيالية بمرايا ضبابية، لتجعل المستكشف يشعر بأنه متأخر عن الجميع. لكنها مجرد أوهام — مرايا مشوهة لا تعكس الحقيقة.',
        storyEn: 'Transparent phantoms appearing between trees, taking the form of seemingly more successful people. They display fictional achievements in foggy mirrors, making the Wayfinder feel they\'re falling behind everyone. But they\'re mere illusions — distorted mirrors reflecting nothing real.',
        descAr: 'يمثل فخ المقارنة — الأوهام التي تجعلك تشعر أنك أقل من الآخرين.',
        descEn: 'Represents the comparison trap — illusions making you feel less than others.',
        defeatCondition: { type: 'affinity_balance', minPerAffinity: 3, description: 'اكسب 3 نقاط على الأقل في كل مجال من المجالات الأربعة' },
        rewardsOnDefeat: { xp: 60, gold: 30, shards: 10 },
        artRef: '10_shadow_confrontation_ink_wash.jpg',
      },
    ],
    boss: {
      id: 'THE_INVERTED_SAGE',
      nameAr: 'الحكيم المقلوب',
      nameEn: 'The Inverted Sage',
      type: 'boss',
      region: 'whispering_woods',
      icon: '🦉',
      storyAr: 'حكيم غابة قديم كان يوماً مرشداً عظيماً، لكنه سقط في فخ الكمالية — أصبح يرفض كل شيء لا يصل للمثالية. تحوّل من معلم إلى ناقد لا يرضيه شيء. جسده ملتف بين أغصان شجرة عملاقة مقلوبة، رأسه للأسفل، يرى العالم معكوساً. يعتقد أن أي تقدم ناقص لا قيمة له. هزيمته لا تأتي بالقوة بل بإثبات أن التقدم التدريجي غير المثالي أقوى من الكمال المشلول.',
      storyEn: 'An ancient forest sage who was once a great guide, but fell into the perfectionism trap — rejecting everything that wasn\'t ideal. He transformed from teacher to unappeasable critic. His body is intertwined in a giant inverted tree, head downward, seeing the world backwards. He believes any incomplete progress is worthless. He\'s not defeated by force but by proving that imperfect gradual progress is stronger than paralyzed perfection.',
      descAr: 'يمثل فخ الكمالية — الصوت الذي يقول "إذا لم تفعلها بشكل مثالي فلا تفعلها أبداً".',
      descEn: 'Represents the perfectionism trap — the voice saying "if you can\'t do it perfectly, don\'t do it at all."',
      defeatCondition: {
        type: 'compound',
        conditions: [
          { type: 'streak', days: 14, description: 'حافظ على سلسلة 14 يوماً متتالياً' },
          { type: 'multi_habit', minHabits: 3, description: 'حافظ على 3 عادات نشطة على الأقل' },
          { type: 'level', minLevel: 3, description: 'ابلغ المستوى الثالث' },
        ],
      },
      phases: [
        { hp: 40, nameAr: 'الازدراء الصامت', nameEn: 'Silent Contempt', descAr: 'ينظر إليك من الأعلى باحتقار: "هذا ليس كافياً".' },
        { hp: 50, nameAr: 'مرآة العيوب', nameEn: 'Mirror of Flaws', descAr: 'يعكس لك كل هفوة وكل يوم ناقص — محاولاً إقناعك بأنك فشلت.' },
        { hp: 50, nameAr: 'الانقلاب', nameEn: 'The Inversion', descAr: 'الشجرة المقلوبة تعتدل — الحكيم يرى العالم بوضوح أخيراً.' },
      ],
      rewardsOnDefeat: { xp: 300, gold: 200, shards: 50, manuscriptScraps: 25 },
      artRef: null,
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // REGION 3: قمم الصقيع (Ironfrost Peaks) — Levels 4-5
  // ═══════════════════════════════════════════════════════════════════════════
  ironfrost_peaks: {
    regionId: 'ironfrost_peaks',
    regionNameAr: 'قمم الصقيع الحديدي',
    regionNameEn: 'Ironfrost Peaks',
    levelRange: [4, 5],
    minions: [
      {
        id: 'STORM_OF_BURNOUT',
        nameAr: 'عاصفة الإرهاق',
        nameEn: 'Storm of Burnout',
        type: 'minion',
        region: 'ironfrost_peaks',
        icon: '⛈️',
        storyAr: 'عاصفة ثلجية عنيفة تهبّ فوق القمم بلا إنذار، تحمل رياحاً تقطع الأنفاس وتجمّد العزيمة. ليست عقاباً بل إشارة: جسدك يصرخ طالباً الراحة. المستكشف الحكيم يعرف متى يتوقف ليتعافى بدلاً من الانهيار.',
        storyEn: 'A violent snowstorm striking the peaks without warning, carrying breath-cutting winds that freeze resolve. It\'s not punishment but a signal: your body is screaming for rest. The wise Wayfinder knows when to pause and recover instead of collapsing.',
        descAr: 'يمثل الإرهاق الحقيقي — الإنذار الأخير قبل الانهيار عند الإفراط في العمل.',
        descEn: 'Represents true burnout — the final warning before collapse from overwork.',
        defeatCondition: { type: 'sleep_quality', minHours: 7, days: 5, description: 'نم 7 ساعات على الأقل لمدة 5 أيام' },
        rewardsOnDefeat: { xp: 70, gold: 40, shards: 12 },
        artRef: null,
      },
      {
        id: 'ICE_OF_APATHY',
        nameAr: 'جليد اللامبالاة',
        nameEn: 'Ice of Apathy',
        type: 'minion',
        region: 'ironfrost_peaks',
        icon: '🧊',
        storyAr: 'طبقة جليد شفافة تغطي كل شيء — الأدوات، الخرائط، حتى الأطلس نفسه. لا تمنعك من التقدم بالقوة، بل تجعل كل شيء يبدو بلا قيمة. "ما الفائدة؟" — هذا سؤالها المتكرر. تذوب فقط بدفء الالتزام المستمر.',
        storyEn: 'A transparent ice layer covering everything — tools, maps, even the Atlas itself. It doesn\'t block by force but makes everything seem worthless. "What\'s the point?" — that\'s its repeated question. It melts only with the warmth of sustained commitment.',
        descAr: 'يمثل اللامبالاة — فقدان الدافع والشعور بأن لا شيء يستحق.',
        descEn: 'Represents apathy — losing motivation and feeling nothing is worthwhile.',
        defeatCondition: { type: 'streak', days: 10, description: 'حافظ على سلسلة 10 أيام متتالية' },
        rewardsOnDefeat: { xp: 75, gold: 40, shards: 12 },
        artRef: null,
      },
    ],
    boss: {
      id: 'ANCIENT_STAGNATION_DRAGON',
      nameAr: 'تنين الجمود الأزلي',
      nameEn: 'The Ancient Stagnation Dragon',
      type: 'boss',
      region: 'ironfrost_peaks',
      icon: '🐉',
      storyAr: 'تنين هائل الحجم ينام فوق أعلى قمة في جبال الصقيع منذ آلاف السنين. جسده مغطى بحراشف من جليد صلب لا يذوب. لا يتنفس ناراً — بل يتنفس صمتاً وجموداً. كل ما حوله يتجمد ويتوقف عن النمو. المستكشفون الذين يصلون إليه ويجلسون يراقبونه يتحولون ببطء إلى تماثيل جليدية — ضحايا الركود والمنطقة الآمنة. هزيمته تتطلب إثبات أنك لم تتوقف عن النمو: ثلاثون يوماً متواصلاً من التقدم.',
      storyEn: 'An enormous dragon sleeping atop the highest Ironfrost peak for millennia. Its body is covered in impenetrable frost scales. It doesn\'t breathe fire — it breathes silence and stagnation. Everything around it freezes and stops growing. Wayfarers who sit watching it slowly turn to ice statues — victims of stagnation and the comfort zone. Defeating it requires proving you haven\'t stopped growing: thirty consecutive days of progress.',
      descAr: 'يمثل الركود العميق ومنطقة الراحة — التوقف عن النمو عندما تصبح مرتاحاً جداً.',
      descEn: 'Represents deep stagnation and the comfort zone — stopping growth when you become too comfortable.',
      defeatCondition: {
        type: 'compound',
        conditions: [
          { type: 'streak', days: 30, description: 'حافظ على سلسلة 30 يوماً متتالياً' },
          { type: 'level', minLevel: 5, description: 'ابلغ المستوى الخامس' },
          { type: 'total_completions', count: 100, description: 'أكمل 100 عادة إجمالاً' },
        ],
      },
      phases: [
        { hp: 60, nameAr: 'السبات الأبدي', nameEn: 'Eternal Slumber', descAr: 'التنين نائم — لكن هالته الجليدية تجمد كل محاولة للتقدم.' },
        { hp: 70, nameAr: 'الصحوة الباردة', nameEn: 'Cold Awakening', descAr: 'يفتح عيناً واحدة — نظرته وحدها كافية لتشلّ الحركة.' },
        { hp: 50, nameAr: 'ذوبان الحراشف', nameEn: 'Scales Melting', descAr: 'جليده يتصدع أمام حرارة التزامك المستمر.' },
        { hp: 40, nameAr: 'التحرر', nameEn: 'Liberation', descAr: 'التنين يتحول إلى تيار من الماء الصافي — الجمود ينتهي.' },
      ],
      rewardsOnDefeat: { xp: 500, gold: 350, shards: 80, manuscriptScraps: 40, seedsOfLight: 20 },
      artRef: null,
    },
  },

  // ═══════════════════════════════════════════════════════════════════════════
  // REGION 4: الأبراج الغارقة (Sunken Spires) — Level 6+
  // ═══════════════════════════════════════════════════════════════════════════
  sunken_spires: {
    regionId: 'sunken_spires',
    regionNameAr: 'الأبراج الغارقة',
    regionNameEn: 'Sunken Spires',
    levelRange: [6, 10],
    minions: [
      {
        id: 'WAVES_OF_DISTRACTION',
        nameAr: 'أمواج التشتت',
        nameEn: 'Waves of Distraction',
        type: 'minion',
        region: 'sunken_spires',
        icon: '🌊',
        storyAr: 'أمواج لامعة متعددة الألوان تتدفق عبر الأبراج الغارقة، كل موجة تحمل إغراءً مختلفاً — إشعاراً، رسالة، فيديو، تطبيقاً جديداً. تبدو جميلة ومشوقة، لكنها تسحب المستكشف بعيداً عن مساره الحقيقي. كل موجة مرت وقاومتها تضعف التيار.',
        storyEn: 'Shimmering multicolored waves flowing through the Sunken Spires, each carrying a different temptation — a notification, message, video, new app. They look beautiful and exciting, but pull the Wayfinder from their true path. Every wave resisted weakens the current.',
        descAr: 'يمثل التشتت الرقمي والمشتتات المستمرة — العدو الأكبر للتركيز العميق.',
        descEn: 'Represents digital distraction and constant interruptions — the greatest enemy of deep focus.',
        defeatCondition: { type: 'screen_time', maxHours: 4, days: 7, description: 'حافظ على أقل من 4 ساعات شاشة يومياً لمدة أسبوع' },
        rewardsOnDefeat: { xp: 90, gold: 50, shards: 15 },
        artRef: null,
      },
      {
        id: 'DIGITAL_DROWNING',
        nameAr: 'الغرق الرقمي',
        nameEn: 'The Digital Drowning',
        type: 'minion',
        region: 'sunken_spires',
        icon: '📱',
        storyAr: 'مخلوق مائي ضخم يتشكل من آلاف الشاشات المتوهجة تحت الماء. يجذب المستكشف للأعماق بمحتوى لا ينتهي — تمرير بلا نهاية، حلقة مكافآت فورية مزيفة، وعودم بالمتعة بلا جهد. الخروج من قبضته يتطلب وعياً حقيقياً بالوقت.',
        storyEn: 'A massive aquatic creature formed from thousands of glowing underwater screens. It pulls the Wayfinder deeper with endless content — infinite scrolling, fake instant reward loops, promises of effortless pleasure. Escaping its grip requires genuine time awareness.',
        descAr: 'يمثل الإدمان الرقمي — الغرق في العالم الافتراضي على حساب الحياة الحقيقية.',
        descEn: 'Represents digital addiction — drowning in the virtual world at the expense of real life.',
        defeatCondition: { type: 'affinity_total', minTotal: 20, description: 'اجمع 20 نقطة مجال إجمالاً' },
        rewardsOnDefeat: { xp: 95, gold: 55, shards: 15 },
        artRef: null,
      },
    ],
    boss: {
      id: 'BLACK_KRAKEN_LORD_OF_COLLAPSE',
      nameAr: 'الكراكن الأسود — سيد الانهيار',
      nameEn: 'The Black Kraken — Lord of Collapse',
      type: 'boss',
      region: 'sunken_spires',
      icon: '🦑',
      storyAr: 'كائن أسطوري يسكن أعمق نقطة في الأبراج الغارقة — حيث لا يصل الضوء. أذرعه الثمانية تمثل أعمدة الانهيار الحقيقية: الإرهاق، واللامبالاة، والمقارنة، والتسويف، والشك الذاتي، والكمالية، والتشتت الرقمي، وفقدان الهدف. هو ليس عدواً خارجياً — بل هو تجسيد لكل المعارك الداخلية مجتمعة. مواجهته الأخيرة. المستكشف الذي يهزمه أثبت أنه سيد نفسه حقاً، ممسكاً بزمام كل المجالات الأربعة. لا يُهزم إلا بمن أتقن فنون الحيوية والحكمة والسكينة والانضباط معاً.',
      storyEn: 'A mythical creature dwelling in the deepest point of the Sunken Spires — where no light reaches. Its eight arms represent the real pillars of collapse: Burnout, Apathy, Comparison, Procrastination, Self-Doubt, Perfectionism, Digital Distraction, and Loss of Purpose. It\'s not an external enemy — it\'s the embodiment of all inner battles combined. The final confrontation. The Wayfinder who defeats it has truly proven self-mastery, commanding all four affinities. It falls only to one who has mastered Vitality, Wisdom, Serenity, and Discipline together.',
      descAr: 'التحدي الأعظم — تجسيد كل المعارك الداخلية. هزيمته تعني إتقان الذات حقاً.',
      descEn: 'The ultimate challenge — embodiment of all inner battles. Defeating it means true self-mastery.',
      defeatCondition: {
        type: 'compound',
        conditions: [
          { type: 'streak', days: 60, description: 'حافظ على سلسلة 60 يوماً متتالياً' },
          { type: 'affinity_all', minPerAffinity: 25, description: 'اكسب 25 نقطة على الأقل في كل مجال' },
          { type: 'level', minLevel: 8, description: 'ابلغ المستوى الثامن' },
          { type: 'total_completions', count: 500, description: 'أكمل 500 عادة إجمالاً' },
        ],
      },
      phases: [
        { hp: 80, nameAr: 'الظلام المطلق', nameEn: 'Absolute Darkness', descAr: 'لا ترى شيئاً — فقط أذرع تسحبك للأسفل.' },
        { hp: 100, nameAr: 'المواجهة بالمرآة', nameEn: 'Mirror Confrontation', descAr: 'الكراكن يأخذ شكلك — تقاتل نفسك.' },
        { hp: 80, nameAr: 'العاصفة الأخيرة', nameEn: 'The Final Storm', descAr: 'كل أذرعه تهاجم معاً — كل ضعف عرفته.' },
        { hp: 60, nameAr: 'نور الأعماق', nameEn: 'Light of the Depths', descAr: 'النور يخترق الظلام أخيراً — أنت أقوى مما ظننت.' },
      ],
      rewardsOnDefeat: { xp: 1000, gold: 700, shards: 150, manuscriptScraps: 80, seedsOfLight: 50 },
      artRef: null,
    },
  },
});

// ============================================================================
// ENEMIES ENGINE
// ============================================================================

class AtlasEnemiesEngine {

  /**
   * Returns all enemies for a given region
   */
  static getRegionEnemies(regionId) {
    const region = ATLAS_REGION_ENEMIES[regionId];
    if (!region) return { minions: [], boss: null };
    return {
      regionId,
      regionNameAr: region.regionNameAr,
      regionNameEn: region.regionNameEn,
      minions: [...region.minions],
      boss: { ...region.boss },
    };
  }

  /**
   * Returns the current active region based on player level
   */
  static getActiveRegion(playerLevel) {
    if (playerLevel >= 6) return 'sunken_spires';
    if (playerLevel >= 4) return 'ironfrost_peaks';
    if (playerLevel >= 2) return 'whispering_woods';
    return 'haven';
  }

  /**
   * Returns all enemies (flat array across all regions)
   */
  static getAllEnemies() {
    const all = [];
    for (const regionKey of Object.keys(ATLAS_REGION_ENEMIES)) {
      const region = ATLAS_REGION_ENEMIES[regionKey];
      region.minions.forEach(m => all.push({ ...m }));
      all.push({ ...region.boss });
    }
    return all;
  }

  /**
   * Returns the boss for a given region
   */
  static getRegionBoss(regionId) {
    const region = ATLAS_REGION_ENEMIES[regionId];
    return region ? { ...region.boss } : null;
  }

  /**
   * Checks if an enemy's defeat condition is met based on player data
   * @param {Object} enemy - The enemy object with defeatCondition
   * @param {Object} playerData - { level, maxStreak, habitsCompletedToday, totalCompletions, affinities, activeHabitsCount, sleepData, screenTimeData }
   * @returns {{ defeated: boolean, progress: number, progressMax: number, details: string }}
   */
  static checkDefeatCondition(enemy, playerData) {
    if (!enemy || !enemy.defeatCondition) return { defeated: false, progress: 0, progressMax: 1, details: '' };

    const condition = enemy.defeatCondition;

    if (condition.type === 'compound') {
      let allMet = true;
      let totalProgress = 0;
      let totalMax = 0;
      const subResults = [];
      for (const sub of condition.conditions) {
        const subRes = this._checkSingleCondition(sub, playerData);
        if (!subRes.defeated) allMet = false;
        totalProgress += subRes.progress;
        totalMax += subRes.progressMax;
        subResults.push(subRes);
      }
      return {
        defeated: allMet,
        progress: totalProgress,
        progressMax: totalMax,
        subConditions: subResults,
        details: condition.conditions.map(c => c.description).join(' + '),
      };
    }

    return this._checkSingleCondition(condition, playerData);
  }

  static _checkSingleCondition(condition, playerData) {
    switch (condition.type) {
      case 'habit_completion':
        return {
          defeated: (playerData.habitsCompletedToday || 0) >= condition.count,
          progress: Math.min(playerData.habitsCompletedToday || 0, condition.count),
          progressMax: condition.count,
          details: condition.description || '',
        };

      case 'streak':
        return {
          defeated: (playerData.maxStreak || 0) >= condition.days,
          progress: Math.min(playerData.maxStreak || 0, condition.days),
          progressMax: condition.days,
          details: condition.description || '',
        };

      case 'level':
        return {
          defeated: (playerData.level || 1) >= condition.minLevel,
          progress: Math.min(playerData.level || 1, condition.minLevel),
          progressMax: condition.minLevel,
          details: condition.description || '',
        };

      case 'multi_habit':
        return {
          defeated: (playerData.activeHabitsCount || 0) >= condition.minHabits,
          progress: Math.min(playerData.activeHabitsCount || 0, condition.minHabits),
          progressMax: condition.minHabits,
          details: condition.description || '',
        };

      case 'affinity_balance': {
        const affs = playerData.affinities || {};
        const minVal = Math.min(affs.VIT || 0, affs.WIS || 0, affs.SER || 0, affs.DIS || 0);
        return {
          defeated: minVal >= condition.minPerAffinity,
          progress: Math.min(minVal, condition.minPerAffinity),
          progressMax: condition.minPerAffinity,
          details: condition.description || '',
        };
      }

      case 'affinity_all': {
        const afs = playerData.affinities || {};
        const mv = Math.min(afs.VIT || 0, afs.WIS || 0, afs.SER || 0, afs.DIS || 0);
        return {
          defeated: mv >= condition.minPerAffinity,
          progress: Math.min(mv, condition.minPerAffinity),
          progressMax: condition.minPerAffinity,
          details: condition.description || '',
        };
      }

      case 'affinity_total': {
        const af = playerData.affinities || {};
        const total = (af.VIT || 0) + (af.WIS || 0) + (af.SER || 0) + (af.DIS || 0);
        return {
          defeated: total >= condition.minTotal,
          progress: Math.min(total, condition.minTotal),
          progressMax: condition.minTotal,
          details: condition.description || '',
        };
      }

      case 'total_completions':
        return {
          defeated: (playerData.totalCompletions || 0) >= condition.count,
          progress: Math.min(playerData.totalCompletions || 0, condition.count),
          progressMax: condition.count,
          details: condition.description || '',
        };

      case 'sleep_quality':
        return {
          defeated: (playerData.goodSleepDays || 0) >= (condition.days || 5),
          progress: Math.min(playerData.goodSleepDays || 0, condition.days || 5),
          progressMax: condition.days || 5,
          details: condition.description || '',
        };

      case 'screen_time':
        return {
          defeated: (playerData.lowScreenTimeDays || 0) >= (condition.days || 7),
          progress: Math.min(playerData.lowScreenTimeDays || 0, condition.days || 7),
          progressMax: condition.days || 7,
          details: condition.description || '',
        };

      default:
        return { defeated: false, progress: 0, progressMax: 1, details: 'Unknown condition' };
    }
  }

  /**
   * Returns the full enemies state for dashboard rendering
   */
  static getEnemiesState(defeatedEnemyIds = [], playerData = {}, lang = 'ar') {
    const isEn = (lang === 'en');
    const activeRegion = this.getActiveRegion(playerData.level || 1);
    const regions = {};

    for (const [regionKey, regionData] of Object.entries(ATLAS_REGION_ENEMIES)) {
      const isActive = regionKey === activeRegion;
      const isUnlocked = (playerData.level || 1) >= regionData.levelRange[0];

      const minions = regionData.minions.map(m => {
        const isDefeated = defeatedEnemyIds.includes(m.id);
        const defeatCheck = !isDefeated ? this.checkDefeatCondition(m, playerData) : { defeated: true, progress: 1, progressMax: 1 };
        return {
          ...m,
          displayName: isEn ? m.nameEn : m.nameAr,
          displayStory: isEn ? m.storyEn : m.storyAr,
          displayDesc: isEn ? m.descEn : m.descAr,
          isDefeated,
          canDefeat: defeatCheck.defeated && !isDefeated,
          defeatProgress: defeatCheck,
        };
      });

      const boss = regionData.boss;
      const bossDefeated = defeatedEnemyIds.includes(boss.id);
      const bossDefeatCheck = !bossDefeated ? this.checkDefeatCondition(boss, playerData) : { defeated: true, progress: 1, progressMax: 1 };
      const allMinionsDefeated = minions.every(m => m.isDefeated);

      regions[regionKey] = {
        ...regionData,
        displayName: isEn ? regionData.regionNameEn : regionData.regionNameAr,
        isActive,
        isUnlocked,
        minions,
        boss: {
          ...boss,
          displayName: isEn ? boss.nameEn : boss.nameAr,
          displayStory: isEn ? boss.storyEn : boss.storyAr,
          displayDesc: isEn ? boss.descEn : boss.descAr,
          isDefeated: bossDefeated,
          canChallenge: allMinionsDefeated && !bossDefeated,
          canDefeat: bossDefeatCheck.defeated && !bossDefeated && allMinionsDefeated,
          defeatProgress: bossDefeatCheck,
        },
      };
    }

    return {
      activeRegion,
      regions,
      totalDefeated: defeatedEnemyIds.length,
      totalEnemies: this.getAllEnemies().length,
    };
  }
}

module.exports = {
  ATLAS_REGION_ENEMIES,
  AtlasEnemiesEngine,
};
