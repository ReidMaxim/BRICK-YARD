import {DEFAULT_SEED, generate, render} from './block.mjs';
import {toMapData} from './map-data.mjs';
const $ = id => document.getElementById(id);
let model, svg, route = true;
function draw() {
  svg = render(model,route);
  $('art').innerHTML = svg; // The renderer accepts only a numeric seed and local generated tiles.
  const buildings = model.grid.flat().filter(t=>t.kind==='building').length;
  $('status').textContent = `Seed ${model.seed}: ${buildings} buildings · ${model.route.length-1} street steps`;
}
function choose(raw, updateHash=true) {
  try {
    model = generate(raw);
    $('seed').value = model.seed;
    if(updateHash) history.replaceState(null,'',`#seed=${model.seed}`);
    draw();
  } catch(error) {
    $('status').textContent=error.message;
  }
}
$('controls').addEventListener('submit',event=>{ event.preventDefault(); choose($('seed').value); });
$('shuffle').addEventListener('click',()=>choose(crypto.getRandomValues(new Uint32Array(1))[0]>>>1));
$('route').addEventListener('click',()=>{
  route=!route;
  $('route').setAttribute('aria-pressed',String(route));
  $('route').textContent=route?'Hide route':'Show route';
  draw();
});
function save(content, type, ext){
  const url=URL.createObjectURL(new Blob([content],{type}));
  const a=document.createElement('a');
  a.href=url;
  a.download=`block-dial-${model.seed}.${ext}`;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('download').addEventListener('click',()=>save(svg,'image/svg+xml','svg'));
$('map-download').addEventListener('click',()=>save(JSON.stringify(toMapData(model))+'\n','application/json','json'));
const start = new URLSearchParams(location.hash.slice(1)).get('seed');
choose(DEFAULT_SEED,false);
if(start!==null) choose(start,false);
