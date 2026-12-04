const assert=require('node:assert/strict'),{resolve,join}=require('node:path');
const {pathToFileURL}=require('node:url'),{createRequire}=require('node:module');
const {readFile}=require('node:fs/promises');

const [html,fixtures]=process.argv.slice(2);
if(!html||!fixtures||!process.env.PLAYWRIGHT_TOOL_DIR)
  throw Error('Set PLAYWRIGHT_TOOL_DIR and pass HTML and test fixtures.');
const tool=createRequire(resolve(process.env.PLAYWRIGHT_TOOL_DIR,'package.json'));
const {chromium}=tool('playwright-core'),portable=process.env.PRA_PORTABLE==='1'?tool('@sparticuz/chromium'):null;
(async()=>{
 for(const width of [320,1280]){
  const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args,headless:true}:{headless:true});
  try{
   const context=await browser.newContext({offline:true,viewport:{width,height:880},isMobile:width===320,hasTouch:width===320,acceptDownloads:true});
   const page=await context.newPage(),errors=[],net=[];
   page.on('pageerror',x=>errors.push(x.message));
   page.on('request',x=>{if(/^https?:/.test(x.url()))net.push(x.url());});
   await page.goto(pathToFileURL(resolve(html)).href);
   const act=selector=>width===320?page.locator(selector).tap():page.locator(selector).click();
   async function readDownload(file,selector){
    const pending=page.waitForEvent('download');await act(selector);
    const download=await pending;
    assert.equal(download.suggestedFilename(),file);
    return readFile(await download.path());
   }
   async function verified(count){
    await page.waitForFunction(n=>document.querySelector('#status').textContent.includes(`Verified from ${n} of 5`),count);
   }
   await act('#sample');await verified(5);
   const expected=await readFile(join(fixtures,'specimen.pbm'));
   for(let mask=0;mask<32;mask++){
    if(mask.toString(2).replaceAll('0','').length!==3)continue;
    for(let i=1;i<=5;i++)await page.locator('#card-'+i).setChecked(Boolean(mask&(1<<(i-1))));
    await verified(3);
    assert.deepEqual(await readDownload('paper-raid-recovered.pbm','#save'),expected);
   }
   if(width===1280)await page.screenshot({path:join(fixtures,'Paper-RAID-Bench.png'),fullPage:true});
   const png=await readDownload('paper-raid-recovered.png','#png');
   assert.deepEqual(png.subarray(0,8),Buffer.from([137,80,78,71,13,10,26,10]));
   if(width===1280&&process.env.PRA_PNG){
    const fs=require('node:fs/promises');await fs.writeFile(process.env.PRA_PNG,png);
   }
   await act('#card-5');
   if(await page.locator('#card-5').isChecked())await act('#card-5');
   // The last triple was cards 3, 4 and 5.
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Need 1 more'));
   assert.ok(await page.locator('#save').isDisabled());
   // A different original never bundled into the browser is supplied as local JPEG photos.
   await act('#clear');
   await page.locator('#files').setInputFiles([1,4,5].map(n=>join(fixtures,`alternate-${n}.jpg`)));
   await verified(3);
   assert.deepEqual(await readDownload('paper-raid-recovered.pbm','#save'),await readFile(join(fixtures,'alternate.pbm')));
   await page.locator('#files').setInputFiles(join(fixtures,'card-1.png'));
   await page.waitForFunction(()=>document.querySelector('#scan-note').textContent.includes('different pictures'));
   await verified(3);
   await page.locator('#files').setInputFiles(join(fixtures,'alternate-1.jpg'));
   await page.waitForFunction(()=>document.querySelector('#scan-note').textContent.includes('duplicate'));
   await verified(3);
   await act('#clear');
   await page.locator('#files').setInputFiles(['alternate-corrupt-1.png','alternate-4.jpg','alternate-5.jpg'].map(n=>join(fixtures,n)));
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('SHA-256 check'));
   assert.ok(await page.locator('#save').isDisabled());
   await act('#clear');
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('0 of 5'));
   await page.locator('#art').setInputFiles(join(fixtures,'own-art.png'));
   await page.locator('#make').waitFor({state:'visible'});
   await page.locator('#cutoff').fill('95');
   await act('#make');
   await page.waitForFunction(()=>!document.querySelector('#try-own').disabled);
   await page.locator('#cutoff').fill('150');
   assert.ok(await page.locator('#try-own').isDisabled());
   assert.ok(await page.locator('#pdf').isDisabled());
   await act('#make');
   await page.waitForFunction(()=>!document.querySelector('#try-own').disabled);
   const outputDir=join(fixtures,'maker-'+width);
   const fs=require('node:fs/promises');await fs.mkdir(outputDir,{recursive:true});
   const sheet=await readDownload('paper-raid-print-sheet.png','#sheet');
   await fs.writeFile(join(outputDir,'sheet.png'),sheet);
   const pdf=await readDownload('paper-raid-print-sheet.pdf','#pdf');
   assert.ok(pdf.subarray(0,5).equals(Buffer.from('%PDF-')));
   await fs.writeFile(join(outputDir,'sheet.pdf'),pdf);
   for(let i=1;i<=5;i++){
    const name=`paper-raid-card-${i}.png`;
    const bytes=await readDownload(name,`#own-cards button:nth-child(${i})`);
    await fs.writeFile(join(outputDir,name),bytes);
   }
   await act('#try-own');await verified(5);
   const ownExpected=await fs.readFile(join(fixtures,'own-art-expected.pbm'));
   for(let mask=0;mask<32;mask++){
    if(mask.toString(2).replaceAll('0','').length!==3)continue;
    for(let i=1;i<=5;i++)await page.locator('#card-'+i).setChecked(Boolean(mask&(1<<(i-1))));
    await verified(3);
    assert.deepEqual(await readDownload('paper-raid-recovered.pbm','#save'),ownExpected);
   }
   // Clear and restore using individually exported PNGs through the file picker.
   await act('#clear');
   await page.locator('#files').setInputFiles([2,4,5].map(i=>join(outputDir,`paper-raid-card-${i}.png`)));
   await verified(3);
   assert.deepEqual(await readDownload('paper-raid-recovered.pbm','#save'),ownExpected);
   if(width===1280){
    await page.screenshot({path:join(fixtures,'Paper-RAID-Maker.png'),fullPage:true});
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
   console.log(`PASS ${width}px: 20 exact three-card PBMs, PNG reimport, threshold invalidation, SHA gate, mixed/duplicate rejection, no requests`);
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
