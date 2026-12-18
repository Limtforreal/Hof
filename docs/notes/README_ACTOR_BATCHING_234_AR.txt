AEGIS 2.3.4 – ACTOR BATCHING
باتش تراكمي مبني على 2.3.3. انسخ محتويات AEGIS2_ALPHA فوق الإصدار السابق، أو استخدم النسخة الكاملة. افتح ?v=234.
- على الموبايل فقط في الماتش: دمج أجزاء موديل Harbor Operator من 10 إلى 4 primitives. إبقاء خامة الفريق مستقلة والأجزاء ذات تأثير عظمتين مستقلة. لا تغيير للهندسة أو الأنيميشن أو hitboxes. معاملات metallic/roughness محفوظة في palette صغيرة 8-bit (أقصى فرق 0.001961)، وألوان المواد في vertex colors. هناك texture sample إضافية في الأجزاء المدمجة؛ توفير draw calls ليس قياساً لزمن GPU.
- إذا فشل تحميل النموذج المحسن، محاولة النموذج الأصلي قبل SWAT. الكمبيوتر واللوبي يستخدمان النموذج الأصلي. للمقارنة ?v=234&actorLegacy=1 (تعطيل الدمج وإيقاف الأنيميشن خارج الكاميرا، مع الاحتفاظ بإعادة استخدام ذاكرة المحاكاة).
- إيقاف مؤقت لحساب الأنيميشن بعيداً خارج مجال الرؤية فقط، والاستئناف قبل الرؤية أو عند وجود طلقة/وميض. مرحلة الحركة البصرية خارج الكاميرا قد تتغير؛ لا توقف AI أو الضرر.
- إعادة استخدام بيانات interpolation بدل تخصيص objects كل frame، دون تغيير 30Hz أو الدقة التلقائية أو إعدادات High.
- قياس الأداء ?v=234&perf=1 يعرض عدد animation clips المتوقفة.
- اختبارات Node للـ AI وinterpolation وreset وlaser وtracers وtouch وhit effects ودورة animation pause/resume. أداة Python tools/batch_operators_234.py (numpy/Pillow) تتحقق من هندسة وعظام وأنيميشن كل موديل عند إعادة البناء. لم يُختبر عرض النموذج الجديد أو FPS على Safari/iPhone.
المراجع: https://github.com/KhronosGroup/glTF/blob/main/specification/2.0/README.md ؛ https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html ؛ https://github.com/BabylonJS/Documentation/blob/master/content/features/featuresDeepDive/animation/groupAnimations.md
