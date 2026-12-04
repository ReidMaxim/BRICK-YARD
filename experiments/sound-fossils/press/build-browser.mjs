import {build} from 'esbuild';
import {readFileSync,writeFileSync,readdirSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';

const dir=dirname(fileURLToPath(import.meta.url));
const root=resolve(dir,'..');
execFileSync(process.execPath,[join(root,'build.mjs')],{cwd:root});
const input=readFileSync(join(root,'sound-fossils-offline.html'),'utf8');
const marker='<button id="restore"';
if(!input.includes(marker)||!input.includes('</body>'))throw new Error('Browser template changed.');
const outcome=await build({absWorkingDir:dir,entryPoints:['browser.mjs'],
  platform:'browser',target:['es2020'],bundle:true,minify:true,format:'iife',
  write:false,metafile:true,legalComments:'inline'});
const packages=new Set();
for(const file of Object.keys(outcome.metafile.inputs)){
  const match=file.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//);
  if(match)packages.add(resolve(dir,match[1]));
}
const credits=[...packages].sort().map(path=>{
  const title=JSON.parse(readFileSync(join(path,'package.json'),'utf8'));
  const file=readdirSync(path).find(f=>/^licen[cs]e(?:\.(?:md|txt))?$/i.test(f));
  if(!file&&title.name==='fastnoise-lite'){
    const source=readFileSync(join(path,'FastNoiseLite.js'),'utf8');
    const notice=source.match(/^\/\/ MIT License[\s\S]*?^\/\/ SOFTWARE\.$/m)?.[0];
    if(!notice)throw new Error('Missing source notice for FastNoiseLite.');
    return notice.replace(/^\/\/ ?/gm,'');
  }
  if(!file)throw new Error(`Missing license notice for ${title.name}`);
  return `${title.name}@${title.version}\n${readFileSync(join(path,file),'utf8')}`;
}).join('\n\n');
const js=(`/*\n${credits.replace(/\*\//g,'* /')}\n*/\n`+outcome.outputFiles[0].text)
  .replace(/<\/script/gi,'<\\/script');
const output=input
  .replace(marker,'<button id="cast" type="button">Cast remaining layers to STL</button>'+marker)
  .replace('</body>',()=>`<script>\n${js}\n</script></body>`);
writeFileSync(join(root,'sound-fossils-press-offline.html'),output);
