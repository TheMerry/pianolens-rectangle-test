import {AcousticDetector} from './acoustic/detector';
import {microphoneMatcher} from './acoustic/match';
import {noteName} from './range.mjs';

// Keep the input graph disconnected from speakers. No audio leaves the device.
export function hearPiano(expected:()=>number[],advance:()=>void,hint:(s:string)=>void,failed:(s:string)=>void){
  let stream:MediaStream|undefined,ctx:AudioContext|undefined,frame=0,closed=false;
  const stop=()=>{
    if(closed)return;
    closed=true;cancelAnimationFrame(frame);
    stream?.getTracks().forEach(t=>t.stop());
    if(ctx)void ctx.close().catch(()=>{});
    document.removeEventListener('visibilitychange',hidden);
    window.removeEventListener('pagehide',stop);
  };
  const error=(message:string)=>{if(!closed){stop();failed(message);}};
  const hidden=()=>{if(document.hidden)error('Mic paused');};
  async function start(){
    if(!navigator.mediaDevices?.getUserMedia||!window.AudioContext)throw Error('Unsupported');
    ctx=new AudioContext();
    const context=ctx;
    const ready=context.resume();
    const mic=navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false},video:false}).then(s=>{
      if(closed){s.getTracks().forEach(t=>t.stop());return;}
      stream=s;s.getAudioTracks()[0].onended=()=>error('Mic disconnected');
    });
    await Promise.all([mic,ready]);
    if(closed||!stream)return;
    const analyser=context.createAnalyser();
    analyser.fftSize=8192;
    const source=context.createMediaStreamSource(stream);
    source.connect(analyser);
    const samples=new Float32Array(analyser.fftSize);
    const detector=new AcousticDetector(context.sampleRate);
    const matches=microphoneMatcher();
    let ringing:number[]=[];
    let last=context.currentTime,shown='',lastChange=-Infinity;
    function tick(now:number){
      if(closed)return;
      if(context.state!=='running'){error('Mic paused');return;}
      const time=context.currentTime;
      const count=Math.min(samples.length,Math.round((time-last)*context.sampleRate));
      if(time-last>=.03){
        last=time;analyser.getFloatTimeDomainData(samples);
        const {notes,onsets}=detector.process(samples.subarray(samples.length-count),now);
        const keys=expected();
        ringing=ringing.filter(n=>notes.includes(n)&&!onsets.includes(n));
        if(matches(keys,notes,onsets,now)){
          ringing=[...keys];
          advance();shown='';lastChange=now;
        }else{
          const wrong=notes.find(n=>!keys.includes(n)&&!ringing.includes(n));
          const label=wrong===undefined?'Play '+keys.map(noteName).join(' + '):'Heard '+noteName(wrong)+' · try '+noteName(keys[0]);
          if(shown!==label&&now-lastChange>220){hint(label);shown=label;lastChange=now;}
        }
      }
      if(!closed)frame=requestAnimationFrame(tick);
    }
    frame=requestAnimationFrame(tick);
  }
  document.addEventListener('visibilitychange',hidden);
  window.addEventListener('pagehide',stop);
  hint('Allow microphone');
  void start().catch(e=>error(e?.name==='NotAllowedError'?'Mic access denied':'Mic unavailable'));
  return stop;
}
