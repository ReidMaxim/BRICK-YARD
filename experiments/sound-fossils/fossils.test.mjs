import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyze,crossSection,demo} from './fossils.mjs';

test('actual source offsets are contiguous and limited to eight seconds',()=>{
  const x=analyze(new Float32Array(90000),8000);
  assert.deepEqual(x.map(y=>[y.start,y.end]),Array.from({length:8},(_,i)=>[i,i+1]));
  assert.deepEqual(analyze(new Float32Array(8050),8000).map(y=>y.end),[1,1.00625]);
});

test('quiet bass and loud treble alter the same terrain features predictably',()=>{
  const rate=16000;
  const tone=(f,a)=>Float32Array.from({length:rate},(_,i)=>a*Math.sin(2*Math.PI*f*i/rate));
  const bass=analyze(tone(160,.1),rate)[0], treble=analyze(tone(2200,.4),rate)[0];
  assert.ok(treble.rms>3.5*bass.rms);
  assert.ok(treble.brightness>bass.brightness+1000);
  const one=crossSection([bass])[0], two=crossSection([treble])[0];
  assert.notEqual(one.color,two.color);
  assert.notEqual(one.points,two.points);
});

test('quiet audio remains valid and sample demo is deterministic',()=>{
  const quiet=analyze(new Float32Array(8000),8000);
  assert.equal(quiet[0].brightness,0);
  assert.ok(!crossSection(quiet)[0].points.includes('NaN'));
  assert.deepEqual(crossSection(analyze(demo(16000),16000)),crossSection(analyze(demo(16000),16000)));
});

test('invalid PCM is rejected',()=>{
  assert.throws(()=>analyze(new Float32Array([NaN]),8000),/invalid samples/);
  assert.throws(()=>analyze(new Float32Array(),8000),/Expected PCM/);
});
