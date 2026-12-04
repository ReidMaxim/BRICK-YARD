export const H=16;
export function word(input){
  const value=input.trim().toUpperCase();
  if(!/^[A-Z]{1,6}$/.test(value))throw new Error('Use 1–6 letters A–Z per face.');
  return value;
}
const width=(mask)=>{
  const w=mask[0]?.length;
  if(!w||mask.length>64||w>160||mask.some(r=>r.length!==w||Array.from(r).some(n=>n!==0&&n!==1)))
    throw new Error('Invalid binary silhouette.');
  return w;
};
export function intersect(front, side){
  const x=width(front), y=width(side), h=front.length;
  if(h!==side.length)throw new Error('Silhouette heights must match.');
  const data=new Uint8Array(x*y*h);
  let count=0;
  for(let row=0;row<h;row++){
    if(front[row].some(Boolean)!==side[row].some(Boolean))throw new Error('The silhouettes need matching occupied rows.');
    for(let j=0;j<y;j++)if(side[row][j])for(let i=0;i<x;i++)if(front[row][i]){
      data[(row*y+j)*x+i]=1;count++;
    }
  }
  if(!count)throw new Error('The silhouettes contain no relief.');
  const has=(i,j,row)=>i>=0&&i<x&&j>=0&&j<y&&row>=0&&row<h&&data[(row*y+j)*x+i]===1;
  return {x,y,h,count,has};
}
export function proof({x,y,h,has}){
  const a=Array.from({length:h},()=>Array(x).fill(0));
  const b=Array.from({length:h},()=>Array(y).fill(0));
  for(let r=0;r<h;r++)for(let j=0;j<y;j++)for(let i=0;i<x;i++)if(has(i,j,r)){
    a[r][i]=1;b[r][j]=1;
  }
  return [a,b];
}
const faces=[
  {n:[-1,0,0],skip:[-1,0,0],c:'#84452e', p:[[0,0,0],[0,0,1],[0,1,1],[0,1,0]]},
  {n:[1,0,0],skip:[1,0,0],c:'#d27a42',p:[[1,0,0],[1,0,1],[1,1,1],[1,1,0]]},
  {n:[0,-1,0],skip:[0,-1,0],c:'#f3a450',p:[[0,0,0],[0,0,1],[1,0,1],[1,0,0]]},
  {n:[0,1,0],skip:[0,1,0],c:'#6c3425',p:[[0,1,0],[0,1,1],[1,1,1],[1,1,0]]},
  {n:[0,0,1],skip:[0,0,-1],c:'#ffce7d',p:[[0,0,1],[1,0,1],[1,1,1],[0,1,1]]}
];
export function surface({x,y,h,has,added=()=>false}){
  const all=[];
  for(let r=0;r<h;r++)for(let j=0;j<y;j++)for(let i=0;i<x;i++)if(has(i,j,r)){
    const z=h-1-r;
    for(const {n,skip,c,p} of faces)if(!has(i+skip[0],j+skip[1],r+skip[2]))
      all.push({n,c:added(i,j,r)?'#6bdcb7':c,center:[i+.5-x/2+n[0]*.5,j+.5-y/2+n[1]*.5,z+.5-h/2+n[2]*.5],
        points:p.map(([a,b,d])=>[i+a-x/2,j+b-y/2,z+d-h/2])});
  }
  return all;
}
// Classify face-connected pieces. Diagonal contacts are not welds.
export function pieceSizes({x,y,h,has}){
  const seen=new Uint8Array(x*y*h),queue=new Int32Array(seen.length),sizes=[];
  const id=(i,j,r)=>(r*y+j)*x+i;
  const directions=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
  for(let r=0;r<h;r++)for(let j=0;j<y;j++)for(let i=0;i<x;i++)if(has(i,j,r)&&!seen[id(i,j,r)]){
    const start=id(i,j,r);seen[start]=1;queue[0]=start;
    let size=1;
    for(let at=0;at<size;at++){
      const k=queue[at],a=k%x,b=Math.floor(k/x)%y,c=Math.floor(k/(x*y));
      for(const [dx,dy,dz] of directions){
        const u=a+dx,v=b+dy,w=c+dz;
        if(has(u,v,w)&&!seen[id(u,v,w)]){
          const n=id(u,v,w);seen[n]=1;queue[size++]=n;
        }
      }
    }
    sizes.push(size);
  }
  return sizes.sort((a,b)=>b-a);
}

// Deliberately simple, not an optimization: fill down each occupied column
// to a new rectangular base. Existing pixels are never removed.
export function ground(volume){
  const {x,y,h,has}=volume;
  const first=new Int16Array(x*y).fill(h);
  let count=x*y;
  for(let j=0;j<y;j++)for(let i=0;i<x;i++)for(let r=0;r<h;r++)if(has(i,j,r)){
    first[j*x+i]=r;count+=h-r;break;
  }
  const grounded=(i,j,r)=>i>=0&&i<x&&j>=0&&j<y&&r>=0&&r<=h&&r>=first[j*x+i];
  return {x,y,h:h+1,count,has:grounded,added:(i,j,r)=>grounded(i,j,r)&&!has(i,j,r)};
}

export function differences(before,after){
  return after.map((mask,k)=>mask.reduce((total,row,r)=>total+row.filter((value,c)=>value&&!before[k][r]?.[c]).length,0));
}

export function proofSheet(labels, projections){
  const texts=labels.map(word);
  const ink=['#f9b459','#72d6bc'];
  const art=projections.map((rows,i)=>{
    const w=width(rows);
    const scale=Math.min(10,540/w);
    const parts=[];
    for(let r=0;r<rows.length;r++)for(let c=0;c<w;c++)if(rows[r][c])
      parts.push(`M${c} ${r}h1v1h-1z`);
    return `<g transform="translate(${36+(540-w*scale)/2} ${108+i*220}) scale(${scale})"><path fill="${ink[i]}" d="${parts.join('')}"/></g>
    <text x="36" y="${97+i*220}" fill="${ink[i]}" font-family="monospace" font-size="15">${i===0?'00':'90'}° / ${texts[i]}</text>`;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="612" height="535" viewBox="0 0 612 535">
  <rect width="612" height="535" rx="14" fill="#19231f"/><text x="36" y="47" fill="#faf1da" font-family="serif" font-size="31">PARALLAX TYPE / PROOF</text>
  <rect x="32" y="75" width="548" height="208" rx="5" fill="none" stroke="#4b5a4f"/><rect x="32" y="295" width="548" height="208" rx="5" fill="none" stroke="#4b5a4f"/>${art.join('')}
  <text x="36" y="524" fill="#a0ad9d" font-family="monospace" font-size="11">BRICK-YARD / TWO PERPENDICULAR PROJECTIONS FROM ONE VOLUME</text></svg>\n`;
}
