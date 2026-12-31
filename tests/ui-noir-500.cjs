// HOF Noir 5.0: black/gold/white theme layer and the gunsmith attachment cards.
const fs = require('fs'), path = require('path'), assert = require('assert/strict');
const root = path.resolve(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html'), sw = read('sw.js');
const css = read('src/hof-noir-5.0.css'), js = read('src/hof-noir-5.0.js');
const runtime = read('src/' + require('./current-build.cjs').runtimeFile);
let n = 0;

// Loaded last so it wins the cascade; script after the 2.5 lobby that it decorates.
const links = [...html.matchAll(/<link[^>]+href="(src\/[^"?]+\.css)[^"]*"[^>]*>/g)].map((m) => m[1]);
assert.equal(links[links.length - 1], 'src/hof-noir-5.0.css', 'noir stylesheet must be the last stylesheet');
const scripts = [...html.matchAll(/<script[^>]+src="(src\/[^"?]+\.js)/g)].map((m) => m[1]);
assert.ok(scripts.indexOf('src/hof-noir-5.0.js') > scripts.indexOf('src/hof-ui-2.5.0.js'), 'noir script runs after the 2.5 lobby script');
assert.match(html, /<body class="[^"]*\bnoir\b/, 'body starts with the noir class');
n += 3;

// Fonts: bundled, declared, licensed, cached for offline play.
const fonts = ['Cinzel-Variable', 'BarlowCondensed-400', 'BarlowCondensed-500', 'BarlowCondensed-600', 'BarlowCondensed-700', 'Barlow-400', 'Barlow-500', 'Barlow-600'];
for (const f of fonts) {
  assert.ok(fs.existsSync(path.join(root, 'assets/fonts', f + '.woff2')), f + ' bundled');
  assert.ok(sw.includes(`'./assets/fonts/${f}.woff2'`), f + ' in the offline shell');
  n += 2;
}
for (const l of ['OFL_cinzel.txt', 'OFL_barlow.txt', 'OFL_barlowcondensed.txt']) { assert.ok(fs.existsSync(path.join(root, 'assets/fonts', l)), l); n++; }
assert.ok(css.includes('Cinzel-Variable.woff2') && css.includes('"HOF Display"'), 'display face declared');
assert.ok(read('src/aegis-1.9.4.css').includes('BarlowCondensed-700.woff2'), 'tactical face declared');
assert.ok(!fs.existsSync(path.join(root, 'assets/fonts/RobotoCondensed-Regular.ttf')), 'old Roboto files removed');
assert.ok(sw.includes("'./src/hof-noir-5.0.css?v=") && sw.includes("'./src/hof-noir-5.0.js?v="), 'noir files in the offline shell');
n += 4;

// Palette: gold, black and white tokens, and the remapped 2.5 variables.
for (const t of ['--nx-black', '--nx-gold', '--nx-white', '--nx-line', '--h25-amber: var(--nx-gold)']) { assert.ok(css.includes(t), 'token ' + t); n++; }

// Gunsmith cards drive the game's own selects, so game logic is untouched.
assert.ok(js.includes("d.sel.dispatchEvent(new Event('change', { bubbles: true }))"), 'cards apply attachments through the select change event');
for (const id of ['optic', 'muzzle', 'underbarrel', 'mag', 'grip', 'laser', 'charm', 'stock']) { assert.ok(new RegExp(`\\b${id}: \\['(top|bottom|side)', \\d\\]`).test(js), 'card placement for ' + id); n++; }
// "Empty" must mean the same thing as in the game: iron sights for the optic, 'none' elsewhere.
const empty = runtime.match(/const EMPTY=\{([^}]*)\}/);
assert.ok(empty, 'runtime EMPTY table found');
const table = Object.fromEntries(empty[1].split(',').map((p) => p.split(':').map((s) => s.replace(/'/g, '').trim())));
assert.equal(table.optic, 'iron_sight');
for (const [k, v] of Object.entries(table)) if (k !== 'optic') assert.equal(v, 'none', 'EMPTY.' + k);
assert.ok(js.includes("const EMPTY = { optic: 'iron_sight' };") && js.includes("(EMPTY[id] || 'none')"), 'noir empty rule matches the runtime');
assert.ok(js.includes("if (equipped && d.id !== 'charm') on++;"), 'charm does not count toward the attachment limit, as in countSlots');
n += 5;

// The list drawer avoids <header>/<footer>: old global rules hide those elements.
assert.ok(!/<header|<footer/.test(js), 'drawer uses plain divs');
// Original names only.
for (const banned of ['BLACK OPS', 'Black Ops', 'BATTLEFRONT', 'AK-47']) { assert.ok(!html.includes(banned), 'index.html still says ' + banned); n++; }
assert.ok(!read('src/hof-ui-2.5.0.js').includes('AK-47') && !read('src/hof-ui-2.5.0.js').includes('BLACK OPS'), 'lobby placeholders use HOF names');
n += 2;

console.log(`PASS hof-noir-5.0: ${n} checks`);
