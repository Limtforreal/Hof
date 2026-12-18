HALL OF FAME / AEGIS 2.0 — PATCH 1.9.1
TRACER VFX REWORK · CAMO / BLUEPRINT VISUAL IDENTITY

ما الذي تغيّر في الطلقات؟
- إعادة بناء tracer من الصفر بدلاً من تكبير الـ glow القديم.
- ثلاثة أجزاء emissive متراكبة: Outer bloom واسع، وEnergy body ملون، وHot core أبيض/ملون.
- إضافة Projectile head مضيء يتحرك عند مقدمة الطلقة، مع trail ممتد خلفه.
- زيادة طول الـ trail إلى 4.65 وحدات على الهاتف و6.15 على الكمبيوتر، مع سرعة بصرية منفصلة عن hit registration.
- أصبح الـ trail يتحرك من muzzle إلى نقطة الإصابة، ثم يحتفظ بالأثر لفترة قصيرة ويتلاشى بعد وصول الرأس.
- ألوان الـ outer/mid/core مشتقة من الـ camo الحالي؛ والـ blueprints المحفوظة تستخدم الـ camo المحفوظ معها. Godzilla وFrost يحتفظان بألوانهما الافتراضية عند اختيار Original.
- Tracers الخصوم أهدأ وأصغر من Tracers اللاعب حتى لا تختلط قراءة الاشتباك.
- Pooling مع أربعة meshes لكل tracer، بحد أقصى 10 على الهاتف (6 على Low) و18 على الكمبيوتر.
- الـ tracer VFX لا يؤثر على raycast أو damage أو recoil أو fire rate أو hit registration.

الأداء والتوافق
- لا توجد post-process passes جديدة لهذا التأثير.
- لا توجد textures جديدة أو تحميل assets إضافية.
- المواد مشتركة حسب لون الـ camo، والـ meshes يعاد استخدامها.
- بقيت إعدادات motion blur وdynamic resolution من 1.9.0 كما هي.
- Safe Mode يستمر في تعطيل tracer VFX.

طريقة التحديث على InfinityFree
1) فك ضغط PATCH 1.9.1.
2) ارفع index.html إلى مجلد اللعبة الرئيسي واستبدل القديم.
3) ارفع src/aegis-1.9.1.js داخل مجلد src.
4) لا تحذف src/aegis-1.9.0.js أو src/aegis-1.8.9.js أو أي assets أخرى.
5) افتح اللعبة مع: https://aboutfarida.gamer.free/?v=191
6) اختبر داخل مباراة، وليس في شاشة الـ lobby فقط؛ الـ tracers تظهر عند إطلاق النار.

التحقق المنفذ
- node --check للمحرك 1.9.1.
- tracer_polish_smoke.cjs: palette، سماكات الطبقات، طول الـ trail، head، وحساب حركة المقذوف.
- tracer_runtime_smoke.cjs: runtime mock، pooling، تحريك الـ trail، تحرك الرأس، fade، إعادة الاستخدام وSafe Mode.
- تم اختبار منطق الكود في mock؛ لم يتم تشغيل GPU أو التقاط screenshot فعلي من المتصفح، لذلك يلزم اختبار بصري داخل اللعبة بعد الرفع.

الرجوع
استبدل index.html بملف rollback/index_1.9.0.html، ثم افتح اللعبة مع ?v=190.
