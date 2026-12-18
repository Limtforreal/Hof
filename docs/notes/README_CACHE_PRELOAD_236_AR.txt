AEGIS 2.3.6 — PERSISTENT CACHE & PRELOAD

الجديد:
- Service Worker على مستوى مجلد المشروع لتخزين ملفات اللعبة الثابتة داخل Cache Storage.
- Cache-first لملفات JS/CSS/GLB والصور والصوت والخامات والملفات الثابتة.
- Network-first لصفحة اللعبة مع نسخة Offline احتياطية.
- الاحتفاظ بملفات الأصول بين إصدارات اللعبة، مع استخدام روابط versioned للملفات التي تتغير.
- تخزين نسخة احتياطية من إعدادات الـ Loadout والـ Blueprints وسجل اللعب المحلي في IndexedDB.
- طلب navigator.storage.persist() لتقليل احتمالية حذف المتصفح للكاش والبيانات تلقائيًا.
- تحميل مسبق لستة Operators وأسلحتهم وأجزاء اليدين قبل تفعيل Deploy.
- تخزين كل صور الـ Camos المتاحة مسبقًا حتى لا يحصل تنزيل عند تبديل الكامو لاحقًا.
- انتظار تحميل خامات المشهد وتجهيز Shader variants شائعة باستخدام Babylon forceCompilationAsync.
- تقرير تشخيصي عبر window.hofStorageReport() و window.__aegisPreloadReport236().

التركيب:
1) ارفع index.html.
2) ارفع sw.js في نفس مجلد index.html.
3) ارفع src/aegis-2.3.6.js و src/aegis-persistence-236.js.
4) احتفظ بباقي ملفات ومجلدات AEGIS2_ALPHA كما هي.
5) استضف اللعبة عبر HTTPS أو localhost حتى يعمل Service Worker.
6) افتح اللعبة مرة واترك مرحلة PRELOADING تكتمل. الزيارات التالية ستستخدم الكاش المحلي.

ملاحظات مهمة:
- أول زيارة تحتاج اتصال إنترنت لتحميل الأصول وتخزينها. الملفات التي لم تُطلب بعد لن تكون مخزنة بعد.
- Cache Storage يخزن ملفات اللعبة، وIndexedDB يحتفظ بنسخة من إعدادات اللعبة وسجلها المحلي.
- يطلب الإصدار Persistent Storage، لكن قرار الموافقة وإمكانية الاحتفاظ النهائي بالكاش يرجعان للمتصفح ومساحة الجهاز. مسح بيانات الموقع أو وضع التصفح الخاص يمسح التخزين.
- WebGL لا يتيح للتطبيق حفظ ملفات Shader binaries الخاصة بكارت الشاشة بصورة محمولة. الإصدار يحمّل ملفات الشيدر والخامات مبكرًا ويجري forceCompilationAsync للـ variants الشائعة في كل جلسة؛ أما الكاش الداخلي لبرامج GPU فيديره المتصفح/التعريف.
- يمكن فحص التخزين من Console عبر: await hofStorageReport()
- ويمكن فحص تقرير التحميل المسبق عبر: hofPreloadReport236()
- إذا لم يدعم الاستضافة Service Worker أو IndexedDB، تستمر اللعبة باستخدام مسار التحميل العادي وlocalStorage كـ fallback.
