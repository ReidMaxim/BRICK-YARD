import {maxBytes,reconcile,sample,compare,specimenPair} from './png.mjs';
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

let compareVersion=0,comparison,compareUrls=[];
async function compareRun(pair){
  const request=++compareVersion;
  comparison=null;
  compareUrls.forEach(url=>URL.revokeObjectURL(url));
  compareUrls=[];
  for(const id of ['compare-a','compare-b'])$(id).removeAttribute('src');
  $('compare-result').hidden=true;
  $('compare-status').textContent='Comparing local PNG bytes…';
  try{
    const buffers=await pair;
    if(request!==compareVersion)return;
    if(!buffers){$('compare-status').textContent='Choose both PNGs to compare.';return;}
    const r=await compare(...buffers);
    if(request!==compareVersion)return;
    const {map,gridWidth:w,gridHeight:h,...counts}=r;
    comparison=counts;
    compareUrls=buffers.map(bytes=>URL.createObjectURL(new Blob([bytes],{type:'image/png'})));
    $('compare-a').src=compareUrls[0];$('compare-b').src=compareUrls[1];
    $('compare-status').textContent=r.identicalFile?'These files are byte-for-byte identical.': 'These files differ at the byte level.';
    const rows=[
      map===null?`Different sizes (${r.leftSize.join(' × ')} vs ${r.rightSize.join(' × ')}). No pixel-by-pixel comparison.`:
        `${r.visibleChanged.toLocaleString()} changes where either pixel is visible · ${r.hiddenOnlyChanged.toLocaleString()} changes only under zero alpha.`,
      `Changed extra packet types: ${r.changedAncillaryTypes.join(', ')||'none detected'}.`,
      `Compressed image stream: ${r.imageStreamChanged?'different':'identical'}. ${r.colorModeChanged?'RGB/RGBA storage differs.':''}`,
      r.renderingHintsChanged.length?`Rendering-related packets differ (${r.renderingHintsChanged.join(', ')}); sample equality does not guarantee the same appearance.`:
        'Sample counts do not certify rendered appearance, provenance or privacy.'
    ];
    $('compare-counts').replaceChildren(...rows.map(str=>{const li=document.createElement('li');li.textContent=str;return li;}));
    const canvas=$('compare-map'),showMap=!!(map&&(r.visibleChanged||r.hiddenOnlyChanged));
    canvas.hidden=$('compare-legend').hidden=!showMap;
    if(showMap){
      canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d'),img=ctx.createImageData(w,h);
      const colors=[[20,32,42,255],[147,226,214,255],[253,185,141,255],[246,245,234,255]];
      map.forEach((v,i)=>img.data.set(colors[v],4*i));ctx.putImageData(img,0,0);
    }
    $('compare-result').hidden=false;
  }catch(error){if(request===compareVersion)$('compare-status').textContent=error.message;}
}
function compareFiles(){
  const a=$('left').files[0],b=$('right').files[0];
  compareRun(a&&b?Promise.all([data(a),data(b)]):null);
}
$('left').onchange=$('right').onchange=compareFiles;
$('twins').onclick=()=>{$('left').value='';$('right').value='';compareRun(specimenPair());};
$('compare-save').onclick=()=>{
  if(comparison)download(JSON.stringify({schema:'brick-yard/ghost-margin-comparison-v1',...comparison},null,2),
    'ghost-margin-comparison.json','application/json');
};
