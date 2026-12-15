HALL OF FAME / AEGIS 2.0 — PATCH 1.9.0
CAMO TRACERS · MOTION BLUR · MOBILE PERFORMANCE

ما الذي تغيّر؟
- استبدال الـ tracer الرفيع بطبقتين emissive: هالة ملونة واسعة + قلب مضيء واضح، مع تدرج وفيد تدريجي أثناء حركة الطلقة.
- لون الـ tracer مرتبط بالـ camo المختار، ويستخدم ألوان الـ blueprint/mastery الافتراضية لأسلحة Godzilla وFrost أيضاً.
- إضافة لمسة لونية من الـ camo إلى شرر اصطدام الرصاص بالحاويات المعدنية.
- إعادة استخدام tracer meshes وموادها عبر pools؛ الحد الأقصى 14 على الهاتف (10 على Low) و24 على الكمبيوتر لتفادي تضخم الـ draw calls.
- تحسين motion blur داخل نفس post-process pass الحالي، مع smoothing وframe-rate normalization؛ لا توجد temporal history textures أو render pass إضافي.
- تفعيل dynamic resolution تدريجياً على الهاتف فقط عند استخدام Native resolution: يبدأ عند 92%، وينخفض بخطوات صغيرة عند هبوط FPS المستمر، ويرتفع ببطء عند استقرار الأداء. لا يتغير اختيار الدقة اليدوي.
- خفض ظلال الهاتف إلى 1024px كحد أقصى واستخدام PCF بدلاً من PCSS الثقيل على الهاتف.
- إيقاف Bloom التلقائي على الهاتف لتوفير GPU؛ يظل ممكناً تشغيله يدوياً من Graphics Settings.
- تحسين تحديث الـ tracers لتقليل Vector allocations أثناء كل frame.

التوافق والأمان
- لا تغيير في damage أو recoil أو fire rate أو hit registration أو bot AI أو مساحة الماب.
- لا تغيير في HUD أو touch controls أو حفظ الـ loadouts والـ blueprints.
- جميع تأثيرات الطلقات decorative فقط ولا تدخل في collision أو picking.
- Safe Mode يظل محافظاً على تعطيل tracer VFX وpost-processing.
- احتفظ بملف 1.8.9 القديم للرجوع السريع.

طريقة التحديث على InfinityFree
1) فك ضغط PATCH 1.9.0 على جهازك.
2) ارفع index.html إلى مجلد اللعبة الرئيسي واستبدل الملف القديم.
3) ارفع src/aegis-1.9.0.js داخل مجلد src.
4) لا تحذف src/aegis-1.8.9.js أو أي ملفات أصول أخرى.
5) افتح اللعبة بهذا الرابط لإجبار المتصفح على تحميل النسخة الجديدة: https://aboutfarida.gamer.free/?v=190
6) لاختبار الأداء، أضف &perf=1 للرابط أثناء المباراة لعرض FPS وframe time وGPU time إن كان المتصفح يدعم timer queries.

التحقق المنفذ
- node --check على المحرك الجديد.
- tracer_polish_smoke.cjs وtracer_runtime_smoke.cjs: ألوان camo/blueprint، طبقتا الـ tracer، pooling وإعادة الاستخدام والـ Safe Mode، smoothing عند 20–120 FPS.
- performance_adaptive_smoke.cjs: adaptive resolution، hysteresis، احترام الدقة اليدوية، إعدادات Bloom وحدود الظلال على الهاتف.
- patch_integrity_smoke.cjs وharbor_fleet_smoke.cjs: boot target واحتفاظ أسطول السفن.
- لم يتم قياس GPU/FPS فعلياً على iPhone أو جهاز المستخدم من بيئة البناء؛ dynamic resolution يتكيف بعد التشغيل بناءً على القياس الفعلي داخل المتصفح.

الرجوع
استبدل index.html بملف rollback/index_1.8.9.html، واترك src/aegis-1.8.9.js كما هو، ثم افتح الموقع مع ?v=189.
