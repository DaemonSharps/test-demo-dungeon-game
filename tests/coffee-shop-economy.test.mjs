import test from 'node:test';
import assert from 'node:assert/strict';
import {CafeCareer,CAREER_STORAGE_KEY,SHIFT_RULES} from '../games/coffee-ritual/cafe-shift.js';
import {CafeState} from '../games/coffee-ritual/cafe-state.js';
import {SHOP_PRODUCTS,productById,quoteCart} from '../games/coffee-ritual/shop-catalog.js';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,`${actual} != ${expected}`);
function memory(){
  const values=new Map();
  return {blocked:false,writes:0,getItem:key=>values.get(key)??null,setItem(key,value){
    if(this.blocked)throw new Error('quota');
    this.writes++;values.set(key,value);
  }};
}
function oldSave({stock={...SHIFT_RULES.starterStock},balance=3000,phase='menu',shift=null,report=null,totals={}}={}){
  const storage=memory();
  storage.setItem(CAREER_STORAGE_KEY,JSON.stringify({version:1,phase,profile:{balanceK:Math.round(balance*100),stock,
    totals:{shifts:0,revenueK:0,expensesK:0,lost:0,wrong:0,used:{beans:0,water:0,milk:0},
      byDrink:{espresso:0,americano:0,cappuccino:0},...totals}},shift,report}));
  return storage;
}
function fromOld(options){const storage=oldSave(options);return {storage,career:new CafeCareer({storage})};}
const one=id=>[{id,quantity:1}];

test('the seven fictional products have the requested sizes and decreasing small-pack unit prices',()=>{
  assert.deepEqual(SHOP_PRODUCTS.map(({id,resource,quantity,price})=>[id,resource,quantity,price]),[
    ['water-5000','water',5000,100],['milk-250','milk',250,35],['milk-500','milk',500,60],['milk-1000','milk',1000,100],
    ['beans-250','beans',250,400],['beans-500','beans',500,700],['beans-1000','beans',1000,1200]
  ]);
  assert.equal(Object.isFrozen(SHOP_PRODUCTS),true);
  for(const product of SHOP_PRODUCTS){
    assert.equal(Object.isFrozen(product),true);
    near(product.unitPrice,product.price/product.quantity*(product.resource==='water'?1000:100));
    assert.equal(productById(product.id),product);
  }
  assert.deepEqual(SHOP_PRODUCTS.filter(p=>p.resource==='milk').map(p=>p.unitPrice),[14,12,10]);
  assert.deepEqual(SHOP_PRODUCTS.filter(p=>p.resource==='beans').map(p=>p.unitPrice),[160,140,120]);
  assert.equal(productById('electricity'),null);assert.equal(productById(null),null);
});

test('checkout quotes combine repeated rows and use authoritative catalogue prices',()=>{
  const cart=[{id:'beans-250',quantity:2,price:0},{id:'milk-500',quantity:1},{id:'beans-250',quantity:1}];
  const before=JSON.stringify(cart),quote=quoteCart(cart);
  assert.equal(quote.count,4);assert.equal(quote.total,1260);assert.equal(quote.lines.length,2);
  assert.equal(quote.lines[0].count,3);assert.equal(quote.lines[0].total,1200);assert.equal(quote.lines[0].price,400);
  assert.equal(JSON.stringify(cart),before);assert.deepEqual(quoteCart([]),{lines:[],total:0,count:0});
  for(const invalid of [null,{},[null],[{}],[{id:'electricity',quantity:1}],...[-1,0,.5,'1',NaN,Infinity,1001].map(quantity=>[{id:'milk-250',quantity}])]){
    assert.equal(quoteCart(invalid),null);
  }
});

test('shop entry and exit are allowed only outside shifts and unpaid goods cannot become stock',()=>{
  const career=new CafeCareer({storage:null}),initial=career.snapshot();
  assert.equal(career.leaveShop(),false);assert.equal(career.purchase(one('milk-250'),'outside').reason,'not-in-shop');
  assert.equal(career.enterShop(),true);assert.equal(career.phase,'shop');assert.equal(career.enterShop(),false);
  assert.equal(career.canStart,false);assert.equal(career.startShift(),false);
  quoteCart(one('beans-1000'));
  assert.equal(career.leaveShop(),true);assert.deepEqual(career.snapshot(),initial);
  assert.equal(career.startShift(),true);assert.equal(career.enterShop(),false);assert.equal(career.leaveShop(),false);
  career.endShift();assert.equal(career.enterShop(),false);career.returnToMenu();assert.equal(career.enterShop(),true);
});

test('buying all seven packages atomically debits 2595 rubles and delivers the exact contents',()=>{
  const storage=memory(),career=new CafeCareer({storage});career.enterShop();
  const result=career.purchase(SHOP_PRODUCTS.map(p=>({id:p.id,quantity:1})),'receipt-all');
  assert.equal(result.ok,true);assert.equal(result.total,2595);assert.equal(result.balance,405);
  assert.deepEqual(result.stock,{beans:2250,water:10000,milk:4750});
  assert.equal(career.snapshot().totals.purchaseSpent,2595);assert.equal(career.snapshot().totals.expenses,2595);
  assert.equal(career.snapshot().totals.profit,-2595);
  result.stock.beans=0;assert.equal(career.snapshot().stock.beans,2250);
  const saved=JSON.parse(storage.getItem(CAREER_STORAGE_KEY));assert.equal(saved.version,3);assert.equal(saved.profile.balanceK,40500);
  assert.equal(saved.basket,undefined);assert.equal(saved.profile.basket,undefined);
  const reopened=new CafeCareer({storage});assert.equal(reopened.phase,'menu');assert.equal(reopened.snapshot().balance,405);
  assert.deepEqual(reopened.snapshot().stock,{beans:2250,water:10000,milk:4750});
});

test('failed carts, insufficient funds and invalid tokens change neither cash nor inventory',()=>{
  const storage=memory(),career=new CafeCareer({storage});career.enterShop();
  const snapshot=career.snapshot(),writes=storage.writes;
  assert.equal(career.purchase([{id:'beans-1000',quantity:3}],'poor').reason,'insufficient-funds');
  assert.equal(career.purchase([],'empty').reason,'empty-cart');
  assert.equal(career.purchase([{id:'milk-250',quantity:-1}],'bad').reason,'invalid-cart');
  assert.equal(career.purchase(one('milk-250'),null).reason,'invalid-token');
  assert.equal(career.purchase(one('milk-250'),' ').reason,'invalid-token');
  assert.equal(career.purchase(one('milk-250'),'x'.repeat(200)).reason,'invalid-token');
  assert.deepEqual(career.snapshot(),snapshot);assert.equal(storage.writes,writes);
  assert.equal(career.purchase(one('milk-250'),'poor').ok,true);
});

test('a successful checkout token cannot debit or deliver again, including after a reload',()=>{
  const storage=memory(),career=new CafeCareer({storage});career.enterShop();
  assert.equal(career.purchase(one('beans-250'),'receipt-1').ok,true);
  const paid=career.snapshot();assert.equal(career.purchase(one('milk-1000'),'receipt-1').reason,'duplicate');
  assert.deepEqual(career.snapshot(),paid);
  const reopened=new CafeCareer({storage});reopened.enterShop();
  assert.equal(reopened.purchase(one('beans-250'),'receipt-1').reason,'duplicate');
  assert.equal(reopened.snapshot().balance,2600);assert.equal(reopened.snapshot().stock.beans,750);
  assert.equal(reopened.purchase(one('beans-250'),'receipt-2').ok,true);
  assert.equal(reopened.snapshot().balance,2200);assert.equal(reopened.snapshot().stock.beans,1000);
});

test('the shop can reopen an empty cafe without granting unpaid resources',()=>{
  const {career,storage}=fromOld({stock:{beans:0,water:0,milk:0}});
  assert.equal(career.canStart,false);assert.equal(career.startShift(),false);assert.equal(career.enterShop(),true);
  assert.equal(career.purchase(['beans-250','water-5000','milk-250'].map(id=>({id,quantity:1})),'restock').ok,true);
  assert.equal(career.canStart,false);career.leaveShop();assert.equal(career.canStart,true);
  const reopened=new CafeCareer({storage});assert.equal(reopened.snapshot().balance,2465);
  assert.deepEqual(reopened.snapshot().stock,{beans:250,water:5000,milk:250});assert.equal(reopened.startShift(),true);
});

test('discarded purchased beans count as used stock without increasing shift charges',()=>{
  const {career}=fromOld({stock:{beans:0,water:5000,milk:3000}});career.enterShop();
  career.purchase(one('beans-250'),'beans');career.leaveShop();career.startShift();
  const state=new CafeState({consume:(key,quantity)=>career.consume(key,quantity)});
  state.toggleGrinder(true);for(let i=0;i<40;i++)state.update(.05);
  state.toggleGrinder(true);state.emptyDose();career.recordLost('wrong');
  const report=career.endShift();near(report.used.beans,9);
  assert.deepEqual(report.costs,{rent:1000,electricity:0,total:1000});
  assert.equal(report.expenses,1000);assert.equal(report.profit,-1000);
  assert.equal(report.balanceBefore,2600);assert.equal(report.balanceAfter,1600);assert.equal(report.wrong,1);
  assert.equal(career.snapshot().stock.beans,241);
});

test('shift sales exclude purchase costs and checkout counts once in career profit',()=>{
  const {career}=fromOld({stock:{beans:0,water:0,milk:0}});career.enterShop();
  career.purchase(['beans-250','water-5000','milk-500'].map(id=>({id,quantity:1})),'supplies');
  career.leaveShop();career.startShift();career.consume('beans',18);career.consume('water',45);career.consume('milk',300);
  career.recordSale('cappuccino-guest','cappuccino');const report=career.endShift();
  assert.deepEqual(report.used,{beans:18,water:45,milk:300});
  assert.equal(report.expenses,1000);assert.equal(report.profit,-550);assert.equal(report.balanceAfter,1890);
  const totals=career.snapshot().totals;assert.equal(totals.purchaseSpent,560);
  assert.equal(totals.expenses,1560);assert.equal(totals.profit,-1110);
});

test('supplies from legacy stock and multiple purchases are carried across shifts by quantity',()=>{
  const {career}=fromOld({stock:{beans:20,water:5000,milk:3000}});career.enterShop();
  career.purchase([{id:'beans-250',quantity:1},{id:'beans-500',quantity:1}],'mixed-prices');career.leaveShop();
  career.startShift();career.consume('beans',18);const first=career.endShift();
  assert.equal(first.used.beans,18);assert.equal(first.expenses,1000);
  career.returnToMenu();career.startShift();career.consume('beans',270);const second=career.endShift();
  assert.equal(second.used.beans,270);assert.equal(second.expenses,1000);
  assert.equal(second.balanceAfter,-100);assert.equal(career.snapshot().stock.beans,482);
});

test('fractional consumption survives reloads and the full package reduces stock to zero',()=>{
  const {career,storage}=fromOld({stock:{beans:0,water:5000,milk:3000}});career.enterShop();
  career.purchase(one('beans-250'),'fractional');career.leaveShop();career.startShift();
  for(let i=0;i<111;i++)career.consume('beans',.001);
  const first=career.endShift();assert.equal(first.used.beans,.111);assert.equal(first.expenses,1000);
  const reopened=new CafeCareer({storage});reopened.returnToMenu();reopened.startShift();
  reopened.consume('beans',.003);const second=reopened.endShift();assert.equal(second.used.beans,.003);
  reopened.returnToMenu();reopened.startShift();reopened.consume('beans',1000);const third=reopened.tick(0);
  assert.equal(third.reason,'resources');assert.equal(third.used.beans,249.886);
  near(first.used.beans+second.used.beans+third.used.beans,250);
  assert.equal(reopened.snapshot().stock.beans,0);assert.equal(reopened.snapshot().totals.purchaseSpent,400);
  assert.equal(reopened.snapshot().balance,-400);
});

test('an interrupted prepaid shift and its saved report settle once without repricing its supplies',()=>{
  const {career,storage}=fromOld({stock:{beans:0,water:5000,milk:3000}});career.enterShop();
  career.purchase(one('beans-250'),'prepaid');career.leaveShop();career.startShift();
  career.consume('beans',18);career.consume('water',40);career.recordSale('guest','espresso');career.tick(60);career.save();
  const reopened=new CafeCareer({storage}),report=reopened.report;
  assert.equal(report.reason,'interrupted');assert.equal(report.used.beans,18);
  assert.deepEqual(report.costs,{rent:1000,electricity:3.75,total:1003.75});assert.equal(report.balanceAfter,1846.25);
  assert.equal(report.expenses,1003.75);assert.equal(report.profit,-753.75);
  assert.deepEqual(new CafeCareer({storage}).snapshot(),reopened.snapshot());
});

test('fractional water usage persists when the remaining part of a large bottle is exhausted',()=>{
  const {career}=fromOld({stock:{beans:500,water:0,milk:3000}});career.enterShop();
  career.purchase(one('water-5000'),'rounding');career.leaveShop();career.startShift();career.consume('water',.25);
  assert.equal(career.endShift().used.water,.25);
  career.returnToMenu();career.startShift();career.consume('water',.25);
  assert.equal(career.endShift().used.water,.25);
  career.returnToMenu();career.startShift();career.consume('water',10000);
  assert.equal(career.tick(0).used.water,4999.5);assert.equal(career.snapshot().totals.used.water,5000);
  assert.equal(career.snapshot().totals.purchaseSpent,100);assert.equal(career.snapshot().balance,-100);
});

test('version 1 interrupted work settles at its original rent and cannot replay its payout',()=>{
  const storage=oldSave({phase:'shift',stock:{beans:482,water:4960,milk:3000},shift:{number:1,elapsed:60,
    used:{beans:18,water:40,milk:0},byDrink:{espresso:1,americano:0,cappuccino:0},lost:0,wrong:0,saleTokens:['string:guest-1']}});
  const career=new CafeCareer({storage});
  assert.equal(career.report.reason,'interrupted');
  assert.deepEqual(career.report.costs,{rent:150,electricity:3.75,total:153.75});
  assert.equal(career.snapshot().balance,3046.25);
  assert.deepEqual(new CafeCareer({storage}).snapshot(),career.snapshot());
  assert.equal(JSON.parse(storage.getItem(CAREER_STORAGE_KEY)).version,3);
});

test('an already settled version 1 report migrates without applying its expenses again',()=>{
  const storage=oldSave({phase:'results',balance:2792.6,stock:{beans:482,water:4835,milk:2700},
    totals:{shifts:1,expensesK:20740,used:{beans:18,water:165,milk:300}},report:{number:1,elapsed:40,reason:'manual',
      used:{beans:18,water:165,milk:300},byDrink:{espresso:0,americano:0,cappuccino:0},lost:1,wrong:1,balanceBefore:3000,balanceAfter:2792.6}});
  const career=new CafeCareer({storage});assert.equal(career.phase,'results');assert.equal(career.report.expenses,207.4);
  assert.deepEqual(career.report.costs,{rent:150,electricity:2.5,total:207.4,legacy:54.9});
  assert.equal(career.snapshot().balance,2792.6);assert.equal(career.snapshot().totals.shifts,1);
  assert.deepEqual(new CafeCareer({storage}).snapshot(),career.snapshot());
});

test('a settled version 2 career keeps its cash history and checkout tokens after removing lot valuation',()=>{
  const storage=oldSave({
    phase:'results',balance:2645.45,stock:{beans:232,water:4960,milk:3000},
    totals:{shifts:1,revenueK:20000,expensesK:18335,prepaidCostsK:2880,purchaseSpentK:40000},
    report:{number:1,elapsed:60,reason:'manual',used:{beans:18,water:40,milk:0},byDrink:{espresso:1},balanceBefore:2600,balanceAfter:2645.45,
      costs:{beans:28.8,water:.8,milk:0,rent:150,electricity:3.75,total:183.35}}
  });
  const raw=JSON.parse(storage.getItem(CAREER_STORAGE_KEY));
  raw.version=2;raw.profile.purchaseTokens=['string:paid-beans'];
  storage.setItem(CAREER_STORAGE_KEY,JSON.stringify(raw));
  const career=new CafeCareer({storage}),migrated=career.snapshot();
  assert.equal(migrated.balance,2645.45);
  assert.deepEqual(migrated.report.prices,{espresso:200,americano:250,cappuccino:350});
  assert.deepEqual(migrated.report.costs,{rent:150,electricity:3.75,total:154.55,legacy:.8});
  assert.equal(migrated.report.profit,45.45);assert.equal(migrated.totals.profit,-354.55);
  assert.deepEqual(migrated.stock,{beans:232,water:4960,milk:3000});
  assert.deepEqual(new CafeCareer({storage}).snapshot(),migrated);
  career.returnToMenu();career.enterShop();
  assert.equal(career.purchase(one('beans-250'),'paid-beans').reason,'duplicate');
  career.leaveShop();career.startShift();career.consume('beans',18);
  assert.equal(career.endShift().costs.rent,1000);assert.equal(career.snapshot().balance,1645.45);
});

test('a checkout write failure rolls back cash, goods and retry token together',()=>{
  const storage=memory(),career=new CafeCareer({storage});career.enterShop();const before=career.snapshot();
  storage.blocked=true;assert.equal(career.purchase(one('milk-500'),'retry').reason,'save-failed');
  assert.deepEqual(career.snapshot(),before);storage.blocked=false;
  assert.equal(career.purchase(one('milk-500'),'retry').ok,true);
  assert.equal(new CafeCareer({storage}).snapshot().balance,2940);
});

test('storage blocked from construction permits in-memory shopping and cafe play',()=>{
  const storage={getItem(){throw new Error('blocked');},setItem(){throw new Error('blocked');}};
  const career=new CafeCareer({storage});assert.equal(career.enterShop(),true);
  assert.equal(career.purchase(one('milk-250'),'session-only').ok,true);
  assert.equal(career.snapshot().balance,2965);assert.equal(career.snapshot().stock.milk,3250);
  assert.equal(career.purchase(one('milk-250'),'session-only').reason,'duplicate');
  career.leaveShop();assert.equal(career.startShift(),true);career.tick(240);
  assert.equal(career.snapshot().balance,1950);assert.equal(career.report.reason,'time');
});

test('oversized orders leave stock and balance intact, and obsolete lot data cannot override valid stock',()=>{
  const {career}=fromOld({stock:{beans:1e9,water:5000,milk:3000}});career.enterShop();const before=career.snapshot();
  assert.equal(career.purchase(one('beans-250'),'overflow').reason,'stock-limit');assert.deepEqual(career.snapshot(),before);
  const storage=oldSave();const raw=JSON.parse(storage.getItem(CAREER_STORAGE_KEY));
  raw.version=2;raw.profile.lots={beans:[{quantity:1e10,initialQuantity:0}]};storage.setItem(CAREER_STORAGE_KEY,JSON.stringify(raw));
  const restored=new CafeCareer({storage});assert.deepEqual(restored.snapshot().stock,SHIFT_RULES.starterStock);
  restored.startShift();restored.consume('beans',18);assert.equal(restored.endShift().expenses,1000);
});
