import {getPublicKeyAsync,signAsync,verifyAsync} from '@noble/ed25519';
import {sha256} from '@noble/hashes/sha2.js';

export const FORMAT='brick-yard/neon-seal@1';
const encoder=new TextEncoder();
const toHex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const fromHex=s=>Uint8Array.from(s.match(/../g),b=>parseInt(b,16));
const hex=(s,n)=>typeof s==='string'&&s.length===n&&/^[0-9a-f]+$/.test(s);
const clone=(value)=>JSON.parse(JSON.stringify(value));

function line(x,max){
  if(typeof x!=='string'||!x||[...x].length>max||/[\x00-\x1f\x7f\u2028\u2029\u202a-\u202e\u2066-\u2069\uD800-\uDFFF]/u.test(x))
    throw new TypeError(`Use a single line of 1–${max} characters without control codes.`);
  return x;
}

export function content(title,slogan){
  return {title:line(title,30),slogan:line(slogan,72)};
}

const bytes=(payload,publicKey)=>encoder.encode(JSON.stringify([FORMAT,publicKey,payload.title,payload.slogan]));
export const fingerprint=publicKey=>{
  if(!hex(publicKey,64))throw new TypeError('Expected a lowercase Ed25519 public key.');
  return toHex(sha256(fromHex(publicKey)));
};

export async function issue(raw,key){
  const payload=content(raw?.title,raw?.slogan), publicKey=toHex(await getPublicKeyAsync(key));
  const signature=toHex(await signAsync(bytes(payload,publicKey),key));
  return {format:FORMAT,payload,publicKey,signature};
}

export async function check(bundle,expected=''){
  if(expected!==''&&!hex(expected,64))return {status:'bad-pin'};
  try{
    if(!bundle||bundle.format!==FORMAT||!hex(bundle.publicKey,64)||!hex(bundle.signature,128)||
      Object.keys(bundle).length!==4||Object.keys(bundle.payload??{}).length!==2)
      return {status:'malformed'};
    const payload=content(bundle.payload.title,bundle.payload.slogan);
    const pin=fingerprint(bundle.publicKey);
    const ok=await verifyAsync(fromHex(bundle.signature),bytes(payload,bundle.publicKey),fromHex(bundle.publicKey),{zip215:false});
    return {status:!ok?'invalid':!expected?'untrusted':pin===expected?'trusted':'wrong-key',pin};
  }catch{return {status:'malformed'};}
}

export function alter(bundle){
  const alt=clone(bundle);
  alt.payload.title=alt.payload.title==='THE SIGNAL WAS LOST'?'THE SIGNAL IS LIVE':'THE SIGNAL WAS LOST';
  return alt;
}

const esc=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));

export function poster(bundle){
  const payload=content(bundle.payload.title,bundle.payload.slogan);
  const pin=fingerprint(bundle.publicKey);
  const hash=sha256(bytes(payload,bundle.publicKey));
  const palette=['#59ffce','#f5ff68','#ff83c7','#83ddff'];
  const color=palette[hash[0]%palette.length];
  const rings=[];
  for(let i=0;i<24;i++){
    const x=72+(i%6)*89,y=153+Math.floor(i/6)*80,b=hash[i+1];
    const shape=b%3===0?`M ${x-22} ${y} h44 m-22 -22 v44`:
      b%3===1?`M ${x} ${y-24} l24 24 -24 24 -24 -24 z`:`M ${x-24} ${y+24} v-48 h48`;
    rings.push(`<path d="${shape}" stroke="${color}" opacity="${0.36+(b%6)*.105}" stroke-width="${1+b%5}" fill="none"/>`);
  }
  const codes=Array.from(hash.subarray(0,24),(v,i)=>`<rect x="${36+i*22}" y="${613-v%29}" width="14" height="${9+v%29}" fill="${color}" opacity=".78"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 592 710" role="img" aria-label="Neon zine poster">
  <rect width="592" height="710" fill="#121523"/><path d="M22 22h548v666H22zM22 102h548M22 466h548M22 660h548" fill="none" stroke="#68868c" stroke-dasharray="3 5"/>
  <text x="36" y="61" fill="${color}" font-family="monospace" font-size="20" font-weight="bold">NEON SEAL / STREET PRESS</text>
  <text x="36" y="86" fill="#cdd5df" font-family="monospace" font-size="13">ARTWORK GENERATED FROM SIGNED DATA</text>
  ${rings.join('')}${codes}
  <text x="36" y="516" textLength="${Math.min(518,[...payload.title].length*27)}" lengthAdjust="spacingAndGlyphs" fill="#f8f4e6" font-family="sans-serif" font-size="44" font-weight="bold">${esc(payload.title)}</text>
  <text x="37" y="554" textLength="${Math.min(518,[...payload.slogan].length*10)}" lengthAdjust="spacingAndGlyphs" fill="#ded8e9" font-family="monospace" font-size="17">${esc(payload.slogan)}</text>
  <text x="36" y="647" fill="#ded8e9" font-family="monospace" font-size="14">SIGNER KEY / ${pin.slice(0,24).toUpperCase()}</text></svg>`;
}
