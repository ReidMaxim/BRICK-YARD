import FastNoiseLite from './node_modules/fastnoise-lite/FastNoiseLite.js';

export const SIZE = 13;
export const DEFAULT_SEED = 2004;
const nodes = [[0,4],[4,0],[4,12],[12,8]];
const palette = {
  brick:['#ad7062','#774953','#e3a383'], slate:['#547987','#3d525f','#7da4a8'],
  cream:['#9b9c81','#6e7966','#d5c4a0'], teal:['#53766d','#415e58','#91af91'],
};
const NEIGHBORS = [[0,1],[1,0],[0,-1],[-1,0]];
const OPEN = new Set(['road','park']);

export function parseSeed(raw) {
  const s = String(raw);
  if (!/^\d{1,10}$/.test(s)) throw new RangeError('Enter a seed from 0 to 2147483647.');
  const n = Number(s);
  if (n > 2147483647) throw new RangeError('Enter a seed from 0 to 2147483647.');
  return n;
}

const hash = (seed,x,y) => {
  let h = (seed ^ Math.imul(374761393,x+1) ^ Math.imul(668265263,y+1)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function generate(raw) {
  const seed = parseSeed(raw);
  const noise = new FastNoiseLite(seed);
  noise.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
  noise.SetFrequency(0.115);
  const grid = Array.from({length:SIZE}, (_,y)=>Array.from({length:SIZE}, (_,x)=>{
    if (x % 4 === 0 || y % 4 === 0) return {x,y,kind:'road'};
    const signal = noise.GetNoise(x,y);
    const h = hash(seed,x,y);
    if (signal < -0.30 || (x%4===2 && y%4===2)) return {x,y,kind:'park',tree:h>0.23};
    const shops = (x%4===1 || y%4===1) && h > .49;
    return {x,y,kind:'building',shop:shops,style:Object.keys(palette)[Math.floor(h*4)],
            floors:Math.min(5,1+Math.floor(Math.max(0,signal+0.45)*3+h)), trim:h};
  }));
  const a = seed % nodes.length;
  const b = (a + 1 + (Math.floor(seed/4) % (nodes.length-1))) % nodes.length;
  const route = traceRoute(grid,nodes[a],nodes[b]);
  return {seed,grid,route};
}

export function traceRoute(grid, from, to) {
  const key=([x,y]) => y*SIZE+x;
  const walk=([x,y]) => OPEN.has(grid[y]?.[x]?.kind);
  if (!walk(from) || !walk(to)) return [];
  const queue=[from], prev = new Map([[key(from), null]]);
  for(let n=0;n<queue.length;n++) {
    const at=queue[n];
    if (key(at)===key(to)) {
      const path=[at];
      while (prev.get(key(path.at(-1)))) path.push(prev.get(key(path.at(-1))));
      return path.reverse();
    }
    for (const [dx,dy] of NEIGHBORS) {
      const next=[at[0]+dx,at[1]+dy];
      if (!walk(next) || prev.has(key(next))) continue;
      prev.set(key(next),at);
      queue.push(next);
    }
  }
  return [];
}

const XY = (x,y,z=0) => [+(480+(x-y)*31).toFixed(1), +(126+(x+y)*17-z).toFixed(1)];
const poly = (points, fill, extra='') => `<polygon points="${points.map(p=>XY(...p).join(',')).join(' ')}" fill="${fill}" ${extra}/>`;
const line = (a,b,stroke,w=1,extra='') => {
  const [x1,y1]=XY(...a), [x2,y2]=XY(...b);
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${w}" ${extra}/>`;
};
const disk = (x,y,z,r,color) => {
  const [cx,cy]=XY(x,y,z);
  return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>`;
};
const floor = (x,y,s,fill,z=0) => poly([[x,y,z],[x+s,y,z],[x+s,y+s,z],[x,y+s,z]],fill);

export function render({seed,grid,route}, showRoute=true) {
  const ground = [], objects=[];
  const tiles=grid.flat().sort((a,b)=>(a.x+a.y)-(b.x+b.y)||a.y-b.y);
  ground.push(poly([[13,0],[13,13],[13,13,-15],[13,0,-15]],'#0a1523'));
  ground.push(poly([[0,13],[13,13],[13,13,-15],[0,13,-15]],'#111a27'));
  for (const t of tiles) {
    const {x,y}=t;
    ground.push(floor(x,y,1,t.kind==='road'?'#29394b':'#55645f'));
    if(t.kind==='road'){
      if(x%4===0 && y%4!==0) ground.push(line([x+.5,y+.18],[x+.5,y+.80],'#80908c',1.3,'stroke-dasharray="4 5"'));
      if(y%4===0 && x%4!==0) ground.push(line([x+.18,y+.5],[x+.80,y+.5],'#80908c',1.3,'stroke-dasharray="4 5"'));
      if(x%4===0 && y%4===0) ground.push(floor(x+.40,y+.40,.20,'#465362'));
      continue;
    }
    ground.push(floor(x+.06,y+.06,.88,t.kind==='park'?'#415653':'#68706c',1));
    if(t.kind==='park'){
      ground.push(line([x+.15,y+.5],[x+.85,y+.5],'#9b9d86',2));
      if(t.tree) objects.push(line([x+.48,y+.48],[x+.48,y+.48,15],'#b68971',2),
        disk(x+.48,y+.48,15,8,'#3e8479'),disk(x+.42,y+.45,20,5,'#71aa7e'));
      continue;
    }
    const h=t.floors*14+4, x0=x+.13,y0=y+.16,x1=x+.86,y1=y+.87;
    const [front, side, roof]=palette[t.style];
    objects.push(
      poly([[x0,y1],[x1,y1],[x1,y1,h],[x0,y1,h]],front),
      poly([[x1,y0],[x1,y1],[x1,y1,h],[x1,y0,h]],side),
      poly([[x0,y0,h],[x1,y0,h],[x1,y1,h],[x0,y1,h]],roof,'stroke="#D9C9A5" stroke-opacity=".23"'));
    for(let story=0;story<t.floors;story++){
      for(let k=0;k<2;k++){
        const z=6+story*14;
        const xa=x0+.14+k*.31,ya=y0+.13+k*.30;
        const lit=(k + story + Math.round(t.trim*7))%3!==0;
        objects.push(poly([[xa,y1,z],[xa+.12,y1,z],[xa+.12,y1,z+5],[xa,y1,z+5]],lit?'#ffda8b':'#263a48'));
        objects.push(poly([[x1,ya,z],[x1,ya+.12,z],[x1,ya+.12,z+5],[x1,ya,z+5]],lit?'#d9a46a':'#253844'));
      }
    }
    if(t.shop) {
      objects.push(poly([[x0,y1,9],[x1,y1,9],[x1,y1+.1,7],[x0,y1+.1,7]], '#eb7664'));
    } else if(t.trim>.65) {
      objects.push(floor(x+.40,y+.30,.24,'#263b47',h+1));
    }
  }
  const guides=[];
  if(showRoute && route.length){
    const linePts=route.map(([x,y])=>XY(x+.5,y+.5,1).join(',')).join(' ');
    guides.push(`<polyline points="${linePts}" fill="none" stroke="#171c28" stroke-width="10" stroke-linejoin="round"/>`,
      `<polyline points="${linePts}" fill="none" stroke="#ffd86b" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`);
    for(const p of [route[0],route.at(-1)]) guides.push(disk(p[0]+.5,p[1]+.5,1,8,'#ffd86b'),disk(p[0]+.5,p[1]+.5,1,3,'#182233'));
  }
  const footer=`<text x="44" y="647" fill="#a3bdbd" font-family="monospace" font-size="13" letter-spacing="2">SEED ${seed}  •  ${route.length-1} STREET STEPS  •  BLOCK DIAL / BRICK-YARD</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 680" role="img" aria-label="Isometric neighborhood generated from seed ${seed}"><defs><radialGradient id="bg" cx="55%" cy="43%"><stop stop-color="#344f5c"/><stop offset="1" stop-color="#111727"/></radialGradient></defs><rect width="960" height="680" fill="url(#bg)"/><path d="M44 60H916 M44 617H916" stroke="#687c87" opacity=".55"/><text x="44" y="41" fill="#ffd86b" font-family="monospace" font-size="16" letter-spacing="3">BLOCK DIAL    /    NEIGHBORHOOD STUDIES</text>${ground.join('')}${guides.join('')}${objects.join('')}${footer}</svg>`;
}
