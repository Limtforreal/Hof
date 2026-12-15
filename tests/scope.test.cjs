const __CUR=require('./current-build.cjs');
// Compile the complete unmodified bundle, not a fragment with injected declarations.
const cp=require('node:child_process'),assert=require('node:assert/strict'),path=require('node:path');
const file=process.argv[2]||path.join(__dirname,'../src/'+__CUR.runtimeFile+'');
const r=cp.spawnSync('tsc',['--allowJs','--checkJs','--noEmit','--target','es2022','--lib','es2022,dom,dom.iterable','--skipLibCheck',file],{encoding:'utf8'});
if(r.error)throw r.error;
const output=r.stdout+'\n'+r.stderr;
const errors=output.split('\n').filter(l=>/error TS(2304|2552|2663|2448|2454|2449|18004):/.test(l));
assert.deepEqual(errors,[],'Unresolved identifier or scope errors in full source');
console.log('PASS full bundle scope check (unresolved identifiers / shorthand / declaration ordering)');
