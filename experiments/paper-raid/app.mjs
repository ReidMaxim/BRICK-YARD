import {scan} from './scan.mjs';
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
  for(const id of ['files','sample','clear'])$(id).disabled=flag;
  deck();
}
async function add(files,fromSample=false){
  if(!files.length||scanning)return;
  if(files.length>5){$('scan-note').textContent='Choose no more than five images.';return;}
  busy(true);$('scan-note').textContent=`Reading ${files.length} local image${files.length===1?'':'s'}…`;
  try{
    const next=fromSample?new Map():new Map(cards), chosen=fromSample?new Set():new Set(selected);
    let duplicates=0;
    for(const file of files){
      const f=await scan(file), first=next.values().next().value, old=next.get(f.index);
      if(first&&!sameSet(first,f))throw Error('Those cards come from different pictures. Clear the deck to start a different set.');
      if(old){
        if(old.data.some((v,i)=>v!==f.data[i]))throw Error('Conflicting copies of the same card.');
        duplicates++;
      }
      next.set(f.index,f);chosen.add(f.index);
    }
    cards=next;selected=chosen;
    $('scan-note').textContent=duplicates?`${duplicates} duplicate${duplicates===1?'':'s'} contained no new fragment.`:
      `Read ${files.length} QR code${files.length===1?'':'s'} locally.`;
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
$('clear').onclick=()=>{cards=new Map();selected=new Set();$('scan-note').textContent='';deck();render();};
$('save').onclick=()=>{if(recovered)save(pbm(recovered),'paper-raid-recovered.pbm','image/x-portable-bitmap');};
$('png').onclick=()=>{if(recovered)$('preview').toBlob(blob=>save(blob,'paper-raid-recovered.png','image/png'),'image/png');};
deck();render();
