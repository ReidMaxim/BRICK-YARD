const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{readFile}=require('node:fs/promises');
const {createRequire}=require('node:module');
const {resolve,join}=require('node:path');
if(!process.env.PLAYWRIGHT_TOOL_DIR||!process.argv[2])throw new Error('Set PLAYWRIGHT_TOOL_DIR and pass the path to the built HTML.');
const tool=createRequire(resolve(process.env.PLAYWRIGHT_TOOL_DIR,'package.json'));
const {chromium}=tool('playwright-core');
const portable=process.env.PARALLAX_PORTABLE==='1'?tool('@sparticuz/chromium'):null;
const url=pathToFileURL(resolve(process.argv[2])).href;
(async()=>{
 for(const width of [320,1280]){
  const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args,headless:true}:{headless:true});
  try{
   const context=await browser.newContext({offline:true,viewport:{width,height:960},isMobile:width===320,hasTouch:width===320,acceptDownloads:true});
   const page=await context.newPage();
   const requests=[],errors=[];
   page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url());});
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url);page.setDefaultTimeout(6500);
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('SIGNAL ↔ NOISE'));
   const act=selector=>width===320?page.locator(selector).tap():page.locator(selector).click();
   const prove=async(deg,id)=>{
    await act(`[data-angle="${deg}"]`);
    await page.waitForFunction(d=>document.querySelector('output').textContent===`${String(d).padStart(2,'0')}°`,deg);
    const lost=await page.evaluate(sel=>{
     const v=document.querySelector(sel),cn=document.querySelector('#view'),ctx=cn.getContext('2d');
     const area=ctx.getImageData(0,0,cn.width,cn.height);
     const [, ,columns,rows]=v.getAttribute('viewBox').split(' ').map(Number);
     const w=cn.clientWidth,h=cn.clientHeight,d=Math.min(devicePixelRatio||1,2),scale=Math.min((w-34)/columns,(h-34)/rows);
     const mask=Array.from(v.querySelectorAll('path'),p=>p.getAttribute('d')).join('');
     const expected=new Set(Array.from(mask.matchAll(/M(\d+) (\d+)h1/g),x=>x[1]+':'+x[2]));
     let mismatch=0;
     for(let r=0;r<rows;r++)for(let c=0;c<columns;c++){
      const x=Math.floor((w*.5+(c+.5-columns/2)*scale)*d),y=Math.floor((h*.52+(r+.5-rows/2)*scale)*d);
      const at=(y*area.width+x)*4, bright=area.data[at]>150||area.data[at+1]>130;
      if(bright!==expected.has(c+':'+r))mismatch++;
     }
     return {cells:columns*rows,mismatch};
    },id);
    assert.equal(lost.mismatch,0,JSON.stringify(lost));
    return lost.cells;
   };
   const valid=[await prove(0,'#shadow-a'),await prove(90,'#shadow-b')];
   await act('#preset');await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('STOCK ↔ FOOL'));
   await page.locator('#front').fill('ALPHA');await page.locator('#side').fill('BETA');await act('button[type=submit]');
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('ALPHA ↔ BETA'));
   valid.push(await prove(0,'#shadow-a'),await prove(90,'#shadow-b'));
   const pending=page.waitForEvent('download');
   await act('#save');
   const d=await pending;
   assert.equal(d.suggestedFilename(),'alpha-beta-proof.svg');
   const svg=await readFile(await d.path(),'utf8');
   assert.match(svg,/00° \/ ALPHA/);assert.match(svg,/90° \/ BETA/);
   await act('#preset');
   await act('[data-angle="45"]');
   await page.waitForFunction(()=>document.querySelector('output').textContent==='45°');
   if(width===1280&&process.env.PARALLAX_SCREENSHOT)await page.screenshot({path:process.env.PARALLAX_SCREENSHOT,fullPage:true});
   await act('summary');
   const parts=await page.locator('#piece-check').textContent();
   assert.match(parts,/Exact sculpture: (?:[2-9]|[1-9]\d+) face-connected pieces/);
   const pure=await page.locator('#shadow-a path').first().getAttribute('d');
   await act('#ground');
   assert.equal(await page.locator('#ground').getAttribute('aria-pressed'),'true');
   const extra=await page.locator('#shadow-a path').nth(1).getAttribute('d');
   const other=await page.locator('#shadow-b path').nth(1).getAttribute('d');
   const additions=[extra,other].map(s=>(s.match(/h1v1h-1z/g)||[]).length);
   assert.ok(additions.every(n=>n>0));
   assert.match(await page.locator('#ground-check').textContent(),new RegExp(additions[0]+' front-view cells and '+additions[1]+' side-view cells'));
   assert.equal(await page.locator('#shadow-a path').first().getAttribute('d'),pure);
   await page.waitForFunction(()=>{
    const canvas=document.querySelector('#view'), pixels=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
    for(let i=0;i<pixels.length;i+=4)if(pixels[i]===107&&pixels[i+1]===220&&pixels[i+2]===183)return true;
    return false;
   });
   if(width===1280&&process.env.PARALLAX_STUDY_SCREENSHOT)await page.screenshot({path:process.env.PARALLAX_STUDY_SCREENSHOT,fullPage:true});
   await act('#ground');
   assert.equal(await page.locator('#shadow-a path').nth(1).getAttribute('d'),'');
   await act('#bridge');
   assert.equal(await page.locator('#bridge').getAttribute('aria-pressed'),'true');
   if(process.env.PARALLAX_MESH_FIXTURES){
    const next=page.waitForEvent('download');await act('#save-volume');const source=await next;
    assert.equal(source.suggestedFilename(),'stock-fool-connected-voxels.json');
    await source.saveAs(join(process.env.PARALLAX_MESH_FIXTURES,`stock-fool-${width}.json`));
   }
   assert.equal(await page.locator('#shadow-a path').first().getAttribute('d'),pure);
   const sparse=await page.locator('.shadow path:nth-child(2)').evaluateAll(handles=>handles.map(
      n=>(n.getAttribute('d').match(/h1v1h-1z/g)||[]).length));
   assert.ok(sparse.every((n,i)=>n<additions[i]),JSON.stringify({sparse,additions}));
   assert.match(await page.locator('#bridge-check').textContent(),
     new RegExp('one digital piece.*'+sparse[0]+' front-view cells and '+sparse[1]+' side-view cells'));
   valid.push(await prove(0,'#shadow-a'),await prove(90,'#shadow-b'));
   await act('[data-angle="45"]');
   await page.waitForFunction(()=>document.querySelector('output').textContent==='45°');
   if(width===1280&&process.env.PARALLAX_BRIDGE_SCREENSHOT)await page.screenshot({path:process.env.PARALLAX_BRIDGE_SCREENSHOT,fullPage:true});
   await act('#bridge');
   assert.equal(await page.locator('#shadow-a path').nth(1).getAttribute('d'),'');
   const after=page.waitForEvent('download');
   await act('#save');const finalSvg=await after;
   assert.equal(finalSvg.suggestedFilename(),'stock-fool-proof.svg');
   console.log('Physical study (STOCK / FOOL):',parts,'plinth cells',additions.join('/'),'bridge cells',sparse.join('/'));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);
   console.log('PASS',width,'px / checked',valid.reduce((a,b)=>a+b,0),'rendered canvas cells against independently reprojected volume / offline SVG export');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
