const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const {pathToFileURL}=require('node:url');
const {resolve,join}=require('node:path');

const [html,out]=process.argv.slice(2);
if(!html||!out||!process.env.PLAYWRIGHT_TOOL_DIR)throw Error('Set PLAYWRIGHT_TOOL_DIR and pass HTML and screenshot folder.');
const tool=createRequire(resolve(process.env.PLAYWRIGHT_TOOL_DIR,'package.json'));
const {chromium}=tool('playwright-core'),portable=process.env.LIGHT_PORTABLE==='1'?tool('@sparticuz/chromium'):null;
(async()=>{
 for(const width of [320,1280]){
  const browser=await chromium.launch(portable?{executablePath:await portable.executablePath(),args:portable.args,headless:true}:{headless:true});
  try{
   const context=await browser.newContext({offline:true,viewport:{width,height:850},isMobile:width===320,hasTouch:width===320});
   const page=await context.newPage(),errors=[],network=[];
   page.on('pageerror',e=>errors.push(e.message));
   page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url())});
   await page.goto(pathToFileURL(resolve(html)).href);
   assert.equal(await page.locator('#curves polyline').count(),2);
   const art=page.locator('figure svg').first();
   for(const lamp of ['D65','A','FL11','WHITE','D65']){
    const button=page.locator(`[data-light="${lamp}"]`);
    if(width===320)await button.tap();else await button.press('Enter');
    assert.equal(await button.getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('button[aria-pressed=true]').count(),1);
    const [paper,ink]=await page.evaluate(()=>['paper','ink'].map(id=>getComputedStyle(document.getElementById(id)).fill));
    assert.equal(paper===ink,lamp==='D65');
    assert.equal(await page.locator('#white-note').isVisible(),lamp==='WHITE');
    assert.match(await page.locator('#line-a-label').textContent(),lamp==='WHITE'?/Daylight/:/Panel/);
    await art.screenshot({path:join(out,`${width}-${lamp}.png`)});
    if(lamp==='WHITE'&&width===1280)await page.screenshot({path:join(out,'Borrowed-Light.png'),fullPage:true});
   }
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
   console.log(`PASS ${width} px: daylight match, three lamp reveals, original restored offline`);
  }finally{await browser.close();}
 }
})().catch(e=>{console.error(e);process.exitCode=1;});
