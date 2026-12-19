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
import {getReader,libraryFetch,type Song} from './library';
import {drawPiano,type Note,type Preferences} from './renderer';
import {planRanges,rangeAt,clampIndex,noteName,bounds} from './range.mjs';
import {session,Context} from './state';
import includedSongs from './songs.json';
import {handNotes,prepareHands,startPractice,advancePractice,formatTime} from './practice.mjs';
export function SongLibrary({personalOnly}:{personalOnly:boolean}){
  const nav=useNavigate();
  const [starter,setStarter]=useState<Song[]>([]),[personal,setPersonal]=useState<Song[]>([]);
  const [status,setStatus]=useState('Loading songs…'),[busy,setBusy]=useState(false);
  const requestRef=useRef<AbortController|null>(null);
  const normalTitle=(title:string)=>title.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const includedTitles=new Set(includedSongs.map(song=>normalTitle(song.title)));
  const songs=personalOnly?[
    ...includedSongs.filter(song=>!song.title.startsWith('PianoLens test scale')),
    ...personal.filter(song=>!includedTitles.has(normalTitle(song.title))),
    ...includedSongs.filter(song=>song.title.startsWith('PianoLens test scale')),
  ]:starter;
  const orderKey='pianolens.song-order.v1';
  const [sorting,setSorting]=useState(false);
  const [order,setOrder]=useState<string[]>(()=>{
    try{const saved=JSON.parse(localStorage.getItem(orderKey)||'[]');return Array.isArray(saved)?saved:[];}catch{return [];}
  });
  const rank=(song:Song)=>{const i=order.indexOf(song.id||'');return i<0?order.length:i;};
  if(personalOnly)songs.sort((a,b)=>rank(a)-rank(b));
  function moveFirst(song:Song){
    if(!song.id)return;
    const next=[song.id,...order.filter(id=>id!==song.id)];
    setOrder(next);
    try{localStorage.setItem(orderKey,JSON.stringify(next));}catch{/* Keep session order. */}
  }
  async function refresh(){
    requestRef.current?.abort();const c=new AbortController();requestRef.current=c;
    const reader=getReader();if(!reader){setStatus('Included songs are ready');return;}
    setStatus('Connecting · allow up to 75 seconds');
    try {const result=await libraryFetch<Song[]>('list',reader,c.signal);
      if(!c.signal.aborted){setPersonal(result.value);setStatus(result.offline?'Offline · select to retry':result.value.length?'Your MIDI library':'Library empty · upload MIDI');}
    }catch(error){if(!c.signal.aborted)setStatus(error instanceof Error?error.message:'Library unavailable');}
  }
  useEffect(()=>{
    const c=new AbortController();
    fetch('./catalog.json',{signal:c.signal}).then(r=>{if(!r.ok)throw Error('Starter songs unavailable');return r.json();}).then(setStarter).catch(e=>{if(!c.signal.aborted)setStatus(String(e.message));});
    if(personalOnly)void refresh();return ()=>{c.abort();requestRef.current?.abort();};
  },[]);
  async function select(song:Song){
    if(busy)return;setBusy(true);requestRef.current?.abort();const c=new AbortController();requestRef.current=c;
    try {
      let selected=song;
      if(!song.midi){setStatus('Loading '+song.title+'…');const reader=getReader();if(!reader)throw Error('Open your library link again');
        selected=(await libraryFetch<Song>('song',reader,c.signal,song.id)).value;}
      if(c.signal.aborted)return;if(!selected.midi)throw Error('MIDI file unavailable');
      const notes=prepareHands(loadMidi(Uint8Array.from(atob(selected.midi),v=>v.charCodeAt(0))));
      if(notes.length>25000)throw Error('Song exceeds 25,000 notes');
      const end=notes.reduce((m:number,n:Note)=>Math.max(m,n.startTime+n.duration),0);
      if(!Number.isFinite(end)||end>86400)throw Error('Song exceeds 24 hours');
      Object.assign(session,{notes,title:selected.title,end,time:0,playing:false,countdown:0,loop:{enabled:false,start:0,end:Math.min(10,end)}});nav('/play');
    }catch(error){if(!c.signal.aborted)setStatus(error instanceof Error?error.message:'Unable to open song');}
    finally{if(!c.signal.aborted)setBusy(false);}
  }
  return <Page headerText={personalOnly?'My songs ('+songs.length+')':'Starter songs'} enableSystemBarInset={false}>
      <VerticalList insetForHeader ariaLabel="MIDI songs">
        {personalOnly&&sorting&&<ListItem title="Done" subtitle="Return to playback" onClick={()=>setSorting(false)}/>}
        {songs.map((song,i)=><ListItem key={song.id||'starter'+i} title={song.title} subtitle={sorting?'Move to top':personalOnly?(song.midi?'Included song':'My MIDI'):'Starter song'} disabled={busy} onClick={()=>sorting?moveFirst(song):void select(song)}/>)}
        {personalOnly&&!sorting&&<ListItem title="Reorder songs" subtitle="Choose songs to move to the top" onClick={()=>setSorting(true)}/>}
        {personalOnly&&!sorting&&!getReader()&&<ListItem title="Private library not linked" subtitle="Open the glasses link from Upload MIDI" onClick={()=>nav('/')}/>}
        {personalOnly&&!sorting&&getReader()&&<ListItem title="Refresh library" subtitle={status} disabled={busy} onClick={()=>void refresh()}/>}
      </VerticalList>
  </Page>;
}

export function Player(){
  const {prefs}=useContext(Context),nav=useNavigate();const canvas=useRef<HTMLCanvasElement>(null);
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
  const reduced=useMemo(()=>matchMedia('(prefers-reduced-motion: reduce)').matches,[]);
  useEffect(()=>{
    if(!canvas.current || !session.notes.length)return;
    const surface=canvas.current;let frame=0,last=performance.now(),paint=-Infinity,disposed=false;
    const draw=()=>drawPiano(surface,notes,session.time,session.end,session.title,rangeAt(plan,session.time,reduced),prefs,session.playing,session.countdown,session.loop);
    const resize=new ResizeObserver(([entry])=>{surface.width=Math.max(1,Math.round(entry.contentRect.width));surface.height=Math.max(1,Math.round(entry.contentRect.height));draw();});resize.observe(surface);
    const tick=(now:number)=>{
      if(disposed||document.hidden)return;
      advancePractice(session,(now-last)/1000,prefs);if(!session.playing)setPlaying(false);
      if(!session.playing){audio.stop();media.stop();}
      else if(useMedia.current)playMedia();
      else if(session.countdown>0)audio.stop();
      else audio.sync(notes,session.time,prefs.speed,session.loop.enabled?session.loop.end:session.end);
      last=now;if(now-paint>=1000/30-.5){draw();paint=now;}
      if(session.playing)frame=requestAnimationFrame(tick);
    };
    const hidden=()=>{if(document.hidden){media.stop();audio.stop();session.playing=false;setPlaying(false);cancelAnimationFrame(frame);}else draw();};
    document.addEventListener('visibilitychange',hidden);draw();if(session.playing)frame=requestAnimationFrame(tick);
    return ()=>{disposed=true;audio.stop();cancelAnimationFrame(frame);resize.disconnect();document.removeEventListener('visibilitychange',hidden);};
  },[prefs,plan,playing,revision,reduced]);
  useEffect(()=>()=>{media.stop();audio.close();session.playing=false;},[audio]);
  if(!session.notes.length)return <Navigate to="/" replace/>;
  const toggle=()=>{if(session.playing){media.stop();session.playing=false;session.countdown=0;}else {
    startPractice(session);setFailed(false);useMedia.current=prefs.media;
    if(useMedia.current)playMedia();else enableSound();
  }setPlaying(session.playing);};
  return <Page headerText={failed?'Sound unavailable':'Play piano'} enableSystemBarInset={false}>
    <div className="player-shell"><div className="piano-region"><canvas ref={canvas} aria-label={`${session.title}: falling notes and keyboard. Playback shows scheduled notes, not your actual key presses.`}/></div>
      <div className="action-dock"><ButtonRail>
        <Button title={playing?'Pause':'Play'} alwaysShowText disabled={!notes.length} onClick={toggle}/>
        <Button title="Restart" onClick={()=>{session.time=session.loop.enabled?session.loop.start:0;session.countdown=session.playing?3:0;setRevision(r=>r+1);}}/>
        <Button title="Settings" onClick={()=>{media.stop();session.playing=false;setPlaying(false);nav('/settings');}}/>
      </ButtonRail></div>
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
    <ListItem title="Audio player" subtitle={prefs.media?'Media · select to try Web Audio':'Web Audio · select to try Media'} onClick={()=>update({media:!prefs.media})}/>
    <ListItem title="Practice hand" subtitle={prefs.hand==='both'?'Both hands':prefs.hand==='left'?'Left hand only':'Right hand only'} onClick={()=>update({hand:prefs.hand==='both'?'left':prefs.hand==='left'?'right':'both'})}/>
    <ListItem title="Passage loop" subtitle={`${formatTime(session.loop.start)}–${formatTime(session.loop.end)}`} showSwitch checked={session.loop.enabled} onCheckedChange={enabled=>changePractice(()=>{session.loop.enabled=enabled;})}/>
    <ListItem title="Set loop start" subtitle={`At paused position ${formatTime(session.time)}`} onClick={()=>changePractice(()=>{session.loop.start=Math.max(0,Math.min(session.time,session.end-1));session.loop.end=Math.min(session.end,Math.max(session.loop.end,session.loop.start+1));})}/>
    <ListItem title="Set loop end" subtitle={`At paused position ${formatTime(session.time)}`} onClick={()=>changePractice(()=>{session.loop.end=Math.min(session.end,Math.max(session.loop.start+1,session.time));})}/>
    <ListItem title="Forward 5 seconds" subtitle={`Position ${formatTime(session.time)}`} onClick={()=>changePractice(()=>{session.time=Math.min(session.end,session.time+5);})}/>
    <ListItem title="Back 5 seconds" subtitle={`Position ${formatTime(session.time)}`} onClick={()=>changePractice(()=>{session.time=Math.max(0,session.time-5);})}/>
    <ListItem title="Follow notes" subtitle={prefs.follow?'Range shifts ahead of distant notes':`Locked: ${noteName(lo)}–${noteName(hi)}`} showSwitch checked={prefs.follow} onCheckedChange={follow=>update({follow,lockedIndex:follow?prefs.lockedIndex:rangeAt(plan,session.time,true).target})}/>
    <ListItem title="Lower keys" subtitle="Move the locked range down an octave" onClick={()=>update({follow:false,lockedIndex:clampIndex((prefs.follow?rangeAt(plan,session.time,true).target:prefs.lockedIndex)-7,prefs.count)})}/>
    <ListItem title="Higher keys" subtitle="Move the locked range up an octave" onClick={()=>update({follow:false,lockedIndex:clampIndex((prefs.follow?rangeAt(plan,session.time,true).target:prefs.lockedIndex)+7,prefs.count)})}/>
    <ListItem title="Visible keys" subtitle={`${prefs.count} white keys · select to change`} onClick={()=>{const count=cycle([15,22,29],prefs.count);update({count,lockedIndex:clampIndex(prefs.lockedIndex,count)});}}/>
    <ListItem title="Note lookahead" subtitle={`${prefs.lookahead} seconds`} onClick={()=>update({lookahead:cycle([3,4,6],prefs.lookahead)})}/>
    <ListItem title="Playback speed" subtitle={`${Math.round(prefs.speed*100)}%`} onClick={()=>update({speed:cycle([.25,.5,.75,1,1.25,1.5],prefs.speed)})}/>
    <ListItem title="Repeat song" showSwitch checked={prefs.repeat} onCheckedChange={repeat=>update({repeat})}/>
  </VerticalList></Page>;
}
