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
   // The actual PNG download can be imported whole. Blank or missing cards
   // remain erasures; present cards from another deck fail transactionally.
   const ownExpected=await fs.readFile(join(fixtures,'own-art-expected.pbm'));
   const sheetInput=page.locator('#sheet-image');
   async function transformedSheet({blank=[],mixed=false,landscape=false,jpeg=false}){
    const alt=mixed?(await fs.readFile(join(fixtures,'alternate-1.png'))).toString('base64'):null;
    return Buffer.from(await page.evaluate(async ({text,alt,blank,landscape,jpeg})=>{
     const decode=s=>createImageBitmap(new Blob([Uint8Array.from(atob(s),c=>c.charCodeAt(0))],{type:'image/png'}));
     const im=await decode(text), c=document.createElement('canvas');
     const factor=jpeg ? .64 : 1;
     c.width=Math.round((landscape?im.height:im.width)*factor);
     c.height=Math.round((landscape?im.width:im.height)*factor);
     const ctx=c.getContext('2d');
     if(landscape){ctx.translate(c.width,0);ctx.rotate(Math.PI/2);}
     ctx.scale(factor,factor);
     ctx.drawImage(im,0,0);im.close();
     ctx.fillStyle='#fff';
     for(const i of blank)ctx.fillRect(48+i%2*768,90+Math.floor(i/2)*806,720,790);
     if(alt){const mix=await decode(alt);ctx.drawImage(mix,48,90,720,790);mix.close();}
     return [...new Uint8Array(await (await new Promise(ok=>c.toBlob(ok,jpeg?'image/jpeg':'image/png',.76))).arrayBuffer())];
    },{text:sheet.toString('base64'),alt,blank,landscape,jpeg}));
   }
   await act('#clear');await sheetInput.setInputFiles(join(outputDir,'sheet.png'));await verified(5);
   assert.deepEqual(await readDownload('paper-raid-recovered.pbm','#save'),ownExpected);
   await act('#clear');
   await sheetInput.setInputFiles({name:'recompressed.jpg',mimeType:'image/jpeg',buffer:await transformedSheet({jpeg:true})});
   await verified(5);assert.deepEqual(await readDownload('paper-raid-recovered.pbm','#save'),ownExpected);
   for(const [blank,count] of [[[1,2],3],[[0,2,3],2]]){
    await act('#clear');
    await sheetInput.setInputFiles({name:'masked.png',mimeType:'image/png',buffer:await transformedSheet({blank})});
    if(count===3){
     await verified(3);assert.deepEqual(await readDownload('paper-raid-recovered.pbm','#save'),ownExpected);
    }else{
     await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('2 of 5 selected'));
     assert.ok(await page.locator('#save').isDisabled());
    }
   }
   await act('#clear');
   await sheetInput.setInputFiles({name:'mixed.png',mimeType:'image/png',buffer:await transformedSheet({mixed:true})});
   await page.waitForFunction(()=>document.querySelector('#scan-note').textContent.includes('different pictures'));
   assert.match(await page.locator('#status').textContent(),/0 of 5/);
   assert.ok(await page.locator('#save').isDisabled());
   await sheetInput.setInputFiles({name:'rotated.png',mimeType:'image/png',buffer:await transformedSheet({landscape:true})});
   await page.waitForFunction(()=>document.querySelector('#scan-note').textContent.includes('upright'));
   if(process.env.PRA_POPPLER==='1'){
    const {execFileSync}=require('node:child_process');
    for(const dpi of [96,150]){
     const prefix=join(outputDir,`sheet-${dpi}`);
     execFileSync('pdftoppm',['-r',String(dpi),'-png','-singlefile',join(outputDir,'sheet.pdf'),prefix]);
     await act('#clear');await sheetInput.setInputFiles(prefix+'.png');await verified(5);
     assert.deepEqual(await readDownload('paper-raid-recovered.pbm','#save'),ownExpected);
    }
   }
   await act('#try-own');await verified(5);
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
   console.log(`PASS ${width}px: 20 exact three-card PBMs, PNG reimport, sheet reimport and erasure checks, threshold invalidation, SHA gate, mixed/duplicate rejection, no requests`);
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
