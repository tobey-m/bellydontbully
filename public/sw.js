/* Cache the offline shell only. Never cache map tiles, GPS, API responses or photos. */
const CACHE='bellydontbully-offline-v5';
const OFFLINE='/offline.html';
const ICON='/icons/icon-192.png';
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll([OFFLINE,ICON])));
});
self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('bellydontbully-offline-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url);
  if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
  if(event.request.mode==='navigate'){
    event.respondWith(fetch(event.request).catch(()=>caches.open(CACHE).then(cache=>cache.match(OFFLINE)).then(response=>response||Response.error())));
  }else if(url.pathname===ICON){
    event.respondWith(fetch(event.request).catch(()=>caches.open(CACHE).then(cache=>cache.match(ICON)).then(response=>response||Response.error())));
  }
});
