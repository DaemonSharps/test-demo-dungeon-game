import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {createCoffeeGrounds} from '../games/coffee-ritual/coffee-grounds.js';
import {createModels} from '../games/coffee-ritual/models.js';
import {CanvasRenderer} from '../games/coffee-ritual/canvas-renderer.js';
import {batchStaticMeshes} from '../games/coffee-ritual/render-quality.js';

const make=()=>createCoffeeGrounds(T,new T.MeshStandardMaterial({color:'#64422d'}));
function topHeights(grounds){
  const p=grounds.geometry.attributes.position;
  return Array.from({length:grounds.userData.topVertexCount},(_,i)=>p.getY(i));
}

test('loose coffee grows into a contained mound with an above-rim center at a full dose',()=>{
  const {grounds,updateGrounds}=make();
  assert.equal(grounds.visible,false);
  let previousHeight=-Infinity;
  for(const amount of [.08,.28,.5,1]){
    updateGrounds(amount,0);
    assert.equal(grounds.visible,true);
    const top=topHeights(grounds),p=grounds.geometry.attributes.position;
    assert.ok(top[0]>grounds.userData.rimY,'the middle must form a mound rather than a flat cylinder');
    assert.ok(top[0]>previousHeight,'adding coffee must raise the pile');previousHeight=top[0];
    for(let i=0;i<p.count;i++){
      assert.ok(Math.hypot(p.getX(i),p.getZ(i))<=.329001,'all grounds remain inside the opening');
      assert.ok(p.getY(i)>=-.134001&&p.getY(i)<=.14,'mound stays within its finite basket envelope');
    }
  }
  assert.ok(grounds.userData.surfaceY>0,'the full loose pile must visibly rise above the lip');
  assert.ok(grounds.userData.rimY<0,'the outer edge stays below the metal rim');
  assert.ok(grounds.geometry.attributes.position.count<500);
  assert.ok(grounds.geometry.index.count/3<1000);
});

test('pressing progressively lowers the mound and creates a level puck at the ready threshold',()=>{
  const {grounds,updateGrounds}=make();
  updateGrounds(1,0);const loose=grounds.userData.surfaceY;
  updateGrounds(1,.43);const partial=grounds.userData.surfaceY;
  assert.ok(partial<loose&&partial>-.056);
  assert.ok(grounds.userData.surfaceY>grounds.userData.rimY);
  updateGrounds(1,.86);
  const packed=topHeights(grounds);
  assert.ok(Math.max(...packed)-Math.min(...packed)<1e-7,'the completed top must be flat across the basket');
  assert.ok(packed[0]<0,'packed coffee fits below the basket lip');
  assert.equal(grounds.userData.packing,1);
  updateGrounds(1,1);assert.deepEqual(topHeights(grounds),packed,'extra pressure must not re-form a mound');
  updateGrounds(1,0,true);assert.deepEqual(topHeights(grounds),packed,'a spent puck remains compacted');
});

test('grounds reuse geometry, typed buffers and normals, and only invalidate them when their shape changes',()=>{
  const {grounds,updateGrounds}=make(),geometry=grounds.geometry;
  const p=geometry.attributes.position,n=geometry.attributes.normal,positions=p.array,normals=n.array,index=geometry.index;
  updateGrounds(.5,0);const version=p.version;
  updateGrounds(.5,0);assert.equal(p.version,version,'unchanged frames do not upload the same shape');
  updateGrounds(.5,.4);
  assert.ok(p.version>version);
  assert.equal(grounds.geometry,geometry);assert.equal(p.array,positions);assert.equal(n.array,normals);assert.equal(geometry.index,index);
  for(const value of [...positions,...normals])assert.ok(Number.isFinite(value));
  updateGrounds(0,0);assert.equal(grounds.visible,false);
  updateGrounds(.75,0);assert.equal(grounds.visible,true);assert.equal(grounds.userData.packing,0);
  assert.ok(grounds.userData.surfaceY>grounds.userData.rimY,'refilling after emptying creates a fresh pile');
  for(const invalid of [NaN,Infinity,-Infinity,undefined,-1]){
    updateGrounds(invalid,NaN);assert.equal(grounds.visible,false);
    for(const value of p.array)assert.ok(Number.isFinite(value));
  }
});

test('mound is a closed outward-facing surface and batching preserves its dynamic identity',()=>{
  const {grounds,updateGrounds}=make(),basket=new T.Group();basket.userData.action='filter';basket.add(grounds);
  updateGrounds(1,0);basket.updateMatrixWorld(true);
  for(const [origin,direction] of [
    [[0,1,0],[0,-1,0]],[[0,-1,0],[0,1,0]],[[1,-.08,0],[-1,0,0]]
  ]){
    const ray=new T.Raycaster(new T.Vector3(...origin),new T.Vector3(...direction));
    assert.ok(ray.intersectObject(grounds).length>0,'top, base and side face outwards');
  }
  assert.equal(grounds.userData.dynamic,true);assert.equal(grounds.userData.noBatch,true);
  batchStaticMeshes(T,basket);assert.equal(grounds.parent,basket);
  assert.equal(basket.getObjectByName('coffee-puck'),grounds);
  updateGrounds(1,.86);basket.updateMatrixWorld(true);
  const hit=new T.Raycaster(new T.Vector3(0,1,0),new T.Vector3(0,-1,0)).intersectObject(basket,true)[0];
  assert.equal(hit.object,grounds);assert.equal(hit.object.parent.userData.action,'filter');
  assert.ok(Math.abs(hit.point.y-grounds.userData.surfaceY)<1e-7);
});

test('Canvas projection cache observes deformed positions and models expose the same movable basket API',()=>{
  const previousDocument=globalThis.document,noop=()=>{};
  const context=new Proxy({measureText:t=>({width:String(t).length*14}),createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})},{get:(o,k)=>k in o?o[k]:noop});
  globalThis.document={createElement:()=>({width:0,height:0,style:{},setAttribute:noop,getContext:()=>context})};
  try{
    const models=createModels(T),renderer=new CanvasRenderer(T);
    assert.equal(typeof models.updateGrounds,'function');assert.equal(models.grounds.parent,models.portafilter);
    models.updateGrounds(1,0);
    const loose=renderer._geometry(models.grounds.geometry),height=loose.positions[1];
    models.updateGrounds(1,.86);
    const packed=renderer._geometry(models.grounds.geometry);
    assert.notEqual(packed,loose);assert.ok(packed.positions[1]<height);
    assert.equal(models.grounds.material.userData.surface,'coffee');
    renderer.dispose();
  }finally{globalThis.document=previousDocument;}
});
