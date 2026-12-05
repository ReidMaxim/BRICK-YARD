import modeling from '@jscad/modeling';
import serializer from '@jscad/stl-serializer';
import FastNoiseLite from 'fastnoise-lite';

const {primitives:{polyhedron},measurements:{measureVolume}}=modeling;
const BASE=3.2, PITCH=6, WIDTH=96, X_COUNT=33;
const byteLengthLimit=5_000_000;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function decodeWav(bytes){
  if(!Buffer.isBuffer(bytes)||bytes.length<44||bytes.length>byteLengthLimit
    ||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE')
    throw new TypeError('Choose a RIFF PCM WAV file under 5 MB.');
  let fmt=null, data=null;
  const stop=bytes.readUInt32LE(4)+8;
  if(stop>bytes.length||stop<44)throw new TypeError('Truncated WAV container.');
  for(let at=12;at+8<=stop;){
    const kind=bytes.toString('ascii',at,at+4), size=bytes.readUInt32LE(at+4), start=at+8;
    if(start+size>stop)throw new TypeError('Truncated WAV chunk.');
    if(kind==='fmt '&&size>=16&&!fmt)fmt=bytes.subarray(start,start+size);
    if(kind==='data'&&!data)data=bytes.subarray(start,start+size);
    at=start+size+(size%2);
  }
  if(!fmt||!data||fmt.readUInt16LE(0)!==1||fmt.readUInt16LE(14)!==16)
    throw new TypeError('Only 16-bit PCM WAV is supported.');
  const channels=fmt.readUInt16LE(2),rate=fmt.readUInt32LE(4),stride=channels*2;
  if(channels<1||channels>2||rate<8000||rate>192000||fmt.readUInt16LE(12)!==stride||data.length<stride||data.length%stride)
    throw new TypeError('Unsupported WAV channel count, rate, or frame size.');
  const count=Math.min(8*rate,data.length/stride);
  return {rate,samples:Float32Array.from({length:count},(_,i)=>data.readInt16LE(i*stride)/32768)};
}

export function shape(layers){
  if(!Array.isArray(layers)||layers.length<1||layers.length>8||
    layers.some(l=>!l||!Number.isFinite(l.rms)||!Number.isFinite(l.brightness)||l.rms<0||l.brightness<0))
    throw new TypeError('Expected one to eight analyzed sound layers.');
  const xs=Array.from({length:X_COUNT},(_,i)=>i*WIDTH/(X_COUNT-1));
  const grid=[],rows=[];
  const push=(y,z)=>{rows.push(y);grid.push(xs.map(z));};
  const noise=new FastNoiseLite(737);
  noise.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
  noise.SetFrequency(.037);
  push(0,()=>BASE);
  for(const [i,layer] of layers.entries()){
    const y=i*PITCH, loud=clamp(layer.rms*6,0,1), light=clamp(layer.brightness/3200,0,1);
    const profile=(x,v)=>BASE+.9+4.1*loud+(1.05+.7*loud)*noise.GetNoise(x*(.72+light),i*16+v);
    push(y+.8,()=>BASE);
    push(y+1.65,x=>Math.max(BASE+.5,profile(x,.0)));
    push(y+4.35,x=>Math.max(BASE+.5,profile(x,1.8)));
    push(y+5.2,()=>BASE);
  }
  push(layers.length*PITCH,()=>BASE);
  return {xs,rows,grid};
}

export function geometry({xs,rows,grid}){
  const nx=xs.length,ny=rows.length,size=nx*ny;
  const points=rows.flatMap((y,j)=>xs.map((x,i)=>[x,y,grid[j][i]]));
  points.push(...points.map(([x,y])=>[x,y,0]));
  const faces=[],quad=(a,b,c,d)=>{faces.push([a,b,c],[a,c,d]);};
  for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
    const a=y*nx+x,b=a+1,d=a+nx,c=d+1;
    quad(a,b,c,d);
    quad(a+size,d+size,c+size,b+size);
  }
  const edge=[];
  for(let x=0;x<nx-1;x++)edge.push(x);
  for(let y=0;y<ny-1;y++)edge.push(y*nx+nx-1);
  for(let x=nx-1;x>0;x--)edge.push((ny-1)*nx+x);
  for(let y=ny-1;y>0;y--)edge.push(y*nx);
  edge.forEach((current,i)=>{
    const next=edge[(i+1)%edge.length];
    quad(next,current,current+size,next+size);
  });
  return polyhedron({points,faces,orientation:'outward'});
}

export function exportStlParts(model){
  const g=geometry(model);
  if(!(measureVolume(g)>0))throw new Error('Expected positive solid volume.');
  return serializer.serialize({binary:true},g);
}

export function exportStl(model){
  return Buffer.concat(exportStlParts(model).map(part=>Buffer.from(part)));
}

export function previewSvg({xs,rows,grid}){
  const proj=(x,y,z)=>`${(65+x*6+y*2.35).toFixed(2)},${(210-x*.95+y*2.35-z*8).toFixed(2)}`;
  const parts=[];
  const poly=(pts,fill)=>`<polygon points="${pts.map(p=>proj(...p)).join(' ')}" fill="${fill}"/>`;
  for(let y=0;y<rows.length-1;y++){
    const ys=rows[y],ye=rows[y+1],i=xs.length-1,x=xs[i];
    parts.push(poly([[x,ys,0],[x,ye,0],[x,ye,grid[y+1][i]],[x,ys,grid[y][i]]],'#74503a'));
    for(let x=0;x<xs.length-1;x++){
      const h=grid[y][x],k=grid[y+1][x];
      const shade=40+Math.round(clamp((h+k-BASE*2)*3.6,0,28));
      parts.push(poly([[xs[x],ys,h],[xs[x+1],ys,grid[y][x+1]],
        [xs[x+1],ye,grid[y+1][x+1]],[xs[x],ye,k]],`hsl(${30+2*(Math.floor((y+2)/4)%4)} 52% ${shade}%)`));
    }
  }
  const last=rows.length-1,y=rows[last];
  for(let i=0;i<xs.length-1;i++)parts.push(poly([[xs[i],y,0],[xs[i+1],y,0],[xs[i+1],y,grid[last][i+1]],[xs[i],y,grid[last][i]]],'#865a40'));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 810 400" role="img" aria-label="Sound Fossils relief preview">
  <rect width="810" height="400" fill="#211b18"/>
  <text x="40" y="52" fill="#ffe0ad" font-family="sans-serif" font-size="23" font-weight="bold">FOSSIL PRESS</text>
  <text x="40" y="84" fill="#dfb68e" font-family="sans-serif" font-size="15">A recording cast into relief · 96 × ${y} mm</text>
  ${parts.join('\n')}<text x="40" y="368" fill="#dfb68e" font-family="sans-serif" font-size="15">One raised band per second · height and texture respond to the sound</text></svg>`;
}
