import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyze,crossSection,demo,layerWave} from './fossils.mjs';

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

test('a later window retains absolute offsets including its partial last layer',()=>{
  const p=new Float32Array(9600);
  assert.deepEqual(analyze(p,8000,128000).map(x=>[x.start,x.end]),[[16,17],[17,17.2]]);
  assert.throws(()=>analyze(p,8000,-1),/frame offset/);
});

test('WAV stores exact selected PCM bounds, clipped int16 and stereo order',()=>{
  const wav=layerWave([Float32Array.of(.2,-1.2,.5,0),Float32Array.of(.3,1.2,-.5,0)],8000,1,3);
  const view=new DataView(wav.buffer);
  assert.equal(new TextDecoder().decode(wav.slice(0,4)),'RIFF');
  assert.equal(view.getUint32(4,true)+8,wav.length);
  assert.equal(new TextDecoder().decode(wav.slice(8,16)),'WAVEfmt ');
  assert.equal(view.getUint16(20,true),1);assert.equal(view.getUint16(22,true),2);
  assert.equal(view.getUint32(24,true),8000);assert.equal(view.getUint32(28,true),32000);
  assert.equal(view.getUint16(32,true),4);assert.equal(view.getUint16(34,true),16);
  assert.equal(new TextDecoder().decode(wav.slice(36,40)),'data');
  assert.equal(view.getUint32(40,true),8);
  assert.deepEqual([44,46,48,50].map(i=>view.getInt16(i,true)),[-32768,32767,16384,-16384]);
  assert.throws(()=>layerWave([new Float32Array(8100)],8000,0,8001),/interval/);
  assert.throws(()=>layerWave([Float32Array.of(NaN)],8000,0,1),/invalid audio/);
  assert.throws(()=>layerWave(Array.from({length:3},()=>Float32Array.of(1)),8000,0,1),/mono or stereo/);
});
