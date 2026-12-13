import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {createModels} from '../games/coffee-ritual/models.js';
import {createCafeRoom} from '../games/coffee-ritual/cafe-room.js';
import {createCafeCameraController,createFacadeVisibility} from '../games/coffee-ritual/cafe-camera.js';
import {createVisitors,PATIENCE_SECONDS} from '../games/coffee-ritual/visitors.js';
import {customerAsset,texturePixels} from './coffee-customer-fixture.mjs';
import {CanvasRenderer} from '../games/coffee-ritual/canvas-renderer.js';
import {createGameRenderer} from '../games/coffee-ritual/renderer-setup.js';
import {createSceneAntialiasing} from '../games/coffee-ritual/antialiasing.js';
import {readQuality,createQualitySettings} from '../games/coffee-ritual/quality-settings.js';
import {CoffeeAudio} from '../games/coffee-ritual/audio.js';
import {CafeState} from '../games/coffee-ritual/cafe-state.js';
import {CafeCareer} from '../games/coffee-ritual/cafe-shift.js';
import {createShiftUI} from '../games/coffee-ritual/shift-ui.js';
import {createShopExperience} from '../games/coffee-ritual/shop-experience.js';
import {DRINKS} from '../games/coffee-ritual/recipes.js';

import {createStreet} from '../games/coffee-ritual/street.js';
import {createCafeAtmosphere} from '../games/coffee-ritual/atmosphere.js';
import {createCafeLighting} from '../games/coffee-ritual/lighting.js';
import {createCafeSurfaceMaterials} from '../games/coffee-ritual/surface-materials.js';
import {qualityProfile,createRenderBudget,batchStaticMeshes,sortOpaqueInteriorFirst,freezeStaticTransforms,batchStaticShadowCasters} from '../games/coffee-ritual/render-quality.js';
const noop=()=>{};
function element(){
  const listeners=new Map();
  return {listeners,style:{},classList:{add:noop,remove:noop},clientWidth:1280,clientHeight:900,textContent:'',hidden:false,
    addEventListener(type,fn){const list=listeners.get(type)||[];list.push(fn);listeners.set(type,list);},
    emit(type,data={}){for(const fn of listeners.get(type)||[])fn({type,pointerId:1,clientX:0,clientY:0,preventDefault:noop,stopPropagation:noop,...data});},
    appendChild:noop,setAttribute:noop,removeAttribute:noop,setPointerCapture:noop,focus:noop,
    getBoundingClientRect(){return {x:0,y:0,left:0,top:0,right:1280,bottom:900,width:1280,height:900};}
  };
}
const host=element(),status=element(),loading=element(),docEvents=element();
const taskHud={...element(),hidden:true},taskTitle=element(),taskDetail=element();
const focusOutline={...element(),hidden:true};
const menuBack={...element(),hidden:true},menuDescription={...element(),hidden:true};
const pauseToggle=element(),pausePanel={...element(),hidden:true},resumeButton=element();
const controlsGuide={open:false};
const interfaceElements=new Map([['scene',host],['status-text',status],['loading',loading],
  ['cafe-task',taskHud],['cafe-task-title',taskTitle],['cafe-task-detail',taskDetail],
  ['cafe-focus',focusOutline],
  ['cafe-menu-back',menuBack],['cafe-menu-description',menuDescription],
  ['pause-toggle',pauseToggle],['shift-pause',pausePanel],['resume-shift',resumeButton],['controls-guide',controlsGuide]]);
const context2d=()=>new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),font:'16px Arial',measureText(text){return {width:String(text).length*Number(this.font.match(/(\d+)px/)?.[1]||16)*.55};},createLinearGradient(){return {addColorStop:noop};},createRadialGradient(){return {addColorStop:noop};}}, {get(o,k){return k in o?o[k]:noop;},set(o,k,v){o[k]=v;return true;}});
const document={...docEvents,hidden:false,getElementById:id=>interfaceElements.get(id)??null,createElement(type){const e=element(),ctx=context2d();ctx.getImageData=texturePixels;e.width=1;e.height=1;e.getContext=kind=>kind==='2d'?ctx:null;return e;}};
globalThis.document=document;globalThis.window={};
let now=0;
let orderSamples=[0,.4,.8];
const testVisitors=(T,options)=>createVisitors(T,{...options,random:()=>orderSamples.shift()??0});
const scope=vm.createContext({CafeCareer,createShiftUI,createShopExperience,createCafeSurfaceMaterials,createCafeCameraController,createFacadeVisibility,createSceneAntialiasing,readQuality,createQualitySettings,createGameRenderer,createCafeAtmosphere,createStreet,createCafeLighting,qualityProfile,createRenderBudget,batchStaticMeshes,sortOpaqueInteriorFirst,freezeStaticTransforms,batchStaticShadowCasters,T,createModels,createCafeRoom,createVisitors:testVisitors,CanvasRenderer,CoffeeAudio,CafeState,DRINKS,document,window:{},matchMedia:()=>({matches:false}),devicePixelRatio:1,ResizeObserver:class{constructor(fn){this.fn=fn;}observe(){this.fn();}},performance:{now:()=>now},requestAnimationFrame:noop,setTimeout:noop,console});
const moduleSource=name=>fs.readFileSync(new URL('../games/coffee-ritual/'+name,import.meta.url),'utf8')
  .replace(/^import .*;\s*$/gm,'').replace(/^export (?=(?:async )?function )/gm,'');
vm.runInContext(moduleSource('cafe-location.js')+'\n'+moduleSource('app.js'),scope,{filename:'actual-app.js'});
scope.loadCustomerAsset=async()=>customerAsset;
const run=code=>vm.runInContext(code,scope);
const openCafe=()=>run('openLocation("cafe",createCafeLocation)');
const openShop=()=>run('openLocation("shop",createShopExperience)');
host.appendChild=child=>{host.child=child;child.remove=()=>{host.child=null;};};
run(`connectMenu({career:new CafeCareer()});
  renderer.render=world=>world.updateMatrixWorld(true);
  function returnToMenu(){career.returnToMenu();renderCareer(true);}`);
const canvas=run('renderer.domElement');
const step=(seconds)=>{for(let i=0;i<Math.ceil(seconds/.04);i++){now+=40;run(`frame(${now})`);}};
const point=code=>run(`screen(${code})`);
function event(type,p){canvas.emit(type,{clientX:p.x,clientY:p.y});}
function tap(p,cancel=false){event('pointerdown',p);event(cancel?'pointercancel':'pointerup',p);}
function knobPoint(side=0){return point(`world(models.knob).add(new T.Vector3(${side},0,.20))`);}
function tapDial(side=0){const p=knobPoint(side);assert.equal(run(`pick(${p.x},${p.y})?.kind`),'mode');tap(p);}
function dragDial(dx,cancel=false){const p=knobPoint(0);event('pointerdown',p);event('pointermove',{x:p.x+dx,y:p.y});event(cancel?'pointercancel':'pointerup',{x:p.x+dx,y:p.y});}
function prepare(){run(`selectMachineMode('heat',false);if(!game.power)game.togglePower();`);step(2.5);run(`game.remove();game.knock();game.toggleGrinder(true);`);step(2.5);run(`game.toggleGrinder(true);game.transfer(.5);game.press(1);game.install();game.lock();setWorld(models.portafilter,mount);models.portafilter.rotation.set(0,0,0);setWorld(activeCup,homes.cup);scene.updateMatrixWorld(true);`);}
function placeCupAtService(){run(`{const cp=screen(world(activeCup));drag=startGrab('cup',activeCup,cp.x,cp.y);if(!drag)throw new Error('cup cannot be grabbed');drag.moved=true;drag.target='serve';endGrab();}`);step(.08);}
function startPour(kind){run(`{const object=movable['${kind}'];const p=screen(world(object));drag=startGrab('${kind}',object,p.x,p.y);drag.moved=true;drag.target='${kind==='water'?'waterPour':'milkPour'}';endGrab();}`);}
function cancelPourChecks(kind){
  const automatic=kind==='water'?'waterPouring':'milkPouring',amount=kind==='water'?'game.cupWater':'game.cupMilk';
  const originalPosition=run(`world(movable['${kind}'])`);
  run(`{const object=movable['${kind}'];const p=screen(world(object));drag=startGrab('${kind}',object,p.x,p.y);drag.moved=true;drag.target='${kind==='water'?'waterPour':'milkPour'}';pointers.set(17,{x:p.x,y:p.y});}`);
  step(.12);const manualAmount=run(amount);assert(manualAmount>0);canvas.emit('pointercancel',{pointerId:17});
  assert.equal(run(automatic),false);assert.equal(run('drag'),null);assert(run(`world(movable['${kind}'])`).distanceTo(originalPosition)<1e-9);step(.16);assert.equal(run(amount),manualAmount);
  startPour(kind);step(.12);const autoAmount=run(amount);assert(autoAmount>manualAmount);
  run(`{const object=movable['${kind}'];const p=screen(world(object));drag=startGrab('${kind}',object,p.x,p.y);if(!drag.wasAutoPour)throw new Error('expected auto pour');pointers.set(18,{x:p.x,y:p.y});}`);
  canvas.emit('pointercancel',{pointerId:18});assert.equal(run(automatic),false);assert.equal(run('drag'),null);assert.equal(run(`world(movable['${kind}']).distanceTo(homes['${kind}'])<1e-9`),true);step(.16);assert.equal(run(amount),autoAmount);
}
function awaitOrder(id){
  for(let i=0;i<1500;i++){
    run('if(visitors.exercise){for(const index of visitors.exercise.correct)interactWithOrderExercise(index);interactWithOrderExercise("submit");}');
    if(run(`visitors.canReceive()&&visitors.order?.id==='${id}'`))return;
    step(.04);
  }
  throw new Error(`No waiting order ${id}`);
}
const results=[];

test('the first shop frame is prepared without loading the café',async()=>{
  assert.equal(run('scene'),null);
  assert.equal(run('shop'),null);
  assert.equal(host.child,undefined);
  step(.12);
  assert.equal(run('elapsed'),0);
  const pending=[];
  scope.requestAnimationFrame=callback=>{pending.push(callback);};
  const opening=openShop();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(pending.length,1);
  assert.equal(host.child,undefined);
  pending.shift()();
  assert.equal(await opening,true);
  scope.requestAnimationFrame=noop;
  assert.equal(run('scene'),null);
  assert.equal(host.child,canvas);
  assert.equal(run('leaveShop()'),true);
  assert.equal(host.child,null);
  assert.equal(run('scene'),null);
});

test('the pitcher walls shade continuously across the UV seam at the spout',()=>{
  const {milkPitcher}=createModels(T);
  for(const name of ['pitcher-outer-steel','pitcher-inner-steel']){
    const {uv,normal}=milkPitcher.getObjectByName(name).geometry.attributes;
    const firstAtHeight=new Map();
    for(let i=0;i<uv.count;i++){
      if(uv.getX(i)===0)firstAtHeight.set(uv.getY(i),i);
      if(uv.getX(i)!==1)continue;
      const first=firstAtHeight.get(uv.getY(i));
      const left=new T.Vector3().fromBufferAttribute(normal,first);
      const right=new T.Vector3().fromBufferAttribute(normal,i);
      assert.ok(left.dot(right)>.99999,name);
    }
    assert.ok(firstAtHeight.size>1);
  }
});

test('the menu asset set builds four display objects with the grinder assembled',()=>{
  const {root,machine,grinder,milkBottle,portafilter}=createModels(T,{menuOnly:true});
  assert.deepEqual(new Set(root.children),new Set([machine,grinder,milkBottle,portafilter]));
  assert.equal(grinder.getObjectByName('grinder-removable-bowl').parent,grinder);
  assert.equal(run('scene'),null);
});

test('scene integration: all three drinks, dial gestures, pouring cancellation, and street customer handoff',async()=>{
await run('prepareCafe(createCafeLocation)');
const glass=run("models.doseCup.getObjectByName('grinder-smoked-bowl').material");
assert.equal(glass.userData.thinGlass,true);
assert.notEqual(glass.userData.screenReflection,true,'the hopper reflects the stable room probe');
for(const name of ['pitcher-outer-steel','grinder-steel-band']){
  const metal=run(`models.root.getObjectByName('${name}').material`);
  assert.equal(metal.userData.polishedMetal,true);
  assert.notEqual(metal.userData.screenReflection,true);
}
assert.equal(glass.transparent,true);
assert.ok(glass.opacity<.3);
assert.equal(glass.transmission??0,0,'thin glass must avoid a second opaque-scene draw');
assert.equal(run('career.phase'),'menu');assert.equal(run('visitors.order'),null);
run('clickAction("power")');assert.equal(run('game.power'),false,'preparation cannot begin in the menu');
step(2);assert.equal(run('career.snapshot().totals.shifts'),0);
assert.equal(await openCafe(),true);
assert.equal(taskHud.hidden,false);
assert.equal(taskTitle.textContent,'Включи кофемашину');
assert.equal(taskDetail.hidden,true);
controlsGuide.open=true;
document.emit('keydown',{key:'Escape'});
assert.equal(pausePanel.hidden,true,'the guide owns Escape while it is open');
controlsGuide.open=false;
assert.equal(run('cafe.root.getObjectByName("counter-instructions")'),undefined);
const waterLabel=run('models.waterKettle.getObjectByName("water-label")');
assert.equal(waterLabel.position.z,.325,'the label remains on the original face');
assert.ok(run('world(models.waterKettle.getObjectByName("water-kettle-spout")).x-world(models.waterKettle).x')>.4,'the nozzle is on the right at rest');
const kettleHandle=run('models.waterKettle.getObjectByName("water-kettle-handle")');
assert.ok(new T.Box3().setFromObject(kettleHandle).max.x<run('world(models.waterKettle).x')-.24,'the entire handle remains on the left at rest');
const tank=run('models.machine.getObjectByName("machine-water-tank")');
const tankShell=tank.getObjectByName('water-tank-shell'),tankLiquid=tank.getObjectByName('water-tank-liquid');
assert.ok(tankShell.material.transparent&&tankShell.material.opacity<.4);
assert.ok(tankLiquid.position.y<0&&tankLiquid.material.opacity>tankShell.material.opacity);
const tankBounds=new T.Box3().setFromObject(tankShell),liquidBounds=new T.Box3().setFromObject(tankLiquid);
assert.ok(tankBounds.containsBox(liquidBounds),'the water volume sits inside the clear shell');
step(.64);
event('pointermove',knobPoint());
assert.equal(focusOutline.hidden,false,'hovering a known interaction outlines the object');
canvas.emit('pointerleave');
assert.equal(focusOutline.hidden,true);
const beforeMenu=run('camera.position.clone()'),menuMount=run('world(cafe.menuCard)');
const beforeMenuTime=run('career.remaining');
host.emit('keydown',{key:'m'});
assert.equal(menuBack.hidden,false);assert.equal(taskHud.hidden,true);
assert.match(menuDescription.textContent,/Эспрессо, 250 ₽.*Американо, 300 ₽.*Капучино, 450 ₽/);
assert.doesNotMatch(menuDescription.textContent,/поверни|регулятор/i);
run('clickAction("power")');assert.equal(run('game.power'),false,'the close-up blocks preparation input');
step(.64);
assert.ok(run('camera.position.distanceTo(world(cafe.menuCard))')<beforeMenu.distanceTo(menuMount));
assert.ok(run('world(cafe.menuCard)').equals(menuMount),'the original frame stays on the wall');
assert.ok(run('career.remaining')<beforeMenuTime);
const closeup=run('camera.position.clone()'),pauseTime=run('career.remaining');
document.emit('keydown',{key:'Escape'});
assert.equal(pausePanel.hidden,false);assert.equal(menuBack.inert,true);
document.emit('keydown',{key:'Escape',repeat:true});
step(.8);
assert.equal(run('career.remaining'),pauseTime);assert.ok(run('camera.position').equals(closeup));
resumeButton.emit('click');
assert.equal(pausePanel.hidden,true);assert.equal(menuBack.inert,false);assert.equal(menuBack.hidden,false);
menuBack.emit('click');
assert.equal(menuBack.hidden,true);assert.equal(taskHud.hidden,false);
step(.64);assert.ok(run('camera.position').distanceTo(beforeMenu)<1e-9);
host.emit('keydown',{key:'m'});step(.64);tap({x:100,y:100});
assert.equal(menuBack.hidden,true);step(.64);
run('audio.originalUnlock=audio.unlock;audio.originalRadioOn=audio.radioOn;audio.unlock=async()=>true;audio.radioOn=()=>audio.radioSignals=(audio.radioSignals||0)+1');
await run('clickAction("sound")');
assert.equal(run('audio.radioSignals'),1);assert.equal(taskTitle.textContent,'Звук включён');
await run('clickAction("sound")');
assert.equal(run('audio.enabled'),false);assert.equal(taskTitle.textContent,'Звук выключен');
run('audio.unlock=async()=>false');
await run('clickAction("sound")');
assert.equal(run('audio.enabled'),false);assert.equal(taskTitle.textContent,'Звук не включился');
run('audio.unlock=audio.originalUnlock;audio.radioOn=audio.originalRadioOn;hintUntil=0');
prepare();awaitOrder('espresso');
assert.equal(run('models.brewButton'),undefined);
assert.equal(run('modeFromAngle(.9)'),'steam');assert.equal(run('modeFromAngle(0)'),'heat');assert.equal(run('modeFromAngle(-.9)'),'brew');
dragDial(70,true);assert.equal(run('game.mode'),'heat');assert.equal(run('game.brewing'),false);assert.equal(run('game.cupCoffee'),0);
dragDial(70);assert.equal(run('game.mode'),'brew');assert.equal(run('game.brewing'),true);step(.8);
const partialCoffee=run('game.cupCoffee');assert(partialCoffee>0&&partialCoffee<.30);
tapDial(0);assert.equal(run('game.mode'),'heat');assert.equal(run('game.brewing'),false);step(.4);assert.equal(run('game.cupCoffee'),partialCoffee);
tapDial(.18);assert.equal(run('game.brewing'),true);step(3);assert.equal(run('game.cupCoffee'),.30);assert.equal(run('game.mode'),'heat');assert.equal(run('game.brewing'),false);
assert.equal(run('models.knob.rotation.z'),0);assert.equal(run('game.canServe'),true);assert.equal(run('game.cupRecipe'),'espresso');results.push('dial cancel, drag right, center stop, tap right resume, and automatic return to center');
placeCupAtService();assert.equal(run('game.cupClaimed'),true);step(1.6);assert.equal(run('game.served'),1);results.push('espresso accepted and replacement cup created');

prepare();awaitOrder('americano');tapDial(.18);step(3);
assert.equal(run('game.cupCoffee'),.30);assert.equal(run('career.snapshot().shift.revenue'),250);
cancelPourChecks('water');results.push('water pointercancel stops held pouring and lifted automatic pouring without restarting');
startPour('water');step(.36);assert.equal(run('game.cupRecipe'),'americano');assert.equal(run('game.canServe'),false);assert.equal(run('game.cupClaimed'),false);
assert.ok(run('world(models.waterKettle.getObjectByName("water-kettle-spout")).distanceTo(world(activeCup).add(new T.Vector3(0,.97,0)))')<.001,'the spout points into the cup while pouring');
const beforePause={time:run('career.remaining'),patience:run('visitors.remainingPatience'),water:run('game.cupWater'),position:run('world(models.waterKettle)')};
pauseToggle.emit('click');assert.equal(pausePanel.hidden,false);assert.equal(host.inert,true);
document.hidden=true;document.emit('visibilitychange');step(1);
document.hidden=false;document.emit('visibilitychange');step(.8);
assert.equal(run('career.remaining'),beforePause.time);assert.equal(run('visitors.remainingPatience'),beforePause.patience);
assert.equal(run('game.cupWater'),beforePause.water);assert.ok(run('world(models.waterKettle)').equals(beforePause.position));
assert.equal(run('waterPouring'),true);
document.emit('keydown',{key:'Escape'});assert.equal(pausePanel.hidden,true);assert.equal(host.inert,false);
step(.04);assert.ok(run('career.remaining')<beforePause.time);assert.ok(run('game.cupWater')>beforePause.water);
tapDial(0);assert.equal(run('waterPouring'),false);assert.equal(run('game.mode'),'heat');assert.equal(run('world(models.waterKettle).distanceTo(homes.water)<1e-9'),true);
assert.equal(run('models.waterKettle.rotation.y'),0,'the label is back on the front after pouring');
const partialWater=run('game.cupWater');step(.4);assert.equal(run('game.cupWater'),partialWater);
placeCupAtService();assert.equal(run('game.cupClaimed'),false);assert.match(status.textContent,/Долей воду/);
startPour('water');step(2.0);assert.equal(run('waterPouring'),false);assert.equal(run('world(models.waterKettle).distanceTo(homes.water)<1e-9'),true);assert.equal(run('game.canServe'),true);placeCupAtService();assert.equal(run('game.cupClaimed'),true);step(1.6);assert.equal(run('game.served'),2);results.push('paused water pour resumes without losing its progress and completes americano');

prepare();awaitOrder('cappuccino');tapDial(.18);step(3);
assert.equal(run('career.snapshot().shift.revenue'),550);
run(`setWorld(models.milkPitcher,homes.pitcher);clickAction('milk');setWorld(models.milkPitcher,steamDock);scene.updateMatrixWorld(true);`);
assert.equal(run('models.machine.getObjectByName("steam-selector")'),undefined);
assert.equal(run('models.steamWand.userData.action'),'steam');
run(`clickAction('steam')`);assert.equal(run('game.steaming'),false);assert.match(status.textContent,/Капучинатор/);assert.doesNotMatch(status.textContent,/поверни/i);
dragDial(-70,true);assert.equal(run('game.mode'),'heat');assert.equal(run('game.steaming'),false);
tapDial(-.18);assert.equal(run('game.mode'),'steam');assert.equal(run('game.steaming'),true);step(1);
tapDial(0);assert.equal(run('game.steaming'),false);assert.equal(run('game.mode'),'heat');
tapDial(-.18);step(4.5);assert.equal(run('game.froth'),1);assert.equal(run('game.mode'),'heat');assert.equal(run('game.steaming'),false);
assert.equal(run('models.knob.rotation.z'),0);assert.equal(run('game.canPourMilk'),true);results.push('the main dial starts, pauses, and automatically stops steam');
cancelPourChecks('pitcher');results.push('milk pointercancel stops held pouring and lifted automatic pouring without restarting');
startPour('pitcher');step(.36);assert.equal(run('game.cupRecipe'),'cappuccino');assert.equal(run('game.canServe'),false);assert.equal(run('game.cupClaimed'),false);
docEvents.emit('visibilitychange');
document.hidden=true;document.emit('visibilitychange');assert.equal(run('milkPouring'),false);assert.equal(run('game.mode'),'heat');assert.equal(run('world(models.milkPitcher).distanceTo(homes.pitcher)<1e-9'),true);
document.hidden=false;document.emit('visibilitychange');
placeCupAtService();assert.equal(run('game.cupClaimed'),false);assert.match(status.textContent,/Долей вспененное молоко/);
startPour('pitcher');step(2);assert.equal(run('milkPouring'),false);assert.equal(run('world(models.milkPitcher).distanceTo(homes.pitcher)<1e-9'),true);assert.equal(run('game.canServe'),true);placeCupAtService();assert.equal(run('game.cupClaimed'),true);step(1.6);assert.equal(run('game.served'),3);results.push('partial milk blocks serving, page pause stops safely, resumed milk returns pitcher and completes cappuccino');

assert.equal(run('game.served'),3);assert.equal(run('game.mode'),'heat');
assert.equal(run('career.snapshot().shift.sold'),3);assert.equal(run('career.snapshot().shift.revenue'),1000);
assert.ok(run('career.snapshot().shift.used.beans')>0);assert.ok(run('career.snapshot().shift.used.water')>0);
assert.equal(run('career.snapshot().shift.used.milk'),300);
});

test('manual graphics changes preserve a live brew, cup, customer and pointer mapping',()=>{
  prepare();tapDial(.18);step(.4);
  const cup=run('activeCup'),guestRoot=run('visitors.root'),canvasBefore=run('renderer.domElement');
  const order=run('visitors.order'),coffeeBefore=run('game.cupCoffee'),servedBefore=run('game.served');
  const knob=knobPoint(0);
  assert.equal(run('game.brewing'),true);
  for(const level of ['low','high','ultra','medium']){
    run(`applyQuality('${level}')`);
    assert.equal(run('profile.quality'),level);
    assert.equal(run('renderer.quality'),level);
    assert.equal(run('activeCup'),cup);
    assert.equal(run('visitors.root'),guestRoot);
    assert.equal(run('visitors.order'),order);
    assert.equal(run('renderer.domElement'),canvasBefore);
    assert.equal(run('game.cupCoffee'),coffeeBefore);
    assert.equal(run('game.served'),servedBefore);
    assert.equal(run('game.brewing'),true);
    for(const name of ['cup-area-back-panel','cup-area-base','drip-tray-slat']){
      const material=run(`models.machine.getObjectByName('${name}').material`);
      assert.equal(material.metalness,0);assert.equal(material.clearcoat,0);
      assert.notEqual(material.userData.screenReflection,true);assert.ok(material.roughness>=.8);
    }
    assert.deepEqual(knobPoint(0),knob);
    assert.equal(run(`pick(${knob.x},${knob.y})?.kind`),'mode');
  }
  step(.4);assert.ok(run('game.cupCoffee')>coffeeBefore);
  tapDial(0);assert.equal(run('game.brewing'),false);
});

test('pointer tamping keeps the metal base on the deforming coffee surface across graphics changes',()=>{
  // Start with an empty basket on the preparation mat and fill it through the
  // real grinder/transfer state. No test-side geometry or tamp state is injected.
  run(`selectMachineMode('heat',false);game.discardCup();game.remove();game.knock();
    setWorld(models.portafilter,homes.filter);models.portafilter.rotation.set(0,0,0);
    setWorld(models.tamper,homes.tamper);models.tamper.rotation.set(0,0,0);
    setWorld(models.doseCup,homes.dose);models.doseCup.rotation.set(0,0,0);
    if(!game.grinding&&game.dose<.98)game.toggleGrinder(true);`);
  step(4.2);
  assert.equal(run('game.dose'),1);
  assert.equal(run('game.transfer(1)'),1);
  step(.08);

  const grounds=run('models.grounds'),geometry=grounds.geometry;
  const position=geometry.attributes.position,buffer=position.array;
  const normal=geometry.attributes.normal,normals=normal.array;
  const looseHeight=position.getY(0);
  assert.ok(looseHeight>.028,'the loose mound rises above the metal basket lip');
  assert.ok(grounds.userData.rimY<0,'its outer edge stays inside the basket');
  assert.equal(run('game.tamped'),0);
  assert.equal(grounds.visible,true);

  const handle=point('models.tamper.localToWorld(new T.Vector3(0,.43,0))');
  assert.equal(run(`pick(${handle.x},${handle.y})?.kind`),'tamper');
  event('pointerdown',handle);
  assert.equal(run('drag?.kind'),'tamper');
  const target=point('world(models.portafilter).add(new T.Vector3(0,.23,0))');
  event('pointermove',target);
  assert.equal(run('drag?.tampAttached'),true);
  assert.equal(run('drag?.target'),'tamp');

  function contact(){
    return run(`(()=>{
      scene.updateMatrixWorld(true);
      const center=world(models.portafilter);
      const hit=new T.Raycaster(center.clone().add(new T.Vector3(0,1,0)),new T.Vector3(0,-1,0)).intersectObject(models.grounds)[0];
      if(!hit)throw new Error('the visible coffee surface must remain raycastable');
      const base=new T.Box3().setFromObject(models.tamper).min.y;
      return {height:hit.point.y-center.y,base,gap:base-hit.point.y};
    })()`);
  }
  function assertContact(sample){
    assert.ok(sample.gap>=0&&sample.gap<.004,`metal base must touch the coffee without hovering or penetration (gap ${sample.gap})`);
    assert.ok(Math.abs(sample.height-position.getY(0))<1e-7,'contact is measured against the actual mesh');
    if(run('renderer.isCanvasRenderer')){
      const projected=run('renderer._geometry(models.grounds.geometry)');
      assert.ok(Math.abs(projected.positions[1]-sample.height)<1e-7,'Canvas draws the current compressed geometry');
    }
  }
  let previous=contact();assertContact(previous);
  assert.ok(Math.abs(previous.height-looseHeight)<1e-7,'placing the tamper does not flatten the mound');
  const heldDrag=run('drag');
  const pressStart=run('drag.pressStart'),pressX=run('drag.startX');
  for(const [depth,quality] of [[.25,'low'],[.50,'high'],[.86+1e-10,'medium']]){
    event('pointermove',{x:pressX,y:pressStart+depth*60});
    const pressed=contact();assertContact(pressed);
    assert.ok(pressed.height<previous.height,'each downward press lowers the coffee surface');
    assert.ok(pressed.base<previous.base,'the tamper base follows the descending surface');
    assert.ok(Math.abs(run('game.tamped')-depth)<1e-7);
    const version=position.version;
    run(`applyQuality('${quality}')`);
    step(.04);
    assert.equal(run('drag'),heldDrag,'graphics changes keep the active pointer gesture');
    assert.equal(run('pointers.size'),1);
    assert.equal(run('models.grounds'),grounds);
    assert.equal(grounds.geometry,geometry);
    assert.equal(geometry.attributes.position,position);
    assert.equal(position.array,buffer);
    assert.equal(geometry.attributes.normal,normal);
    assert.equal(normal.array,normals);
    assert.equal(position.version,version,'quality changes never rebuild or re-upload unchanged grounds');
    assert.equal(grounds.visible,true);
    assert.equal(grounds.parent,run('models.portafilter'));
    assert.equal(run(`(()=>{let count=0;scene.traverse(o=>{if(o.name==='coffee-puck')count++;});return count;})()`),1,'no hidden duplicate replaces the dynamic surface');
    const afterQuality=contact();assertContact(afterQuality);
    assert.ok(Math.abs(afterQuality.height-pressed.height)<1e-7);
    previous=pressed;
  }
  const top=Array.from({length:grounds.userData.topVertexCount},(_,i)=>position.getY(i));
  assert.ok(Math.max(...top)-Math.min(...top)<1e-7,'at the ready threshold the entire top is flat');
  assert.ok(top[0]<0,'the compressed puck sits below the lip');
  assert.equal(grounds.userData.packing,1);
  event('pointerup',{x:pressX,y:pressStart+60*.86});
  assert.equal(run('drag'),null);
  assert.equal(run('pointers.size'),0);
  assert.equal(run('world(models.tamper).distanceTo(homes.tamper)<1e-9'),true);
  assert.equal(run('game.install()'),true,'the completed gesture produces a usable espresso puck');
});

test('shift transitions preserve stock, reject wrong drinks without payment and expire a waiting customer',async()=>{
  const savedScene=run('scene'),savedRenderer=run('renderer'),savedVisitors=run('visitors.root');
  const remainingStock=run('career.snapshot().stock');
  const firstReport=run('finishShift("manual")');
  assert.equal(firstReport.sold,3);assert.equal(firstReport.revenue,1000);
  assert.equal(firstReport.costs.rent,1000);
  assert.equal(run('career.phase'),'results');assert.equal(run('game.power'),false);
  assert.equal(run('game.grinding||game.brewing||game.steaming'),false);
  run('returnToMenu()');step(4);
  assert.equal(run('career.phase'),'menu');
  assert.deepEqual(run('career.snapshot().stock'),remainingStock,'the menu spends no ingredients');
  assert.equal(run('career.snapshot().totals.shifts'),1);
  orderSamples=[.4,0];
  assert.equal(await openCafe(),true);
  assert.equal(run('scene'),savedScene);assert.equal(run('renderer'),savedRenderer);assert.equal(run('visitors.root'),savedVisitors);
  assert.deepEqual(run('career.snapshot().stock'),remainingStock,'a new shift never grants another starter kit');
  assert.equal(run('game.served'),0);assert.equal(run('career.snapshot().shift.sold'),0);
  assert.equal(run('world(models.portafilter).distanceTo(homes.filter)<1e-8'),true);
  prepare();awaitOrder('americano');tapDial(.18);step(3);tapDial(0);
  const preparedStock=run('career.snapshot().stock'),preparedUsed=run('career.snapshot().shift.used');
  assert.ok(preparedUsed.beans>0&&preparedUsed.water>0);
  placeCupAtService();
  assert.equal(run('game.cupClaimed'),false);
  assert.equal(run('activeCup.userData.rejected'),true);
  assert.equal(run('visitors.canReceive()'),false);
  assert.equal(run('career.snapshot().shift.wrong'),1);
  assert.equal(run('career.snapshot().shift.revenue'),0);
  assert.match(status.textContent,/ушёл без оплаты/);
  assert.deepEqual(run('career.snapshot().stock'),preparedStock,'refusal never refunds or charges the same ingredients again');
  awaitOrder('espresso');
  assert.equal(run('career.snapshot().shift.revenue'),0,'a refused cup is not repeatedly offered without another player gesture');
  const patience=run('visitors.remainingPatience');assert.ok(patience>PATIENCE_SECONDS-.1&&patience<=PATIENCE_SECONDS);
  step(PATIENCE_SECONDS-.3);assert.equal(run('visitors.canReceive()'),true);
  step(.4);assert.equal(run('visitors.canReceive()'),false);
  assert.equal(run('career.snapshot().shift.lost'),1);
  assert.equal(run('career.snapshot().shift.wrong'),1);
  assert.equal(run('career.snapshot().shift.revenue'),0);
  assert.deepEqual(run('career.snapshot().stock'),preparedStock);
  pauseToggle.emit('click');assert.equal(pausePanel.hidden,false);
  const report=run('finishShift("manual")');assert.equal(report.sold,0);assert.ok(report.expenses>1000);
  assert.equal(pausePanel.hidden,true);assert.equal(run('shiftPaused'),false);
  assert.equal(report.wrong,1);assert.equal(report.lost,1);
});

test('the 240-second boundary and stock exhaustion settle once and stop preparation',async()=>{
  run('returnToMenu()');orderSamples=[0];assert.equal(await openCafe(),true);
  const shiftsBefore=run('career.snapshot().totals.shifts');
  // The wall clock can advance far more than the .1s visual simulation cap.
  now+=250000;run(`frame(${now})`);
  const timed=run('career.report');
  assert.equal(run('career.phase'),'results');assert.equal(timed.reason,'time');
  assert.equal(timed.elapsed,240);assert.equal(timed.costs.electricity,15);assert.equal(timed.costs.rent,1000);
  assert.equal(timed.costs.total,1015);assert.equal(timed.revenue,0);
  assert.equal(run('career.snapshot().totals.shifts'),shiftsBefore+1);
  const balance=run('career.snapshot().balance');run('finishShift("manual")');step(.2);
  assert.equal(run('career.snapshot().balance'),balance,'later frames never settle the same shift twice');
  run('returnToMenu()');orderSamples=[0];assert.equal(await openCafe(),true);awaitOrder('espresso');
  run('visitors.update(0,undefined,{patienceDt:visitors.remainingPatience-.5});career.tick(career.remaining-.75)');
  now+=1000;run(`frame(${now})`);
  assert.equal(run('career.report.reason'),'time');
  assert.equal(run('career.report.lost'),1,'a guest deadline before closing is included in the final report');
  assert.equal(run('career.report.sold'),0);
  run('returnToMenu()');assert.equal(await openCafe(),true);
  const milkAtStart=run('career.snapshot().stock.milk');
  run('career.consume("milk",career.snapshot().stock.milk-1)');
  run('clickAction("milk")');
  assert.equal(run('career.snapshot().stock.milk'),0);
  assert.ok(run('game.pitcherMilk')>0&&run('game.pitcherMilk')<.01,'only the last available millilitre reaches the pitcher');
  step(.08);
  assert.equal(run('career.phase'),'results');assert.equal(run('career.report.reason'),'resources');
  assert.equal(run('career.report.exhaustedResource'),'milk');
  assert.equal(run('career.report.used.milk'),milkAtStart);
  assert.equal(run('game.grinding||game.brewing||game.steaming'),false);
  assert.equal(run('drag'),null);assert.equal(run('pointers.size'),0);
  run('returnToMenu()');assert.equal(await openCafe(),false,'stock is not silently refilled without a purchase');
});

test('the store reuses the renderer, pauses cafe work, restores depleted stock and returns to a playable shift',async()=>{
  run('connectMenu({career:new CafeCareer({storage:null})});career.startShift();career.consume("milk",3000);career.tick(0);returnToMenu()');
  const savedScene=run('scene'),savedRenderer=run('renderer'),balanceBefore=run('career.snapshot().balance');
  const shiftsBefore=run('career.snapshot().totals.shifts');
  assert.equal(run('career.snapshot().stock.milk'),0);
  assert.equal(await openShop(),true);assert.equal(run('career.phase'),'shop');assert.equal(run('shop.active'),true);
  const experience=run('shop'),storeScene=run('shop.scene');
  assert.equal(await openShop(),false,'an active location is not rebuilt by another click');
  assert.equal(await openCafe(),false,'a cafe shift cannot run behind the store');
  step(4);
  assert.equal(run('career.snapshot().totals.shifts'),shiftsBefore);
  assert.equal(run('career.snapshot().balance'),balanceBefore,'browsing adds no rent or electricity');
  assert.equal(run('game.grinding||game.brewing||game.steaming'),false);
  assert.equal(run('renderer'),savedRenderer);assert.equal(run('scene'),savedScene);
  const purchase=run('career.purchase([{id:"milk-1000",quantity:1}],"app-restock")');
  assert.equal(purchase.ok,true);assert.equal(purchase.total,100);assert.equal(run('career.snapshot().stock.milk'),1000);
  const afterPurchase=run('career.snapshot()'),position=run('shop.camera.position.toArray()');
  for(const quality of ['low','high','medium']){
    run(`applyQuality('${quality}');resize()`);
    assert.equal(run('shop'),experience);assert.equal(run('shop.scene'),storeScene);assert.equal(run('renderer'),savedRenderer);
    assert.deepEqual(run('shop.camera.position.toArray()'),position);assert.deepEqual(run('career.snapshot()'),afterPurchase);
  }
  assert.equal(run('leaveShop()'),true);assert.equal(run('shop.active'),false);assert.equal(run('career.phase'),'menu');
  assert.equal(run('career.canStart'),true);assert.equal(await openShop(),true);assert.equal(run('shop'),experience);
  assert.equal(run('shop.snapshot().count'),0,'every visit starts with an empty unpaid basket');
  assert.equal(run('career.snapshot().stock.milk'),1000,'paid goods survive the next visit');
  run('leaveShop()');assert.equal(await openCafe(),true);
  run('clickAction("milk")');assert.equal(run('career.snapshot().stock.milk'),700);
  const report=run('finishShift("manual")');assert.equal(report.used.milk,300);
  assert.deepEqual(report.costs,{rent:1000,electricity:0,total:1000});
  assert.equal(report.balanceAfter,afterPurchase.balance-1000,'restocked milk is only charged on checkout');
});

test('the 3D service board checks both exercise types before revealing orders and times out unanswered visits',async()=>{
  run('returnToMenu()');
  orderSamples=[.8];
  const cafe=run('cafe'),setOrder=cafe.setOrder,cardTitles=[];
  cafe.setOrder=(title,detail)=>{
    cardTitles.push(title);
    setOrder(title,detail);
  };
  try{
    assert.equal(await openCafe(),true);
    assert.equal(cardTitles.at(-1),'Гость скоро придёт');
    step(.64);
    assert.equal(run('visitors.phase'),'arriving');
    assert.equal(run('visitors.order'),null);
    assert.equal(cardTitles.at(-1),'Гость скоро придёт');
    assert.equal(run('visitors.remainingPatience'),0);
    assert.ok(run('career.remaining')<240);

    for(let i=0;i<1000&&run('visitors.phase')==='arriving';i++)step(.04);
    assert.equal(run('visitors.phase'),'exercise');
    assert.equal(run('visitors.exercise.multiple'),false);
    assert.equal(run('visitors.exercise.remaining'),20);
    assert.equal(taskHud.hidden,true);
    assert.equal(run('visitors.order'),null);
    assert.ok(!cardTitles.includes('Капучино'));
    assert.equal(run('visitors.root.getObjectByName("customer-order-bubble").visible'),false);
    assert.equal(run('visitors.root.getObjectByName("customer-patience").visible'),false);
    assert.equal(run('visitors.remainingPatience'),0);
    assert.equal(run('visitors.canReceive()'),false);

    step(.4);
    function boardPoint(u,v){
      return point(`cafe.orderBoard.localToWorld(new T.Vector3((${u}-.5)*1.98,(.5-${v})*.96,0))`);
    }
    tap(boardPoint(.35,.50));tap(boardPoint(.80,.88));
    assert.deepEqual(run('visitors.exercise.selected'),[1]);
    assert.equal(run('visitors.exercise.incorrect'),true);
    assert.equal(run('visitors.order'),null);
    pauseToggle.emit('click');
    const pausedAt=run('career.remaining');
    const remainingAnswer=run('visitors.exercise.remaining');
    step(3);
    assert.equal(run('career.remaining'),pausedAt);
    assert.equal(run('visitors.exercise.remaining'),remainingAnswer);
    assert.equal(run('visitors.remainingPatience'),0);
    resumeButton.emit('click');

    document.hidden=true;document.emit('visibilitychange');step(1);
    assert.equal(run('visitors.exercise.remaining'),remainingAnswer);
    assert.equal(run('career.remaining'),pausedAt);
    document.hidden=false;document.emit('visibilitychange');
    tap(boardPoint(.35,.30));tap(boardPoint(.80,.88));
    assert.equal(run('visitors.phase'),'waiting');
    assert.equal(taskHud.hidden,false);
    assert.equal(cardTitles.at(-1),'Капучино');
    assert.match(run('lastOrder'),/450 ₽$/);
    assert.equal(run('visitors.root.getObjectByName("customer-order-bubble").visible'),true);
    assert.equal(run('visitors.root.getObjectByName("customer-patience").visible'),true);
    assert.equal(run('visitors.remainingPatience'),PATIENCE_SECONDS);
    assert.equal(run('visitors.canReceive()'),true);
    step(.4);
    assert.ok(run('visitors.remainingPatience')<PATIENCE_SECONDS);

    run('visitors.update(0,undefined,{patienceDt:visitors.remainingPatience})');
    for(let i=0;i<1200&&!run('visitors.exercise');i++)step(.04);
    assert.equal(run('visitors.exercise.multiple'),true);
    assert.equal(run('visitors.exercise.remaining'),20);
    host.emit('keydown',{key:'1'});host.emit('keydown',{key:'Enter'});
    assert.equal(run('visitors.exercise.incorrect'),true,'a subset is incorrect');
    host.emit('keydown',{key:'2'});host.emit('keydown',{key:'3'});host.emit('keydown',{key:'Enter'});
    assert.equal(run('visitors.exercise.incorrect'),true,'a wrong extra choice is incorrect');
    host.emit('keydown',{key:'2'});host.emit('keydown',{key:'Enter'});
    assert.equal(run('visitors.remainingPatience'),PATIENCE_SECONDS);
    assert.ok(run('visitors.order'));

    run('visitors.update(0,undefined,{patienceDt:visitors.remainingPatience})');
    for(let i=0;i<1200&&!run('visitors.exercise');i++)step(.04);
    assert.equal(run('visitors.exercise.multiple'),false);
    const lostBefore=run('career.snapshot().shift.lost');
    const shiftTime=run('career.remaining');
    now+=20000;run(`frame(${now})`);
    assert.equal(run('visitors.exercise'),null);
    assert.equal(run('visitors.order'),null);
    assert.equal(run('visitors.remainingPatience'),0);
    assert.equal(run('career.remaining'),shiftTime-20);
    assert.equal(run('career.snapshot().shift.lost'),lostBefore+1);
    assert.equal(run('career.snapshot().shift.revenue'),0);
  }finally{
    cafe.setOrder=setOrder;
    run('finishShift("manual");returnToMenu()');
  }
});

test('Ultra waits for textures and its opening frame before activating either location',async()=>{
  run(`connectMenu({career:new CafeCareer()});
    const warmupFrames=[],progressMessages=[];
    requestAnimationFrame=resolve=>{warmupFrames.push(resolve);};
    const openUltra=(name,factory)=>openLocation(name,factory,'ultra',message=>progressMessages.push(message));`);
  let warmViews=[];
  const pipeline=run('antialiasing');
  pipeline.render=(world,view)=>{warmViews.push({world,view,phase:run('career.phase'),attached:host.child});};
  for(const [name,factory,phase] of [['cafe','createCafeLocation','shift'],['shop','createShopExperience','shop']]){
    run('loadingManager.itemStart("test-texture");progressMessages.length=0;warmupFrames.length=0');
    const startElapsed=run('elapsed');
    const opening=run(`openUltra('${name}',${factory})`);
    await Promise.resolve();
    assert.equal(run('progressMessages.at(-1)'),'Загружаем текстуры…');
    assert.equal(run('warmupFrames.length'),0);
    assert.equal(run('career.phase'),'menu');
    assert.equal(run('shop.active'),false);
    assert.equal(host.child,null);
    assert.equal(run('visitors.order'),null);
    step(8);
    assert.equal(run('elapsed'),startElapsed);

    run('loadingManager.itemEnd("test-texture")');
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(run('progressMessages.at(-1)'),'Готовим первый кадр…');
    assert.equal(run('warmupFrames.length'),1);
    assert.equal(run('career.phase'),'menu');
    run('warmupFrames.shift()()');
    assert.equal(await opening,true);
    assert.equal(run('career.phase'),phase);
    assert.equal(host.child,canvas);
    const [world,view]=name==='cafe'?[run('scene'),run('camera')]:[run('shop.scene'),run('shop.camera')];
    assert.deepEqual(warmViews,[{world,view,phase:'menu',attached:null}]);
    warmViews=[];
    if(name==='cafe'){
      assert.equal(run('career.remaining'),240);
      assert.equal(run('visitors.order'),null);
      run('finishShift("manual");returnToMenu()');
    }else{
      assert.equal(run('shop.active'),true);
      run('leaveShop()');
    }
  }
});
