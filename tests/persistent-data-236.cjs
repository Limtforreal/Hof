const __CUR=require('./current-build.cjs');
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/../src/'+__CUR.persistenceFile+'','utf8');
const records=new Map([['aegis2.alpha.loadout',{key:'aegis2.alpha.loadout',value:'{"weapon":"a5_carbine"}',season:1,updatedAt:1}]]);
class FakeStorage{constructor(){this.data=new Map();}getItem(k){return this.data.has(k)?this.data.get(k):null;}setItem(k,v){this.data.set(String(k),String(v));}removeItem(k){this.data.delete(String(k));}}
const storage=new FakeStorage();
const db={transaction(){const tx={objectStore(){return {get(key){const req={};queueMicrotask(()=>{req.result=records.get(key)||null;req.onsuccess?.();});return req;},put(value){records.set(value.key,value);queueMicrotask(()=>tx.oncomplete?.());},delete(key){records.delete(key);queueMicrotask(()=>tx.oncomplete?.());}};}};return tx;}};
const indexedDB={open(){const req={};queueMicrotask(()=>{req.result=db;req.onsuccess?.();});return req;}};
const cache={async keys(){return [];}};
const caches={async open(){return cache;}};
const listeners={};
const navigator={storage:{async persisted(){return false;},async persist(){return true;},async estimate(){return {usage:100,quota:1000};}}};
const window={Storage:FakeStorage,localStorage:storage,indexedDB};
const document={currentScript:{src:'https://aegis.test/game/src/'+__CUR.persistenceFile+''},addEventListener(name,fn){listeners[name]=fn;}};
const context={window,document,navigator,setTimeout,location:{protocol:'https:',href:'https://aegis.test/game/'},indexedDB,Storage:FakeStorage,caches,URL,Promise,Set,Date,console};
vm.runInNewContext(source,context);
(async()=>{
 await window.__aegisStorageReady;
 assert.equal(storage.getItem('aegis2.alpha.loadout'),' {"weapon":"a5_carbine"}'.trim());
 storage.setItem('aegis2.local.lobby.v1','{"matches":4}');
 await new Promise(resolve=>setTimeout(resolve,0));
 assert.equal(records.get('aegis2.local.lobby.v1').value,'{"matches":4}');assert.equal(records.get('aegis2.local.lobby.v1').season,1);
 const report=await window.hofStorageReport();
 assert.equal(report.indexedDBBackup,true);assert.equal(report.persistentStorage,true);
 console.log('AEGIS 2.3.6 IndexedDB restore, localStorage mirror and storage report: PASS');
})().catch(e=>{console.error(e);process.exitCode=1;});
