// Four switches, six nets. Exhaustively evaluate the 16 masks, then find the
// shortest legal sequence of single folds. No downloaded code on the page.
const foldWorkshop=(()=>{
  const nets=['A','a','B','b','R','S'];
  const format='brick-yard/fold-frequency@1',limit=2048;
  function path(neighbors,a,b){
    const q=[[a]],seen=new Set([a]);
    for(let i=0;i<q.length;i++){
      const p=q[i],v=p.at(-1);
      if(v===b)return p;
      for(const n of neighbors[v])if(!seen.has(n)){seen.add(n);q.push([...p,n]);}
    }
    return [];
  }
  function state(contacts,mask){
    const neighbors=Object.fromEntries(nets.map(n=>[n,[]]));
    contacts.forEach((positions,i)=>{
      const [a,b]=positions[mask>>i&1];neighbors[a].push(b);neighbors[b].push(a);
    });
    const paths=[path(neighbors,'A','a'),path(neighbors,'B','b')];
    const crossed=['A','a'].some(a=>['B','b'].some(b=>path(neighbors,a,b).length));
    return {paths,short:crossed,won:paths.every(p=>p.length>0)&&!crossed};
  }
  const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  function verify(raw){
    if(!exact(raw,['format','start','mode','contacts'])||raw.format!==format||
       !Number.isInteger(raw.start)||raw.start<0||raw.start>15||
       !['dispatch','live'].includes(raw.mode))throw Error('Not a Fold Frequency workshop board.');
    const array=(xs,length)=>Array.isArray(xs)&&xs.length===length;
    if(!array(raw.contacts,4)||raw.contacts.some(two=>!array(two,2)||
      two.some(pair=>!array(pair,2)||pair.some(n=>!nets.includes(n))||pair[0]===pair[1])))
      throw Error('Every position needs two different letters.');
    const {start,mode}=raw,contacts=raw.contacts.map(two=>two.map(pair=>[...pair]));
    const states=Array.from({length:16},(_,n)=>state(contacts,n));
    const goals=states.map((s,m)=>s.won?m:-1).filter(m=>m>=0);
    if(goals.length!==1)throw Error(goals.length?'Several endings deliver both messages. Aim for one.':'No fold arrangement delivers both messages.');
    const goal=goals[0],safe=m=>mode==='dispatch'||(!states[m].short&&states[m].paths[0].length>0);
    if(!safe(start))throw Error('Live relay must start with Amber connected and no crossed signals.');
    const q=[[start]],seen=new Set([start]);
    for(let i=0;i<q.length;i++){
      const path=q[i],m=path.at(-1);
      if(m===goal){
        const optimal=path.length-1;
        if(optimal<2)throw Error('Choose a start that needs at least two folds.');
        const direct=(start^goal).toString(2).replaceAll('0','').length;
        return {format,start,mode,contacts,states,optimal,direct,goal};
      }
      for(let bit=0;bit<4;bit++){
        const next=m^(1<<bit);
        if(safe(next)&&!seen.has(next)){seen.add(next);q.push([...path,next]);}
      }
    }
    throw Error('There is no legal route that keeps Amber connected.');
  }
  function read(text){
    if(new TextEncoder().encode(text).length>limit)throw Error('Keep a workshop board file under 2 KB.');
    let data;
    try{data=JSON.parse(text);}
    catch{throw Error('Could not read that workshop board file.');}
    return verify(data);
  }
  function write({start,mode,contacts}){
    return JSON.stringify({format,start,mode,contacts},null,2)+'\n';
  }
  return {nets,format,limit,state,verify,read,write};
})();
