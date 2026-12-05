import {readFile,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {gzipSync} from 'node:zlib';
import {arrangement} from './arrangement.mjs';

const output=process.argv[2];
if(!output||process.argv.length!==3)throw Error('Usage: node build-editor.mjs NEW_EDITOR_HTML');
const {score,states,files}=arrangement();
const data={score,states,midi:Object.fromEntries(Object.entries(files).map(([key,file])=>[key,Buffer.from(file).toString('base64')]))};
const wasm=await readFile(new URL(import.meta.resolve('@automerge/automerge/automerge.wasm')));
const {outputFiles:[js]}=await build({
  entryPoints:['browser-engine.mjs'],bundle:true,write:false,format:'iife',
  target:'es2022',minify:true,platform:'browser',
  define:{SPLIT_WASM_GZIP:JSON.stringify(gzipSync(wasm,{level:9}).toString('base64'))},
  plugins:[{name:'automerge-browser-slim',setup(bundler){
    bundler.onResolve({filter:/^@automerge\/automerge$/},args=>
      bundler.resolve('@automerge/automerge/slim',{resolveDir:args.resolveDir,kind:args.kind}));
  }}],legalComments:'inline',
  supported:{'inline-script':false}
});
const licenses=await Promise.all(['@automerge/automerge/LICENSE','midi-writer-js/LICENSE','midi-file/LICENSE.md'].map(n=>readFile(new URL(`./node_modules/${n}`,import.meta.url),'utf8')));
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const app=(await readFile(new URL('./preview.html',import.meta.url),'utf8'))
  .replace('<!-- SCORE -->',()=>`<script>const DATA=${JSON.stringify(data)};</script>`)
  .replace('<!-- ENGINE -->',()=>`<script>${js.text}</script>`)
  .replace('<!-- LICENSES -->',()=>`<details><summary>Bundled open-source licenses</summary><pre>${licenses.map(esc).join('\n\n')}</pre></details>`)
  .replace('id="editor" hidden','id="editor"')
  .replace('This page plays a prebuilt experiment or a local CLI-generated score.',
    'The on-page editor simulates two branches locally. Reloading restores the example; export MIDI to keep the current arrangement.');
await writeFile(output,app,{flag:'wx'});
