const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),assert=require('node:assert/strict');
const root=__dirname+'/..';
const html=fs.readFileSync(root+'/index.html','utf8');
const js=fs.readFileSync(root+'/src/'+__CUR.runtimeFile+'','utf8');
const sw=fs.readFileSync(root+'/sw.js','utf8');
assert(html.includes(''+__CUR.runtimeRef+''));
assert(html.includes(''+__CUR.lobbyCssRef+''));
assert(js.includes('lobbyOperatorRendered=false'));
assert(js.includes('mesh.onAfterRenderObservable.addOnce'));
assert(js.includes('lobbySceneReady&&lobbyOperatorRendered&&!renderFailed'));

assert(sw.includes(''+__CUR.shellCache+'')&&sw.includes(''+__CUR.runtimeRef+'')&&sw.includes(''+__CUR.lobbyCssRef+''));
console.log('PASS AEGIS 2.4.4: operator class only after an actual mesh draw.');
