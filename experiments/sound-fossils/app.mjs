const $ = id=>document.getElementById(id);
const svgNS='http://www.w3.org/2000/svg';
let layers, shapes, depth=0, buffer=null, ctx, source, revision=0, pcm, pcmRate, page=0, pages=1;
const rate=16000, demoPcm=demo(rate);
const status = msg=>$('sample-status').textContent=msg;
function stop(){
  if(source){try{source.stop();}catch{} source=null;}
}
function draw(){
  const limit=layers.length-depth;
  const layer=layers[limit-1];
  const svg=$('strata');
  svg.replaceChildren(...shapes.slice(0,limit).map(({points,color},i)=>{
    const poly=document.createElementNS(svgNS,'polygon');
    poly.setAttribute('points',points);
    poly.setAttribute('fill',color);
    poly.setAttribute('stroke',i===limit-1?'#ffe2a4':'#382920');
    poly.setAttribute('stroke-width',i===limit-1?'0.7':'0.35');
    return poly;
  }));
  $('layer').textContent=`Exposed layer ${limit} of ${layers.length} · ${layer.start.toFixed(2)}–${layer.end.toFixed(2)} s`;
  $('dig').disabled=limit<=1;
  $('restore').disabled=depth<=0;
  if($('save-layer'))$('save-layer').disabled=!!buffer&&buffer.numberOfChannels>2;
}
function use(samples,sampleRate,decoded=null){
  const proposed=analyze(samples.subarray(0,sampleRate*LIMIT_SECONDS),sampleRate);
  pcm=samples;pcmRate=sampleRate;buffer=decoded;
  pages=Math.ceil(pcm.length/(pcmRate*LIMIT_SECONDS));
  showPage(0,proposed);
}
function changePage(next){
  if(next<0||next>=pages)return;
  const offset=next*pcmRate*LIMIT_SECONDS;
  try{
    showPage(next,analyze(pcm.subarray(offset,offset+pcmRate*LIMIT_SECONDS),pcmRate,offset));
    status(next===0?'First window exposed.':'Another window exposed.');
  }catch{status('That window could not be read. The current layers were kept.');}
}
function showPage(next,proposed){
  const section=crossSection(proposed);
  stop();
  page=next;layers=proposed;shapes=section;
  depth=0;
  if($('window-tools')){
    $('window-tools').hidden=pages<=1;
    $('older-window').disabled=page===0;
    $('newer-window').disabled=page+1===pages;
    $('window-info').textContent=`Window ${page+1} of ${pages} · ${layers[0].start.toFixed(2)}–${layers.at(-1).end.toFixed(2)} s`;
  }
  draw();
}
function ensureContext(){return ctx??=new AudioContext();}
function defaultDemo(){
  revision++;
  $('audio-file').value='';
  use(demoPcm,rate);
  status('Synthetic specimen. No audio is played until you ask.');
}
$('older-window')?.addEventListener('click',()=>changePage(page-1));
$('newer-window')?.addEventListener('click',()=>changePage(page+1));
$('save-layer')?.addEventListener('click',()=>{
  const pick=layers[layers.length-depth-1];
  try{
    const channels=buffer?Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i)):[pcm];
    const start=Math.round(pick.start*pcmRate),end=Math.round(pick.end*pcmRate);
    const wav=layerWave(channels,pcmRate,start,end),a=document.createElement('a');
    const url=URL.createObjectURL(new Blob([wav],{type:'audio/wav'}));
    a.href=url;a.download=`sound-fossil-${Math.round(pick.start*1000)}-${Math.round(pick.end*1000)}ms.wav`;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    status(`Saved the exposed ${pick.start.toFixed(2)}–${pick.end.toFixed(2)} s as a WAV clip.`);
  }catch{status('Could not save the exposed layer. WAV export supports mono and stereo.');}
});
$('demo').addEventListener('click',defaultDemo);
$('dig').addEventListener('click',()=>{stop();depth++;draw();status('Older layer exposed.');});
$('restore').addEventListener('click',()=>{stop();depth--;draw();status('Newer layer restored.');});
$('listen').addEventListener('click',async ()=>{
  const pick=layers[layers.length-depth-1], stamp=revision;
  const original=buffer;
  try{
    const context=ensureContext();
    await context.resume();
    if(stamp!==revision||pick!==layers[layers.length-depth-1])return;
    stop();
    source=context.createBufferSource();
    if(original)source.buffer=original;
    else{
      source.buffer=context.createBuffer(1,demoPcm.length,rate);
      source.buffer.copyToChannel(demoPcm,0);
    }
    source.connect(context.destination);
    source.start(0,pick.start,pick.end-pick.start);
    status(`Playing ${pick.start.toFixed(2)}–${pick.end.toFixed(2)} s from the original audio.`);
  }catch{status('Audio could not play in this browser.');}
});
$('cast')?.addEventListener('click',()=>document.dispatchEvent(
  new CustomEvent('sound-fossils:cast',{detail:layers.slice(0,layers.length-depth)})
));
$('audio-file').addEventListener('change',async event=>{
  const file=event.currentTarget.files[0], stamp=++revision;
  if(!file)return;
  if(file.size>5_000_000){status('Choose an audio file under 5 MB.');return;}
  try{
    status('Reading the file on this device…');
    const decoded=await ensureContext().decodeAudioData(await file.arrayBuffer());
    if(stamp!==revision)return;
    use(decoded.getChannelData(0),decoded.sampleRate,decoded);
    status(decoded.numberOfChannels>2?'Local specimen ready. WAV export is limited to mono and stereo.':'Local specimen ready. Excavate it to uncover an earlier sound.');
  }catch{if(stamp===revision)status('Could not read that audio file. Try a short WAV or MP3.');}
});
defaultDemo();
