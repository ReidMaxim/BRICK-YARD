import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
const scratch=process.env.PLAYWRIGHT_TOOL_DIR;
if(!scratch)throw new Error('Set PLAYWRIGHT_TOOL_DIR to the folder containing playwright-core.');
const {webkit,devices}=createRequire(resolve(scratch,'package.json'))('playwright-core');

const [folder,stl]=process.argv.slice(2);
if(!folder||!stl)throw new Error('Provide the Sound Fossils build folder and reference STL.');
const url=pathToFileURL(join(folder,'sound-fossils-press-offline.html')).href;
const plain=pathToFileURL(join(folder,'sound-fossils-offline.html')).href;
const wav=Buffer.alloc(44+24000*2);
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
wav.writeUInt32LE(16000,24);wav.writeUInt32LE(32000,28);wav.writeUInt16LE(2,32);
wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
for(let i=0;i<24000;i++)wav.writeInt16LE(Math.round(Math.sin(i*Math.PI/40)*18000),44+i*2);
const browser=await webkit.launch();
try{
 for(const width of [320,1280]){
  const mobile=width===320;
  const context=await browser.newContext({
   ...(mobile?devices['iPhone 13']:{}),viewport:{width,height:800},
   acceptDownloads:true
  });
  const page=await context.newPage();page.setDefaultTimeout(6000);
  const errors=[],remote=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on("request",request=>{if(/^https?:/.test(request.url()))remote.push(request.url());});
  await page.route(/^https?:/,route=>route.abort());
  await page.addInitScript(()=>{
   window.replays=[];
   const original=AudioBufferSourceNode.prototype.start;
   AudioBufferSourceNode.prototype.start=function(...args){const result=original.apply(this,args);window.replays.push(args);return result;};
  });
  await page.goto(url);
  const act=selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
  const shown=async n=>{await page.waitForFunction(n=>document.querySelectorAll('#strata polygon').length===n,n);};
  const cast=async bands=>{
   const pending=page.waitForEvent('download');
   await act('#cast');
   const download=await pending;
   assert.equal(download.suggestedFilename(),`sound-fossil-${bands}-bands.stl`);
   const bytes=await readFile(await download.path());
   const triangles=bytes.readUInt32LE(80);
   assert.equal(bytes.length,84+50*triangles);
   let x=0,y=0;
   for(let i=0;i<triangles;i++)for(let v=0;v<3;v++){
    const a=96+50*i+12*v;
    x=Math.max(x,bytes.readFloatLE(a));y=Math.max(y,bytes.readFloatLE(a+4));
   }
   assert.ok(Math.abs(x-96)<0.001 && Math.abs(y-6*bands)<0.001);
   return bytes;
  };
  const replay=async (offset,length)=>{
   await act('#listen');
   await page.waitForFunction(([s,d])=>window.replays.some(a=>Math.abs(a[1]-s)<0.001&&Math.abs(a[2]-d)<0.001),[offset,length]);
  };
  const extent=async()=>await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
  await shown(8);assert.ok(await extent());assert.deepEqual(await cast(8),await readFile(stl));
  await act('#dig');await act('#dig');await shown(6);await replay(5,1);
  const short=await cast(6);assert.ok(short.length<(await readFile(stl)).length);
  await act('#demo');await shown(8);assert.deepEqual(await cast(8),await readFile(stl));
  await page.locator('#audio-file').setInputFiles({name:'local.wav',mimeType:'audio/wav',buffer:wav});
  await shown(2);await replay(1,0.5);assert.ok((await cast(2)).length<short.length);
  await page.goto(plain);await shown(8);assert.equal(await page.locator('#cast').count(),0);
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
  console.log('PASS WebKit',browser.version(),width,'px: dig/replay, 8/6/2-layer STL exports, reset, local WAV, no external requests');
  await context.close();
 }
}finally{await browser.close();}
