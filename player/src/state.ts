import {createContext} from 'react';
import {WHITES,clampIndex} from './range.mjs';
import type {Note,Preferences} from './renderer';
export const PREF_KEY='pianolens.display.v2';
export const defaults:Preferences={count:20,lookahead:4,follow:true,lockedIndex:WHITES.indexOf(48),speed:1,midiInput:false,media:true,repeat:false,hand:'both'};
export function readPreferences():Preferences {
  try {
    const s=JSON.parse(localStorage.getItem(PREF_KEY)||'null')||{};
    const count=[15,20,22,29].includes(s.count)?s.count:20;
    return {...defaults,count,lookahead:[3,4,6].includes(s.lookahead)?s.lookahead:4,
      speed:[.25,.5,.75,1,1.25,1.5].includes(s.speed)?s.speed:1,
      midiInput:s.midiInput===true,media:s.media!==false,repeat:s.repeat===true,follow:s.follow!==false,
      hand:['left','right'].includes(s.hand)?s.hand:'both',
      lockedIndex:Number.isInteger(s.lockedIndex)?clampIndex(s.lockedIndex,count):defaults.lockedIndex};
  }catch{return defaults;}
}
type Session={id:string;mode:string;ramp:boolean;notes:Note[];title:string;end:number;time:number;playing:boolean;countdown:number;loop:{enabled:boolean;start:number;end:number}};
export const session:Session={id:'',mode:'Play Along',ramp:false,notes:[],title:'',end:0,time:0,playing:false,countdown:0,loop:{enabled:false,start:0,end:10}};
export const Context=createContext<{prefs:Preferences;setPrefs:React.Dispatch<React.SetStateAction<Preferences>>}>({prefs:defaults,setPrefs:()=>{}});
