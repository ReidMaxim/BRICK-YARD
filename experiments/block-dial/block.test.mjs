import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {generate, parseSeed, render, SIZE} from './block.mjs';

test('seed range and deterministic output', () => {
  for (const bad of ['-1','1.2','<b>','-0','2147483648','']) assert.throws(()=>parseSeed(bad),RangeError);
  assert.equal(parseSeed('2147483647'),2147483647);
  assert.deepEqual(generate('0002004'),generate(2004));
  assert.notDeepEqual(generate(2004).grid,generate(2005).grid);
  const digest=createHash('sha256').update(JSON.stringify(generate(2004))).digest('hex');
  assert.equal(digest, '96db775bd68c29f601b6c9815ffbe182d1ef189b5d1747ed125710a793ed087b');
});

test('200 seeds preserve traversable routes and road geometry', () => {
  for(let seed=0;seed<200;seed++){
    const {grid,route}=generate(seed*249541);
    assert.equal(grid.length,SIZE);
    assert.ok(route.length>=5);
    const ends=[route[0],route.at(-1)];
    assert.equal(route.length, 1 + Math.abs(ends[0][0]-ends[1][0])+Math.abs(ends[0][1]-ends[1][1]));
    for(const [i,[x,y]] of route.entries()){
      assert.ok(['road','park'].includes(grid[y][x].kind));
      if(i) assert.equal(Math.abs(route[i-1][0]-x)+Math.abs(route[i-1][1]-y),1);
    }
    for(const tile of grid.flat()){
      if(tile.x%4===0 || tile.y%4===0) assert.equal(tile.kind,'road');
      if(tile.kind==='building') assert.ok(tile.floors>=1 && tile.floors<=5);
    }
  }
});

test('SVG deterministic, route toggles, no external assets', () => {
  const model=generate(2004);
  assert.equal(render(model),render(generate(2004)));
  assert.match(render(model),/<polyline/);
  assert.doesNotMatch(render(model,false),/<polyline/);
  assert.doesNotMatch(render(model),/\bhref=|<script/i);
});
