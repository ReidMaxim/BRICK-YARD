import {readFile,writeFile} from 'node:fs/promises';
import {build} from 'esbuild';
const read=p=>readFile(new URL(p,import.meta.url),'utf8');
const [html,license,js]=await Promise.all([
 read('index.html'),read('node_modules/wavefile/LICENSE'),
 build({entryPoints:['app.mjs'],target:'es2022',mainFields:['main'],platform:'browser',format:'iife',bundle:true,minify:true,write:false,legalComments:'inline'})
]);
if(!html.includes('<!--APP-->'))throw Error('Missing offline bundle slot.');
const script=(`/*\n${license}\n*/\n`+js.outputFiles[0].text).replace(/<\/script/gi,'<\\/script');
await writeFile('lost-tape-offline.html',html.replace('<!--APP-->',()=>`<script>${script}</script>`));
