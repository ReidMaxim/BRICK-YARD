const assert=require('node:assert/strict'), {pathToFileURL}=require('node:url'), {resolve}=require('node:path');
const {readFile}=require('node:fs/promises'), {createRequire}=require('node:module');
const {createHash}=require('node:crypto');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const [bundle,fixture]=process.argv.slice(2);
if(!process.env.PLAYWRIGHT_TOOL_DIR||!bundle||!fixture)throw Error('Set PLAYWRIGHT_TOOL_DIR and pass the bundle and RGBA PNG fixture.');
const tool=createRequire(resolve(process.env.PLAYWRIGHT_TOOL_DIR,'package.json'));
const {chromium}=tool('playwright-core'), portable=process.env.GHOST_PORTABLE==='1'?tool('@sparticuz/chromium'):null;
(async()=>{
 for(const width of [320,1280]){
  const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args,headless:true}:{headless:true});
  try{
   const context=await browser.newContext({offline:true,viewport:{width,height:860},hasTouch:width===320,isMobile:width===320,acceptDownloads:true});
   const page=await context.newPage(),errors=[],remote=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))remote.push(r.url());});
   page.setDefaultTimeout(8000);
   await page.goto(pathToFileURL(resolve(bundle)).href);
   const act=selector=>width===320?page.locator(selector).tap():page.locator(selector).click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('3 extra chunks removed'));
   assert.equal(await page.locator('#before .meta').count(),3);
   assert.ok(!(await page.locator('#scrub').isVisible()));
   assert.equal(await page.locator('#after .meta').count(),0);
   await page.waitForFunction(()=>document.querySelector('img').naturalWidth===256);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(width===1280&&process.env.GHOST_SCREENSHOT)await page.screenshot({path:process.env.GHOST_SCREENSHOT,fullPage:true});
   await page.locator('#file').setInputFiles(fixture);
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('31 × 19 px'));
   assert.equal(await page.locator('#before .meta').count(),1);
   const download=async (id,name)=>{
    const pending=page.waitForEvent('download');await act(id);
    const file=await pending;assert.equal(file.suggestedFilename(),name);
    return file;
   };
   const clean=await download('#save','ghost-margin-rebuilt.png'), proof=await download('#receipt','ghost-margin-proof.json');
   const report=JSON.parse(await readFile(await proof.path(),'utf8'));
   assert.deepEqual(report.after.map(p=>p.type),['IHDR','IDAT','IEND']);
   assert.equal(report.inputSha256,hash(await readFile(fixture)));
   assert.equal(report.outputSha256,hash(await readFile(await clean.path())));
   assert.equal(report.transparentColors,196);
   assert.equal(report.alphaCleared,undefined);
   await page.waitForFunction(()=>document.querySelector('#alpha').textContent.includes('196 fully transparent pixels'));
   const scrub=await download('#scrub','ghost-margin-alpha-cleared.png');
   if(width===1280&&process.env.GHOST_EXPORT){
    await clean.saveAs(process.env.GHOST_EXPORT);
    await scrub.saveAs(process.env.GHOST_EXPORT+'.scrub.png');
   }
   await page.locator('#file').setInputFiles({name:'wrong.png',mimeType:'image/png',buffer:Buffer.from('invalid')});
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Choose a PNG'));
   assert.ok(await page.locator('#save').isDisabled());
   assert.ok(!(await page.locator('#workspace').isVisible()));
   await act('#example');
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('3 extra chunks removed'));
   await act("#twins");
   await page.waitForFunction(()=>document.querySelector("#compare-counts").textContent.includes("616 changes only under zero alpha"));
   await page.waitForFunction(()=>document.querySelector("#compare-a").naturalWidth===256);
   assert.ok(await page.locator("#compare-map").isVisible());
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const certificate=await download("#compare-save","ghost-margin-comparison.json");
   const counts=JSON.parse(await readFile(await certificate.path(),"utf8"));
   assert.equal(counts.visibleChanged,0);assert.equal(counts.hiddenOnlyChanged,616);
   assert.deepEqual(counts.changedAncillaryTypes,["tEXt"]);
   assert.deepEqual(Object.keys(counts).sort(),["schema","identicalFile","imageStreamChanged","leftSize","rightSize","colorModeChanged","changedAncillaryTypes","renderingHintsChanged","visibleChanged","hiddenOnlyChanged"].sort());
   await page.locator("#left").setInputFiles(fixture);
   await page.waitForFunction(()=>document.querySelector("#compare-status").textContent.includes("Choose both PNGs"));
   await page.locator("#right").setInputFiles(await scrub.path());
   await page.waitForFunction(()=>document.querySelector("#compare-counts").textContent.includes("196 changes only under zero alpha"));
   assert.match(await page.locator("#compare-counts").textContent(),/0 changes where either pixel is visible/);
   if(width===1280&&process.env.GHOST_COMPARE_SCREENSHOT)await page.locator("#compare-work").screenshot({path:process.env.GHOST_COMPARE_SCREENSHOT});
   await page.locator("#right").setInputFiles({name:"wrong.png",mimeType:"image/png",buffer:Buffer.from("invalid")});
   await page.waitForFunction(()=>document.querySelector("#compare-status").textContent.includes("Choose a PNG"));
   assert.ok(!(await page.locator("#compare-result").isVisible()));
   assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
   console.log('PASS',width,'px: sample, real RGBA input, both exports, twin and user-supplied diffs, counts receipt, invalid reset, no requests');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
