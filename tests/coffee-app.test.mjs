import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {createModels} from '../games/coffee-ritual/models.js';
import {createCafeRoom} from '../games/coffee-ritual/cafe-room.js';
import {createVisitors} from '../games/coffee-ritual/visitors.js';
import {CanvasRenderer} from '../games/coffee-ritual/canvas-renderer.js';
import {createGameRenderer} from '../games/coffee-ritual/renderer-setup.js';
import {createSceneAntialiasing} from '../games/coffee-ritual/antialiasing.js';
import {readQuality,createQualitySettings} from '../games/coffee-ritual/quality-settings.js';
import {CoffeeAudio} from '../games/coffee-ritual/audio.js';
import {CafeState} from '../games/coffee-ritual/cafe-state.js';
import {DRINKS} from '../games/coffee-ritual/recipes.js';

import {createStreet} from '../games/coffee-ritual/street.js';
import {createCafeAtmosphere} from '../games/coffee-ritual/atmosphere.js';
import {createCafeLighting,refineToolMaterials} from '../games/coffee-ritual/lighting.js';
import {qualityProfile,createRenderBudget,batchStaticMeshes} from '../games/coffee-ritual/render-quality.js';
const noop=()=>{};
function element(){
  const listeners=new Map();
  return {listeners,style:{},classList:{add:noop,remove:noop},clientWidth:1280,clientHeight:900,textContent:'',hidden:false,
    addEventListener(type,fn){const list=listeners.get(type)||[];list.push(fn);listeners.set(type,list);},
    emit(type,data={}){for(const fn of listeners.get(type)||[])fn({type,pointerId:1,clientX:0,clientY:0,preventDefault:noop,...data});},
    appendChild:noop,setAttribute:noop,setPointerCapture:noop,focus:noop,
    getBoundingClientRect(){return {x:0,y:0,left:0,top:0,width:1280,height:900};}
  };
}
const host=element(),status=element(),loading=element(),docEvents=element();
const context2d=()=>new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),font:'16px Arial',measureText(text){return {width:String(text).length*Number(this.font.match(/(\d+)px/)?.[1]||16)*.55};},createLinearGradient(){return {addColorStop:noop};},createRadialGradient(){return {addColorStop:noop};}}, {get(o,k){return k in o?o[k]:noop;},set(o,k,v){o[k]=v;return true;}});
const document={...docEvents,hidden:false,getElementById(id){return id==='scene'?host:id==='status-text'?status:loading;},createElement(type){const e=element(),ctx=context2d();e.width=1;e.height=1;e.getContext=kind=>kind==='2d'?ctx:null;return e;}};
globalThis.document=document;globalThis.window={};
let now=0;
const scope=vm.createContext({createSceneAntialiasing,readQuality,createQualitySettings,createGameRenderer,createCafeAtmosphere,createStreet,createCafeLighting,refineToolMaterials,qualityProfile,createRenderBudget,batchStaticMeshes,T,createModels,createCafeRoom,createVisitors,CanvasRenderer,CoffeeAudio,CafeState,DRINKS,document,window:{},matchMedia:()=>({matches:false}),devicePixelRatio:1,ResizeObserver:class{constructor(fn){this.fn=fn;}observe(){this.fn();}},performance:{now:()=>now},requestAnimationFrame:noop,setTimeout:noop,console});
const source=fs.readFileSync(new URL('../games/coffee-ritual/app.js',import.meta.url),'utf8').replace(/^import .*;\s*$/gm,'');
vm.runInContext(source,scope,{filename:'actual-app.js'});
const run=code=>vm.runInContext(code,scope);
run('renderer.render=()=>scene.updateMatrixWorld(true); scene.updateMatrixWorld(true);');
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
function awaitOrder(id){for(let i=0;i<1500;i++){if(run(`visitors.canReceive()&&visitors.order?.id==='${id}'`))return;step(.04);}throw new Error(`No waiting order ${id}`);}
const results=[];

test('scene integration: all three drinks, dial gestures, pouring cancellation, and street customer handoff',()=>{
prepare();awaitOrder('espresso');
assert.equal(run('models.brewButton'),undefined);
assert.equal(run('modeFromAngle(.9)'),'steam');assert.equal(run('modeFromAngle(0)'),'heat');assert.equal(run('modeFromAngle(-.9)'),'brew');
dragDial(70,true);assert.equal(run('game.mode'),'heat');assert.equal(run('game.brewing'),false);assert.equal(run('game.cupCoffee'),0);
dragDial(70);assert.equal(run('game.mode'),'brew');assert.equal(run('game.brewing'),true);step(.8);
const partialCoffee=run('game.cupCoffee');assert(partialCoffee>0&&partialCoffee<.30);
tapDial(0);assert.equal(run('game.mode'),'heat');assert.equal(run('game.brewing'),false);step(.4);assert.equal(run('game.cupCoffee'),partialCoffee);
tapDial(.18);assert.equal(run('game.brewing'),true);step(3);assert.equal(run('game.cupCoffee'),.30);assert.equal(run('game.mode'),'brew');assert.equal(run('game.brewing'),false);assert.equal(run('game.canServe'),false);
tapDial(0);assert.equal(run('game.canServe'),true);assert.equal(run('game.cupRecipe'),'espresso');results.push('dial cancel, drag right, center stop, tap right resume, automatic stop requiring center');
placeCupAtService();assert.equal(run('game.cupClaimed'),true);step(1.6);assert.equal(run('game.served'),1);results.push('espresso accepted and replacement cup created');

prepare();awaitOrder('americano');tapDial(.18);step(3);tapDial(0);
placeCupAtService();assert.equal(run('game.cupClaimed'),false);assert.match(status.textContent,/Долей воду.*этот эспрессо/);assert.equal(run('game.cupCoffee'),.30);run('setWorld(activeCup,homes.cup)');results.push('wrong-order espresso keeps cup and suggests water');
cancelPourChecks('water');results.push('water pointercancel stops held pouring and lifted automatic pouring without restarting');
startPour('water');step(.36);assert.equal(run('game.cupRecipe'),'americano');assert.equal(run('game.canServe'),false);assert.equal(run('game.cupClaimed'),false);
host.emit('keydown',{key:'Escape'});assert.equal(run('waterPouring'),false);assert.equal(run('game.mode'),'heat');assert.equal(run('world(models.waterKettle).distanceTo(homes.water)<1e-9'),true);
const partialWater=run('game.cupWater');step(.4);assert.equal(run('game.cupWater'),partialWater);
placeCupAtService();assert.equal(run('game.cupClaimed'),false);assert.match(status.textContent,/Долей воду/);
startPour('water');step(2.0);assert.equal(run('waterPouring'),false);assert.equal(run('world(models.waterKettle).distanceTo(homes.water)<1e-9'),true);assert.equal(run('game.canServe'),true);placeCupAtService();assert.equal(run('game.cupClaimed'),true);step(1.6);assert.equal(run('game.served'),2);results.push('partial water blocks serving, Escape stops safely, resumed water returns kettle and completes americano');

prepare();awaitOrder('cappuccino');tapDial(.18);step(3);tapDial(0);
placeCupAtService();assert.equal(run('game.cupClaimed'),false);assert.match(status.textContent,/Вспень молоко.*этот эспрессо/);run('setWorld(activeCup,homes.cup)');results.push('wrong-order espresso keeps cup and suggests milk');
run(`setWorld(models.milkPitcher,homes.pitcher);clickAction('milk');setWorld(models.milkPitcher,steamDock);scene.updateMatrixWorld(true);`);
run(`clickAction('steam')`);assert.equal(run('game.steaming'),false);assert.match(status.textContent,/Главную круглую ручку поверни влево/);
dragDial(-70,true);assert.equal(run('game.mode'),'heat');assert.equal(run('game.steaming'),false);
tapDial(-.18);assert.equal(run('game.mode'),'steam');assert.equal(run('game.steaming'),true);step(1);
tapDial(0);assert.equal(run('game.steaming'),false);assert.equal(run('game.mode'),'heat');
tapDial(-.18);step(4.5);assert.equal(run('game.froth'),1);assert.equal(run('game.mode'),'steam');assert.equal(run('game.steaming'),false);assert.equal(run('game.canPourMilk'),false);
tapDial(0);assert.equal(run('game.canPourMilk'),true);results.push('side steam only hints; main dial left starts steam, center pauses, auto stop still requires center');
cancelPourChecks('pitcher');results.push('milk pointercancel stops held pouring and lifted automatic pouring without restarting');
startPour('pitcher');step(.36);assert.equal(run('game.cupRecipe'),'cappuccino');assert.equal(run('game.canServe'),false);assert.equal(run('game.cupClaimed'),false);
docEvents.emit('visibilitychange');
document.hidden=true;document.emit('visibilitychange');assert.equal(run('milkPouring'),false);assert.equal(run('game.mode'),'heat');assert.equal(run('world(models.milkPitcher).distanceTo(homes.pitcher)<1e-9'),true);
document.hidden=false;document.emit('visibilitychange');
placeCupAtService();assert.equal(run('game.cupClaimed'),false);assert.match(status.textContent,/Долей вспененное молоко/);
startPour('pitcher');step(2);assert.equal(run('milkPouring'),false);assert.equal(run('world(models.milkPitcher).distanceTo(homes.pitcher)<1e-9'),true);assert.equal(run('game.canServe'),true);placeCupAtService();assert.equal(run('game.cupClaimed'),true);step(1.6);assert.equal(run('game.served'),3);results.push('partial milk blocks serving, page pause stops safely, resumed milk returns pitcher and completes cappuccino');

assert.equal(run('game.served'),3);assert.equal(run('game.mode'),'heat');
});

test('manual graphics changes preserve a live brew, cup, customer and pointer mapping',()=>{
  prepare();tapDial(.18);step(.4);
  const cup=run('activeCup'),guestRoot=run('visitors.root'),canvasBefore=run('renderer.domElement');
  const order=run('visitors.order'),coffeeBefore=run('game.cupCoffee'),servedBefore=run('game.served');
  const knob=knobPoint(0);
  assert.equal(run('game.brewing'),true);
  for(const level of ['low','high','medium']){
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
    assert.deepEqual(knobPoint(0),knob);
    assert.equal(run(`pick(${knob.x},${knob.y})?.kind`),'mode');
  }
  step(.4);assert.ok(run('game.cupCoffee')>coffeeBefore);
  tapDial(0);assert.equal(run('game.brewing'),false);
});
