import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {inflateSync,deflateSync} from 'node:zlib';
import {sample,inspect,reconcile,chunk,assemble} from './png.mjs';
const sha=a=>createHash('sha256').update(a).digest('hex');
const empty=new Uint8Array();
const encoded=(head,data)=>assemble(chunk('IHDR',head),chunk('IDAT',deflateSync(data)),chunk('IEND',empty));
test('drops inspected metadata and independently verifies decompressed scanlines',async()=>{
  const original=sample(), r=await reconcile(original), out=inspect(r.rebuilt);
  assert.deepEqual(r.before.map(x=>x.type),['IHDR','gAMA','tEXt','iTXt','IDAT','IEND']);
  assert.deepEqual(r.after.map(x=>x.type),['IHDR','IDAT','IEND']);
  const scan=inflateSync(inspect(original).data);
  assert.deepEqual(inflateSync(out.data),scan);
  assert.equal(r.scanlineSha256,sha(scan));
  assert.equal(r.inputSha256,sha(original));assert.equal(r.outputSha256,sha(r.rebuilt));
  assert.notEqual(r.inputSha256,r.outputSha256);
});
test('preserves RGBA scanlines including alpha and supports split IDAT',async()=>{
  const header=Uint8Array.of(0,0,0,2,0,0,0,1,8,6,0,0,0);
  const scan=Uint8Array.of(0,12,21,65,0,32,67,95,255);
  const data=deflateSync(scan);
  const inPng=assemble(chunk('IHDR',header),chunk('IDAT',data.subarray(0,3)),chunk('IDAT',data.subarray(3)),chunk('IEND',empty));
  const r=await reconcile(inPng);
  assert.deepEqual(inflateSync(inspect(r.rebuilt).data),Buffer.from(scan));
});
test('rejects invalid CRC, trailing bytes, animation and unsupported palettes',async()=>{
  const src=sample(), bad=src.slice();bad[45]^=1;
  await assert.rejects(reconcile(bad),/CRC/);
  await assert.rejects(reconcile(Uint8Array.from([...src,42])),/after IEND/);
  const {header,data}=inspect(src);
  const ani=assemble(chunk('IHDR',header),chunk('acTL',new Uint8Array(8)),chunk('IDAT',data),chunk('IEND',empty));
  await assert.rejects(reconcile(ani),/static/);
  const pal=Uint8Array.from(header);pal[9]=3;
  await assert.rejects(reconcile(assemble(chunk('IHDR',pal),chunk('PLTE',empty),chunk('IDAT',data),chunk('IEND',empty))),/non-paletted/);
});
test('rejects undersized, oversized and invalid filter streams',async()=>{
  const header=Uint8Array.of(0,0,0,1,0,0,0,1,8,2,0,0,0);
  await assert.rejects(reconcile(encoded(header,Uint8Array.of(0))),/declared dimensions/);
  await assert.rejects(reconcile(encoded(header,new Uint8Array(30))),/exceeds/);
  await assert.rejects(reconcile(encoded(header,Uint8Array.of(9,0,0,0))),/scanline filter/);
});
test('separate alpha cleanup handles all five filters and touches only alpha-zero RGB',async()=>{
  const header=Uint8Array.of(0,0,0,3,0,0,0,5,8,6,0,0,0);
  const rows=Array.from({length:5},(_,i)=>[i+11,18,56,0,12,i+77,241,1,255,77,i+99,255]);
  // Encode known raw samples using independent predictor selection.
  const raw=rows.flatMap(r=>[0,...r]);
  const filtered=rows.flatMap((r,y)=>[y,...r.map((v,x)=>{
    const a=r[x-4]??0,b=rows[y-1]?.[x]??0,c=rows[y-1]?.[x-4]??0;
    const paeth=[a,b,c].sort((m,n)=>Math.abs(a+b-c-m)-Math.abs(a+b-c-n))[0];
    return (v-[0,a,b,Math.floor((a+b)/2),paeth][y])&255;
  })]);
  const input=encoded(header,Uint8Array.from(filtered));
  const r=await reconcile(input);
  assert.equal(r.transparentColors,5);
  assert.deepEqual(inflateSync(inspect(r.rebuilt).data),Buffer.from(filtered));
  const expected=Buffer.from(raw);
  for(let i=0;i<5;i++)expected.fill(0,i*13+1,i*13+4);
  assert.deepEqual(inflateSync(inspect(r.alphaCleared).data),expected);
  const second=await reconcile(r.alphaCleared);
  assert.equal(second.transparentColors,0);
  assert.equal(second.alphaCleared,null);
});
