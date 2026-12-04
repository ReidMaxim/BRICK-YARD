import {mkdirSync,readFileSync,statSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {sourcePng,demoMoon,split,preview,buildPdf} from './moon.mjs';

const [input,dir,...rest]=process.argv.slice(2);
try{
  if(!input||!dir||rest.length)throw new Error('Usage: node cli.mjs (--demo | icon.png) NEW_OUTPUT_DIRECTORY');
  if(input!=='--demo'&&statSync(input).size>2_000_000)throw new RangeError('Choose a PNG up to 2 MB.');
  const pair=split(input==='--demo'?demoMoon():sourcePng(readFileSync(input)));
  const pdf=await buildPdf(pair);
  mkdirSync(dir);
  writeFileSync(join(dir,'moonprint-plates.pdf'),pdf,{flag:'wx'});
  writeFileSync(join(dir,'moonprint-digital-preview.png'),preview(pair),{flag:'wx'});
  console.log('Created two printable plates and a three-panel preview.');
}catch(error){console.error('moonprint: '+error.message);process.exitCode=2;}
