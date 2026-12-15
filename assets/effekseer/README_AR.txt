EffekseerForWeb runtime placement

هذه النسخة تحتوي على طبقة دمج اختيارية. انسخ حزمة التوزيع الرسمية من EffekseerForWeb إلى هذا المجلد بحيث تصبح الملفات:
- assets/effekseer/effekseer.js
- assets/effekseer/effekseer-webgl.js
- assets/effekseer/effekseer-webgl.wasm
- assets/effekseer/Resources/ (بكل الموارد، ومنها 00_Basic/Laser01.efkefc)

الحصول على runtime:
1) https://github.com/effekseer/EffekseerForWeb
2) افتح Actions ثم آخر تشغيل ناجح لـ Distribution Package.
3) نزّل artifact باسم EffekseerForWeb<version> وفك ضغطه.
4) انسخ ملفات WebGL ومجلد Resources إلى assets/effekseer.

بعدها افتح اللعبة على HTTPS. اختبر الربط من Console:
- hofEffekseerReport()
- hofEffekseerTest()
- hofEffekseerStop()

لإضافة مؤثرات اللعب، أنشئ ملفات .efkefc باستخدام Effekseer Editor وضعها بجوار manifest في assets/effekseer/effects/. ثم أضف مفاتيح إلى manifest.json مثل:
  muzzle: muzzle_flash.efkefc
  impactMetal: impact_metal.efkefc
  impactConcrete: impact_concrete.efkefc
  impactWood: impact_wood.efkefc
  impactWater: impact_water.efkefc
  impactCharacter: impact_character.efkefc

إذا لم يوجد runtime أو ملف مؤثر، اللعبة لا تتعطل وتستخدم مؤثرات Babylon الحالية. الهاتف يستخدم WebGL. مسار WebGPU الاختياري لا يزال يستخدم fallback الحالي في هذه المرحلة. احتفظ بملف MIT LICENSE الموجود في حزمة Effekseer.
