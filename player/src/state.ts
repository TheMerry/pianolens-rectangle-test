import {createContext} from 'react';
import {WHITES,clampIndex} from './range.mjs';
import type {Note,Preferences} from './renderer';
export const PREF_KEY='pianolens.display.v2';
export const defaults:Preferences={count:22,lookahead:4,follow:true,lockedIndex:WHITES.indexOf(48),speed:1,repeat:false};
export function readPreferences():Preferences {
  try {
    const s=JSON.parse(localStorage.getItem(PREF_KEY)||'null')||{};
    const count=[15,22,29].includes(s.count)?s.count:22;
    return {...defaults,count,lookahead:[3,4,6].includes(s.lookahead)?s.lookahead:4,
      speed:[.25,.5,.75,1,1.25,1.5].includes(s.speed)?s.speed:1,
      repeat:s.repeat===true,follow:s.follow!==false,
      lockedIndex:Number.isInteger(s.lockedIndex)?clampIndex(s.lockedIndex,count):defaults.lockedIndex};
  }catch{return defaults;}
}
type Session={notes:Note[];title:string;end:number;time:number;playing:boolean};
export const session:Session={notes:[],title:'',end:0,time:-2,playing:false};
export const Context=createContext<{prefs:Preferences;setPrefs:React.Dispatch<React.SetStateAction<Preferences>>}>({prefs:defaults,setPrefs:()=>{}});
