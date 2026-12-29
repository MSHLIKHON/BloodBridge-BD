/* Offline fallback only. Account pages, API responses and documents are never cached. */
const OFFLINE_CACHE='bloodbridge-offline-v2';
const OFFLINE_URL=new URL('offline.html',self.registration.scope).href;
self.addEventListener('install',event=>{
    event.waitUntil(caches.open(OFFLINE_CACHE).then(cache=>cache.addAll([OFFLINE_URL,new URL('assets/icons/app-192.png',self.registration.scope).href])).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
    event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('bloodbridge-offline-')&&key!==OFFLINE_CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
    if(event.request.method==='GET' && event.request.url===new URL('assets/icons/app-192.png',self.registration.scope).href){
        event.respondWith(caches.match(event.request).then(icon=>icon||fetch(event.request)));
        return;
    }
    if(event.request.method!=='GET'||event.request.mode!=='navigate'||new URL(event.request.url).origin!==self.location.origin)return;
    event.respondWith(fetch(event.request).catch(async()=>{
        const fallback=await caches.match(OFFLINE_URL,{cacheName:OFFLINE_CACHE});
        return fallback||new Response('You are offline. Reconnect and reload to continue.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    }));
});
