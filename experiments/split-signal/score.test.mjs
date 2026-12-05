import test from 'node:test';
import assert from 'node:assert/strict';
import {assemble,events,midi} from './score.mjs';

test('offline replicas converge and retain alternative pitches in either merge order',()=>{
  const forward=assemble(), backward=assemble(undefined,true);
  assert.deepEqual(forward,backward);
  assert.deepEqual(forward.conflicts,[3,6,10,14]);
  assert.deepEqual(forward.union[3].choices,[65,69]);
  assert.deepEqual(forward.union[1].choices,[57]);
  assert.deepEqual(forward.union[5].choices,[62]);
});
test('disagreements become simultaneous notes without changing the merge',()=>{
  const score=assemble();
  assert.equal(events(score,'winner').filter(e=>e.slot===3).length,1);
  assert.deepEqual(events(score,'duet').filter(e=>e.slot===3).map(e=>[e.pitch,e.channel]),[[65,1],[69,2]]);
  const agree=assemble({left:{3:66},right:{3:66}});
  assert.equal(agree.conflicts.length,0);
  const silence=assemble({left:{3:0},right:{3:66}});
  assert.deepEqual(silence.union[3].choices,[0,66]);
  assert.equal(events(silence,'duet').filter(e=>e.slot===3).length,1);
});
test('rejects malformed edits and unknown modes',()=>{
  for(const edits of [{left:{16:69},right:{}},{left:[],right:{}},{left:{3:'C4'},right:{}},{left:{3:98},right:{}},null]){
    assert.throws(()=>assemble(edits));
  }
  assert.throws(()=>events(assemble(),'unknown'));
});
test('MIDI artifacts are reproducible, with a distinct duet',()=>{
  assert.deepEqual(midi(assemble(),'duet'),midi(assemble(undefined,true),'duet'));
  assert.notDeepEqual(midi(assemble(),'duet'),midi(assemble(),'winner'));
  assert.equal(Buffer.from(midi(assemble(),'duet').subarray(0,4)).toString(),'MThd');
});
