import {cloud,getReader,LibraryError,owner,type Song} from './library';
import {session} from './state';
import {formatTime} from './practice.mjs';

// Presentation only. Server authorisation is independent of future commercial plans.
type Feature='import'|'learn'|'practice';
export const access:Readonly<Record<Feature,boolean>>={import:true,learn:true,practice:true};
type Entry={title:string;name?:string;favourite?:boolean;position?:number;played?:number;end?:number;best?:number;mode?:string};
const key='glasslab.piano.history.v1.'+(getReader()?.id||'guest');
export function read<T>(k:string,fallback:T):T{
  try{return JSON.parse(localStorage.getItem(k)||'null')??fallback;}catch{return fallback;}
}
export function save(k:string,value:unknown){
  try{localStorage.setItem(k,JSON.stringify(value));return true;}catch{return false;}
}
export const historyMap=read<Record<string,Entry>>(key,{});
export const recent=()=>Object.keys(historyMap).filter(k=>historyMap[k].played).sort((a,b)=>historyMap[b].played!-historyMap[a].played!);
export const identity=(s:Song)=>s.id||'starter-'+s.title;
export const label=(s:Song)=>historyMap[identity(s)]?.name||s.title;
export function amend(id:string,title:string,patch:Partial<Entry>){
  historyMap[id]={...historyMap[id],title,...patch};
  enqueue(id,{...patch,title});return save(key,historyMap);
}
export function bookmark(){
  const {id,title,time,end,mode}=session;
  if(!id||!end)return;
  const best=Math.max(historyMap[id]?.best||0,Math.floor(time/end*100));
  amend(id,title,{position:time>=end?0:time,played:Date.now(),end,best,mode});
}
export function summary(s:Song){
  const h=historyMap[identity(s)],end=s.duration||h?.end;
  return [h?.favourite?'★':'',end?formatTime(end):'',h?.played?h.best+'% reached':'',!s.midi?'My MIDI':''].filter(Boolean).join(' · ')||'Beginner exercise';
}
export const orderKey='glasslab.order.'+key;
type Patch=Partial<Entry>|string[];
const pending=read<Record<string,Patch>>(key+'.pending',{});
let running:Promise<void>|undefined;
export let syncStatus='';
export function enqueue(field:string,value:Patch){
  const reader=getReader();
  if(!reader||(!reader.linked&&!owner()))return;
  pending[field]=Array.isArray(value)?value:{...pending[field],...value};
  save(key+'.pending',pending);
  void sync();
}
export function sync():Promise<void>{
  if(running)return running;
  const r=getReader();
  if(!r)return Promise.resolve();
  const url='/api/libraries/'+r.id+'/profile',token=owner()?.writeKey||r.readKey;
  running=(async()=>{
    try{
      while(Object.keys(pending).length){
        const field=Object.keys(pending)[0],value=pending[field];
        await cloud(url,token,{key:field,value});
        if(value===pending[field])delete pending[field];
        save(key+'.pending',pending);
      }
      const result=await cloud(url,token);
      if(result.order&&!pending.order)save(orderKey,result.order);
      delete result.order;
      for(const field of Object.keys(result))historyMap[field]={...result[field],...pending[field]};
      save(key,historyMap);
      syncStatus=r.linked||owner()?'Synced':'Read only · link to save';
      window.dispatchEvent(new Event('piano-sync'));
    }catch(error){syncStatus=error instanceof LibraryError&&[401,403].includes(error.status)?'Link again to sync':'Offline · retrying';}
    finally{running=undefined;if(Object.keys(pending).length&&syncStatus==='Synced')void sync();}
  })();
  return running;
}

export function uniqueUploads(uploads:Song[],included:Song[]){
  const normal=(title:string)=>title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  return uploads.filter(song=>!included.some(builtIn=>
    normal(song.title)===normal(builtIn.title)&&song.noteCount===builtIn.noteCount&&
    Math.abs((song.duration??0)-(builtIn.duration??0))<.01));
}
