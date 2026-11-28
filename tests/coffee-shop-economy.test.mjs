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
  assert.equal(career.snapshot().totals.purchaseSpent,2595);assert.equal(career.snapshot().totals.expenses,0);
  result.stock.beans=0;assert.equal(career.snapshot().stock.beans,2250);
  const saved=JSON.parse(storage.getItem(CAREER_STORAGE_KEY));assert.equal(saved.version,2);assert.equal(saved.profile.balanceK,40500);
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

test('discarded purchased beans retain their real cost without being debited a second time',()=>{
  const {career}=fromOld({stock:{beans:0,water:5000,milk:3000}});career.enterShop();
  career.purchase(one('beans-250'),'beans');career.leaveShop();career.startShift();
  const state=new CafeState({consume:(key,quantity)=>career.consume(key,quantity)});
  state.toggleGrinder(true);for(let i=0;i<40;i++)state.update(.05);
  state.toggleGrinder(true);state.emptyDose();career.recordLost('wrong');
  const report=career.endShift();near(report.used.beans,9);
  assert.equal(report.costs.beans,14.4);assert.equal(report.prepaidCosts,14.4);assert.equal(report.expenses,164.4);
  assert.equal(report.profit,-164.4);assert.equal(report.cashExpenses,150);assert.equal(report.cashProfit,-150);
  assert.equal(report.balanceBefore,2600);assert.equal(report.balanceAfter,2450);assert.equal(report.wrong,1);
  assert.equal(career.snapshot().stock.beans,241);
});

test('a drink made entirely from purchased supplies reports a margin but credits revenue minus overheads',()=>{
  const {career}=fromOld({stock:{beans:0,water:0,milk:0}});career.enterShop();
  career.purchase(['beans-250','water-5000','milk-500'].map(id=>({id,quantity:1})),'supplies');
  career.leaveShop();career.startShift();career.consume('beans',18);career.consume('water',45);career.consume('milk',300);
  career.recordSale('cappuccino-guest','cappuccino');const report=career.endShift();
  // 18 g × 1.60 + 45 ml × .02 + 300 ml × .12 = 65.70 rubles.
  assert.equal(report.prepaidCosts,65.7);assert.equal(report.expenses,215.7);assert.equal(report.profit,134.3);
  assert.equal(report.cashExpenses,150);assert.equal(report.cashProfit,200);assert.equal(report.balanceAfter,2640);
  const totals=career.snapshot().totals;assert.equal(totals.purchaseSpent,560);assert.equal(totals.prepaidCosts,65.7);
  assert.equal(totals.cashExpenses,150);assert.equal(totals.cashProfit,200);
});

test('FIFO consumes the remaining legacy stock first and retains the price of each prepaid pack',()=>{
  const {career}=fromOld({stock:{beans:20,water:5000,milk:3000}});career.enterShop();
  career.purchase([{id:'beans-250',quantity:1},{id:'beans-500',quantity:1}],'mixed-prices');career.leaveShop();
  career.startShift();career.consume('beans',18);const first=career.endShift();
  assert.equal(first.costs.beans,21.6);assert.equal(first.prepaidCosts,0);assert.equal(first.cashExpenses,171.6);
  career.returnToMenu();career.startShift();career.consume('beans',270);const second=career.endShift();
  // 2 g legacy × 1.20 + 250 g first pack × 1.60 + 18 g second pack × 1.40.
  assert.equal(second.costs.beans,427.6);assert.equal(second.prepaidCosts,425.2);assert.equal(second.cashExpenses,152.4);
  assert.equal(second.balanceAfter,1576);assert.equal(career.snapshot().stock.beans,482);
});

test('sub-kopeck animation consumption is aggregated and package cost is exact across shifts',()=>{
  const {career,storage}=fromOld({stock:{beans:0,water:5000,milk:3000}});career.enterShop();
  career.purchase(one('beans-250'),'fractional');career.leaveShop();career.startShift();
  for(let i=0;i<111;i++)career.consume('beans',.001);
  const first=career.endShift();assert.equal(first.used.beans,.111);assert.equal(first.costs.beans,.18);
  const reopened=new CafeCareer({storage});reopened.returnToMenu();reopened.startShift();
  reopened.consume('beans',.003);const second=reopened.endShift();assert.equal(second.costs.beans,0);
  reopened.returnToMenu();reopened.startShift();reopened.consume('beans',1000);const third=reopened.tick(0);
  assert.equal(third.reason,'resources');assert.equal(third.costs.beans,399.82);
  near(first.costs.beans+second.costs.beans+third.costs.beans,400);
  assert.equal(reopened.snapshot().stock.beans,0);assert.equal(reopened.snapshot().totals.prepaidCosts,400);
  assert.equal(reopened.snapshot().balance,2150); // 3000 − 400 purchase − 3 × 150 rent.
});

test('an interrupted prepaid shift and its saved report settle once without repricing its supplies',()=>{
  const {career,storage}=fromOld({stock:{beans:0,water:5000,milk:3000}});career.enterShop();
  career.purchase(one('beans-250'),'prepaid');career.leaveShop();career.startShift();
  career.consume('beans',18);career.consume('water',40);career.recordSale('guest','espresso');career.tick(60);career.save();
  const reopened=new CafeCareer({storage}),report=reopened.report;
  assert.equal(report.reason,'interrupted');assert.equal(report.prepaidCosts,28.8);
  assert.equal(report.costs.beans,28.8);assert.equal(report.cashExpenses,154.55);assert.equal(report.balanceAfter,2645.45);
  assert.equal(report.expenses,183.35);assert.equal(report.profit,16.65);
  assert.deepEqual(new CafeCareer({storage}).snapshot(),reopened.snapshot());
});

test('half-kopeck water usage rounds consistently without cancellation against a large bottle',()=>{
  const {career}=fromOld({stock:{beans:500,water:0,milk:3000}});career.enterShop();
  career.purchase(one('water-5000'),'rounding');career.leaveShop();career.startShift();career.consume('water',.25);
  assert.equal(career.endShift().costs.water,.01);
  career.returnToMenu();career.startShift();career.consume('water',.25);
  assert.equal(career.endShift().costs.water,0);
  career.returnToMenu();career.startShift();career.consume('water',10000);
  assert.equal(career.tick(0).costs.water,99.99);assert.equal(career.snapshot().totals.prepaidCosts,100);
});

test('version 1 interrupted work migrates with its unpaid cost and cannot replay its payout',()=>{
  const storage=oldSave({phase:'shift',stock:{beans:482,water:4960,milk:3000},shift:{number:1,elapsed:60,
    used:{beans:18,water:40,milk:0},byDrink:{espresso:1,americano:0,cappuccino:0},lost:0,wrong:0,saleTokens:['string:guest-1']}});
  const career=new CafeCareer({storage});
  assert.equal(career.report.reason,'interrupted');assert.equal(career.report.prepaidCosts,0);
  assert.equal(career.report.cashExpenses,176.15);assert.equal(career.snapshot().balance,3023.85);
  assert.deepEqual(new CafeCareer({storage}).snapshot(),career.snapshot());
  assert.equal(JSON.parse(storage.getItem(CAREER_STORAGE_KEY)).version,2);
});

test('an already settled version 1 report migrates without applying its expenses again',()=>{
  const storage=oldSave({phase:'results',balance:2792.6,stock:{beans:482,water:4835,milk:2700},
    totals:{shifts:1,expensesK:20740,used:{beans:18,water:165,milk:300}},report:{number:1,elapsed:40,reason:'manual',
      used:{beans:18,water:165,milk:300},byDrink:{espresso:0,americano:0,cappuccino:0},lost:1,wrong:1,balanceBefore:3000,balanceAfter:2792.6}});
  const career=new CafeCareer({storage});assert.equal(career.phase,'results');assert.equal(career.report.expenses,207.4);
  assert.equal(career.report.prepaidCosts,0);assert.equal(career.report.cashExpenses,207.4);
  assert.equal(career.snapshot().balance,2792.6);assert.equal(career.snapshot().totals.shifts,1);
  assert.deepEqual(new CafeCareer({storage}).snapshot(),career.snapshot());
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
  assert.equal(career.snapshot().balance,2800);assert.equal(career.report.reason,'time');
});

test('oversized stock and corrupted purchase lots cannot produce free purchases or invalid balances',()=>{
  const {career}=fromOld({stock:{beans:1e9,water:5000,milk:3000}});career.enterShop();const before=career.snapshot();
  assert.equal(career.purchase(one('beans-250'),'overflow').reason,'stock-limit');assert.deepEqual(career.snapshot(),before);
  const storage=memory();new CafeCareer({storage});const raw=JSON.parse(storage.getItem(CAREER_STORAGE_KEY));
  raw.profile.lots.beans[0].initialQuantity=0;storage.setItem(CAREER_STORAGE_KEY,JSON.stringify(raw));
  const restored=new CafeCareer({storage});assert.deepEqual(restored.snapshot().stock,SHIFT_RULES.starterStock);
  restored.startShift();restored.consume('beans',18);assert.equal(restored.endShift().costs.beans,21.6);
});
