import { DRINKS, drinkById } from './recipes.js?v=20261129-shifts';

// Provisional game balance, not real market prices. Ingredients leave stock at
// preparation time; their expense and the till settle once when the shift closes.
export const SHIFT_RULES = Object.freeze({
  duration:240, initialBalance:3000,
  starterStock:Object.freeze({beans:500,water:5000,milk:3000}),
  resourceRates:Object.freeze({beans:1.2,water:.02,milk:.10}),
  rent:150, electricityPerShift:15
});
export const CAREER_STORAGE_KEY='coffee-ritual:career:v1';
const RESOURCES=['beans','water','milk'];
const REASONS=new Set(['time','resources','manual','interrupted']);
const EPSILON=1e-8;
const emptyResources=()=>({beans:0,water:0,milk:0});
const emptyDrinks=()=>({espresso:0,americano:0,cappuccino:0});
const rubles=kopecks=>kopecks/100;
const kopecks=amount=>Math.round(amount*100);
const bounded=(value,min=0,max=1e12)=>Number.isFinite(value)?Math.min(max,Math.max(min,value)):min;
const integer=(value,max=1e9)=>Math.floor(bounded(value,0,max));
const amount=value=>Math.round(bounded(value,0,1e9)*1e9)/1e9;
const copy=value=>value===null?null:JSON.parse(JSON.stringify(value));
function readStorage(){try{return globalThis.localStorage??null;}catch{return null;}}
function quantities(value){return Object.fromEntries(RESOURCES.map(key=>[key,amount(value?.[key])]));}
function drinks(value){return Object.fromEntries(DRINKS.map(drink=>[drink.id,integer(value?.[drink.id],1e7)]));}
function sumSales(byDrink){return DRINKS.reduce((sum,drink)=>sum+byDrink[drink.id]*kopecks(drink.price),0);}
function sumDrinks(byDrink){return Object.values(byDrink).reduce((sum,count)=>sum+count,0);}
function resourceCosts(used,elapsed){
  const costs=Object.fromEntries(RESOURCES.map(key=>[key,kopecks(used[key]*SHIFT_RULES.resourceRates[key])]));
  costs.rent=kopecks(SHIFT_RULES.rent);
  costs.electricity=kopecks(SHIFT_RULES.electricityPerShift*Math.min(SHIFT_RULES.duration,Math.max(0,elapsed))/SHIFT_RULES.duration);
  costs.total=costs.beans+costs.water+costs.milk+costs.rent+costs.electricity;
  return costs;
}
function newProfile(){
  return {balanceK:kopecks(SHIFT_RULES.initialBalance),stock:{...SHIFT_RULES.starterStock},
    totals:{shifts:0,revenueK:0,expensesK:0,lost:0,wrong:0,used:emptyResources(),byDrink:emptyDrinks()}};
}
function restoreProfile(value){
  if(!value||!Number.isSafeInteger(value.balanceK)||!value.stock||!value.totals)return null;
  if(RESOURCES.some(key=>!Number.isFinite(value.stock[key])||value.stock[key]<0))return null;
  const totals=value.totals;
  return {balanceK:Math.round(bounded(value.balanceK,-1e14,1e14)),stock:quantities(value.stock),totals:{
    shifts:integer(totals.shifts),revenueK:integer(totals.revenueK,1e14),expensesK:integer(totals.expensesK,1e14),
    lost:integer(totals.lost),wrong:integer(totals.wrong),used:quantities(totals.used),byDrink:drinks(totals.byDrink)}};
}
function restoreShift(value,number){
  if(!value||typeof value!=='object')return null;
  return {number:Math.max(1,integer(number)),elapsed:bounded(value.elapsed,0,SHIFT_RULES.duration),
    used:quantities(value.used),byDrink:drinks(value.byDrink),lost:integer(value.lost),wrong:integer(value.wrong),
    saleTokens:new Set(Array.isArray(value.saleTokens)?value.saleTokens.filter(token=>typeof token==='string'&&token.length<=160):[])};
}
function describeShift(shift){
  const costsK=resourceCosts(shift.used,shift.elapsed),revenueK=sumSales(shift.byDrink);
  return {number:shift.number,elapsed:shift.elapsed,remaining:Math.max(0,SHIFT_RULES.duration-shift.elapsed),
    sold:sumDrinks(shift.byDrink),revenue:rubles(revenueK),used:{...shift.used},byDrink:{...shift.byDrink},
    lost:shift.lost,wrong:shift.wrong,costs:Object.fromEntries(Object.entries(costsK).map(([key,value])=>[key,rubles(value)])),
    expenses:rubles(costsK.total),profit:rubles(revenueK-costsK.total)};
}
function restoreReport(value){
  if(!value||!REASONS.has(value.reason))return null;
  const shift=restoreShift(value,value.number);if(!shift)return null;
  const description=describeShift(shift),before=kopecks(bounded(value.balanceBefore,-1e12,1e12));
  return {...description,reason:value.reason,exhaustedResource:RESOURCES.includes(value.exhaustedResource)?value.exhaustedResource:null,
    balanceBefore:rubles(before),balanceAfter:rubles(before+kopecks(description.profit))};
}

export class CafeCareer {
  constructor({storage=readStorage(),storageKey=CAREER_STORAGE_KEY}={}){
    this._storage=storage;this._storageKey=storageKey;this._profile=newProfile();this._shift=null;
    this._phase='menu';this._report=null;this._exhaustedResource=null;this._lastSavedElapsed=0;this._dirty=false;
    let stored=null;
    try{const raw=storage?.getItem(storageKey);if(raw)stored=JSON.parse(raw);}catch{}
    const profile=stored?.version===1?restoreProfile(stored.profile):null;
    if(profile){
      this._profile=profile;this._report=restoreReport(stored.report);
      this._phase=stored.phase==='results'&&this._report?'results':'menu';
      if(stored.phase==='shift'){
        this._shift=restoreShift(stored.shift,profile.totals.shifts+1);
        if(this._shift){
          this._phase='shift';this._exhaustedResource=RESOURCES.find(key=>profile.stock[key]<=EPSILON)??null;
          // The interrupted work and stock cannot be replayed for a second payout.
          this.endShift('interrupted');
        }
      }
    }else this.save();
  }
  get phase(){return this._phase;}
  get active(){return this._phase==='shift';}
  get remaining(){return this.active?Math.max(0,SHIFT_RULES.duration-this._shift.elapsed):0;}
  get exhaustedResource(){return this._exhaustedResource;}
  get report(){return copy(this._report);}
  get canStart(){return this._phase==='menu'&&RESOURCES.every(key=>this._profile.stock[key]>EPSILON);}

  startShift(){
    if(!this.canStart)return false;
    this._shift={number:this._profile.totals.shifts+1,elapsed:0,used:emptyResources(),byDrink:emptyDrinks(),lost:0,wrong:0,saleTokens:new Set()};
    this._phase='shift';this._report=null;this._exhaustedResource=null;this._lastSavedElapsed=0;this._dirty=true;this.save();return true;
  }
  consume(resource,quantity){
    if(!this.active||!RESOURCES.includes(resource)||!Number.isFinite(quantity)||quantity<=0||this._exhaustedResource)return 0;
    const available=this._profile.stock[resource],actual=Math.min(quantity,available);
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
    const summary=describeShift(this._shift),revenueK=sumSales(this._shift.byDrink),costsK=resourceCosts(this._shift.used,this._shift.elapsed);
    const before=this._profile.balanceK;this._profile.balanceK+=revenueK-costsK.total;
    const totals=this._profile.totals;totals.shifts++;totals.revenueK+=revenueK;totals.expensesK+=costsK.total;
    totals.lost+=this._shift.lost;totals.wrong+=this._shift.wrong;
    for(const key of RESOURCES)totals.used[key]=amount(totals.used[key]+this._shift.used[key]);
    for(const drink of DRINKS)totals.byDrink[drink.id]+=this._shift.byDrink[drink.id];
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
      this._storage.setItem(this._storageKey,JSON.stringify({version:1,phase:this._phase,profile:this._profile,shift,report:this._report}));
      this._dirty=false;return true;
    }catch{return false;}
  }
  snapshot(){
    const totals=this._profile.totals;
    return {phase:this._phase,balance:rubles(this._profile.balanceK),stock:{...this._profile.stock},
      totals:{shifts:totals.shifts,sold:sumDrinks(totals.byDrink),revenue:rubles(totals.revenueK),expenses:rubles(totals.expensesK),
        profit:rubles(totals.revenueK-totals.expensesK),lost:totals.lost,wrong:totals.wrong,used:{...totals.used},byDrink:{...totals.byDrink}},
      shift:this._shift?describeShift(this._shift):null,report:this.report,canStart:this.canStart};
  }
}
