import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const a=await build({entryPoints:['app.mjs'],bundle:true,platform:'browser',target:'es2020',
  format:'iife',minify:true,write:false,legalComments:'inline'});
const notices=['@noble/ed25519','@noble/hashes'].map(p=>p+'\n'+read('node_modules/'+p+'/LICENSE')).join('\n\n');
const js=(`/*\n${notices.replace(/\*\//g,'* /')}\n*/\n`+a.outputFiles[0].text).replace(/<\/script/gi,'<\\/script');
const template=read('index.html'),tag='<script data-neon-bundle></script>';
if(!template.includes(tag))throw Error('Missing bundle placeholder.');
writeFileSync(new URL('neon-seal-offline.html',import.meta.url),template.replace(tag,()=>`<script>\n${js}\n</script>`));
