import {fitPicture,quantize,makeDeck} from './make.mjs';
import {scan,scanSheet} from './scan.mjs';
import {sameSet,reconstruct,pbm} from './recover.mjs';
const $=id=>document.getElementById(id);
let cards=new Map(), selected=new Set(), recovered, revision=0, scanning=false;

function deck(){
  $('deck').replaceChildren(...Array.from({length:5},(_,i)=>{
    const label=document.createElement('label'),input=document.createElement('input'),id=document.createElement('span'),role=document.createElement('small');
    label.className='shard'+(cards.has(i)?'':' missing');
    input.type='checkbox';input.id=`card-${i+1}`;input.disabled=scanning||!cards.has(i);input.checked=selected.has(i);
    input.onchange=()=>{if(input.checked)selected.add(i);else selected.delete(i);render();};
    id.textContent=`Card ${i+1}`;role.textContent=cards.has(i)?(i<3?'data':'parity'):'not loaded';
    label.append(input,id,role);return label;
  }));
}
function status(note,error=false){
  $('status').textContent=note;$('status').classList.toggle('error',error);
}
async function render(){
  const rev=++revision;
  recovered=undefined;
  $('preview').hidden=true;$('empty').hidden=false;$('save').disabled=$('png').disabled=true;
  const frags=Array.from(selected,i=>cards.get(i));
  if(frags.length<3){
    status(`${frags.length} of 5 selected. Need ${3-frags.length} more distinct card${frags.length===2?'':'s'}.`);
    return;
  }
  status(`Recovering from ${frags.length} cards…`);
  try{
    const result=await reconstruct(frags);
    if(rev!==revision)return;
    const canvas=$('preview'),{width,height,raw}=result;
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d'),img=ctx.createImageData(width,height);
    for(let i=0;i<width*height;i++){
      const c=(raw[i>>3]&(128>>(i&7)))?0:255;
      img.data.set([c,c,c,255],i*4);
    }
    ctx.putImageData(img,0,0);
    recovered=result;$('preview').hidden=false;$('empty').hidden=true;
    $('save').disabled=$('png').disabled=false;
    status(`Verified from ${frags.length} of 5 cards. ${width} × ${height} exact pixels. SHA-256 matches.`);
  }catch(e){if(rev===revision)status(e.message,true);}
}
function busy(flag){
  scanning=flag;
  for(const id of ['files','sheet-image','sample','clear'])$(id).disabled=flag;
  deck();
}
async function add(files,fromSample=false,wholeSheet=false){
  if(!files.length||scanning)return;
  if(files.length>5){$('scan-note').textContent='Choose no more than five images.';return;}
  busy(true);$('scan-note').textContent=wholeSheet?'Reading an upright sheet locally…':`Reading ${files.length} local image${files.length===1?'':'s'}…`;
  try{
    const next=fromSample?new Map():new Map(cards), chosen=fromSample?new Set():new Set(selected);
    let duplicates=0;
    const found=wholeSheet?await scanSheet(files[0]):[];
    if(!wholeSheet)for(const file of files)found.push(await scan(file));
    for(const f of found){
      const first=next.values().next().value, old=next.get(f.index);
      if(first&&!sameSet(first,f))throw Error('Those cards come from different pictures. Clear the deck to start a different set.');
      if(old){
        if(old.data.some((v,i)=>v!==f.data[i]))throw Error('Conflicting copies of the same card.');
        duplicates++;
      }
      next.set(f.index,f);chosen.add(f.index);
    }
    cards=next;selected=chosen;
    $('scan-note').textContent=wholeSheet?
      `Read ${found.length} of 5 sheet positions locally.`+(duplicates?` ${duplicates} duplicate${duplicates===1?'':'s'}.`:''):
      duplicates?`${duplicates} duplicate${duplicates===1?'':'s'} contained no new fragment.`:
      `Read ${found.length} QR code${found.length===1?'':'s'} locally.`;
    await render();
  }catch(e){$('scan-note').textContent=e.message;}
  finally{busy(false);}
}
function save(data,name,type){
  if(!data)return;
  const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
}
$('sample').onclick=()=>add(PAPER_RAID_SAMPLES.map(base64=>
  new Blob([Uint8Array.from(atob(base64),c=>c.charCodeAt(0))],{type:'image/png'})),true);
$('files').onchange=event=>{const files=Array.from(event.target.files);event.target.value='';add(files);};
$('sheet-image').onchange=event=>{const file=event.target.files[0];event.target.value='';if(file)add([file],false,true);};
$('clear').onclick=()=>{cards=new Map();selected=new Set();$('scan-note').textContent='';deck();render();};
$('save').onclick=()=>{if(recovered)save(pbm(recovered),'paper-raid-recovered.pbm','image/x-portable-bitmap');};
$('png').onclick=()=>{if(recovered)$('preview').toBlob(blob=>save(blob,'paper-raid-recovered.png','image/png'),'image/png');};
deck();render();

let picture,luma,created,artRevision=0;
const asPng=c=>new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('PNG export failed.')),'image/png'));
function setCreated(value){
  created=value;
  $('try-own').disabled=$('sheet').disabled=$('pdf').disabled=!value;
  $('own-cards').replaceChildren(...(value?.cards.map((blob,i)=>{
    const b=document.createElement('button');b.type='button';b.textContent=`Card ${i+1} PNG`;
    b.onclick=()=>save(blob,`paper-raid-card-${i+1}.png`);return b;
  })??[]));
}
function updateArt(){
  artRevision++;
  setCreated(undefined);
  if(luma)picture=quantize(luma,Number($('cutoff').value),$('source-preview'));
}
$('art').onchange=async event=>{
  const file=event.target.files[0];event.target.value='';
  if(!file)return;
  let rev=++artRevision;
  picture=luma=undefined;setCreated(undefined);
  $('art-controls').hidden=true;$('art-note').textContent='Opening your image locally…';
  try{
    const result=await fitPicture(file);
    if(rev!==artRevision)return;
    luma=result;updateArt();$('art-controls').hidden=false;
    $('art-note').textContent='Adjust the threshold, then turn these exact pixels into five cards.';
  }catch(e){if(rev===artRevision)$('art-note').textContent=e.message;}
};
$('cutoff').oninput=()=>{
  updateArt();$('art-note').textContent='Threshold changed. Generate a new set to store these pixels.';
};
$('make').onclick=async()=>{
  if(!picture)return;
  const rev=++artRevision;setCreated(undefined);
  $('art-note').textContent='Writing five QR fragments…';
  try{
    const result=await makeDeck(picture);
    const value={cards:await Promise.all(result.cards.map(asPng)),sheet:await asPng(result.sheet),pdf:result.pdf};
    if(rev!==artRevision)return;
    setCreated(value);
    $('art-note').textContent='Deck ready. Download or test the actual QR cards. Any three can restore this preview.';
  }catch(e){if(rev===artRevision)$('art-note').textContent=e.message;}
};
$('try-own').onclick=()=>{if(created)add(created.cards,true);};
$('sheet').onclick=()=>{if(created)save(created.sheet,'paper-raid-print-sheet.png');};

$('pdf').onclick=()=>{if(created)save(created.pdf,'paper-raid-print-sheet.pdf','application/pdf');};
