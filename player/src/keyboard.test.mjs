import {test} from 'node:test';
import {microphoneMatcher} from './acoustic/match.ts';

test('a sustained piano key cannot advance a repeated note',()=>{
  const hear=microphoneMatcher();
  assert.equal(hear([60],[60],[60],0),false);
  assert.equal(hear([60],[60],[],60),true);
  assert.equal(hear([60],[60],[],120),false);
  assert.equal(hear([60],[60],[],240),false);
  assert.equal(hear([60],[],[],300),false);
  assert.equal(hear([60],[60],[60],360),false);
  assert.equal(hear([60],[60],[],420),true);
});

test('a fading previous key can overlap the next attack',()=>{
  const hear=microphoneMatcher();
  assert.equal(hear([62],[60,62],[62],0),false);
  assert.equal(hear([62],[62],[],60),false);
  assert.equal(hear([62],[62],[],120),true);
});

test('microphone waits for a stable complete chord',()=>{
  const hear=microphoneMatcher(),chord=[60,64,67];
  assert.equal(hear(chord,[60],[60],0),false);
  assert.equal(hear(chord,[60,64,68],[64,68],80),false);
  assert.equal(hear(chord,chord,[67],150),false);
  assert.equal(hear(chord,chord,[],210),true);
});
import assert from 'node:assert/strict';
import {groups,match,connectKeys} from './keyboard.ts';
import {midiTitle} from '../../library-service/midi.js';

test('chords collapse doubled notes and separate repeated strikes',()=>{
  const keys=groups([60,60,64,67,60].map((pitch,i)=>({pitch,startTime:i===4?.2:i*.01})));
  assert.deepEqual(keys,[{at:0,keys:[60,64,67]},{at:.2,keys:[60]}]);
  assert.equal(match(keys[0].keys,new Set([60,64])),'Play G4');
  assert.equal(match(keys[0].keys,new Set([60,64,67,61])),'Release C♯4');
  assert.equal(match(keys[0].keys,new Set([60,64,67])),'');
});
test('MIDI note-on with zero velocity releases and disconnect detaches listeners',()=>{
  const device={state:'connected'},events=[];
  const access={inputs:[device]};
  const detach=connectKeys(access,(...e)=>events.push(e),ok=>events.push(ok));
  for(const data of [[145,60,76],[145,60,0],[129,65,80],[176,64,127]])device.onmidimessage({data});
  device.state='disconnected';access.onstatechange();
  assert.deepEqual(events,[true,[60,true],[60,false],[65,false],false]);
  detach();assert.equal(device.onmidimessage,null);assert.equal(access.onstatechange,null);
});
test('track title beats the filename, generic piano labels do not',()=>{
  const title=name=>{
    const data=[0,255,3,name.length,...Buffer.from(name),0,255,47,0];
    return midiTitle(Uint8Array.from([...Buffer.from('MThd'),0,0,0,6,0,0,0,1,1,224,...Buffer.from('MTrk'),0,0,0,data.length,...data]));
  };
  assert.equal(title('Moon study'),'Moon study');
  assert.equal(title('Piano'),undefined);
});
