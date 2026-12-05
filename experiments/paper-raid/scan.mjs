import jsQR from 'jsqr';
import {parse} from './recover.mjs';

function dimensions(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  if(bytes.length>=24&&view.getUint32(0)===0x89504e47&&view.getUint32(4)===0x0d0a1a0a&&view.getUint32(12)===0x49484452)
    return [view.getUint32(16),view.getUint32(20),'image/png'];
  if(bytes.length>4&&view.getUint16(0)===0xffd8){
    // JPEG SOF contains image dimensions before the compressed scan.
    for(let at=2;at+4<=bytes.length;){
      if(bytes[at++]!==255)break;
      while(bytes[at]===255)at++;
      const m=bytes[at++];
      if(m===0xda||m===0xd9||at+2>bytes.length)break;
      const len=view.getUint16(at);
      if(len<2||at+len>bytes.length)break;
      if([0xc0,0xc1,0xc2].includes(m)&&len>=8)
        return [view.getUint16(at+5),view.getUint16(at+3),'image/jpeg'];
      at+=len;
    }
  }
  throw Error('Choose a PNG or JPEG image.');
}
export async function readImage(blob){
  if(blob.size>8_000_000)throw Error('Each image must be under 8 MB.');
  const bytes=new Uint8Array(await blob.arrayBuffer()),[w,h,mime]=dimensions(bytes);
  if(!w||!h||w*h>16_000_000)throw Error('Each image must be at most 16 megapixels.');
  return createImageBitmap(new Blob([bytes],{type:mime}));
}
// Decode one crop without resizing the rest of a large sheet.
function hitCrop(bitmap,x,y,w,h,limit,options){
  const factor=Math.min(1,limit/Math.max(w,h)),canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(w*factor));
  canvas.height=Math.max(1,Math.round(h*factor));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.drawImage(bitmap,x,y,w,h,0,0,canvas.width,canvas.height);
  const frame=ctx.getImageData(0,0,canvas.width,canvas.height);
  return jsQR(frame.data,frame.width,frame.height,options);
}

export async function scan(blob){
  const bitmap=await readImage(blob);
  try{
    const hit=hitCrop(bitmap,0,0,bitmap.width,bitmap.height,1600,{inversionAttempts:'attemptBoth'});
    if(!hit)throw Error('No readable card. Crop the photo to one whole QR code, including its border.');
    return parse(hit.data);
  }finally{bitmap.close();}
}

export async function scanSheet(blob){
  const bitmap=await readImage(blob);
  try{
    const {width:w,height:h}=bitmap,ratio=w/h;
    if(ratio<.50||ratio>.90)throw Error('Use an upright Paper RAID sheet image with all page edges visible.');
    const bounds=[0,.345,.669,1].map(n=>Math.round(n*h)), split=Math.round(w/2), hits=[];
    // The two shipped sheet layouts both keep these five code neighborhoods.
    // Skip the lower-right print instructions, not an arbitrary sixth QR.
    for(let i=0;i<5;i++){
      const col=i%2,row=Math.floor(i/2),x=col?split:0,y=bounds[row];
      const hit=hitCrop(bitmap,x,y,col?w-split:split,bounds[row+1]-y,1060,{inversionAttempts:'dontInvert'});
      if(hit)hits.push(parse(hit.data));
    }
    if(!hits.length)throw Error('No readable cards in this sheet. Crop to one whole QR and open it as a card photo.');
    return hits;
  }finally{bitmap.close();}
}
