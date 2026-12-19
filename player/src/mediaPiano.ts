import type {Note} from './renderer';

// Render short mono WAV clips so the media player can work without Web Audio.
const rate=16000;
function clip(notes:Note[],from:number,to:number,speed:number,lead:number){
  const count=Math.ceil((lead+(to-from)/speed)*rate);
  const buffer=new ArrayBuffer(44+count*2),view=new DataView(buffer);
  const tag=(i:number,s:string)=>[...s].forEach((c,j)=>view.setUint8(i+j,c.charCodeAt(0)));
  tag(0,'RIFF');tag(8,'WAVE');tag(12,'fmt ');tag(36,'data');
  for(const [i,v] of [[4,buffer.byteLength-8],[16,16],[24,rate],[28,rate*2],[40,count*2]])view.setUint32(i,v,true);
  for(const [i,v] of [[20,1],[22,1],[32,2],[34,16]])view.setUint16(i,v,true);
  const pcm=new Int16Array(buffer,44);
  // Limit dense passages per quarter second, so later notes still play.
  const budgets=new Int32Array(Math.ceil(count*4/rate)+1).fill(rate*4);
  for(const n of notes){
    if(n.startTime>=to)break;
    const onset=Math.round((lead+(n.startTime-from)/speed)*rate);
    const start=Math.max(Math.round(lead*rate),onset);
    const bucket=Math.floor(start*4/rate);
    const end=Math.min(count,onset+Math.round(rate*Math.min(3,n.duration/speed+.055)),start+budgets[bucket]);
    if(end<=start)continue;
    budgets[bucket]-=end-start;
    const step=2*Math.PI*440*2**((n.pitch-69)/12)/rate;
    let level=4200*Math.sqrt((n.velocity??90)/127)*Math.exp(-2*(start-onset)/rate);
    const decay=Math.exp(-2/rate);
    for(let i=start;i<end;i++){
      const phase=(i-onset)*step;
      const sample=level*Math.min(1,(i-onset)/60,(end-i)/700)*(Math.sin(phase)+.28*Math.sin(2*phase));
      pcm[i]=Math.max(-32767,Math.min(32767,pcm[i]+sample));
      level*=decay;
    }
  }
  return URL.createObjectURL(new Blob([buffer],{type:'audio/wav'}));
}

export class MediaPiano {
  private element?:HTMLAudioElement;
  private until=-1;
  private url='';
  private origin=0;
  private previous=Infinity;
  stop(){
    this.element?.pause();
    this.element=undefined;
    if(this.url)URL.revokeObjectURL(this.url);
    this.url='';this.previous=Infinity;
  }
  sync(notes:Note[],time:number,end:number,speed:number,lead:number,fail:()=>void){
    const position=time-speed*lead;
    if(this.element&&position>=this.previous&&time<this.until){
      this.previous=position;
      const expected=(position-this.origin)/speed;
      if(this.element.readyState>=2&&Math.abs(this.element.currentTime-expected)>.18)this.element.currentTime=expected;
      return;
    }
    this.stop();
    try{
      const audio=this.element=new Audio();
      this.origin=this.previous=position;
      this.until=Math.min(end,time+speed*12);
      this.url=clip(notes,time,this.until,speed,lead);
      audio.src=this.url;
      const error=()=>{if(this.element===audio)fail();};
      audio.onerror=error;
      void audio.play().catch(error);
    }catch{fail();}
  }
}
