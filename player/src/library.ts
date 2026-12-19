export type Reader = {linked?:boolean;id: string; readKey: string};
export type Song = {id?: string; title: string; midi?: string; noteCount?: number; duration?: number};
const readerKey = 'pianolens.library.reader.v1';
const valid = (r: Reader | null): r is Reader => !!r && /^[a-f0-9]{32}$/.test(r.id) && /^[a-f0-9]{64}$/.test(r.readKey);
let memoryReader: Reader | null = null;
export function getReader(): Reader | null {
  if (memoryReader) return memoryReader;
  try {const r = JSON.parse(localStorage.getItem(readerKey) || 'null'); return valid(r) ? r : null;} catch {return null;}
}
export function importReader() {
  const hash = new URLSearchParams(location.hash.slice(1));
  if (!hash.has('library')) return;
  const r = {id: hash.get('library') || '', readKey: hash.get('key') || hash.get('read') || ''};
  if (valid(r)) {
    memoryReader = r;
    try {localStorage.setItem(readerKey, JSON.stringify(r));} catch { /* Session access still works. */ }
    // Preserve upload ownership if the user opens a recovery link in the player.
    const writeKey = hash.get('write');
    if (writeKey && /^[a-f0-9]{64}$/.test(writeKey)) {
      try {localStorage.setItem('pianolens.library.owner.v1', JSON.stringify({...r,writeKey}));} catch {}
    }
  }
  history.replaceState(history.state, '', location.pathname + location.search);
}

export class LibraryError extends Error {constructor(public status: number, message: string) {super(message);}}
export async function cache<T>(mode: 'get' | 'put', key: string, value?: T): Promise<T | undefined> {
  if (!('indexedDB' in globalThis)) return;
  return new Promise(resolve => {
    let done=false;
    const finish=(v?:T)=>{if(!done){done=true;clearTimeout(timer);resolve(v);}};
    const timer=setTimeout(()=>finish(),2000);
    const request=indexedDB.open('pianolens-library-v1',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('cache');
    request.onerror=()=>finish();
    request.onsuccess=()=>{
      const db=request.result;
      if(done){db.close();return;}
      const tx=db.transaction('cache',mode==='get'?'readonly':'readwrite');
      const op=mode==='get'?tx.objectStore('cache').get(key):tx.objectStore('cache').put(value,key);
      let result:T|undefined;
      op.onsuccess=()=>{result=op.result;};
      tx.oncomplete=()=>{db.close();finish(result);};
      tx.onerror=tx.onabort=()=>{db.close();finish();};
    };
  });
}
let apiOrigin: string | undefined;
async function request(path:string,reader:Reader,signal:AbortSignal,data?:unknown) {
  if(!apiOrigin){
    const response=await fetch('./library-config.json',{cache:'no-store',signal});
    if(!response.ok) throw new Error('Library configuration unavailable');
    const config=await response.json();
    const url=new URL(config.apiUrl);
    if((url.protocol!=='https:'&&!(location.hostname==='127.0.0.1'&&url.hostname==='127.0.0.1'&&url.protocol==='http:')) || url.pathname!=='/' || url.search || url.hash || url.username || url.password) throw new Error('Invalid library configuration');
    apiOrigin=url.origin;
  }
  const response=await fetch(apiOrigin+path,{method:data===undefined?'GET':'POST',body:data===undefined?undefined:JSON.stringify(data),headers:{...(reader.readKey?{Authorization:'Bearer '+reader.readKey}:{}),...(data===undefined?{}:{'Content-Type':'application/json'})},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal});
  const body=await response.json().catch(()=>({error:'Library service unavailable'}));
  if(!response.ok)throw new LibraryError(response.status,body.error||'Library request failed');
  return body;
}
export async function libraryFetch<T>(kind:'list'|'song', reader:Reader, signal:AbortSignal, id?:string):Promise<{value:T;offline:boolean}> {
  const key=kind==='list'?'list:'+reader.id:'song:'+reader.id+':'+id;
  const controller=new AbortController();
  const abort=()=>controller.abort(); signal.addEventListener('abort',abort,{once:true});
  if(signal.aborted)controller.abort();
  const deadline=setTimeout(abort,75000);
  try {
    const value=await request(`/api/libraries/${reader.id}/songs${kind==='song'?'/'+encodeURIComponent(id!):''}`,reader,controller.signal);
    const data=kind==='list'?value.songs:value;
    if(signal.aborted)throw new DOMException('Aborted','AbortError');
    await cache('put',key,data);
    return {value:data,offline:false};
  } catch(error) {
    if(signal.aborted)throw error;
    if(!(error instanceof LibraryError) || error.status>=500){
      const saved=await cache<T>('get',key);
      if(saved)return {value:saved,offline:true};
    }
    throw error;
  } finally {clearTimeout(deadline);signal.removeEventListener('abort',abort);}
}
export function owner(){
  try{
    const o=JSON.parse(localStorage.getItem('pianolens.library.owner.v1')||'null');
    if(o&&valid(o)&&/^[a-f0-9]{64}$/.test((o as Reader&{writeKey:string}).writeKey)&&o.id===getReader()?.id)return o as Reader&{writeKey:string};
  }catch{}
}
export function attach(id:string,readKey:string){
  const r={id,readKey,linked:true};
  if(!valid(r))throw Error('Please reconnect');
  localStorage.setItem(readerKey,JSON.stringify(r));memoryReader=r;
}
export async function cloud(path:string,token?:string,data?:unknown,signal=AbortSignal.timeout(75000)){
  return request(path,{id:'',readKey:token||''},signal,data);
}

importReader();
