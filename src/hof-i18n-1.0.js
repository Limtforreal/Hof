/* HOF i18n 1.0: Arabic for the menus.
 * The menus are built by several modules that write English text into the DOM at different times. Instead of touching each
 * module, this layer translates text nodes and a few attributes from a dictionary as they appear, and restores the original
 * English when the player switches back. In-match HUD and touch controls are left alone (performance, and they are not menus).
 * Proper names (weapons, camos, operators) stay in English on purpose. */
(() => {
  'use strict';
  const KEY = 'hof.lang';
  const SKIP = '#hud, #touchControls, #feed, #killMessage, #perf, #status, #gfxReadout, #controlHelp, script, style, svg, canvas, .nx-ar-skip';
  const ATTRS = ['placeholder', 'aria-label', 'title'];

  // Keys are upper-case with single spaces. Lookups upper-case the source text first.
  const AR = {
    'TIPS FOR NEW PLAYERS': 'نصايح للاعبين الجداد', 'SHOW TIPS AGAIN': 'اعرض النصايح تاني',

    // Header and navigation
    'HALL OF FAME': 'قاعة المشاهير', 'TACTICAL OPERATIONS': 'العمليات التكتيكية', 'MULTIPLAYER': 'متعدد اللاعبين',
    'OPERATORS': 'المقاتلون', 'OPERATOR': 'المقاتل', 'LOADOUTS': 'الأطقم', 'LOADOUT': 'الطقم', 'BARRACKS': 'الثكنة', 'CHALLENGES': 'التحديات',
    'STORE': 'المتجر', 'SETTINGS': 'الإعدادات', 'LOCAL SESSION': 'جلسة محلية', 'MAIN NAVIGATION': 'التنقل الرئيسي',

    // Lobby
    'MULTIPLAYER / LOCAL OPERATIONS': 'متعدد اللاعبين / عمليات محلية', 'CHOOSE YOUR GAME MODE': 'اختر نمط اللعب', 'GAME MODES': 'أنماط اللعب',
    'GAME MODE': 'نمط اللعب', 'LOCAL PLAY': 'لعب محلي', 'LOCAL MATCH': 'مباراة محلية', 'DEFAULT RULESET': 'القواعد الافتراضية',
    'TEAM DEATHMATCH': 'مواجهة الفرق', 'ELIMINATE THE ENEMY TEAM': 'اقضِ على فريق العدو', 'DOMINATION': 'السيطرة',
    'CAPTURE AND HOLD OBJECTIVES': 'استولِ على الأهداف واحتفظ بها', 'CONTROL THE THREE POINTS': 'سيطر على التلات نقط',
    'SEARCH & DESTROY': 'ابحث ودمّر', 'ATTACK OR DEFEND THE OBJECTIVE': 'هاجم الهدف أو دافع عنه', 'HEADQUARTERS': 'المقر',
    'CAPTURE AND DEFEND THE HQ': 'استولِ على المقر ودافع عنه',
    'ADDITIONAL MODES WILL UNLOCK AS THEIR MATCH RULESETS ARE IMPLEMENTED.': 'ستُفتح أنماط إضافية عند اكتمال قواعدها',
    'ACTIVE LOADOUT': 'العتاد الحالي', 'SELECTING…': 'جارٍ الاختيار…', 'EDIT IN GUNSMITH': 'عدّل في ورشة السلاح', 'EDIT': 'تعديل',
    'SELECT MODE': 'اختر النمط', 'SELECT MAP': 'اختر الخريطة', 'READY': 'جاهز', 'SOON': 'قريبًا', 'SELECTED': 'مختار',
    'HARBOR': 'الميناء', 'CONTAINER PORT': 'ميناء الحاويات', 'NIGHT': 'ليلًا', 'RUINED COMPOUND': 'المجمّع المدمّر', 'SUNSET': 'الغروب',
    'NEXT CHALLENGE': 'التحدي التالي', 'COMPLETE LOCAL MATCHES': 'أكمل مباريات محلية', 'READY TO DEPLOY': 'جاهز للانتشار',
    'VS BOTS': 'ضد الروبوتات', 'START': 'ابدأ', 'DEPLOY': 'ابدأ', 'INITIALIZING ENGINE': 'جارٍ تشغيل المحرك', 'PRELOADING…': 'جارٍ التحميل…', 'STARTING…': 'هنبدأ…',
    'RETRY LOADING': 'أعد التحميل', 'PREPARING PLAYER SHOWCASE': 'تجهيز عرض اللاعب', 'LOADING 3D OPERATOR': 'تحميل المقاتل ثلاثي الأبعاد',
    'PLAYER OPERATOR READY': 'المقاتل جاهز', 'PREPARING INDEPENDENT SQUAD BAY': 'تجهيز ساحة الفريق',
    'PREPARING INDEPENDENT PLAYER SHOWCASE…': 'تجهيز عرض اللاعب…',
    'PREPARING PERSISTENT CACHE, TEXTURES, SHADERS AND MATCH ASSETS…': 'تجهيز الملفات والخامات والمؤثرات للمباراة…',
    'READY · PLAYER SHOWCASE LOADED. AI OPPONENTS AND MATCH ASSETS SPAWN AFTER DEPLOY.': 'جاهز · تم تحميل عرض اللاعب، ويظهر الخصوم بعد بدء المباراة',
    'LOCAL MULTIPLAYER LOBBY': 'ردهة اللعب المحلي', 'PLAYER IDENTITY': 'هوية اللاعب', 'GAME MODE SELECTION': 'اختيار نمط اللعب',
    'AVAILABLE GAME MODES': 'أنماط اللعب المتاحة', 'EQUIPPED ATTACHMENT SLOTS': 'خانات الملحقات المركّبة', 'INDEPENDENT PLAYER SHOWCASE': 'عرض اللاعب',
    'ROTATE DEVICE': 'لف الموبايل بالعرض', 'TURN YOUR DEVICE SIDEWAYS TO ENTER THE MULTIPLAYER LOBBY. THE FULL TACTICAL LAYOUT IS DESIGNED FOR LANDSCAPE PLAY.': 'اللعبة معمولة عشان تتلعب والموبايل بالعرض.',
    'EMPTY': 'فارغ', 'ROTATE YOUR PHONE': 'لف الموبايل بالعرض', 'LANDSCAPE GIVES YOU THE FULL BATTLEFIELD.': 'الوضع العرضي يعرض ساحة المعركة كاملة',
    'RETURN TO LOBBY': 'العودة إلى الردهة',

    // Operators
    'OPERATOR SELECT': 'اختيار المقاتل', 'ONYX OPERATOR': 'المقاتل أونيكس', 'NIGHT ASSAULT SPECIALIST.': 'متخصص في الهجوم الليلي.',
    'ASSAULT': 'هجوم', 'MOBILITY': 'الحركة', 'TACTICAL': 'تكتيكي', 'RECON': 'استطلاع', 'ENGINEER': 'مهندس', 'SUPPORT': 'دعم', 'SNIPER': 'قنص',
    'OPERATOR DETAILS': 'تفاصيل المقاتل', 'ROLE': 'الدور', 'FACTION': 'الفصيل', 'HOF TASK FORCE': 'قوة مهام HOF', 'STATUS': 'الحالة',
    'ACTIVE': 'نشط', 'BIO': 'السيرة', 'EQUIPMENT': 'المعدات',
    'ELITE COVERT OPERATOR SPECIALIZED IN NIGHT ASSAULTS AND HIGH-RISK ENTRIES.': 'مقاتل نخبة متخفٍّ متخصص في الهجمات الليلية والاقتحامات عالية الخطورة',
    'ACTIVE OPERATOR FOR LOCAL DEPLOYMENT.': 'المقاتل النشط للعب المحلي', 'SELECT OPERATOR': 'اختر المقاتل', 'OPERATOR SELECTION': 'اختيار المقاتل',
    'LIVE FULL-BODY OPERATOR': 'المقاتل بالحجم الكامل', 'CONCEPT PREVIEW — NOT PLAYABLE YET': 'معاينة مبدئية، غير متاح للعب بعد',

    // Gunsmith
    'FIELD OPERATIONS / LOADOUTS': 'العمليات الميدانية / العتاد', 'GUNSMITH': 'ورشة السلاح', 'BUILD': 'التركيب', 'CAMO': 'التمويه',
    'STATS': 'الإحصائيات', 'WORKSHOP': 'الورشة', 'WEAPON': 'السلاح', 'WEAPON PERFORMANCE': 'أداء السلاح', 'ATTACHMENTS': 'الإضافات',
    'OPTIC': 'المنظار', 'MUZZLE': 'فوهة السلاح', 'UNDERBARREL': 'أسفل السبطانة', 'MAGAZINE': 'المخزن', 'REAR GRIP': 'المقبض الخلفي',
    'LASER': 'الليزر', 'CHARM': 'التعليقة', 'WEAPON FINISH': 'طلاء السلاح', 'CAMOUFLAGE': 'التمويه', 'CAMO MOTION': 'حركة التمويه',
    'ANIMATED FINISHES': 'طلاءات متحركة', 'REACTIVE ONLY': 'التفاعلية فقط', 'STATIC': 'ثابت',
    'FINISHES APPLY TO COMPATIBLE WEAPON SURFACES AND ATTACHMENTS.': 'يُطبَّق الطلاء على أسطح السلاح والملحقات المتوافقة',
    'WEAPON ATTRIBUTES': 'خصائص السلاح', 'TEST & SAVE': 'اختبار وحفظ', 'GUNSMITH 2.0': 'ورشة السلاح 2.0', 'TEST RECOIL': 'اختبر الارتداد',
    'DRY FIRE': 'إطلاق تجريبي', 'RESET': 'إعادة ضبط', 'SAVE': 'حفظ', 'SAVED BUILDS': 'التركيبات المحفوظة', 'LOAD': 'تحميل', 'DELETE': 'حذف',
    'LOCAL BUILDS': 'تركيبات محلية', 'VISUAL PREVIEW': 'معاينة بصرية', 'BACK': 'رجوع', 
    
    'RESET VIEW': 'رجوع للعرض الأصلي', 'WEAPON PREVIEW: DRAG TO ROTATE, PINCH TO ZOOM': 'معاينة السلاح: اسحب للتدوير، وبصباعين للتكبير', 'EQUIPPED': 'مركّب', 'DEFAULT': 'افتراضي',
    'CLOSE': 'إغلاق', 'GUNSMITH SECTIONS': 'أقسام ورشة السلاح', 
    'CAMO COLLECTION': 'مجموعة التمويه', 'BUILD NAME': 'اسم التركيب', 
    'DAMAGE': 'الضرر', 'FIRE RATE': 'سرعة النار', 'RANGE': 'المدى', 'ACCURACY': 'الدقة', 'CONTROL': 'التحكم', 'HANDLING': 'المناورة',
    'CAPACITY': 'السعة', 'RELOAD (S)': 'إعادة التلقيم (ث)', 'VERT. RECOIL': 'الارتداد العمودي', 'HIP SPREAD': 'التشتت دون تصويب', 'ADS SPEED': 'سرعة التصويب',
    'STANDARD': 'قياسي', 'VISUAL RETURN': 'العودة البصرية', 'CYCLE': 'دورة',
    // The plain look (v414)
    ', WITH': '، ومعاه', 'CHANGE LOADOUT': 'غيّر الطقم', 'EDIT LOADOUT': 'تعديل العتاد', 'DRAG TO ROTATE': 'اسحب للتدوير', 'EDIT WEAPON': 'عدّل السلاح', 'PRIMARY': 'الأساسي', 'SECONDARY': 'التاني', 'WEAPON SLOT': 'خانة السلاح',
    'MY NUMBERS': 'أرقامي', '+ ADD': '+ أضف', 'ORIGINAL': 'الأصلي', 'QUIET SHOTS': 'صوت الطلقة مكتوم', 'RECOIL': 'الارتداد', 'SPREAD': 'تشتت الطلقات',
    'RECOIL WHEN CROUCHED': 'الارتداد وانت قاعد', 'RELOAD TIME': 'وقت التلقيم', 'SWAY': 'اهتزاز السلاح', 'MOVE SPEED': 'سرعة الحركة', 'AIM SPEED': 'سرعة التصويب',
    // Attachments (generic parts; branded weapon and camo names stay in English)
    'RED DOT SIGHT': 'منظار النقطة الحمراء', 'HOLOGRAPHIC SIGHT': 'منظار هولوغرافي', '3X OPTIC SCOPE': 'منظار تكبير 3x',
    '6X TACTICAL SCOPE': 'منظار تكتيكي 6x', '8X SNIPER SCOPE': 'منظار قناصة 8x', 'IRON SIGHT (NO OPTIC)': 'تصويب حديدي', 'IRON SIGHT': 'تصويب حديدي',
    'STANDARD MUZZLE': 'فوهة قياسية', 'LONGLINE SUPPRESSOR': 'كاتم صوت طويل', 'BREAKER COMPENSATOR': 'معوّض ارتداد', 'MUZZLE BRAKE': 'كابح الفوهة',
    'FULL CHOKE': 'خانق كامل', 'DUCKBILL SPREADER': 'موزع عريض', 'BREACHER': 'فوهة اقتحام', 'TUBE EXTENSION': 'أنبوب ممدد', 'SHELL SADDLE': 'حامل خرطوش', 'DRAGON SHELLS': 'خرطوش ناري', 'HEAVY BUCK': 'خرطوش ثقيل', 'WIDE FAN': 'رش بالعرض', 'FIRE SHELLS': 'طلقة نار', 'PELLETS': 'حبات الرش', 'SHELLS': 'الخرطوش',
    'NO UNDERBARREL': 'بدون ملحق سفلي', 'VERTICAL FOREGRIP': 'مقبض أمامي عمودي', 'ANGLED GRIP': 'مقبض مائل', 'STUB GRIP': 'مقبض قصير', 'TACTICAL BIPOD': 'حامل ثنائي تكتيكي',
    'STANDARD MAG': 'مخزن قياسي', '45-ROUND EXTENDED': 'مخزن ممتد 45 طلقة', '100-ROUND DRUM MAG': 'مخزن أسطواني 100', 'QUICK-SWAP MAG': 'مخزن سريع التبديل',
    'EXTENDED SNIPER MAG': 'مخزن قناص ممتد', 'SNIPER DRUM': 'مخزن قناص دائري', 'QUICK SNIPER MAG': 'مخزن قناص سريع', 'SHELL BOX MAG': 'خزنة خرطوش', 'SHELL DRUM': 'خزنة خرطوش دائرية', 'SHOTGUN SHELL': 'خرطوش',
    'NO REAR GRIP': 'بدون مقبض خلفي', 'RUBBER GRIP TAPE': 'شريط مطاطي', 'STIPPLED GRIP': 'مقبض محبّب', 'QUICKDRAW WRAP': 'لفافة السحب السريع',
    'PISTOL SUPPRESSOR': 'كاتم مسدس', 'PISTOL COMPENSATOR': 'معوّض ارتداد للمسدس', 'RAIL LASER': 'ليزر تحت الماسورة', 'MINI REFLEX': 'منظار مسدس صغير',
    'NO LASER': 'بدون ليزر', 'GREEN TAC LASER': 'ليزر تكتيكي أخضر', 'RED TAC LASER': 'ليزر تكتيكي أحمر', 'NO CHARM': 'بدون تعليقة',
    'ATOMIC CRYSTAL': 'كريستالة ذرية', 'MICRO TERMINAL': 'طرفية مصغّرة', 'HONEY CUB CHARM': 'تعليقة الدبدوب',

    // Settings
    'GRAPHICS': 'الجرافيكس', 'AUDIO': 'الصوت', 'CONTROLS': 'التحكم', 'INTERFACE': 'الواجهة', 'ACCOUNT': 'الحساب', 'CREDITS': 'المصادر',
    'GAME SETTINGS': 'إعدادات اللعبة', 'SETTINGS CATEGORIES': 'أقسام الإعدادات', 'GRAPHICS PRESET': 'مستوى الرسومات',
    'LOW PRESET': 'إعداد منخفض', 'MEDIUM PRESET': 'إعداد متوسط', 'HIGH PRESET': 'إعداد عالٍ', 'ULTRA PRESET': 'إعداد فائق', 'EPIC PRESET': 'إعداد ملحمي',
    'DISPLAY MODE': 'وضع العرض', 'FULLSCREEN / LANDSCAPE': 'ملء الشاشة / عرضي', 'SCREEN RESOLUTION': 'دقة الشاشة',
    'OUTPUT SIZE': 'حجم الإخراج', 'INDEPENDENT OF GRAPHICS QUALITY': 'مستقل عن جودة الرسومات', 'NATIVE DISPLAY': 'دقة الشاشة الأصلية',
    'FRAME-RATE TARGET': 'معدل الإطارات المستهدف', 'MATCH DISPLAY': 'مثل الشاشة',
    'DYNAMIC RESOLUTION AND EFFECT CADENCE AIM FOR THIS': 'الدقة الديناميكية والمؤثرات تستهدف هذا المعدل', 'UP TO YOUR DISPLAY REFRESH': 'حتى معدل تحديث شاشتك',
    'QUALITY PRESET': 'مستوى الجودة', 'LOW': 'منخفض', 'MEDIUM': 'متوسط', 'HIGH': 'عالي', 'ULTRA': 'ألترا', 'EPIC': 'إيبك',
    'FIELD OF VIEW (FOV)': 'مجال الرؤية (FOV)', 'FIELD OF VIEW IN DEGREES': 'مجال الرؤية بالدرجات', 'GAMEPLAY CAMERA': 'كاميرا اللعب', 'HORIZONTAL REFERENCE AT 16:9': 'مرجع أفقي 16:9',
    'MOTION BLUR': 'ضبابية الحركة', 'CAMERA MOVEMENT EFFECT': 'تأثير حركة الكاميرا', 'OFF': 'إيقاف', 'ON': 'تشغيل', 'BLOOM': 'التوهج',
    'SOFT HIGHLIGHT GLOW': 'توهج ناعم للإضاءة', 'PRESET DEFAULT': 'حسب الإعداد', 'REFLECTIONS': 'الانعكاسات',
    'QUALITY FOLLOWS THE SELECTED GRAPHICS PRESET': 'الجودة تتبع مستوى الرسومات المختار', 'UPSCALING (FSR)': 'تحسين الدقة (FSR)',
    'SPATIAL RECONSTRUCTION': 'إعادة بناء مكانية', 'OFF / NATIVE': 'إيقاف / أصلي', 'ULTRA QUALITY': 'جودة فائقة', 'QUALITY': 'الجودة',
    'BALANCED': 'متوازن', 'PERFORMANCE': 'الأداء', 'FSR SHARPNESS': 'حدّة FSR', 'IMAGE SHARPENING': 'زيادة حدّة الصورة',
    'ADS FIELD OF VIEW': 'مجال الرؤية عند التصويب', 'AFFECTED KEEPS THE SAME ZOOM AT EVERY FOV': 'المتأثر يحافظ على نفس التقريب مع أي مجال رؤية', 'INDEPENDENT ALWAYS AIMS AT THE DEFAULT FOV': 'المستقل يصوّب دائمًا بمجال الرؤية الافتراضي', 'AFFECTED': 'متأثر', 'INDEPENDENT': 'مستقل', 'ADS SENSITIVITY': 'حساسية التصويب',
    'INPUT CONFIGURATION': 'إعداد التحكم', 'LOOK SENSITIVITY': 'سرعة الحركة', 'HORIZONTAL LOOK': 'النظر الأفقي', 'VERTICAL LOOK': 'النظر العمودي',
    'NORMAL': 'عادي', 'INVERTED': 'معكوس', 'AIM ASSIST': 'مساعدة التصويب', 'GYROSCOPE': 'الجيروسكوب', 'GYROSCOPE SENSITIVITY': 'حساسية الجيروسكوب', 'WHILE AIMING': 'وقت التصويب', 'ALWAYS': 'دايمًا', 'NOT ALLOWED: TURN ON MOTION ACCESS FOR THIS SITE IN THE BROWSER SETTINGS': 'مش مسموح: افتح إذن الحركة للموقع من إعدادات المتصفح', 'TURN THE PHONE TO AIM': 'حرّك الموبايل عشان تصوّب', 'FIRE BUTTON THAT ALSO AIMS': 'زر الضرب اللي يصوّب كمان', 'IT AIMS AND SHOOTS, THE OTHER ONE ONLY SHOOTS. SNIPERS SHOOT WHEN YOU LET GO': 'هو يصوّب ويضرب، والتاني يضرب بس. القناصة تضرب لما تشيل صباعك', 'RIGHT': 'اليمين', 'LEFT': 'الشمال', 'BOTH': 'الاتنين', 'NEITHER': 'ولا واحد', 'BULLET TRAILS': 'خط الطلقات', 'PLAIN': 'عادي', 'HIDDEN': 'مخفي', 'CAMERA MOTION': 'حركة الكاميرا', 'DYNAMIC': 'ديناميكي', 'REDUCED': 'مخفّض',
    'SPATIAL MIX': 'المزج المجسّم', 'MASTER VOLUME': 'الصوت العام', 'COMBAT EFFECTS': 'مؤثرات القتال', 'FOOTSTEPS & MOVEMENT': 'الخطوات والحركة',
    'HARBOR AMBIENCE & WEATHER': 'أجواء الميناء والطقس', 'HIT & INTERFACE FEEDBACK': 'أصوات الإصابة والواجهة',
    'DIRECTIONAL COMBAT AUDIO, FOOTSTEPS AND HARBOR AMBIENCE ARE MIXED LOCALLY.': 'أصوات القتال الاتجاهية والخطوات والأجواء تُمزج على جهازك',
    'HUD & TOUCH LAYOUT': 'الواجهة وأزرار اللمس', 'TOUCH CONTROL SIZE': 'حجم أزرار اللمس', 'TOUCH CONTROL OPACITY': 'شفافية أزرار اللمس',
    'TACTICAL GLASS HUD': 'واجهة زجاجية تكتيكية', 'CYAN FRIENDLY INDICATORS': 'مؤشرات الحلفاء سماوية', 'RED ENEMY INDICATORS.': 'مؤشرات الأعداء حمراء',
    'LANGUAGE': 'اللغة', 'MENU LANGUAGE': 'لغة القوائم',
    'ACCOUNT & CLOUD SAVE': 'الحساب والحفظ السحابي', 'LEVEL': 'المستوى', 'XP': 'الخبرة', 'RECORD': 'السجل',
    'CLOUD SAVE IS NOT SET UP IN THIS BUILD': 'الحفظ السحابي غير مفعّل في هذه النسخة', 'PROGRESS IS SAVED ON THIS DEVICE': 'تقدمك محفوظ على الجهاز ده',
    'SIGN OUT': 'تسجيل الخروج',
    'HOF · ORIGINAL GAME': 'HOF · لعبة أصلية',
    'HOF IS AN ORIGINAL GAME. ALL WEAPON, ATTACHMENT AND CAMO NAMES ARE FICTIONAL; ANY RESEMBLANCE TO REAL PRODUCTS IS COINCIDENTAL.':
      'HOF لعبة أصلية. كل أسماء الأسلحة والملحقات والتمويهات خيالية، وأي تشابه مع منتجات حقيقية مصادفة',
    '3D ENGINE': 'المحرك ثلاثي الأبعاد', 'SURFACE TEXTURES & HDRIS': 'خامات الأسطح والإضاءة البيئية', 'FIREARM RECORDINGS': 'تسجيلات الأسلحة',
    'CLOUD SAVE': 'الحفظ السحابي', 'PARTICLE EFFECTS RUNTIME': 'محرك المؤثرات', 'UPSCALING': 'تحسين الدقة', 'TYPEFACES': 'الخطوط',
    'THANKS TO EVERY OPEN-SOURCE AND PUBLIC-DOMAIN CONTRIBUTOR ABOVE.': 'شكرًا لكل المساهمين في المصادر المفتوحة والملكية العامة المذكورين أعلاه',
    'GRAPHICS CHANGES REQUIRE APPLY & RELOAD.': 'تغييرات الرسومات تحتاج تطبيق وإعادة تحميل', 'SAFE GRAPHICS': 'جرافيكس آمن',
    'RESET TO DEFAULTS': 'استعادة الافتراضي', 'APPLY': 'طبّق', 'LOCAL CONFIGURATION': 'إعدادات محلية',
    'NATIVE RENDER AT SELECTED OUTPUT RESOLUTION.': 'رسم أصلي بدقة الإخراج المختارة',

    // Barracks
    'CAREER / SERVICE RECORD': 'المسيرة / سجل الخدمة', 'LOCAL PROFILE': 'الملف المحلي', 'ACTIVE OPERATOR': 'المقاتل النشط',
    'HARBOR ASSAULT UNIT': 'وحدة اقتحام الميناء', 'OPERATOR ART PREVIEW': 'صورة المقاتل', 'VIEW OPERATOR': 'عرض المقاتل', 'COMBAT RECORD': 'السجل القتالي',
    'ALL COMPLETED LOCAL MATCHES': 'كل المباريات المحلية المكتملة', 'MATCHES PLAYED': 'المباريات الملعوبة', 'DEPLOYMENTS': 'مرات الانتشار',
    'VICTORIES': 'الانتصارات', 'WINS': 'فوز', 'ELIMINATIONS': 'الإقصاءات', 'CONFIRMED': 'مؤكدة', 'WIN RATE': 'نسبة الفوز', 'ELIMS / MATCH': 'إقصاء / مباراة',
    'AVERAGE PER DEPLOYMENT': 'المتوسط لكل مباراة', 'ORIGINAL FINISH': 'الطلاء الأصلي', 
    'CAREER PROGRESS SAVED ON THIS DEVICE': 'تقدم المسيرة محفوظ على هذا الجهاز', 'VIEW CHALLENGES': 'عرض التحديات',
    'BARRACKS AND LOCAL CAREER RECORD': 'الثكنة وسجل المسيرة', 'CAREER': 'مسيرتي',

    // Challenges
    'OPERATIONS / FIELD OBJECTIVES': 'العمليات / الأهداف الميدانية', 'LOCAL PROGRESSION': 'التقدم المحلي', 'HARBOR DISTRICT': 'حي الميناء',
    'FIELD': 'الأهداف', 'OBJECTIVES': 'الميدانية',
    'COMPLETE MATCHES, EARN ELIMINATIONS AND SECURE VICTORIES TO ADVANCE THROUGH THREE LOCAL MILESTONES.': 'أكمل المباريات وحقق الإقصاءات والانتصارات لتتقدم عبر ثلاث مراحل',
    'MILESTONES COMPLETED': 'المراحل المكتملة', 'BACK TO MULTIPLAYER': 'العودة إلى اللعب', 'CAREER CHALLENGES': 'تحديات المسيرة',
    'DEPLOYMENT': 'الانتشار', 'GET IN THE FIGHT': 'ادخل المعركة', 'COMPLETE LOCAL MATCHES.': 'أكمل مباريات محلية', 'TOTAL': 'المجموع',
    'COMBAT': 'القتال', 'EARN CONFIRMED ELIMINATIONS.': 'حقق إقصاءات مؤكدة', 'VICTORY': 'فوز', 'FINAL KILL': 'الإقصاء الأخير', 'SKIP': 'تخطي', 'WIN THE FIGHT': 'اربح المعركة',
    'WIN LOCAL MATCHES.': 'اربح مباريات محلية', 'LOCAL MILESTONES': 'مراحل محلية', 'NO ONLINE REWARDS OR RESET TIMER': 'بدون مكافآت أونلاين أو مؤقت تصفير',
    'COMPLETE': 'مكتمل', 'LOCAL CHALLENGE TRACKER': 'متابعة التحديات',

    // Store
    'COLLECTION / WEAPON FINISHES': 'المجموعة / طلاءات الأسلحة', 'LOCAL COSMETICS': 'مظاهر محلية', 'ALL': 'الكل', 'REACTIVE': 'تفاعلي',
    'SEARCH FINISHES': 'ابحث في الطلاءات', 'AVAILABLE FOR SELECTED WEAPON': 'متاح للسلاح المختار', 'AVAILABLE FOR THIS WEAPON': 'متاح لهذا السلاح',
    'NO COMPATIBLE FINISHES MATCH YOUR SEARCH.': 'لا توجد طلاءات متوافقة مع بحثك', 'FINISH SHOWCASE': 'عرض الطلاء', 'TEXTURE PREVIEW': 'معاينة الخامة',
    'WEAPON PREVIEW': 'معاينة السلاح', 'AVAILABLE': 'متاح', 'NO FINISH SELECTED': 'لم يتم اختيار طلاء',
    'CHOOSE A COMPATIBLE FINISH FROM THE COLLECTION.': 'اختر طلاءً متوافقًا من المجموعة', 'COMPATIBLE LOADOUT': 'العتاد المتوافق',
    'EQUIP & PREVIEW IN GUNSMITH': 'ركّب وعاين في ورشة السلاح', 'OPEN GUNSMITH': 'افتح ورشة السلاح', 'COSMETIC COLLECTION': 'مجموعة المظاهر',
    'NO PURCHASES REQUIRED': 'بدون مشتريات', 'FINISH PREVIEWS': 'معاينة الطلاءات', 'EQUIPPED ON ACTIVE WEAPON': 'مركّب على السلاح الحالي',
    'RESTORE THE WEAPON’S ORIGINAL FINISH.': 'استرجع الطلاء الأصلي للسلاح', 'VIEW EQUIPPED FINISH': 'عرض الطلاء المركّب',
    'FACTORY': 'المصنع', 'ELITE': 'النخبة', 'LIVE': 'حي', 'MASTERY': 'الإتقان', 'EXCLUSIVE': 'حصري', 'CURRENT WEAPON': 'السلاح الحالي',
    'WEAPON SLOT': 'مكان السلاح', 'WEAPON / CAMO': 'السلاح / التمويه', 'COSMETIC COLLECTION PREVIEW': 'معاينة مجموعة المظاهر', 'FINISH CATEGORIES': 'فئات الطلاء',
    'AVAILABLE CAMOUFLAGE FINISHES': 'طلاءات التمويه المتاحة',

    // Weapon classes and graphics summary
    'AR': 'بندقية هجومية', 'SMG': 'رشاش خفيف', 'SHOTGUN': 'شوزن', 'PISTOL': 'مسدس',
    'PBR MATERIALS': 'خامات PBR', 'STANDARD MATERIALS': 'خامات قياسية', 'LOW MESHES': 'مجسمات منخفضة', 'MEDIUM MESHES': 'مجسمات متوسطة',
    'HIGH MESHES': 'مجسمات عالية', 'ULTRA MESHES': 'مجسمات فائقة', 'BAKED CONTACT ONLY': 'ظلال تلامس ثابتة فقط', 'GOD RAYS': 'أشعة الشمس',
    'CINEMATIC POST (BLOOM, SHARPEN, LENS, GRAIN, VIGNETTE)': 'معالجة سينمائية (توهج، حدّة، عدسة، حبيبات، تظليل)',
    'OUTPUT STAYS UNCHANGED': 'حجم الإخراج كما هو', 'FSR 1': 'FSR 1',
    'MOBILE FAST RECONSTRUCTION': 'إعادة بناء سريعة للموبايل', 'MOBILE EDGE RECONSTRUCTION': 'إعادة بناء الحواف للموبايل',

    // Pause and errors
    'PLAY': 'العب', 'DEFEAT': 'خسارة', 'DRAW': 'تعادل',
    'CLICK PLAY TO CAPTURE YOUR MOUSE. DRAG-TO-LOOK IS AVAILABLE IF CAPTURE IS BLOCKED.': 'اضغط «العب» لتثبيت الماوس، ويمكنك السحب للنظر إن تعذّر ذلك',
    'TAP RESUME TO CONTINUE.': 'اضغط استئناف للمتابعة', 'RESUME TO CONTINUE; MOUSE CAPTURE IS OPTIONAL.': 'اضغط استئناف للمتابعة، وتثبيت الماوس اختياري',
    'PAUSED': 'إيقاف مؤقت', 'RESUME': 'كمّل', 'GRAPHICS INTERRUPTED': 'توقفت الرسومات', 'RELOAD GAME': 'أعد تحميل اللعبة', 'BACK TO MENU': 'العودة للقائمة',
    // Multiplayer (online rooms and Wi-Fi matches)
    'PLAY ONLINE': 'العب أونلاين', 'ONLINE': 'أونلاين', 'WI-FI': 'واي فاي', 'UP TO 5 V 5': 'حتى 5 ضد 5',
    'CREATE ROOM': 'إنشاء غرفة', 'JOIN WITH CODE': 'انضم بالكود', 'OPEN ROOMS': 'الغرف المفتوحة', 'SEARCHING…': 'جارٍ البحث…',
    'PLAYER NAME': 'اسم اللاعب', 'CODE': 'الكود', 'PLAYER': 'لاعب', 'LOBBY': 'اللوبي', 'IN PROGRESS': 'شغالة دلوقتي',
    'NO OPEN ROOMS YET. CREATE ONE AND SHARE THE CODE.': 'لا توجد غرف مفتوحة بعد. أنشئ غرفة وشارك الكود.',
    'PLAY ON THIS WI-FI': 'العب على الواي فاي ده', 'WI-FI MATCH': 'ماتش واي فاي', 'JOIN ADDRESS': 'انضم بالعنوان',
    'EVERYONE ON THE SAME WI-FI MEETS HERE BY ITSELF. NO INTERNET NEEDED.': 'كل اللي على نفس الواي فاي بيتجمعوا هنا لوحدهم، من غير نت.',
    'EVERYONE ON THE SAME WI-FI MEETS HERE BY ITSELF. WITHOUT INTERNET, ONE PLAYER NEEDS THE ANDROID APP.': 'كل اللي على نفس الواي فاي بيتجمعوا هنا لوحدهم. من غير نت لازم لاعب واحد يكون معاه تطبيق أندرويد.',
    'LOOKING FOR PLAYERS ON THIS WI-FI…': 'بندوّر على لاعبين على الواي فاي ده…', 'WAITING FOR PLAYERS ON THIS WI-FI…': 'مستنيين لاعبين على الواي فاي ده…',
    '1 PLAYER NEARBY': 'لاعب قريب', 'CONNECT TO A WI-FI NETWORK FIRST': 'اتصل بشبكة واي فاي الأول', 'RECONNECTING…': 'بنرجّع الاتصال…',
    'CONNECTING…': 'جارٍ الاتصال…', 'ROOM CODE': 'كود الغرفة',
    'PLAYERS WITHOUT THE APP: OPEN': 'اللاعبون بدون التطبيق: افتحوا', 'ON THE SAME WI-FI.': 'على نفس الواي فاي.',
    'SOMEONE DOES NOT SEE THE MATCH? WITH INTERNET, THEY JOIN WITH THIS ROOM CODE:': 'حد مش شايف الماتش؟ لو معاه نت يدخل بكود الغرفة ده:',
    'REAL PLAYERS ONLY, NO BOTS.': 'لاعيبة حقيقيين بس، من غير بوتات.',
    'REAL PLAYERS ONLY, NO BOTS. THE NEXT MATCH STARTS AUTOMATICALLY.': 'لاعيبة حقيقيين بس، من غير بوتات. الماتش اللي بعده بيبدأ لوحده.',
    'NO BOTS. ONLY THE PLAYERS IN THIS ROOM FIGHT EACH OTHER.': 'من غير بوتات. اللاعيبة اللي في الأوضة بس هما اللي بيلعبوا ضد بعض.',
    'NO BOTS': 'من غير بوتات',
    'WITH BOTS': 'ببوتات',
    'PLAYERS': 'عدد اللاعيبة',
    'WAITING FOR ANOTHER PLAYER…': 'مستنيين لاعب تاني…',
    'WAITING FOR YOUR FRIENDS…': 'مستنيين أصحابك…',
    'THE ROOM OWNER STARTS THE MATCH': 'صاحب الأوضة هو اللي بيبدأ الماتش',
    'TEAM A': 'الفريق أ', 'TEAM B': 'الفريق ب', 'JOIN TEAM A': 'انضم للفريق أ', 'JOIN TEAM B': 'انضم للفريق ب',
    'LEAVE': 'خروج', 'START MATCH': 'ابدأ المباراة', 'MATCH LIVE': 'المباراة جارية', 'MATCH IN PROGRESS': 'المباراة جارية',
    'ONLINE SERVICE UNAVAILABLE': 'خدمة الأونلاين غير متاحة', 'CONNECTION FAILED': 'فشل الاتصال',
    'CONNECTION TO THE ROOM WAS LOST': 'انقطع الاتصال بالغرفة', 'COULD NOT REACH THE ROOM': 'تعذّر الوصول للغرفة',
    'ENTER THE 5-LETTER CODE': 'اكتب الكود المكوّن من 5 حروف', 'GAME VERSION DIFFERS FROM THE ROOM': 'نسخة اللعبة مختلفة عن الغرفة',
    'ROOM IS FULL': 'الغرفة ممتلئة', 'THE ROOM WAS CLOSED': 'الغرفة اتقفلت',
    'MATCH STARTS IN': 'المباراة تبدأ خلال', 'AMMO RESUPPLIED': 'تم تزويد الذخيرة', '+1 MAGAZINE': '+1 خزنة',
    // Accounts (hof-cloud-1.0.js), loading and lobby messages. The first-launch screens carry their own Arabic.
    'SIGN IN OR CREATE AN ACCOUNT': 'سجّل دخول أو اعمل حساب',
    'SIGN IN WITH ANOTHER ACCOUNT': 'ادخل بحساب تاني',
    'CONTINUE WITH GOOGLE': 'كمّل بحساب جوجل',
    'I FORGOT MY PASSWORD': 'نسيت كلمة المرور',
    'SIGNED IN · PROGRESS SAVED': 'دخلت · وتقدّمك اتحفظ',
    'RESET LINK SENT · CHECK YOUR EMAIL': 'اللينك اتبعت · بص على إيميلك والسبام',
    'SIGN IN TO KEEP YOUR PROGRESS': 'سجّل دخول عشان تقدمك ما يضيعش',
    'WRONG PASSWORD. IF YOU JOINED WITH GOOGLE, USE THE GOOGLE BUTTON': 'كلمة المرور غلط. لو سجّلت بجوجل، ادخل بزرار جوجل',
    'USE AT LEAST 6 CHARACTERS FOR THE PASSWORD': 'كلمة المرور لازم 6 حروف أو أكتر',
    'THE BROWSER BLOCKED THE GOOGLE WINDOW. TAP THE BUTTON AGAIN': 'المتصفح منع شباك جوجل. دوس الزرار تاني',
    'THE GOOGLE WINDOW WAS CLOSED. TRY AGAIN': 'شباك جوجل اتقفل. جرّب تاني',
    'YOU ARE PLAYING AS A GUEST. SIGNING OUT DELETES THIS PROGRESS FOR GOOD. SIGN IN FIRST TO KEEP IT.': 'انت بتلعب كضيف. لو خرجت، تقدّمك دا هيتمسح نهائيًا. سجّل دخول الأول لو عايز تحتفظ بيه.',
    'AS A GUEST YOUR PROGRESS STAYS ON THIS DEVICE. SIGN IN WITH GOOGLE, OR WITH AN EMAIL AND A PASSWORD, AND THE SAME ACCOUNT BRINGS IT BACK ON ANY PHONE OR PC. GRAPHICS AND CONTROL SETTINGS STAY ON EACH DEVICE.': 'وانت ضيف تقدّمك على الجهاز ده بس. سجّل دخول بجوجل أو بإيميل وكلمة مرور، ونفس الحساب هيرجّعه على أي تليفون أو كمبيوتر. إعدادات الجرافيكس والتحكم بتفضل على كل جهاز لوحده.',
    'NO CONNECTION. CHECK YOUR INTERNET AND TRY AGAIN': 'مفيش نت. اتأكد من الاتصال وجرّب تاني', 'ACCOUNTS ARE NOT AVAILABLE RIGHT NOW. TRY AGAIN LATER': 'الحسابات مش متاحة دلوقتي. جرّب بعدين',
    'TOO MANY TRIES. WAIT A MINUTE': 'محاولات كتير. استنى دقيقة', 'ENTER A VALID EMAIL': 'اكتب إيميل صحيح', 'ENTER YOUR PASSWORD': 'اكتب كلمة المرور',
    'STARTING': 'جارٍ البدء',
    'UI & LOADOUT': 'الواجهة والعتاد', 'RENDERER LIBRARIES': 'مكتبات الرسوم', 'ENGINE & SCENE': 'المحرك والمشهد', 'WORLD & MATERIALS': 'العالم والخامات',
    'LIGHTING & WEATHER': 'الإضاءة والطقس', 'VIEW RIG & SHADOWS': 'السلاح والظلال', 'RENDER LOOP': 'حلقة الرسم',
    'GUEST': 'ضيف',
    'EMAIL': 'البريد الإلكتروني', 'PASSWORD': 'كلمة المرور',
    'SHOW': 'إظهار', 'HIDE': 'إخفاء',
    'SIGN IN': 'تسجيل الدخول',
    'LOADING GAME': 'تحميل اللعبة', 'PREPARING LOADOUT': 'تجهيز العتاد', 'BUILDING THE WORLD': 'بناء العالم', 'SETTING THE SCENE': 'تجهيز المشهد', 'PREPARING OPERATOR': 'تجهيز المقاتل', 'ALMOST READY': 'جاهز تقريبًا', 'LOADING': 'جارٍ التحميل', 'LOADING…': 'جارٍ التحميل…', 'READY.': 'جاهز.', 'PREPARING THE MATCH…': 'تجهيز المباراة…', 'CLOUD SAVE UNAVAILABLE': 'الحفظ السحابي مش متاح', 'CAREER PROGRESS SAVED TO YOUR ACCOUNT': 'تقدم المسيرة محفوظ على حسابك', 'ALL COMPLETED MATCHES': 'كل المباريات المكتملة', 'COMPLETE MATCHES.': 'أكمل مباريات.', 'WIN MATCHES.': 'اربح مباريات.', 'COMPLETE MATCHES, EARN ELIMINATIONS AND SECURE VICTORIES TO ADVANCE THROUGH THREE MILESTONES.': 'أكمل المباريات وحقق الإقصاءات والانتصارات لتتقدم عبر ثلاث مراحل.', 'BEST PERFORMANCE · SMOOTH PLAY ON OLDER PHONES': 'أفضل أداء · لعب سلس على الهواتف الأقدم', 'BALANCED LOOK AND PERFORMANCE': 'توازن بين الشكل والأداء', 'SHARPER TEXTURES AND REAL-TIME SHADOWS': 'خامات أوضح وظلال حية', 'HIGH-DETAIL WORLD AND LONG VIEW DISTANCE': 'عالم عالي التفاصيل ومدى رؤية بعيد', 'EVERY EFFECT ON · FOR POWERFUL DEVICES': 'كل المؤثرات مفعّلة · للأجهزة القوية', 'FULL RESOLUTION.': 'دقة كاملة.', 'TRY AGAIN': 'حاول مرة أخرى', 'PREVIEW LOADING…': 'جارٍ تحميل المعاينة…', 'PREVIEW UNAVAILABLE': 'المعاينة غير متاحة', 'OPERATOR PREVIEW': 'معاينة المقاتل', 'FIRETEAM READY': 'الفريق جاهز', 'OPERATOR READY': 'المقاتل جاهز', 'BUILD SAVED': 'تم حفظ التجهيزة', 'ACTIVE OPERATOR.': 'المقاتل النشط.', 'COULD NOT START THE MATCH. TRY AGAIN.': 'تعذر بدء المباراة. حاول مرة أخرى.', 'THE GAME HIT A GRAPHICS PROBLEM.': 'حدثت مشكلة في الرسوم.', 'THE GAME HIT A GRAPHICS PROBLEM. RELOAD, OR SWITCH TO SAFE GRAPHICS.': 'حدثت مشكلة في الرسوم. أعد التحميل أو استخدم الرسوم الآمنة.', 'THE GAME COULD NOT START. CHECK YOUR CONNECTION AND TRY AGAIN.': 'تعذر تشغيل اللعبة. تأكد من الاتصال وحاول مرة أخرى.',
    'DIRECTIONAL COMBAT AUDIO, FOOTSTEPS AND AMBIENCE.': 'صوت قتال اتجاهي وخطوات وأصوات البيئة.',
    'HUD LAYOUT': 'أماكن الأزرار', 'DRAG TO MOVE · TAP A CONTROL TO RESIZE': 'اسحب للتحريك · اضغط على زر لتغيير حجمه', 'SELECT A CONTROL': 'اختر زرًا', 'MOVE STICK': 'عصا الحركة', 'KILL FEED': 'سجل القتلات', 'PEEK': 'ميل', 'PEEK LEFT': 'ميل شمال', 'PEEK RIGHT': 'ميل يمين', 'LEFT FIRE': 'إطلاق يسار', 'FIRE': 'إطلاق', 'AIM': 'تصويب', 'RELOAD': 'إعادة تعبئة', 'JUMP': 'قفز', 'CROUCH': 'انحناء', 'SPRINT': 'ركض', 'INSPECT': 'فحص', 'BARREL ROLL': 'لفّة حول نفسك', 'LOOP': 'قلبة', 'TURN BACK': 'ارجع لورا', 'PAUSE': 'إيقاف', 'MAP': 'الخريطة', 'HOST': 'المضيف', 'FPS & PING BAR': 'شريط الإطارات والبنج', 'CUSTOMIZE HUD LAYOUT ›': 'تخصيص تخطيط الواجهة ›', 'CUSTOMIZE HUD': 'تخصيص الواجهة', 'MOVE AND RESIZE BUTTONS, THE MAP AND THE STATS BAR.': 'حرّك الأزرار والخريطة وشريط الإحصاءات وغيّر حجمها.',
    'FIND MATCH': 'ابحث عن مباراة', 'QUICK MATCH': 'مباراة سريعة', 'LIVE MATCHES': 'مباريات جارية', 'PRIVATE ROOM': 'غرفة خاصة', 'CREATE PRIVATE ROOM': 'إنشاء غرفة خاصة',
    'FINDING MATCH': 'جارٍ البحث عن مباراة', 'PUBLIC MATCH': 'مباراة عامة', 'STARTING': 'تبدأ قريبًا', 'LOOKING FOR A LIVE MATCH…': 'نبحث عن مباراة جارية…', 'JOINING…': 'جارٍ الانضمام…',
    'QUICK MATCH · UP TO 5 V 5': 'مباراة سريعة · حتى 5 ضد 5',
    'NO LIVE MATCHES RIGHT NOW. FIND A MATCH AND ONE STARTS FOR YOU.': 'لا توجد مباريات جارية الآن. ابحث عن مباراة وستبدأ لك واحدة.',
    'A PLAYER LEFT · FINDING A NEW MATCH…': 'لاعب غادر · نبحث عن مباراة جديدة…', 'CONNECTION LOST · FINDING A NEW MATCH…': 'انقطع الاتصال · نبحث عن مباراة جديدة…',
    'LUCKY WHEELS': 'عجلات الحظ', 'COMING SOON': 'قريبًا', 'SPIN FOR EXCLUSIVE WEAPONS AND FINISHES. THE FIRST WHEELS ARE ON THE WAY.': 'لف العجلة واكسب أسلحة وتمويهات حصرية. أول العجلات في الطريق.',
    'LUCKY WHEEL': 'عجلة الحظ', 'SPIN': 'لف العجلة', 'JACKPOT · NEW WEAPON': 'الجائزة الكبرى · سلاح جديد', 'EARN COINS': 'اجمع العملات', 'NOT ENOUGH COINS': 'الكوينز مش كفاية', 'WHEEL COMPLETE': 'العجلة اكتملت', 'EQUIP NOW ›': 'جهّزه دلوقتي ›', 'CONTINUE': 'كمّل', 'NEW WEAPON UNLOCKED': 'سلاح جديد اتفتح', 'ADDED TO YOUR BALANCE': 'اتضافت لرصيدك', 'CAMO UNLOCKED FOR THIS WEAPON': 'التمويه اتفتح للسلاح ده', 'JACKPOT': 'الجائزة الكبرى', 'LEGENDARY': 'أسطوري', 'RARE': 'نادر', 'COMMON': 'عادي', 'OFFLINE': 'أوفلاين', '10 PER KILL · 100 PER WIN': '10 لكل قتلة · 100 لكل فوز', '2 PER KILL · 20 PER WIN': '2 لكل قتلة · 20 لكل فوز', 'EVERY SPIN WINS A PRIZE STILL ON THE WHEEL. NOTHING REPEATS, SO THE LAST SPIN ALWAYS LANDS THE KP-40.': 'كل لفة بتكسب جايزة لسه على العجلة. مفيش تكرار، فآخر لفة دايماً بتجيب KP-40.', 'COINS': 'كوينز',
    // Redeem (hof-redeem-1.0.js)
    'REDEEM': 'الأكواد', 'REDEEM A CODE': 'فعّل كود', 'USE CODE': 'فعّل', 'EACH CODE WORKS ONCE ON YOUR ACCOUNT.': 'كل كود بيشتغل مرة واحدة على حسابك.', 'CODE NOT RECOGNISED': 'الكود غير صحيح',
    'CHANGE NAME': 'غيّر الاسم', 'YOU CAN CHANGE IT ONCE A WEEK': 'تقدر تغيره مرة كل أسبوع', 'YOU CAN CHANGE IT AGAIN IN LESS THAN A DAY': 'تقدر تغيره تاني بعد أقل من يوم', 'NAME CHANGED. THE NEXT CHANGE IS IN A WEEK': 'الاسم اتغير. تقدر تغيره تاني بعد أسبوع', 'THIS IS ALREADY YOUR NAME': 'ده اسمك الحالي', 'USE 3 TO 16 LETTERS OR NUMBERS': 'اكتب من 3 لـ 16 حرف أو رقم',
    // Google in the Android app (hof-handoff-1.0.js)
    'SIGN IN WITH GOOGLE': 'ادخل بحساب جوجل', 'CHOOSE YOUR ACCOUNT IN THE BROWSER, THEN COME BACK AND TYPE THE CODE IT SHOWS YOU.': 'اختار حسابك في المتصفح، وبعدها ارجع هنا واكتب الكود اللي ظهرلك.', 'CANCEL': 'إلغاء', 'OPEN GOOGLE AGAIN': 'افتح جوجل تاني',
    'CHOOSE YOUR ACCOUNT IN THE BROWSER FIRST': 'اختار حسابك في المتصفح الأول', 'WRONG CODE. CHECK IT IN THE BROWSER': 'الكود غلط. راجعه من المتصفح', 'THE CODE HAS 8 LETTERS AND NUMBERS': 'الكود 8 حروف وأرقام',
    'ALL CAMOS OPEN, LEVEL 70': 'كل التمويهات اتفتحت ووصلت لليفل 70', 'YOU ALREADY USED THIS CODE.': 'استخدمت الكود ده قبل كده.', 'ANOTHER PLAYER ALREADY USED THIS CODE.': 'لاعب تاني استخدم الكود ده قبلك.', 'THIS CODE NEEDS THE INTERNET. TRY AGAIN IN A MOMENT.': 'الكود ده محتاج نت. جرّب تاني كمان شوية.', 'EVERYTHING IS UNLOCKED ON YOUR ACCOUNT.': 'كل حاجة اتفتحت على حسابك.', 'CODES WORK ON THE GAME SITE AND IN THE APP ONLY.': 'الأكواد بتشتغل على موقع اللعبة وفي التطبيق بس.',
    'RANDOM': 'عشوائي',
    // Updates in the Android app (hof-update-1.0.js)
    'NEW APP': 'تطبيق جديد', 'INSTALL THE NEW APP TO GET THIS UPDATE': 'نزّل التطبيق الجديد عشان توصلك التحديثات', 'OK': 'تمام',
    // Friends (hof-friends-1.0.js)
    'PLAY WITH YOUR FRIENDS': 'العب مع أصحابك', 'SIGN IN TO ADD FRIENDS, SEE WHO IS ONLINE AND PLAY IN ONE ROOM.': 'سجّل دخول عشان تضيف أصحابك وتشوف مين أونلاين وتلعبوا في أوضة واحدة.', 'YOUR FRIEND CODE': 'كود الصداقة بتاعك', 'COPY': 'انسخ', 'ADD A FRIEND': 'ضيف صاحبك',
    'ADD': 'ضيف', 'NOT NOW': 'مش دلوقتي', 'FRIEND CODE': 'كود الصداقة', 'CHECK THE CODE AND TRY AGAIN': 'راجع الكود وجرّب تاني', 'THIS IS YOUR OWN CODE': 'ده الكود بتاعك إنت', 'YOUR FRIENDS LIST IS FULL': 'قايمة أصحابك مليانة',
    'NO PLAYER HAS THIS CODE': 'مفيش لاعب بالكود ده', 'YOU ARE ALREADY FRIENDS': 'إنتوا أصحاب فعلًا', 'YOU ALREADY ASKED. WAITING FOR AN ANSWER': 'بعتله طلب قبل كده، مستنيين رده', 'REQUEST SENT': 'الطلب اتبعت', 'YOU ARE FRIENDS NOW': 'بقيتوا أصحاب',
    'CODE COPIED': 'الكود اتنسخ', 'COULD NOT COPY. WRITE THE CODE DOWN': 'ماعرفناش ننسخه، اكتبه عندك', 'NO FRIENDS YET. SEND YOUR CODE TO A FRIEND, OR TYPE THEIRS.': 'لسه مفيش أصحاب. ابعت كودك لصاحبك، أو اكتب كوده.', 'FRIENDS ARE NOT AVAILABLE RIGHT NOW. TRY AGAIN LATER': 'الأصدقاء مش متاحين دلوقتي. جرّب بعد شوية', 'WANTS TO BE YOUR FRIEND': 'عايز يبقى صاحبك',
    'INVITES YOU TO PLAY': 'بيعزمك تلعب معاه', 'ACCEPT': 'وافق', 'DECLINE': 'ارفض', 'INVITE': 'اعزم', 'INVITED': 'اتعزم',
    'JOIN': 'ادخل', 'REMOVE FRIEND': 'شيل الصاحب', 'KEEP': 'خلّيه', 'IN A ROOM': 'في أوضة', 'IN A MATCH': 'في ماتش',
    'IN YOUR ROOM': 'معاك في الأوضة',
    // Menus (hof-ui-2.5.0.js)
    'FRIENDS': 'أصحابي', 'BOTS': 'بوتات', 'TAP TO CHANGE LOADOUT': 'اضغط لتغيير الطقم', 'CHOOSE A LOADOUT': 'اختر الطقم', 'NEXT LIFE': 'الحياة الجاية', 'LOADOUT FOR YOUR NEXT LIFE': 'الطقم اللي هترجع بيه', 'RIFLE': 'بندقية', 'B-DAY': 'بي داي', 'CHOOSE A MAP': 'اختر الماب', 'THE GRAND FINALE': 'حدث النهاية الكبير',
    'WINTER EVENT': 'حدث الشتاء', 'HARBOR UNDER SNOW, UNTIL 31 JANUARY': 'الميناء تحت الثلج، لحد 31 يناير',
    'NIGHT, RAIN, CONTAINERS': 'ليل ومطر وحاويات', 'BURNING CITY ON THE RIVER, AT DUSK': 'مدينة على النهر بتولّع وقت الغروب',
    'WEEKLY TOP': 'أبطال الأسبوع', 'THIS WEEK': 'الأسبوع ده', 'LAST WEEK': 'الأسبوع اللي فات', 'YOUR PLACE': 'ترتيبك', 'WEEK': 'الأسبوع',
    'SIGN IN TO SEE THE BEST PLAYERS OF THE WEEK AND TAKE YOUR PLACE AMONG THEM.': 'سجّل دخول علشان تشوف أحسن لاعيبة الأسبوع وتاخد مكانك بينهم.',
    'THE WEEKLY TOP IS NOT AVAILABLE RIGHT NOW. TRY AGAIN LATER': 'أبطال الأسبوع مش متاحين دلوقتي. جرّب بعد شوية',
    'YOU DID NOT PLAY LAST WEEK.': 'ملعبتش الأسبوع اللي فات.', 'FINISH A MATCH AND YOU ARE ON THE LIST.': 'خلّص ماتش واحد وهتبقى في القايمة.',
    'NOBODY YET. THE FIRST MATCH OF THE WEEK CAN BE YOURS.': 'لسه مفيش حد. أول ماتش في الأسبوع ممكن يبقى بتاعك.',
    'MAP AND MODE': 'الماب والمود', 'MODE': 'المود', 'GUN GAME': 'سباق الأسلحة', 'HARDPOINT': 'النقطة الساخنة', 'STREAK RUSH': 'سلسلة القتلات', 'AIR ASSAULT': 'هجوم جوي',
    'THE FIRST TEAM TO REACH THE KILL LIMIT WINS.': 'أول فريق يوصل لعدد القتلات المطلوب يكسب.',
    'EVERY KILL GIVES YOU THE NEXT GUN. THE FIRST PLAYER THROUGH ALL 12 WINS FOR THE TEAM.': 'كل قتلة بتديك السلاح اللي بعده. أول لاعب يخلّص الـ12 سلاح يكسّب فريقه.',
    'THE B-DAY EVENT: PLANES, THEN THE TOWN FOR SHELLS, THEN THE GUNS: ONE TEAM LOADS THE WARSHIP, THE OTHER THE GIANT GUN ON THE HILL. THE WINNING TEAM FIGHTS ITSELF FOR ONE WEAPON. AGAINST BOTS YOU TRY IT, ONLINE THE WINNER KEEPS IT.': 'حدث B-Day: طيارات، وبعدها المدينة عشان القذايف، وبعدها السلاحين: فريق بيعمّر السفينة الحربية وفريق بيعمّر المدفع العملاق، واللي يضرب الأول يكسب. الفريق الفايز بيتخانق مع بعضه على سلاح واحد. في ماتش البوتات بتجرّبه بس، وفي الأونلاين اللي يكسبه ياخده.',
    'THREE POINTS AT ONCE. EACH ONE YOUR TEAM HOLDS GIVES A POINT EVERY SECOND, AND THEY MOVE EVERY MINUTE.': '3 نقط مع بعض. كل نقطة فريقك ماسكها بتجيب نقطة كل ثانية، وبيغيروا مكانهم كل دقيقة.',
    'KILLS WITHOUT DYING GIVE YOU PERKS. YOU LOSE THEM WHEN YOU DIE.': 'اقتل من غير ما تموت وتاخد قدرات. بتروح لما تموت.',
    'RIFLES': 'بنادق',
    'LMG': 'رشاش ثقيل', 'MATCHES': 'ماتشات', 'KILLS': 'قتلات', 'BEST STREAK': 'أحسن سلسلة', 'DEATHS': 'مرات الموت', 'HEADSHOTS': 'إصابات الرأس',
    'EARN COINS IN MATCHES: 10 FOR EACH ONLINE KILL, 100 FOR A WIN.': 'اكسب كوينز من الماتشات: 10 لكل قتلة أونلاين و100 للفوز.',
    'EVERY SPIN WINS, AND NOTHING REPEATS.': 'كل لفة بتكسب، ومفيش جايزة بتتكرر.', 'NOT ENOUGH COINS. ONLINE KILL 10, WIN 100.': 'الكوينز مش كفاية. القتلة أونلاين بـ10 والفوز بـ100.',
    'UNTIL 31 JANUARY': 'لحد 31 يناير', 'THIS PACK HAS ENDED': 'الباك خلص خلاص', 'REAPER': 'ريبر', 'BUY PACK': 'اشتري الباك', 'EQUIP': 'البسه', 'TAP AGAIN TO BUY': 'دوس تاني للشراء', 'PACK UNLOCKED': 'الباك اتفتح', 'THE OPERATOR AND THE WEAPON ARE YOURS': 'المقاتل والسلاح بقوا بتوعك', 'WINTER WRATH. HE COMES WITH THE SNOW.': 'غضب الشتاء، بييجي مع التلج.',
    'ASTRAL': 'المجرّة', 'HELL': 'الجحيم', 'SOLSTICE': 'الشتاء', 'VENOM': 'السم', 'RELIC': 'ريليك',
    // Upgrades (hof-upgrades-1.0.js) and the upgrade parts on the wheel
    'UPGRADES': 'الأسلحة المطورة', 'UPGRADE PART': 'قطعة تطوير', 'UPGRADE PARTS': 'قطع التطوير', 'UPGRADE NOW': 'طوّره دلوقتي', 'UPGRADE': 'طوّر السلاح',
    'ONE UPGRADE FOR YOUR WEAPON': 'تطوير واحد لسلاحك', 'PART SAVED. IT FITS THE WEAPON ONCE YOU WIN IT.': 'القطعة اتحفظت. هتركّبها أول ما تكسب السلاح.',
    'ATTACHMENT LOOKS': 'أشكال الملحقات', 'VENOM SCOPES': 'سكوبات السم', 'VENOM ATTACHMENTS': 'ملحقات السم', 'ASTRAL SCOPES': 'سكوبات المجرّة', 'ASTRAL ATTACHMENTS': 'ملحقات المجرّة', 'HELL SCOPES': 'سكوبات الجحيم', 'HELL ATTACHMENTS': 'ملحقات الجحيم', 'SOLSTICE SCOPES': 'سكوبات الشتاء', 'SOLSTICE ATTACHMENTS': 'ملحقات الشتاء',
    'LOOK SAVED. IT SHOWS ONCE YOU WIN THE WEAPON.': 'الشكل اتحفظ. هيظهر أول ما تكسب السلاح.', 'EVERY SCOPE ON THIS WEAPON NOW WEARS IT': 'أي سكوب على السلاح ده هيبقى بالشكل ده', 'EVERY ATTACHMENT ON THIS WEAPON NOW WEARS IT': 'أي ملحق على السلاح ده هيبقى بالشكل ده',
    'BASE': 'الأساسي', 'THE GUN IN ITS GALAXY PAINT': 'السلاح بطلاء المجرّة', 'ADVANCED': 'المتقدم', 'MOVING PAINT, LIGHT RINGS, A WAVE WITH EVERY SHOT': 'طلاء بيتحرك وحلقات نور وموجة مع كل طلقة',
    'BONE AND BURNING LAVA': 'عظم وحمم مولّعة', 'CLAWS AND RIBS, REAL FIRE AND SMOKE THAT FLARE WITH EVERY SHOT': 'مخالب ونار ودخان مع كل طلقة', 'YOUR KILLS GET A LINE OF FIRE OF THEIR OWN': 'قتلاتك بتظهر برسالة من نار',
    'RED, GREEN AND WALNUT UNDER STRING LIGHTS': 'أحمر وأخضر وخشب وحبل لمبات', 'ICE, A GOLD STAR AND RIBBONS OF LIGHT': 'تلج ونجمة دهب وشرايط نور', 'YOUR KILLS GET A LINE OF GOLD AND ICE': 'رسالة دهب وتلج لكل قتلة',
    'MAX': 'الماكس', 'CRACKED STEEL AND A RING OF GREEN LIGHT': 'حديد متشقق وحلقة نور خضرا', 'BROKEN STONE, RINGS AND GREEN SMOKE': 'صخر مكسور وحلقات ودخان أخضر', 'VORTEX, LIGHTNING AND ITS OWN KILL MESSAGE': 'ثقب أسود وبرق ورسالة قتل خاصة',
    'KILL MESSAGE': 'رسالة القتل', 'YOUR KILLS GET AN ASTRAL LINE OF THEIR OWN': 'قتلاتك بتظهر برسالة خاصة بالسلاح',
    'OPEN ITS WHEEL': 'روح لعجلة السلاح', 'WIN THE WEAPON ON ITS WHEEL FIRST.': 'اكسب السلاح من العجلة الأول.', 'FULLY UPGRADED': 'السلاح متطور بالكامل',
    'ONE PART OPENS THE NEXT LEVEL.': 'كل قطعة بتفتح الليڤيل اللي بعده.', 'YOU NEED AN UPGRADE PART. ITS WHEEL HAS TWO.': 'محتاج قطعة تطوير. في العجلة قطعتين.',
    'NEW WEAPON': 'سلاح جديد', 'EQUIP NOW': 'جهّزه دلوقتي',
    'CAMO SAVED. IT OPENS WITH THE WEAPON.': 'التمويه اتحفظ. هيفتح معاك أول ما تكسب السلاح.', 'SOUND': 'الصوت',
    'LANGUAGE & HUD': 'اللغة والشاشة', 'AUTO': 'تلقائي', 'FRAME RATE': 'عدد الفريمات', 'DATA SAVER': 'وضع التوفير ٣٠ فريم', 'STEADY 30 FRAMES, LIGHT FILES, LESS HEAT AND BATTERY': '٣٠ فريم ثابتة وملفات خفيفة وسخونة وبطارية أقل', 'COLOURS': 'شكل الألوان', 'CINEMATIC': 'سينمائي', 'VIVID': 'زاهي', 'NATURAL': 'طبيعي', 'VIBRANCE': 'حيوية الألوان', 'BRINGS PALE COLOURS TO LIFE': 'بيحيي الألوان الباهتة', 'FIELD OF VIEW': 'زاوية الرؤية',
    'ZOOM WHILE AIMING': 'التقريب وقت التصويب', 'FOLLOW FOV': 'حسب الزاوية', 'FIXED': 'ثابت', 'ADVANCED SETTINGS': 'إعدادات متقدمة',
    'RESOLUTION, SHARPENING, MOTION BLUR, BLOOM': 'الدقة والحدة وضبابية الحركة والتوهج', 'RESOLUTION': 'الدقة', 'DISPLAY': 'العرض',
    'FULL SCREEN': 'ملء الشاشة', 'SCREEN STAYS BLACK OR FLICKERS?': 'الشاشة سودا أو بترعش؟', 'START OVER': 'ابدأ من الأول',
    'RESET GRAPHICS': 'رجّع الجرافيكس الأصلي', 'AIMING SENSITIVITY': 'سرعة التصويب', 'INVERT LEFT AND RIGHT': 'اعكس يمين وشمال',
    'INVERT UP AND DOWN': 'اعكس فوق وتحت', 'FULL': 'كاملة', 'VOLUME': 'مستوى الصوت', 'FOOTSTEPS': 'صوت الخطوات',
    'WEATHER AND AMBIENCE': 'الجو والخلفية', 'HITS AND MENUS': 'الإصابات والقوايم', 'MUSIC': 'الموسيقى', 'MUSIC VOLUME': 'صوت الموسيقى', 'FPS AND PING BAR': 'شريط الفريمات والبنج',
    'MOVE OR HIDE BUTTONS': 'تحريك وإخفاء الأزرار', 'BUTTON SIZE': 'حجم الأزرار', 'BUTTON OPACITY': 'وضوح الأزرار',
    'DRAG A BUTTON, OR TAP IT': 'اسحب الزر أو اضغط عليه', 'DONE': 'تم', 'AIR SUPPORT': 'دعم جوي', 'PICK A CONTROL': 'اختر زر',
    'PLAY AGAIN': 'العب تاني', 'LEAVE MATCH': 'اخرج من الماتش', 'THE ROOM OPENS AGAIN IN A FEW SECONDS.': 'الأوضة هتفتح تاني بعد ثواني.',
    'CREATE A ROOM AND SEND ITS CODE TO YOUR FRIENDS, OR TYPE THE CODE THEY SENT YOU.': 'اعمل أوضة وابعت الكود لأصحابك، أو اكتب الكود اللي بعتوه لك.',
    'CREATE A ROOM': 'اعمل أوضة', 'BOTS FILL THE EMPTY PLACES.': 'البوتات بتكمّل الأماكن الفاضية.', 'FINDING A MATCH': 'بندوّر على ماتش',
    'LINKED': 'مربوط', 'SIGN OUT ANYWAY': 'اخرج برضه', 'SIGNING OUT…': 'بنسجّل خروجك…', 'FINISH THE MATCH FIRST': 'خلّص الماتش الأول',
    'YOUR PROGRESS IS NOT SAVED YET, SO YOU ARE STILL SIGNED IN. CHECK YOUR INTERNET AND TRY AGAIN': 'تقدّمك لسه ماتحفظش، فماخرجناكش. راجع النت وجرّب تاني',
    'SYNCING…': 'بنحفظ تقدمك…', 'GUEST ACCOUNT': 'حساب ضيف',
    'PROGRESS WILL UPLOAD WHEN YOU RECONNECT': 'تقدمك هيترفع لما النت يرجع', 'SIGN IN WITH ANOTHER EMAIL': 'سجّل دخول بإيميل تاني',

    // Camo progression
    'LOCKED': 'مقفل', 'MASTER THIS WEAPON': 'أتقن هذا السلاح', 'BOT': 'بوت', 
  };

  // Text with numbers: [pattern on the upper-cased text, Arabic template].
  const PATTERNS = [
    [/^YOU CAN CHANGE IT AGAIN IN 2 DAYS$/, 'تقدر تغيره تاني بعد يومين'], [/^YOU CAN CHANGE IT AGAIN IN (\d+) DAYS$/, 'تقدر تغيره تاني بعد $1 أيام'],
    [/^NEW WEEK IN 2 DAYS$/, 'أسبوع جديد بعد يومين'], [/^NEW WEEK IN (\d+) DAYS$/, 'أسبوع جديد بعد $1 أيام'], [/^ALL TIME: ([\d,]+) KILLS, ([\d,]+) WINS$/, 'من أول ما لعبت: $1 قتلة و$2 فوز'], [/^NEW WEEK IN (\d+) HOURS$/, 'أسبوع جديد بعد $1 ساعة'], [/^LEVEL (\d+)$/, 'المستوى $1'], [/^([\d,]+) OF ([\d,]+) XP TO LEVEL (\d+)$/, '$1 من $2 نقطة للمستوى $3'], [/^\+(\d+) XP$/, '+$1 نقطة'], [/^SAVED ([\d٠-٩].*)$/, 'اتحفظ $1'],
    [/^PLAY (\d+) MATCHES$/, 'العب $1 ماتش'], [/^GET (\d+) KILLS$/, 'حقق $1 قتلة'], [/^WIN (\d+) MATCHES$/, 'اكسب $1 ماتش'], [/^(\d+) V (\d+)$/, '$1 ضد $2'], [/^(\d+) KILLS$/, '$1 إقصاء'], [/^(\d+) HEADSHOT KILLS$/, '$1 إقصاء بالرأس'], [/^FINISH STANDARD$/, 'أكمل القياسي'], [/^FINISH ELITE$/, 'أكمل النخبة'], [/^FIELD ASSETS (\d+) \/ (\d+)$/, 'موارد الميدان $1 / $2'], [/^CAMO UNLOCKED$/, 'تمويه جديد مفتوح'], [/^(\d+) MS$/, '$1 م.ث'], [/^LV (\d+)$/, 'مستوى $1'],
    [/^(\d+) MIN$/, '$1 دقائق'], [/^(\d+) PTS$/, '$1 نقطة'], [/^(\d+) MIN \/ (\d+) PTS$/, '$1 دقائق / $2 نقطة'],
    [/^(\d+) ROUNDS$/, '$1 جولات'], [/^(\d+) AVAILABLE$/, '$1 متاح'],
    [/^(\d+) \/ (\d+) ATTACHMENTS$/, '$1 / $2 ملحقات'], [/^(\d+) \/ (\d+) FINISHES$/, '$1 / $2 طلاء'],
    [/^(\d+) OBJECTIVES$/, '$1 أهداف'], [/^(\d+) MILESTONES$/, '$1 مراحل'], [/^TIER (\d+) \/ (\d+)$/, 'الدرجة $1 / $2'],
    [/^(\d+) OPTIONS$/, '$1 خيارات'], [/^(\d+)% RENDER SCALE · SHARPENED TO YOUR SCREEN$/, '$1% دقة الرسم · مُحسّنة لشاشتك'], [/^(\d+)% OF NATIVE$/, '$1% من الدقة الأصلية'], [/^(\d+) FPS$/, '$1 إطار/ث'], [/^(\d+) MS CYCLE$/, 'دورة $1 ms'], [/^(\d+) MS VISUAL RETURN$/, 'عودة بصرية $1 ms'],
    [/^(\d+) RDS$/, '$1 طلقة'], [/^(\d+) RPM$/, '$1 طلقة/دقيقة'], [/^(\d+) DMG$/, '$1 ضرر'],
    [/^(\d+)PX WORLD TEXTURES$/, 'خامات $1px'], [/^(\d+)PX SHADOWS$/, 'ظلال $1px'], [/^(\d+)× AF$/, 'ترشيح $1×'],
    [/^(\d+)% INTERNAL RESOLUTION$/, 'دقة داخلية $1%'],
    [/^GRAPHICS LOWERED TO (\w+) SO THE GAME KEEPS RUNNING$/, (m, q) => 'نزّلنا الجرافيكس إلى ' + (tr1(q) || q) + ' عشان اللعبة تفضل شغالة'],
    [/^(\d+) PLAYERS NEARBY$/, '$1 قريبين'], [/^(\d+) ELIMINATIONS$/, '$1 إقصاء'], [/^(\d+) DEATHS$/, '$1 وفاة'], [/^(\d+) MATCH XP$/, '$1 خبرة المباراة'],
    [/^([^·]+) PROGRESS$/, (m, a) => 'تقدم ' + (tr1(a) || a)],
    [/^(OPTIC|MUZZLE|UNDERBARREL|MAGAZINE|REAR GRIP|LASER|CHARM): ?(.*)$/, (m, a, b) => AR[a] + ': ' + (tr1(b) || b)],
  ];

  const LETTER = /[A-Za-z]/;
  const EDGE = /^([^A-Za-z0-9]*)(.*?)([^A-Za-z0-9).%…]*)$/s;
  const SEP = /(\s+[·—]\s+)/;
  const SLASH = /(\s+\/\s+)/;

  // Arabic with numbers inside a left-to-right layout: keep "1 / 3" in reading order and let the phrase read right to left.
  const ARABIC = /[\u0600-\u06FF]/;
  function isolate(s) {
    if (!ARABIC.test(s) || !/\d/.test(s)) return s;
    return '\u2067' + s.replace(/\d[\d.,:%x×]*(?:\s*\/\s*\d[\d.,:%x×]*)*/g, (m) => '\u2066' + m + '\u2069') + '\u2069';
  }

  function tr1(text) {
    const k = text.replace(/\s+/g, ' ').trim().toUpperCase();
    if (!k) return null;
    if (Object.prototype.hasOwnProperty.call(AR, k)) return AR[k];
    for (const [re, out] of PATTERNS) if (re.test(k)) return isolate(k.replace(re, out));
    return null;
  }

  // Whole string, then without decorative edge glyphs (‹ › → ↗ ✓ ⚙ ◉ …), then piece by piece around " · ", " / ", " — ".
  function piece(text) {
    const v = tr1(text);
    if (v != null) return v;
    const m = text.trim().match(EDGE);
    if (m && (m[1] || m[3])) { const c = tr1(m[2]); if (c != null) return m[1] + c + m[3]; }
    return null;
  }

  function split(text, re, each) {
    const parts = text.trim().split(re);
    if (parts.length < 2) return null;
    let hit = false;
    const out = parts.map((p, i) => { if (i % 2) return p; const t = each(p); if (t != null) hit = true; return t ?? p; });
    return hit ? out.join('') : null;
  }
  const slashed = (p) => piece(p) ?? split(p, SLASH, piece);

  function translate(text) {
    if (!LETTER.test(text)) return null;
    return slashed(text) ?? split(text, SEP, slashed);
  }

  let lang = 'en';
  try { lang = localStorage.getItem(KEY) === 'ar' ? 'ar' : 'en'; } catch (e) { /* private mode */ }
  const orig = new WeakMap();   // text node -> English it had when we translated it
  const mine = new WeakMap();   // text node -> the Arabic we wrote (so we skip our own mutation)
  const attrOrig = new WeakMap(); // element -> { attr: English }
  const touched = new Set();    // weak refs are not iterable: remember nodes so English can be restored

  const skipped = (el) => !el || !!el.closest(SKIP);

  function doText(n) {
    const cur = n.data;
    if (mine.get(n) === cur) return;
    if (skipped(n.parentElement)) return;
    const t = translate(cur);
    if (t == null) return;
    const out = cur.match(/^\s*/)[0] + t + cur.match(/\s*$/)[0];
    orig.set(n, cur); mine.set(n, out); touched.add(n);
    n.data = out;
  }

  function doAttrs(el) {
    if (skipped(el)) return;
    for (const a of ATTRS) {
      const v = el.getAttribute(a);
      if (!v) continue;
      const store = attrOrig.get(el) || {};
      if (store[a] && store[a].ar === v) continue;
      const t = translate(v);
      if (t == null) continue;
      store[a] = { en: v, ar: t }; attrOrig.set(el, store); touched.add(el);
      el.setAttribute(a, t);
    }
  }

  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 || skipped(root)) return;
    doAttrs(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: (n) => (n.nodeType === 1 && n.matches(SKIP) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
    });
    let n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }

  let pending = new Set(), queued = false;
  const flush = () => {
    queued = false;
    if (touched.size > 4000) touched.forEach((n) => { if (!n.isConnected) touched.delete(n); });
    const list = pending; pending = new Set(); list.forEach(walk); };
  const observer = new MutationObserver((records) => {
    for (const r of records) {
      if (r.type === 'characterData') pending.add(r.target);
      else if (r.type === 'attributes') pending.add(r.target);
      else r.addedNodes.forEach((n) => pending.add(n));
    }
    // Translate in the same microtask checkpoint, before the browser paints, so English never flashes.
    if (!queued) { queued = true; queueMicrotask(flush); }
  });

  function restore() {
    touched.forEach((n) => {
      if (n.nodeType === 3) { if (mine.get(n) === n.data) n.data = orig.get(n); mine.delete(n); }
      else { const s = attrOrig.get(n) || {}; for (const a in s) if (n.getAttribute(a) === s[a].ar) n.setAttribute(a, s[a].en); attrOrig.delete(n); }
    });
    touched.clear();
  }

  function apply(next) {
    lang = next === 'ar' ? 'ar' : 'en';
    try { localStorage.setItem(KEY, lang); } catch (e) { /* ignore */ }
    document.documentElement.lang = lang;
    document.body.classList.toggle('nx-ar', lang === 'ar');
    const sel = document.getElementById('uiLanguage');
    if (sel && sel.value !== lang) sel.value = lang;
    if (lang === 'ar') {
      walk(document.body);
      observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    } else {
      observer.disconnect(); pending.clear();
      restore();
    }
  }

  function boot() {
    const sel = document.getElementById('uiLanguage');
    if (sel) sel.addEventListener('change', () => apply(sel.value));
    apply(lang);
  }

  window.hofI18n = { apply, translate, get lang() { return lang; } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
