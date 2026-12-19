import type {Note} from './renderer';
import {noteName} from './range.mjs';

export function groups(notes:Note[]){
  const result:{at:number;keys:number[]}[]=[];
  for(const n of notes){
    const last=result.at(-1);
    if(!last||n.startTime-last.at>=.035)result.push({at:n.startTime,keys:[n.pitch]});
    else if(!last.keys.includes(n.pitch))last.keys.push(n.pitch);
  }
  return result;
}
export function connectKeys(access:MIDIAccess,onKey:(pitch:number,down:boolean)=>void,changed:(connected:boolean)=>void){
  const active=new Set<MIDIInput>();
  const input=(event:MIDIMessageEvent)=>{
    if(!event.data)return;
    const [status,pitch,value]=event.data,type=status&240;
    if(type===144||type===128)onKey(pitch,type===144&&value>0);
  };
  function update(){
    for(const device of active)device.onmidimessage=null;
    active.clear();
    access.inputs.forEach(device=>{if(device.state==='connected'){device.onmidimessage=input;active.add(device);}});
    changed(active.size>0);
  }
  access.onstatechange=update;update();
  return ()=>{access.onstatechange=null;for(const device of active)device.onmidimessage=null;};
}
export function match(target:number[],held:Set<number>){
  const wrong=[...held].filter(k=>!target.includes(k));
  if(wrong.length)return 'Release '+wrong.map(noteName).join(' ');
  const missing=target.filter(p=>!held.has(p));
  return missing.length?'Play '+missing.map(noteName).join(' + '):'';
}
