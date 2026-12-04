import {readFileSync,writeFileSync} from 'node:fs';
const read = path=>readFileSync(new URL(path,import.meta.url),'utf8');
const modules='./node_modules/';
const licenses=['sql.js/LICENSE','cytoscape/LICENSE'].map(path=>path+'\n'+read(modules+path)).join('\n\n');
const libraries=['sql.js/dist/sql-wasm-inline.js','cytoscape/dist/cytoscape.min.js']
  .map(path=>read(modules+path).replace(/^\/\/# sourceMappingURL=.*$/gm,''));
const tag='<script data-case-bundle></script>', template=read('./index.html');
if(!template.includes(tag))throw Error('Missing case bundle marker');
const js=[`/*\n${licenses.replace(/\*\//g,'* /')}\n*/`,...libraries,read('./case.mjs').replace(/^export /gm,''),read('./app.mjs')]
  .join('\n;\n').replace(/<\/script/gi,'<\\/script');
writeFileSync(new URL('./clockwork-alibi-offline.html',import.meta.url),template.replace(tag,()=>`<script>\n${js}\n</script>`));
