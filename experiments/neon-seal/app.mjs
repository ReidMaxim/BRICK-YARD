import {content,issue,check,alter,poster} from './seal.mjs';
const $=id=>document.getElementById(id);
let key,current,original,shown,revision=0;
const labels={
 untrusted:'Signature valid. The signer has not been independently trusted.',
 trusted:'Signature valid and matches the fingerprint you supplied.',
 invalid:'Signature failed. This packet does not match what was signed.',
 'wrong-key':'Signature valid, but from a different key than the fingerprint you supplied.',
 malformed:'Packet format is invalid.',
 'bad-pin':'Enter an empty fingerprint or 64 hexadecimal characters.',
};
const paintState=(label,mode='')=>{$('state').textContent=label;$('state').dataset.mode=mode;};
function makeVisible(bundle,message){
  $('art').innerHTML=poster(bundle);
  $('shown').textContent=message;
}
function buttons(){
  $('json').disabled=!current;$('svg').disabled=!current;
  $('verify').disabled=!shown;$('tamper').disabled=!shown||shown!==original;
  $('restore').disabled=!original||shown===original;
}
async function inspect(bundle,stamp){
  paintState('Checking this packet…');
  const result=await check(bundle,$('pin').value.trim().toLowerCase());
  if(stamp!==revision)return;
  paintState(labels[result.status],result.status);
  $('fingerprint').textContent=result.pin??'unknown';
}
async function press(){
  const stamp=++revision;
  try{
    if(!key)key=crypto.getRandomValues(new Uint8Array(32));
    const draft=await issue(content($('title').value,$('slogan').value),key);
    if(stamp!==revision)return;
    current=original=shown=draft;
    makeVisible(draft,'Original poster from this tab.');
    buttons();
    await inspect(shown,stamp);
  }catch(error){if(stamp===revision)paintState(error.message,'malformed');}
}
function download(name,data,type){
  const href=URL.createObjectURL(new Blob([data],{type}));
  const a=document.createElement('a');a.href=href;a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(href),30000);
}
$('issue').addEventListener('click',press);
for(const field of ['title','slogan'])$(field).addEventListener('input',()=>{revision++;current=null;buttons();});
$('svg').addEventListener('click',()=>download('neon-seal-poster.svg',poster(current),'image/svg+xml'));
$('json').addEventListener('click',()=>download('neon-seal-packet.json',JSON.stringify(current,null,2)+'\n','application/json'));
$('pin').addEventListener('input',()=>{revision++;paintState('Fingerprint edited. Verify the packet again.');});
$('verify').addEventListener('click',()=>inspect(shown,++revision));
$('tamper').addEventListener('click',async ()=>{
  const stamp=++revision;
  shown=alter(original);
  buttons();
  makeVisible(shown,'Altered preview. The original signed packet has not changed.');
  await inspect(shown,stamp);
});
$('restore').addEventListener('click',async ()=>{
  shown=original;
  buttons();
  makeVisible(shown,'Restored the original signed packet.');
  await inspect(shown,++revision);
});
$('load').addEventListener('change',async event=>{
  const file=event.currentTarget.files[0],stamp=++revision;
  if(!file)return;
  try{
    if(file.size>16000)throw new TypeError('Choose a packet under 16 kB.');
    const next=JSON.parse(await file.text());
    if(stamp!==revision)return;
    const verdict=await check(next);
    if(stamp!==revision)return;
    if(verdict.status!=='untrusted')throw new TypeError(labels[verdict.status]??'Packet was rejected.');
    original=shown=next;
    current=null;
    makeVisible(next,'Rebuilt from the imported packet. External SVGs are not trusted.');
    buttons();
    await inspect(next,stamp);
  }catch(error){if(stamp===revision)paintState(error.message,'malformed');}
});
press();
