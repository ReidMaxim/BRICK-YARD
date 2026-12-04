// A greedy voxel scaffold. Search costs are local estimates, not an optimum
// for the completed volume. Projection cells already filled cost nothing.
export function bridge(volume){
  const {x,y,h,has}=volume,plane=x*y,n=plane*h;
  if(n>120000)throw Error('This relief is too large for the bridge study.');
  const filled=new Uint8Array(n),front=new Uint8Array(x*h),side=new Uint8Array(y*h);
  const linked=new Uint8Array(n),done=new Uint8Array(n);
  const connected=[];
  let count=0,joins=0;
  const place=k=>{
    const i=k%x,j=Math.floor(k/x)%y,r=Math.floor(k/plane);
    if(!filled[k]){filled[k]=1;count++;}
    front[r*x+i]=side[r*y+j]=1;
  };
  const neighbors=(k,visit)=>{
    const i=k%x,j=Math.floor(k/x)%y,r=Math.floor(k/plane);
    if(i)visit(k-1);
    if(i+1<x)visit(k+1);
    if(j)visit(k-x);
    if(j+1<y)visit(k+x);
    if(r)visit(k-plane);
    if(r+1<h)visit(k+plane);
  };
  for(let r=0;r<h;r++)for(let j=0;j<y;j++)for(let i=0;i<x;i++)if(has(i,j,r))place((r*y+j)*x+i);
  let core=[];
  for(let k=0;k<n;k++)if(filled[k]&&!done[k]){
    const q=[k];done[k]=1;
    for(let at=0;at<q.length;at++)neighbors(q[at],m=>{if(filled[m]&&!done[m]){done[m]=1;q.push(m);}});
    if(q.length>core.length)core=q;
  }
  if(!core.length)throw Error('There is no solid material to connect.');
  function add(m){if(!linked[m]){linked[m]=1;connected.push(m);}}
  for(const k of core)add(k);
  const distances=new Float64Array(n),previous=new Int32Array(n);
  while(connected.length<count){
    if(++joins>256)throw Error('Too many separate pieces for a browser bridge study.');
    const heap=[];
    function push(id,cost){
      const value=[cost,id];let at=heap.length;
      heap.push(value);
      while(at){
        const parent=(at-1)>>1;
        if(heap[parent][0]<=cost)break;
        heap[at]=heap[parent];at=parent;
      }
      heap[at]=value;
    }
    function pop(){
      const first=heap[0],tail=heap.pop();
      if(!heap.length)return first;
      let at=0;
      while(at*2+1<heap.length){
        let child=at*2+1;
        if(child+1<heap.length&&heap[child+1][0]<heap[child][0])child++;
        if(heap[child][0]>=tail[0])break;
        heap[at]=heap[child];at=child;
      }
      heap[at]=tail;return first;
    }
    distances.fill(Infinity);previous.fill(-1);
    function offer(next,from,care){
      if(linked[next])return;
      const i=next%x,j=Math.floor(next/x)%y,r=Math.floor(next/plane);
      const weight=filled[next]?0:1+32*(2-front[r*x+i]-side[r*y+j]);
      const total=care+weight;
      if(total<distances[next]){
        distances[next]=total;previous[next]=from;push(next,total);
      }
    }
    for(const k of connected)neighbors(k,m=>offer(m,k,0));
    let found=-1;
    while(heap.length){
      const [risk,k]=pop();
      if(risk!==distances[k])continue;
      if(filled[k]){found=k;break;}
      neighbors(k,m=>offer(m,k,risk));
    }
    if(found<0)throw Error('Could not reach another piece.');
    const before=connected.length;
    for(let k=found;!linked[k];k=previous[k]){place(k);add(k);}
    for(let i=before;i<connected.length;i++)neighbors(connected[i],m=>{if(filled[m])add(m);});
  }
  const solid=(i,j,r)=>i>=0&&i<x&&j>=0&&j<y&&r>=0&&r<h&&filled[(r*y+j)*x+i]===1;
  return {x,y,h,count,has:solid,added:(i,j,r)=>solid(i,j,r)&&!has(i,j,r)};
}
