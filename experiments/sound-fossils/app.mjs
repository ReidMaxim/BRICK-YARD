const $ = id=>document.getElementById(id);
const svgNS='http://www.w3.org/2000/svg';
let layers, shapes, depth=0, buffer=null, ctx, source, revision=0;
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
}
function use(samples,sampleRate,decoded=null){
  const proposed=analyze(samples,sampleRate);
  stop();
  layers=proposed;
  shapes=crossSection(proposed);
  buffer=decoded;
  depth=0;
  draw();
}
function ensureContext(){return ctx??=new AudioContext();}
function defaultDemo(){
  revision++;
  $('audio-file').value='';
  use(demoPcm,rate);
  status('Synthetic specimen. No audio is played until you ask.');
}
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
    status('Local specimen ready. Excavate it to uncover an earlier sound.');
  }catch{if(stamp===revision)status('Could not read that audio file. Try a short WAV or MP3.');}
});
defaultDemo();
