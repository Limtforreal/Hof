// HOF i18n 1.0: Arabic menus with bundled Alexandria.
const fs = require('fs'), path = require('path'), assert = require('assert/strict');
const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html'), sw = read('sw.js'), css = read('src/hof-noir-5.0.css');
let n = 0;

// Language picker in Settings → Interface, script loaded after every module that writes menu text.
assert.match(html, /<select id="uiLanguage"><option value="en">English<\/option><option value="ar" lang="ar">العربية<\/option><\/select>/); n++;
const scripts = [...html.matchAll(/<script src="(src\/[^"?]+\.js)/g)].map((m) => m[1]);
assert.equal(scripts[scripts.length - 1], 'src/hof-i18n-1.0.js', 'i18n must load last'); n++;
assert.ok(sw.includes("'./src/hof-i18n-1.0.js?v="), 'i18n in the offline shell'); n++;

// Fonts: bundled, licensed, cached offline, credited, and wired into the HOF families for Arabic code points only.
for (const f of ['Alexandria-Arabic-Variable.woff2']) {
  const buf = fs.readFileSync(path.join(root, 'assets/fonts', f));
  assert.equal(buf.toString('latin1', 0, 4), 'wOF2', f + ' is woff2'); n++;
  assert.ok(sw.includes("'./assets/fonts/" + f + "'"), f + ' in the offline shell'); n++;
}
for (const l of ['OFL_alexandria.txt']) { assert.match(read('assets/fonts/' + l), /SIL Open Font License, Version 1\.1/); n++; }
assert.match(html, /Barlow Condensed and Alexandria — SIL Open Font License 1\.1/); n++;
for (const fam of ['HOF Display', 'HOF Tactical', 'HOF Text']) {
  assert.match(css, new RegExp('font-family: "' + fam + '"; src: url\\("../assets/fonts/Alexandria-Arabic-Variable.woff2"\\)[^}]*unicode-range: U\\+0600-06FF')); n++;
}
assert.match(css, /body\.noir\.nx-ar :is\(#nx-ar#nx-ar#nx-ar, \*\) \{ letter-spacing: 0 !important/); n++;

// Dictionary behaviour in a minimal sandbox.
const vm = require('vm');
const store = {};
const sandbox = { localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } },
  MutationObserver: class { observe() {} disconnect() {} }, queueMicrotask, document: { readyState: 'loading', addEventListener() {} } };
sandbox.window = sandbox;
vm.runInNewContext(read('src/hof-i18n-1.0.js'), sandbox);
const t = sandbox.hofI18n.translate, plain = (s) => (t(s) || '').replace(/[\u2066-\u2069]/g, '');
const cases = {
  'MULTIPLAYER': 'متعدد اللاعبين', 'SETTINGS': 'الإعدادات', 'TEAM DEATHMATCH': 'مواجهة الفرق', 'Eliminate the enemy team': 'اقضِ على فريق العدو',
  '‹ BACK': '‹ رجوع', 'EDIT LOADOUT ›': 'تعديل العتاد ›', 'LEVEL 07': 'المستوى 07', '5 MIN · 50 PTS': '5 دقائق · 50 نقطة',
  '0 / 5 ATTACHMENTS · AR': '0 / 5 ملحقات · بندقية هجومية', 'TEAM DEATHMATCH · END GAME': 'مواجهة الفرق · النهاية', 'OPTIC: EMPTY': 'المنظار: فارغ',
  'AR · 30 RDS · 600 RPM · 34 DMG': 'بندقية هجومية · 30 طلقة · 600 طلقة/دقيقة · 34 ضرر', 'PAUSED': 'إيقاف مؤقت', 'RESUME': 'كمّل', 'Harbor · Team Deathmatch · In progress': 'الميناء · مواجهة الفرق · شغالة دلوقتي',
  '640 of 1,000 XP to level 13': '640 من 1,000 نقطة للمستوى 13', 'Get 25 kills': 'حقق 25 قتلة',
  '12 eliminations · 4 deaths · 50–32 · 1200 match XP': '12 إقصاء · 4 وفاة · 50–32 · 1200 خبرة المباراة', 'Menu language': 'لغة القوائم',
};
for (const [en, ar] of Object.entries(cases)) { assert.equal(plain(en), ar, en); n++; }
// Proper names and numbers stay as they are.
for (const keep of ['RK-7 RAVAGER', 'ONYX', 'DAGGER-9', 'Forest Raid', '0 / 9', '100%']) { assert.equal(t(keep), null, keep); n++; }
// Numbers inside Arabic phrases are isolated so "1 / 3" keeps its reading order.
assert.equal(t('TIER 1 / 3'), '\u2067الدرجة \u20661 / 3\u2069\u2069'); n++;

console.log('ui-i18n-ar-1000: ' + n + ' checks passed');
