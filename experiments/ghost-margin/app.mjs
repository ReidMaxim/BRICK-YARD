import {maxBytes,reconcile,sample} from './png.mjs';
const $=id=>document.getElementById(id);
let generation=0, result, preview;
const known={IHDR:'header',IDAT:'image bytes',IEND:'end',gAMA:'gamma',tEXt:'text',iTXt:'text',zTXt:'text',eXIf:'Exif',iCCP:'profile',pHYs:'density'};
function show(id,parts){
  $(id).replaceChildren(...parts.map(({type,bytes})=>{
    const li=document.createElement('li'),name=document.createElement('code'),size=document.createElement('small');
    li.className='tile '+(['IHDR','IDAT','IEND'].includes(type)?'pixel':'meta');
    name.textContent=type;size.textContent=(known[type]??'extra')+' · '+bytes.toLocaleString()+' B';
    li.append(name,size);return li;
  }));
}
function data(file){
  return file?.size>maxBytes?Promise.reject(Error('Choose a PNG under 6 MB.')):file?file.arrayBuffer().then(b=>new Uint8Array(b)):sample();
}
async function run(file){
  const version=++generation;
  result=null;
  $('scrub').hidden=true;
  $('save').disabled=$('receipt').disabled=true;
  if(preview)URL.revokeObjectURL(preview);
  $('preview').removeAttribute('src');$('workspace').hidden=true;
  $('status').textContent='Checking local file…';
  try{
    const r=await reconcile(await data(file));
    if(version!==generation)return;
    result=r;
    preview=URL.createObjectURL(new Blob([r.rebuilt],{type:'image/png'}));$('preview').src=preview;
    const removed=r.before.filter(x=>!['IHDR','IDAT','IEND'].includes(x.type)).length;
    show('before',r.before);show('after',r.after);
    $('stamp').textContent='Decoded scanlines match exactly.';
    $('status').textContent=`${file?'Local PNG':'Fictional workshop PNG'} · ${r.width} × ${r.height} px · ${removed} extra chunk${removed===1?'':'s'} removed`;
    $('orig-hash').textContent=r.inputSha256;$('out-hash').textContent=r.outputSha256;$('scan-hash').textContent=r.scanlineSha256;
    $('alpha').textContent=r.transparentColors===0?'No nonzero RGB found under fully transparent pixels.':
      `${r.transparentColors.toLocaleString()} fully transparent pixels still carry RGB. The default rebuild keeps them.`+
      (r.alphaCleared?'':' The alternate export exceeds the supported size.');
    $('scrub').hidden=!r.alphaCleared;
    $('workspace').hidden=false;
    $('save').disabled=$('receipt').disabled=false;
  }catch(error){if(version===generation)$('status').textContent=error.message;}
}
function download(data,name,type){
  const url=URL.createObjectURL(new Blob([data],{type}));const a=document.createElement('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
$('save').onclick=()=>{if(result)download(result.rebuilt,'ghost-margin-rebuilt.png','image/png');};
$('scrub').onclick=()=>{if(result?.alphaCleared)download(result.alphaCleared,'ghost-margin-alpha-cleared.png','image/png');};
$('receipt').onclick=()=>{
  if(!result)return;
  const {rebuilt,alphaCleared,...proof}=result;
  download(JSON.stringify({schema:'brick-yard/ghost-margin-v1',...proof,verification:'Exact filtered scanlines matched after independent decompression. Covers the default rebuild only, not the transparent-RGB export. Visible content, profiling and authenticity are out of scope.'},null,2),'ghost-margin-proof.json','application/json');
};
$('file').onchange=e=>{if(e.target.files[0])run(e.target.files[0]);};
$('example').onclick=()=>{$('file').value='';run();};
run();
