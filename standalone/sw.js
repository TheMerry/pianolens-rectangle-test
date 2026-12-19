const CACHE='pianolens-standalone-65a4c311b012';
const PRECACHE=["./","./index.html","./studio.html","./catalog.json","./library-config.json","./upload.html","./upload.js?v=d408d087bb3e","./assets/index-DOC_e2gq.js","./assets/index-DS4-4DV5.css","./assets/songs-Cj8OFVoW.js","./assets/studio-Btw8JiRn.js","./assets/studio-D-ale2L6.css"];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(PRECACHE.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('pianolens-standalone-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
if(url.pathname.startsWith('/api/'))return;
if(url.pathname.endsWith('/library-config.json')){event.respondWith(fetch(event.request).catch(()=>caches.match(event.request)));return;}
if(event.request.mode==='navigate')event.respondWith(fetch(event.request).then(response=>response.ok?response:caches.match('./index.html')).catch(()=>caches.match(url.pathname.endsWith('/upload.html')?'./upload.html':url.pathname.endsWith('/studio.html')?'./studio.html':'./index.html')));
else event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));
});
