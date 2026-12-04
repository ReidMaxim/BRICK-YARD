import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {assemble,events,midi,example} from './score.mjs';

const [input,out,...extra]=process.argv.slice(2);
if(!input||!out||extra.length)throw Error('Usage: node cli.mjs (--demo | EDITS.json) NEW_OUTPUT_DIRECTORY');
let edits=example;
if(input!=='--demo'){
  const file=await readFile(input);
  if(file.length>15000)throw Error('Edit file is too large.');
  edits=JSON.parse(file);
}
const score=assemble(edits);
const modes=['base','left','right','winner','duet'];
const states=Object.fromEntries(modes.map(mode=>[mode,events(score,mode)]));
const files=Object.fromEntries(modes.map(mode=>[mode,midi(score,mode)]));
const html=await readFile(new URL('preview.html',import.meta.url),'utf8');
const data={score,states,midi:Object.fromEntries(modes.map(mode=>[mode,files[mode].toString('base64')]))};
const page=html.replace('<!-- SCORE -->',()=>`<script>const DATA=${JSON.stringify(data)};</script>`);
await mkdir(out);
await Promise.all([
 writeFile(join(out,'split-signal.html'),page,{flag:'wx'}),
 writeFile(join(out,'score.json'),JSON.stringify(score,null,2)+'\n',{flag:'wx'}),
 ...modes.map(mode=>writeFile(join(out,`split-signal-${mode}.mid`),files[mode],{flag:'wx'}))
]);
console.log(`${score.conflicts.length} disputed steps. Wrote one offline listening page and five MIDI arrangements.`);
