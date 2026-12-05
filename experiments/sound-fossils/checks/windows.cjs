const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createRequire}=require('node:module');
const [bundle,fixture,out]=process.argv.slice(2);
const tool=createRequire(path.resolve(process.env.PLAYWRIGHT_TOOL_DIR,'package.json'));
const {chromium,webkit,devices}=tool('playwright-core');
const engine=process.env.FOSSIL_ENGINE==='webkit'?webkit:chromium;
const portable=engine===chromium&&process.env.FOSSIL_PORTABLE==='1'?tool('@sparticuz/chromium'):null;
(async()=>{
 const dir=path.resolve(out);
 for(const width of [320,1280]){
  const browser=await engine.launch(portable?{executablePath:await portable.executablePath(),args:portable.args}:{});
  try{
   const context=await browser.newContext({...(width===320&&engine===webkit?devices['iPhone 13']:{}),viewport:{width,height:900},isMobile:width===320,hasTouch:width===320,acceptDownloads:true});
   const page=await context.newPage(),errors=[],external=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))external.push(r.url());});
   await page.route(/^https?:/,route=>route.abort());
   await page.addInitScript(({rate})=>{
     const Audio=window.AudioContext;
     window.AudioContext=class extends Audio{constructor(){super({sampleRate:rate});}};
     window.starts=[];
     const start=AudioBufferSourceNode.prototype.start;
     AudioBufferSourceNode.prototype.start=function(...args){const result=start.call(this,...args);window.starts.push(args);return result;};
   },{rate:16000});
   page.setDefaultTimeout(8000);
   await page.goto(pathToFileURL(path.resolve(bundle)).href);
   assert.ok(!(await page.locator('#window-tools').isVisible()));
   const act=s=>width===320?page.locator(s).tap():page.locator(s).click();
   const save=async(expected,stamp)=>{
     const pending=page.waitForEvent('download');await act('#save-layer');
     const file=await pending;assert.equal(file.suggestedFilename(),expected);
     await file.saveAs(path.join(dir,`${width}-${stamp}.wav`));
   };
   await save('sound-fossil-7000-8000ms.wav','demo');
   await page.locator('#audio-file').setInputFiles(fixture);
   await page.waitForFunction(()=>document.querySelector('#window-info').textContent.includes('Window 1 of 3'));
   assert.ok(await page.locator('#older-window').isDisabled());
   await act('#newer-window');
   assert.match(await page.locator('#window-info').textContent(),/Window 2 of 3/);
   await act('#dig');
   assert.match(await page.locator('#layer').textContent(),/14.00–15.00 s/);
   await act('#listen');
   await page.waitForFunction(()=>window.starts.length===1);
   assert.deepEqual(await page.evaluate(()=>window.starts[0]),[0,14,1]);
   await save('sound-fossil-14000-15000ms.wav','middle');
   await act('#restore');
   assert.match(await page.locator('#layer').textContent(),/15.00–16.00 s/);
   await act('#newer-window');
   assert.match(await page.locator('#layer').textContent(),/16.00–16.50 s/);
   assert.ok(await page.locator('#newer-window').isDisabled());
   assert.ok(await page.locator('#dig').isDisabled());
   await act('#listen');
   await page.waitForFunction(()=>window.starts.length===2);
   assert.deepEqual(await page.evaluate(()=>window.starts[1]),[0,16,.5]);
   await save('sound-fossil-16000-16500ms.wav','tail');
   if(await page.locator('#cast').count()){
     const pending=page.waitForEvent('download');await act('#cast');
     const file=await pending;assert.equal(file.suggestedFilename(),'sound-fossil-1-band.stl');
     await file.saveAs(path.join(dir,width+'-tail.stl'));
   }

   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await act('#older-window');
   assert.match(await page.locator('#window-info').textContent(),/Window 2 of 3/);
   await act('#demo');
   assert.ok(!(await page.locator('#window-tools').isVisible()));
   assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
   console.log('PASS',engine.name(),browser.version(),width,'px: offsets, timed playback, three WAV downloads, reset, no HTTP');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
