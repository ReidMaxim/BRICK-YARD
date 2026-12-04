import {randomInt} from 'node:crypto';
import {PNG} from 'pngjs';
import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';

const MASKS=[3,5,6,9,10,12], PNG_SIGNATURE='89504e470d0a1a0a';
const MAX_SIDE=128;
export const PAGE=[612,792];

export function sourcePng(bytes){
  if(!Buffer.isBuffer(bytes)||bytes.length<33||bytes.length>2_000_000||
    bytes.subarray(0,8).toString('hex')!==PNG_SIGNATURE||bytes.toString('ascii',12,16)!=='IHDR')
    throw new TypeError('Choose a PNG file up to 2 MB.');
  const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
  if(width<1||height<1||width>MAX_SIDE||height>MAX_SIDE)throw new RangeError('PNG must be 1–128 pixels on each side.');
  const png=PNG.sync.read(bytes);
  const bits=new Uint8Array(width*height);
  for(let i=0;i<bits.length;i++){
    const j=i*4,[r,g,b,a]=png.data.subarray(j,j+4);
    const gray=.2126*r+.7152*g+.0722*b;
    bits[i]=255+(gray-255)*a/255<128?1:0;
  }
  return {width,height,bits};
}

export function demoMoon(){
  const width=64,height=48,bits=new Uint8Array(width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const distance=(cx,cy)=>Math.hypot(x-cx,y-cy);
    const moon=distance(27,23)<=18&&distance(34,16)>16.6;
    const star=(cx,cy)=>Math.abs(x-cx)*2+Math.abs(y-cy)<=5||Math.abs(x-cx)+Math.abs(y-cy)*2<=5;
    const orb=distance(49,13)<=1.4||distance(55,26)<=1.1||distance(40,34)<=1.2;
    bits[y*width+x]=Number(moon||star(47,20)||star(55,8)||orb);
  }
  return {width,height,bits};
}

export function split(source,pick=()=>randomInt(MASKS.length)){
  const {width:w,height:h,bits}=source;
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>MAX_SIDE||h>MAX_SIDE||
    !(bits instanceof Uint8Array)||bits.length!==w*h||bits.some(v=>v!==0&&v!==1))
    throw new TypeError('Expected a binary source image.');
  const sheets=[new Uint8Array(w*h*4),new Uint8Array(w*h*4)];
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=y*w+x, a=MASKS[pick()];
    if(a===undefined)throw new RangeError('Invalid tile choice.');
    const b=bits[i]?(a^15):a;
    for(let k=0;k<4;k++){
      const pos=(2*y+(k>>>1))*2*w+2*x+(k&1);
      sheets[0][pos]=(a>>>k)&1;
      sheets[1][pos]=(b>>>k)&1;
    }
  }
  return {width:2*w,height:2*h,sheets};
}

export function preview(pair){
  const {width:w,height:h,sheets:[a,b]}=pair;
  const p=new PNG({width:w*3+16,height:h,fill:true});
  for(let y=0;y<h;y++)for(let x=0;x<p.width;x++){
    const inPanel=x<w?0:x>=w+8&&x<2*w+8?1:x>=2*w+16?2:-1;
    const j=y*w+(inPanel<0?0:x-inPanel*(w+8));
    const u=inPanel===0?a[j]:inPanel===1?b[j]:inPanel===2?a[j]|b[j]:0;
    const tone=inPanel<0?168:u?10:245,i=(y*p.width+x)*4;
    p.data.set([tone,inPanel<0?125:tone,inPanel<0?82:tone,255],i);
  }
  return PNG.sync.write(p);
}

export function layout({width,height}){
  const step=Math.min(3.25,420/width,400/height);
  return {step,x:(PAGE[0]-step*width)/2,y:202+(400-step*height)/2};
}

export async function buildPdf(pair){
  const {width,height,sheets}=pair;
  const doc=await PDFDocument.create();
  const ink=rgb(0,0,0), gray=rgb(.17,.17,.17);
  const serif=await doc.embedFont(StandardFonts.TimesRomanBold);
  const body=await doc.embedFont(StandardFonts.Helvetica);
  doc.setTitle('Moonprint - two-sheet optical puzzle');
  const {step,x,y}=layout(pair);
  const endX=x+width*step,endY=y+height*step;
  for(let n=0;n<2;n++){
    const page=doc.addPage(PAGE);
    const text=(s,px,py,size=11,font=body)=>page.drawText(s,{x:px,y:py,size,font,color:gray});
    const line=(a,b,c,d,w=.75)=>page.drawLine({start:{x:a,y:b},end:{x:c,y:d},thickness:w,color:ink});
    text('MOONPRINT / OPTICAL PUZZLE',55,732,11);
    text(n===0?'Plate A':'Plate B',55,680,40,serif);
    text('Two patterns. One image. Stack the plates to see it.',55,649,13);
    text('Print at 100% on printer-compatible clear transparency.',55,120);
    text('Keep both pages upright and align the four crosses.',55,102);
    text('This bar should measure 50 mm on both pages.',55,74,10);
    line(55,59,55+50*72/25.4,59);line(55,55,55,63);line(55+50*72/25.4,55,55+50*72/25.4,63);
    for(const px of [x-14,endX+14])for(const py of [y-14,endY+14]){
      line(px-6,py,px+6,py);line(px,py-6,px,py+6);
    }
    for(let row=0;row<height;row++){
      for(let col=0;col<width;){
        if(!sheets[n][row*width+col]){col++;continue;}
        const start=col++;
        while(col<width&&sheets[n][row*width+col])col++;
        page.drawRectangle({x:x+start*step,y:y+(height-row-1)*step,width:(col-start)*step,height:step,color:ink});
      }
    }
  }
  return doc.save();
}
