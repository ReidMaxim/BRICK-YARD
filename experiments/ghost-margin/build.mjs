import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {readFile,writeFile} from 'node:fs/promises';
const read=p=>readFile(new URL(p,import.meta.url),'utf8');
const [html,fflate,noble,output]=await Promise.all([
 read('index.html'),read('node_modules/fflate/LICENSE'),read('node_modules/@noble/hashes/LICENSE'),
 build({absWorkingDir:fileURLToPath(new URL('.',import.meta.url)),entryPoints:['app.mjs'],platform:'browser',target:'es2022',bundle:true,format:'iife',write:false,minify:true,legalComments:'inline'})
]);
const js=(`/*\n${fflate}\n${noble}\n*/\n`+output.outputFiles[0].text).replace(/<\/script/gi,'<\\/script');
await writeFile(new URL('ghost-margin-offline.html',import.meta.url),html.replace('<!-- BUNDLE -->',()=>`<script>\n${js}</script>`),{flag:'wx'});
