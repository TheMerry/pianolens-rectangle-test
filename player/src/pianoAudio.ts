import type {Note} from './renderer';

export class PianoAudio {
  private ctx?:AudioContext;
  private wave?:PeriodicWave;
  private voices=new Set<OscillatorNode>();
  private cursor=-1;

  async enable(){
    const ctx=this.ctx??=new AudioContext();
    this.wave??=ctx.createPeriodicWave(new Float32Array(7),new Float32Array([0,1,.43,.21,.08,.05,.025]));
    if(ctx.state!=='running')await ctx.resume();
    if(ctx.state!=='running')throw Error('Sound unavailable');
  }

  stop(){
    this.cursor=-1;
    for(const voice of this.voices){voice.disconnect();voice.stop();}
    this.voices.clear();
  }

  close(){this.stop();void this.ctx?.close();this.ctx=undefined;this.wave=undefined;}

  sync(notes:Note[],time:number,speed:number,end:number){
    const ctx=this.ctx;
    if(!ctx||ctx.state!=='running'||!this.wave)return;
    if(this.cursor<0){
      this.cursor=notes.findIndex(n=>n.startTime+n.duration>time);
      if(this.cursor<0)this.cursor=notes.length;
    }
    const now=ctx.currentTime;
    let budget=16;
    while(this.cursor<notes.length){
      const n=notes[this.cursor];
      if(n.startTime>=end||n.startTime>time+.06*speed)break;
      this.cursor++;
      const remaining=Math.min(end,n.startTime+n.duration)-time;
      if(remaining<=0||budget--<=0)continue;
      // Bound the work even on dense, overlapping MIDI tracks.
      if(this.voices.size>=16){
        const oldest=this.voices.values().next().value!;
        oldest.disconnect();oldest.stop();this.voices.delete(oldest);
      }
      const voice=ctx.createOscillator(),gain=ctx.createGain();
      const start=now+Math.max(0,n.startTime-time)/speed;
      const release=Math.max(start+.02,Math.min(start+4,now+remaining/speed));
      const level=.052*Math.sqrt((n.velocity??90)/127);
      voice.frequency.value=440*2**((n.pitch-69)/12);
      voice.setPeriodicWave(this.wave);
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(level,start+.005);
      gain.gain.exponentialRampToValueAtTime(Math.max(.0001,level*Math.exp(-1.6*(release-start))),release);
      gain.gain.exponentialRampToValueAtTime(.00001,release+.09);
      voice.connect(gain);gain.connect(ctx.destination);
      this.voices.add(voice);
      voice.onended=()=>{this.voices.delete(voice);voice.disconnect();gain.disconnect();};
      voice.start(start);voice.stop(release+.1);
    }
  }
}
