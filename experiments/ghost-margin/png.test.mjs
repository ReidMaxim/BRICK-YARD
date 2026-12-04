import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {inflateSync,deflateSync} from 'node:zlib';
import {sample,inspect,reconcile,chunk,assemble,compare,specimenPair} from './png.mjs';
const sha=a=>createHash('sha256').update(a).digest('hex');
const empty=new Uint8Array();
const encoded=(head,data)=>assemble(chunk('IHDR',head),chunk('IDAT',deflateSync(Uint8Array.from(data))),chunk('IEND',empty));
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

test('comparison finds same-sized changed text payload and hidden X, not a visible edit',async()=>{
  const [a,b]=await specimenPair(),r=await compare(a,b);
  assert.equal(inspect(a).extras[0].payload.length,inspect(b).extras[0].payload.length);
  assert.equal(r.visibleChanged,0);assert.equal(r.hiddenOnlyChanged,616);
  assert.deepEqual(r.changedAncillaryTypes,['tEXt']);
  assert.deepEqual(r.renderingHintsChanged,[]);
  assert.equal(r.identicalFile,false);
  assert.equal(r.imageStreamChanged,true);
  assert.ok(r.map.includes(1));assert.ok(!r.map.includes(2));
  const match=await compare(a,a);
  assert.equal(match.identicalFile,true);assert.equal(match.imageStreamChanged,false);
  assert.equal(match.hiddenOnlyChanged,0);
});

test('comparison classifies zero alpha, alpha edits and visible RGB across different filters',async()=>{
  const head=Uint8Array.of(0,0,0,3,0,0,0,1,8,6,0,0,0);
  const a=encoded(head,[0, 3,4,5,0, 6,7,8,250, 9,10,11,255]);
  // Sub filter: decoded pixels (0,0,0,0), (6,7,8,0), (8,10,11,255).
  const b=encoded(head,[1, 0,0,0,0, 6,7,8,0, 2,3,3,255]);
  const r=await compare(a,b);
  assert.deepEqual([...r.map],[1,2,2]);assert.equal(r.hiddenOnlyChanged,1);assert.equal(r.visibleChanged,2);
  const p=inspect(sample()), rebuilt=(await reconcile(sample())).rebuilt;
  const profile=await compare(sample(),rebuilt);
  assert.deepEqual(profile.renderingHintsChanged,['gAMA']);assert.equal(profile.visibleChanged,0);
  const reenc=await compare(rebuilt,encoded(p.header,inflateSync(p.data)));
  assert.equal(reenc.visibleChanged,0);assert.deepEqual(reenc.changedAncillaryTypes,[]);
  const different=await compare(a,rebuilt);
  assert.equal(different.visibleChanged,null);assert.equal(different.map,null);
});

test('RGB and fully opaque RGBA compare without reporting false sample edits',async()=>{
  const rgb=Uint8Array.of(0,0,0,1,0,0,0,1,8,2,0,0,0),rgba=rgb.slice();rgba[9]=6;
  const r=await compare(encoded(rgb,[0,10,20,30]),encoded(rgba,[0,10,20,30,255]));
  assert.equal(r.colorModeChanged,true);assert.equal(r.visibleChanged,0);assert.equal(r.hiddenOnlyChanged,0);
  await assert.rejects(compare(encoded(rgb,[0,10,20,30]),Uint8Array.of(0)),/Choose a PNG/);
});
