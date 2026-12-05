const assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),{resolve}=require('node:path');
const {createRequire}=require('node:module'),{readFile}=require('node:fs/promises');
const [html,fixtures]=process.argv.slice(2);
if(!html||!fixtures||!process.env.PLAYWRIGHT_TOOL_DIR)throw Error('Pass EDITOR_HTML FIXTURES and set PLAYWRIGHT_TOOL_DIR.');
const tool=createRequire(resolve(process.env.PLAYWRIGHT_TOOL_DIR,'package.json'));
const {chromium}=tool('playwright-core'),portable=process.env.SPLIT_PORTABLE==='1'?tool('@sparticuz/chromium'):null;
(async()=>{
 for(const width of [320,1280]){
  const b=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args,headless:true}:{headless:true});
  const errors=[],net=[];
  try{
   async function page(){
    const ctx=await b.newContext({offline:true,viewport:{width,height:820},isMobile:width===320,hasTouch:width===320,acceptDownloads:true});
    const p=await ctx.newPage();
    p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))net.push(r.url());});
    await p.goto(pathToFileURL(resolve(html)).href);
    await p.waitForFunction(()=>!document.querySelector('#editor').disabled);
    await p.locator('#cards summary').click();
    return p;
   }
   async function saveSide(side,pitch){
    const p=await page();
    await p.locator('#midi-input').setInputFiles(resolve(fixtures,'independent.mid'));
    await p.locator('#midi-use').click();
    await p.locator('#step').selectOption({value:'4'});
    await p.locator('#side').selectOption(side);
    await p.locator('#pitch').selectOption(String(pitch));
    await p.locator('#apply').click();
    const event=p.waitForEvent('download');await p.locator('#card-save').click();
    const download=await event;
    assert.equal(download.suggestedFilename(),`split-signal-${side}.split.json`);
    const path=resolve(fixtures,`card-${width}-${side}.split.json`);
    await download.saveAs(path);
    const card=JSON.parse(await readFile(path,'utf8'));
    assert.equal(card.seed.bpm,100);assert.deepEqual(card.edits,{4:pitch});
    return path;
   }
   const a=await saveSide('left',64),c=await saveSide('right',67);
   const p=await page();
   await p.locator('#card-input').setInputFiles(resolve(fixtures,'truncated.mid'));
   await p.waitForFunction(()=>document.querySelector('#card-status').textContent.includes('could not be read'));
   assert.equal(await p.locator('#grid .disputed').count(),4);
   await p.locator('#card-input').setInputFiles(a);
   await p.waitForFunction(()=>document.querySelector('#card-status').textContent.includes('Different starting melody'));
   assert.ok(await p.locator('#card-apply').isDisabled());
   assert.equal(await p.locator('#grid .disputed').count(),4);
   await p.locator('#card-adopt').click();
   assert.equal(await p.locator('#grid .disputed').count(),0);
   assert.match(await p.locator('#grid li').nth(4).textContent(),/E4/);
   await p.locator('#side').selectOption('right');
   await p.locator('#card-input').setInputFiles(c);
   await p.waitForFunction(()=>document.querySelector('#card-status').textContent.includes('Same starting melody'));
   assert.equal(await p.locator('#grid .disputed').count(),0);
   await p.locator('#card-apply').click();
   assert.equal(await p.locator('#grid .disputed').count(),1);
   assert.match(await p.locator('#grid li').nth(4).textContent(),/E4 \+ G4/);
   const event=p.waitForEvent('download');await p.locator('#save').click();
   await (await event).saveAs(resolve(fixtures,`imported-duet-${width}.mid`));
   await p.locator('[data-mode="winner"]').click();
   const winner=p.waitForEvent('download');await p.locator('#save').click();
   await (await winner).saveAs(resolve(fixtures,`imported-winner-${width}.mid`));

   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
   console.log(`PASS ${width}px: independent offline editors exchanged cards, exact seed gating and duet export`);
  }finally{await b.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
