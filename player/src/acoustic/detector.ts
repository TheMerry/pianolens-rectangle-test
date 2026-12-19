import Pianolizer from './pianolizer.js';
// Spectral detector adapts the MIT Pianolizer output. It never receives expected notes.
// Fundamental threshold and harmonic rejection deliberately favour missed notes over false progress.
export class AcousticDetector {
  private spectrum:Pianolizer; private previous=new Float32Array(88); private active=new Set<number>();
  private warmup=0;
  constructor(public sampleRate:number,public tuning=440,public gate=0.005){
    this.spectrum=new Pianolizer(sampleRate,88,48,tuning,0.7);
  }
  process(samples:Float32Array,time:number){
    let sum=0;for(const s of samples)sum+=s*s;const rms=Math.sqrt(sum/samples.length);
    this.warmup+=samples.length;
    // Pianolizer mutates its input; take an owned copy.
    const levels=this.spectrum.process(samples.slice(),0.035);
    const max=Math.max(...levels);const candidates:number[]=[];
    if(rms>=this.gate&&this.warmup>this.sampleRate*0.16){
      for(let i=0;i<levels.length;i++){
        if(levels[i]<Math.max(0.00008,max*0.11))continue;
        if(levels[i]<(levels[i-1]??0)||levels[i]<(levels[i+1]??0))continue;
        // Reject upper harmonics of stronger fundamentals; exact octave chords remain a known weakness.
        let harmonic=false;
        for(const lower of candidates){const ratio=2**((i-lower)/12);const harmonicIndex=Math.round(ratio);
          if(harmonicIndex>=2&&harmonicIndex<=5&&Math.abs(ratio-harmonicIndex)<0.05&&levels[i]<levels[lower]*0.48){harmonic=true;break;}}
        if(!harmonic)candidates.push(i);
      }
    }
    // A single piano tone can contain an octave stronger than its fundamental.
    // If the entire detected spectrum belongs to one harmonic family, report only its root.
    // This intentionally cannot verify pure octave-only chords; independent chord tones are required.
    if(candidates.length>1){
      const root=candidates[0];
      const oneFamily=candidates.slice(1).every(i=>{const ratio=2**((i-root)/12),k=Math.round(ratio);return k>=2&&k<=8&&Math.abs(ratio/k-1)<.025;});
      if(oneFamily)candidates.splice(1);
    }
    const chosen=candidates.sort((a,b)=>levels[b]-levels[a]).slice(0,6);
    const notes=chosen.map(i=>i+21).sort((a,b)=>a-b);
    const onsets=chosen.filter(i=>!this.active.has(i+21)||levels[i]>this.previous[i]*2.5).map(i=>i+21);
    this.previous.set(levels);this.active=new Set(notes);
    return {notes,onsets,time,rms};
  }
}
