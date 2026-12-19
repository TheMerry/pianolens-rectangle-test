import {WHITES,isBlack,noteName,rangeAt} from './range.mjs';
export type Note={pitch:number;velocity?:number;startTime:number;duration:number;hand:string};
export type Preferences={count:number;lookahead:number;follow:boolean;lockedIndex:number;speed:number;repeat:boolean;media:boolean;midiInput:boolean;hand:'both'|'left'|'right'};
export type Plan=ReturnType<typeof rangeAt>;
const LEFT='#c3a9ff', RIGHT='#6ee0ff';
export function drawPiano(canvas:HTMLCanvasElement,notes:Note[],time:number,end:number,title:string,view:Plan,prefs:Preferences,playing:boolean,countdown=0,loop={enabled:false,start:0,end:0}){
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)return;
  const w=canvas.width,h=canvas.height;
  const index=prefs.follow?view.index:prefs.lockedIndex;
  const keyW=w/prefs.count, strike=h*.84, keyH=h-strike, top=h*.2;
  const lo=Math.floor(index), high=Math.min(WHITES.length-1,Math.ceil(index)+prefs.count);
  const whitePosition=(pitch:number)=>{
    const wi=WHITES.findIndex(p=>p>=pitch);
    return ((wi<0?WHITES.length:wi)-index)*keyW;
  };
  const rect=(pitch:number)=>({x:whitePosition(pitch)-(isBlack(pitch)?keyW*.32:0),width:keyW*(isBlack(pitch)?.64:1)});
  ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);
  ctx.font=`${h*.036}px system-ui`;ctx.fillStyle='#fff';ctx.textAlign='left';
  ctx.fillText(title,w*.025,h*.055,w*.75);
  ctx.textAlign='right';ctx.fillStyle='#b9c3cf';ctx.font=`${h*.029}px system-ui`;
  const timestamp=(v:number)=>`${Math.floor(v/60)}:${String(Math.floor(v%60)).padStart(2,'0')}`;
  ctx.fillText(`${timestamp(Math.max(0,time))} / ${timestamp(end)}`,w*.975,h*.055);
  ctx.fillStyle=LEFT;ctx.textAlign='left';ctx.fillText(prefs.hand==='right'?'':'L · left',w*.025,h*.125);
  ctx.fillStyle=RIGHT;ctx.fillText(prefs.hand==='left'?'':'R · right',w*.19,h*.125);
  ctx.fillStyle='#dde5ed';ctx.textAlign='right';
  ctx.fillText(`${Math.round(prefs.speed*100)}% · ${prefs.follow?'Follow':'Locked'}`,w*.975,h*.125);
  ctx.fillStyle='#19232c';ctx.fillRect(0,h*.165,w,h*.006);
  ctx.fillStyle='#b9c3cf';ctx.fillRect(0,h*.165,w*Math.max(0,Math.min(1,time/end)),h*.006);
  ctx.save();ctx.beginPath();ctx.rect(0,top,w,strike-top);ctx.clip();
  // Subtle octave lanes; no full illuminated slab behind the falling notes.
  for(let i=lo;i<=high;i++){
    const p=WHITES[i],x=(i-index)*keyW;
    ctx.strokeStyle=p%12===0?'#344451':'#151d24';ctx.lineWidth=p%12===0?2:1;
    ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,strike);ctx.stroke();
  }
  const active=new Map<number,string>();let offLeft=false,offRight=false;
  const pixels=(strike-top)/prefs.lookahead;
  for(const n of notes){
    if(n.startTime>time+prefs.lookahead)break;
    if(n.startTime+n.duration<time)continue;
    const {x,width}=rect(n.pitch);
    if(x+width<=0){offLeft=true;continue;}if(x>=w){offRight=true;continue;}
    const colour=n.hand==='left'?LEFT:RIGHT;
    if(n.startTime<=time && n.startTime+n.duration>time)active.set(n.pitch,colour);
    const bottom=strike-(n.startTime-time)*pixels;
    const barH=Math.max(h*.016,n.duration*pixels);
    ctx.fillStyle=colour;ctx.beginPath();ctx.roundRect(x+keyW*.06,bottom-barH,width-keyW*.12,barH,keyW*.12);ctx.fill();
    ctx.fillStyle='#fff';ctx.fillRect(x+keyW*.13,bottom-Math.min(h*.008,barH),width-keyW*.26,Math.min(h*.006,barH));
    if(width>w*.04 && barH>h*.04){ctx.fillStyle='#08141d';ctx.font=`${Math.min(keyW*.38,h*.025)}px system-ui`;ctx.textAlign='center';ctx.fillText(noteName(n.pitch).replace(/[0-9]/g,''),x+width/2,bottom-h*.012);}
  }
  ctx.restore();
  if(!loop.enabled&&time<end){
    let lo=0,hi=notes.length;
    while(lo<hi){const mid=(lo+hi)>>1;if(notes[mid].startTime<time)lo=mid+1;else hi=mid;}
    const next=notes[lo];
    if(next){
      const chord=new Set<string>();
      for(let j=lo;j<notes.length&&notes[j].startTime-next.startTime<.035;j++)chord.add(noteName(notes[j].pitch));
      ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText([...chord].join(' + '),w*.51,h*.125,w*.29);
    }
  }
  for(const black of [false,true])for(let p=Math.max(21,WHITES[lo]-1);p<=Math.min(108,WHITES[high]+1);p++){
    if(isBlack(p)!==black)continue;
    const {x,width}=rect(p),height=black?keyH*.61:keyH;
    const colour=active.get(p);
    ctx.fillStyle=colour||(black?'#090d13':'#cbd3d9');ctx.fillRect(x+1,strike+2,width-2,height-3);
    ctx.strokeStyle=black?'#64717e':'#58636d';ctx.lineWidth=1;ctx.strokeRect(x+1,strike+2,width-2,height-3);
    if(!black){
      ctx.fillStyle='#111c29';ctx.textAlign='center';ctx.font=`${Math.min(keyW*.42,keyH*.16)}px system-ui`;
      ctx.fillText(noteName(p),x+width/2,strike+keyH*.88);
      if(p%12===0){ctx.fillStyle=RIGHT;ctx.fillRect(x+width*.2,strike+keyH*.93,width*.6,keyH*.035);}
    }
    if(colour){ctx.fillStyle='#fff';ctx.fillRect(x+width*.2,strike+3,width*.6,keyH*.035);}
  }
  ctx.fillStyle='#fff';ctx.fillRect(0,strike,w,2);
  ctx.font=`${h*.032}px system-ui`;ctx.textAlign='center';ctx.fillStyle='#ffe2a1';
  const cue=prefs.follow?view.cue:'';
  if(cue){const boxW=w*.38,boxH=h*.065;ctx.fillStyle='#0c1520';ctx.fillRect((w-boxW)/2,top,boxW,boxH);ctx.fillStyle='#ffe2a1';ctx.fillText(cue,w/2,top+boxH*.68);}
  ctx.fillStyle='#ffe2a1';ctx.textAlign='left';if(offLeft)ctx.fillText('←',w*.015,strike-h*.025);
  ctx.textAlign='right';if(offRight)ctx.fillText('→',w*.985,strike-h*.025);
  if(loop.enabled){ctx.textAlign='center';ctx.font=`${h*.026}px system-ui`;ctx.fillStyle='#ffe2a1';ctx.fillText(`Loop ${timestamp(loop.start)}–${timestamp(loop.end)}`,w/2,h*.125);}
  if(playing&&countdown>0){ctx.fillStyle='#000';ctx.fillRect(w*.35,top+h*.09,w*.3,h*.25);ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font=`${h*.16}px system-ui`;ctx.fillText(String(Math.ceil(countdown)),w/2,top+h*.29);}
  if(!notes.length){ctx.textAlign='center';ctx.fillStyle='#fff';ctx.font=`${h*.035}px system-ui`;ctx.fillText(`No ${prefs.hand}-hand notes`,w/2,top+h*.25);}
  if(!playing){ctx.textAlign='center';ctx.font=`${h*.035}px system-ui`;ctx.fillStyle='#fff';ctx.fillText(time>=end?'Complete · '+timestamp(end):time===0?'Ready':'Paused',w/2,top+h*.16);}
  canvas.dataset.playback=JSON.stringify({time,playing,countdown:Math.ceil(countdown),hand:prefs.hand,noteCount:notes.length,loop,low:WHITES[Math.round(index)],whiteKeys:prefs.count,follow:prefs.follow,cue,offLeft,offRight});
}
