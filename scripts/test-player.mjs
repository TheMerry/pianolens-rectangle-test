import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {chromium} from '../player/node_modules/playwright/index.mjs';
const url=process.env.PIANOLENS_TEST_URL||'http://127.0.0.1:4173';
const midiPath=process.argv[2];
const midi=midiPath?readFileSync(midiPath).toString('base64'):JSON.parse(readFileSync(new URL('../standalone/catalog.json',import.meta.url)))[3].midi;
const browser=await chromium.connectOverCDP('http://127.0.0.1:9337');
const context=await browser.newContext({viewport:{width:600,height:600},reducedMotion:'reduce'});
const errors=[];const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
const out=new URL('../validation/',import.meta.url);mkdirSync(out,{recursive:true});
const title=midiPath?'Für Elise':'Keyboard range shifts';
await context.route('**/catalog.json',route=>route.fulfill({json:[{title,midi}]}));
try{
  await page.goto(url);await page.getByText('Starter songs',{exact:true}).click();
  await page.getByText(title,{exact:true}).click();
  await page.getByRole('button',{name:'Play',exact:true}).click();
  await page.waitForTimeout(3400);
  const state=()=>page.locator('canvas[data-playback]').getAttribute('data-playback').then(JSON.parse);
  assert.equal((await state()).playing,true);
  assert.equal((await state()).whiteKeys,22);
  await page.screenshot({path:fileURLToPath(new URL('player-600.png',out))});
  await page.getByRole('button',{name:'Pause',exact:true}).click();
  const paused=(await state()).time;await page.waitForTimeout(300);assert.equal((await state()).time,paused);
  await page.getByRole('button',{name:'Settings',exact:true}).click();
  await page.getByText('Follow notes',{exact:true}).click();
  await page.getByText('Visible keys',{exact:true}).click();
  // Verify keyboard traversal brings each selected control into its scroll viewport.
  for(let i=0;i<5;i++){await page.keyboard.press('ArrowDown');await page.waitForTimeout(140);}
  const focus=await page.evaluate(()=>{const r=document.activeElement.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:innerHeight};});
  assert.ok(focus.top>=-1 && focus.bottom<=focus.height+1);
  await page.screenshot({path:fileURLToPath(new URL('settings-600.png',out))});
  await page.goBack();await page.getByRole('button',{name:'Play',exact:true}).waitFor();
  await page.waitForTimeout(300);assert.equal((await state()).follow,false);assert.equal((await state()).whiteKeys,29);
  assert.equal((await state()).playing,false);
  await page.getByRole('button',{name:'Restart',exact:true}).click();await page.waitForTimeout(100);
  assert.equal((await state()).time,-2);
  await page.setViewportSize({width:900,height:700});await page.waitForTimeout(200);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  await page.screenshot({path:fileURLToPath(new URL('player-desktop.png',out))});
  await page.goBack();await page.getByText(title,{exact:true}).waitFor();
  await page.goBack();await page.getByText('My songs',{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS: MIDI playback, pause, lock, zoom, D-pad containment, Back, restart, responsive canvas and error-free runtime');
  // Exercise private library compatibility without using real credentials or network data.
  await context.addInitScript(()=>localStorage.setItem('pianolens.library.reader.v1',JSON.stringify({id:'1'.repeat(32),readKey:'2'.repeat(64)})));
  let deny=false;
  await context.route('**/api/libraries/**',route=>deny?route.fulfill({status:403,json:{error:'Access denied'}}):route.fulfill({json:route.request().url().endsWith('/songs')?{songs:[{id:'sample',title:'Private MIDI'}]}:{id:'sample',title:'Private MIDI',midi}}));
  await page.goto(url);await page.getByText('My songs',{exact:true}).click();await page.getByText('Private MIDI',{exact:true}).click();
  await page.getByRole('button',{name:'Play',exact:true}).waitFor();
  await page.goBack();deny=true;
  await page.getByText('Refresh library',{exact:true}).click();await page.getByText('Access denied',{exact:true}).waitFor();
  assert.deepEqual(errors,[]);
  console.log('PASS: existing credential schema, private MIDI loading, and permission errors without stale-cache access');
  // Reload online first so the service worker owns this page and caches its shell.
  await page.goto(url);await page.evaluate(()=>navigator.serviceWorker.ready);
  await page.reload();await page.getByText('My songs',{exact:true}).waitFor();
  await context.unroute('**/api/libraries/**');
  await context.route('**/api/libraries/**',route=>route.abort());
  await page.getByText('My songs',{exact:true}).click();
  await page.getByText('Private MIDI',{exact:true}).click();
  await page.getByRole('button',{name:'Play',exact:true}).waitFor();
  await page.getByRole('button',{name:'Play',exact:true}).click();
  await page.waitForTimeout(100);
  assert.equal((await state()).playing,true);
  console.log('PASS: selected personal MIDI reopens from IndexedDB with library network unavailable');
  writeFileSync(new URL('feature-tests.json',out),JSON.stringify({passed:true,midiTitle:title,checks:20},null,2));
}finally{await context.close();await browser.close();}
