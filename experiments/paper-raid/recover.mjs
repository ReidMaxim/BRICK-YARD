// Decoder for the two parity syndromes of ReedSolo RS(5,3), fcr=0, primitive 0x11d.
export function mul(a,b){
  let r=0;
  while(b){if(b&1)r^=a;b>>=1;a<<=1;if(a&256)a^=0x11d;}
  return r;
}
function inv(a){
  if(!a)throw Error('Invalid erasure positions.');
  let r=1;
  for(let n=254;n;n>>=1,a=mul(a,a))if(n&1)r=mul(r,a);
  return r;
}
export function parse(label){
  const pattern=/^PR1\/(\d{1,2})\/(\d{1,2})\/([0-9a-f]{64})\/([0-4])\/([0-9a-f]{2,342})$/;
  const m=pattern.exec(label);
  if(!m||m[0]!==label)throw Error('Not a Paper RAID card.');
  const [,w,h,digest,id,body]=m,width=Number(w),height=Number(h),index=Number(id);
  if(width<8||width>64||width%8||height<1||height>64||body.length!==2*Math.ceil(width*height/24))
    throw Error('Card dimensions or fragment length are invalid.');
  return {width,height,digest,index,data:Uint8Array.from(body.match(/../g),b=>parseInt(b,16))};
}
export function sameSet(a,b){return a.width===b.width&&a.height===b.height&&a.digest===b.digest;}
const weights=[16,8,4,2,1];
function syndromes(symbols){
  return symbols.reduce(([sum,mix],v,i)=>[sum^v,mix^mul(v,weights[i])],[0,0]);
}
function fill(row,missing){
  const [s,t]=syndromes(row);
  if(missing.length===1)row[missing[0]]=s;
  else if(missing.length===2){
    const [a,b]=missing;
    row[a]=mul(t^mul(weights[b],s),inv(weights[a]^weights[b]));
    row[b]=row[a]^s;
  }
}
async function hash(raw){
  if(!globalThis.crypto?.subtle)throw Error('This browser cannot verify SHA-256 for local files.');
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)));
}
const hex=bytes=>Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('');
export async function encode(width,height,raw){
  if(!Number.isInteger(width)||width<8||width>64||width%8||
     !Number.isInteger(height)||height<1||height>64||raw.length!==width*height/8)
    throw Error('Invalid one-bit picture dimensions.');
  const digest=await hash(raw);
  const length=Math.ceil(raw.length/3);
  const fragments=weights.map(()=>new Uint8Array(length));
  for(let k=0;k<length;k++){
    const row=Uint8Array.of(raw[3*k]??0,raw[3*k+1]??0,raw[3*k+2]??0,0,0);
    fill(row,[3,4]);row.forEach((value,i)=>{fragments[i][k]=value;});
  }
  return fragments.map((bytes,i)=>`PR1/${width}/${height}/${digest}/${i}/${hex(bytes)}`);
}
export async function reconstruct(frags){
  if(frags.length<3||frags.length>5)throw Error('Select three to five distinct cards.');
  const first=frags[0],seen=new Map(frags.map(f=>[f.index,f]));
  if(seen.size!==frags.length)throw Error('Duplicate cards do not add information.');
  if(frags.some(f=>!sameSet(first,f)))throw Error('Those cards come from different pictures.');
  const missing=weights.map((_,i)=>i).filter(i=>!seen.has(i));
  const buffer=new Uint8Array(first.data.length*3);
  for(let y=0;y<first.data.length;y++){
    const row=Uint8Array.from(weights,(_,i)=>seen.get(i)?.data[y]??0);
    fill(row,missing);
    if(syndromes(row).some(Boolean))throw Error('These cards disagree.');
    buffer.set(row.subarray(0,3),y*3);
  }
  const {width,height}=first,length=width*height/8,raw=buffer.subarray(0,length);
  if(buffer.subarray(length).some(Boolean))throw Error('Invalid fragment padding.');
  const digest=await hash(raw);
  if(digest!==first.digest)throw Error('The reconstructed image failed its SHA-256 check.');
  return {width,height,raw,digest};
}
export function pbm({width,height,raw}){
  const header=new TextEncoder().encode(`P4\n${width} ${height}\n`), output=new Uint8Array(header.length+raw.length);
  output.set(header);output.set(raw,header.length);return output;
}
