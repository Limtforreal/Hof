AEGIS 2.3.0 – REALISM CORE
التركيب: ارفع محتويات AEGIS2_ALPHA فوق النسخة 2.2.4 (بما فيها الموديلات والخامات الجديدة)، ثم افتح ?v=230. لا تستبدل index وحده.
الاختيارات:
?v=230&realism=lite — الافتراضي للموبايل على High/Medium. ثلاث طبقات سحب كحد أقصى، إضاءة أرضية مخبوزة وAO، مطر وخامات مبللة.
?v=230&realism=balanced — عدد طبقات السحب من Quality Preset، نفس الإضاءة والألوان.
?v=230&realism=ultra — قوة ضوء مخبوز أكبر وضباب أكثر، وعدد طبقات السحب من الإعداد الحالي؛ Ultra Quality Preset مستقل.
?v=230&realism=off — إيقاف النظام البصري الجديد، يحتفظ بتحسينات الموديلات. Safe Graphics يعطل Realism.
لم يتم قياس FPS على أجهزة Apple. قياسات cache هي محاكاة LRU على primitives المعدلة فقط. لا يوجد Ray Tracing أو SSAO أو volumetric raymarch جديد. الـ AO تقريب على الأرض؛ الضوء المخبوز مبني على صناديق التصادم، وليس كل تفاصيل الهندسة. انعكاسات الماء وظلال القمر ما زالت من المحرك السابق. الـ Lite يقلل طبقات السحب بالفعل. الخامات الجديدة تضيف قراءتين texture للأرض، وتزيل حسابات مصابيح أرضية عند جاهزية الأطلس؛ ليس ضماناً لزمن GPU.
المصادر: https://github.com/BabylonJS/Documentation/blob/master/content/features/featuresDeepDive/scene/optimize_your_scene.md
https://github.com/BabylonJS/Documentation/blob/master/content/features/featuresDeepDive/materials/using/masterPBR.md
https://github.com/google/filament
https://github.com/zeux/meshoptimizer
https://github.com/gamedev-skills/awesome-gamedev-agent-skills
تنفيذ خوارزمية ترتيب المثلثات مستقل مستوحى من مبدأ vertex cache locality، لا يتضمن كود meshoptimizer أو تغيير محرك Babylon. tools/vertex-cache-230-report.json يتضمن القياسات لكل موديل. tools/bake_realism_230.py يعيد توليد الأطلس.
