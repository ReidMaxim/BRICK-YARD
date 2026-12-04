import {PDFDocument,StandardFonts,rgb} from 'pdf-lib';
import gifenc from 'gifenc';
import {PNG} from 'pngjs';

const {GIFEncoder}=gifenc;
export const W=40,H=32,N=6,PITCH=1.8,X=90,Y=200;
const DARK=[7,13,22], PAPER=[230,237,224], GREEN=[52,162,142], GOLD=[238,117,65];
export const PALETTE=[DARK,PAPER,GREEN,GOLD];

export function demo(){
  const positions=Array.from({length:N},(_,i)=>2*Math.PI*i/N);
  return positions.map((ang,i)=>{
    const sx=20+10*Math.cos(ang),sy=16+8*Math.sin(ang);
    const heading=ang+Math.PI/2,c=Math.cos(heading),s=Math.sin(heading);
    return Uint8Array.from({length:W*H},(_,k)=>{
      const x=k%W,y=Math.floor(k/W),dx=x-sx,dy=y-sy;
      const u=dx*c+dy*s,v=-dx*s+dy*c;
      const body=(u/5)**2+(v/2.8)**2<1;
      const tail=u<-4&&u>-9&&Math.abs(v-.5*Math.sin(i))<(-u-4)*.64;
      const eye=Math.hypot(u-2.7,v+1)<.7;
      const trail= [1,2,3].some((n)=>Math.hypot(x-(20+10*Math.cos(ang-n*.3)),y-(16+8*Math.sin(ang-n*.3)))<.65);
      if(eye)return 0;
      if(body)return ((u+5)%4<1.9)?3:1;
      if(tail)return 3;
      if(trail||Math.abs(Math.hypot((x-20)*.8,y-16)-12)<.33)return 2;
      return 0;
    });
  });
}

export function imageFrame(bytes){
  if(!Buffer.isBuffer(bytes)||bytes.length<33||bytes.length>500000||
    bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||bytes.toString('ascii',12,16)!=='IHDR'||
    bytes.readUInt32BE(16)!==W||bytes.readUInt32BE(20)!==H)
    throw new TypeError(`Use a ${W} × ${H} PNG under 500 kB.`);
  const img=PNG.sync.read(bytes);
  return Uint8Array.from({length:W*H},(_,i)=>{
    const [r,g,b,a]=img.data.subarray(i*4,i*4+4);
    const c=[r,g,b].map((v,j)=>DARK[j]+(v-DARK[j])*a/255);
    const d=p=>p.reduce((sum,v,j)=>sum+(c[j]-v)**2,0);
    return PALETTE.reduce((best,p,j)=>d(p)<d(PALETTE[best])?j:best,0);
  });
}

export function interlace(frames){
  if(!Array.isArray(frames)||frames.length!==N||frames.some(f=>!(f instanceof Uint8Array)||f.length!==W*H||f.some(v=>v>=PALETTE.length)))
    throw new TypeError('Expected six frames at the postcard dimensions.');
  const strip=new Uint8Array(W*H*N);
  for(let i=0;i<W*H;i++)for(let f=0;f<N;f++)strip[i*N+f]=frames[f][i];
  return strip;
}

export function recover(strip,phase){
  if(!Number.isInteger(phase)||phase<0||phase>=N||strip.length!==W*H*N)throw new RangeError('Invalid phase or strip.');
  return Uint8Array.from({length:W*H},(_,i)=>strip[i*N+phase]);
}

export function animation(strip){
  const zoom=5, gif=GIFEncoder(), w=W*zoom,h=H*zoom;
  for(let phase=0;phase<N;phase++){
    const frame=recover(strip,phase);
    const pixels=Uint8Array.from({length:w*h},(_,j)=>frame[Math.floor(j/(w*zoom))*W+Math.floor((j%w)/zoom)]);
    gif.writeFrame(pixels,w,h,{palette:PALETTE,delay:145,repeat:0});
  }
  gif.finish();
  return gif.bytes();
}

// Physical x coordinates in stripe-width units, including both edge guards.
export function maskBars(){
  return Array.from({length:W+2},(_,i)=>({x:(i-1)*N+1,width:N-1}));
}
export async function printDeck(strip){
  const deck=await PDFDocument.create();
  const ink=rgb(0,0,0),font=await deck.embedFont(StandardFonts.Helvetica), heavy=await deck.embedFont(StandardFonts.TimesRomanBold);
  const sheetW=612,sheetH=792, span=W*N*PITCH, artH=H*N*PITCH, top=Y+artH;
  const unit=72/25.4, paints=PALETTE.map(c=>rgb(...c.map(n=>n/255)));
  for(let i=0;i<2;i++){
    const p=deck.addPage([sheetW,sheetH]);
    const text=(s,x,y,size=11,f=font)=>p.drawText(s,{x,y,size,font:f,color:ink});
    const line=(a,b,c,d)=>p.drawLine({start:{x:a,y:b},end:{x:c,y:d},thickness:.6,color:ink});
    text('LOOP LANTERN / PAPER ANIMATION PRESS',55,744,12);
    text(i===0?'1 / Motion plate':'2 / Sliding mask',54,687,40,heavy);
    text(i===0?'Print this page on opaque white paper.':'Print this page on printer-compatible clear transparency.',55,655);
    text('Use 100% / actual size. The calibration ruler below should measure 50 mm.',55,633);
    text('Keep both sheets upright. Match their top guides, then slide the mask horizontally.',55,611);
    line(55,121,55+50*unit,121);line(55,116,55,126);line(55+50*unit,116,55+50*unit,126);
    text('50 mm',55,101,10);
    for(const y of [Y,top]){line(X-32,y,X-18,y);line(X+span+18,y,X+span+32,y);}
    for(let phase=0;phase<N;phase++)line(X+phase*PITCH,top+8,X+phase*PITCH,top+(phase===0?22:14));
    if(i===0){
      for(let y=0;y<H;y++)for(let j=0;j<W*N;){
        const start=j,color=strip[y*W*N+j++];
        while(j<W*N&&strip[y*W*N+j]===color)j++;
        p.drawRectangle({x:X+start*PITCH,y:Y+(H-1-y)*N*PITCH,width:(j-start)*PITCH,height:N*PITCH,color:paints[color]});
      }
    }else{
      for(const bar of maskBars())p.drawRectangle({x:X+bar.x*PITCH,y:Y,width:bar.width*PITCH,height:artH,color:ink});
    }
  }
  deck.setTitle('Loop Lantern - barrier-grid postcard');
  return deck.save();
}
