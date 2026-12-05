import test from 'node:test';
import assert from 'node:assert/strict';
import {writeCard,readCard,sameSeed,CARD_LIMIT} from './branch-card.mjs';
import {original,BPM,assemble,events} from './score.mjs';

const seed={notes:[...original],bpm:BPM};
test('one portable card carries the exact seed and edits, including silence',()=>{
  const out=writeCard(seed,{0:0,3:70});
  const opened=readCard(out);
  assert.deepEqual(opened.edits,{0:0,3:70});
  assert.ok(sameSeed(opened.seed,seed));
  assert.equal(out,writeCard(opened.seed,opened.edits));
  assert.ok(!sameSeed(opened.seed,{...seed,bpm:100}));
  assert.ok(!sameSeed(opened.seed,{...seed,notes:seed.notes.map((n,i)=>i===0?48:n)}));
});
test('disagreement survives a pair of separately exported cards',()=>{
  const a=readCard(writeCard(seed,{3:61})),b=readCard(writeCard(seed,{3:73}));
  assert.ok(sameSeed(a.seed,b.seed));
  const score=assemble({left:a.edits,right:b.edits},false,a.seed);
  assert.deepEqual(score.conflicts,[3]);
  assert.deepEqual(events(score,'duet').filter(n=>n.slot===3).map(n=>n.pitch),[61,73]);
});
test('does not accept unrelated files or invalid cards',()=>{
  assert.throws(()=>readCard('['),/could not be read/);
  assert.throws(()=>readCard(' '.repeat(CARD_LIMIT+1)),/2 KB/);
  assert.throws(()=>readCard('{}'),/Not a Split Signal/);
  assert.throws(()=>writeCard({...seed,bpm:-1},{}),/invalid starting/);
  assert.throws(()=>writeCard(seed,{20:60}),/invalid edits/);
  assert.throws(()=>writeCard(seed,{'4':500}),/invalid edits/);
});
