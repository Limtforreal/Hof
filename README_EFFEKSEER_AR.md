# AEGIS 2.0 — EffekseerForWeb Integration (1.8.8)

## الدمج في الكود
- يستخدم bridge مستقل `src/effekseer-bridge.js` مع WebGL context نفسه الذي أنشأه Babylon.js؛ لا يتم إنشاء Canvas أو WebGL context ثانٍ.
- يزامن مصفوفة الكاميرا والـ projection كل frame من Babylon.
- يحدث Effekseer بوحدة deltaFrames (60fps) ويرسم بعد `scene.render()` مع عدم مسح المشهد أو depth buffer.
- ينفذ `engine.wipeCaches(true)` بعد Effekseer حتى لا تبقى حالة WebGL غير متوافقة مع Babylon.
- يمكنه توجيه muzzle وimpact effects إلى Effekseer عند وجود الملفات؛ في حالة عدم وجود المؤثر يعود تلقائياً إلى Particle Pool الحالي.
- WebGPU غير مفعّل في هذا bridge بعد؛ مسار WebGPU يحتفظ بمؤثرات Babylon الحالية.

## الملفات في هذه الحزمة
- `index.html` يحمّل bridge قبل `src/aegis-1.8.8.js`.
- `src/aegis-1.8.8.js` يربط bridge بالـ render loop وبـ VFX events.
- `src/effekseer-bridge.js` طبقة التشغيل والتحميل.
- `assets/effekseer/effects/manifest.json` يحمّل عينة Laser01 كاختبار.

## ما الذي لم يكن موجوداً في ZIP الأصلي؟
ملفات runtime الثنائية `.js/.wasm` وملفات المؤثرات المخصصة غير موجودة في الرفع. لذلك لا يمكن تأكيد ظهور مؤثر Effekseer بصرياً قبل نسخ حزمة EffekseerForWeb الرسمية إلى `assets/effekseer/`. راجع `assets/effekseer/README_AR.txt`.

## اختبار بعد تركيب runtime
افتح اللعبة على HTTPS ثم من Console:
- `hofEffekseerReport()` — حالة runtime والـ effects المحمّلة.
- `hofEffekseerTest()` — تشغيل Laser01 على بعد 5 وحدات أمام الكاميرا.
- `hofEffekseerStop()` — إيقاف المؤثرات النشطة.

## مفاتيح مؤثرات اللعب
أضف ملفات `.efkefc` في مجلد `assets/effekseer/effects/` ثم أضفها إلى `manifest.json` بالمفاتيح: `muzzle`, `impactMetal`, `impactConcrete`, `impactWood`, `impactWater`, `impactCharacter`.

## الاختبارات
تُجرى syntax checks وmock smoke test على bridge. لم يتم GPU visual test لأن runtime binaries غير مرفقة في ZIP الأصلي.
