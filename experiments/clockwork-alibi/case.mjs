const PEOPLE=['Inez Vale','Milo North','Nori Finch','Rhea Moss'];
const RIBBONS=['Amber','Violet','Slate','Copper','Teal'];
const mix=(seed,salt)=>{
  let n=(seed+Math.imul(salt,0x9e3779b9))>>>0;
  n=Math.imul(n^(n>>>16),0x21f0aaad); n=Math.imul(n^(n>>>15),0x735a2d97);
  return (n^(n>>>15))>>>0;
};

export function buildCase(SQL,seed){
  if(!Number.isInteger(seed)||seed<1||seed>9999)throw new RangeError('Case number must be from 1 to 9999.');
  const db=new SQL.Database();
  db.run(`CREATE TABLE bell(clock TEXT PRIMARY KEY, reading INTEGER NOT NULL);
    CREATE TABLE swap(reading INTEGER NOT NULL, ribbon TEXT NOT NULL);
    CREATE TABLE prints(id INTEGER PRIMARY KEY, person TEXT UNIQUE, reading INTEGER NOT NULL, ribbon TEXT NOT NULL);`);
  const bell=19*60, swap=bell+24+mix(seed,1)%18, delay=2;
  const gallery=3+mix(seed,2)%6, print=-(2+mix(seed,3)%6);
  const correct=mix(seed,4)%PEOPLE.length, hue=mix(seed,5)%RIBBONS.length, match=RIBBONS[hue];
  db.run('INSERT INTO bell VALUES (?,?), (?,?)',['Gallery',bell+gallery,'Printer',bell+print]);
  db.run('INSERT INTO swap VALUES (?,?)',[swap+gallery,match]);
  const ranks=[[-delay,match],[-delay,RIBBONS[(hue+1)%RIBBONS.length]],[-delay+1,match],[-delay-4,match]];
  for(let i=0;i<PEOPLE.length;i++){
    const [when,ribbon]=ranks[(i+PEOPLE.length-correct)%PEOPLE.length];
    db.run('INSERT INTO prints VALUES (?,?,?,?)',[i+1,PEOPLE[i],swap+when+print,ribbon]);
  }
  return {db,bell,delay};
}

function rows(db,sql,bindings=[]){
  const q=db.prepare(sql);
  try{q.bind(bindings);const out=[];while(q.step())out.push(q.getAsObject());return out;}
  finally{q.free();}
}

export function evidence(board,galleryFix,printerFix){
  if(![galleryFix,printerFix].every(x=>Number.isInteger(x)&&x>=-10&&x<=10))throw new RangeError('Clock corrections must be within ±10 minutes.');
  const {db,bell,delay}=board;
  const clocks=rows(db,'SELECT clock,reading FROM bell ORDER BY clock').map(item=>{
    const correction=item.clock==='Gallery'?galleryFix:printerFix;
    return {...item,corrected:item.reading+correction,aligned:item.reading+correction===bell};
  });
  const swap=rows(db,'SELECT reading, reading+? AS corrected, ribbon FROM swap',[galleryFix])[0];
  const prints=rows(db,`SELECT id, person, p.reading, p.reading+? AS corrected, p.ribbon,
    p.ribbon=s.ribbon AS film,
    p.reading+?+?=s.reading+? AS timing
    FROM prints p CROSS JOIN swap s ORDER BY id`,[printerFix,printerFix,delay,galleryFix]);
  return {clocks,swap,prints,delay,aligned:clocks.every(c=>c.aligned)};
}

export function claim(snapshot,id){
  if(!snapshot.aligned)return 'unsynced';
  const row=snapshot.prints.find(r=>r.id===id);
  if(!row)return 'missing';
  if(!row.film)return 'ribbon';
  if(!row.timing)return 'timing';
  return 'proved';
}

export function fmt(minutes){return `${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`;}
