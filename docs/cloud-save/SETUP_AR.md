# الحسابات والحفظ الأونلاين (Firebase)

اللاعب الضيف بيلعب من غير حساب وتقدّمه على جهازه. لما يسجّل دخول بجوجل أو بإيميل وكلمة مرور، تقدّمه بيتحفظ على Firebase ويرجعله على أي جهاز. ماتشات الأونلاين شغالة على Supabase ومالهاش علاقة بالحسابات.

## ١. المشروع
1. `console.firebase.google.com` ← مشروع جديد.
2. **Security → Authentication → Sign-in method**: فعّل **Google** و**Email/Password** و**Anonymous**. (Anonymous لكود الـ ٢٠ ألف بس، لو اللي بيكتبه ضيف.)
3. **Security → Authentication → Settings → Authorized domains**: ضيف `playhof.vercel.app`.
4. **Databases & Storage → Firestore**: قاعدة **Standard**، بوضع **Production**.

## ٢. قواعد الحماية (من غيرها مفيش حفظ)
**Firestore → Rules**: امسح الموجود كله، الصق محتوى `docs/cloud-save/firestore.rules`، ودوس **Publish**. كل لاعب بيشوف حفظه هو بس، والصداقة بيشوفها الاتنين بتوعها بس، وأبطال الأسبوع (`weeks`) بيشوفهم أي لاعب مسجّل وكل لاعب بيكتب سطره هو بس. أي تعديل في الملف لازم يتنشر تاني.

## ٣. المفاتيح
**Settings → General → Your apps → `</>`**: انسخ `apiKey` و`authDomain` و`projectId` و`appId` في `src/hof-cloud-config.js`. دول معمولين يبقوا عامّين. **إياك تحط ملف service account.**

## ٤. الكود اللي بينفع للاعب واحد بس
كود الـ ٢٠ ألف كوين بياخده أول لاعب يكتبه. عايز ترجّعه يشتغل: **Firestore → Data → codes** وامسح المستند اللي فيه.
لو ضفت كود `once` جديد في `src/hof-redeem-1.0.js`، ضيف الـ hash بتاعه في `firestore.rules` وانشرها تاني.

## ٥. الحدود المجانية
الخطة المجانية (Spark): ٣٠٠٠ لاعب مسجّل في اليوم. اللعبة بترفع الحفظ مرة في الدقيقة بالكتير، والضيوف مابيستهلكوش حاجة.

## ٦. مسح كل الحسابات
**Authentication → Users** للحسابات، و**Firestore → Data → saves** للحفظ. المسح نهائي.

## ٧. الأصدقاء
الطلبات والقايمة في Firestore (`players` لكود كل لاعب، و`friends` لكل اتنين أصحاب)، وحالة الأونلاين والدعوات على Supabase. خطة Supabase المجانية بتستحمل ٢٠٠ جهاز متصل في نفس الوقت: كل لاعب عنده أصحاب بيحسب واحد طول ما اللعبة مفتوحة قدامه.
