import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createShiftUI} from '../games/coffee-ritual/shift-ui.js';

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
  assert.equal(get('shift-timer').hidden,true);
  assert.equal(get('pause-toggle').hidden,true);
  assert.equal(normalized(get('career-balance').textContent),'3 000 ₽');
  assert.equal(normalized(get('rate-rent').textContent),'1 000 ₽');
  assert.equal(get('career-beans').textContent,'500 г');assert.equal(get('career-water').textContent,'5 л');
  assert.equal(get('price-espresso').textContent,'250 ₽');
  assert.equal(get('price-americano').textContent,'300 ₽');
  assert.equal(get('price-cappuccino').textContent,'450 ₽');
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
  assert.equal(get('shift-timer').hidden,true);
  assert.equal(get('pause-toggle').hidden,true);
  assert.equal(get('scene').attributes.inert,undefined);assert.equal(get('scene').attributes['aria-hidden'],'false');
  assert.match(get('scene').attributes['aria-label'],/Продуктовый магазин/);
  get('shop-button').click();get('start-shift').click();assert.deepEqual(events,[],'hidden menu callbacks cannot reopen or start a shift');
  ui.render({...value,balance:2500,stock:{beans:750,water:10000,milk:3000},totals:{...value.totals,purchaseSpent:500}});
  assert.equal(get('career-menu').hidden,false);assert.equal(get('career-beans').textContent,'750 г');assert.equal(get('career-water').textContent,'10 л');
  assert.equal(normalized(get('career-balance').textContent),'2 500 ₽');assert.match(get('career-stock-note').textContent,/Покупки уже на складе/);
});

test('active shifts display one countdown in the HUD and keep sales and stock in settings',()=>{
  const {get,events,ui}=fixture(),value=fresh();ui.render(value);
  const shift={number:2,remaining:123.2,sold:3,revenue:800};
  ui.render({...value,phase:'shift',shift,stock:{beans:412.5,water:4320,milk:2400}});
  assert.equal(get('career-overlay').hidden,true);assert.equal(get('settings-shift').hidden,false);
  assert.equal(get('shift-timer').hidden,false);assert.equal(get('shift-timer').textContent,'2:04');
  assert.equal(get('pause-toggle').hidden,false);
  assert.equal(get('settings-shift-time'),undefined);assert.equal(get('settings-beans').textContent,'412,5 г');
  assert.equal(get('settings-shift-sales').textContent,'3 чашки на сумму 800 ₽');
  assert.equal(get('scene').attributes.inert,undefined);assert.equal(get('scene').attributes['aria-hidden'],'false');
  ui.render({...value,phase:'shift',shift:{...shift,remaining:59.2}});
  assert.equal(get('shift-timer').textContent,'1:00');
  ui.render({...value,phase:'shift',shift:{...shift,remaining:59}});
  assert.equal(get('shift-timer').textContent,'0:59');
  get('quality-panel').hidden=false;get('end-shift').click();
  assert.deepEqual(events,['end']);assert.equal(get('quality-panel').hidden,true,'ending closes settings through its own toggle');
  ui.dispose();assert.equal(get('shift-timer').hidden,true);get('end-shift').click();assert.deepEqual(events,['end'],'dispose removes callbacks');
});

test('end-of-shift receipt separates sales, ingredient quantities and charged expenses',()=>{
  const {get,events,ui}=fixture(),value=fresh();
  const report={number:2,elapsed:145.75,remaining:94.25,sold:3,revenue:1000,prices:{espresso:250,americano:300,cappuccino:450},
    used:{beans:54,water:245,milk:300},costs:{rent:1000,electricity:9.11,total:1009.11},
    expenses:1009.11,profit:-9.11,byDrink:{espresso:1,americano:1,cappuccino:1},lost:2,wrong:1,
    reason:'resources',exhaustedResource:'milk',balanceAfter:2990.89};
  ui.render({...value,phase:'results',report,balance:2990.89});
  assert.equal(get('career-menu').hidden,true);assert.equal(get('career-results').hidden,false);assert.equal(get('settings-shift').hidden,true);
  assert.equal(get('shift-timer').hidden,true);
  assert.equal(get('pause-toggle').hidden,true);
  assert.equal(get('report-reason').textContent,'Закончилось молоко.');
  assert.equal(get('report-title').textContent,'Смена 2 завершена');
  assert.equal(get('report-profit').textContent,'-9,11 ₽');assert.equal(get('report-overview').textContent,'3 чашки за 2:25');
  assert.equal(get('sold-americano').textContent,'1 × 300 ₽');assert.equal(get('income-cappuccino').textContent,'450 ₽');
  assert.equal(get('used-beans').textContent,'54 г');
  assert.equal(get('used-water').textContent,'245 мл');
  assert.equal(get('used-milk').textContent,'300 мл');
  for(const resource of ['beans','water','milk'])assert.equal(get(`cost-${resource}`),undefined);
  assert.equal(normalized(get('cost-rent').textContent),'1 000 ₽');assert.equal(get('cost-electricity').textContent,'9,11 ₽');
  assert.equal(normalized(get('report-expenses').textContent),'1 009,11 ₽');assert.equal(normalized(get('report-balance').textContent),'2 990,89 ₽');
  assert.equal(get('report-legacy-row').hidden,true);
  assert.match(get('report-guests').textContent,/2.*1/);assert.equal(get('report-title').focusCount,1);
  get('continue-menu').click();assert.deepEqual(events,['continue']);
  ui.render({...value,phase:'results',report:{...report,reason:'interrupted',revenue:800,prices:{espresso:200,americano:250,cappuccino:350},
    costs:{rent:150,electricity:9.11,legacy:20,total:179.11},expenses:179.11,profit:620.89}});
  assert.equal(get('sold-americano').textContent,'1 × 250 ₽');
  assert.equal(get('income-cappuccino').textContent,'350 ₽');
  assert.equal(get('report-legacy-row').hidden,false);assert.equal(get('report-legacy-cost').textContent,'20 ₽');
  assert.match(get('report-reason').textContent,/прервалась/);assert.equal(get('report-profit').attributes['data-result'],'positive');
  assert.equal(get('report-title').focusCount,1);
});

test('minimal non-browser hosts can create and dispose a no-op career interface',()=>{
  const ui=createShiftUI({documentRef:{getElementById:()=>null}});
  assert.doesNotThrow(()=>{ui.render(fresh());ui.dispose();});
  assert.doesNotMatch(html,/<button id="shop-button"[^>]*\bdisabled\b/);
  assert.match(html,/<span id="shift-timer" role="timer"/);
});

test('the career menu shows prices and the café close-up has an accessible return control',()=>{
  const {get,ui}=fixture();
  for(const drink of ['espresso','americano','cappuccino']){
    assert.match(get(`price-${drink}`).textContent,/^\d+ ₽$/);
  }
  assert.match(html,/<button id="cafe-menu-back"[^>]*aria-describedby="cafe-menu-description"/);
  assert.match(html,/<button id="menu-controls-guide"[^>]*aria-controls="controls-guide"/);
  assert.match(html,/<section id="quality-panel"[\s\S]*?<button id="settings-controls-guide"[^>]*aria-controls="controls-guide"/);
  assert.equal((html.match(/<dialog\b[^>]*>/g)||[]).length,1);
  assert.match(html,/<dialog id="controls-guide" aria-labelledby="controls-title">/);
  ui.dispose();
});
