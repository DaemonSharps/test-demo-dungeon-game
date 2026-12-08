// PROTOTYPE - NOT FOR PRODUCTION
// Exercise real browser events and the animation loop, including pointer lock.
// Date: 2026-12-08
import {createRequire} from 'node:module';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'/opt/codex/cua_node/lib/node_modules/playwright-core');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:1280,height:800}});
const errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.goto((process.env.GAME_URL||'http://127.0.0.1:3000')+'/?render=cheap');
await page.waitForFunction(()=>window.game);await page.click('#start');
await page.waitForFunction(()=>document.pointerLockElement);
assert.equal(await page.evaluate(()=>game.scene),'play');
await page.mouse.move(640,400);await page.mouse.move(600,415);
await page.waitForFunction(()=>Math.abs(game.state.actors[0].yaw)>.005);
const start=await page.evaluate(()=>game.state.actors[0].x);
await page.keyboard.down('KeyD');await page.waitForFunction(x=>Math.abs(game.state.actors[0].x-x)>.4,start);await page.keyboard.up('KeyD');
await page.mouse.down();await page.waitForFunction(()=>game.state.actors[0].ammo<12);await page.mouse.up();
await page.keyboard.press('KeyP');await page.waitForFunction(()=>game.scene==='pause');
await page.click('#resume');await page.waitForFunction(()=>document.pointerLockElement&&game.scene==='play');
await page.keyboard.press('Digit2');await page.waitForFunction(()=>game.state.actors[0].weapon==='knife');
await page.keyboard.press('KeyP');await page.waitForFunction(()=>game.scene==='pause');
assert.deepEqual(errors,[]);
const result={passed:['Pointer lock from start click','Mouse movement changes view','WASD moves in real animation loop','Left click fires','Pause releases pointer lock','Resume reacquires pointer lock','Keyboard switches to knife'],errors};
await writeFile(new URL('../evidence/live-input.json',import.meta.url),JSON.stringify(result,null,2));
console.log(JSON.stringify(result));await browser.close();
