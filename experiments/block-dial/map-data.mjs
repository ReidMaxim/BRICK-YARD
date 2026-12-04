// Versioned interchange. Consumers do not need the renderer or noise library.
export const MAP_FORMAT = 'brick-yard/block-dial-map@1';
const encoding = {road:0,park:1,building:2};

export function toMapData(model) {
  return {
    format:MAP_FORMAT, seed:model.seed,
    width:model.grid[0].length, height:model.grid.length,
    tiles:model.grid.flat().map(tile=>encoding[tile.kind]),
    floors:model.grid.flat().map(tile=>tile.floors??0),
    route:model.route.map(([x,y])=>[x,y]),
  };
}

export function validateMap(data) {
  const check=(ok,description)=>{ if(!ok) throw new TypeError('Invalid map: '+description); };
  check(data && data.format===MAP_FORMAT, 'unsupported format');
  const {width:w,height:h,seed,tiles,floors,route}=data;
  const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
  check(integer(seed,0,2147483647), 'seed');
  check(integer(w,1,64)&&integer(h,1,64),'dimensions');
  check(Array.isArray(tiles)&&tiles.length===w*h&&Array.from(tiles).every(x=>integer(x,0,2)),'tile grid');
  check(Array.isArray(floors)&&floors.length===w*h
    &&Array.from(floors).every((x,i)=>tiles[i]===2?integer(x,1,5):x===0),'building floors');
  check(Array.isArray(route)&&route.length>=2&&route.length<=w*h,'route length');
  const seen=new Set();
  for(let i=0;i<route.length;i++){
    const pt=route[i];
    check(Array.isArray(pt)&&pt.length===2&&integer(pt[0],0,w-1)&&integer(pt[1],0,h-1),'route coordinate');
    const [x,y]=pt,k=y*w+x;
    check(tiles[k]!==2,'route crosses building');
    check(!seen.has(k),'route repeats a tile');
    seen.add(k);
    if(i) check(Math.abs(x-route[i-1][0])+Math.abs(y-route[i-1][1])===1,'route jumps between tiles');
  }
  return data;
}

export function summarizeMap(input) {
  const {seed,width,height,tiles,route} = validateMap(input);
  const cells=tiles.map(x=>'.+#'[x]);
  route.forEach(([x,y],i)=>{cells[y*width+x]=i===0?'S':i===route.length-1?'F':'*';});
  const rows=Array.from({length:height},(_,i)=>cells.slice(i*width,(i+1)*width).join(''));
  return ['Seed '+seed+' | '+width+' × '+height+' | '+(route.length-1)+' walkable route steps', ...rows].join('\n');
}
