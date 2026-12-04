import Meyda from 'meyda';
import FastNoiseLite from 'fastnoise-lite';

export const LIMIT_SECONDS = 8;
const FRAME = 512;
const WIDTH = 600;
const DEPTH = 80;
const xs = Array.from({length: 33}, (_, index) => index * WIDTH / 32);
const clamp = (value, lo, hi) => Math.max(lo, Math.min(hi, value));

export function analyze(samples, rate) {
  if (!(samples instanceof Float32Array) || !Number.isInteger(rate) || rate < 8000 || rate > 192000 || !samples.length)
    throw new TypeError('Expected PCM audio at 8–192 kHz.');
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
    layers.push({start:a/rate,end:b/rate,rms:Math.sqrt(squared/(b-a)),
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
