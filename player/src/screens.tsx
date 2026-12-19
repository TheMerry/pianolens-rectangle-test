import {hearPiano} from './microphone';
import {glass} from './glass';
import {icons} from './icons';
import {uniqueUploads,bookmark,historyMap,identity,label,enqueue,orderKey,read,summary,sync} from './collection';

import {connectKeys,groups,match} from './keyboard';
import {useLocation} from 'react-router-dom';
import {MediaPiano} from './mediaPiano';
import {PianoAudio} from './pianoAudio';
import {useContext,useEffect,useMemo,useRef,useState} from 'react';
import {Navigate,useNavigate} from 'react-router-dom';
import {Page} from '@wearables-ui-toolkit/mrbd/Page';
import {VerticalList} from '@wearables-ui-toolkit/mrbd';
import {ListItem} from '@wearables-ui-toolkit/mrbd/ListItem';
import {Button} from '@wearables-ui-toolkit/mrbd/Button';
import {ButtonRail} from '@wearables-ui-toolkit/mrbd/ButtonRail';
import {loadMidi} from '../../library-service/midi.js';
import {LibraryError,getReader,libraryFetch,type Song} from './library';
import {drawPiano,type Note,type Preferences} from './renderer';
import {planRanges,rangeAt,clampIndex,noteName,bounds} from './range.mjs';
import {session,Context} from './state';
import includedSongs from './songs.json';
import {handNotes,prepareHands,startPractice,advancePractice,formatTime} from './practice.mjs';
export function SongLibrary({personalOnly}:{personalOnly:boolean}){
  const nav=useNavigate(),route=useLocation(),{setPrefs}=useContext(Context);
  const query=new URLSearchParams(route.search),opened=useRef(false);
  const [problem,report]=useState('');
  const [onlyFav,filter]=useState(false);
  const [starter,setStarter]=useState<Song[]>([]),[personal,setPersonal]=useState<Song[]>([]);
  const [status,setStatus]=useState('Loading songs…'),[busy,setBusy]=useState(false);
  const selection=useRef<AbortController|null>(null);
  useEffect(()=>()=>{selection.current?.abort();opened.current=false;},[]);
  const requestRef=useRef<AbortController|null>(null);
  const songs=personalOnly?[

    ...includedSongs.filter(song=>!song.title.startsWith('PianoLens test scale')),
    ...uniqueUploads(personal,includedSongs),
    ...includedSongs.filter(song=>song.title.startsWith('PianoLens test scale')),
  ]:starter;
  useEffect(()=>{const update=()=>setOrder(read(orderKey,[]));window.addEventListener('piano-sync',update);return ()=>window.removeEventListener('piano-sync',update);},[]);
  const [sorting,setSorting]=useState(false);
  const [order,setOrder]=useState<string[]>(()=>{
    try{const saved=JSON.parse(localStorage.getItem(orderKey)||'[]');return Array.isArray(saved)?saved:[];}catch{return [];}
  });
  const rank=(song:Song)=>{const i=order.indexOf(song.id||'');return i<0?order.length:i;};
  if(personalOnly)songs.sort((a,b)=>rank(a)-rank(b));
  function moveFirst(song:Song){
    if(!song.id)return;
    const next=[song.id,...order.filter(id=>id!==song.id)];
    setOrder(next);enqueue('order',next);
    try{localStorage.setItem(orderKey,JSON.stringify(next));}catch{/* Keep session order. */}
  }
  async function refresh(){
    if(requestRef.current&&!requestRef.current.signal.aborted)return;
    const c=new AbortController();requestRef.current=c;
    void sync();const reader=getReader();if(!reader){requestRef.current=null;setStatus('Included songs are ready');return;}
    setStatus('Connecting · allow up to 75 seconds');
    try {const result=await libraryFetch<Song[]>('list',reader,c.signal);
      if(!c.signal.aborted){setPersonal(result.value);setStatus(result.offline?'Offline · select to retry':result.value.length?'Your MIDI library':'Library empty · upload MIDI');}
     }catch(error){if(!c.signal.aborted){
       if(error instanceof LibraryError&&[401,403].includes(error.status))setPersonal([]);
       setStatus(error instanceof Error?error.message:'Library unavailable');
     }}finally{if(requestRef.current===c)requestRef.current=null;}
  }
  useEffect(()=>{
    const c=new AbortController();
    fetch('./catalog.json',{signal:c.signal}).then(r=>{if(!r.ok)throw Error('Starter songs unavailable');return r.json();}).then(setStarter).catch(e=>{if(!c.signal.aborted)setStatus(String(e.message));});
    if(personalOnly)void refresh();const update=()=>{if(personalOnly&&!document.hidden)void refresh();};const t=setInterval(update,30000);window.addEventListener("online",update);return ()=>{clearInterval(t);window.removeEventListener("online",update);c.abort();requestRef.current?.abort();};
  },[]);
  useEffect(()=>{
    const id=query.get('open');
    if(!id||opened.current)return;
    const song=[...songs,...starter,...personal].find(s=>identity(s)===id);
    if(song){opened.current=true;void select(song);}
  });
  async function select(song:Song){
    if(busy)return;setBusy(true);report('');const c=new AbortController();
    selection.current?.abort();selection.current=c;
    try {
      let selected=song;
      if(!song.midi){setStatus('Loading '+song.title+'…');const reader=getReader();if(!reader)throw Error('Open your library link again');
        selected=(await libraryFetch<Song>('song',reader,c.signal,song.id)).value;}
      if(c.signal.aborted)return;if(!selected.midi)throw Error('MIDI file unavailable');
      const notes=prepareHands(loadMidi(Uint8Array.from(atob(selected.midi),v=>v.charCodeAt(0))));
      if(notes.length>25000)throw Error('Song exceeds 25,000 notes');
      const end=notes.reduce((m:number,n:Note)=>Math.max(m,n.startTime+n.duration),0);
      if(!Number.isFinite(end)||end>86400)throw Error('Song exceeds 24 hours');
      const id=identity(song),saved=historyMap[id],first=query.has('first');
      if(first)setPrefs(p=>({...p,speed:.5,hand:'both',repeat:false}));
      Object.assign(session,{id,mode:saved?.mode||'Play Along',ramp:false,notes,title:label(song),end,time:first?0:Math.min(end,saved?.position||0),playing:false,countdown:0,loop:{enabled:false,start:0,end:Math.min(10,end)}});nav('/choices',{replace:!!query.get('open')});
    }catch(error){if(!c.signal.aborted)report(error instanceof Error?error.message:'Unable to open song');}
    finally{if(!c.signal.aborted)setBusy(false);}
  }
  return <Page headerText={personalOnly?'My songs ('+songs.length+')':'Starter songs'} enableSystemBarInset={false}>
      <VerticalList insetForHeader ariaLabel="MIDI songs">
        {personalOnly&&sorting&&<ListItem material={glass()} title="Done" subtitle="Return to playback" onClick={()=>setSorting(false)}/>}
        {problem&&<ListItem material={glass()} title="Could not open song" subtitle={problem} onClick={()=>report('')}/>}
        {songs.filter(s=>!onlyFav||historyMap[identity(s)]?.favourite).map((song,i)=><ListItem material={glass()} icon={historyMap[identity(song)]?.favourite?icons.star:icons.music} iconTintColor="accent" key={song.id||'starter'+i} title={label(song)} subtitle={sorting?'Move to top':summary(song)} disabled={busy} onClick={()=>sorting?moveFirst(song):void select(song)}/>)}
        {personalOnly&&!sorting&&<ListItem material={glass()} icon={icons.piano} iconTintColor="accent" title="Starter songs" subtitle="Scales and simple chords" onClick={()=>nav('/starter')}/>}
        {personalOnly&&!sorting&&<ListItem material={glass()} title={onlyFav?'Show all songs':'Favourites'} subtitle={onlyFav?(songs.some(s=>historyMap[identity(s)]?.favourite)?'Select to clear filter':'No favourites yet'):'Mark favourites after choosing a song'} onClick={()=>filter(!onlyFav)}/>}
        {personalOnly&&!sorting&&<ListItem material={glass()} title="Reorder songs" subtitle="Choose songs to move to the top" onClick={()=>setSorting(true)}/>}
        {personalOnly&&!sorting&&!getReader()&&<ListItem material={glass()} title="Link my glasses" subtitle="Show a private code" onClick={()=>nav('/link')}/>}
        {personalOnly&&!sorting&&getReader()&&<ListItem material={glass()} title="Refresh library" subtitle={status} disabled={busy} onClick={()=>void refresh()}/>}
      </VerticalList>
  </Page>;
}

function Transport({manual,playing,disabled,onPlay,onRestart,onSettings}:{manual:boolean;playing:boolean;disabled:boolean;onPlay:()=>void;onRestart:()=>void;onSettings:()=>void}){
  return <ButtonRail>
    <Button material={glass()} title={manual&&playing?'Next':playing?'Pause':'Play'} alwaysShowText disabled={disabled} onClick={onPlay}/>
    <Button material={glass()} title="Restart" onClick={onRestart}/>
    <Button material={glass()} title="Settings" onClick={onSettings}/>
  </ButtonRail>;
}
export function Player(){
  const {prefs:settings,setPrefs}=useContext(Context),nav=useNavigate();
  const microphone=session.mode==='Wait for Me';
  const learn=session.mode==='Learn'||microphone;
  const manual=learn&&!microphone&&!(settings.midiInput&&navigator.requestMIDIAccess);
  const next=useRef(()=>{});
  const prefs=useMemo(()=>session.mode==='Listen'?{...settings,hand:'both' as const}:settings,[settings]);
  const [hint,say]=useState('');
  const detach=useRef(()=>{});
  const generation=useRef(0);
  const started=useRef(false);
  const canvas=useRef<HTMLCanvasElement>(null);
  const [playing,setPlaying]=useState(false),[revision,setRevision]=useState(0);
  const [audio]=useState(()=>new PianoAudio());
  const [media]=useState(()=>new MediaPiano());
  const useMedia=useRef(false);
  const playMedia=()=>media.sync(notes,session.time,session.loop.enabled?session.loop.end:session.end,prefs.speed,session.countdown,()=>{
    media.stop();useMedia.current=false;enableSound();
  });
  const [failed,setFailed]=useState(false);
  const enableSound=()=>void audio.enable().then(()=>setFailed(false)).catch(()=>{
    audio.stop();setFailed(true);
  });
  const notes=useMemo(()=>handNotes(session.notes,prefs.hand),[session.notes,prefs.hand]);
  const plan=useMemo(()=>planRanges(notes,prefs.count),[notes,prefs.count]);
  const targets=useMemo(()=>learn?groups(notes):[],[notes,learn]);
  const disconnect=()=>{generation.current++;detach.current();detach.current=()=>{};};
  async function listen(){
    disconnect();
    const ticket=generation.current;
    const held=new Set<number>();
    let index=targets.findIndex(g=>g.at>=session.time-.001);
    if(index<0)index=0;
    const target=()=>{session.time=targets[index].at;say(match(targets[index].keys,held));setRevision(n=>n+1);};
    const advance=()=>{
      held.clear();
      if(++index<targets.length)target();
      else{
        session.time=session.end;session.playing=false;setPlaying(false);
        say('Lesson complete');bookmark();disconnect();
      }
    };
    if(manual){target();next.current=advance;return;}
    if(microphone){
      target();
      detach.current=hearPiano(()=>targets[index].keys,advance,say,message=>{
        if(ticket!==generation.current)return;
        say(message);session.playing=false;setPlaying(false);
      });
      return;
    }
    try{
      const input=await navigator.requestMIDIAccess();
      if(ticket!==generation.current)return;
      detach.current=connectKeys(input,(pitch,down)=>{
        if(!session.playing||document.hidden||index>=targets.length)return;
        if(!down){held.delete(pitch);say(match(targets[index].keys,held)||'Play again');return;}
        held.add(pitch);
        const feedback=match(targets[index].keys,held);
        if(feedback){say(feedback);return;}
        advance();
      },connected=>{held.clear();if(connected)target();else say('Connect a keyboard');});
    }catch{if(ticket===generation.current){say('Allow keyboard access');session.playing=false;setPlaying(false);}}
  }
  const reduced=useMemo(()=>matchMedia('(prefers-reduced-motion: reduce)').matches,[]);
  useEffect(()=>{
    if(!canvas.current || !session.notes.length)return;
    const surface=canvas.current;let frame=0,last=performance.now(),paint=-Infinity,disposed=false;
    const draw=()=>drawPiano(surface,notes,session.time,session.end,session.title,rangeAt(plan,session.time,reduced),prefs,session.playing,session.countdown,session.loop);
    const resize=new ResizeObserver(([entry])=>{surface.width=Math.max(1,Math.round(entry.contentRect.width));surface.height=Math.max(1,Math.round(entry.contentRect.height));draw();});resize.observe(surface);
    const tick=(now:number)=>{
      if(disposed||document.hidden)return;
      const before=session.time;
      advancePractice(session,(now-last)/1000,prefs);
      if(session.time<before&&session.loop.enabled&&session.ramp&&prefs.speed<1.5)
        setPrefs(p=>({...p,speed:Math.min(1.5,p.speed+.05)}));
      if(!session.playing){bookmark();setPlaying(false);}
      if(!session.playing){audio.stop();media.stop();}
      else if(useMedia.current)playMedia();
      else if(session.countdown>0)audio.stop();
      else audio.sync(notes,session.time,prefs.speed,session.loop.enabled?session.loop.end:session.end);
      last=now;if(now-paint>=1000/30-.5){draw();paint=now;}
      if(session.playing)frame=requestAnimationFrame(tick);
    };
    const hidden=()=>{if(document.hidden){disconnect();if(started.current)bookmark();media.stop();audio.stop();session.playing=false;setPlaying(false);cancelAnimationFrame(frame);}else draw();};
    document.addEventListener('visibilitychange',hidden);draw();if(session.playing&&!learn)frame=requestAnimationFrame(tick);
    return ()=>{disposed=true;audio.stop();cancelAnimationFrame(frame);resize.disconnect();document.removeEventListener('visibilitychange',hidden);};
  },[prefs,plan,playing,revision,reduced]);
  useEffect(()=>{
    const timer=setInterval(()=>{if(session.playing)bookmark();},15000);
    const save=()=>{if(started.current)bookmark();};
    window.addEventListener('pagehide',save);
    return ()=>{clearInterval(timer);window.removeEventListener('pagehide',save);save();disconnect();};
  },[]);
  useEffect(()=>()=>{media.stop();audio.close();session.playing=false;},[audio]);
  if(!session.notes.length)return <Navigate to="/" replace/>;
  const toggle=()=>{
    if(manual&&session.playing){next.current();return;}
    if(session.playing){disconnect();say("");bookmark();media.stop();session.playing=false;session.countdown=0;}else {
    started.current=true;
    if(session.time>=session.end)session.time=0;
    if(learn){session.playing=true;setPlaying(true);void listen();return;}
    startPractice(session);setFailed(false);useMedia.current=prefs.media;
    if(useMedia.current)playMedia();else enableSound();
  }setPlaying(session.playing);};
  const heading=hint||(failed?'Sound unavailable':session.mode);
  return <Page headerText={heading} enableSystemBarInset={false}>
    <div className="player-shell"><div className="piano-region"><canvas ref={canvas} aria-label={`${session.title}: falling notes and keyboard. Playback shows scheduled notes, not your actual key presses.`}/></div>
      <div className="action-dock"><Transport manual={manual} playing={playing} disabled={!notes.length} onPlay={toggle} onRestart={()=>{session.time=session.loop.enabled?session.loop.start:0;session.countdown=session.playing&&!learn?3:0;if(learn&&session.playing)void listen();setRevision(r=>r+1);}} onSettings={()=>{disconnect();if(started.current)bookmark();media.stop();session.playing=false;setPlaying(false);nav('/settings');}}/></div>
    </div>
  </Page>;
}

export function Settings(){
  const {prefs,setPrefs}=useContext(Context);
  const [,redraw]=useState(0);
  const changePractice=(action:()=>void)=>{action();session.countdown=0;redraw(v=>v+1);};
  const plan=useMemo(()=>planRanges(handNotes(session.notes,prefs.hand),prefs.count),[prefs.count,prefs.hand]);
  const update=(patch:Partial<Preferences>)=>setPrefs(p=>({...p,...patch}));
  const cycle=(values:number[],value:number)=>values[(values.indexOf(value)+1)%values.length];
  const [lo,hi]=bounds(prefs.lockedIndex,prefs.count);
  return <Page headerText="Practice settings" enableSystemBarInset={false}><VerticalList insetForHeader ariaLabel="Piano display settings">
    {'requestMIDIAccess' in navigator&&<ListItem material={glass()} title="Learn input" subtitle={prefs.midiInput?'MIDI keyboard':'Next button'} onClick={()=>update({midiInput:!prefs.midiInput})}/>}
    <ListItem material={glass()} title="Audio player" subtitle={prefs.media?'Media · select to try Web Audio':'Web Audio · select to try Media'} onClick={()=>update({media:!prefs.media})}/>
    <ListItem material={glass()} title="Practice hand" subtitle={prefs.hand==='both'?'Both hands':prefs.hand==='left'?'Left hand only':'Right hand only'} onClick={()=>update({hand:prefs.hand==='both'?'left':prefs.hand==='left'?'right':'both'})}/>
    {session.notes.length>0&&session.mode!=='Learn'&&session.mode!=='Wait for Me'&&<>
    <ListItem material={glass()} title="Passage loop" subtitle={`${formatTime(session.loop.start)}–${formatTime(session.loop.end)}`} showSwitch checked={session.loop.enabled} onCheckedChange={enabled=>changePractice(()=>{session.loop.enabled=enabled;})}/>
    {session.mode==='Practise'&&<ListItem material={glass()} title="Build speed" subtitle="Add 5% after each loop, up to 150%" showSwitch checked={session.ramp} onCheckedChange={v=>changePractice(()=>{session.ramp=v;})}/>}
    <ListItem material={glass()} title="Set loop start" subtitle={`At paused position ${formatTime(session.time)}`} onClick={()=>changePractice(()=>{session.loop.start=Math.max(0,Math.min(session.time,session.end-1));session.loop.end=Math.min(session.end,Math.max(session.loop.end,session.loop.start+1));})}/>
    <ListItem material={glass()} title="Set loop end" subtitle={`At paused position ${formatTime(session.time)}`} onClick={()=>changePractice(()=>{session.loop.end=Math.min(session.end,Math.max(session.loop.start+1,session.time));})}/>
    <ListItem material={glass()} title="Forward 5 seconds" subtitle={`Position ${formatTime(session.time)}`} onClick={()=>changePractice(()=>{session.time=Math.min(session.end,session.time+5);})}/>
    <ListItem material={glass()} title="Back 5 seconds" subtitle={`Position ${formatTime(session.time)}`} onClick={()=>changePractice(()=>{session.time=Math.max(0,session.time-5);})}/>
    </>}
    <ListItem material={glass()} title="Follow notes" subtitle={prefs.follow?'Range shifts ahead of distant notes':`Locked: ${noteName(lo)}–${noteName(hi)}`} showSwitch checked={prefs.follow} onCheckedChange={follow=>update({follow,lockedIndex:follow?prefs.lockedIndex:rangeAt(plan,session.time,true).target})}/>
    <ListItem material={glass()} title="Lower keys" subtitle="Move the locked range down an octave" onClick={()=>update({follow:false,lockedIndex:clampIndex((prefs.follow?rangeAt(plan,session.time,true).target:prefs.lockedIndex)-7,prefs.count)})}/>
    <ListItem material={glass()} title="Higher keys" subtitle="Move the locked range up an octave" onClick={()=>update({follow:false,lockedIndex:clampIndex((prefs.follow?rangeAt(plan,session.time,true).target:prefs.lockedIndex)+7,prefs.count)})}/>
    <ListItem material={glass()} title="Visible keys" subtitle={`${prefs.count} white keys · select to change`} onClick={()=>{const count=cycle([15,20,22,29],prefs.count);update({count,lockedIndex:clampIndex(prefs.lockedIndex,count)});}}/>
    <ListItem material={glass()} title="Note lookahead" subtitle={`${prefs.lookahead} seconds`} onClick={()=>update({lookahead:cycle([3,4,6],prefs.lookahead)})}/>
    <ListItem material={glass()} title="Playback speed" subtitle={`${Math.round(prefs.speed*100)}%`} onClick={()=>update({speed:cycle([.25,.5,.75,1,1.25,1.5],prefs.speed)})}/>
    <ListItem material={glass()} title="Repeat song" showSwitch checked={prefs.repeat} onCheckedChange={repeat=>update({repeat})}/>
  </VerticalList></Page>;
}
