import Wave from "wavefile";
const {WaveFile}=Wave;
export const RATE=16000, OVERLAP=128, STEP=12000;
const ORDER=['T2','K9','M4','F7','V3','R1'];
export function original(){
  const pcm=new Int16Array(6*STEP), frequencies=[220,392,330,440,294,196];
  let noise=32451,phase=0;
  for(let i=0;i<pcm.length;i++){
    const part=Math.floor(i/STEP),t=(i%STEP)/STEP;
    const f=frequencies[part];
    phase+=2*Math.PI*(f+(1-t)*8)/RATE;
    noise=(Math.imul(noise,1664525)+1013904223)>>>0;
    const hiss=noise/4294967296-.5;
    const rhythm=.45+.55*Math.exp(-4*((t*3)%1));
    pcm[i]=Math.round(rhythm*(9000*Math.sin(phase)+2300*Math.sin(2.003*phase))+700*hiss);
  }
  return pcm;
}
export function reversed(samples){return samples.slice().reverse();}
export function makeCase(){
  const pcm=original(), pool=new Map();
  ORDER.forEach((id,i)=>{
    const segment=pcm.slice(i*STEP,Math.min((i+1)*STEP+OVERLAP,pcm.length));
    pool.set(id,{id,pcm:i===2||i===4?reversed(segment):segment});
  });
  const fake=pool.get('K9').pcm.slice();
  for(const i of [18,57,109])fake[i]+=13;
  pool.set('C6',{id:'C6',pcm:fake});
  return {leader:'T2',pool:['V3','C6','R1','F7','K9','T2','M4'].map(k=>pool.get(k)),fragmentCount:6,frameCount:pcm.length};
}
export function evidence(left,right){
  if(left.length<OVERLAP||right.length<OVERLAP)throw Error('Not enough samples to compare.');
  const tail=left.subarray(left.length-OVERLAP),head=right.subarray(0,OVERLAP);
  let same=0,sum=0;
  for(let i=0;i<OVERLAP;i++){const delta=tail[i]-head[i];if(delta===0)same++;sum+=delta*delta;}
  return {same,rms:Math.sqrt(sum/OVERLAP),tail,head};
}
export function stitch(left,right){
  if(evidence(left,right).same!==OVERLAP)throw Error('Seam does not match exactly.');
  const pcm=new Int16Array(left.length+right.length-OVERLAP);
  pcm.set(left);pcm.set(right.subarray(OVERLAP),left.length);
  return pcm;
}
export function wav(pcm){
  const w=new WaveFile();
  w.fromScratch(1,RATE,'16',pcm);
  return w.toBuffer();
}
export async function digest(pcm){
  const b=new Uint8Array(pcm.length*2),dv=new DataView(b.buffer);
  pcm.forEach((v,i)=>dv.setInt16(i*2,v,true));
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
}
