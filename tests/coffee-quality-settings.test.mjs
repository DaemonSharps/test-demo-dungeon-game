import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {readQuality,createQualitySettings} from '../games/coffee-ritual/quality-settings.js';

test('quality starts at Medium and only restores a supported explicit choice',()=>{
  for(const value of [null,'','automatic','unsupported'])assert.equal(readQuality({getItem:()=>value}),'medium');
  for(const value of ['low','medium','high','ultra'])assert.equal(readQuality({getItem:()=>value}),value);
  assert.equal(readQuality({getItem(){throw new Error('Storage is blocked');}}),'medium');
});

function element(properties={}){
  const handlers=new Map();
  return {hidden:false,checked:false,focused:false,attributes:{},...properties,
    addEventListener(type,fn){const group=handlers.get(type)||new Set();group.add(fn);handlers.set(type,group);},
    removeEventListener(type,fn){handlers.get(type)?.delete(fn);},
    setAttribute(key,value){this.attributes[key]=value;},focus(){this.focused=true;},
    emit(type,event={}){for(const fn of handlers.get(type)||[])fn({preventDefault(){},stopPropagation(){},...event});}
  };
}
function fixture(storage){
  const toggle=element(),panel=element({hidden:true}),value=element(),fps=element(),inputs=['low','medium','high','ultra'].map(value=>element({value}));
  const root=element({hidden:true,querySelector(selector){return {'#quality-toggle':toggle,'#quality-panel':panel,'#quality-value':value,'#show-fps':fps}[selector];},querySelectorAll(){return inputs;},contains(target){return [root,toggle,panel,value,fps,...inputs].includes(target);}});
  const documentRef=element({getElementById(){return root;}}),changes=[],fpsChanges=[];
  const controller=createQualitySettings({level:'medium',documentRef,storage,onChange:level=>changes.push(level),onFpsChange:enabled=>fpsChanges.push(enabled)});
  return {toggle,panel,value,fps,inputs,root,documentRef,changes,fpsChanges,controller};
}

test('the FPS overlay defaults to hidden and restores its independent saved choice',()=>{
  const stored=new Map(),storage={getItem:key=>stored.get(key),setItem:(key,value)=>stored.set(key,value)};
  const first=fixture(storage);
  assert.deepEqual(first.fpsChanges,[false]);
  first.fps.checked=true;first.fps.emit('change');
  assert.deepEqual(first.fpsChanges,[false,true]);
  assert.deepEqual(first.changes,[]);
  first.controller.dispose();
  const second=fixture(storage);
  assert.equal(second.fps.checked,true);
  assert.deepEqual(second.fpsChanges,[true]);
  second.fps.checked=false;second.fps.emit('change');
  assert.deepEqual(fixture(storage).fpsChanges,[false]);
});

test('manual changes apply and persist immediately without consuming scene gestures',()=>{
  const writes=[],ui=fixture({setItem:(...args)=>writes.push(args)});
  assert.equal(ui.root.hidden,false);assert.equal(ui.inputs[1].checked,true);assert.equal(ui.value.textContent,'Среднее');
  assert.equal(ui.toggle.attributes['aria-label'],'Настройки');
  ui.toggle.emit('click');assert.equal(ui.panel.hidden,false);assert.equal(ui.inputs[1].focused,true);
  ui.inputs[2].checked=true;ui.inputs[2].emit('change');
  assert.deepEqual(ui.changes,['high']);assert.deepEqual(writes,[['coffee-ritual:graphics-quality','high']]);
  assert.equal(ui.value.textContent,'Высокое');assert.equal(ui.inputs[1].checked,false);
  let stopped=false;ui.root.emit('pointerdown',{stopPropagation(){stopped=true;}});assert.equal(stopped,true);
  ui.documentRef.emit('pointerdown',{target:{}});assert.equal(ui.panel.hidden,true);
  ui.toggle.emit('click');ui.root.emit('keydown',{key:'Escape'});
  assert.equal(ui.panel.hidden,true);assert.equal(ui.toggle.focused,true);
  ui.controller.dispose();assert.equal(ui.root.hidden,true);
  ui.inputs[0].checked=true;ui.inputs[0].emit('change');assert.deepEqual(ui.changes,['high']);
});

test('blocked persistence still allows session quality changes',()=>{
  const ui=fixture({setItem(){throw new Error('Storage is blocked');}});
  ui.inputs[0].checked=true;ui.inputs[0].emit('change');
  assert.deepEqual(ui.changes,['low']);assert.equal(ui.value.textContent,'Низкое');
  ui.controller.dispose();
});

test('the settings trigger is icon-only and the selected quality lives inside the menu',()=>{
  const html=fs.readFileSync(new URL('../games/coffee-ritual/index.html',import.meta.url),'utf8');
  const button=html.match(/<button id="quality-toggle"[\s\S]*?<\/button>/)?.[0];
  assert.ok(button);
  assert.match(button,/aria-label="Настройки"/);
  assert.match(button,/<svg\b/);
  assert.equal(button.includes('quality-value'),false);
  assert.equal(button.includes('Графика'),false);
  assert.match(html,/<section id="quality-panel"[\s\S]*?<h2 id="quality-title">Настройки<\/h2>[\s\S]*?id="quality-value"/);
});
