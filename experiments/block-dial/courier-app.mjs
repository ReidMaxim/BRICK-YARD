const $ = id=>document.getElementById(id);
let state=startCourier(DEMO_MAP), hint=true;
const canvas=$('map'),ctx=canvas.getContext('2d');
function paint(){
  const {map,x,y,moves,finish,feedback}=state;
  const {width:w,height:h,tiles,floors,route}=map;
  const cell=36;
  canvas.width=w*cell;canvas.height=h*cell;
  for(let i=0;i<tiles.length;i++){
    const l=(i%w)*cell,t=Math.floor(i/w)*cell,k=tiles[i];
    ctx.fillStyle=k===0?'#26394a':k===1?'#344f48':'#172331';
    ctx.fillRect(l,t,cell,cell);
    if(k===0){
      ctx.fillStyle='#788e8d';ctx.fillRect(l+16,t+17,4,2);
    }else if(k===1){
      ctx.fillStyle='#547a63';ctx.fillRect(l+7,t+9,21,17);
      ctx.fillStyle='#95b482';ctx.fillRect(l+13,t+11,10,10);
    }else{
      const f=floors[i];
      ctx.fillStyle=['#995e55','#577689','#a28d6b','#755673','#567c72'][f-1];ctx.fillRect(l+3,t+3,30,26);
      ctx.fillStyle='#a6a397';ctx.fillRect(l+5,t+3,25,2);
      ctx.fillStyle='#ffd872';for(let j=0;j<Math.min(4,f);j++)ctx.fillRect(l+7+5*j,t+20,3,3);
      ctx.fillStyle='#101a26';ctx.fillRect(l+4,t+29,29,4);
    }
  }
  if(hint){
    ctx.lineWidth=3;ctx.lineCap='round';ctx.setLineDash([3,5]);ctx.strokeStyle='#f5cc6b';ctx.beginPath();
    route.forEach(([a,b],i)=>i?ctx.lineTo((a+.5)*cell,(b+.5)*cell):ctx.moveTo((a+.5)*cell,(b+.5)*cell));
    ctx.stroke();ctx.setLineDash([]);
  }
  const [gx,gy]=route.at(-1);
  ctx.fillStyle='#ffc760';ctx.fillRect(gx*cell+8,gy*cell+8,20,20);
  ctx.fillStyle='#312525';ctx.fillRect(gx*cell+12,gy*cell+15,12,3);
  ctx.fillStyle='#80f7e0';ctx.fillRect(x*cell+8,y*cell+10,20,18);
  ctx.fillStyle='#182938';ctx.fillRect(x*cell+13,y*cell+14,10,7);
  ctx.fillStyle='#f8e09a';ctx.fillRect(x*cell+14,y*cell+13,8,3);
  $('summary').textContent=`SEED ${map.seed}  /  ${moves} STEPS  /  TARGET ${route.length-1}`;
  $('status').textContent=finish?`Delivery complete in ${moves} steps.`:`${feedback}. Column ${x+1}, row ${y+1}.`;
}
function go(dir){state=stepCourier(state,dir);paint();}
const keys={ArrowUp:'north',ArrowRight:'east',ArrowDown:'south',ArrowLeft:'west',w:'north',d:'east',s:'south',a:'west'};
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLInputElement||!Object.hasOwn(keys,e.key))return;
  e.preventDefault();go(keys[e.key]);
});
document.querySelectorAll('[data-move]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.move)));
$('reset').addEventListener('click',()=>{state=startCourier(state.map);paint();});
$('hint').addEventListener('click',()=>{hint=!hint;$('hint').setAttribute('aria-pressed',String(hint));paint();});
let fileGeneration=0;
$('load').addEventListener('change',async e=>{
 const file=e.currentTarget.files[0], stamp=++fileGeneration;
 if(!file)return;
 try{
  if(file.size>128_000)throw new TypeError('Choose a Block Dial map under 128 kB.');
  const map=JSON.parse(await file.text());
  if(stamp!==fileGeneration)return;
  state=startCourier(map);paint();
 }catch(error){
  if(stamp===fileGeneration)$('status').textContent='Map not loaded. '+error.message;
 }
});
paint();
