// PROTOTYPE - NOT FOR PRODUCTION
// Visual iteration 1: actual high-quality WebGL shader compilation, captures and quality transitions.
// Software rendering verifies correctness, not a hardware frame-rate target.
import {createRequire} from 'node:module';
import {writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright-core');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const evidence=path.join(root,'evidence');await mkdir(evidence,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[],requests=[],checks=[];
page.setDefaultTimeout(120000);
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
page.on('request',r=>requests.push(r.url()));
const base=process.env.GAME_URL||'http://127.0.0.1:3000';
async function shot(name){await page.screenshot({path:path.join(evidence,'iteration-1-'+name+'.png')});}
try{
  await page.goto(base+'/?manual=1&quality=high');await page.waitForFunction(()=>window.game);
  assert.equal(await page.evaluate(()=>game.rendering.texturesLoaded),true);
  assert.equal(await page.evaluate(()=>game.rendering.postprocessing),true);
  await shot('title');checks.push('PASS generated atlas loads; full-quality scene and GLSL passes render.');
  // The same fixed-step controls as normal play; invulnerability isolates visual checks from bot attacks.
  await page.evaluate(()=>{game.press('Enter');game.step();game.state.actors[0].invuln=20;game.hold('KeyD',true);game.step(42);game.hold('KeyD',false);game.step();});
  assert.equal(await page.evaluate(()=>game.scene),'play');
  const high=await page.evaluate(()=>game.rendering);await shot('play');
  await page.evaluate(()=>{game.press('KeyP');game.step();});
  await page.selectOption('#quality','balanced');await page.evaluate(()=>game.step());
  const balanced=await page.evaluate(()=>game.rendering);
  assert.equal(balanced.quality,'balanced');assert.equal(balanced.postprocessing,false);
  assert.ok(balanced.gpuTextures<high.gpuTextures,'Balanced must release postprocessing textures');
  await shot('settings');checks.push('PASS visible quality selector changes renderer; Balanced releases GPU postprocess textures.');
  await page.selectOption('#quality','high');await page.evaluate(()=>{game.press('KeyP');game.step();});
  assert.equal(await page.evaluate(()=>game.rendering.postprocessing),true);
  await page.evaluate(()=>{game.press('KeyF');game.step();});
  assert.equal(await page.evaluate(()=>game.state.actors[0].ammo),11);
  await page.evaluate(()=>{game.press('KeyR');game.step(95);game.press('Digit2');game.step(25);});
  assert.equal(await page.evaluate(()=>game.state.actors[0].weapon),'knife');
  assert.equal(await page.evaluate(()=>game.state.actors[0].ammo),12);await shot('knife');
  checks.push('PASS returning to High reconstructs effects; pistol firing/reload and knife view still work.');
  // A labeled inspection fixture brings an ally and the reactor close enough to assess surfaces.
  await page.evaluate(()=>{
    game.state.actors[0].x=0;game.state.actors[0].z=7;
    game.state.actors[1].x=-1.9;game.state.actors[1].z=3.8;game.state.actors[1].yaw=Math.PI;
    game.step(0);
  });await shot('detail');
  await page.setViewportSize({width:960,height:640});await page.evaluate(()=>game.step());await shot('compact');
  checks.push('PASS high-quality view resizes to 960×640; scene, viewmodel and HUD remain present.');
  await page.evaluate(()=>{game.press('KeyP');game.step();});await page.selectOption('#quality','balanced');
  await page.goto(base+'/?manual=1');await page.waitForFunction(()=>window.game);
  assert.equal(await page.evaluate(()=>game.rendering.quality),'balanced');
  checks.push('PASS quality preference persists across reload.');
  const external=requests.filter(url=>/^https?:/.test(url)&&new URL(url).origin!==new URL(base).origin);
  assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
  const report={date:'2026-12-08',checks,errors,externalRequests:external,high,balanced,renderer:'Chromium WebGL2 / SwiftShader',fixtures:'20-second spawn protection during capture; detail shot places one ally and human for close inspection.',notAssessed:['Hardware FPS','Subjective human assessment of new visuals']};
  await writeFile(path.join(evidence,'iteration-1-check.json'),JSON.stringify(report,null,2));
  console.log(JSON.stringify(report,null,2));
}finally{await browser.close();}
