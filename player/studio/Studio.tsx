import {createRoot} from 'react-dom/client';
import {useEffect,useState} from 'react';
import {loadMidi,midiTitle} from '../../library-service/midi.js';
import {uniqueUploads,access,amend,historyMap,identity,label,summary,sync,syncStatus,read,orderKey} from '../src/collection';
import {cloud as api,owner,getReader,libraryFetch,type Song} from '../src/library';
import included from '../src/songs.json';
import './studio.css';

export function Studio(){
  const account=owner();
  useEffect(()=>{
    const reload=()=>void sync().then(()=>refresh(n=>n+1));
    reload();const timer=setInterval(reload,30000);
    window.addEventListener('focus',reload);
    return ()=>{clearInterval(timer);window.removeEventListener('focus',reload);};
  },[]);
  const [code,enter]=useState('');
  const [,refresh]=useState(0),[cloud,setCloud]=useState<Song[]>([]);
  const [query,search]=useState(''),[sort,order]=useState('My order'),[status,message]=useState('');
  const [editing,edit]=useState(''),[name,rename]=useState('');
  const [loading,busy]=useState(false);
  useEffect(()=>{
    const reader=getReader(),c=new AbortController();
    const fetchSongs=()=>{
    if(reader)libraryFetch<Song[]>('list',reader,c.signal).then(r=>setCloud(r.value)).catch(()=>{if(!c.signal.aborted)message('Private library offline. Reopen to retry.');});
    };
    fetchSongs();const timer=setInterval(fetchSongs,30000);
    window.addEventListener('online',fetchSongs);
    return ()=>{clearInterval(timer);window.removeEventListener('online',fetchSongs);c.abort();};
  },[]);
  async function add(file:File){
    busy(true);
    try{
      if(file.size>5000000)throw Error('Choose a file under 5 MB.');
      const bytes=new Uint8Array(await file.arrayBuffer()),notes=loadMidi(bytes);
      const duration=notes.reduce((end,n)=>Math.max(end,n.startTime+n.duration),0);
      if(!notes.length||notes.length>25000||!Number.isFinite(duration)||duration>86400)throw Error('Choose a shorter song with playable notes.');
      if(!account)throw Error('Open the library owner browser to upload');
      const title=midiTitle(bytes)||file.name.replace(/\.midi?$/i,'');
      let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
      const base='/api/libraries/'+account.id+'/songs';
      await api(base,account.writeKey,{title,midi:btoa(raw)});
      const list=await api(base,account.writeKey);
      setCloud(list.songs);search('');order('My order');message('Saved to your library. Linked glasses will refresh automatically.');
    }catch(e){message(e instanceof Error?e.message:'Try another MIDI file.');}finally{busy(false);}
  }
  const info=(s:Song)=>historyMap[identity(s)];
  const rows:Song[]=[...uniqueUploads(cloud,included),...included].filter(s=>label(s).toLowerCase().includes(query.trim().toLowerCase())&&(sort!=='Favourites'||info(s)?.favourite));
  const ids=read<string[]>(orderKey,[]);
  const rank=(song:Song)=>{const i=ids.indexOf(identity(song));return i===-1?ids.length:i;};
  rows.sort((a,b)=>sort==='My order'?rank(a)-rank(b):sort==='Title'?label(a).localeCompare(label(b)):sort==='Shortest'?(a.duration||0)-(b.duration||0):(info(b)?.played||0)-(info(a)?.played||0));
  return <main className="studio"><header><a href="/">‹ PianoLens</a><strong>GlassLab</strong></header>
    <section><small>PIANOLENS / LIBRARY</small><h1>Your music</h1>
    <p>One private library for your phone, computer and glasses.</p>
    {access.import&&account&&<label className="pick">{loading?'Reading…':'＋ Import a song'}<input type="file" accept=".mid,.midi" disabled={loading} onChange={e=>{const file=e.target.files?.[0];if(file)void add(file);e.target.value='';}}/></label>}
    {account?<form onSubmit={async e=>{
      e.preventDefault();
      try{await api('/api/libraries/'+account.id+'/link',account.writeKey,{code:code.toUpperCase().replace(/\s/g,'')});enter('');message('Linked. Open My songs on your glasses.');}
      catch{message('Check the code on your glasses and try again.');}
    }}><input aria-label="Glasses code" placeholder="Glasses code" required maxLength={11} value={code} onChange={e=>enter(e.target.value)}/><button>Link glasses</button></form>:['http://127.0.0.1:4188','http://127.0.0.1:4189'].includes(location.origin)?<button onClick={async()=>{
        try{const demo=await api('/api/libraries',undefined,{});
          localStorage.setItem('pianolens.library.owner.v1',JSON.stringify(demo));
          localStorage.setItem('pianolens.library.reader.v1',JSON.stringify({id:demo.id,readKey:demo.readKey}));
          location.reload();
        }catch{message('Demo unavailable. Restart the local preview.');}
    }}>Create temporary demo library</button>:<a className="send" href="/upload.html">Open your existing upload library ↗</a>}</section>
    <p role="status">{status}</p>
    <div className="filters"><input aria-label="Search songs" placeholder="Search songs" value={query} onChange={e=>search(e.target.value)}/><select aria-label="Sort songs" value={sort} onChange={e=>order(e.target.value)}>{['My order','Recent','Title','Shortest','Favourites'].map(v=><option key={v}>{v}</option>)}</select></div>
    {!rows.length&&<p>No songs here yet. Try another search or choose My order.</p>}
    {rows.map(s=>{
      const id=identity(s),fav=!!info(s)?.favourite;
      function change(patch:Parameters<typeof amend>[2]){
        if(!amend(id,s.title,patch))message('Changes will only last for this session.');
        refresh(n=>n+1);edit('');
      }
      return <article key={id}>{editing===id?<form onSubmit={e=>{e.preventDefault();if(name.trim())change({name:name.trim()});}}>
        <input aria-label="Song title" autoFocus maxLength={120} value={name} onChange={e=>rename(e.target.value)}/><button>Save</button><button type="button" onClick={()=>edit('')}>Cancel</button></form>:<>
        <a href={'/songs?open='+encodeURIComponent(id)}>{label(s)}<small>{summary(s)}</small></a>
        <button onClick={()=>{edit(id);rename(label(s));}}>Rename</button>
        <button aria-pressed={fav} aria-label={'Favourite '+label(s)} onClick={()=>change({favourite:!fav})}>{fav?'★':'☆'}</button></>}</article>;
    })}<p>{syncStatus} · Keep your original files.</p>{account&&<button onClick={async()=>{if(confirm('Disconnect all linked glasses?'))try{await api('/api/libraries/'+account.id+'/unlink',account.writeKey,{});message('Disconnected linked devices.');}catch{message('Unable to disconnect. Try again.');}}}>Disconnect linked devices</button>}</main>;
}

createRoot(document.getElementById('root')!).render(<Studio/>);
