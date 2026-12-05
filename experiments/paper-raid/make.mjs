import qrcode from 'qrcode-generator';
import {encode} from './recover.mjs';
import {printDeck} from './print.mjs';
import {readImage} from './scan.mjs';

function canvas(width,height){
  const c=document.createElement('canvas');c.width=width;c.height=height;return c;
}
export async function fitPicture(blob){
  const bitmap=await readImage(blob);
  try{
    const width=64,height=64, c=canvas(width,height),ctx=c.getContext('2d');
    const scale=Math.min(width/bitmap.width,height/bitmap.height);
    ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);
    const w=bitmap.width*scale,h=bitmap.height*scale;
    ctx.drawImage(bitmap,(width-w)/2,(height-h)/2,w,h);
    const {data}=ctx.getImageData(0,0,width,height);
    return Float32Array.from({length:width*height},(_,i)=>.2126*data[i*4]+.7152*data[i*4+1]+.0722*data[i*4+2]);
  }finally{bitmap.close();}
}
export function quantize(luma,cutoff,c){
  const {width,height}=c,raw=new Uint8Array(width*height/8),ctx=c.getContext('2d'),img=ctx.createImageData(width,height);
  for(let i=0;i<luma.length;i++){
    const black=luma[i]<cutoff,v=black?0:255;
    if(black)raw[i>>3]|=128>>(i&7);
    img.data.set([v,v,v,255],i*4);
  }
  ctx.putImageData(img,0,0);return {width,height,raw};
}
function symbol(label){
  const qr=qrcode(0,'M');qr.addData(label,'Byte');qr.make();return qr;
}
function drawCard(qr,index){
  const W=720,H=790,c=canvas(W,H),ctx=c.getContext('2d'),n=qr.getModuleCount();
  const scale=Math.floor(620/(n+8)),x=Math.floor((W-n*scale)/2),y=100+4*scale;
  ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='#000';ctx.font='bold 34px monospace';ctx.fillText('PAPER RAID',35,55);
  ctx.font='24px monospace';ctx.fillText(`CARD ${index+1}/5 · ${index<3?'DATA':'PARITY'}`,35,91);
  for(let row=0;row<n;row++)for(let col=0;col<n;col++)
    if(qr.isDark(row,col))ctx.fillRect(x+col*scale,y+row*scale,scale,scale);
  ctx.strokeStyle='#404040';ctx.strokeRect(4.5,4.5,W-9,H-9);
  ctx.fillText('ANY THREE RESTORE THE PICTURE',35,H-28);
  return c;
}
export async function makeDeck({width,height,raw}){
  const codes=(await encode(width,height,raw)).map(symbol),cards=codes.map(drawCard);
  const sheet=canvas(1600,2530),ctx=sheet.getContext('2d');
  ctx.fillStyle='#fff';ctx.fillRect(0,0,sheet.width,sheet.height);
  ctx.fillStyle='#000';ctx.font='bold 40px monospace';ctx.fillText('PAPER RAID / CUT OUT FIVE CARDS',48,59);
  cards.forEach((card,i)=>ctx.drawImage(card,48+i%2*768,90+Math.floor(i/2)*806));
  return {cards,sheet,pdf:await printDeck(codes)};
}
