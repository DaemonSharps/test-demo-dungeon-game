// PROTOTYPE - NOT FOR PRODUCTION
// Export the same original in-game geometry as portable GLB assets and capture full-quality views.
// Date: 2026-12-08
import {createRequire} from 'node:module';
import {writeFile,mkdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright-core');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1440,height:900}});
const base=process.env.GAME_URL||'http://127.0.0.1:3000';
await page.goto(base+'/?manual=1'+(process.env.EXPORT_CAPTURE==='0'?'&render=cheap':''));await page.waitForFunction(()=>window.game);
if(process.env.EXPORT_CAPTURE!=='0'){
await page.screenshot({path:path.join(root,'evidence/title-full.png')});
await page.evaluate(()=>{game.press('Enter');game.step();game.hold('KeyD',true);game.step(42);game.hold('KeyD',false);game.step();});
await page.screenshot({path:path.join(root,'evidence/play-full.png')});
}
await mkdir(path.join(root,'assets/models'),{recursive:true});
for(const name of ['pistol','knife','vector','helios','arena']){
  const encoded=await page.evaluate(async name=>{
    const data=new Uint8Array(await game.exportAsset(name));
    let binary='';for(let i=0;i<data.length;i+=32768)binary+=String.fromCharCode(...data.subarray(i,i+32768));
    return btoa(binary);
  },name);
  const data=Buffer.from(encoded,'base64');
  if(data.toString('ascii',0,4)!=='glTF')throw new Error('Invalid GLB: '+name);
  await writeFile(path.join(root,'assets/models',name+'.glb'),data);
  console.log(name+'.glb: '+data.length+' bytes');
}
await browser.close();
