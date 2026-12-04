import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {interlace,printDeck,animation} from './lantern.mjs';
import {loadFrames} from './frames.mjs';

const [input,out,...rest]=process.argv.slice(2);
try{
  if(!input||!out||rest.length)throw new TypeError('Usage: node cli.mjs (--demo | FRAMES_DIRECTORY) NEW_OUTPUT_DIRECTORY');
  const frames=loadFrames(input);
  const strip=interlace(frames),pdf=await printDeck(strip),gif=animation(strip);
  mkdirSync(out);
  writeFileSync(join(out,'loop-lantern-plates.pdf'),pdf,{flag:'wx'});
  writeFileSync(join(out,'loop-lantern-motion.gif'),gif,{flag:'wx'});
  console.log('Made a printable motion plate, sliding mask, and six-frame preview.');
}catch(error){console.error('loop-lantern: '+error.message);process.exitCode=2;}
