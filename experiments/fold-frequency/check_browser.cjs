const assert=require('node:assert/strict');
const {createRequire}=require('node:module'),{pathToFileURL}=require('node:url');
const {resolve,join}=require('node:path'),{readFile,writeFile}=require('node:fs/promises');
const [dir]=process.argv.slice(2);
if(!dir||!process.env.PLAYWRIGHT_TOOL_DIR)throw Error('Set PLAYWRIGHT_TOOL_DIR and pass the demo folder.');
const tool=createRequire(resolve(process.env.PLAYWRIGHT_TOOL_DIR,'package.json'));
const {chromium}=tool('playwright-core'),portable=process.env.FOLD_PORTABLE==='1'?tool('@sparticuz/chromium'):null;
(async()=>{
 const proof=JSON.parse(await readFile(join(dir,'proof.json'),'utf8'));
 const fixture=process.env.FOLD_WORKSHOP?JSON.parse(await readFile(join(dir,'workshop-fixture.json'),'utf8')):null;
 for(const width of [320,1280]){
  const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args,headless:true}:{headless:true});
  try{
   const context=await browser.newContext({offline:true,viewport:{width,height:870},isMobile:width===320,hasTouch:width===320,acceptDownloads:true});
   const page=await context.newPage(),error=[],net=[];
   page.on('pageerror',e=>error.push(e.message));
   page.on('request',r=>{if(/^https?:/.test(r.url()))net.push(r.url())});
   await page.goto(pathToFileURL(resolve(dir,'fold-frequency.html')).href);
   if(width===1280)await page.screenshot({path:join(dir,'Fold-Frequency.png'),fullPage:true});
   const act=selector=>width===320?page.locator(selector).tap():page.locator(selector).press('Enter');
   for(let level=0;level<3;level++){
    await page.locator('#level').selectOption({value:String(level)});
    for(let m=0;m<16;m++){
     await act('#reset');
     for(let bit=0;bit<4;bit++)if(m>>bit&1)await act('#fold-'+bit);
     const predicted=proof.levels[level].states[m];
     assert.equal(await page.locator('#status').getAttribute('data-state'),predicted.won?'won':predicted.short?'crossed':'routing');
     assert.equal(await page.locator('#sheet .fold.active').count(),m.toString(2).replaceAll('0','').length);
     assert.equal(await page.locator('#sheet .bridge').count(),4);
     assert.match(await page.locator('#amber').textContent(),predicted.paths[0].length?/→ a/:/open/);
     assert.match(await page.locator('#blue').textContent(),predicted.paths[1].length?/→ b/:/open/);
     if(predicted.won&&m&&level===0){
      await act('#undo');
      assert.notEqual(await page.locator('#status').getAttribute('data-state'),'won');
     }
    }
   }
   const live=proof.levels.at(-1);
   await page.locator('#level').selectOption({value:'3'});
   const readMask=async()=>await page.locator('#buttons button').evaluateAll(b=>b.reduce((m,x,i)=>m+(x.getAttribute('aria-pressed')==='true'?(1<<i):0),0));
   assert.equal(await readMask(),live.start);
   assert.match(await page.locator('#rule').textContent(),/Folds used: 0. Best possible: 4/);
   if(width===1280)await page.screenshot({path:join(dir,'Fold-Frequency-Live.png'),fullPage:true});
   for(const [bit,reason] of [[0,/cross the signals/],[3,/disconnect Amber/]]){
    await act('#fold-'+bit);
    assert.equal(await page.locator('#status').getAttribute('data-state'),'blocked');
    assert.match(await page.locator('#status').textContent(),reason);
    assert.equal(await readMask(),live.start);
    assert.ok(await page.locator('#undo').isDisabled());
   }
   for(let i=1;i<live.witness.length;i++){
    const bit=Math.log2(live.witness[i-1]^live.witness[i]);
    await act('#fold-'+bit);
    assert.equal(await readMask(),live.witness[i]);
    assert.match(await page.locator('#amber').textContent(),/→ a/);
   }
   assert.equal(await page.locator('#status').getAttribute('data-state'),'won');
   assert.match(await page.locator('#rule').textContent(),/Folds used: 4/);
   await act('#undo');
   assert.equal(await readMask(),live.witness.at(-2));
   await act('#reset');
   assert.equal(await readMask(),live.start);
   assert.ok(await page.locator('#undo').isDisabled());
   const pending=page.waitForEvent('download');await act('#save');
   const download=await pending;
   assert.equal(download.suggestedFilename(),'fold-frequency.fold');
   assert.deepEqual(JSON.parse(await readFile(await download.path(),'utf8')),proof.crease);
   if(fixture){
    // Compare every reachability/crossing classification against NetworkX.
    const expected=fixture.states.map(x=>[...x.paths.map(p=>!!p.length),x.short,x.won]);
    const actual=await page.evaluate(board=>{
      const cooked=foldWorkshop.verify(board);
      return [cooked.optimal,cooked.states.map(x=>[...x.paths.map(p=>!!p.length),x.short,x.won])];
    },fixture.board);
    assert.deepEqual(actual,[2,expected]);
    for(const original of proof.levels.slice(0,3)){
     const model=await page.evaluate(c=>foldWorkshop.verify({
       format:foldWorkshop.format,mode:'dispatch',start:0,contacts:c
     }),original.contacts);
     const otherGoal=original.states.findIndex(s=>s.won);
     assert.equal(model.goal,otherGoal);
     assert.equal(model.optimal,otherGoal.toString(2).replaceAll('0','').length);
    }
    await act('#workshop summary');
    assert.match(await page.locator('#proof-status').textContent(),/at least 4 folds.*detour/);
    await page.locator('#contact-0-0-0').selectOption({value:'S'});
    assert.ok(await page.locator('#work-play').isDisabled());
    assert.match(await page.locator('#proof-status').textContent(),/different letters/);
    await page.locator('#contact-0-0-0').selectOption({value:'R'});
    assert.match(await page.locator('#proof-status').textContent(),/at least 2 folds/);
    const boardEvent=page.waitForEvent('download');await act('#work-save');
    const board=await boardEvent;
    assert.deepEqual(JSON.parse(await readFile(await board.path(),'utf8')),fixture.board);
    const path=join(dir,`custom-${width}.json`);await board.saveAs(path);
    await page.reload();
    await act('#workshop summary');
    const bad=join(dir,'unsupported.json');
    await writeFile(bad,'{"format":"unknown"}');
    await page.locator('#work-file').setInputFiles(bad);
    await page.waitForFunction(()=>document.querySelector('#proof-status').textContent.includes('unchanged'));
    assert.equal(await page.locator('#contact-0-0-0').inputValue(),'A');
    await page.locator('#work-file').setInputFiles(path);
    await page.waitForFunction(()=>document.querySelector('#proof-status').textContent.includes('at least 2 folds'));
    assert.equal(await page.locator('#level').inputValue(),'0');
    await act('#work-play');
    assert.equal(await readMask(),fixture.board.start);
    assert.match(await page.locator('#rule').textContent(),/Best possible: 2/);
    for(let i=1;i<fixture.witness.length;i++){
     const bit=Math.log2(fixture.witness[i-1]^fixture.witness[i]);
     await act('#fold-'+bit);
     assert.equal(await readMask(),fixture.witness[i]);
     assert.match(await page.locator('#amber').textContent(),/→ a/);
    }
    assert.equal(await page.locator('#status').getAttribute('data-state'),'won');
    if(width===1280)await page.screenshot({path:join(dir,'Fold-Frequency-Workshop.png'),fullPage:true});
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.deepEqual(error,[]);assert.deepEqual(net,[]);
   console.log(`PASS ${width}px: all 48 base states, constrained route, undo, FOLD download${fixture?", custom board proof and export/reopen":""}, no network`);
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
