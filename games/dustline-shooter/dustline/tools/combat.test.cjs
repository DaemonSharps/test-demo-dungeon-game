// PROTOTYPE - NOT FOR PRODUCTION
// Isolated rules tests: actual public step(), deterministic fixtures, no balance simulation.
// Date: 2026-12-08
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const Sim=require('../game/simulation.js');
const scope={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../config.js'),'utf8'),scope);
const base=JSON.parse(JSON.stringify(scope.window.CONFIG));
function fixture(obstacles=[]){
  const config=structuredClone(base);
  for(const key of ['pistol_spread','bot_spread','bot_speed','respawn_protection'])config[key].value=0;
  config.bot_reaction.value=999;
  const sim=new Sim({arena:{width:48,depth:40,obstacles,spawns:[[{x:0,z:5}], [{x:0,z:-5}]]},tune:config,rng:()=>.5});
  sim.state.actors.forEach((a,i)=>{a.alive=i===0||i===4;a.respawn=999;a.invuln=0;a._reaction=999;});
  Object.assign(sim.state.actors[0],{x:0,z:5,yaw:0,pitch:0});
  Object.assign(sim.state.actors[4],{x:0,z:-5});
  return sim;
}
function advance(sim,seconds,input={}){for(let i=0;i<Math.ceil(seconds*60);i++)sim.step(1/60,input);}
test('pistol rays stop at cover and consume one round',()=>{
  const sim=fixture([{x:0,z:0,w:4,d:2,h:3}]);
  sim.step(1/60,{fire:true,yaw:0,pitch:0});
  assert.equal(sim.state.actors[0].ammo,11);assert.equal(sim.state.actors[4].hp,100);
});
test('pistol torso hits kill, score once and respawn with protection',()=>{
  const sim=fixture();sim.tune.respawn_protection.value=1.25;
  const pitch=Math.atan2(.92-1.65,10);
  advance(sim,.7,{fire:true,yaw:0,pitch});
  assert.equal(sim.state.actors[4].alive,false);assert.equal(sim.state.scores[0],1);
  const kills=sim.consumeEvents().filter(e=>e.type==='kill');assert.equal(kills.length,1);
  advance(sim,3.2);assert.equal(sim.state.actors[4].alive,true);assert.ok(sim.state.actors[4].invuln>0);
});
test('friendly fire leaves ally health unchanged',()=>{
  const sim=fixture();sim.state.actors[4].team=0;
  sim.step(1/60,{fire:true,yaw:0,pitch:0});assert.equal(sim.state.actors[4].hp,100);
});
test('knife damages nearby enemies but not through cover or beyond range',()=>{
  for(const [distance,obstacles,hp] of [[1.5,[],40],[3,[],100],[1.5,[{x:0,z:4.25,w:1,d:.2,h:3}],100]]){
    const sim=fixture(obstacles);sim.state.actors[4].z=5-distance;
    sim.step(1/60,{weapon:'knife',fire:true,yaw:0});assert.equal(sim.state.actors[4].hp,hp);
  }
});
test('reload transfers reserve ammo and switching cancels the reload',()=>{
  const sim=fixture();sim.state.actors[4].alive=false;
  sim.step(1/60,{fire:true});sim.step(1/60,{reload:true});advance(sim,1.5);
  assert.equal(sim.state.actors[0].ammo,12);assert.equal(sim.state.actors[0].reserve,119);
  advance(sim,.3,{fire:true});sim.step(1/60,{reload:true});const ammo=sim.state.actors[0].ammo;
  sim.step(1/60,{weapon:'knife'});advance(sim,1.5);assert.equal(sim.state.actors[0].ammo,ammo);
});
test('walking cannot cross cover or the arena boundary',()=>{
  const sim=fixture([{x:0,z:0,w:4,d:2,h:3}]);sim.state.actors[4].alive=false;
  advance(sim,3,{moveZ:-1});assert.ok(sim.state.actors[0].z>=1.4);
  advance(sim,8,{moveX:1});assert.ok(sim.state.actors[0].x<=24-base.actor_radius.value);
});
test('score limit stops the match immediately and freezes the simulation',()=>{
  const sim=fixture();sim.tune.score_limit.value=1;sim.state.actors[4].hp=1;
  sim.step(1/60,{fire:true,yaw:0,pitch:0});assert.equal(sim.state.ended,true);assert.equal(sim.state.winner,0);
  const snapshot=JSON.stringify(sim.state);advance(sim,2,{fire:true,moveX:1});assert.equal(JSON.stringify(sim.state),snapshot);
});
test('bot navigates around blocking cover without entering its footprint',()=>{
  const sim=fixture([{x:0,z:0,w:4,d:2,h:3}]);
  sim.tune.bot_speed.value=3.65;
  let detoured=false;
  for(let i=0;i<180;i++){
    sim.step(1/60);
    const bot=sim.state.actors[4];
    if(Math.abs(bot.x)>2.42)detoured=true;
    assert.ok(!(Math.abs(bot.x)<2.4 && Math.abs(bot.z)<1.4),'bot entered cover');
  }
  assert.ok(detoured,'bot did not route around the obstacle');
});
test('bot holds fire while cover blocks its line of sight',()=>{
  const sim=fixture([{x:0,z:0,w:4,d:2,h:3}]);
  sim.state.actors[4]._reaction=0;sim.tune.bot_reaction.value=.1;
  advance(sim,1);
  assert.equal(sim.state.actors[4].ammo,12);
  assert.equal(sim.consumeEvents().filter(e=>e.type==='shot'&&e.actor===4).length,0);
  assert.equal(sim.state.actors[0].hp,100);
});
