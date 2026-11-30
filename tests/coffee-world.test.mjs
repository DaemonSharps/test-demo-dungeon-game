import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {createCafeRoom} from '../games/coffee-ritual/cafe-room.js';
import {createStreet} from '../games/coffee-ritual/street.js';

const noop=()=>{};
const context=new Proxy({createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),measureText:text=>({width:String(text).length*14})},{get:(o,k)=>k in o?o[k]:noop});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>context})};

test('the real rear wall has window and door openings, and the hinged door opens independently',()=>{
  const cafe=createCafeRoom(T,{mobile:true});
  cafe.root.updateMatrixWorld(true);
  const walls=cafe.root.getObjectByName('rear-wall-segments');
  const through=(x,y)=>new T.Raycaster(new T.Vector3(x,y,-18),new T.Vector3(0,0,-1)).intersectObject(walls,true);
  assert.equal(through(-10,2).length,0,'window must be a physical opening');
  assert.equal(through(10,0).length,0,'entrance must be a physical opening');
  assert.ok(through(0,2).length>0,'solid wall must remain between the openings');
  assert.ok(cafe.windowGlass.material.opacity>0&&cafe.windowGlass.material.opacity<.12);
  assert.equal(cafe.windowGlass.material.depthWrite,false);
  assert.equal(cafe.windowGlass.castShadow,false);
  for(let i=0;i<30;i++)cafe.update(1/30,i/30,{doorOpen:true});
  assert.ok(Math.abs(cafe.door.hinge.rotation.y)>1.4);
  for(let i=0;i<60;i++)cafe.update(1/30,1+i/30,{doorOpen:false});
  assert.ok(Math.abs(cafe.door.hinge.rotation.y)<.001);
});

test('pendant light moves with its fixture while mobile adds no lamp shadow passes',()=>{
  const cafe=createCafeRoom(T,{mobile:true});
  const fixtures=cafe.lampFixtures;
  assert.equal(fixtures.filter(f=>f.light.visible).length,2);
  assert.ok(fixtures.every(f=>!f.light.castShadow));
  cafe.update(1/30,0);cafe.root.updateMatrixWorld(true);
  const before=fixtures[0].light.getWorldPosition(new T.Vector3()),intensity=fixtures[0].light.intensity;
  cafe.update(1/30,3);cafe.root.updateMatrixWorld(true);
  const after=fixtures[0].light.getWorldPosition(new T.Vector3());
  assert.ok(before.distanceTo(after)>.001);
  assert.notEqual(fixtures[0].light.intensity,intensity);
  assert.ok(Math.abs(fixtures[0].light.intensity/fixtures[0].baseIntensity-1)<.025);
});

test('static facade culling retains scenery inside an opening and restores hidden groups',()=>{
  const street=createStreet(T,{compact:true,facadeCulling:true});
  const left=street.root.getObjectByName('street-building-1'),right=street.root.getObjectByName('street-building-5');
  street.update(0,(center,half)=>center.x-half.x<=0);
  assert.equal(left.visible,true);
  assert.equal(right.visible,false);
  assert.equal(right.castShadow,false);
  street.update(0);
  assert.equal(right.visible,true);
  street.dispose();
});

test('street traffic keeps a fixed scene and moves continuously on both lanes',()=>{
  const street=createStreet(T,{mobile:true});
  const count=()=>{let n=0;street.root.traverse(()=>n++);return n;};
  const initial=count(),animated=[];
  street.root.traverse(o=>{if(o.name.startsWith('street-car-'))animated.push(o);});
  assert.equal(animated.length,3);
  const start=animated.map(o=>o.position.clone());
  street.update(.5,.5);
  assert.ok(animated.every((o,i)=>o.position.distanceTo(start[i])>.1));
  for(let i=0;i<1200;i++)street.update(.1,.5+i*.1);
  assert.equal(count(),initial);
  assert.ok(animated.every(o=>Number.isFinite(o.position.x+o.position.y+o.position.z)));
  street.dispose();
});
