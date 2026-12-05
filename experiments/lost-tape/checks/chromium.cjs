const {createRequire}=require('node:module');
const {resolve,join}=require('node:path');
const {pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const req=createRequire(resolve(process.env.PLAYWRIGHT_TOOL_DIR,'package.json'));
const {chromium}=req('playwright-core');
const portable=process.env.TAPE_PORTABLE==='1'?req('@sparticuz/chromium'):null;
const [bundle,out]=process.argv.slice(2);
(async()=>{
 for(const width of [320,1280]){
  const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args}:{});
  try{
   const context=await browser.newContext({acceptDownloads:true,offline:true,viewport:{width,height:900},hasTouch:width===320,isMobile:width===320});
   const page=await context.newPage(),errors=[],remote=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url());});
   await page.addInitScript(()=>{
     window.plays=[];
     const start=AudioBufferSourceNode.prototype.start;
     AudioBufferSourceNode.prototype.start=function(...a){const ret=start.apply(this,a);window.plays.push(this.buffer.length);return ret;};
   });
   await page.goto(pathToFileURL(resolve(bundle)).href);
   const act=s=>width===320?page.locator(s).tap():page.locator(s).click();
   const select=id=>act(`[data-fragment="${id}"]`);
   await select('C6');assert.match(await page.locator('#read').textContent(),/125\/128/);
   await act('#join');assert.match(await page.locator('#status').textContent(),/Rejected/);
   assert.equal(await page.locator('#chain li').count(),1);
   assert.ok(await page.locator('#save').isDisabled());
   await select('K9');await act('#hear');
   await page.waitForFunction(()=>window.plays.some(n=>n===12128));
   await act('#join');await act('#undo');
   assert.equal(await page.locator('#chain li').count(),1);
   await act('#join');
   await select('M4');await act('#join');assert.match(await page.locator('#status').textContent(),/Rejected/);
   await act('#reverse');assert.match(await page.locator('#read').textContent(),/128\/128/);
   if(width===1280&&process.env.TAPE_SCREENSHOT)await page.screenshot({path:process.env.TAPE_SCREENSHOT,fullPage:true});
   await act('#join');
   await select('F7');await act('#join');
   await select('V3');await act('#reverse');await act('#join');
   await select('R1');await act('#join');
   await page.waitForFunction(()=>!document.querySelector('#save').disabled);
   assert.match(await page.locator('#status').textContent(),/Recovered/);
   assert.equal(await page.locator('#chain li').count(),6);
   assert.match(await page.locator('#pool').textContent(),/C6/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await act('#play');await page.waitForFunction(()=>window.plays.some(n=>n===72000));
   const pending=page.waitForEvent('download');await act('#save');
   const d=await pending;assert.equal(d.suggestedFilename(),'lost-tape-recovered.wav');await d.saveAs(join(out,width+'.wav'));
   await act('#reset');assert.equal(await page.locator('#chain li').count(),1);
   assert.ok(await page.locator('#save').isDisabled());
   assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
   console.log('PASS',width,'px: decoy, wrong orientation, real playback, undo, recovery WAV, reset, zero requests');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
