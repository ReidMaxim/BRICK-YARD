import {shape,exportStlParts} from './relief.mjs';

const status=document.getElementById('sample-status');
document.addEventListener('sound-fossils:cast',event=>{
  try{
    const model=shape(event.detail);
    const data=new Blob(exportStlParts(model),{type:'model/stl'});
    const url=URL.createObjectURL(data);
    const a=document.createElement('a');
    const bands=event.detail.length;
    a.href=url;
    a.download=`sound-fossil-${bands}-band${bands===1?'':'s'}.stl`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    status.textContent=`Saved a ${bands}-band relief STL. Import as millimeters in your slicer.`;
  }catch(error){status.textContent='Could not cast those layers. '+error.message;}
});
