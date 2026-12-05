import {readFileSync,writeFileSync} from 'node:fs';
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8');
const library='./node_modules/';
const credits=['meyda/LICENSE.md','dct/LICENSE','fftjs/LICENSE.md']
  .map(path=>path+'\n'+read(library+path)).join('\n\n');
const meyda=read(library+'meyda/dist/web/meyda.js').replace(/^\/\/# sourceMappingURL=.*$/gm,'');
const noise=read(library+'fastnoise-lite/FastNoiseLite.js').replace('export default class FastNoiseLite','class FastNoiseLite');
const core=read('./fossils.mjs').replace(/^import .*$/gm,'').replace(/^export /gm,'');
const script=[`/*\n${credits.replace(/\*\//g,'* /')}\n*/`,meyda,noise,core,read('./app.mjs')]
  .join('\n;\n').replace(/<\/script/gi,'<\\/script');
const tag='<script data-fossil-bundle></script>';
const tpl=read('./index.html');
if(!tpl.includes(tag))throw Error('Missing offline bundle placeholder.');
writeFileSync(new URL('./sound-fossils-offline.html',import.meta.url),tpl.replace(tag,()=>`<script>\n${script}\n</script>`));
