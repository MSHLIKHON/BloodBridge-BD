const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
module.exports=async function(){
 const root=path.join(__dirname,'..'),manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'));
 assert.equal(manifest.display,'standalone');
 assert.equal(manifest.start_url,'./design/v2/index.html?live=1');
 for(const icon of manifest.icons){const data=fs.readFileSync(path.join(root,icon.src));assert.equal(data.subarray(1,4).toString(),'PNG');assert.equal(data.readUInt32BE(16)+'x'+data.readUInt32BE(20),icon.sizes);}
 const events={},added=[],removed=[];let response;
 const self={registration:{scope:'https://example.test/bloodbridge/'},location:{origin:'https://example.test'},addEventListener:(name,fn)=>events[name]=fn,skipWaiting:async()=>{},clients:{claim:async()=>{}}};
 const caches={open:async()=>({addAll:async urls=>added.push(...urls)}),keys:async()=>['bloodbridge-offline-old','unrelated-cache'],delete:async key=>removed.push(key),match:async()=>({offline:true})};
 vm.runInNewContext(fs.readFileSync(path.join(root,'sw.js'),'utf8'),{self,caches,URL,Response,fetch:async()=>{throw Error('Offline');}});
 let task;events.install({waitUntil:p=>task=p});await task;
 assert.deepEqual(added,['https://example.test/bloodbridge/offline.html','https://example.test/bloodbridge/assets/icons/app-192.png']);
 events.activate({waitUntil:p=>task=p});await task;assert.deepEqual(removed,['bloodbridge-offline-old']);
 events.fetch({request:{method:'GET',mode:'cors',url:'https://example.test/bloodbridge/api/v1/index.php'},respondWith:()=>{throw Error('API intercepted');}});
 events.fetch({request:{method:'POST',mode:'navigate',url:'https://example.test/bloodbridge/request_create.php'},respondWith:()=>{throw Error('POST intercepted');}});
 events.fetch({request:{method:'GET',mode:'navigate',url:'https://example.test/bloodbridge/dashboard.php'},respondWith:p=>response=p});
 assert.equal((await response).offline,true);
 return '9 PWA checks passed: manifest, icons, offline-only caching, cache ownership, API/POST bypass and navigation fallback.';
};
