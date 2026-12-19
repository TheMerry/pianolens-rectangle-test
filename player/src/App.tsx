import {useEffect,useState} from 'react';
import {BrowserRouter,Navigate,Route,Routes,useNavigate} from 'react-router-dom';
import {App} from '@wearables-ui-toolkit/mrbd/App';
import {ReactRouterNavigationProvider,ReactRouterPageTransition} from '@wearables-ui-toolkit/mrbd/react-router';
import {Context,PREF_KEY,readPreferences} from './state';
import {SongLibrary,Player,Settings} from './screens';
import {LinkDevice,Home,Choices,Setup,Recent} from './journey';
import {sync} from './collection';
export default function Root(){
  const [prefs,setPrefs]=useState(readPreferences);
  useEffect(()=>{try{localStorage.setItem(PREF_KEY,JSON.stringify(prefs));}catch{}},[prefs]);
  const [,render]=useState(0);
  useEffect(()=>{
    const refresh=()=>void sync().then(()=>render(n=>n+1));
    refresh();window.addEventListener('online',refresh);window.addEventListener('focus',refresh);
    const timer=setInterval(()=>{if(!document.hidden&&!location.pathname.endsWith('/play'))refresh();},30000);
    return ()=>{clearInterval(timer);window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);};
  },[]);
  return <BrowserRouter><ReactRouterNavigationProvider><App><Context.Provider value={{prefs,setPrefs}}>
      <ReactRouterPageTransition>{({location})=><Routes location={location}>
        <Route path="/link" element={<LinkDevice/>}/><Route path="/choices" element={<Choices/>}/><Route path="/setup" element={<Setup/>}/><Route path="/recent" element={<Recent/>}/><Route path="/import" element={<Setup imports/>}/>
        <Route path="/" element={<Home/>}/><Route path="/songs" element={<SongLibrary personalOnly/>}/><Route path="/starter" element={<SongLibrary personalOnly={false}/>}/><Route path="/play" element={<Player/>}/><Route path="/settings" element={<Settings/>}/><Route path="*" element={<Navigate to="/" replace/>}/>
      </Routes>}</ReactRouterPageTransition>
  </Context.Provider></App></ReactRouterNavigationProvider></BrowserRouter>;
}
