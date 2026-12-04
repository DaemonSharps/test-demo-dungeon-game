import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {createCustomerLibrary,CUSTOMER_PROFILES} from '../games/coffee-ritual/customer-rig.js';
import {characterPack,customerAsset} from './coffee-customer-fixture.mjs';

const pose = (stride=0,sit=0)=>({
  sit,bodyY:-1.5*sit,headYaw:0,headTilt:0,angry:false,
  arms:[-1,1].map(side=>({
    elbow:new T.Vector3(side*1.30,4.95,.12+side*stride*.23),
    wrist:new T.Vector3(side*1.18,3.62,.25+side*stride*.46)
  })),
  legs:[-1,1].map(side=>({
    knee:new T.Vector3(side*.51,2.15,.08+side*stride*.34+sit*1.35),
    ankle:new T.Vector3(side*.51,.30,.17+side*stride*.76+sit*1.35)
  }))
});

test('all nine imported bodies have embedded textures, local bounds and usable skinning',()=>{
  assert.equal(characterPack.images.length,3);
  assert.ok(characterPack.images.every(blob=>blob.type==='image/webp'&&blob.size>0));
  assert.equal(characterPack.models.length,9);
  const library=createCustomerLibrary(T,customerAsset);
  const point=new T.Vector3();
  for(const [index,profile] of CUSTOMER_PROFILES.entries()){
    const actor=library.create(index),mesh=actor.mesh;
    assert.equal(actor.profile.id,profile.id);
    assert.equal(mesh.material.map.image,customerAsset.images[characterPack.models[index].image]);
    assert.equal(mesh.material.map.flipY,false);
    assert.equal(mesh.skeleton.bones.length,43);
    assert.ok(mesh.geometry.index.count<15000);
    actor.setPose(pose());
    actor.root.updateMatrixWorld(true);
    const attribute=mesh.geometry.attributes.position;
    for(let i=0;i<attribute.count;i++){
      mesh.getVertexPosition(i,point);
      assert.ok(Number.isFinite(point.x+point.y+point.z),profile.id);
    }
    const box=new T.Box3().setFromObject(actor.root,true),center=box.getCenter(point);
    assert.ok(Math.abs(center.x)<.7&&Math.abs(center.z)<1.1,profile.id);
    assert.ok(box.min.y>-.45&&box.min.y<.45,profile.id);
    assert.ok(box.max.y<10.35,profile.id);
  }
  library.dispose();
});

test('shared imported geometry keeps independent poses and a live hand anchor across parent transforms',()=>{
  const library=createCustomerLibrary(T,customerAsset);
  const a=library.create(7),b=library.create(7),parent=new T.Group();
  parent.position.set(5,-6.5,-3.1);parent.rotation.y=.3;parent.add(a.root);
  assert.equal(a.mesh.geometry,b.mesh.geometry);
  assert.notEqual(a.mesh.skeleton,b.mesh.skeleton);
  const wrist=a.mesh.getObjectByName('hand.R');
  a.setPose(pose(1));b.setPose(pose(-1));
  const before=a.getHandPoint(-1,new T.Vector3());
  assert.ok(before.distanceTo(b.getHandPoint(-1,new T.Vector3()))>.2);
  a.setPose(pose(0,1));
  const seated=a.getHandPoint(-1,new T.Vector3());
  assert.ok(seated.y<before.y-.5);
  assert.ok(seated.distanceTo(parent.worldToLocal(wrist.getWorldPosition(new T.Vector3())))<1e-6);
  let geometryDisposals=0;
  a.mesh.geometry.addEventListener('dispose',()=>geometryDisposals++);
  library.dispose();library.dispose();
  assert.equal(geometryDisposals,1);
});
