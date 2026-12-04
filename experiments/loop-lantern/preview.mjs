import {readFile,writeFile} from 'node:fs/promises';
import {loadFrames} from './frames.mjs';
import {interlace,printDeck,animation,maskBars,PALETTE,W,H,N,PITCH} from './lantern.mjs';

const [input,output,...extra]=process.argv.slice(2);
if(!input||!output||extra.length)throw Error('Usage: node preview.mjs (--demo | FRAMES_DIRECTORY) NEW_PREVIEW.html');
const strip=interlace(loadFrames(input));
const template=await readFile(new URL('preview.html',import.meta.url),'utf8');
const payload={w:W,h:H,n:N,mm:PITCH*25.4/72,bars:maskBars(),palette:PALETTE,data:Array.from(strip),
  pdf:Buffer.from(await printDeck(strip)).toString('base64'),gif:Buffer.from(animation(strip)).toString('base64')};
const marker='<!-- PLATE DATA -->';
if(!template.includes(marker))throw Error('Preview data marker missing.');
await writeFile(output,template.replace(marker,()=>`<script>const PLATE=${JSON.stringify(payload)};</script>`),{flag:'wx'});
