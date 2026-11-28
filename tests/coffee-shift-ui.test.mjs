import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {createShiftUI} from '../games/coffee-ritual/shift-ui.js';
import {createCafeRoom} from '../games/coffee-ritual/cafe-room.js';

const html=fs.readFileSync(new URL('../games/coffee-ritual/index.html',import.meta.url),'utf8');
function fixture(){
  const elements=new Map();
  for(const [,id] of html.matchAll(/\bid="([^"]+)"/g)){
    const listeners=new Map();
    elements.set(id,{id,textContent:'',hidden:true,disabled:false,focusCount:0,attributes:{},scrollTop:30,
      querySelector(selector){return elements.get(selector.slice(1));},
      addEventListener(type,callback){const group=listeners.get(type)||new Set();group.add(callback);listeners.set(type,group);},
      removeEventListener(type,callback){listeners.get(type)?.delete(callback);},
      setAttribute(key,value){this.attributes[key]=value;},removeAttribute(key){delete this.attributes[key];},
      focus(){this.focusCount++;},
      emit(type,event={}){for(const callback of listeners.get(type)||[])callback({stopPropagation(){},...event});},
      click(){if(!this.disabled)this.emit('click');}
    });
  }
  const get=id=>elements.get(id),events=[];
  get('quality-toggle').addEventListener('click',()=>get('quality-panel').hidden=!get('quality-panel').hidden);
  const ui=createShiftUI({documentRef:{getElementById:get},onStart:()=>events.push('start'),onContinue:()=>events.push('continue'),onEnd:()=>events.push('end'),onShop:()=>events.push('shop')});
  return {get,events,ui};
}
const fresh=()=>({phase:'menu',balance:3000,stock:{beans:500,water:5000,milk:3000},totals:{shifts:0,sold:0,revenue:0,expenses:0,profit:0,lost:0,wrong:0},shift:null,report:null,canStart:true});
const normalized=value=>String(value).replace(/[\u00a0\u202f]/g,' ');

test('career menu shows persistent totals and stocks, starts only when available, and offers the shop even with depleted stock',()=>{
  const {get,events,ui}=fixture(),value=fresh();ui.render(value);
  assert.equal(get('career-overlay').hidden,false);assert.equal(get('career-menu').hidden,false);assert.equal(get('career-results').hidden,true);
  assert.equal(get('settings-shift').hidden,true);assert.equal(get('career-title').focusCount,1);
  assert.equal(normalized(get('career-balance').textContent),'3 000 ₽');
  assert.equal(get('career-beans').textContent,'500 г');assert.equal(get('career-water').textContent,'5 л');
  assert.equal(get('price-cappuccino').textContent,'350 ₽');
  get('start-shift').click();get('shop-button').click();assert.deepEqual(events,['start','shop']);
  ui.render({...value,stock:{...value.stock,beans:0},canStart:false});
  assert.equal(get('start-shift').disabled,true);get('start-shift').click();assert.deepEqual(events,['start','shop']);
  assert.match(get('career-start-note').textContent,/Пополните.*магазине/);
  assert.equal(get('career-title').focusCount,1,'refreshing stock does not steal keyboard focus');
  assert.equal(get('shop-button').disabled,false);get('shop-button').click();assert.deepEqual(events,['start','shop','shop']);
  ui.dispose();assert.equal(get('career-overlay').hidden,true);
});

test('the shop reveals the interactive scene without a career overlay or shift controls, then refreshes paid stock on return',()=>{
  const {get,events,ui}=fixture(),value=fresh();ui.render(value);
  get('quality-panel').hidden=false;ui.render({...value,phase:'shop',canStart:false});
  assert.equal(get('career-overlay').hidden,true);assert.equal(get('career-menu').hidden,true);assert.equal(get('career-results').hidden,true);
  assert.equal(get('settings-shift').hidden,true);assert.equal(get('quality-panel').hidden,true);
  assert.equal(get('scene').attributes.inert,undefined);assert.equal(get('scene').attributes['aria-hidden'],'false');
  assert.match(get('scene').attributes['aria-label'],/Продуктовый магазин/);
  get('shop-button').click();get('start-shift').click();assert.deepEqual(events,[],'hidden menu callbacks cannot reopen or start a shift');
  ui.render({...value,balance:2500,stock:{beans:750,water:10000,milk:3000},totals:{...value.totals,purchaseSpent:500}});
  assert.equal(get('career-menu').hidden,false);assert.equal(get('career-beans').textContent,'750 г');assert.equal(get('career-water').textContent,'10 л');
  assert.equal(normalized(get('career-balance').textContent),'2 500 ₽');assert.match(get('career-stock-note').textContent,/Оплаченные покупки/);
});

test('active shifts remove the menu overlay and expose stock/time only within the existing settings panel',()=>{
  const {get,events,ui}=fixture(),value=fresh();ui.render(value);
  const shift={number:2,remaining:123.2,sold:3,revenue:800};
  ui.render({...value,phase:'shift',shift,stock:{beans:412.5,water:4320,milk:2400}});
  assert.equal(get('career-overlay').hidden,true);assert.equal(get('settings-shift').hidden,false);
  assert.equal(get('settings-shift-time').textContent,'2:04');assert.equal(get('settings-beans').textContent,'412,5 г');
  assert.equal(get('settings-shift-sales').textContent,'3 чашки · 800 ₽');
  assert.equal(get('scene').attributes.inert,undefined);assert.equal(get('scene').attributes['aria-hidden'],'false');
  get('quality-panel').hidden=false;get('end-shift').click();
  assert.deepEqual(events,['end']);assert.equal(get('quality-panel').hidden,true,'ending closes settings through its own toggle');
  ui.dispose();get('end-shift').click();assert.deepEqual(events,['end'],'dispose removes callbacks');
});

test('end-of-shift receipt separates revenue, every resource cost, fixed costs, losses and remaining balance',()=>{
  const {get,events,ui}=fixture(),value=fresh();
  const report={number:2,elapsed:145.75,remaining:94.25,sold:3,revenue:800,
    used:{beans:54,water:245,milk:300},costs:{beans:64.8,water:4.9,milk:30,rent:150,electricity:9.11,total:258.81},
    expenses:258.81,profit:541.19,prepaidCosts:64.8,cashExpenses:194.01,byDrink:{espresso:1,americano:1,cappuccino:1},lost:2,wrong:1,
    reason:'resources',exhaustedResource:'milk',balanceAfter:3605.99};
  ui.render({...value,phase:'results',report,balance:3605.99});
  assert.equal(get('career-menu').hidden,true);assert.equal(get('career-results').hidden,false);assert.equal(get('settings-shift').hidden,true);
  assert.equal(get('report-reason').textContent,'Закончилось молоко.');
  assert.equal(get('report-profit').textContent,'541,19 ₽');assert.equal(get('report-overview').textContent,'3 чашки · 2:25 за стойкой');
  assert.equal(get('sold-americano').textContent,'1 × 250 ₽');assert.equal(get('income-cappuccino').textContent,'350 ₽');
  assert.equal(get('used-beans').textContent,'54 г');assert.equal(get('cost-beans').textContent,'64,8 ₽');
  assert.equal(get('cost-rent').textContent,'150 ₽');assert.equal(get('cost-electricity').textContent,'9,11 ₽');
  assert.equal(get('report-expenses').textContent,'258,81 ₽');assert.equal(normalized(get('report-balance').textContent),'3 605,99 ₽');
  assert.equal(get('report-prepaid').textContent,'64,8 ₽');assert.equal(get('report-cash-expenses').textContent,'194,01 ₽');
  assert.match(get('report-guests').textContent,/2.*1/);assert.equal(get('report-title').focusCount,1);
  get('continue-menu').click();assert.deepEqual(events,['continue']);
  ui.render({...value,phase:'results',report:{...report,reason:'interrupted',profit:-150}});
  assert.match(get('report-reason').textContent,/прервалась/);assert.equal(get('report-profit').attributes['data-result'],'negative');
  assert.equal(get('report-title').focusCount,1);
});

test('minimal non-browser hosts can create and dispose a no-op career interface',()=>{
  const ui=createShiftUI({documentRef:{getElementById:()=>null}});
  assert.doesNotThrow(()=>{ui.render(fresh());ui.dispose();});
  assert.doesNotMatch(html,/<button id="shop-button"[^>]*\bdisabled\b/);
  assert.match(html,/<section id="settings-shift"[\s\S]*?id="settings-shift-time"/);
});

test('the physical counter card retains preparation hints and only uploads a changing whole-second summary',()=>{
  const canvases=[],noop=()=>{};
  globalThis.document={createElement(){
    const draw=[];
    const ctx=new Proxy({draw,fillText:(...args)=>draw.push(args),measureText:text=>({width:String(text).length*14}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(value,key)=>key in value?value[key]:noop});
    const canvas={width:0,height:0,getContext:()=>ctx};canvases.push(canvas);return canvas;
  }};
  const cafe=createCafeRoom(T,{canvas:true});cafe.updateStatus('Теперь утрамбуй кофе','Возьми темпер и прижми вниз');
  const texture=cafe.statusBoard.getObjectByName('status-board-text').material.map,canvas=canvases.find(c=>c.width===1095&&c.height===345);
  cafe.setShift({number:1,remaining:240,sold:0,revenue:0});const version=texture.version;
  for(const remaining of [239.99,239.75,239.1])cafe.setShift({number:1,remaining,sold:0,revenue:0});
  assert.equal(texture.version,version,'fractional frame updates reuse the current card');
  cafe.setShift({number:1,remaining:239,sold:0,revenue:0});assert.equal(texture.version,version+1);
  const lines=canvas.getContext('2d').draw.slice(-6).map(args=>args[0]).join(' | ');
  assert.match(lines,/3:59/);assert.match(lines,/Теперь утрамбуй кофе/);assert.match(lines,/Возьми темпер/);
  cafe.setShift(null);assert.equal(texture.version,version+2);
});
