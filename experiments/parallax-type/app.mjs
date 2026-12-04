import {bridge} from './bridge.mjs';
import {H,word,intersect,proof,surface,proofSheet,pieceSizes,ground,differences} from './type.mjs';
const $=id=>document.getElementById(id);
const font=opentype.parse(Uint8Array.from(atob(FONT_BYTES),c=>c.charCodeAt(0)).buffer);
const scratch=document.createElement('canvas');
const raster=scratch.getContext('2d',{willReadFrequently:true});
const display=$('view'), ctx=display.getContext('2d');
let sculpture,model,labels,projected,raw,rawModel,study,studyModel,studyViews,bridges,mode='exact',queued=0;

function silhouette(text){
  const glyph=font.getPath(text,0,0,40,{kerning:true});
  const box=glyph.getBoundingBox(), scale=H/(box.y2-box.y1);
  if(!Number.isFinite(scale)||scale<=0)throw Error('The font cannot draw that word.');
  const w=Math.ceil((box.x2-box.x1)*scale);
  scratch.width=w;scratch.height=H;
  raster.setTransform(scale,0,0,scale,-box.x1*scale,-box.y1*scale);
  raster.fill(new Path2D(glyph.toPathData(4)));
  const pixels=raster.getImageData(0,0,w,H).data;
  return Array.from({length:H},(_,r)=>Array.from({length:w},(_,i)=>pixels[(r*w+i)*4+3]>110?1:0));
}
function svgProjection(id,mask,text,base){
  const el=$(id), w=mask[0].length;
  el.setAttribute('viewBox',`0 0 ${w} ${mask.length}`);
  el.setAttribute('aria-label',`${id==='shadow-a'?'Front':'Side'} projection${base?' with supports':''}: ${text}`);
  const path=(isAdded,fill)=>{
    const p=document.createElementNS(el.namespaceURI,'path');
    p.setAttribute('fill',fill);
    p.setAttribute('d',mask.flatMap((row,r)=>row.map((v,c)=>{
      const added=Boolean(base&&!base[r]?.[c]);
      return v&&added===isAdded?`M${c} ${r}h1v1h-1z`:'';
    })).join(''));
    return p;
  };
  el.replaceChildren(path(false,'currentColor'),path(true,'#6bdcb7'));
}
function showMode(){
  const modes={exact:[raw,rawModel,projected],ground:[study,studyModel,studyViews],bridge:bridges};
  const [solid,mesh,views]=modes[mode];
  sculpture=solid;model=mesh;
  svgProjection('shadow-a',views[0],labels[0],mode==='exact'?null:projected[0]);
  svgProjection('shadow-b',views[1],labels[1],mode==='exact'?null:projected[1]);
  $('ground').setAttribute('aria-pressed',String(mode==='ground'));
  $('ground').textContent=mode==='ground'?'Remove the digital plinth':'Add a digital plinth';
  $('bridge').setAttribute('aria-pressed',String(mode==='bridge'));
  $('bridge').textContent=mode==='bridge'?'Remove the sparse bridges':'Try sparse bridges';
  $('save-volume').disabled=mode!=='bridge';
  requestView();
}
function update(){
  try{
    const names=[word($('front').value),word($('side').value)];
    const masks=names.map(silhouette);
    const volume=intersect(...masks);
    const views=proof(volume);
    if(JSON.stringify(masks)!==JSON.stringify(views))throw Error('Projection does not match the lettering.');
    mode='exact';bridges=undefined;$('bridge-check').textContent='';
    labels=names;raw=volume;rawModel=surface(raw);projected=views;
    study=ground(volume);studyModel=surface(study);studyViews=proof(study);
    const pieces=pieceSizes(volume), [front,side]=differences(projected,studyViews);
    $('piece-check').textContent=`Exact sculpture: ${pieces.length} face-connected ${pieces.length===1?'piece':'pieces'}.`;
    $('ground-check').textContent=`The base study makes one digital piece. It fills in ${front} front-view cells and ${side} side-view cells (including the base).`;
    $('status').textContent=`${names[0]} ↔ ${names[1]} · ${volume.count.toLocaleString()} occupied cells`;
    showMode();
  }catch(error){$('status').textContent=error.message+' Previous sculpture retained.';}
}
function paint(){
  queued=0;
  if(!sculpture)return;
  const w=display.clientWidth,h=display.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
  if(display.width!==Math.round(w*dpr)||display.height!==Math.round(h*dpr)){
    display.width=Math.round(w*dpr);display.height=Math.round(h*dpr);
  }
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.clearRect(0,0,w,h);
  const gradient=ctx.createLinearGradient(0,0,w,h);
  gradient.addColorStop(0,'#2f4639');gradient.addColorStop(1,'#18241e');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='#4b6053';ctx.lineWidth=1;ctx.beginPath();
  for(let x=15;x<w;x+=24){ctx.moveTo(x,0);ctx.lineTo(x,h);}
  for(let y=15;y<h;y+=24){ctx.moveTo(0,y);ctx.lineTo(w,y);}
  ctx.globalAlpha=.27;ctx.stroke();ctx.globalAlpha=1;
  const deg=Number($('angle').value), a=deg*Math.PI/180,t=Math.sin(a*2)*.49;
  $('angle-readout').textContent=`${String(deg).padStart(2,'0')}°`;
  const c=Math.cos(a),s=Math.sin(a),tc=Math.cos(t),ts=Math.sin(t);
  const sizeX=sculpture.x*c+sculpture.y*s;
  const sizeY=sculpture.h*tc+(sculpture.x*s+sculpture.y*c)*ts;
  const pixels=Math.min((w-34)/sizeX,(h-34)/sizeY);
  const cx=w*.5,cy=h*.52;
  const view=(x,y,z)=>[cx+(x*c+y*s)*pixels,cy-(z*tc+(-x*s+y*c)*ts)*pixels];
  const facing=([x,y,z])=>x*s*tc-y*c*tc+z*ts;
  const distance=([x,y,z])=>(-x*s+y*c)*tc-z*ts;
  const sorted=model.filter(f=>facing(f.n)>1e-7).map(f=>[distance(f.center),f]).sort((a,b)=>b[0]-a[0]);
  ctx.lineWidth=.44;
  for(const [,f] of sorted){
    ctx.beginPath();
    f.points.forEach((v,i)=>{const [x,y]=view(...v);if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});
    ctx.closePath();
    ctx.fillStyle=ctx.strokeStyle=f.c;ctx.fill();ctx.stroke();
  }
}
function requestView(){if(!queued)queued=requestAnimationFrame(paint);}
$('words').addEventListener('submit',e=>{e.preventDefault();update();});
$('angle').addEventListener('input',requestView);
document.querySelectorAll('[data-angle]').forEach(button=>button.addEventListener('click',()=>{
  $('angle').value=button.dataset.angle;requestView();
}));
$('preset').addEventListener('click',()=>{$('front').value='STOCK';$('side').value='FOOL';update();});
$('ground').addEventListener('click',()=>{if(raw){mode=mode==='ground'?'exact':'ground';showMode();}});
$('bridge').addEventListener('click',()=>{
  if(!raw)return;
  if(mode==='bridge'){mode='exact';showMode();return;}
  try{
    if(!bridges){
      const solid=bridge(raw),parts=pieceSizes(solid).length,views=proof(solid);
      if(parts!==1)throw Error('The tentative bridges do not connect every piece.');
      const [a,b]=differences(projected,views);
      bridges=[solid,surface(solid),views];
      $('bridge-check').textContent=`Sparse bridges make one digital piece. They fill in ${a} front-view cells and ${b} side-view cells (${solid.count-raw.count} added blocks).`;
    }
    mode='bridge';showMode();
  }catch(e){$('bridge-check').textContent=e.message;}
});
$('save-volume').addEventListener('click',()=>{
  if(mode!=='bridge'||!sculpture)return;
  const {x,y,h,has}=sculpture;
  const rows=Array.from({length:h*y},(_,r)=>Array.from({length:x},(_,i)=>
    has(i,r%y,Math.floor(r/y))?'1':'0').join(''));
  const content=JSON.stringify({format:'brick-yard/parallax-voxels@1',words:labels,size:[x,y,h],rows});
  const url=URL.createObjectURL(new Blob([content],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download=labels.join('-').toLowerCase()+'-connected-voxels.json';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
});
$('save').addEventListener('click',()=>{
  if(!projected)return;
  const url=URL.createObjectURL(new Blob([proofSheet(labels,projected)],{type:'image/svg+xml'}));
  const a=document.createElement('a');a.href=url;a.download=labels.join('-').toLowerCase()+'-proof.svg';
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
});
new ResizeObserver(requestView).observe(display);
update();
