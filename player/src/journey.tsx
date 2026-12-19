import {glass} from './glass';
import {icons} from './icons';
import {useContext,useEffect,useState} from 'react';
import {Navigate,useNavigate} from 'react-router-dom';
import {Page,VerticalList,ListItem} from '@wearables-ui-toolkit/mrbd';
import {Context,session} from './state';
import {access,amend,historyMap,read,recent,save} from './collection';
import {connectKeys} from './keyboard';
import {noteName} from './range.mjs';
import {formatTime} from './practice.mjs';
import {getReader} from './library';
import included from './songs.json';

const first=included.find(s=>s.title.includes('test scale'))!;
const open=(id:string)=>'/songs?open='+encodeURIComponent(id);
const title=(id:string)=>historyMap[id].name||historyMap[id].title;
export function Home(){
  const nav=useNavigate(),last=recent()[0],newUser=!last&&!read('piano.welcome',false);
  return <Page headerText="PianoLens" enableSystemBarInset={false}><VerticalList insetForHeader ariaLabel="PianoLens library">
    {newUser&&<ListItem material={glass()} icon={icons.piano} iconTintColor="accent" title="Start here" subtitle="Your first eight notes" onClick={()=>nav('/setup')}/>}
    {last&&<ListItem material={glass()} icon={icons.play} iconTintColor="accent" title="Continue learning" subtitle={title(last)+' · '+formatTime(historyMap[last].position||0)} onClick={()=>nav(open(last))}/>}
    <ListItem material={glass()} icon={icons.music} iconTintColor="accent" title="My songs" subtitle="Choose a piece or a favourite" onClick={()=>nav('/songs')}/>
    {last&&<ListItem material={glass()} icon={icons.recent} iconTintColor="accent" title="Recently played" onClick={()=>nav('/recent')}/>}
    <ListItem material={glass()} icon={icons.upload} iconTintColor="accent" title="Import a song" onClick={()=>nav('/import')}/>
    <ListItem material={glass()} icon={icons.settings} iconTintColor="accent" title="Settings" onClick={()=>nav('/setup')}/>
  </VerticalList></Page>;
}
export function Recent(){
  const nav=useNavigate(),ids=recent();
  return <Page headerText="Recently played" enableSystemBarInset={false}><VerticalList insetForHeader ariaLabel="Practice history">
    {!ids.length&&<ListItem material={glass()} title="Choose your first song" subtitle="Your last position will appear here" onClick={()=>nav('/songs')}/>}
    {ids.map(id=><ListItem material={glass()} key={id} title={title(id)} subtitle={historyMap[id].best+'% reached'} onClick={()=>nav(open(id))}/>)}
  </VerticalList></Page>;
}
export function Setup({imports=false}){
  const nav=useNavigate(),[message,set]=useState('Connect a keyboard, then select here');
  const {prefs}=useContext(Context);
  const [device,link]=useState<MIDIAccess>();
  useEffect(()=>{if(device)return connectKeys(device,(k,down)=>{if(down)set('Detected '+noteName(k));},ok=>set(ok?'Play any key':'Plug in a keyboard'));},[device]);
  const [details,show]=useState(false);
  return <Page headerText={imports?'Import a song':'Getting started'} enableSystemBarInset={false}><VerticalList insetForHeader ariaLabel="Setup">
    {!imports&&<ListItem material={glass()} icon={icons.piano} iconTintColor="accent" title="First lesson" subtitle="Find middle C. Follow the blue notes up to C5." onClick={()=>{save('piano.welcome',true);nav(open(first.id)+'&first=1');}}/>}
    {imports&&<ListItem material={glass()} icon={icons.music} iconTintColor="accent" title="Open music library" subtitle="On phone or PC, choose a .mid file" onClick={()=>location.assign('/studio.html')}/>}
    <ListItem material={glass()} title="Link my glasses" subtitle="Enter the code on the device you use to upload" onClick={()=>nav('/link')}/>
    {!imports&&<ListItem material={glass()} title="Manage songs" subtitle="Import, search and rename on phone or computer" onClick={()=>nav('/import')}/>}
    {!imports&&<>
      <ListItem material={glass()} title="Controls" subtitle="Move to choose, select to play, Back to return. Purple is left, blue is right." onClick={()=>nav('/songs')}/>
      {prefs.midiInput&&<ListItem material={glass()} title="Check keyboard" subtitle={message} onClick={async()=>{try{if(!navigator.requestMIDIAccess)return set('Try a browser with keyboard input');link(await navigator.requestMIDIAccess());}catch{set('Allow keyboard access and try again');}}}/>}
      <ListItem material={glass()} title="Acoustic piano" subtitle="Choose Wait for Me, press Play and allow the mic. Play each highlighted note. Pause stops listening." onClick={()=>nav('/songs')}/>
      <ListItem material={glass()} title="Practice settings" subtitle="Speed, hands, keys and audio" onClick={()=>nav('/settings')}/>
      <ListItem material={glass()} title="Diagnostics" subtitle={details?[(getReader()?'Library linked':'No library link'),(typeof navigator.mediaDevices?.getUserMedia==='function'?'Mic API':'Mic unavailable'),('AudioContext' in window?'Web Audio':'No Web Audio')].join(' · '):'Check device capabilities'} onClick={()=>show(!details)}/>
    </>}
  </VerticalList></Page>;
}
export function Choices(){
  const nav=useNavigate(),{prefs,setPrefs}=useContext(Context);
  const [fav,set]=useState(!!historyMap[session.id]?.favourite),[,refresh]=useState(0);
  useEffect(()=>{const update=()=>set(!!historyMap[session.id]?.favourite);window.addEventListener('piano-sync',update);return ()=>window.removeEventListener('piano-sync',update);},[]);
  if(!session.notes.length)return <Navigate to="/songs" replace/>;
  const choose=(mode:string)=>{
    session.mode=mode;session.playing=false;session.countdown=0;
    session.loop.enabled=mode==='Practise';
    if(session.time>=session.end)session.time=0;
    if(session.loop.enabled){
      session.loop.start=Math.min(session.time,Math.max(0,session.end-1));
      session.loop.end=Math.min(session.end,session.loop.start+10);
    }
    nav('/play');
  };
  return <Page headerText={session.title} enableSystemBarInset={false}><VerticalList insetForHeader ariaLabel="Choose how to learn">
    {session.time>0&&<ListItem material={glass()} title={'Resume at '+formatTime(session.time)} subtitle={session.mode} onClick={()=>choose(session.mode)}/>}
    <ListItem material={glass()} icon={icons.play} iconTintColor="accent" title="Play Along" subtitle="Follow the falling notes" onClick={()=>choose('Play Along')}/>
    {access.practice&&<ListItem material={glass()} icon={icons.loop} iconTintColor="accent" title="Practise" subtitle="Repeat the next 10 seconds" onClick={()=>choose('Practise')}/>}
    <ListItem material={glass()} icon={icons.listen} iconTintColor="accent" title="Listen" subtitle="Hear the whole arrangement" onClick={()=>choose('Listen')}/>
    {access.learn&&<ListItem material={glass()} icon={icons.piano} iconTintColor="accent" title="Learn" subtitle={prefs.midiInput&&navigator.requestMIDIAccess!==undefined?'Wait for your MIDI keyboard':'Select Next to move at your own pace'} onClick={()=>choose('Learn')}/>}
    {access.learn&&<ListItem material={glass()} icon={icons.listen} iconTintColor="accent" title="Wait for Me" subtitle="The mic listens for the right notes" onClick={()=>choose('Wait for Me')}/>}
    <ListItem material={glass()} title="Speed" subtitle={Math.round(prefs.speed*100)+'% · select to change'} onClick={()=>setPrefs(p=>({...p,speed:p.speed>=1.5?.25:p.speed+.25}))}/>
    <ListItem material={glass()} title="Start from" subtitle={formatTime(session.time)+' · next quarter'} onClick={()=>{session.time=((Math.floor(session.time/session.end*4)+1)%4)*session.end/4;refresh(n=>n+1);}}/>
    <ListItem material={glass()} title="Favourite" showSwitch checked={fav} onCheckedChange={v=>{amend(session.id,session.title,{favourite:v});set(v);}}/>
    <ListItem material={glass()} icon={icons.settings} iconTintColor="accent" title="Settings" subtitle="Choose hands, speed and range" onClick={()=>nav('/settings')}/>
  </VerticalList></Page>;
}
import {attach,cloud} from './library';
const pollIntervalMs=2500;
export function LinkDevice(){
  const nav=useNavigate();
  const [code,set]=useState(''),[message,status]=useState('Getting a code…'),[attempt,retry]=useState(0);
  useEffect(()=>{
    let timer:number;
    const c=new AbortController();
    const failure=()=>{if(!c.signal.aborted){set('');status('Unable to link. Check connection or request another code.');}};
    async function begin(){
      const link=await cloud('/api/link',undefined,{},c.signal);
      if(c.signal.aborted)return;
      set(link.code.slice(0,5)+' '+link.code.slice(5));status('Valid for five minutes');
      async function poll(){
        const result=await cloud('/api/link/check',link.secret,{code:link.code},c.signal);
        if(c.signal.aborted)return;
        if(result.id){attach(result.id,link.secret);location.replace('/songs');}
        else timer=window.setTimeout(()=>void poll().catch(failure),pollIntervalMs);
      }
      await poll();
    }
    void begin().catch(failure);
    return ()=>{c.abort();clearTimeout(timer);};
  },[attempt]);
  return <Page headerText="Link glasses" enableSystemBarInset={false}><VerticalList insetForHeader ariaLabel="Connect library">
    <ListItem material={glass()} title={code||'Get a code'} subtitle={message} onClick={()=>{if(!code)retry(n=>n+1);}}/>
    <ListItem material={glass()} title="On your phone or PC" subtitle="Open PianoLens → Import a song → Open music library. Enter this code there." onClick={()=>nav('/import')}/>
    <ListItem material={glass()} title="New code" onClick={()=>{set('');status('Getting a code…');retry(n=>n+1);}}/>
  </VerticalList></Page>;
}
