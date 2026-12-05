import Meyda from 'meyda';
import FastNoiseLite from 'fastnoise-lite';

export const LIMIT_SECONDS = 8;
const FRAME = 512;
const WIDTH = 600;
const DEPTH = 80;
const xs = Array.from({length: 33}, (_, index) => index * WIDTH / 32);
const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));

export function analyze(samples, rate, frameOffset=0) {
  if (!(samples instanceof Float32Array) || !Number.isInteger(rate) || rate < 8000 || rate > 192000 || !samples.length)
    throw new TypeError('Expected PCM audio at 8–192 kHz.');
  if(!Number.isSafeInteger(frameOffset)||frameOffset<0)
    throw new TypeError('Expected a nonnegative frame offset.');
  const endLimit = Math.min(samples.length, rate * LIMIT_SECONDS);
  const layers = [];
  Meyda.bufferSize = FRAME;
  Meyda.sampleRate = rate;
  Meyda.windowingFunction = 'hanning';
  for (let a=0; a<endLimit; a+=rate) {
    const b = Math.min(a+rate, endLimit);
    let squared=0, energy=0, weighted=0;
    for (let p=a; p<b; p+=FRAME) {
      const w = new Float32Array(FRAME);
      for (let k=0;k<FRAME&&p+k<b;k++){
        const v=samples[p+k];
        if(!Number.isFinite(v))throw new TypeError('Audio contains invalid samples.');
        w[k]=v;
      }
      const {rms,spectralCentroid}=Meyda.extract(['rms','spectralCentroid'],w);
      const n=Math.min(b-p,FRAME);
      squared+=rms*rms*n;
      if(rms>0.001&&Number.isFinite(spectralCentroid)){
        const weight=rms*rms*n;
        energy+=weight; weighted+=weight*spectralCentroid;
      }
    }
    layers.push({start:(frameOffset+a)/rate,end:(frameOffset+b)/rate,rms:Math.sqrt(squared/(b-a)),
                 brightness:energy===0?0:weighted/energy*rate/FRAME});
  }
  return layers;
}

export function crossSection(layers) {
  const noise = new FastNoiseLite(737);
  noise.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
  noise.SetFrequency(0.018);
  let floor=xs.map(x=>DEPTH-2.4*noise.GetNoise(x,100));
  return layers.map((layer,i)=>{
    const intensity=clamp(layer.rms*6,0,1);
    const tone=clamp(layer.brightness/3200,0,1);
    const top=floor.map((y,j)=>y-4-4*intensity-(1+intensity)*noise.GetNoise(xs[j]*(.7+tone),i*27));
    const coords = [...top.map((y,j)=>[xs[j],y]), ...floor.map((y,j)=>[xs[j],y]).reverse()];
    floor=top;
    return {points:coords.map(([x,y])=>`${x.toFixed(2)},${y.toFixed(2)}`).join(' '),
            color:`hsl(${(25+tone*238).toFixed(0)} 57% ${(26+intensity*33).toFixed(0)}%)`};
  });
}

export function demo(rate) {
  const samples = new Float32Array(rate*LIMIT_SECONDS);
  let state=739153;
  const tones=[140,1080,245,2940,380,720,1550,205];
  for(let i=0;i<samples.length;i++){
    const t=i/rate, k=Math.floor(t), at=t-k;
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    const breath=(state/4294967296-.5);
    const pulse=(k%3===0?Math.exp(-6*(at%.25)):Math.sin(Math.PI*at)**2);
    samples[i]=pulse*((.12+.05*(k%4))*Math.sin(2*Math.PI*tones[k]*at)+.08*breath*(k%2));
  }
  return samples;
}

// An isolated decoded layer, interleaved little-endian PCM16. No source tags
// are copied. Conversion rounds to nearest and saturates rather than wrapping.
export function layerWave(channels, rate, start, end) {
  if(!Array.isArray(channels)||channels.length<1||channels.length>2||
     channels.some(c=>!(c instanceof Float32Array)||c.length!==channels[0].length)||
     !Number.isInteger(rate)||rate<8000||rate>192000||
     !Number.isSafeInteger(start)||!Number.isSafeInteger(end)||
     start<0||end<=start||end>channels[0].length||end-start>rate)
    throw new TypeError('Expected a mono or stereo PCM interval up to one second.');
  const bytes=(end-start)*channels.length*2, out=new Uint8Array(44+bytes);
  const view=new DataView(out.buffer), label=(at,word)=>out.set(new TextEncoder().encode(word),at);
  const u16=(at,n)=>view.setUint16(at,n,true),u32=(at,n)=>view.setUint32(at,n,true);
  label(0,'RIFF');u32(4,36+bytes);label(8,'WAVE');label(12,'fmt ');u32(16,16);
  u16(20,1);u16(22,channels.length);u32(24,rate);u32(28,rate*channels.length*2);
  u16(32,channels.length*2);u16(34,16);label(36,'data');u32(40,bytes);
  let offset=44;
  for(let i=start;i<end;i++)for(const c of channels){
    if(!Number.isFinite(c[i]))throw new TypeError('Layer contains invalid audio samples.');
    const sample=clamp(c[i],-1,1);
    view.setInt16(offset,Math.round(sample*(sample<0?32768:32767)),true);
    offset+=2;
  }
  return out;
}
