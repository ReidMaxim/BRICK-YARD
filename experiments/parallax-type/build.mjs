import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const [font,license]=process.argv.slice(2);
if(!font||!license)throw Error('Pass the pinned Silkscreen Regular TTF and OFL.txt paths.');
const [fontBytes,ofl]=await Promise.all([readFile(font),readFile(license)]);
const sha=b=>createHash('sha256').update(b).digest('hex');
if(sha(fontBytes)!=='c845473330b94c2079ce9af01c51ac8ba2d99c24f4d14c039843bbb8e642ebd8'
 ||sha(ofl)!=='86c5e9c9382cdcc5948704fdfe60f2aa164a719746931219a42736ecd9cefbd3')
 throw Error('Font or notice did not match the pinned commit.');
const read=p=>readFile(new URL(p,import.meta.url),'utf8');
const [html,type,bridgeCode,app,opentype,...credits]=await Promise.all(['index.html','type.mjs','bridge.mjs','app.mjs',
 'node_modules/opentype.js/dist/opentype.min.js','node_modules/opentype.js/LICENSE',
 'node_modules/tiny-inflate/LICENSE','node_modules/string.prototype.codepointat/LICENSE-MIT.txt'].map(p=>read('./'+p)));
const js=`/*
SILKSCREEN LICENSE
${ofl.toString('utf8').replaceAll('*/','* /')}
OPENTYPE.JS AND BUNDLED NOTICES
${credits.join('\n\n').replaceAll('*/','* /')}
*/
${opentype.replace(/^\/\/# sourceMappingURL=.*$/mg,'')}
;(()=>{
const FONT_BYTES=${JSON.stringify(fontBytes.toString('base64'))};
${type.replace(/^export /gm,'')}
${bridgeCode.replace(/^export /gm,'')}
${app.replace(/^import .*$/gm,'')}
})();
`.replace(/<\/script/gi,'<\\/script');
const marker='<!-- BUNDLE -->';
if(!html.includes(marker))throw Error('No bundle marker.');
await writeFile(new URL('parallax-type-offline.html',import.meta.url),html.replace(marker,()=>`<script>\n${js}</script>`),{flag:'wx'});
