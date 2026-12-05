import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyze,demo} from '../fossils.mjs';
import {decodeWav,shape,exportStl} from './relief.mjs';

function inspect(stl){
  const count=stl.readUInt32LE(80);
  assert.equal(stl.length,84+count*50);
  const edges=new Map(),neighbors=new Map(),coords=[];
  const plus=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const add=(a,b)=>{if(!neighbors.has(a))neighbors.set(a,new Set());neighbors.get(a).add(b);};
  let volume=0;
  for(let i=0;i<count;i++){
    const at=84+50*i;
    const xyz=Array.from({length:3},(_,v)=>Array.from({length:3},(_,a)=>stl.readFloatLE(at+12+12*v+4*a)));
    assert.ok(xyz.flat().every(Number.isFinite));
    const [a,b,c]=xyz, normal=cross(plus(b,a),plus(c,a));
    assert.ok(dot(normal,normal)>1e-12,'triangle has positive area');
    volume+=dot(a,cross(b,c))/6;
    coords.push(...xyz);
    const text=xyz.map(p=>p.join(','));
    for(let j=0;j<3;j++){
      const from=text[j],to=text[(j+1)%3], key=[from,to].sort().join('|');
      const prev=edges.get(key)??[0,0];prev[from<to?0:1]++;edges.set(key,prev);
      add(from,to);add(to,from);
    }
  }
  assert.ok([...edges.values()].every(([ab,ba])=>ab===1&&ba===1),'each edge has two oppositely oriented faces');
  const queue=[neighbors.keys().next().value],connected=new Set(queue);
  for(let i=0;i<queue.length;i++)for(const v of neighbors.get(queue[i]))if(!connected.has(v)){connected.add(v);queue.push(v);}
  assert.equal(connected.size,neighbors.size,'one connected solid');
  assert.ok(volume>0,'outward winding gives positive signed volume');
  const limits=i=>[Math.min(...coords.map(p=>p[i])),Math.max(...coords.map(p=>p[i]))];
  return {count,volume,limits};
}

test('the encoded STL is one closed, outward solid with a flat bed',()=>{
  for(const layers of [1,3,8]){
    const source=analyze(demo(16000),16000).slice(0,layers), model=shape(source);
    const stl=exportStl(model), result=inspect(stl);
    assert.ok(result.limits(0).every((v,i)=>Math.abs(v-[0,96][i])<.001));
    assert.ok(result.limits(1).every((v,i)=>Math.abs(v-[0,layers*6][i])<.001));
    const [z0,z1]=result.limits(2);assert.equal(z0,0);assert.ok(z1>3.2&&z1<11);
    assert.deepEqual(exportStl(shape(source)),stl);
  }
});

test('sound drives physical geometry, not just decorative color',()=>{
  const a=shape([{rms:.04,brightness:120}]), b=shape([{rms:.25,brightness:1800}]);
  assert.notDeepEqual(a.grid,b.grid);
  assert.ok(inspect(exportStl(b)).volume>inspect(exportStl(a)).volume);
});

test('PCM decoder preserves left channel and rejects malformed input',()=>{
  const raw=Buffer.alloc(52);
  raw.write('RIFF',0);raw.writeUInt32LE(raw.length-8,4);raw.write('WAVEfmt ',8);
  raw.writeUInt32LE(16,16);raw.writeUInt16LE(1,20);raw.writeUInt16LE(2,22);raw.writeUInt32LE(16000,24);
  raw.writeUInt32LE(64000,28);raw.writeUInt16LE(4,32);raw.writeUInt16LE(16,34);
  raw.write('data',36);raw.writeUInt32LE(8,40);
  [-16384,8192,4096,-8192].forEach((v,i)=>raw.writeInt16LE(v,44+2*i));
  const result=decodeWav(raw);
  assert.equal(result.rate,16000);
  assert.deepEqual([...result.samples],[-.5,.125]);
  assert.throws(()=>decodeWav(raw.subarray(0,50)),/Truncated/);
  const corrupt=Buffer.from(raw);corrupt.writeUInt16LE(3,20);
  assert.throws(()=>decodeWav(corrupt),/16-bit PCM/);
});
