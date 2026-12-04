import {validateMap} from './map-data.mjs';
const dirs = { north:[0,-1], east:[1,0], south:[0,1], west:[-1,0] };
export function startCourier(input) {
  const map = validateMap(input);
  const [x,y] = map.route[0];
  return {map,x,y,moves:0,finish:false,feedback:'Head for the gold drop-off'};
}
export function stepCourier(state,direction) {
  if (state.finish || !Object.hasOwn(dirs,direction)) return state;
  const {map}=state,[dx,dy]=dirs[direction], x=state.x+dx,y=state.y+dy;
  if(x<0||y<0||x>=map.width||y>=map.height||map.tiles[y*map.width+x]===2)
    return {...state,feedback:'Blocked'};
  const [gx,gy]=map.route.at(-1), finish=x===gx&&y===gy;
  return {...state,x,y,moves:state.moves+1,finish,feedback:finish?'Delivery complete':'On the move'};
}
