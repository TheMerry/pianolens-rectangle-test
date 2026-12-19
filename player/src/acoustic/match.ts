// An onset must remain stable for two samples. Repeating a held key cannot
// satisfy the next group without a release or a fresh attack.
export function microphoneMatcher(){
  let candidate='',since=0,attack=-Infinity,accepted=-Infinity;
  return (expected:number[],notes:number[],onsets:number[],now:number)=>{
    const exact=notes.length===expected.length&&expected.every(p=>notes.includes(p));
    // A previous tone may still be fading when the new key is struck.
    // Remember that strike briefly, but only accept a clean stable match.
    if(onsets.some(n=>expected.includes(n)))attack=now;
    if(!exact){
      candidate='';
      if(!notes.some(n=>expected.includes(n))||now-attack>250)attack=-Infinity;
      return false;
    }
    const name=notes.join(',');
    if(name!==candidate){candidate=name;since=now;return false;}
    if(now-since<40||attack<=accepted||now-accepted<110)return false;
    accepted=now;candidate='';return true;
  };
}
