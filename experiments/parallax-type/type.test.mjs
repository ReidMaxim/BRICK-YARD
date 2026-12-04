import {bridge} from './bridge.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {word,intersect,proof,surface,proofSheet,pieceSizes,ground,differences} from './type.mjs';

test('re-projects both input masks exactly across sparse rows',()=>{
  for(let n=1;n<=80;n++){
    const masks=[n%11+2,n%7+2].map((w,k)=>Array.from({length:8},(_,r)=>
      Array.from({length:w},(_,c)=>r!==3&&(c===(n+r+k)%w||(c*31+r*11+n+k)%5<2)?1:0)));
    const volume=intersect(...masks);
    assert.deepEqual(proof(volume),masks);
    assert.equal(volume.count,masks[0].reduce((sum,row,r)=>sum+row.filter(Boolean).length*masks[1][r].filter(Boolean).length,0));
  }
});
test('letters and incompatible masks are checked without truncation',()=>{
  assert.equal(word(' noise '),'NOISE');
  for(const t of ['', '<svg>', 'ABC123', 'abcdefg'])assert.throws(()=>word(t));
  assert.throws(()=>intersect([[1],[0]],[[1],[1]]),/matching occupied rows/);
  assert.throws(()=>intersect([[0]],[[0]]),/no relief/);
  assert.throws(()=>intersect([[2]],[[1]]),/Invalid binary/);
});
test('surface omits adjacent faces and emits exposed top',()=>{
  const one=intersect([[1]],[[1]]);
  assert.equal(surface(one).length,5);
  const adjacent=intersect([[1,1]],[[1]]);
  assert.equal(surface(adjacent).length,8);
  assert.equal(surface(adjacent).filter(f=>f.n[0]===1).length,1);
});
test('print proof contains actual voxel projections, not a font dependency',()=>{
  const data=proof(intersect([[1,0],[1,1]],[[0,1,1],[1,0,1]]));
  const svg=proofSheet(['A','B'],data);
  assert.match(svg,/00° \/ A/);
  assert.match(svg,/90° \/ B/);
  assert.match(svg,/M2 1h1v1h-1z/);
  assert.throws(()=>proofSheet(['<a>','B'],data));
});

test('diagonal contacts are disconnected and ground is contiguous',()=>{
  const raw=intersect([[1,0],[0,1]],[[1,0],[0,1]]);
  assert.deepEqual(pieceSizes(raw),[1,1]);
  const study=ground(raw);
  assert.deepEqual(pieceSizes(study),[7]);
  assert.deepEqual(differences(proof(raw),proof(study)),[3,3]);
  assert.equal(study.added(0,0,1),true);
  assert.equal(study.added(0,0,0),false);
});

test('plinth study connects each column without removing either word',()=>{
  for(let n=1;n<=60;n++){
    const masks=[n%12+2,n%7+2].map((w,k)=>Array.from({length:8},(_,r)=>
      Array.from({length:w},(_,c)=>r!==3&&(c===(n+r+k)%w||(c*31+r*11+n+k)%5<2)?1:0)));
    const raw=intersect(...masks), study=ground(raw);
    assert.deepEqual(pieceSizes(study),[study.count]);
    const rays=proof(study);
    masks.forEach((rows,k)=>rows.forEach((row,r)=>row.forEach((v,c)=>assert.ok(rays[k][r][c]>=v))));
  }
});

test('sparse bridge search connects disjoint pieces without deleting source voxels',()=>{
  const front=[[1,0,0,0,1],[1,0,1,0,0],[0,0,1,0,1]];
  const side=[[1,0,1],[0,1,0],[1,0,1]];
  const old=intersect(front,side),b=bridge(old);
  assert.equal(pieceSizes(b).length,1);
  assert.equal(b.h,old.h);
  assert.ok(b.count>old.count);
  let checked=0;
  for(let r=0;r<b.h;r++)for(let i=0;i<b.x;i++)for(let j=0;j<b.y;j++){
    if(old.has(i,j,r))assert.ok(b.has(i,j,r));
    if(b.added(i,j,r)){assert.ok(!old.has(i,j,r));checked++;}
  }
  assert.equal(checked,b.count-old.count);
  const [a,c]=proof(b), masks=[front,side];
  for(const [v,m] of [a,c].entries())for(let r=0;r<m.length;r++)
    for(let k=0;k<m[r].length;k++)if(masks[v][r][k])assert.equal(m[r][k],1);
});
test('an already connected shape needs no bridges',()=>{
  const exact=intersect([[1,1],[1,1]],[[1,1],[1,1]]);
  const b=bridge(exact);assert.equal(b.count,exact.count);
  assert.deepEqual(proof(b),proof(exact));
});
