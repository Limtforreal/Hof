# إعداد HOF Update Center

## 1) إعداد GitHub Token
أنشئ Fine-grained Personal Access Token من GitHub، وحدد المستودع `Hof-source` فقط.

الصلاحيات المطلوبة:
- Contents: Read and write
- Pull requests: Read and write
- Checks: Read-only
- Metadata: Read-only (تُضاف تلقائياً)

## 2) إعداد Vercel
من مشروع `hof-play` افتح Settings → Environment Variables وأضف في Preview وProduction:

- `GITHUB_TOKEN`: التوكن الذي أنشأته من GitHub.
- `UPDATE_ADMIN_KEY`: كلمة مرور قوية وفريدة لمركز التحديثات.

لا ترسل التوكن في الشات ولا تضعه في ملفات الموقع. بعد إضافة المتغيرات أعد Deploy للمشروع.

إذا تغير اسم المستودع أو الفرع، أضف اختيارياً:
- `GITHUB_OWNER`
- `GITHUB_REPO`
- `GITHUB_BASE_BRANCH`

## 3) الاستخدام
افتح `https://hof-play.vercel.app/update.html`، أدخل مفتاح الإدارة، وارفع ZIP صغيراً يحتوي على الملفات المعدلة فقط.

زر «تحميل قائمة الملفات» يعرض كل ملفات مصدر النشر في فرع GitHub المحدد بعد تطبيق قواعد `.vercelignore`؛ هذه قائمة مصدر النشر وليست فحصاً مباشراً لنظام ملفات Vercel الداخلي. مركز التحديثات يقارن المسارات ويعرض الملفات الجديدة والملفات التي سيتم استبدالها، ثم ينشئ Branch وPull Request وينتظر Vercel Preview. لا يتم دمج التحديث على main إلا بعد نجاح الفحوصات وتأكيدك.

## حدود النسخة الأولى
- ZIP حتى 35 MB
- حتى 100 ملف
- 15 MB كحد أقصى لكل ملف (يُرفع على أجزاء 2 MB)
- المسارات المسموحة: `index.html` و`sw.js` ومجلدات `src/` و`assets/` و`vendor/`

الملفات حتى 15 MB تُرفع على أجزاء 2 MB لتجنب حد حجم الطلب في Vercel. الملفات الأكبر من 15 MB تحتاج مسار تخزين أصول منفصل.
