import {test} from 'node:test';
import assert from 'node:assert/strict';
import init from 'sql.js';
import {buildCase,claim,evidence,fmt} from './case.mjs';

const SQL=await init();
test('150 seeded cases have one proof and distinct one-clue decoys',()=>{
  const winners=new Set();
  for(let seed=1;seed<=150;seed++){
    const board=buildCase(SQL,seed);
    try {
      const raw=evidence(board,0,0);
      assert.equal(raw.aligned,false);
      const snapshot=evidence(board,...raw.clocks.map(c=>board.bell-c.reading));
      const result=snapshot.prints.map(row=>claim(snapshot,row.id));
      assert.deepEqual(result.slice().sort(),['proved','ribbon','timing','timing']);
      winners.add(result.indexOf('proved'));
      assert.equal(claim(raw,1),'unsynced');
    }finally{board.db.close();}
  }
  assert.equal(winners.size,4);
});
test('same number recreates the same fictional evidence, correction does not rewrite originals',()=>{
  const a=buildCase(SQL,77), b=buildCase(SQL,77);
  try{
    const raw=evidence(a,0,0);assert.deepEqual(raw,evidence(b,0,0));
    const shifted=evidence(a,-3,6);assert.equal(raw.swap.reading,shifted.swap.reading);
    assert.deepEqual(raw.prints.map(x=>x.reading),shifted.prints.map(x=>x.reading));
    assert.deepEqual(raw,evidence(a,0,0));
  }finally{a.db.close();b.db.close();}
});
test('reject invalid inputs and handle minute-to-hour edges',()=>{
  assert.throws(()=>buildCase(SQL,'1'),RangeError);
  const board=buildCase(SQL,1);
  try{assert.throws(()=>evidence(board,11,0),RangeError);assert.equal(fmt(1199),'19:59');assert.equal(fmt(1200),'20:00');}
  finally{board.db.close();}
});
