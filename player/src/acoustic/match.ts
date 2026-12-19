// An onset must remain stable for two samples. Repeating a held key cannot
// satisfy the next group without a release or a fresh attack.
export function microphoneMatcher(){
  let candidate='',since=0,attack=-Infinity,accepted=-Infinity;
  return (expected:number[],notes:number[],onsets:number[],now:number)=>{
    const exact=notes.length===expected.length&&expected.every(p=>notes.includes(p));
    if(!exact){candidate='';attack=-Infinity;return false;}
    const name=notes.join(',');
    if(onsets.length)attack=now;
    if(name!==candidate){candidate=name;since=now;return false;}
    if(now-since<40||attack<=accepted||now-accepted<110)return false;
    accepted=now;candidate='';return true;
  };
}
