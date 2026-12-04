import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {build} from 'esbuild';

const [folder,out]=process.argv.slice(2);
if(!folder||!out||process.argv.length!==4)throw Error('Usage: node build-browser.mjs DEMO_OUT NEW_HTML');
const samples=await Promise.all([1,2,3,4,5].map(async i=>(await readFile(join(folder,`card-${i}.png`))).toString('base64')));
const {outputFiles:[script]}=await build({entryPoints:['app.mjs'],bundle:true,write:false,platform:'browser',
    format:'iife',target:'es2022',minify:true,supported:{'inline-script':false},legalComments:'inline',
    define:{PAPER_RAID_SAMPLES:JSON.stringify(samples)}});
const licenses=[
  ['jsQR','./node_modules/jsqr/LICENSE'],
  ['qrcode-generator','./QR-ENCODER-LICENSE.txt'],
  ['pdf-lib','./node_modules/pdf-lib/LICENSE.md'],
  ['@pdf-lib/standard-fonts','./node_modules/@pdf-lib/standard-fonts/LICENSE.md'],
  ['@pdf-lib/upng','./node_modules/@pdf-lib/upng/LICENSE'],
  ['pako','./node_modules/pako/LICENSE'],
  ['tslib','./node_modules/tslib/LICENSE.txt']
];
const notices=(await Promise.all(licenses.map(async ([name,path])=>{
  const source=await readFile(new URL(path,import.meta.url),'utf8');
  return `<h3>${name}</h3><pre>${source.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')}</pre>`;
}))).join('');
const template=await readFile(new URL('./index.html',import.meta.url),'utf8');
await writeFile(out,template.replace('<!-- SCRIPT -->',()=>`<script>${script.text}</script>`)
  .replace('<!-- LICENSE -->',()=>notices),{flag:'wx'});
