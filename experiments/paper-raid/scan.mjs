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
export async function scan(blob){
  const bitmap=await readImage(blob);
  try{
    const factor=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(bitmap.width*factor));
    canvas.height=Math.max(1,Math.round(bitmap.height*factor));
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const frame=ctx.getImageData(0,0,canvas.width,canvas.height);
    const hit=jsQR(frame.data,frame.width,frame.height,{inversionAttempts:'attemptBoth'});
    if(!hit)throw Error('No readable card. Crop the photo to one whole QR code, including its border.');
    return parse(hit.data);
  }finally{bitmap.close();}
}
