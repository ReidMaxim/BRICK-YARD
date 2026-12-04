const $=id=>document.getElementById(id);
const graph=cytoscape({container:$('graph'),elements:[],autoungrabify:true,panningEnabled:false,userZoomingEnabled:false,
  style:[
    {selector:'node',style:{label:'data(label)','text-valign':'center','text-halign':'center',width:98,height:40,shape:'round-rectangle','background-color':'#2d4443',color:'#f7e4bf','font-size':13,'border-color':'#7ea39b','border-width':1}},
    {selector:'#swap',style:{'background-color':'#775330','border-color':'#ffce72','font-weight':'bold'}},
    {selector:'edge',style:{width:2,'line-color':'#b2aa8e','line-style':'dashed'}},
    {selector:'edge.full',style:{width:4,'line-color':'#f9c876','line-style':'solid'}},
  ]});
let board, snapshot, SQL;
function status(message){$('status').textContent=message;}
function readFix(id){
  const n=Number($(id).value);
  return Number.isInteger(n)&&n>=-10&&n<=10?n:null;
}
function draw(){
  const g=readFix('gallery'),p=readFix('printer');
  if(g===null||p===null){snapshot=null;status('Use a correction from −10 to +10 minutes.');return;}
  snapshot=evidence(board,g,p);
  for(const [i,key] of ['gallery','printer'].entries()){
    const clock=snapshot.clocks[i];
    $(key+'-bell').textContent=`${clock.clock} displayed ${fmt(clock.reading)} at bell`;
    $(key+'-corrected').textContent=`→ ${fmt(clock.corrected)}${clock.aligned?' ✓':''}`;
  }
  const sw=snapshot.swap;
  $('gallery-artifact').textContent=`Gallery label swap: ${fmt(sw.reading)} → ${fmt(sw.corrected)} · ${sw.ribbon} ribbon`;
  const nodes=[{group:'nodes',data:{id:'swap',label:'Label swap'},position:{x:160,y:120}}];
  const entries=snapshot.prints.map(({id,person,reading,corrected,ribbon,film,timing},i)=>{
    const el=document.createElement('li');
    el.textContent=`${person}: ${fmt(reading)} → ${fmt(corrected)} · ${ribbon}`;
    const ext=film&&timing?'Both clues match.':film?'Ribbon matches.':timing?'Timing matches.':'Neither clue matches.';
    el.setAttribute('aria-label',el.textContent+'. '+ext);
    nodes.push({group:'nodes',data:{id:`p${id}`,label:person},position:{x:i%2===0?54:266,y:i<2?45:195}});
    if(film||timing)nodes.push({group:'edges',data:{id:`e${id}`,source:`p${id}`,target:'swap'},classes:film&&timing?'full':''});
    return el;
  });
  $('artifacts').replaceChildren(...entries);
  graph.batch(()=>{graph.elements().remove();graph.add(nodes);});
  graph.fit(graph.nodes(),12);
  status(snapshot.aligned?'Clocks agree on the bell. Check the print evidence.':'Clocks do not agree on the bell yet.');
}
function load(){
  try{
    const offered=Number($('seed').value), next=buildCase(SQL,offered);
    board?.db.close();board=next;
    $('gallery').value='0';$('printer').value='0';draw();
    $('suspect').replaceChildren(new Option('Choose a print job',''),...snapshot.prints.map(r=>new Option(r.person,String(r.id))));
  }catch(error){status(error.message);}
}
$('gallery').addEventListener('input',()=>{if(board)draw();});
$('printer').addEventListener('input',()=>{if(board)draw();});
$('new').addEventListener('click',()=>{if(SQL)load();});
$('claim').addEventListener('click',()=>{
  if(!snapshot){status('Correct both clocks first.');return;}
  const message={
    unsynced:'Not proven: both clocks must agree on the bell.',
    missing:'Choose a print job before filing your finding.',
    ribbon:'Not proven: that print job used a different ribbon.',
    timing:'Not proven: its corrected time is not two minutes before the swap.',
    proved:'Case closed. That print job matches the corrected time and the ribbon.',
  };
  status(message[claim(snapshot,Number($('suspect').value))]);
});
window.addEventListener('resize',()=>{graph.resize();graph.fit(graph.nodes(),12);});
initSqlJs().then(value=>{SQL=value;load();}).catch(()=>status('SQLite did not start in this browser.'));
