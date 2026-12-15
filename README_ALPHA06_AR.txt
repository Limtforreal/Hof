HALL OF FAME — AEGIS 2.0 Alpha 0.6.0 / Harbor Atmosphere
تحديث فوق Alpha 0.5.2. فك الضغط في نفس مجلد اللعبة، واستبدل الملفات المتطابقة وادمج assets. لا تحذف الأصول الأصلية. ثم أعد تحميل الصفحة وتحقق من WEBGL · 0.6.0.
Settings > Environment: Harbor night, Industrial dusk, Overcast daylight, Solid sky / compatibility.
Settings > Graphics quality: Auto (افتراضي موصى به للهاتف)، High (خرائط Normal على الهاتف)، Balanced، Performance (بدون خرائط Normal أو ظلال التلامس).
إذا ظهرت مشكلة رسومية: افتح index.html?safe=1 لتعطيل Skybox والإضاءة الإضافية والظلال الأرضية وخرائط Normal. ويمكن أيضاً اختيار Solid sky / compatibility لإخفاء Skybox فقط. أضف safe=1 باستخدام & لو يوجد query string بالفعل.
السماء عبارة عن 3 cubemaps محلية (6 صور 512x512 لكل واحدة) مبنية إجرائياً، بدون HDR أو post-processing أو reflection render targets. إضاءة وضباب متوافقان مع كل بيئة. خرائط PBR على الكمبيوتر، StandardMaterial أخف على الهاتف. تفاصيل الميناء والظلال الأرضية تجميلية؛ تصادمات ومواقع الماب لم تتغير. الحركة وملف motion.js والواجهة الأساسية CSS لم تتغير. لا تغيير للأسلحة والكاموهات أو حسابات اللاعبين.
الاختبارات: صياغة JS، حركة، ملاحة وتصادم، ملفات الخامات، تدفق خيارات الرسوم والفشل الآمن باستخدام test doubles. لا توجد معاينة GPU حقيقية أو اختبار على iPhone في البيئة الحالية. لا توجد انعكاسات حقيقية أو HDR أو Ray Tracing في هذا التحديث.
