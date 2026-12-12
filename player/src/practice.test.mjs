import {test} from 'node:test';
import assert from 'node:assert/strict';
import {handNotes,prepareHands,startPractice,advancePractice} from './practice.mjs';
const make=()=>({time:0,end:30,countdown:0,playing:false,loop:{enabled:false,start:5,end:10}});
test('count-in uses three wall seconds at every speed and preserves resume point',()=>{
  const s=make();s.time=7;startPractice(s);advancePractice(s,2,{speed:.5});assert.equal(s.time,7);assert.equal(s.countdown,1);
  advancePractice(s,2,{speed:.5});assert.equal(s.time,7.5);s.playing=false;advancePractice(s,20,{speed:1});assert.equal(s.time,7.5);
  startPractice(s);assert.equal(s.countdown,3);assert.equal(s.time,7.5);
});
test('loop end restarts at A with fresh count-in; normal completion stops',()=>{
  const s=make();s.loop.enabled=true;startPractice(s);assert.equal(s.time,5);
  advancePractice(s,8,{speed:1});assert.equal(s.time,5);assert.equal(s.countdown,3);assert.equal(s.playing,true);
  s.loop.enabled=false;s.time=29;s.countdown=0;advancePractice(s,2,{speed:1,repeat:false});assert.equal(s.time,30);assert.equal(s.playing,false);
});
test('hand selection retains simultaneous notes and original timing',()=>{
  const notes=[{hand:'left',startTime:2},{hand:'right',startTime:2}];
  assert.deepEqual(handNotes(notes,'left'),[notes[0]]);assert.deepEqual(handNotes(notes,'right'),[notes[1]]);assert.equal(handNotes(notes,'both'),notes);
});
test('duplicate full-range tracks fall back to pitch; separated parts retain their assignments',()=>{
  const doubled=[0,1].flatMap(track=>[45,60,76].map(pitch=>({track,pitch,hand:track===0?'left':'right'})));
  assert.ok(handNotes(prepareHands(doubled),'left').every(note=>note.pitch<60));
  const parts=[{track:0,pitch:55,hand:'left'},{track:1,pitch:79,hand:'right'}];assert.equal(prepareHands(parts),parts);
});
