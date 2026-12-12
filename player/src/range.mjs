export const isBlack = pitch => [1, 3, 6, 8, 10].includes(pitch % 12);
export const WHITES = Array.from({length: 88}, (_, i) => i + 21).filter(p => !isBlack(p));
export const noteName = pitch => ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][pitch % 12] + (Math.floor(pitch / 12) - 1);
export const clampIndex = (index, count) => Math.max(0, Math.min(WHITES.length - count, index));
export const bounds = (index, count) => [WHITES[index], Math.min(108, WHITES[index + count] - 1 || 108)];
const fits = (pitches, index, count) => {const [lo, hi] = bounds(index, count); return pitches.every(p => p >= lo && p <= hi);};

export function chooseRange(required, upcoming, count, previous = WHITES.indexOf(48)) {
  let best = 0, score = -Infinity;
  for (let i = 0; i <= WHITES.length - count; i++) {
    const [lo, hi] = bounds(i, count);
    const inside = p => p >= lo && p <= hi;
    const requiredFit = required.filter(inside).length;
    const allFit = required.every(inside);
    const centre = required.length ? required.reduce((a,b) => a+b, 0) / required.length : 60;
    const octaveAnchor = lo % 12 === 0 || i === 0 || i === WHITES.length-count;
    const value = Number(allFit) * 1e9 + requiredFit * 1e6 + upcoming.filter(inside).length * 100 + Number(octaveAnchor)*35 - Math.abs((lo+hi)/2-centre) - Math.abs(i-previous) * 2;
    if (value > score) {best = i; score = value;}
  }
  return best;
}

export function planRanges(notes, count = 22) {
  if (!notes.length) return [{at: 0, index: clampIndex(WHITES.indexOf(48), count), from: 0}];
  const groups = [];
  for (const note of notes) {
    const last = groups.at(-1);
    if (last && note.startTime - last.at < .035) last.notes.push(note);
    else groups.push({at: note.startTime, notes: [note]});
  }
  const upcoming = g => {const result=[];for(let i=g;i<groups.length && groups[i].at<groups[g].at+8;i++)for(const n of groups[i].notes)result.push(n.pitch);return result;};
  let index = chooseRange(groups[0].notes.map(n => n.pitch), upcoming(0), count);
  const shifts = [{at: 0, index, from: index}];
  let lastShift = -Infinity;
  let active=groups[0].notes.slice(),priorEnd=Math.max(...active.map(n=>n.startTime+n.duration));
  for (let g = 1; g < groups.length; g++) {
    const group = groups[g];
    active=active.filter(n=>n.startTime+n.duration>group.at+.04);
    const required = [...active, ...group.notes].map(n => n.pitch);
    const gap = group.at - priorEnd;
    priorEnd=Math.max(priorEnd,...group.notes.map(n=>n.startTime+n.duration));
    active.push(...group.notes);
    if (fits(required, index, count)) continue;
    const next = chooseRange(required, upcoming(g), count, index);
    if (next === index) continue;
    // A chord wider than the screen cannot be fully shown: avoid moving unless
    // the new window actually contains more required notes than the current one.
    const contained = at => required.filter(p=>fits([p],at,count)).length;
    if(contained(next)<=contained(index))continue;
    // Do not chase each alternating note: allow sustained phrases to occupy a stable window.
    // If the current chord is entirely absent, however, showing it takes priority.
    if (group.at - lastShift < 2.5 && group.notes.some(n => fits([n.pitch], index, count))) continue;
    const at = Math.max(shifts.at(-1).at + .01, group.at - (gap > .6 ? Math.min(gap/2, 1) : .45));
    shifts.push({at, index: next, from: index}); index = next; lastShift = group.at;
  }
  return shifts;
}

export function rangeAt(plan, time, reducedMotion = false) {
  let i = 0;
  while (i+1 < plan.length && plan[i+1].at <= time) i++;
  const current = plan[i], next = plan[i+1];
  const progress = reducedMotion ? 1 : Math.max(0, Math.min(1, (time-current.at)/.4));
  const eased = progress * progress * (3-2*progress);
  return {index: current.from + (current.index-current.from)*eased, target: current.index,
    cue: next && next.at-time <= 2 ? (next.index > current.index ? 'Higher keys →' : '← Lower keys') : '',
    seconds: next ? next.at-time : Infinity};
}
