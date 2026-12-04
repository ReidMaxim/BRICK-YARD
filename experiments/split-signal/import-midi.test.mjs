import test from 'node:test';
import assert from 'node:assert/strict';
import MIDIFile from 'midi-file';
import {importMidi} from './import-midi.mjs';
import {assemble,events,midi} from './score.mjs';

const on=(n,deltaTime=0,channel=0)=>({type:'noteOn',noteNumber:n,velocity:80,deltaTime,channel});
const off=(n,deltaTime=20,channel=0)=>({type:'noteOff',noteNumber:n,velocity:0,deltaTime,channel});
const tempo=(microsecondsPerBeat=600000,deltaTime=0)=>({type:'setTempo',microsecondsPerBeat,deltaTime});
const files=(events,opts={})=>new Uint8Array(MIDIFile.writeMidi({
  header:{format:0,ticksPerBeat:480,...opts},
  tracks:[events.concat({type:'endOfTrack',deltaTime:0})]
}));
test('imports rests, pitches and tempo; canonical export reimports as the same 16-step seed',()=>{
  const seed=importMidi(files([tempo(),on(62,240),off(62),on(71,220),off(71)]));
  assert.equal(seed.amount,2);assert.equal(seed.bpm,100);
  assert.deepEqual(seed.notes.slice(0,5),[0,62,71,0,0]);assert.equal(seed.notes.length,16);
  const score=assemble({left:{1:63},right:{1:65}},false,seed);
  assert.deepEqual(events(score,'duet').map(x=>[x.slot,x.pitch]),[[1,63],[1,65],[2,71]]);
  assert.deepEqual(importMidi(midi(score,'base')),seed);
});
test('rejects unsupported grids, pitches, drums, chords and tempo changes',()=>{
  assert.throws(()=>importMidi(files([on(60,5),off(60)])),/eighth-note/);
  assert.throws(()=>importMidi(files([on(60,3840),off(60)])),/16 steps/);
  assert.throws(()=>importMidi(files([on(90),off(90)])),/C3 and B5/);
  assert.throws(()=>importMidi(files([on(60,0,9),off(60,20,9)])),/drums/);
  assert.throws(()=>importMidi(files([on(60),on(64),off(60),off(64)])),/chords/);
  assert.throws(()=>importMidi(files([tempo(),on(60),off(60),tempo(500000,10)])),/fixed tempo/);
  assert.throws(()=>importMidi(files([tempo(3000000),on(60),off(60)])),/40 and 240/);
  assert.throws(()=>importMidi(files([on(60)])),/unfinished/);
});
test('rejects wrong framing and incomplete inputs',()=>{
  assert.throws(()=>importMidi(Uint8Array.of(0)),/Standard MIDI/);
  assert.throws(()=>importMidi(files([on(60),off(60)]).slice(0,-1)),/incomplete/);
  assert.throws(()=>importMidi(new Uint8Array(8193)),/8 KB/);
});
