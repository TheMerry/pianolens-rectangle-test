export const handNotes=(notes,hand)=>hand==='both'?notes:notes.filter(note=>note.hand===hand);
export function prepareHands(notes){
  const tracks=[...new Set(notes.map(note=>note.track))];
  if(tracks.length!==2)return notes;
  const median=track=>{const pitches=notes.filter(note=>note.track===track).map(note=>note.pitch).sort((a,b)=>a-b);return pitches[Math.floor(pitches.length/2)];};
  // Two overlapping instrument tracks are not reliable left/right-hand parts.
  if(Math.abs(median(tracks[0])-median(tracks[1]))<7)return notes.map(note=>({...note,hand:note.pitch<60?'left':'right'}));
  return notes;
}
export const formatTime=value=>`${Math.floor(Math.max(0,value)/60)}:${String(Math.floor(Math.max(0,value)%60)).padStart(2,'0')}`;
export function startPractice(state){
  const start=state.loop.enabled?state.loop.start:0,end=state.loop.enabled?state.loop.end:state.end;
  if(state.time<start||state.time>=end)state.time=start;
  state.countdown=3;state.playing=true;
}
export function advancePractice(state,elapsed,prefs){
  if(!state.playing)return;
  let delta=Math.max(0,elapsed);
  if(state.countdown>0){const consumed=Math.min(delta,state.countdown);state.countdown=Math.max(0,state.countdown-consumed);delta-=consumed;}
  state.time+=delta*prefs.speed;
  const end=state.loop.enabled?state.loop.end:state.end;
  if(state.time>=end){
    if(state.loop.enabled||prefs.repeat){state.time=state.loop.enabled?state.loop.start:0;state.countdown=3;}
    else{state.time=end;state.playing=false;state.countdown=0;}
  }
}
