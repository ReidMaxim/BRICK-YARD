import assert from 'node:assert/strict';
import {test} from 'node:test';
import {generate} from './block.mjs';
import {startCourier,stepCourier} from './courier-core.mjs';
import {toMapData} from './map-data.mjs';

const move = ([x,y],[a,b])=>a>x?'east':a<x?'west':b>y?'south':'north';

test('a real consumer completes 200 maps without regenerating during play',()=>{
  for(let i=0;i<200;i++){
    const data=JSON.parse(JSON.stringify(toMapData(generate(2017*i))));
    let state=startCourier(data);
    for(let j=1;j<data.route.length;j++)state=stepCourier(state,move(data.route[j-1],data.route[j]));
    assert.equal(state.finish,true);
    assert.equal(state.moves,data.route.length-1);
    assert.equal(stepCourier(state,'west'),state);
  }
});

test('wall and world bounds block movement without counting steps',()=>{
  const data=toMapData(generate(2004));
  let state=startCourier(data);
  state=stepCourier(state,'west');
  assert.deepEqual([state.x,state.y,state.moves,state.feedback],[0,4,0,'Blocked']);
  state=stepCourier(state,'east');
  state=stepCourier(state,'north');
  assert.deepEqual([state.x,state.y,state.moves,state.feedback],[1,4,1,'Blocked']);
});
