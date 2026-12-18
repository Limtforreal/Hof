AEGIS 1.9.4 — إصلاح Gunsmith 3D Preview و Deploy
================================================

السبب الحقيقي:
كان كود تجهيز السلاح يحوّل موضع فوهة السلاح إلى Babylon Vector3، ثم يحاول تمريره إلى vec باستخدام spread (...tipInRig). كائن Vector3 ليس iterable، لذلك كان المتصفح يرمي:
Spread syntax requires ... iterable[Symbol.iterator] to be a function

نفس المسار يُستخدم في معاينة Gunsmith وفي تجهيز سلاح اللاعب قبل دخول المباراة؛ لذلك كانت المعاينة ثلاثية الأبعاد تفشل، وكان Deploy يرجع إلى RETRY DEPLOY.

الإصلاح:
- إضافة asVector3 لقبول Babylon Vector3 أو Array/TypedArray بأمان.
- تمرير موضع الفوهة مباشرة إلى muzzleFlash و flashLight دون spread لكائن Vector3.
- تحديث index.html لتحميل aegis-1.9.4.js و CSS مع cache-busting v=194.
- إبقاء رسالة سبب فشل Deploy ظاهرة على شاشات الموبايل بدل إخفائها؛ لو ظهر خطأ آخر سيكون نصه واضحاً تحت إعدادات المباراة.
- الإبقاء على بقية منطق Deploy وتحميل البوتات والخط المحلي كما هو.

طريقة الرفع على InfinityFree:
1. ارفع index.html واستبدل النسخة الحالية.
2. ارفع src/aegis-1.9.4.js و src/aegis-1.9.4.css داخل مجلد src.
3. ارفع assets/fonts كما هو (ملفات Roboto Condensed الثلاثة ورخصتها).
4. لا تحذف ملفات اللعبة القديمة أو مجلدات assets/models أو vendor أو بقية src.
5. افتح الموقع مع ?v=194 أو امسح Cache في المتصفح.

الاختبار:
- فحص JavaScript syntax.
- فحص regression يمنع رجوع spread على Vector3.
- يلزم اختبار فعلي على استضافة InfinityFree للتأكد من ملفات GLB والتحميل من الخادم.
