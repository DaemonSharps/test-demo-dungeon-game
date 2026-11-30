import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {createCafeRoom} from '../games/coffee-ritual/cafe-room.js';
import {createCafeDecor} from '../games/coffee-ritual/cafe-decor.js';

const noop=()=>{};
const context=new Proxy({measureText:text=>({width:String(text).length*14}),
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},
{get:(object,key)=>key in object?object[key]:noop});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>context})};

test('the roof and wall behind the player enclose the full interior without filling facade openings',()=>{
  const cafe=createCafeRoom(T,{canvas:true});cafe.root.updateMatrixWorld(true);
  assert.equal(cafe.ceiling.name,'cafe-solid-ceiling');
  assert.equal(cafe.ceiling.material.side,T.DoubleSide);
  assert.equal(cafe.ceiling.material.transparent,false);
  for(const x of [-14.7,-7,0,7,14.7])for(const z of [-19.8,-12,-2,9.9]){
    const hits=new T.Raycaster(new T.Vector3(x,8.25,z),new T.Vector3(0,1,0)).intersectObject(cafe.ceiling);
    assert.ok(hits.length,`roof missing above ${x},${z}`);
    assert.ok(Math.abs(hits[0].point.y-cafe.roomBounds.maxY)<1e-5);
  }
  for(const x of [-14.7,0,14.7])for(const y of [-6,1,8.25]){
    const hits=new T.Raycaster(new T.Vector3(x,y,9.9),new T.Vector3(0,0,1)).intersectObject(cafe.backWall);
    assert.ok(hits.length,`back wall missing at ${x},${y}`);
    assert.ok(Math.abs(hits[0].point.z-cafe.roomBounds.maxZ)<1e-5);
  }
  const walls=cafe.root.getObjectByName('rear-wall-segments');
  for(const [x,y] of [[-10,2],[10,0]]){
    assert.equal(new T.Raycaster(new T.Vector3(x,y,-18),new T.Vector3(0,0,-1)).intersectObject(walls,true).length,0);
  }
  assert.ok(cafe.ceiling.renderOrder>-3000&&cafe.ceiling.renderOrder<-2000,'Canvas roof stays above the street but behind room objects');
});

test('decor uses shared bounded pools and leaves the doorway and counter work area clear',()=>{
  const decor=createCafeDecor(T);decor.root.updateMatrixWorld(true);
  const pools=[],geometrySet=new Set(),materialSet=new Set();let triangles=0,meshes=0;
  decor.root.traverse(object=>{
    if(!object.isMesh)return;meshes++;geometrySet.add(object.geometry);materialSet.add(object.material);
    if(object.isInstancedMesh)pools.push(object);
    triangles+=(object.geometry.index?.count??object.geometry.attributes.position.count)/3*(object.isInstancedMesh?object.count:1);
    assert.equal(object.userData.action,undefined,'decor does not take over a gameplay action');
    assert.ok(object.material.userData.surface,'all decorative surfaces can receive an appropriate PBR material');
  });
  assert.equal(pools.length,6);assert.equal(decor.stats.plants,9);assert.equal(decor.stats.bouquets,3);assert.equal(decor.stats.frames,4);
  assert.ok(meshes<60,`${meshes} decor draw objects`);
  assert.ok(triangles<16000,`${triangles} decor triangles`);
  assert.ok(geometrySet.size<20,`${geometrySet.size} shared geometries`);
  assert.ok(decor.root.getObjectByName('cafe-wall-clock'));
  const foliage=decor.root.getObjectByName('cafe-plant-foliage');
  assert.equal(foliage.castShadow,false,'foliage does not enter the shadow pass');
  assert.equal(foliage.material.vertexColors,true,'leaf variation is stored in the static mesh');
  assert.ok(foliage.geometry.index.count/3<8000,'all nine plants share one bounded foliage mesh');
  assert.ok(decor.root.getObjectByName('floor-fiddle-leaf-fig'));
  assert.ok(decor.root.getObjectByName('floor-weeping-fig'));
  const foliageBounds=new T.Box3().setFromObject(foliage);
  assert.ok(foliageBounds.min.x>-14.99&&foliageBounds.max.x<14.99&&foliageBounds.min.z>-19.98,
    'foliage stays inside the walls and window glass');
  for(const y of [-5,-3,0,3]){
    const hits=new T.Raycaster(new T.Vector3(10,y,-18.8),new T.Vector3(0,0,-1),0,2).intersectObject(decor.root,true);
    assert.equal(hits.length,0,'doorway remains free of new decorative objects');
  }
  const bounds=new T.Box3().setFromObject(decor.root);
  assert.ok(bounds.max.z<-5,'decor stays behind the bar tools and does not overlap the worktop');
  let geometryDisposals=0,materialDisposals=0;
  for(const g of geometrySet)g.addEventListener('dispose',()=>geometryDisposals++);
  for(const m of materialSet)m.addEventListener('dispose',()=>materialDisposals++);
  decor.dispose();assert.equal(geometryDisposals,geometrySet.size);assert.equal(materialDisposals,materialSet.size);
});

test('room walls retain a muted rose palette and material semantics without tinting readable paper',()=>{
  const cafe=createCafeRoom(T),walls=cafe.root.getObjectByName('rear-wall-segments');
  const wall=walls.children[0].material;
  assert.equal(wall.color.getHexString(),'d2c3c3');assert.equal(wall.userData.surface,'plaster');
  const old=new T.Color('#e8ced2').getHSL({}),current=wall.color.getHSL({});
  assert.ok(current.s<old.s,'wall saturation is lower than the previous palette');
  assert.ok(current.l<old.l,'wall brightness is restrained');
  assert.equal(cafe.root.getObjectByName('cafe-wood-floor').material.userData.surface,'wood');
  assert.equal(cafe.windowGlass.material.userData.surface,'glass');
  const paper=cafe.menuCard.children.find(object=>object.material.userData.surface==='paper').material;
  assert.equal(paper.userData.surface,'paper');assert.equal(paper.color.getHexString(),'ffffff');
});
