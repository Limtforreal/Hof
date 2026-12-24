const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/../sw.js','utf8');
const handlers={},stores=new Map();let networkCalls=0,claimed=false,skipped=false;
function makeCache(name){if(!stores.has(name))stores.set(name,new Map());const map=stores.get(name);return {async put(request,response){map.set(typeof request==='string'?request:request.url,response.clone());},async match(request){return map.get(typeof request==='string'?request:request.url)||null;},async keys(){return [...map.keys()].map(url=>({url}));},async delete(request){return map.delete(typeof request==='string'?request:request.url);}};}
const caches={async open(name){return makeCache(name);},async keys(){return [...stores.keys(),'aegis-shell-old'];},async delete(name){if(name==='aegis-shell-old')return true;return stores.delete(name);},async match(request){for(const name of stores.keys()){const hit=await makeCache(name).match(request);if(hit)return hit;}return null;}};
const self={location:{origin:'https://aegis.test'},registration:{scope:'https://aegis.test/game/'},clients:{async claim(){claimed=true;}},addEventListener(name,fn){handlers[name]=fn;},async skipWaiting(){skipped=true;}};
const fetch=async request=>{networkCalls++;return new Response('asset:'+((typeof request==='string'?request:request.url)),{status:200});};
vm.runInNewContext(source,{self,caches,fetch,Response,URL,Promise,Set,Math,console});
(async()=>{
 let installPromise;handlers.install({waitUntil(p){installPromise=p;}});await installPromise;assert(skipped);assert(stores.get(''+__CUR.shellCache+'').has('https://aegis.test/game/index.html'));
 const html=fs.readFileSync(__dirname+'/../index.html','utf8');
 const refs=[...html.matchAll(/(?:src|href)="(src\/[^"]+\.(?:js|css)\?v=[^"]+)"/g)].map(m=>m[1]);
 assert(refs.length>10,'index.html should reference the local shell assets');
 assert(refs.includes('src/'+__CUR.runtimeRef),'index.html loads the live runtime');
 for (const r of refs) assert(source.includes("'./"+r+"'"),'shell must precache '+r+' with the same ?v= as index.html');
 const cached=stores.get(__CUR.shellCache);
 for (const r of refs) assert(cached.has('https://aegis.test/game/'+r),'install must store '+r);
 let activatePromise;handlers.activate({waitUntil(p){activatePromise=p;}});await activatePromise;assert(claimed);
 const assetRequest={url:'https://aegis.test/game/assets/textures/test.png',method:'GET',headers:{has:()=>false},mode:'cors',destination:''};
 // The page has its file before the copy is written: a slow disk must not hold a first visit back.
 let responsePromise,stored;handlers.fetch({request:assetRequest,respondWith(p){responsePromise=p;},waitUntil(p){stored=p;}});const first=await responsePromise;assert(stored,'the copy is written beside the answer');await stored;assert.equal(await first.text(),'asset:https://aegis.test/game/assets/textures/test.png');const afterFirst=networkCalls;
 handlers.fetch({request:assetRequest,respondWith(p){responsePromise=p;}});const second=await responsePromise;assert.equal(await second.text(),'asset:https://aegis.test/game/assets/textures/test.png');assert.equal(networkCalls,afterFirst,'second asset request must be served from persistent cache');
 const shellRequest={url:'https://aegis.test/game/'+refs.find(r=>r.startsWith('src/ui.css')),method:'GET',headers:{has:()=>false},mode:'cors',destination:'style'};
 const afterShellInstall=networkCalls;handlers.fetch({request:shellRequest,respondWith(p){responsePromise=p;}});const shellResponse=await responsePromise;assert.equal(await shellResponse.text(),'asset:'+shellRequest.url);assert.equal(networkCalls,afterShellInstall,'pre-cached shell resources must not be fetched again');
 console.log('AEGIS '+__CUR.shellCache+' Service Worker install, activate, every index.html asset precached at its ?v=, and runtime cache-first: PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});
