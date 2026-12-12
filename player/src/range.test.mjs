import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bounds, planRanges, rangeAt, chooseRange, WHITES} from './range.mjs';
const n = (pitch, startTime, duration = .3) => ({pitch,startTime,duration});
test('a phrase inside the window never causes a shift', () => {
  const notes = Array.from({length:40}, (_,i) => n([60,64,67,72][i%4],i*.3));
  assert.equal(planRanges(notes).length,1);
});
test('warns ahead of a distant phrase and moves through its silent gap', () => {
  const notes = [n(36,0),n(40,1),n(84,6),n(88,7)];
  const plan = planRanges(notes,14);
  assert.equal(plan.length,2);
  assert.ok(plan[1].at > 1.3 && plan[1].at < 6);
  assert.match(rangeAt(plan,plan[1].at-1).cue,/Higher/);
  const [lo,hi]=bounds(rangeAt(plan,6).target,14);
  assert.ok(lo<=84 && hi>=88);
});
test('transition eases monotonically and reduced motion snaps', () => {
  const plan=[{at:0,index:0,from:0},{at:5,index:20,from:0}];
  assert.equal(rangeAt(plan,5).index,0);
  assert.equal(rangeAt(plan,5.2).index.toFixed(), '10');
  assert.equal(rangeAt(plan,5,true).index,20);
});
test('full piano bounds and impossible chords stay finite', () => {
  assert.deepEqual(bounds(WHITES.length-14,14),[WHITES.at(-14),108]);
  const index=chooseRange([21,108],[21,108],14);
  assert.ok(index>=0 && index<=WHITES.length-14);
  assert.ok(planRanges([n(21,0),n(108,0),n(60,2)],14).every(x=>Number.isFinite(x.at)));
});
