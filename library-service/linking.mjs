import {randomBytes,createHash} from 'node:crypto';
import {HttpError} from './errors.mjs';

const hash=value=>createHash('sha256').update(value).digest('hex');
const valid=token=>/^[a-f0-9]{64}$/.test(token||'');
const reject=()=>{throw new HttpError(400,'Invalid library update');};
function patch(data){
  if(data.key==='order'){
    if(!Array.isArray(data.value)||data.value.length>100||data.value.some(s=>typeof s!=='string'||s.length>150))reject();
    return data;
  }
  if(typeof data.key!=='string'||!/^([a-f0-9]{32}|included-[a-f0-9]{16}|starter-.{1,100})$/.test(data.key))reject();
  const v=data.value;
  if(!v||typeof v!=='object'||Array.isArray(v))reject();
  for(const [k,x] of Object.entries(v)){
    if(['name','title','mode'].includes(k)){if(typeof x!=='string'||!x.trim()||x.length>120)reject();}
    else if(k==='favourite'){if(typeof x!=='boolean')reject();}
    else if(['played','best','end','position'].includes(k)){if(!Number.isFinite(x)||x<0||x>(k==='played'?1e14:k==='best'?100:86400))reject();}
    else reject();
  }
  return data;
}

export function linking(store,body){
  const pending=new Map();
  let attempts=0,minute=0;
  async function allowed(id,token,write=false){
    try{await store.authorize(id,token,write);}
    catch(e){
      if(e.status!==401||!valid(token)||!(await store.device(id,hash(token))))throw e;
    }
  }
  async function handle(req,reply){
    const token=/^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization||'')?.[1];
    const path=req.url,post=req.method==='POST';
    const now=Date.now();
    if(post&&path==='/api/link'){
      for(const [code,item] of pending)if(item.expires<=now)pending.delete(code);
      if(now-minute>=60000){minute=now;attempts=0;}
      if(++attempts>60||pending.size>=200)throw new HttpError(429,'Try linking again in a minute');
      const code=randomBytes(5).toString('hex').toUpperCase(),secret=randomBytes(32).toString('hex');
      pending.set(code,{digest:hash(secret),expires:now+300000});
      reply(201,{code,secret});return true;
    }
    if(post&&path==='/api/link/check'){
      const {code}=await body(req),item=pending.get(code);
      if(!valid(token)||!item||item.digest!==hash(token)||item.expires<=now)throw new HttpError(410,'Code expired. Request a new one.');
      if(item.id)pending.delete(code);
      reply(200,{id:item.id||null});return true;
    }
    const route=/^\/api\/libraries\/([a-f0-9]{32})\/(profile|link|unlink)$/.exec(path);
    if(!route)return false;
    const [,id,kind]=route;
    if(post&&kind!=='profile'){
      await store.authorize(id,token,true);
      if(kind==='unlink'){
        await store.unlink(id);
        for(const [code,item] of pending)if(item.id===id)pending.delete(code);
      }else{
        const {code}=await body(req),item=pending.get(code);
        if(!item||item.expires<=now||item.id||item.busy)throw new HttpError(410,'Check the code or request a new one');
        item.busy=true;
        try{await store.attach(id,item.digest);item.id=id;}finally{item.busy=false;}
      }
      reply(200,{ok:true});return true;
    }
    if(kind!=='profile'||(!post&&req.method!=='GET'))throw new HttpError(405,'Method not allowed');
    await allowed(id,token,post);
    if(post){
      const {key,value}=patch(await body(req));
      await store.updateProfile(id,key,value);
      reply(200,{ok:true});
    }else reply(200,await store.profile(id));
    return true;
  }
  return {allowed,handle};
}
