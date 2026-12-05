import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeCase,reversed,evidence,stitch,original,digest,wav,OVERLAP,RATE} from './tape.mjs';

function winners(pool,used,tail){
 return pool.filter(x=>!used.has(x.id)).flatMap(p=>[p.pcm,reversed(p.pcm)].map((pcm,i)=>({id:p.id,pcm,flip:!!i})))
   .filter(p=>evidence(tail,p.pcm).same===OVERLAP);
}
test('case has exactly one valid next piece at each step, across either orientation',async()=>{
  const c=makeCase(),used=new Set([c.leader]);
  let pcm=c.pool.find(f=>f.id===c.leader).pcm,flips=0;
  for(let i=1;i<c.fragmentCount;i++){
    const hits=winners(c.pool,used,pcm);
    assert.equal(hits.length,1);
    used.add(hits[0].id);flips+=+hits[0].flip;pcm=stitch(pcm,hits[0].pcm);
  }
  assert.equal(flips,2);assert.equal(used.has('C6'),false);
  assert.equal(pcm.length,c.frameCount);assert.deepEqual(pcm,original());
  assert.equal(await digest(pcm),await digest(original()));
});
test('near-copy has 125 matching samples and must never be joined',()=>{
 const c=makeCase(), p=id=>c.pool.find(x=>x.id===id).pcm;
 assert.equal(evidence(p('T2'),p('C6')).same,125);
 assert.throws(()=>stitch(p('T2'),p('C6')),/does not match/);
 assert.equal(evidence(p('T2'),p('K9')).same,128);
 assert.notEqual(evidence(p('T2'),reversed(p('K9'))).same,128);
});
test('wavefile writes real 16-bit mono PCM without metadata',()=>{
 const x=Int16Array.of(-32768,14,0,200,32767),b=wav(x),d=new DataView(b.buffer,b.byteOffset,b.byteLength);
 assert.equal(new TextDecoder().decode(b.subarray(0,4)),'RIFF');
 assert.equal(d.getUint16(22,true),1);assert.equal(d.getUint32(24,true),RATE);
 assert.equal(d.getUint16(34,true),16);assert.equal(d.getUint32(40,true),x.length*2);
 assert.deepEqual([...x],Array.from(x,(_,i)=>d.getInt16(44+2*i,true)));
});
