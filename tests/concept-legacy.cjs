const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s=fs.readFileSync(__dirname+'/../src/'+__CUR.runtimeFile+'','utf8');
const a=s.indexOf('async function boot(){catalog=')+'async function boot(){catalog='.length;
const c=JSON.parse(s.slice(a,s.indexOf(";options('weapon'",a)));
const ctx=vm.createContext({catalog:c,clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),Math,Number});
const start=s.indexOf('const CAMO_FX='),end=s.indexOf('const tracerPolish=',start);
assert(start>=0&&end>start);
vm.runInContext(s.slice(start,end)+'globalThis.palette=CAMO_FX;globalThis.fx=fxFor;',ctx);
const ids=['original',...c.SKINS.map(x=>x.id),'crimson_dragon','frost_dragon'];
assert.equal(new Set(ids).size,18);assert.equal(new Set(ids.map(x=>ctx.fx(x)[0])).size,18);
for(const id of ids){assert(ctx.palette[id]);assert(/^#[0-9a-f]{6}$/i.test(ctx.fx(id)[0]));}
assert(s.includes("tintSwatUniform(model.a.meshes,team)"));assert(s.includes('renderGroup:0'));assert(s.includes('Lobby_Hold'));assert(s.includes('function tracerLimit()'));
const html=fs.readFileSync(__dirname+'/../index.html','utf8');assert(html.includes('id="tacticalMap"'));assert(html.includes('src/'+__CUR.runtimeRef+''));assert(html.includes('src/concept-1.2.1.css'));
console.log('PASS 18 camo tracer palettes, team variants, lobby equipment, Harbor HUD and active 1.9.2 boot wiring');
