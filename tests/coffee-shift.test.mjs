import test from 'node:test';
import assert from 'node:assert/strict';
import {CafeCareer,SHIFT_RULES,CAREER_STORAGE_KEY} from '../games/coffee-ritual/cafe-shift.js';
import {DRINKS} from '../games/coffee-ritual/recipes.js';

function storage(){const values=new Map();return {writes:0,getItem:key=>values.get(key)??null,setItem(key,value){this.writes++;values.set(key,value);}};}
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,`${actual} != ${expected}`);

test('a shift lasts 240 active seconds and settles rent and elapsed electricity only once',()=>{
  const career=new CafeCareer({storage:null});
  assert.equal(career.phase,'menu');assert.equal(career.active,false);assert.equal(career.snapshot().balance,3000);
  assert.equal(career.consume('beans',1),0);assert.equal(career.recordSale('before','espresso'),false);
  assert.equal(career.startShift(),true);assert.equal(career.startShift(),false);
  career.tick(239.75);near(career.remaining,.25);assert.equal(career.active,true);
  const report=career.tick(2);
  assert.equal(career.phase,'results');assert.equal(report.reason,'time');assert.equal(report.elapsed,240);
  assert.deepEqual(report.costs,{beans:0,water:0,milk:0,rent:150,electricity:15,total:165});
  assert.equal(report.profit,-165);assert.equal(report.balanceAfter,2835);
  const settled=career.snapshot();assert.deepEqual(career.endShift('manual'),report);assert.equal(career.tick(100),null);
  assert.deepEqual(career.snapshot(),settled);
  assert.equal(career.returnToMenu(),true);assert.equal(career.startShift(),true);
  assert.equal(career.snapshot().shift.number,2);assert.deepEqual(career.snapshot().stock,SHIFT_RULES.starterStock);
});

test('accepted handoffs use the three requested prices and duplicate tokens cannot pay twice',()=>{
  const career=new CafeCareer({storage:null});career.startShift();
  assert.deepEqual(DRINKS.map(drink=>drink.price),[200,250,350]);
  for(const drink of DRINKS){assert.equal(career.recordSale(drink.id,drink.id),true);assert.equal(career.recordSale(drink.id,drink.id),false);}
  assert.equal(career.recordSale('invalid','latte'),false);assert.equal(career.recordSale(NaN,'espresso'),false);
  const shift=career.snapshot().shift;assert.equal(shift.sold,3);assert.equal(shift.revenue,800);
  assert.deepEqual(shift.byDrink,{espresso:1,americano:1,cappuccino:1});
  career.tick(120);const report=career.endShift('manual');
  assert.equal(report.costs.electricity,7.5);assert.equal(report.expenses,157.5);assert.equal(report.profit,642.5);
  assert.equal(career.snapshot().balance,3642.5);assert.equal(career.snapshot().totals.revenue,800);
  assert.equal(career.recordSale('after','espresso'),false);
});

test('ingredients leave stock immediately and waste costs are not conditional on a successful sale',()=>{
  const career=new CafeCareer({storage:null});career.startShift();
  assert.equal(career.consume('beans',18),18);assert.equal(career.consume('water',165),165);assert.equal(career.consume('milk',300),300);
  assert.deepEqual(career.snapshot().stock,{beans:482,water:4835,milk:2700});
  assert.deepEqual(career.snapshot().shift.used,{beans:18,water:165,milk:300});
  career.recordLost('timeout');career.recordLost('wrong');assert.equal(career.recordLost('unknown'),false);
  career.tick(40);const report=career.endShift();
  assert.equal(report.sold,0);assert.equal(report.revenue,0);assert.equal(report.lost,1);assert.equal(report.wrong,1);
  assert.deepEqual(report.costs,{beans:21.6,water:3.3,milk:30,rent:150,electricity:2.5,total:207.4});
  assert.equal(report.profit,-207.4);assert.equal(report.balanceAfter,2792.6);
  career.returnToMenu();career.startShift();assert.deepEqual(career.snapshot().stock,{beans:482,water:4835,milk:2700});
});

test('costs round aggregate usage to kopecks instead of rounding every animation frame',()=>{
  const career=new CafeCareer({storage:null});career.startShift();
  for(let i=0;i<1000;i++){career.consume('beans',.001);career.consume('water',.001);career.consume('milk',.001);}
  const report=career.endShift();assert.deepEqual(report.used,{beans:1,water:1,milk:1});
  assert.deepEqual(report.costs,{beans:1.2,water:.02,milk:.1,rent:150,electricity:0,total:151.32});
  assert.equal(report.expenses,report.costs.total);
  near(report.expenses,report.costs.beans+report.costs.water+report.costs.milk+report.costs.rent+report.costs.electricity);
});

test('resource exhaustion truncates the final action, stops later consumption and closes the shift',()=>{
  const career=new CafeCareer({storage:null});career.startShift();career.tick(15);
  assert.equal(career.consume('beans',499.5),499.5);assert.equal(career.consume('beans',2),.5);
  assert.equal(career.exhaustedResource,'beans');assert.equal(career.snapshot().stock.beans,0);
  assert.equal(career.consume('beans',1),0);assert.equal(career.consume('milk',1),0);
  assert.equal(career.recordSale('too-late','espresso'),false);
  const report=career.tick(.05);assert.equal(report.reason,'resources');assert.equal(report.exhaustedResource,'beans');
  assert.equal(report.elapsed,15);assert.equal(report.used.beans,500);assert.equal(report.used.milk,0);
  career.returnToMenu();assert.equal(career.canStart,false);assert.equal(career.startShift(),false);
});

test('invalid and negative inputs cannot increase stock, income or time',()=>{
  const career=new CafeCareer({storage:null});career.startShift();const before=career.snapshot();
  for(const quantity of [-1,NaN,Infinity,undefined,'10'])assert.equal(career.consume('beans',quantity),0);
  assert.equal(career.consume('other',12),0);
  for(const dt of [-1,NaN,Infinity,undefined,'10'])career.tick(dt);
  assert.deepEqual(career.snapshot(),before);
});

test('an interrupted saved shift keeps consumed stock and settles once when reopened',()=>{
  const saved=storage(),first=new CafeCareer({storage:saved});first.startShift();
  first.consume('beans',18);first.consume('water',40);first.recordSale('guest-1','espresso');first.tick(60);first.save();
  const reopened=new CafeCareer({storage:saved});
  assert.equal(reopened.phase,'results');assert.equal(reopened.report.reason,'interrupted');assert.equal(reopened.report.elapsed,60);
  assert.equal(reopened.report.sold,1);assert.equal(reopened.report.revenue,200);assert.equal(reopened.report.expenses,176.15);
  assert.equal(reopened.snapshot().balance,3023.85);assert.deepEqual(reopened.snapshot().stock,{beans:482,water:4960,milk:3000});
  assert.equal(reopened.snapshot().totals.shifts,1);
  const again=new CafeCareer({storage:saved});assert.deepEqual(again.snapshot(),reopened.snapshot());
  again.returnToMenu();again.startShift();assert.equal(again.snapshot().shift.number,2);
  assert.deepEqual(again.snapshot().stock,{beans:482,water:4960,milk:3000});
});

test('saving is throttled during work but sales and explicit lifecycle saves are durable',()=>{
  const saved=storage(),career=new CafeCareer({storage:saved});career.startShift();const writes=saved.writes;
  for(let i=0;i<90;i++){career.consume('water',.01);career.tick(.01);}
  assert.equal(saved.writes,writes);career.tick(.11);assert.equal(saved.writes,writes+1);
  career.recordSale('customer','cappuccino');assert.equal(saved.writes,writes+2);
  career.consume('milk',2);career.save();assert.equal(saved.writes,writes+3);
  const data=JSON.parse(saved.getItem(CAREER_STORAGE_KEY));assert.equal(data.shift.byDrink.cappuccino,1);near(data.profile.stock.milk,2998);
});

test('blocked storage and invalid saves do not break play, and snapshots cannot mutate the ledger',()=>{
  const blocked={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');}};
  const career=new CafeCareer({storage:blocked});assert.equal(career.startShift(),true);career.tick(240);assert.equal(career.report.reason,'time');
  const saved=storage();saved.setItem(CAREER_STORAGE_KEY,'not-json');const fresh=new CafeCareer({storage:saved});
  assert.equal(fresh.snapshot().balance,3000);const snapshot=fresh.snapshot();snapshot.stock.beans=0;snapshot.totals.byDrink.espresso=99;
  assert.equal(fresh.snapshot().stock.beans,500);assert.equal(fresh.snapshot().totals.sold,0);
  const malformed={version:1,profile:{balanceK:300000,stock:{beans:-1,water:2,milk:3},totals:{}}};
  saved.setItem(CAREER_STORAGE_KEY,JSON.stringify(malformed));assert.deepEqual(new CafeCareer({storage:saved}).snapshot().stock,SHIFT_RULES.starterStock);
});
