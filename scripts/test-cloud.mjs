import {chromium} from '../player/node_modules/playwright/index.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const base='http://127.0.0.1:'+(process.env.DEMO_PORT||4188);
const browser=await chromium.connectOverCDP('http://127.0.0.1:9337');
const contexts=[],errors=[];
async function tab(width){
  const c=await browser.newContext({viewport:{width,height:600},reducedMotion:'reduce'});contexts.push(c);
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(7500);return p;
}
const click=(p,t)=>p.getByText(t,{exact:true}).first().click();
try{
 const web=await tab(1000),g=await tab(600);
 await web.goto(base+'/studio.html');
 await click(web,'Create temporary demo library');
 await web.locator('input[type=file]').setInputFiles({name:'First piece.mid',mimeType:'audio/midi',buffer:Buffer.from(readFileSync('library-service/test-scale.base64','utf8'),'base64')});
 await web.getByText(/Saved to your library/).waitFor();
 await web.getByText('Rename',{exact:true}).first().click();await web.getByLabel('Song title').fill('Evening scale');await click(web,'Save');
 await web.getByLabel('Favourite Evening scale').click();
 await g.goto(base+'/link');
 const code=await g.getByText(/^[0-9A-F]{5} [0-9A-F]{5}$/).first().innerText();
 await web.setViewportSize({width:375,height:812});
 assert.equal(await web.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 await web.getByLabel('Glasses code').fill(code);await click(web,'Link glasses');
 await g.waitForURL('**/songs');await g.getByText('Evening scale',{exact:true}).waitFor();
 await click(g,'Reorder songs');await click(g,'Evening scale');await click(g,'Done');
 await web.reload();await web.getByLabel('Favourite Evening scale').waitFor();await web.screenshot({path:'validation/studio-phone.png'});
 assert.match(await web.locator('article').first().innerText(),/Evening scale/);
 await click(g,'Favourites');await click(g,'Evening scale');await click(g,'Play Along');
 await click(g,'Play');await g.waitForTimeout(4200);
 await g.context().setOffline(true);await click(g,'Pause');
 const queued=()=>Object.keys(localStorage).some(k=>k.endsWith('.pending')&&localStorage.getItem(k)!=='{}');
 await g.waitForFunction(queued);
 await g.context().setOffline(false);
 await g.waitForFunction(()=>!Object.keys(localStorage).some(k=>k.endsWith('.pending')&&localStorage.getItem(k)!=='{}'));
 console.log('PASS offline bookmark queued and synced after reconnect');
 await web.goto(base);await web.getByText('Continue learning',{exact:true}).waitFor();
 await click(web,'Continue learning');await web.getByText(/^Resume at/).waitFor();
 console.log('PASS cross-device pairing, upload, rename, favourite, progress and resume');
 await web.goto(base+'/songs');await web.getByText('Evening scale',{exact:true}).waitFor();
 await web.waitForFunction(()=>document.body.innerText.indexOf('Evening scale')<document.body.innerText.indexOf('Turkish March'));
 console.log('PASS shared song order');
 await g.addInitScript(()=>{localStorage.setItem('pianolens.display.v2',JSON.stringify({midiInput:true}));const keyboard=window.keys={state:'connected'};Object.defineProperty(navigator,'requestMIDIAccess',{value:async()=>({inputs:[keyboard]})});});
 await g.goto(base+'/songs');await click(g,'PianoLens test scale C4–C5');await click(g,'Learn');await click(g,'Play');
 await g.waitForFunction(()=>window.keys.onmidimessage);
 const key=async n=>g.evaluate(n=>window.keys.onmidimessage?.({data:[n<0?128:144,Math.abs(n),80]}),n);
 await key(61);await g.getByText(/Release C/).first().waitFor();await key(-61);
 for(const pitch of [60,62,64,65,67,69,71,72]){await key(pitch);await key(-pitch);}
 await g.getByText('Lesson complete').first().waitFor();
 assert.deepEqual(errors,[]);console.log('PASS simulated keyboard feedback and completion');
}finally{for(const c of contexts)await c.close();await browser.close();}
