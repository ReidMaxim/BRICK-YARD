import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generate} from './block.mjs';
import {summarizeMap,toMapData,validateMap} from './map-data.mjs';

test('200 seeds serialize with no generator dependency on the replay path',()=>{
  for(let i=0;i<200;i++){
    const map=toMapData(generate(i*71291));
    const roundtrip=JSON.parse(JSON.stringify(map));
    assert.deepEqual(validateMap(roundtrip),map);
    const [header,...rows]=summarizeMap(roundtrip).split('\n');
    assert.match(header,new RegExp('Seed '+map.seed+' \\|'));
    assert.equal(rows.length,map.height);
    assert.equal(rows.join('').replace(/[SF*]/g,'').length,map.tiles.length-map.route.length);
  }
});

test('rejects schema drift, invalid floor counts, walls and nonadjacent steps',()=>{
  const sample=()=>toMapData(generate(2004));
  const edits=[
    [x=>x.format='old-format', /unsupported format/],
    [x=>x.tiles.pop(), /tile grid/],
    [x=>x.floors[x.tiles.indexOf(0)]=2, /building floors/],
    [x=>{const [a,b]=x.route[1], i=b*x.width+a; x.tiles[i]=2; x.floors[i]=1;}, /crosses building/],
    [x=>x.route.splice(1,1), /jumps/],
    [x=>x.route[1]=[99,99], /coordinate/],
  ];
  for(const [edit,error] of edits){const x=sample();edit(x);assert.throws(()=>validateMap(x),error);}
});
