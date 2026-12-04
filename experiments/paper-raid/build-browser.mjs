import {readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {build} from 'esbuild';

const [folder,out]=process.argv.slice(2);
if(!folder||!out||process.argv.length!==4)throw Error('Usage: node build-browser.mjs DEMO_OUT NEW_HTML');
const samples=await Promise.all([1,2,3,4,5].map(async i=>(await readFile(join(folder,`card-${i}.png`))).toString('base64')));
const {outputFiles:[script]}=await build({entryPoints:['app.mjs'],bundle:true,write:false,platform:'browser',
    format:'iife',target:'es2022',minify:true,supported:{'inline-script':false},legalComments:'inline',
    define:{PAPER_RAID_SAMPLES:JSON.stringify(samples)}});
const license=(await readFile(new URL('./node_modules/jsqr/LICENSE',import.meta.url),'utf8'))
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const qrLicense=(await readFile(new URL('./QR-ENCODER-LICENSE.txt',import.meta.url),'utf8'))
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const template=await readFile(new URL('./index.html',import.meta.url),'utf8');
await writeFile(out,template.replace('<!-- SCRIPT -->',()=>`<script>${script.text}</script>`)
  .replace('<!-- LICENSE -->',()=>`<h3>jsQR</h3><pre>${license}</pre><h3>qrcode-generator</h3><pre>${qrLicense}</pre>`),{flag:'wx'});
