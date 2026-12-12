import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import { createVisitors as createSceneVisitors } from '../games/coffee-ritual/visitors.js';
import { CUSTOMER_PROFILES } from '../games/coffee-ritual/customer-rig.js';
import {answerVisitorExercise,customerAsset,texturePixels} from './coffee-customer-fixture.mjs';
import { batchStaticMeshes } from '../games/coffee-ritual/render-quality.js';

// These tests exercise real Three.js actors and walking routes without a renderer.
let canvasCount = 0;
const createVisitors=(T,options)=>createSceneVisitors(T,{...options,customerAsset});
const context = new Proxy({getImageData:texturePixels}, { get: (target,key) => target[key]??(()=>{}) });
globalThis.document = {
  createElement(tag) {
    assert.equal(tag, 'canvas');canvasCount++;
    return { width: 0, height: 0, getContext: () => context };
  }
};
const actors = visitors => visitors.root.children.filter(x => x.userData.cafeVisitorId !== undefined);
function update(visitors,...args){
  visitors.update(...args);
  answerVisitorExercise(visitors);
}
const step = (visitors, seconds, inspect = () => {}) => {
  for (let time = .05; time <= seconds + 1e-7; time += .05) { update(visitors,.05);inspect(); }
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
    update(visitors,.05,time);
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
  assert.equal(visitors.order.id,'espresso');assert.equal(canvasCount-before,2);
  visitors.dispose();
});

test('a passerby keeps its imported mesh, skeleton and material at the counter',()=>{
  const visitors=createVisitors(T,{compact:true,random:()=>0}),passer=actors(visitors).find(object=>object.userData.cafeVisitorId===0);
  const body=passer.getObjectByName('customer-body'),far=body.geometry,skeleton=body.skeleton,material=body.material;
  const head=body.getObjectByName('spine.005');
  step(visitors,1);
  assert.equal(passer.userData.cafePhase,'arriving');
  assert.ok(passer.position.z<-20.2);
  assert.equal(body.geometry,far);
  assert.equal(body.skeleton,skeleton);
  assert.equal(body.material,material);
  assert.equal(body.getObjectByName('spine.005'),head);
  visitors.reset({open:true});
  assert.equal(body.geometry,far,'the street mesh is reused when the actor returns to the pool');
  visitors.dispose();
});

test('waiting customers do not stop the street and the actor/texture pool stays bounded', () => {
  let timedOut=0;
  const before=canvasCount,visitors=createVisitors(T,{mobile:false,canvas:false,random:()=>.5,onLeave:event=>{if(event.reason==='timeout')timedOut++;}});
  const initial=actors(visitors),ids=initial.map(x=>x.uuid).sort(),models=new Map();
  let resets=0,movingPassers=0;const previous=new Map(initial.map(actor=>[actor,actor.position.clone()]));
  step(visitors,180,()=>{
    for(const actor of initial){
      const p=previous.get(actor),distance=actor.position.distanceTo(p);
      if(distance>1){assert.ok(Math.abs(p.x)>33&&Math.abs(actor.position.x)>33,'recycling only beyond frontage');resets++;}
      if(actor.userData.cafeRole==='passerby'&&distance>.01)movingPassers++;
      if(!actor.userData.cafeAmbient){
        const profile=actor.userData.customerProfile,body=actor.getObjectByName('customer-body');
        if(models.has(profile))assert.equal(body,models.get(profile),'the roster reuses each model between street passes');
        else models.set(profile,body);
      }
      p.copy(actor.position);
    }
    assert.ok(visitors.visitorCount<=2);assert.equal(visitors.actorCount,7);
  });
  assert.ok(movingPassers>100);assert.ok(resets>1);
  assert.ok(timedOut>=2,'unserved customers leave while the street keeps moving');
  assert.ok(visitors.waitingCount<=1);assert.ok(visitors.pedestrianCount>=4);
  assert.deepEqual(actors(visitors).map(x=>x.uuid).sort(),ids);
  assert.equal(models.size,CUSTOMER_PROFILES.length);assert.equal(canvasCount-before,1);
  visitors.dispose();
});

test('real static batching preserves each connected body and its live skeleton', () => {
  const visitors=createVisitors(T,{mobile:false,canvas:false});
  update(visitors,.05,.05);visitors.root.updateMatrixWorld(true);
  const first=actors(visitors).find(x=>x.userData.cafeVisitorId===0),bodies=[];
  first.traverse(object=>{if(object.userData.customerBody)bodies.push(object);});
  assert.equal(bodies.length,1,'torso, head, arms and legs share one skinned body');
  const body=bodies[0],geometry=body.geometry,weights=geometry.attributes.skinWeight;
  assert.equal(body.isSkinnedMesh,true);assert.equal(body.userData.noBatch,true);
  assert.ok(weights&&geometry.attributes.skinIndex);
  const bones=body.skeleton.bones,initialBones=bones.map(bone=>({bone,parent:bone.parent,position:bone.position.clone(),quaternion:bone.quaternion.clone()}));
  assert.equal(bones.length,43);
  const before=new T.Vector3();body.getVertexPosition(Math.floor(geometry.attributes.position.count/2),before);
  batchStaticMeshes(T,visitors.root,new Set());
  assert.equal(first.getObjectById(body.id),body);
  assert.equal(body.geometry,geometry);assert.equal(body.geometry.attributes.skinWeight,weights);
  for(const saved of initialBones)assert.equal(saved.bone.parent,saved.parent,'skeleton hierarchy remains live');
  step(visitors,.4);visitors.root.updateMatrixWorld(true);
  for(const prefix of ['upper_arm','forearm','thigh','shin']){
    const selected=initialBones.filter(saved=>saved.bone.name.startsWith(prefix));
    assert.equal(selected.length,2);
    assert.ok(selected.every(saved=>saved.bone.position.distanceTo(saved.position)>1e-5||saved.bone.quaternion.angleTo(saved.quaternion)>1e-5),`${prefix} joints keep moving after static batching`);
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
    update(visitors,.05,time);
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
  assert.deepEqual(actors(visitors).map(x=>x.uuid).sort(),initialIds);assert.equal(canvasCount-before,2);
  visitors.dispose();assert.equal(visitors.actorCount,0);assert.equal(visitors.doorOpen,false);
});


test('compact shifts rotate all eight counter guests and the children keep cups in hand', () => {
  const visitors=createVisitors(T,{compact:true,canvas:true,random:()=>0}),scene=new T.Scene();scene.add(visitors.root);
  const initial=actors(visitors).filter(actor=>!actor.userData.cafeAmbient),seen=new Set();
  assert.equal(new Set(initial.map(actor=>actor.userData.customerProfile)).size,4);
  const child=initial.find(actor=>actor.userData.customerAgeGroup==='child');
  assert.ok(child);assert.ok(child.userData.customerHeight<Math.min(...initial.filter(actor=>actor!==child).map(actor=>actor.userData.customerHeight)));
  const counterProfiles=CUSTOMER_PROFILES.filter(profile=>!profile.streetOnly);
  const children=counterProfiles.filter(profile=>profile.ageGroup==='child').map(profile=>profile.name);
  for(let time=.05;time<=240;time+=.05){
    update(visitors,.05,time);
    if(visitors.canReceive()){
      const guest=initial.find(actor=>actor.userData.cafePhase==='waiting');
      seen.add(guest.userData.customerProfile);
      const bar=guest.getObjectByName('customer-patience');
      assert.ok(bar?.visible,'the waiting guest carries the visible patience bar');
      assert.ok(bar.getWorldPosition(new T.Vector3()).y>guest.position.y+guest.userData.customerHeight);
      const cup=new T.Group();cup.position.set(5,.12,.3);cup.userData={drinkReady:true,drinkId:visitors.order.id};scene.add(cup);
      assert.equal(visitors.offer(cup),true);
    }
  }
  assert.ok(seen.size>initial.length,'new profiles can enter beyond the four starting slots');
  const firstCustomers=new Set();
  for(let completedShifts=0;completedShifts<counterProfiles.length;completedShifts++){
    visitors.reset({completedShifts});
    for(let time=.05;time<21&&!visitors.canReceive();time+=.05)update(visitors,.05,time);
    assert.ok(visitors.canReceive());
    firstCustomers.add(visitors.currentName);
    if(children.includes(visitors.currentName)){
      const guest=initial.find(actor=>actor.userData.cafePhase==='waiting');
      const cup=new T.Group();cup.position.set(5,.12,.3);cup.userData={drinkReady:true,drinkId:visitors.order.id};scene.add(cup);
      let taken=false;
      assert.equal(visitors.offer(cup,()=>{taken=true;}),true);
      step(visitors,2);
      assert.equal(taken,true);
      assert.equal(guest.userData.cafePhase,'toSeat');
      scene.updateMatrixWorld(true);
      const hand=guest.getObjectByName('hand.R').getWorldPosition(new T.Vector3());
      assert.ok(hand.distanceTo(cup.getWorldPosition(new T.Vector3()))<.45,'held cup follows the scaled skeleton hand');
    }
  }
  assert.deepEqual([...firstCustomers].sort(),counterProfiles.map(profile=>profile.name).sort());
  visitors.dispose();
});
