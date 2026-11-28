import { DRINKS, drinkById } from './recipes.js?v=20261129-shifts';
import { quoteCart } from './shop-catalog.js?v=20261129-shop';

// Provisional game balance, not real market prices. Old/starter stock is paid
// for at shift end. Shop purchases are paid immediately and never charged twice.
export const SHIFT_RULES = Object.freeze({
  duration:240, initialBalance:3000,
  starterStock:Object.freeze({beans:500,water:5000,milk:3000}),
  resourceRates:Object.freeze({beans:1.2,water:.02,milk:.10}),
  rent:150, electricityPerShift:15
});
// Keep the original key so existing cafes migrate without losing progress.
export const CAREER_STORAGE_KEY='coffee-ritual:career:v1';
const RESOURCES=['beans','water','milk'];
const REASONS=new Set(['time','resources','manual','interrupted']);
const EPSILON=1e-8;
const MAX_STOCK=1e9;
const MAX_LOTS=10000;
const emptyResources=()=>({beans:0,water:0,milk:0});
const emptyDrinks=()=>({espresso:0,americano:0,cappuccino:0});
const rubles=kopecks=>kopecks/100;
const kopecks=amount=>Math.round(amount*100);
const bounded=(value,min=0,max=1e12)=>Number.isFinite(value)?Math.min(max,Math.max(min,value)):min;
const integer=(value,max=1e9)=>Math.floor(bounded(value,0,max));
const amount=value=>Math.round(bounded(value,0,MAX_STOCK)*1e9)/1e9;
const copy=value=>value===null?null:JSON.parse(JSON.stringify(value));
function readStorage(){try{return globalThis.localStorage??null;}catch{return null;}}
function quantities(value){return Object.fromEntries(RESOURCES.map(key=>[key,amount(value?.[key])]));}
function drinks(value){return Object.fromEntries(DRINKS.map(drink=>[drink.id,integer(value?.[drink.id],1e7)]));}
function sumSales(byDrink){return DRINKS.reduce((sum,drink)=>sum+byDrink[drink.id]*kopecks(drink.price),0);}
function sumDrinks(byDrink){return Object.values(byDrink).reduce((sum,count)=>sum+count,0);}
function legacyCosts(used){return Object.fromEntries(RESOURCES.map(key=>[key,kopecks(used[key]*SHIFT_RULES.resourceRates[key])]));}
function withOverheads(ingredientCosts,elapsed){
  const costs={...ingredientCosts};
  costs.rent=kopecks(SHIFT_RULES.rent);
  costs.electricity=kopecks(SHIFT_RULES.electricityPerShift*Math.min(SHIFT_RULES.duration,Math.max(0,elapsed))/SHIFT_RULES.duration);
  costs.total=costs.beans+costs.water+costs.milk+costs.rent+costs.electricity;
  return costs;
}
function makeLot(quantity,costK,prepaid){return {quantity,initialQuantity:quantity,costK,settledK:0,prepaid};}
function legacyLots(stock){
  return Object.fromEntries(RESOURCES.map(key=>[key,stock[key]>0?[makeLot(stock[key],kopecks(stock[key]*SHIFT_RULES.resourceRates[key]),false)]:[]]));
}
// A lot retains its original quantity and price. Only the cumulative consumed
// value is rounded at settlement: tiny animation frames do not each round to a
// kopeck, and emptying a package allocates exactly its remaining purchase cost.
function consumedCostK(lot){
  if(lot.quantity<=0)return lot.costK;
  const used=amount(lot.initialQuantity-lot.quantity);
  return Math.round(used*(lot.costK/lot.initialQuantity));
}
function currentCosts(shift,lots){
  const ingredients={...(shift.legacyCostsK??emptyResources())};
  let prepaidK=0;
  for(const key of RESOURCES)for(const lot of lots[key]){
    const cost=Math.max(0,consumedCostK(lot)-lot.settledK);
    ingredients[key]+=cost;
    if(lot.prepaid)prepaidK+=cost;
  }
  return {costsK:withOverheads(ingredients,shift.elapsed),prepaidK};
}
function settleLots(lots){
  for(const key of RESOURCES){
    for(const lot of lots[key])lot.settledK=consumedCostK(lot);
    lots[key]=lots[key].filter(lot=>lot.quantity>0);
  }
}
function appendLot(lots,lot){
  const previous=lots.at(-1);
  if(previous&&previous.prepaid===lot.prepaid&&previous.quantity===previous.initialQuantity&&previous.settledK===0&&
    previous.costK/previous.initialQuantity===lot.costK/lot.initialQuantity){
    previous.quantity+=lot.quantity;previous.initialQuantity+=lot.quantity;previous.costK+=lot.costK;
  }else lots.push(lot);
}
function restoreLots(value,stock){
  if(!value||typeof value!=='object')return null;
  const lots={};
  for(const key of RESOURCES){
    if(!Array.isArray(value[key])||value[key].length>MAX_LOTS)return null;
    const restored=[];let total=0;
    for(const lot of value[key]){
      if(!lot||!Number.isFinite(lot.quantity)||lot.quantity<0||lot.quantity>MAX_STOCK||
        !Number.isFinite(lot.initialQuantity)||lot.initialQuantity<=0||lot.initialQuantity>MAX_STOCK||lot.quantity>lot.initialQuantity||
        !Number.isSafeInteger(lot.costK)||lot.costK<0||lot.costK>1e14||
        !Number.isSafeInteger(lot.settledK)||lot.settledK<0||lot.settledK>lot.costK||typeof lot.prepaid!=='boolean')return null;
      const next={quantity:amount(lot.quantity),initialQuantity:amount(lot.initialQuantity),costK:lot.costK,settledK:lot.settledK,prepaid:lot.prepaid};
      if(next.initialQuantity<=0||next.settledK>consumedCostK(next))return null;
      restored.push(next);total+=next.quantity;
    }
    if(Math.abs(total-stock[key])>1e-6)return null;
    lots[key]=restored;
  }
  return lots;
}
function newProfile(){
  const stock={...SHIFT_RULES.starterStock};
  return {balanceK:kopecks(SHIFT_RULES.initialBalance),stock,lots:legacyLots(stock),purchaseTokens:[],
    totals:{shifts:0,revenueK:0,expensesK:0,prepaidCostsK:0,purchaseSpentK:0,lost:0,wrong:0,used:emptyResources(),byDrink:emptyDrinks()}};
}
function restoreProfile(value,version){
  if(!value||!Number.isSafeInteger(value.balanceK)||!value.stock||!value.totals)return null;
  if(RESOURCES.some(key=>!Number.isFinite(value.stock[key])||value.stock[key]<0||value.stock[key]>MAX_STOCK))return null;
  const totals=value.totals,stock=quantities(value.stock),restoredLots=version===2?restoreLots(value.lots,stock):null;
  const expensesK=integer(totals.expensesK,1e14);
  return {hasLotLedger:!!restoredLots,profile:{balanceK:Math.round(bounded(value.balanceK,-1e14,1e14)),stock,lots:restoredLots??legacyLots(stock),
    purchaseTokens:version===2&&Array.isArray(value.purchaseTokens)?[...new Set(value.purchaseTokens.filter(token=>typeof token==='string'&&token.length<=160))]:[],
    totals:{shifts:integer(totals.shifts),revenueK:integer(totals.revenueK,1e14),expensesK,
      prepaidCostsK:version===2?integer(totals.prepaidCostsK,expensesK):0,purchaseSpentK:version===2?integer(totals.purchaseSpentK,1e14):0,
      lost:integer(totals.lost),wrong:integer(totals.wrong),used:quantities(totals.used),byDrink:drinks(totals.byDrink)}}};
}
function restoreShift(value,number){
  if(!value||typeof value!=='object')return null;
  return {number:Math.max(1,integer(number)),elapsed:bounded(value.elapsed,0,SHIFT_RULES.duration),
    used:quantities(value.used),byDrink:drinks(value.byDrink),lost:integer(value.lost),wrong:integer(value.wrong),
    saleTokens:new Set(Array.isArray(value.saleTokens)?value.saleTokens.filter(token=>typeof token==='string'&&token.length<=160):[])};
}
function describeShift(shift,{costsK,prepaidK}){
  const revenueK=sumSales(shift.byDrink),cashExpensesK=costsK.total-prepaidK;
  return {number:shift.number,elapsed:shift.elapsed,remaining:Math.max(0,SHIFT_RULES.duration-shift.elapsed),
    sold:sumDrinks(shift.byDrink),revenue:rubles(revenueK),used:{...shift.used},byDrink:{...shift.byDrink},
    lost:shift.lost,wrong:shift.wrong,costs:Object.fromEntries(Object.entries(costsK).map(([key,value])=>[key,rubles(value)])),
    expenses:rubles(costsK.total),profit:rubles(revenueK-costsK.total),prepaidCosts:rubles(prepaidK),
    cashExpenses:rubles(cashExpensesK),cashProfit:rubles(revenueK-cashExpensesK)};
}
function restoreReport(value,version){
  if(!value||!REASONS.has(value.reason))return null;
  const shift=restoreShift(value,value.number);if(!shift)return null;
  const hasCosts=version===2&&RESOURCES.every(key=>Number.isFinite(value.costs?.[key])&&value.costs[key]>=0&&value.costs[key]<=1e12);
  const ingredients=hasCosts?Object.fromEntries(RESOURCES.map(key=>[key,kopecks(value.costs[key])])):legacyCosts(shift.used);
  const ingredientTotal=RESOURCES.reduce((sum,key)=>sum+ingredients[key],0);
  const prepaidK=hasCosts?Math.min(ingredientTotal,kopecks(bounded(value.prepaidCosts,0,1e12))):0;
  const description=describeShift(shift,{costsK:withOverheads(ingredients,shift.elapsed),prepaidK});
  const before=kopecks(bounded(value.balanceBefore,-1e12,1e12));
  return {...description,reason:value.reason,exhaustedResource:RESOURCES.includes(value.exhaustedResource)?value.exhaustedResource:null,
    balanceBefore:rubles(before),balanceAfter:rubles(before+kopecks(description.cashProfit))};
}

export class CafeCareer {
  constructor({storage=readStorage(),storageKey=CAREER_STORAGE_KEY}={}){
    this._storage=storage;this._storageKey=storageKey;this._profile=newProfile();this._shift=null;
    this._phase='menu';this._report=null;this._exhaustedResource=null;this._lastSavedElapsed=0;this._dirty=false;
    let stored=null;
    try{const raw=storage?.getItem(storageKey);if(raw)stored=JSON.parse(raw);}catch{}
    const restored=[1,2].includes(stored?.version)?restoreProfile(stored.profile,stored.version):null;
    if(restored){
      const profile=this._profile=restored.profile;this._report=restoreReport(stored.report,stored.version);
      // A basket belongs to one visit and is intentionally never persisted.
      this._phase=stored.phase==='results'&&this._report?'results':'menu';
      if(stored.phase==='shift'){
        this._shift=restoreShift(stored.shift,profile.totals.shifts+1);
        if(this._shift){
          // Version 1 already removed ingredients from stock, but has no lots
          // carrying their outstanding cost. Settle that old work once.
          if(!restored.hasLotLedger)this._shift.legacyCostsK=legacyCosts(this._shift.used);
          this._phase='shift';this._exhaustedResource=RESOURCES.find(key=>profile.stock[key]<=EPSILON)??null;
          this.endShift('interrupted');
        }
      }
    }
    // Storage blocked from the outset still permits a session-only cafe. A
    // later failure in an otherwise working checkout is handled by rollback.
    if(!this.save()&&this._storage)this._storage=null;
  }
  get phase(){return this._phase;}
  get active(){return this._phase==='shift';}
  get remaining(){return this.active?Math.max(0,SHIFT_RULES.duration-this._shift.elapsed):0;}
  get exhaustedResource(){return this._exhaustedResource;}
  get report(){return copy(this._report);}
  get canStart(){return this._phase==='menu'&&RESOURCES.every(key=>this._profile.stock[key]>EPSILON);}

  enterShop(){
    if(this._phase!=='menu')return false;
    this._phase='shop';this._dirty=true;this.save();return true;
  }
  leaveShop(){
    if(this._phase!=='shop')return false;
    this._phase='menu';this._dirty=true;this.save();return true;
  }
  purchase(cart,token){
    if(this._phase!=='shop')return {ok:false,reason:'not-in-shop'};
    if(!['string','number'].includes(typeof token)||typeof token==='number'&&!Number.isFinite(token)||typeof token==='string'&&!token.trim())return {ok:false,reason:'invalid-token'};
    const key=`${typeof token}:${String(token)}`;
    if(key.length>160)return {ok:false,reason:'invalid-token'};
    if(this._profile.purchaseTokens.includes(key))return {ok:false,reason:'duplicate'};
    const quote=quoteCart(cart);
    if(!quote)return {ok:false,reason:'invalid-cart'};
    if(!quote.count)return {ok:false,reason:'empty-cart'};
    const totalK=kopecks(quote.total);
    if(this._profile.balanceK<totalK)return {ok:false,reason:'insufficient-funds'};
    const stock={...this._profile.stock},lots=copy(this._profile.lots);
    for(const line of quote.lines){
      const quantity=line.quantity*line.count;
      if(stock[line.resource]+quantity>MAX_STOCK)return {ok:false,reason:'stock-limit'};
      stock[line.resource]=amount(stock[line.resource]+quantity);
      appendLot(lots[line.resource],makeLot(quantity,kopecks(line.total),true));
      if(lots[line.resource].length>MAX_LOTS)return {ok:false,reason:'stock-limit'};
    }
    const previous=this._profile,wasDirty=this._dirty;
    this._profile={...previous,balanceK:previous.balanceK-totalK,stock,lots,purchaseTokens:[...previous.purchaseTokens,key],
      totals:{...previous.totals,purchaseSpentK:previous.totals.purchaseSpentK+totalK}};
    this._dirty=true;
    // localStorage.setItem is atomic. A failed durable checkout must not leave
    // only the debit or only the delivered goods in memory.
    const saved=this.save();
    if(this._storage&&!saved){this._profile=previous;this._dirty=wasDirty;return {ok:false,reason:'save-failed'};}
    return {ok:true,total:quote.total,stock:{...stock},balance:rubles(this._profile.balanceK)};
  }
  startShift(){
    if(!this.canStart)return false;
    this._shift={number:this._profile.totals.shifts+1,elapsed:0,used:emptyResources(),byDrink:emptyDrinks(),lost:0,wrong:0,saleTokens:new Set()};
    this._phase='shift';this._report=null;this._exhaustedResource=null;this._lastSavedElapsed=0;this._dirty=true;this.save();return true;
  }
  consume(resource,quantity){
    if(!this.active||!RESOURCES.includes(resource)||!Number.isFinite(quantity)||quantity<=0||this._exhaustedResource)return 0;
    const available=this._profile.stock[resource];
    let actual=Math.min(amount(quantity),available);
    if(available-actual<=EPSILON)actual=available;
    if(actual<=0)return 0;
    let remaining=actual;
    for(const lot of this._profile.lots[resource]){
      if(remaining<=0)break;
      const taken=Math.min(remaining,lot.quantity);
      lot.quantity=amount(lot.quantity-taken);remaining=amount(remaining-taken);
    }
    this._profile.stock[resource]=amount(Math.max(0,available-actual));
    this._shift.used[resource]=amount(this._shift.used[resource]+actual);
    if(this._profile.stock[resource]<=EPSILON){this._profile.stock[resource]=0;this._exhaustedResource=resource;}
    this._dirty=true;return actual;
  }
  tick(seconds){
    if(!this.active)return null;
    if(this._exhaustedResource)return this.endShift('resources');
    seconds=Number.isFinite(seconds)?Math.max(0,seconds):0;
    this._shift.elapsed=Math.min(SHIFT_RULES.duration,this._shift.elapsed+seconds);this._dirty=true;
    if(this._shift.elapsed>=SHIFT_RULES.duration)return this.endShift('time');
    if(this._shift.elapsed-this._lastSavedElapsed>=1)this.save();
    return null;
  }
  recordSale(token,drinkId){
    const drink=drinkById(drinkId);
    if(!this.active||this._exhaustedResource||this.remaining<=0||!drink||!['string','number'].includes(typeof token))return false;
    const key=`${typeof token}:${String(token)}`;
    if(key.length>160||typeof token==='number'&&!Number.isFinite(token)||this._shift.saleTokens.has(key))return false;
    this._shift.saleTokens.add(key);this._shift.byDrink[drink.id]++;this._dirty=true;this.save();return true;
  }
  recordLost(reason='timeout'){
    if(!this.active||this._exhaustedResource)return false;
    if(reason==='wrong')this._shift.wrong++;
    else if(reason==='timeout')this._shift.lost++;
    else return false;
    this._dirty=true;return true;
  }
  endShift(reason='manual'){
    if(!this.active)return this.report;
    reason=REASONS.has(reason)?reason:'manual';
    const accounting=currentCosts(this._shift,this._profile.lots),summary=describeShift(this._shift,accounting);
    const revenueK=sumSales(this._shift.byDrink),{costsK,prepaidK}=accounting;
    const before=this._profile.balanceK;this._profile.balanceK+=revenueK-costsK.total+prepaidK;
    const totals=this._profile.totals;totals.shifts++;totals.revenueK+=revenueK;totals.expensesK+=costsK.total;totals.prepaidCostsK+=prepaidK;
    totals.lost+=this._shift.lost;totals.wrong+=this._shift.wrong;
    for(const key of RESOURCES)totals.used[key]=amount(totals.used[key]+this._shift.used[key]);
    for(const drink of DRINKS)totals.byDrink[drink.id]+=this._shift.byDrink[drink.id];
    settleLots(this._profile.lots);
    this._report={...summary,reason,exhaustedResource:this._exhaustedResource,
      balanceBefore:rubles(before),balanceAfter:rubles(this._profile.balanceK)};
    this._shift=null;this._phase='results';this._dirty=true;this.save();return this.report;
  }
  returnToMenu(){
    if(this.active)return false;
    this._phase='menu';this._dirty=true;this.save();return true;
  }
  save(){
    this._lastSavedElapsed=this._shift?.elapsed??0;
    if(!this._storage)return false;
    const shift=this._shift?{...this._shift,saleTokens:[...this._shift.saleTokens]}:null;
    try{
      this._storage.setItem(this._storageKey,JSON.stringify({version:2,phase:this._phase,profile:this._profile,shift,report:this._report}));
      this._dirty=false;return true;
    }catch{return false;}
  }
  snapshot(){
    const totals=this._profile.totals,cashExpensesK=totals.expensesK-totals.prepaidCostsK;
    return {phase:this._phase,balance:rubles(this._profile.balanceK),stock:{...this._profile.stock},
      totals:{shifts:totals.shifts,sold:sumDrinks(totals.byDrink),revenue:rubles(totals.revenueK),expenses:rubles(totals.expensesK),
        profit:rubles(totals.revenueK-totals.expensesK),prepaidCosts:rubles(totals.prepaidCostsK),cashExpenses:rubles(cashExpensesK),
        cashProfit:rubles(totals.revenueK-cashExpensesK),purchaseSpent:rubles(totals.purchaseSpentK),
        lost:totals.lost,wrong:totals.wrong,used:{...totals.used},byDrink:{...totals.byDrink}},
      shift:this._shift?describeShift(this._shift,currentCosts(this._shift,this._profile.lots)):null,report:this.report,canStart:this.canStart};
  }
}
