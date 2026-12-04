const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{resolve}=require('node:path');
const {readFile}=require('node:fs/promises'),{createRequire}=require('node:module');
const [directory,preview]=process.argv.slice(2);
if(!process.env.PLAYWRIGHT_TOOL_DIR||!directory)throw Error('Set PLAYWRIGHT_TOOL_DIR and pass the demo output directory.');
const tool=createRequire(resolve(process.env.PLAYWRIGHT_TOOL_DIR,'package.json'));
const portable=process.env.SPLIT_PORTABLE==='1'?tool('@sparticuz/chromium'):null;
const {chromium}=tool('playwright-core');

(async()=>{
 for(const width of [320,1280]){
  const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args,headless:true}:{headless:true});
  try{
   const context=await browser.newContext({offline:true,viewport:{width,height:820},isMobile:width===320,hasTouch:width===320,acceptDownloads:true});
   const page=await context.newPage(), errors=[], network=[];
   page.setDefaultTimeout(9000);
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
   await page.addInitScript(()=>{
    window.__started=[];
    const orig=OscillatorNode.prototype.start;
    OscillatorNode.prototype.start=function(time){
      orig.call(this,time);window.__started.push([time,Math.round(69+12*Math.log2(this.frequency.value/440))]);
    };
   });
   await page.goto(pathToFileURL(resolve(directory,'split-signal.html')).href);
   const act=selector=>width===320?page.locator(selector).tap():page.locator(selector).click();
   const d=page.locator('#grid li').nth(3);
   assert.match(await d.textContent(),/F4 \+ A4/);
   assert.equal(await page.locator('#grid .disputed').count(),4);
   assert.equal(await page.evaluate(()=>window.__started.length),0);
   await act('#play');
   await page.waitForFunction(()=>window.__started.length===18);
   let starts=await page.evaluate(()=>window.__started);
   assert.equal(starts.length,18);
   const at=starts[0][0]+3*30/96;
   assert.deepEqual(starts.filter(([t])=>Math.abs(t-at)<1e-6).map(([,p])=>p),[65,69]);
   await act('#stop');
   await act('[data-mode="winner"]');
   assert.doesNotMatch(await d.textContent(),/\+/);
   await page.evaluate(()=>window.__started=[]);
   await act('#play');
   await page.waitForFunction(()=>window.__started.length===14);
   starts=await page.evaluate(()=>window.__started);
   assert.equal(starts.filter(([t])=>Math.abs(t-starts[0][0]-3*30/96)<1e-6).length,1);
   await act('#stop');
   await act('[data-mode="duet"]');
   const pending=page.waitForEvent('download');await act('#save');
   const file=await pending;
   assert.equal(file.suggestedFilename(),'split-signal-duet.mid');
   assert.deepEqual(await readFile(await file.path()),await readFile(resolve(directory,'split-signal-duet.mid')));
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
   if(preview&&width===1280)await page.screenshot({path:preview,fullPage:true});
   console.log('PASS',width,'px: winner vs. duet Web Audio scheduling, valid identical MIDI, no requests');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
