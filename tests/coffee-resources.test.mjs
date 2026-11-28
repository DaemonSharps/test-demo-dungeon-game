import test from 'node:test';
import assert from 'node:assert/strict';
import {CafeCareer} from '../games/coffee-ritual/cafe-shift.js';
import {CafeState,RESOURCE_USE} from '../games/coffee-ritual/cafe-state.js';

const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-7,`${actual} != ${expected}`);
const advance=(state,seconds,options)=>{for(let i=0;i<Math.round(seconds/.05);i++)state.update(.05,options);};
function setup(){const career=new CafeCareer({storage:null});career.startShift();return {career,state:new CafeState({consume:(key,quantity)=>career.consume(key,quantity)})};}
function base(state){
  state.togglePower();advance(state,3);state.toggleGrinder(true);advance(state,4.05);
  state.transfer(1);state.press(1);state.install();state.lock();state.setMode('brew',{cupDocked:true});advance(state,3);state.setMode('heat');
}

test('grinding pays for actual beans before transfer, including a discarded dosing bowl or basket',()=>{
  const {career,state}=setup();state.toggleGrinder(true);advance(state,2);state.toggleGrinder(true);
  near(state.dose,.5);near(career.snapshot().shift.used.beans,9);
  state.transfer(.3);state.press(1);state.knock();state.emptyDose();
  near(state.basket,0);near(state.dose,0);near(career.snapshot().shift.used.beans,9);
  state.toggleGrinder(true);advance(state,.4);state.emptyDose();near(career.snapshot().shift.used.beans,10.8);
  assert.equal(state.grinding,false);assert.equal(career.snapshot().shift.revenue,0);
});

test('espresso uses beans and extraction water; discarding it never refunds or double-charges either',()=>{
  const {career,state}=setup();base(state);assert.equal(state.canServe,true);
  assert.deepEqual(career.snapshot().shift.used,{beans:RESOURCE_USE.doseBeans,water:RESOURCE_USE.espressoWater,milk:0});
  state.discardCup();state.remove();state.knock();assert.equal(state.cupFill,0);
  assert.deepEqual(career.snapshot().shift.used,{beans:18,water:40,milk:0});
});

test('americano adds only the water actually poured, including a cancelled partial pour',()=>{
  const {career,state}=setup();base(state);
  near(state.pourWater(.21),.21);near(career.snapshot().shift.used.water,100);
  advance(state,2);near(career.snapshot().shift.used.water,100);
  near(state.pourWater(1),.21);near(career.snapshot().shift.used.water,160);
  assert.equal(state.canServe,true);assert.equal(state.cupRecipe,'americano');
  assert.equal(state.pourWater(.1),0);near(career.snapshot().shift.used.water,160);
});

test('cappuccino charges milk on filling, water during steaming and no second milk charge on pouring',()=>{
  const {career,state}=setup();base(state);
  assert.equal(state.fillPitcher().addedMl,300);assert.equal(state.fillPitcher().addedMl,0);
  state.setMode('steam',{pitcherDocked:true});advance(state,4.05);state.setMode('heat');
  near(state.froth,1);near(career.snapshot().shift.used.water,45);near(career.snapshot().shift.used.milk,300);
  state.pourMilk(.45);assert.equal(state.cupRecipe,'cappuccino');assert.equal(state.canServe,true);
  near(career.snapshot().shift.used.milk,300);near(state.pitcherMilk,.55);
  near(state.fillPitcher().addedMl,135);near(career.snapshot().shift.used.milk,435);
  state.discardCup();near(career.snapshot().shift.used.milk,435);
});

test('limited ingredients produce only what exists and stop their machinery without negative quantities',()=>{
  const stock={beans:.9,water:1.6,milk:75},used={beans:0,water:0,milk:0};
  const state=new CafeState({consume(key,quantity){const supplied=Math.min(stock[key],quantity);stock[key]-=supplied;used[key]+=supplied;return supplied;}});
  state.toggleGrinder(true);advance(state,1);near(state.dose,.05);assert.equal(state.grinding,false);near(stock.beans,0);
  state.power=true;state.heat=1;state.basket=.5;state.tamped=1;state.mounted=true;state.locked=true;
  state.setMode('brew',{cupDocked:true});advance(state,.5);near(state.cupCoffee,.012);assert.equal(state.brewing,false);near(stock.water,0);
  assert.equal(state.fillPitcher().ok,true);near(state.pitcherMilk,.25);near(stock.milk,0);assert.equal(state.fillPitcher().ok,false);
  state.setMode('steam',{pitcherDocked:true});advance(state,.5);near(state.froth,0);assert.equal(state.steaming,false);
  for(const value of Object.values(stock))assert.ok(value>=-1e-9);
  near(used.beans,.9);near(used.water,1.6);near(used.milk,75);
});

test('reset clears prepared ingredients while retaining the same stock consumer',()=>{
  const {career,state}=setup();state.fillPitcher();state.toggleGrinder(true);advance(state,1);
  const before=career.snapshot().shift.used;state.reset();
  assert.equal(state.power,false);assert.equal(state.dose,0);assert.equal(state.pitcherMilk,0);assert.equal(state.mode,'heat');
  assert.deepEqual(career.snapshot().shift.used,before);
  state.fillPitcher();near(career.snapshot().shift.used.milk,600);
  career.endShift();state.reset();assert.equal(state.fillPitcher().ok,false);assert.equal(state.pitcherMilk,0);
});
