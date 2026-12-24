// 3.65: the APK runs in the phone's own browser engine (Android System WebView), which can be years old.
// The first script of the page must fill in what Chrome 88-92 lacks and tell older ones to update.
const assert=require('node:assert/strict'),fs=require('fs'),path=require('path'),vm=require('vm');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const src=(html.match(/<script>(\/\* 3\.65:[\s\S]*?)<\/script>/)||[])[1];assert(src,'compatibility script in the page');
assert(html.indexOf(src)<html.indexOf('<link'),'it runs before anything is loaded');
assert(!/=>|`|\?\.|\?\?(?!=1)|\blet\b|\bconst\b/.test(src),'plain old JavaScript only: it must run where the game cannot');
function run(old,css=true,newSyntax=true){
 const made=[],on={},el=()=>({style:{},setAttribute(){},id:'',innerHTML:''});
 const ctx=vm.createContext({navigator:{userAgent:'Mozilla/5.0 (Linux; Android 9; wv) Chrome/80'},CSS:{supports:()=>css},document:{getElementById:id=>made.find(e=>e.id===id)||null,createElement:el,addEventListener:(n,f)=>{on[n]=f;},body:{appendChild:e=>made.push(e)}}});
 ctx.window=ctx;if(old)vm.runInContext('delete Object.hasOwn;delete Array.prototype.at;',ctx);if(!newSyntax)vm.runInContext("Function=function(){throw new SyntaxError('old')}",ctx);
 vm.runInContext(src,ctx);on.DOMContentLoaded?.();return {ctx,made};
}
let {ctx,made}=run(true);
assert.equal(made.length,0,'Chrome 88-92 play as usual');
assert.deepEqual(JSON.parse(vm.runInContext("JSON.stringify([Object.hasOwn({a:1},'a'),Object.hasOwn({},'toString'),[1,2,3].at(-1),[1,2,3].at(0),[1].at(5)===undefined])",ctx)),[true,false,3,1,true]);
assert.equal(vm.runInContext("(()=>{let n=0;for(const k in [1])n++;return n})()",ctx),1,'the added method is not enumerable');
for(const [css,syntax] of [[false,true],[true,false]]){({ctx,made}=run(true,css,syntax));assert.equal(made.length,1);assert(made[0].innerHTML.includes('com.google.android.webview')&&made[0].innerHTML.includes('Android System WebView'));vm.runInContext('hofTooOld()',ctx);assert.equal(made.length,1,'shown once');}
({ctx,made}=run(false));vm.runInContext('hofTooOld(true)',ctx);assert(made[0].innerHTML.includes('OpenGL ES 3')&&!made[0].innerHTML.includes('play.google.com'),'no WebGL 2: another message');
const game=fs.readFileSync(path.join(__dirname,'../src/aegis-2.4.6.js'),'utf8');
assert(/if\(engine\.webGLVersion<2\)throw/.test(game)&&/hofTooOld\?\.\(true\)/.test(game));
console.log('old android 365 ok');
