import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import { createVisitors } from '../games/coffee-ritual/visitors.js';
import { batchStaticMeshes } from '../games/coffee-ritual/render-quality.js';

// These tests exercise real Three.js actors and walking routes without a renderer.
let canvasCount = 0;
const context = new Proxy({}, { get: () => () => {} });
globalThis.document = {
  createElement(tag) {
    assert.equal(tag, 'canvas');canvasCount++;
    return { width: 0, height: 0, getContext: () => context };
  }
};
const actors = visitors => visitors.root.children.filter(x => x.userData.cafeVisitorId !== undefined);
const step = (visitors, seconds, inspect = () => {}) => {
  for (let time = .05; time <= seconds + 1e-7; time += .05) { visitors.update(.05);inspect(); }
};
const counts = root => {
  let meshes=0;const geometries=new Set(),materials=new Set();
  root.traverse(o=>{ if(o.isMesh){meshes++;geometries.add(o.geometry);materials.add(o.material);} });
  return { meshes, geometries:geometries.size, materials:materials.size };
};

test('a visible passer becomes the same customer and physically crosses the open doorway', () => {
  const before=canvasCount,visitors=createVisitors(T,{mobile:true,canvas:true,random:()=>0});
  const initial=actors(visitors),first=initial.find(x=>x.userData.cafeVisitorId===0);
  const id=first.uuid,previous=first.position.clone();let crossed=false,waitedAt=0;
  assert.equal(initial.length,5);assert.equal(first.userData.cafeRole,'passerby');
  for(let time=.05;time<21;time+=.05){
    visitors.update(.05,time);
    assert.equal(first.uuid,id);
    assert.ok(first.position.distanceTo(previous)<=.161,'arrival must not teleport');
    if(previous.z < -20.2 && first.position.z >= -20.2){
      crossed=true;assert.ok(first.position.x>8.2&&first.position.x<11.8);
      assert.equal(visitors.doorOpen,true);
    }
    assert.equal(first.renderOrder,first.position.z < -20.2?-3050:-1500);
    previous.copy(first.position);
    if(visitors.canReceive()){waitedAt=time;break;}
  }
  assert.ok(crossed);assert.ok(waitedAt>8&&waitedAt<20);
  assert.equal(first.userData.cafeRole,'customer');assert.equal(first.userData.cafePhase,'waiting');
  assert.equal(visitors.order.id,'espresso');assert.equal(canvasCount-before,1);
  visitors.dispose();
});

test('waiting customers do not stop the street and the actor/texture pool stays bounded', () => {
  let timedOut=0;
  const before=canvasCount,visitors=createVisitors(T,{mobile:false,canvas:false,random:()=>.5,onLeave:event=>{if(event.reason==='timeout')timedOut++;}});
  const initial=actors(visitors),ids=initial.map(x=>x.uuid).sort(),baseline=counts(visitors.root);
  const walker=initial.find(x=>x.userData.cafeVisitorId===1),start=walker.position.clone();
  let resets=0;const previous=walker.position.clone();
  step(visitors,180,()=>{
    if(walker.position.distanceTo(previous)>1){
      assert.ok(Math.abs(previous.x)>33&&Math.abs(walker.position.x)>33,'recycling only beyond frontage');resets++;
    }
    previous.copy(walker.position);
    assert.ok(visitors.visitorCount<=2);assert.equal(visitors.actorCount,7);
  });
  assert.ok(walker.position.distanceTo(start)>1);assert.ok(resets>1);
  assert.ok(timedOut>=2,'unserved customers leave while the street keeps moving');
  assert.ok(visitors.waitingCount<=1);assert.ok(visitors.pedestrianCount>=4);
  assert.deepEqual(actors(visitors).map(x=>x.uuid).sort(),ids);
  assert.deepEqual(counts(visitors.root),baseline);assert.equal(canvasCount-before,1);
  visitors.dispose();
});

test('real static batching preserves every animated limb and the walking pose keeps updating', () => {
  const visitors=createVisitors(T,{mobile:false,canvas:false});
  visitors.update(.05,.05);
  const first=actors(visitors).find(x=>x.userData.cafeVisitorId===0),limbs=[];
  first.traverse(mesh=>{if(mesh.userData.cafeLimb)limbs.push(mesh);});
  assert.equal(limbs.length,12,'two upper arms, forearms, hands, thighs, shins, and shoes');
  const before=new Map(limbs.map(mesh=>[mesh,{
    parent:mesh.parent,position:mesh.position.clone(),quaternion:mesh.quaternion.clone(),scale:mesh.scale.clone()
  }]));
  let protectedCount=0;
  visitors.root.traverse(mesh=>{if(mesh.userData.cafeLimb){assert.equal(mesh.userData.noBatch,true);protectedCount++;}});
  assert.equal(protectedCount,visitors.actorCount*12);
  const result=batchStaticMeshes(T,visitors.root,new Set());
  assert.ok(result.savedDraws>0,'static face meshes are still batched');
  const sceneMeshes=new Set();visitors.root.traverse(mesh=>sceneMeshes.add(mesh));
  for(const mesh of limbs){
    assert.equal(mesh.parent,before.get(mesh).parent,'animated mesh keeps its live parent');
    assert.ok(sceneMeshes.has(mesh),'animated mesh stays attached to the scene');
  }
  step(visitors,.4);
  for(const part of ['arm','leg']){
    const meshes=limbs.filter(mesh=>mesh.userData.cafeLimb===part);
    assert.ok(meshes.every(mesh=>{
      const previous=before.get(mesh);
      return mesh.position.distanceTo(previous.position)>1e-5||mesh.quaternion.angleTo(previous.quaternion)>1e-5||mesh.scale.distanceTo(previous.scale)>1e-5;
    }),`all ${part} meshes retain live gait animation after batching`);
  }
  visitors.dispose();
});

test('the Canvas compatibility renderer uses the same bounded detail and pool as mobile', () => {
  const canvas=createVisitors(T,{mobile:false,canvas:true}),mobile=createVisitors(T,{mobile:true,canvas:false});
  assert.equal(canvas.actorCount,5);assert.equal(canvas.pedestrianCount,4);
  assert.deepEqual(counts(canvas.root),counts(mobile.root));
  const triangles=root=>{let count=0;root.traverse(mesh=>{if(mesh.isMesh)count+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3;});return count;};
  assert.equal(triangles(canvas.root),triangles(mobile.root));
  canvas.dispose();mobile.dispose();
});

test('repeated orders preserve cup ownership, exit through the door, and recycle persistent actors', () => {
  const choices=[.88,.88,.1,.55,.55,.88];let nextChoice=0;
  const before=canvasCount,visitors=createVisitors(T,{mobile:true,canvas:true,random:()=>choices[nextChoice++%choices.length]}),scene=new T.Scene();scene.add(visitors.root);
  const initialIds=actors(visitors).map(x=>x.uuid).sort(),orders=[];
  const previous=new Map(actors(visitors).map(x=>[x.uuid,x.position.clone()]));
  let offered=0,taken=0,done=0,exits=0;
  for(let time=.05;time<420;time+=.05){
    visitors.update(.05,time);
    for(const actor of actors(visitors)){
      const p=previous.get(actor.uuid);
      if(p.z>=-20.2&&actor.position.z< -20.2){
        assert.equal(actor.userData.cafePhase,'leaving');
        assert.ok(actor.position.x>8.2&&actor.position.x<11.8);assert.equal(visitors.doorOpen,true);exits++;
      }
      p.copy(actor.position);
      assert.ok(Number.isFinite(actor.position.x+actor.position.y+actor.position.z));
    }
    if(visitors.canReceive()&&offered<6){
      const cup=new T.Group();cup.position.set(5,.12,.3);scene.add(cup);
      cup.userData={drinkId:visitors.order.id,drinkReady:false};
      assert.equal(visitors.offer(cup),false,'unfinished drinks remain on the counter');
      cup.userData.drinkReady=true;orders.push(visitors.order.id);
      assert.equal(visitors.offer(cup,()=>taken++,()=>done++),true);
      assert.equal(cup.userData.cafeVisitorOwned,true);assert.equal(visitors.offer(cup),false);offered++;
    }
    assert.ok(visitors.visitorCount<=2);assert.equal(visitors.actorCount,5);
    assert.ok(taken<=offered);assert.ok(done<=taken);
    if(offered===6&&done===6)break;
  }
  assert.deepEqual(orders,['cappuccino','cappuccino','espresso','americano','americano','cappuccino']);
  assert.equal(offered,6);assert.equal(taken,6);assert.equal(done,6);assert.equal(exits,6);
  assert.deepEqual(actors(visitors).map(x=>x.uuid).sort(),initialIds);assert.equal(canvasCount-before,1);
  visitors.dispose();assert.equal(visitors.actorCount,0);assert.equal(visitors.doorOpen,false);
});
