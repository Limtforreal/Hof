const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/../sw.js','utf8');
const handlers={},stores=new Map();let networkCalls=0,claimed=false,skipped=false;
function makeCache(name){if(!stores.has(name))stores.set(name,new Map());const map=stores.get(name);return {async put(request,response){map.set(typeof request==='string'?request:request.url,response.clone());},async match(request){return map.get(typeof request==='string'?request:request.url)||null;},async keys(){return [...map.keys()].map(url=>({url}));},async delete(request){return map.delete(typeof request==='string'?request:request.url);}};}
const caches={async open(name){return makeCache(name);},async keys(){return [...stores.keys(),'aegis-shell-old'];},async delete(name){if(name==='aegis-shell-old')return true;return stores.delete(name);},async match(request){for(const name of stores.keys()){const hit=await makeCache(name).match(request);if(hit)return hit;}return null;}};
const self={location:{origin:'https://aegis.test'},registration:{scope:'https://aegis.test/game/'},clients:{async claim(){claimed=true;}},addEventListener(name,fn){handlers[name]=fn;},async skipWaiting(){skipped=true;}};
const fetch=async request=>{networkCalls++;return new Response('asset:'+((typeof request==='string'?request:request.url)),{status:200});};
vm.runInNewContext(source,{self,caches,fetch,Response,URL,Promise,Set,Math,console});
(async()=>{
 let installPromise;handlers.install({waitUntil(p){installPromise=p;}});await installPromise;assert(skipped);assert(stores.get('aegis-shell-v257').has('https://aegis.test/game/index.html'));
 assert(source.includes('./src/aegis-2.4.6.js?v=246'));
 assert(source.includes('./src/aegis-lobby-2.4.6.css?v=246'));
 for (const f of ['./src/aegis-lobby-2.4.16.css?v=256','./src/aegis-lobby-ui-2.4.12.js?v=257','./src/aegis-lobby-rotate-2.4.13.js?v=253','./src/aegis-lobby-ui-2.4.15.js?v=257']) assert(source.includes(f), 'shell must precache '+f);
 let activatePromise;handlers.activate({waitUntil(p){activatePromise=p;}});await activatePromise;assert(claimed);
 const assetRequest={url:'https://aegis.test/game/assets/textures/test.png',method:'GET',headers:{has:()=>false},mode:'cors',destination:''};
 let responsePromise;handlers.fetch({request:assetRequest,respondWith(p){responsePromise=p;}});const first=await responsePromise;assert.equal(await first.text(),'asset:https://aegis.test/game/assets/textures/test.png');const afterFirst=networkCalls;
 handlers.fetch({request:assetRequest,respondWith(p){responsePromise=p;}});const second=await responsePromise;assert.equal(await second.text(),'asset:https://aegis.test/game/assets/textures/test.png');assert.equal(networkCalls,afterFirst,'second asset request must be served from persistent cache');
 const shellRequest={url:'https://aegis.test/game/src/ui.css?v=1.5.4',method:'GET',headers:{has:()=>false},mode:'cors',destination:'style'};
 const afterShellInstall=networkCalls;handlers.fetch({request:shellRequest,respondWith(p){responsePromise=p;}});const shellResponse=await responsePromise;assert.equal(await shellResponse.text(),'asset:https://aegis.test/game/src/ui.css?v=1.5.4');assert.equal(networkCalls,afterShellInstall,'pre-cached shell resources must not be fetched again');
 console.log('AEGIS shell v257 Service Worker install, activate, shell precache and runtime cache-first: PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});
