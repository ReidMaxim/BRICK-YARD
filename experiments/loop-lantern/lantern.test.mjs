import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PDFDocument} from 'pdf-lib';
import {PNG} from 'pngjs';
import {W,H,N,demo,interlace,recover,imageFrame,printDeck,animation} from './lantern.mjs';

test('all six encoded phases recover their distinct frames exactly',()=>{
 const frames=demo(),strip=interlace(frames);
 assert.equal(new Set(frames.map(f=>Buffer.from(f).toString('hex'))).size,N);
 for(let f=0;f<N;f++)assert.deepEqual(recover(strip,f),frames[f]);
 assert.throws(()=>recover(strip,6),RangeError);
 assert.throws(()=>interlace(frames.slice(1)),TypeError);
});
test('frame decoder handles PNG dimensions and transparent background',()=>{
 const img=new PNG({width:W,height:H});
 img.data.fill(0);img.data.set([230,237,224,255],0);
 const bytes=PNG.sync.write(img),indexed=imageFrame(bytes);
 assert.equal(indexed[0],1);
 assert.equal(indexed[1],0);
 const wrong=Buffer.from(bytes);wrong.writeUInt32BE(W+1,16);
 assert.throws(()=>imageFrame(wrong),/40 × 32 PNG/);
});
test('print deck and digital animation have valid headers',async()=>{
 const strip=interlace(demo());
 const doc=await PDFDocument.load(await printDeck(strip));
 assert.equal(doc.getPageCount(),2);
 for(const p of doc.getPages())assert.deepEqual(p.getSize(),{width:612,height:792});
 const gif=Buffer.from(animation(strip));
 assert.equal(gif.toString('ascii',0,6),'GIF89a');
 assert.equal(gif.at(-1),59);
});
