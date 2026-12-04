import {zlibSync} from 'fflate';
import {sha256} from '@noble/hashes/sha2.js';
import {bytesToHex} from '@noble/hashes/utils.js';

const sig=Uint8Array.of(137,80,78,71,13,10,26,10);
export const maxBytes=6_000_000;
const enc=new TextEncoder(), hex=bytes=>bytesToHex(sha256(bytes));
const equal=(a,b)=>a.length===b.length&&a.every((n,i)=>n===b[i]);
const view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength);
const crcTable=Uint32Array.from({length:256},(_,v)=>{
  for(let i=0;i<8;i++)v=v&1?0xedb88320^(v>>>1):v>>>1;
  return v>>>0;
});
function crc(bytes){
  let v=0xffffffff;
  for(const b of bytes)v=crcTable[(v^b)&255]^(v>>>8);
  return (v^0xffffffff)>>>0;
}
const concat=parts=>{
  const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));
  let at=0;for(const p of parts){out.set(p,at);at+=p.length;}return out;
};
export function chunk(name, bytes){
  const out=new Uint8Array(12+bytes.length);
  view(out).setUint32(0,bytes.length);out.set(enc.encode(name),4);out.set(bytes,8);
  view(out).setUint32(out.length-4,crc(out.subarray(4,-4)));
  return out;
}
export const assemble=(...parts)=>concat([sig,...parts]);
export function inspect(bytes){
  if(!(bytes instanceof Uint8Array)||bytes.length>maxBytes||!equal(sig,bytes.subarray(0,8)))
    throw Error('Choose a PNG under 6 MB.');
  const parts=[], idat=[], extras=[];let header=null,afterData=false,end=false;
  const d=view(bytes);
  for(let at=8;at<bytes.length;){
    if(end||parts.length>=1000||at+12>bytes.length)throw Error('Unexpected bytes after IEND or invalid chunk bounds.');
    const len=d.getUint32(at), next=at+12+len;
    if(next>bytes.length)throw Error('Truncated chunk.');
    const kind=String.fromCharCode(...bytes.subarray(at+4,at+8));
    if(!/^[A-Za-z]{2}[A-Z][A-Za-z]$/.test(kind)||crc(bytes.subarray(at+4,next-4))!==d.getUint32(next-4))
      throw Error('Invalid chunk type or CRC.');
    if(!header&&kind!=='IHDR')throw Error('Missing IHDR.');
    const payload=bytes.subarray(at+8,next-4);
    if(kind==='IHDR'){
      if(header||len!==13)throw Error('Invalid PNG header.');
      header=payload;
    }else if(kind==='IDAT'){
      if(afterData)throw Error('Non-consecutive image data.');
      idat.push(payload);
    }else if(kind==='IEND'){
      if(len||!idat.length)throw Error('Invalid PNG end.');
      end=true;
    }else{
      if(idat.length)afterData=true;
      if(['acTL','fcTL','fdAT','tRNS'].includes(kind)||kind[0]===kind[0].toUpperCase())
        throw Error('Only static, non-paletted RGB/RGBA PNGs without tRNS are supported.');
      extras.push({type:kind,payload});
    }
    parts.push({type:kind,bytes:len});
    at=next;
  }
  if(!end||!header)throw Error('Missing IEND.');
  const width=view(header).getUint32(0),height=view(header).getUint32(4);
  const channels=header[9]===2?3:header[9]===6?4:0;
  if(!width||!height||width>6000||height>6000||width*height>4_000_000)
    throw Error('Use at most 4 megapixels and 6,000 pixels per side.');
  if(header[8]!==8||!channels||header.subarray(10).some(Boolean))
    throw Error('Only 8-bit, non-interlaced RGB/RGBA PNGs are supported.');
  return {width,height,channels,header,parts,extras,data:concat(idat)};
}
async function scanlines(png){
  if(typeof DecompressionStream!=='function')throw Error('This browser does not support local PNG decompression.');
  const stride=1+png.width*png.channels;
  const limit=stride*png.height, buf=new Uint8Array(limit);
  const stream=new Blob([png.data]).stream().pipeThrough(new DecompressionStream('deflate'));
  const reader=stream.getReader();let at=0;
  try{
    for(;;){
      const {value,done}=await reader.read();
      if(done)break;
      if(at+value.length>limit){await reader.cancel();throw Error('Image data exceeds its declared dimensions.');}
      buf.set(value,at);at+=value.length;
    }
  }finally{reader.releaseLock();}
  if(at!==limit)throw Error('Image data does not match its declared dimensions.');
  for(let row=0;row<png.height;row++)if(buf[row*stride]>4)throw Error('Unknown scanline filter.');
  return buf;
}
// Decode original bytes before changing any pixel: PNG filters depend on neighbors.
function unfilter(src,width,height,channels){
  const stride=channels*width+1, dst=new Uint8Array(src.length);
  for(let y=0;y<height;y++){
    const start=y*stride, filter=src[start];
    for(let x=1;x<stride;x++){
      const at=start+x, l=x>channels?dst[at-channels]:0, u=y?dst[at-stride]:0, ul=x>channels&&y?dst[at-stride-channels]:0;
      let predict=0;
      if(filter===1)predict=l;
      if(filter===2)predict=u;
      if(filter===3)predict=(l+u)>>1;
      if(filter===4){
        const p=l+u-ul, dl=Math.abs(p-l), du=Math.abs(p-u), dul=Math.abs(p-ul);
        predict=dl<=du&&dl<=dul?l:du<=dul?u:ul;
      }
      dst[at]=src[at]+predict;
    }
  }
  return dst;
}
function hiddenColors(raw,width,height,clear=false){
  let count=0;
  const stride=width*4+1;
  for(let row=0;row<height;row++)for(let p=row*stride+1;p<(row+1)*stride;p+=4){
    if(raw[p+3]===0&&(raw[p]||raw[p+1]||raw[p+2])){
      count++;
      if(clear)raw.fill(0,p,p+3);
    }
  }
  return count;
}
export async function reconcile(input){
  const before=inspect(input);
  let a;
  try{a=await scanlines(before);}catch(e){throw Error('PNG data could not be validated: '+e.message);}
  const encode=scan=>assemble(chunk('IHDR',before.header),chunk('IDAT',zlibSync(scan,{level:6})),chunk('IEND',new Uint8Array()));
  const rebuilt=encode(a);
  const after=inspect(rebuilt), b=await scanlines(after);
  if(!equal(a,b))throw Error('Round trip changed the scanlines.');
  let transparentColors=0, alphaCleared=null;
  if(before.channels===4){
    const raw=unfilter(a,before.width,before.height,4);
    transparentColors=hiddenColors(raw,before.width,before.height);
    if(transparentColors){
      hiddenColors(raw,before.width,before.height,true);
      const candidate=encode(raw);
      // Keep the original format/size contract; do not offer an unverifiable output.
      if(candidate.length<=maxBytes){
        const decoded=await scanlines(inspect(candidate));
        if(!equal(decoded,raw))throw Error('Transparent RGB export failed verification.');
        alphaCleared=candidate;
      }
    }
  }
  return {before:before.parts,after:after.parts,rebuilt,transparentColors,alphaCleared,width:before.width,height:before.height,
    inputBytes:input.length,outputBytes:rebuilt.length,scanlineSha256:hex(a),inputSha256:hex(input),outputSha256:hex(rebuilt)};
}
export function sample(){
  const width=256,height=136;
  const header=new Uint8Array(13);view(header).setUint32(0,width);view(header).setUint32(4,height);
  header[8]=8;header[9]=2;
  const scan=new Uint8Array(height*(width*3+1));
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    let color=[19+Math.floor(y/8),32+Math.floor(y/5),45+Math.floor(y/6)];
    const sun=(x-178)**2+(y-52)**2<35**2;
    if(sun)color=y%6<4?[246,151-Math.floor(y*.45),111]:[173,85,90];
    if(y>67&&y<96&&x%47<31&&y>78-Math.floor(x/11)%20)color=[15,24,35];
    if(y>100&&x<200&&((x+y*5)%43)<17)color=[53,108,113];
    if(y>95&&Math.abs(x-178)<20&&y%7<2)color=[153,103,112];
    scan.set(color,y*(width*3+1)+1+3*x);
  }
  return assemble(chunk('IHDR',header),
    chunk('gAMA',Uint8Array.of(0,0,177,143)),
    chunk('tEXt',enc.encode('Comment\0Synthetic workshop example. No real location or person.')),
    chunk('iTXt',enc.encode('Description\0\0\0\0\0Fictional transit station 04')),
    chunk('IDAT',zlibSync(scan,{level:1})),chunk('IEND',new Uint8Array()));
}

const renderingHints=new Set(['gAMA','cHRM','sRGB','iCCP','cICP','mDCv','cLLi','sBIT','bKGD','pHYs','eXIf','oFFs','sCAL']);
export async function compare(left,right){
  const a=inspect(left),b=inspect(right);
  const [scanA,scanB]=await Promise.all([scanlines(a),scanlines(b)]);
  const extraTypes=[...new Set([...a.extras,...b.extras].map(x=>x.type))].filter(type=>{
    const x=a.extras.filter(e=>e.type===type), y=b.extras.filter(e=>e.type===type);
    return x.length!==y.length||x.some((e,i)=>!equal(e.payload,y[i].payload));
  }).sort();
  const report={identicalFile:equal(left,right),imageStreamChanged:!equal(a.data,b.data),
    leftSize:[a.width,a.height],rightSize:[b.width,b.height],colorModeChanged:a.channels!==b.channels,
    changedAncillaryTypes:extraTypes,renderingHintsChanged:extraTypes.filter(t=>renderingHints.has(t)),
    gridWidth:0,gridHeight:0,map:null,visibleChanged:null,hiddenOnlyChanged:null};
  if(a.width!==b.width||a.height!==b.height)return report;
  const x=unfilter(scanA,a.width,a.height,a.channels), y=unfilter(scanB,b.width,b.height,b.channels);
  const w=Math.min(a.width,96),h=Math.min(a.height,96),map=new Uint8Array(w*h);
  const strideA=a.width*a.channels+1,strideB=b.width*b.channels+1;
  let visible=0,hidden=0;
  for(let row=0;row<a.height;row++)for(let col=0;col<a.width;col++){
    const i=row*strideA+1+col*a.channels, j=row*strideB+1+col*b.channels;
    const alpha=a.channels===4?x[i+3]:255, beta=b.channels===4?y[j+3]:255;
    if(alpha===beta&&x[i]===y[j]&&x[i+1]===y[j+1]&&x[i+2]===y[j+2])continue;
    const k=Math.floor(row*h/a.height)*w+Math.floor(col*w/a.width);
    if(alpha===0&&beta===0){hidden++;map[k]|=1;}
    else{visible++;map[k]|=2;}
  }
  return {...report,gridWidth:w,gridHeight:h,map,visibleChanged:visible,hiddenOnlyChanged:hidden};
}

// Two reproducible specimens with identical visible samples. The second has a
// different comment and a synthetic X under zero alpha in a clear window.
export async function specimenPair(){
  const p=inspect(sample()), source=await scanlines(p);
  const header=p.header.slice();header[9]=6;
  const a=new Uint8Array((p.width*4+1)*p.height),b=a.slice();
  for(let y=0;y<p.height;y++)for(let x=0;x<p.width;x++){
    const i=y*(p.width*3+1)+1+3*x,j=y*(p.width*4+1)+1+4*x;
    if(x>=8&&x<72&&y>=16&&y<80){
      if(Math.abs((x-8)-(y-16))<3||Math.abs((x-8)+(y-16)-63)<3)b.set([121,242,166],j);
    }else{const pixel=[...source.subarray(i,i+3),255];a.set(pixel,j);b.set(pixel,j);}
  }
  return [a,b].map((raw,i)=>assemble(chunk('IHDR',header),chunk('tEXt',enc.encode('Comment\0Fictional specimen '+(i?'B':'A'))),
    chunk('IDAT',zlibSync(raw,{level:i?6:1})),chunk('IEND',new Uint8Array())));
}
