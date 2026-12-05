import {readFileSync,writeFileSync,statSync} from 'node:fs';
import {analyze,demo} from '../fossils.mjs';
import {decodeWav,shape,exportStl,previewSvg} from './relief.mjs';

const [input,out,preview,...rest]=process.argv.slice(2);
try{
  if(!input||!out||!out.endsWith('.stl')||rest.length||preview&&!preview.endsWith('.svg'))
    throw new TypeError('Usage: node cli.mjs (--demo | input.wav) output.stl [preview.svg]');
  if(input!=='--demo'&&statSync(input).size>5_000_000)throw new TypeError('Choose a WAV smaller than 5 MB.');
  const {samples,rate}=input==='--demo'?{samples:demo(16000),rate:16000}:decodeWav(readFileSync(input));
  const layers=analyze(samples,rate),model=shape(layers);
  writeFileSync(out,exportStl(model),{flag:'wx'});
  if(preview)writeFileSync(preview,previewSvg(model),{flag:'wx'});
  console.log(`Exported ${layers.length} bands · 96 × ${model.rows.at(-1)} mm footprint.`);
}catch(error){console.error('fossil-press: '+error.message);process.exitCode=2;}
