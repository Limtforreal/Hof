// v362: Chromium decodes pictures beside the main thread and frees each one after its upload. Elsewhere nothing changes.
const assert = require('assert'), fs = require('fs'), path = require('path');
const game = fs.readFileSync(path.join(__dirname, '../src/aegis-2.4.6.js'), 'utf8'), i = game.indexOf('function bitmaps362(');
const run = (navigator, engine = {}) => { const e = { _features: {}, up: 0, _createTextureBase() { return !!this._features.forceBitmapOverHTMLImageElement; }, _prepareWebGLTexture(...a) { this.up++; assert(!a[3].shut, 'closed before the upload'); }, ...engine };
  new Function('navigator', 'createImageBitmap', game.slice(i, game.indexOf('\n}\n', i)) + '\n}\nreturn bitmaps362')(navigator, () => {})(e); return e; };
const pic = () => ({ close() { this.shut = true; } }), chrome = { userAgentData: {} };
let e = run(chrome), a = pic(), b = pic();
e._prepareWebGLTexture({}, '.jpg', null, a); e._prepareWebGLTexture({ _buffer: b }, '.jpg', null, b); e._prepareWebGLTexture({}, '', null, { width: 1 });
assert(e._createTextureBase() && !e._features.forceBitmapOverHTMLImageElement, 'only while an ordinary texture is made: a sky from an .env file would stand on its head');
assert(e.up === 3 && a.shut && !b.shut, 'a picture the texture keeps for a lost context stays open');
for (e of [run({}), run(chrome, { isWebGPU: true })]) { a = pic(); e._prepareWebGLTexture({}, '.jpg', null, a); assert(!e._createTextureBase() && !a.shut); }
assert(game.indexOf('bitmaps362(engine);if(lowTier309)smallPictures407(engine);await window.hofKtx?.(B,engine);engine.resize();') > i, 'before the first texture');
console.log('ok pictures decoded off the main thread');
