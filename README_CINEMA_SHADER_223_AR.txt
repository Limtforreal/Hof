AEGIS 2.2.3 — CINEMA SHADER

التركيب: فك الضغط فوق نسخة 2.2.2 مع الحفاظ على المسارات. ارفع index.html و src/aegis-2.2.3.js ثم افتح ?v=223.
للمقارنة بنفس الإعدادات: ?v=223&shaderLegacy=1 (المظهر والمسار السابق)، و ?v=223&fsrReference=1 للمسار المرجعي ثنائي المرحلة.

- Mobile FSR: دمج تدرج الألوان وBloom وMotion Blur الاختياري في مرحلة إعادة بناء الصورة نفسها. لا Render Target إضافي. Bloom محلي يستخدم عينات موجودة بالفعل. عند دوران الكاميرا، Motion Blur يضيف عينتين فقط عند تفعيله.
- الحفاظ على الدقة والإعدادات والظلال والانعكاسات والميكانيكس. Native/Desktop: تحسين معاملات التلوين الموجودة دون إضافة مرحلة رسم جديدة.
- عند فشل الشيدر المدمج يعود إلى إعادة بناء الصورة السابقة؛ عند فشلها يُستخدم مسار المحرك المعتاد.
- اختبارات OpenGL ES 2 برسم برمجي واختبارات دورة حياة المحرك. لا قياس FPS حقيقي على iPad Air 4. لا ضمان لأداء مطابق أو أعلى على جهاز حقيقي. Bloom المدمج تقريب محلي وليس مطابقًا بصريًا للمرحلة القديمة.

المراجع التي استُخدمت لدراسة الأسلوب (لا كود خارجي أو مكتبات إضافية):
https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/shader-programming/SKILL.md
https://github.com/gamedev-skills/awesome-gamedev-agent-skills/blob/main/skills/disciplines/performance-optimization/SKILL.md
https://github.com/Playgama/gamedev-skills/blob/main/skills/web-game-performance/SKILL.md
https://github.com/gokayfem/shader-skills
https://doc.babylonjs.com/features/featuresDeepDive/postProcesses/usePostProcesses/
