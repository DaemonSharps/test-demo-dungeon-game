import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {createVisitors as createSceneVisitors, PATIENCE_SECONDS} from '../games/coffee-ritual/visitors.js';
import {answerVisitorExercise,customerAsset,texturePixels} from './coffee-customer-fixture.mjs';
import {batchStaticMeshes} from '../games/coffee-ritual/render-quality.js';

let canvasCount=0;
const createVisitors=(T,options)=>createSceneVisitors(T,{...options,customerAsset});
const noop=()=>{}, context=new Proxy({getImageData:texturePixels}, {get:(target,key)=>target[key]??noop});
globalThis.document={createElement:()=>{canvasCount++;return {width:0,height:0,getContext:()=>context};}};
const actors=visitors=>visitors.root.children.filter(object=>object.userData.cafeVisitorId!==undefined);
const step=(visitors,seconds)=>{for(let t=0;t<seconds-1e-9;t+=.05)visitors.update(Math.min(.05,seconds-t));};
function waitForCustomer(visitors){
  for(let t=0;t<90;t+=.05){visitors.update(.05);answerVisitorExercise(visitors);if(visitors.canReceive())return actors(visitors).find(actor=>actor.userData.cafePhase==='waiting');}
  assert.fail('No customer reached the counter');
}
function cupFor(visitors,ready=true){
  const cup=new T.Group();cup.userData={drinkId:visitors.order.id,drinkReady:ready};return cup;
}

test('each order is independently sampled from the first visitor and identical orders can repeat',()=>{
  const samples=[.999,.999,0,1/3,2/3,0,.999];let index=0;
  const visitors=createVisitors(T,{compact:true,random:()=>samples[index++]});
  const actual=[],tokens=[];
  for(let i=0;i<samples.length;i++){
    visitors.reset({open:true});waitForCustomer(visitors);
    actual.push(visitors.order.id);tokens.push(visitors.orderToken);
  }
  assert.deepEqual(actual,['cappuccino','cappuccino','espresso','americano','cappuccino','espresso','cappuccino']);
  assert.equal(index,samples.length,'one random draw per customer, with no deck or anti-repeat reroll');
  assert.equal(new Set(tokens).size,tokens.length,'shift resets never reuse a delivery token');
  visitors.dispose();
});

test('crypto selection rejects the incomplete modulo bucket instead of biasing an order',()=>{
  const words=[0xffffffff,2,0,1];let calls=0;
  const visitors=createVisitors(T,{compact:true,crypto:{getRandomValues(buffer){buffer[0]=words[calls++];return buffer;}}});
  const actual=[];
  for(let i=0;i<3;i++){visitors.reset();waitForCustomer(visitors);actual.push(visitors.order.id);}
  assert.deepEqual(actual,['cappuccino','espresso','americano']);assert.equal(calls,4);
  visitors.dispose();
});

test('patience starts at the counter, shrinks from its left edge, changes green-orange-red and expires at 40 seconds',()=>{
  assert.equal(PATIENCE_SECONDS,40);
  const left=[],visitors=createVisitors(T,{compact:true,random:()=>.5,onLeave:event=>left.push(event)});
  const guest=waitForCustomer(visitors),bar=visitors.root.getObjectByName('customer-patience'),fill=visitors.root.getObjectByName('customer-patience-fill');
  assert.equal(visitors.remainingPatience,PATIENCE_SECONDS);assert.equal(visitors.patienceRatio,1);assert.equal(bar.visible,true);
  assert.equal(fill.material.color.getHexString(),'73b488');const edge=fill.position.x-fill.scale.x/2;
  visitors.update(.05,undefined,{patienceDt:PATIENCE_SECONDS/2});
  assert.equal(visitors.remainingPatience,PATIENCE_SECONDS/2);assert.equal(visitors.patienceRatio,.5);
  assert.equal(fill.material.color.getHexString(),'eda44f');assert.ok(Math.abs(fill.position.x-fill.scale.x/2-edge)<1e-9);
  visitors.update(.05,undefined,{patienceDt:PATIENCE_SECONDS/2-.001});
  assert.ok(visitors.canReceive());assert.ok(visitors.remainingPatience>0);
  const color=fill.material.color,red=new T.Color('#db6772');
  assert.ok(Math.hypot(color.r-red.r,color.g-red.g,color.b-red.b)<.001);
  const token=visitors.orderToken;
  visitors.update(.05,undefined,{patienceDt:.001});
  assert.equal(visitors.canReceive(),false);assert.equal(bar.visible,false);assert.ok(Math.abs(fill.scale.x)<1e-12);
  assert.equal(guest.userData.cafePhase,'leaving');assert.equal(guest.userData.cafeMood,'angry');
  assert.deepEqual(left,[{reason:'timeout',orderId:'americano',token}]);
  visitors.update(.05,undefined,{patienceDt:100});assert.equal(left.length,1);
  visitors.dispose();
});

test('the waiting guest’s speech and patience bar share a foreground overlay',()=>{
  const visitors=createVisitors(T,{compact:true,random:()=>0});
  const guest=waitForCustomer(visitors),overlay=guest.getObjectByName('customer-order-overlay');
  assert.ok(overlay,'the guest should carry one overlay for both indicators');
  const bubble=overlay.getObjectByName('customer-order-bubble'),bar=overlay.getObjectByName('customer-patience');
  const track=bar.getObjectByName('customer-patience-track'),fill=bar.getObjectByName('customer-patience-fill');
  assert.ok(bubble.visible&&bar.visible);
  assert.equal(overlay.parent,guest);
  assert.equal(bar.isGroup?bar.renderOrder:overlay.renderOrder,overlay.renderOrder,
    'the bar must share the speech bubble’s WebGL group order');
  assert.ok(overlay.renderOrder>guest.renderOrder,'the overlay must sort after transparent world objects in WebGL');
  assert.ok(track.renderOrder>0&&fill.renderOrder>track.renderOrder&&bubble.renderOrder>fill.renderOrder,
    'each overlay mesh must draw after the world in Canvas');
  for(const part of [bubble,track,fill]){
    assert.equal(part.material.transparent,true,'the overlay must draw after opaque world objects in WebGL');
    assert.equal(part.material.depthTest,false,'world objects must not clip the overlay');
    assert.equal(part.material.depthWrite,false);
  }
  visitors.reset();
  assert.ok(!bubble.visible&&!bar.visible);
  assert.equal(overlay.parent,visitors.root);
  visitors.dispose();
});

test('a timed-out guest carries no cup and exits continuously through the door',()=>{
  const visitors=createVisitors(T,{compact:true,canvas:true,random:()=>0}),guest=waitForCustomer(visitors);
  visitors.update(.05,undefined,{patienceDt:PATIENCE_SECONDS});visitors.setOpen(false);
  const previous=guest.position.clone();let crossed=false;
  for(let t=0;t<25;t+=.05){
    visitors.update(.05);
    if(guest.userData.cafePhase==='passing')break;
    assert.equal(guest.userData.cafeMood,'angry');
    assert.ok(guest.position.distanceTo(previous)<=.151,'departure must walk through the café');
    if(previous.z>=-20.2&&guest.position.z<-20.2){crossed=true;assert.ok(Math.abs(guest.position.x-10)<.1);assert.equal(visitors.doorOpen,true);}
    assert.equal(visitors.root.children.some(object=>object.userData.cafeVisitorOwned),false);
    previous.copy(guest.position);
  }
  assert.ok(crossed);
  visitors.dispose();
});

test('wrong complete drinks cause one angry departure, while incomplete drinks and late offers cannot transfer ownership',()=>{
  const events=[],visitors=createVisitors(T,{compact:true,random:()=>0,onLeave:event=>events.push(event)}),scene=new T.Scene();scene.add(visitors.root);
  const guest=waitForCustomer(visitors),cup=cupFor(visitors,false);scene.add(cup);
  let taken=0,done=0;
  assert.equal(visitors.offer(cup,()=>taken++,()=>done++),false);assert.ok(visitors.canReceive());assert.equal(events.length,0);
  cup.userData.drinkReady=true;cup.userData.drinkId='cappuccino';
  assert.equal(visitors.offer(cup,()=>taken++,()=>done++),false);assert.equal(cup.parent,scene);assert.equal(cup.userData.cafeVisitorOwned,undefined);
  assert.equal(events.length,1);assert.equal(events[0].reason,'wrong');assert.equal(visitors.reject('wrong'),false);
  visitors.update(0);assert.equal(guest.userData.cafeMood,'angry');
  assert.equal(visitors.offer(cup,()=>taken++,()=>done++),false);assert.equal(taken,0);assert.equal(done,0);
  visitors.reset();waitForCustomer(visitors);visitors.update(.05,undefined,{patienceDt:PATIENCE_SECONDS});
  cup.userData.drinkId='espresso';assert.equal(visitors.offer(cup,()=>taken++,()=>done++),false);assert.equal(cup.parent,scene);
  assert.equal(events.length,2);assert.equal(events[1].reason,'timeout');
  visitors.dispose();
});

test('accepting a correct cup before the deadline freezes patience and each callback happens at most once',()=>{
  const events=[],visitors=createVisitors(T,{compact:true,random:()=>.75,onLeave:event=>events.push(event)});
  waitForCustomer(visitors);visitors.update(.05,undefined,{patienceDt:PATIENCE_SECONDS-.01});
  const cup=cupFor(visitors);let taken=0,done=0;
  assert.equal(visitors.offer(cup,()=>taken++,()=>done++),true);
  assert.equal(visitors.root.getObjectByName('customer-patience').visible,false);
  assert.equal(visitors.offer(cup,()=>taken++,()=>done++),false);
  visitors.setOpen(false);visitors.update(.05,undefined,{patienceDt:100});step(visitors,70);
  assert.equal(events.length,0);assert.equal(taken,1);assert.equal(done,1);assert.equal(cup.parent,null);
  visitors.dispose();assert.equal(taken,1);assert.equal(done,1);
});

test('closing and resetting a shift preserve actor resources, cancel pending pickup, and clean owned cups once',()=>{
  const canvases=canvasCount,visitors=createVisitors(T,{compact:true,random:()=>0,open:false});
  const originalActors=actors(visitors).map(object=>object.uuid),geometries=new Set(),materials=new Set();
  visitors.root.traverse(object=>{if(object.isMesh){geometries.add(object.geometry);materials.add(object.material);}});
  step(visitors,70);assert.equal(visitors.order,null);assert.equal(visitors.visitorCount,0);
  visitors.reset({open:true});waitForCustomer(visitors);
  const cup=cupFor(visitors);let taken=0,done=0;
  visitors.offer(cup,()=>taken++,()=>done++);visitors.reset({open:false});
  assert.equal(taken,0);assert.equal(done,1);assert.equal(cup.parent,null);assert.equal(visitors.order,null);
  assert.equal(visitors.root.getObjectByName('customer-patience').visible,false);
  for(let i=0;i<12;i++){visitors.reset({open:true});waitForCustomer(visitors);visitors.reset({open:false});}
  const afterGeometries=new Set(),afterMaterials=new Set();
  visitors.root.traverse(object=>{if(object.isMesh){afterGeometries.add(object.geometry);afterMaterials.add(object.material);}});
  assert.deepEqual(actors(visitors).map(object=>object.uuid),originalActors);
  assert.deepEqual(afterGeometries,geometries);assert.deepEqual(afterMaterials,materials);assert.equal(canvasCount-canvases,1);
  visitors.dispose();assert.equal(taken,0);assert.equal(done,1);
});

test('batching keeps the patience fill and the imported guest reaction live',()=>{
  const visitors=createVisitors(T,{compact:true,random:()=>0}),fill=visitors.root.getObjectByName('customer-patience-fill');
  batchStaticMeshes(T,visitors.root,new Set());
  assert.equal(fill.userData.noBatch,true);assert.ok(fill.parent);
  const guest=waitForCustomer(visitors);visitors.update(.05,undefined,{patienceDt:PATIENCE_SECONDS/2});assert.equal(fill.scale.x,3.53/2);
  const head=guest.getObjectByName('spine.005'),calm=head.quaternion.clone();
  visitors.reject('wrong');visitors.update(0);
  assert.equal(guest.userData.cafeMood,'angry');
  assert.ok(head.quaternion.angleTo(calm)>.08);visitors.dispose();
});
