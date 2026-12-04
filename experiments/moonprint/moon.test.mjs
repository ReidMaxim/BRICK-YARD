import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PNG} from 'pngjs';
import {PDFDocument} from 'pdf-lib';
import {demoMoon,sourcePng,split,preview,buildPdf,PAGE} from './moon.mjs';

test('every tile is balanced alone and reconstructs exact mask in the overlap',()=>{
 const source=demoMoon();let n=0;
 const p=split(source,()=>n++%6);
 const [a,b]=p.sheets;
 assert.equal(p.width,source.width*2);
 for(let y=0;y<source.height;y++)for(let x=0;x<source.width;x++){
  const j=2*y*p.width+2*x, tile=[j,j+1,j+p.width,j+p.width+1];
  const sum=fn=>tile.reduce((acc,i)=>acc+fn(i),0);
  assert.equal(sum(i=>a[i]),2);
  assert.equal(sum(i=>b[i]),2);
  assert.equal(sum(i=>a[i]|b[i]),source.bits[y*source.width+x]?4:2);
 }
 const img=PNG.sync.read(preview(p));
 assert.equal(img.width,p.width*3+16);
 assert.equal(img.height,p.height);
});

test('PNG input composites transparency and rejects out-of-bounds dimensions',()=>{
 const img=new PNG({width:3,height:1});
 img.data.set([0,0,0,255,0,0,0,0,255,255,255,255]);
 const bytes=PNG.sync.write(img);
 assert.deepEqual([...sourcePng(bytes).bits],[1,0,0]);
 const wrong=Buffer.from(bytes);wrong.writeUInt32BE(129,16);
 assert.throws(()=>sourcePng(wrong),/128 pixels/);
 assert.throws(()=>sourcePng(Buffer.from('No image')),/PNG file/);
});

test('PDF output has two matching US Letter pages',async()=>{
 const doc=await PDFDocument.load(await buildPdf(split(demoMoon())));
 assert.equal(doc.getPageCount(),2);
 assert.deepEqual(doc.getPages().map(p=>Object.values(p.getSize())),[PAGE,PAGE]);
});
