import {useEffect,useState} from 'react';
import {BrowserRouter,Navigate,Route,Routes,useNavigate} from 'react-router-dom';
import {App} from '@wearables-ui-toolkit/mrbd/App';
import {Page} from '@wearables-ui-toolkit/mrbd/Page';
import {VerticalList} from '@wearables-ui-toolkit/mrbd';
import {ListItem} from '@wearables-ui-toolkit/mrbd/ListItem';
import {ReactRouterNavigationProvider,ReactRouterPageTransition} from '@wearables-ui-toolkit/mrbd/react-router';
import {Context,PREF_KEY,readPreferences} from './state';
import {importReader} from './library';
import {SongLibrary,Player,Settings} from './screens';
function Home(){
  const nav=useNavigate();
  return <Page headerText="PianoLens" enableSystemBarInset={false}><VerticalList insetForHeader ariaLabel="PianoLens library">
    <ListItem title="My songs" subtitle="Included songs, ready to play" onClick={()=>nav('/songs')}/>
    <ListItem title="Starter songs" subtitle="Scales, chords and range studies" onClick={()=>nav('/starter')}/>
    <ListItem title="Upload MIDI" subtitle="Add a file to your library" onClick={()=>location.assign('./upload.html')}/>
  </VerticalList></Page>;
}
export default function Root(){
  const [prefs,setPrefs]=useState(readPreferences);
  useEffect(()=>{try{localStorage.setItem(PREF_KEY,JSON.stringify(prefs));}catch{}},[prefs]);
  return <BrowserRouter><ReactRouterNavigationProvider><App><Context.Provider value={{prefs,setPrefs}}>
      <ReactRouterPageTransition>{({location})=><Routes location={location}>
        <Route path="/" element={<Home/>}/><Route path="/songs" element={<SongLibrary personalOnly/>}/><Route path="/starter" element={<SongLibrary personalOnly={false}/>}/><Route path="/play" element={<Player/>}/><Route path="/settings" element={<Settings/>}/><Route path="*" element={<Navigate to="/" replace/>}/>
      </Routes>}</ReactRouterPageTransition>
  </Context.Provider></App></ReactRouterNavigationProvider></BrowserRouter>;
}
importReader();
