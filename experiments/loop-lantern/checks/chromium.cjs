const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{resolve}=require('node:path');
const {readFile}=require('node:fs/promises'),{createRequire}=require('node:module');
const [bundle,reference,artifacts]=process.argv.slice(2);
if(!process.env.PLAYWRIGHT_TOOL_DIR||!bundle||!reference)throw Error('Set PLAYWRIGHT_TOOL_DIR and pass the HTML and decoded reference phases.');
const tool=createRequire(resolve(process.env.PLAYWRIGHT_TOOL_DIR,'package.json'));
const portable=process.env.LANTERN_PORTABLE==='1'?tool('@sparticuz/chromium'):null;
const {chromium}=tool('playwright-core');

(async()=>{
 const phases=JSON.parse(await readFile(reference,'utf8'));
 for(const width of [320,1280]){
  const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args,headless:true}:{headless:true});
  try{
   const context=await browser.newContext({offline:true,viewport:{width,height:850},isMobile:width===320,hasTouch:width===320,acceptDownloads:true});
   const page=await context.newPage(); const errors=[],network=[];
   page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
   await page.goto(pathToFileURL(resolve(bundle)).href);
   const press=selector=>width===320?page.locator(selector).tap():page.locator(selector).click();
   const sample=await page.evaluate(()=>({w:document.querySelector('canvas').width,h:document.querySelector('canvas').height}));
   assert.deepEqual(sample,{w:240,h:192});
   async function pixels(){
    return page.evaluate(()=>{
     const c=document.querySelector('canvas'), data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
     return Array.from({length:240*32},(_,i)=>{
      const x=i%240,y=Math.floor(i/240)*6+3,j=4*(y*c.width+x);
      return [data[j],data[j+1],data[j+2]];
     });
    });
   }
   for(let phase=0;phase<6;phase++){
    assert.match(await page.locator('#position').textContent(),new RegExp('Phase '+(phase+1)+' of 6'));
    const drawing=await pixels();
    assert.deepEqual(drawing,Array.from({length:240*32},(_,i)=>i%6===phase?phases[phase][Math.floor(i/6)]:[0,0,0]));
    await press('#next');
   }
   await press('#mask');assert.equal(await page.locator('#mask').getAttribute('aria-pressed'),'false');
   assert.deepEqual(await pixels(),Array.from({length:240*32},(_,i)=>phases[i%6][Math.floor(i/6)]));
   await press('#mask');
   await page.locator('#phase').press('End');
   assert.match(await page.locator('#position').textContent(),/Phase 6 of 6 · 3.17 mm/);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const download=async (id,name)=>{
    const pending=page.waitForEvent('download');await press(id);
    const d=await pending;assert.equal(d.suggestedFilename(),name);return d;
   };
   const pdf=await download('#pdf','loop-lantern-plates.pdf');
   assert.match((await readFile(await pdf.path())).subarray(0,8).toString(),/^%PDF-/);
   const gif=await download('#gif','loop-lantern-motion.gif');
   assert.match((await readFile(await gif.path())).subarray(0,6).toString(),/^GIF89a/);
   if(width===1280&&artifacts){
    await pdf.saveAs(resolve(artifacts,'loop-lantern-plates.pdf'));
    await gif.saveAs(resolve(artifacts,'loop-lantern-motion.gif'));
    await page.screenshot({path:resolve(artifacts,'loop-lantern-preview.png'),fullPage:true});
   }
   assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
   console.log('PASS',width,'px: six fully sampled phases, lift, keyboard slider, PDF/GIF downloads, no HTTP(S)');
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
