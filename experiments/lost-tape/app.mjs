import {makeCase,original,digest,reversed,evidence,stitch,wav,RATE,OVERLAP} from './tape.mjs';
const $=id=>document.getElementById(id);
const specimen=makeCase(), pool=new Map(specimen.pool.map(x=>[x.id,x.pcm]));
let frames=[], selected, flip=false, ctx, voice, verified=false,playRevision=0;
const proof=digest(original()).catch(()=>null);
const status=m=>$('status').textContent=m;
const tail=()=>frames.at(-1).pcm;
const candidate=()=>flip?reversed(pool.get(selected)):pool.get(selected);
function halt(){playRevision++;if(voice){try{voice.stop();}catch{}voice=null;}}
function chart(p,a){return Array.from(p,(v,i)=>`${(i/(p.length-1)*384).toFixed(1)},${(65-56*v/a).toFixed(1)}`).join(' ');}
function render(){
 const ids=new Set(frames.map(x=>x.id)),done=frames.length===specimen.fragmentCount;
 $('progress').textContent=`${frames.length} of ${specimen.fragmentCount} authentic pieces joined`;
 $('chain').replaceChildren(...frames.map(({id,flip},i)=>{
   const e=document.createElement('li');e.className='tag';e.textContent=id+(i===0?' · leader':flip?' · reversed':'');return e;
 }));
 $('pool').replaceChildren(...specimen.pool.filter(x=>!ids.has(x.id)).map(({id})=>{
   const b=document.createElement('button');b.type='button';b.textContent=id;b.dataset.fragment=id;
   b.disabled=done;b.setAttribute('aria-pressed',String(selected===id));
   b.onclick=()=>{halt();selected=id;flip=false;render();$('pool').querySelector(`[data-fragment="${id}"]`)?.focus();status('Candidate loaded.');};return b;
 }));
 $('undo').disabled=frames.length<=1;
 $('save').disabled=!verified;
 for(const id of ['reverse','hear','join'])$(id).disabled=!selected||done;
 $('reverse').setAttribute('aria-pressed',String(flip));
 $('pair').textContent=selected?`Tape end → ${selected} (${flip?'reversed':'as found'})`:'Choose a loose fragment.';
 $('tail').removeAttribute('points');$('head').removeAttribute('points');$('read').textContent='';
 if(selected){
   const r=evidence(tail(),candidate()),amp=Math.max(200,...r.tail.map(Math.abs),...r.head.map(Math.abs));
   $('tail').setAttribute('points',chart(r.tail,amp));$('head').setAttribute('points',chart(r.head,amp));
   $('read').textContent=`${r.same}/${OVERLAP} samples match · RMS difference ${r.rms.toFixed(1)} PCM units`;
 }else if(done)$('read').textContent=verified?'All PCM samples verified against the original.':'Checking the reconstructed recording…';
}
function reset(){
 halt();frames=[{id:specimen.leader,pcm:pool.get(specimen.leader)}];selected=null;flip=false;verified=false;
 render();status('Leader on the bench. Choose the next fragment.');
}
async function hear(pcm){
 try{
  halt(); ctx??=new AudioContext();
  const marker=playRevision;
  await ctx.resume();
  if(playRevision!==marker)return;
  const buffer=ctx.createBuffer(1,pcm.length,RATE);
  buffer.copyToChannel(Float32Array.from(pcm,x=>x/32768),0);
  voice=ctx.createBufferSource();voice.buffer=buffer;voice.connect(ctx.destination);voice.start();
 }catch{status('This browser could not replay the clip.');}
}
$('reset').onclick=reset;
$('undo').onclick=()=>{
 halt();if(frames.length<=1)return;
 selected=frames.pop().id;flip=false;verified=false;render();status('Last join undone.');
};
$('reverse').onclick=()=>{halt();flip=!flip;render();status(flip?'Candidate reversed.':'Candidate restored to its found orientation.');};
$('hear').onclick=()=>{if(selected)hear(candidate());};
$('play').onclick=()=>hear(tail());
$('join').onclick=async()=>{
 if(!selected||frames.length>=specimen.fragmentCount)return;
 halt();
 let joined;
 try{joined=stitch(tail(),candidate());}
 catch{status('Rejected seam. The tape was not changed.');return;}
 frames.push({id:selected,flip,pcm:joined});selected=null;flip=false;render();status('Exact overlap joined once.');
 if(frames.length===specimen.fragmentCount){
  try{
   const sum=await digest(joined),expected=await proof;
   if(joined!==tail())return;
   verified=!!expected&&sum===expected&&joined.length===specimen.frameCount;
   status(verified?'Recovered. The impostor was not used.':'The final checksum did not verify. No WAV was released.');
  }catch{if(joined===tail())status('This browser could not verify the checksum.');}
  render();
 }
};
$('save').onclick=()=>{
 if(!verified)return;
 const data=wav(tail()),url=URL.createObjectURL(new Blob([data],{type:'audio/wav'})),a=document.createElement('a');
 a.href=url;a.download='lost-tape-recovered.wav';
 document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
};
reset();
