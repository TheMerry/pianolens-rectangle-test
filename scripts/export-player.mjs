import {cpSync,existsSync,readFileSync,writeFileSync,readdirSync,rmSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
const root=resolve(import.meta.dirname,'..');
const output=join(root,'standalone'),build=join(root,'player/dist');
if(!existsSync(join(build,'index.html')))throw Error('Build the player first');
// Render continues publishing standalone/. Preserve the upload page and stable origin/storage.
const oldAssets=resolve(output,'assets');
if(dirname(oldAssets)!==output)throw Error('Asset directory escaped the deployment');
if(existsSync(oldAssets))rmSync(oldAssets,{recursive:true});
for(const name of readdirSync(build))cpSync(join(build,name),join(output,name),{recursive:true});
writeFileSync(join(output,'index.html'),readFileSync(join(output,'index.html'),'utf8').replace(/\r\n?/g,'\n'));
const assets=readdirSync(join(build,'assets')).map(name=>'./assets/'+name);
const version=createHash('sha256').update(assets.join('|')).digest('hex').slice(0,12);
const uploadScript=readFileSync(join(output,'upload.html'),'utf8').match(/src="\.\/(upload.js[^"]*)"/)?.[1]||'upload.js';
const precache=['./','./index.html','./studio.html','./catalog.json','./library-config.json','./upload.html','./'+uploadScript,...assets];
writeFileSync(join(output,'sw.js'),`const CACHE='pianolens-standalone-${version}';
const PRECACHE=${JSON.stringify(precache)};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(PRECACHE.map(url=>new Request(url,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('pianolens-standalone-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{
const url=new URL(event.request.url);if(event.request.method!=='GET'||url.origin!==self.location.origin)return;
if(url.pathname.startsWith('/api/'))return;
if(url.pathname.endsWith('/library-config.json')){event.respondWith(fetch(event.request).catch(()=>caches.match(event.request)));return;}
if(event.request.mode==='navigate')event.respondWith(fetch(event.request).then(response=>response.ok?response:caches.match('./index.html')).catch(()=>caches.match(url.pathname.endsWith('/upload.html')?'./upload.html':url.pathname.endsWith('/studio.html')?'./studio.html':'./index.html')));
else event.respondWith(caches.match(event.request).then(cached=>cached||fetch(event.request)));
});
`);
writeFileSync(join(output,'_redirects'),'/setup /index.html 200\n/link /index.html 200\n/recent /index.html 200\n/choices /index.html 200\n/import /index.html 200\n/play /index.html 200\n/settings /index.html 200\n/songs /index.html 200\n/starter /index.html 200\n');
// Render resolves extensionless requests to matching HTML files on direct visits.
for(const page of ['setup','link','recent','choices','import']){
  cpSync(join(output,'index.html'),join(output,page+'.html'));
}
cpSync(join(output,'sw.js'),join(build,'sw.js'));
console.log('Exported production player to standalone; existing MIDI uploads are unchanged.');
