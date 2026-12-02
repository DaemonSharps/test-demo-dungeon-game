import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import { qualityProfile, createRenderBudget, batchStaticMeshes, batchStaticShadowCasters, freezeStaticTransforms, simplifyMobileGeometry } from '../games/coffee-ritual/render-quality.js';
import { CanvasRenderer } from '../games/coffee-ritual/canvas-renderer.js';

function recordingRenderer() {
  return { ratio:1, width:1, height:1, resizes:0,
    setPixelRatio(value) { this.ratio=value; },
    setSize(width,height) { this.width=width;this.height=height;this.resizes++; }
  };
}
function assertBudget(renderer,profile) {
  assert.ok(Number.isFinite(renderer.ratio) && renderer.ratio>0);
  assert.ok(renderer.ratio<=profile.maxPixelRatio+1e-10,'device pixel ratio cap');
  assert.ok(renderer.width*renderer.height*renderer.ratio**2<=profile.maxPixels+1,'backing pixel count cap');
}
function sampleRay(root,mesh) {
  root.updateMatrixWorld(true);
  const origin=mesh.localToWorld(new T.Vector3(0,0,8));
  const center=mesh.localToWorld(new T.Vector3());
  const direction=center.sub(origin).normalize();
  return new T.Raycaster(origin,direction);
}
function firstHit(ray,root) {
  root.updateMatrixWorld(true);
  const hit=ray.intersectObject(root,true)[0];
  assert.ok(hit,'ray must still hit the visible object');
  return hit;
}

test('manual presets default to medium and never infer quality from viewport or pointer',()=>{
  const medium=qualityProfile({pixelRatio:3});
  assert.equal(medium.quality,'medium');assert.equal(medium.detail,'medium');
  assert.equal(medium.compact,true);assert.equal(medium.maxPixelRatio,1.25);
  assert.equal(medium.maxPixels,1450000);assert.equal(medium.shadowSize,768);
  assert.equal(medium.antialias,'fxaa');assert.equal(medium.maxSamples,0);
  for(const input of [
    {width:390,coarse:true}, {width:1920,coarse:false},
    {width:844,coarse:true}, {width:3840,coarse:false}
  ])assert.deepEqual(qualityProfile({...input,pixelRatio:3}),medium);
  assert.deepEqual(qualityProfile({quality:'automatic',pixelRatio:3}),medium,'unknown saved settings use medium');
  assert.deepEqual(qualityProfile({quality:'__proto__',pixelRatio:3}),medium);
  assert.equal('mobile' in medium,false,'the profile must not imply hardware detection');
});

test('the four manual levels have explicit WebGL and Canvas budgets',()=>{
  const expected={
    low:{ratio:.75,pixels:550000,shadow:0,fps:null,canvasRatio:.65,canvasPixels:420000},
    medium:{ratio:1.25,pixels:1450000,shadow:768,fps:null,canvasRatio:1,canvasPixels:950000},
    high:{ratio:2,pixels:2400000,shadow:1536,fps:60,canvasRatio:2.5,canvasPixels:3000000},
    ultra:{ratio:2,pixels:2560*1440,shadow:2048,fps:60,canvasRatio:2.5,canvasPixels:3000000}
  };
  for(const [quality,settings] of Object.entries(expected))for(const canvas of [false,true]){
    const profile=qualityProfile({quality,pixelRatio:4,canvas});
    assert.equal(profile.quality,quality);assert.equal(profile.detail,quality);
    assert.equal(profile.compact,quality==='low'||quality==='medium');assert.equal(profile.canvas,canvas);
    assert.equal(profile.maxPixelRatio,canvas?settings.canvasRatio:settings.ratio);
    assert.equal(profile.maxPixels,canvas?settings.canvasPixels:settings.pixels);
    assert.equal(profile.shadowSize,settings.shadow);assert.equal(profile.targetFps,settings.fps);
    const multisample=quality==='high'||quality==='ultra';
    assert.equal(profile.maxSamples,multisample?4:0);
    assert.equal(profile.antialias,multisample?'msaa-fxaa':quality==='low'?'direct':'fxaa');
    const renderer=recordingRenderer(),budget=createRenderBudget(renderer,profile);
    for(const [width,height] of [[390,844],[844,390],[1920,1080],[3840,2160]]){
      budget.resize(width,height);assertBudget(renderer,profile);
      assert.equal(budget.profile.quality,quality,'resizing cannot pick a different preset');
    }
  }
});

test('preset resolution respects the physical display ratio without changing selected detail',()=>{
  for(const pixelRatio of [.8,1,1.25,2,3])for(const quality of ['low','medium','high']){
    const profile=qualityProfile({quality,pixelRatio});
    const renderer=recordingRenderer(),budget=createRenderBudget(renderer,profile);budget.resize(390,844);
    assert.ok(budget.pixelRatio<=pixelRatio,'the selected raster never exceeds native display density');
    assert.equal(profile.quality,quality);assert.equal(profile.detail,quality);
    assertBudget(renderer,profile);
  }
  for(const pixelRatio of [0,-1,NaN,Infinity]){
    const profile=qualityProfile({quality:'high',pixelRatio});
    assert.equal(profile.maxPixelRatio,1,'invalid display metrics have a finite fallback');
    assert.equal(profile.quality,'high');
  }
});

test('Canvas fallback applies a sub-unit ratio instead of exceeding the chosen 4K pixel budget',()=>{
  const previousDocument=globalThis.document;
  globalThis.document={createElement:()=>({width:0,height:0,style:{},setAttribute(){},getContext:()=>({})})};
  try {
    for(const quality of ['low','medium','high']){
      const renderer=new CanvasRenderer(T),profile=qualityProfile({quality,pixelRatio:3,canvas:true});
      const budget=createRenderBudget(renderer,profile);budget.resize(3840,2160);
      assert.ok(budget.pixelRatio<1);
      const actualPixels=renderer.domElement.width*renderer.domElement.height;
      // Integer backing dimensions may differ by up to one pixel on each edge.
      assert.ok(actualPixels<=profile.maxPixels+3840+2160,`${actualPixels} pixels exceed the fallback budget`);
      renderer.dispose();
    }
  } finally {globalThis.document=previousDocument;}
});

test('every preset permits 60 FPS and reset immediately permits a resumed frame',()=>{
  for(const quality of ['low','medium','high','ultra'])for(const canvas of [false,true]){
    const profile=qualityProfile({quality,pixelRatio:3,canvas}),budget=createRenderBudget(recordingRenderer(),profile);
    let renders=0;
    for(let i=0;i<60;i++)if(budget.shouldRender(i*1000/60))renders++;
    assert.equal(renders,60,`${quality} on ${canvas?'Canvas':'WebGL'}`);
    assert.equal(budget.shouldRender(20000),true,'resume after a long pause');
    assert.equal(budget.shouldRender(20000),false,'do not render duplicate callbacks');
    budget.reset();assert.equal(budget.shouldRender(20000),true);
  }
});

test('low and medium follow a fast display without coupling frame rate to quality',()=>{
  for(const quality of ['low','medium'])for(const canvas of [false,true]){
    const budget=createRenderBudget(recordingRenderer(),qualityProfile({quality,canvas}));
    const intervals=Array.from({length:144},(_,i)=>budget.shouldRender(i*1000/144));
    assert.equal(intervals.filter(Boolean).length,144);
  }
});

test('Ultra retains 60 FPS pacing at 144 Hz and 165 Hz',()=>{
  for(const refresh of [144,165]){
    const budget=createRenderBudget(recordingRenderer(),qualityProfile({quality:'ultra'})),times=[];
    for(let i=0;i<refresh*10;i++)if(budget.shouldRender(i*1000/refresh))times.push(i*1000/refresh);
    assert.equal(times.length,600);
    const gaps=times.slice(1).map((time,index)=>time-times[index]);
    assert.ok(Math.max(...gaps)<=3*1000/refresh+1e-6);
  }
});

test('slow callbacks and long pauses never lower the manually selected resolution',()=>{
  for(const quality of ['low','medium','high'])for(const canvas of [false,true]){
    const profile=qualityProfile({quality,pixelRatio:3,canvas});
    const renderer=recordingRenderer(),budget=createRenderBudget(renderer,profile);budget.resize(390,844);
    const ratio=budget.pixelRatio,resizes=renderer.resizes;
    for(let i=0;i<1800;i++)budget.shouldRender(i*150);
    budget.reset();budget.shouldRender(1000000);
    assert.equal(budget.pixelRatio,ratio);assert.equal(renderer.resizes,resizes);
    assert.equal(budget.profile.quality,quality);
    assert.equal('observe' in budget,false,'there is no performance-based adaptation hook');
  }
});

test('manual profile switching applies resolution and frame pacing without reloading',()=>{
  const renderer=recordingRenderer(),medium=qualityProfile({pixelRatio:3});
  const budget=createRenderBudget(renderer,medium);budget.resize(390,844);
  assert.equal(budget.pixelRatio,1.25);assert.equal(budget.profile,medium);
  assert.equal(budget.shouldRender(0),true);assert.equal(budget.shouldRender(1000/60),true);
  const high=qualityProfile({quality:'high',pixelRatio:3});budget.setProfile(high);
  assert.equal(budget.profile,high);assert.equal(budget.pixelRatio,2);
  assert.equal(budget.shouldRender(1000/60),true,'a manual change draws immediately');
  assert.equal(budget.shouldRender(2000/60),true,'high permits 60 Hz callbacks');
  const low=qualityProfile({quality:'low',pixelRatio:3});budget.setProfile(low);
  assert.equal(budget.profile,low);assert.equal(budget.pixelRatio,.75);
  assert.equal(budget.shouldRender(100),true);assert.equal(budget.shouldRender(100+1000/60),true);
  assert.equal(budget.shouldRender(100+2000/60),true);
  assert.equal(renderer.width,390);assert.equal(renderer.height,844);assertBudget(renderer,low);
});

test('viewport and profile changes always recompute the selected fixed pixel budget',()=>{
  const high=qualityProfile({quality:'high',pixelRatio:3}),renderer=recordingRenderer(),budget=createRenderBudget(renderer,high);
  budget.resize(390,844);assert.equal(budget.pixelRatio,2);
  budget.resize(3840,2160);assert.ok(budget.pixelRatio<1);assertBudget(renderer,high);
  const medium=qualityProfile({quality:'medium',pixelRatio:3});budget.setProfile(medium);
  assertBudget(renderer,medium);
  assert.equal(budget.pixelRatio,Math.sqrt(medium.maxPixels/(3840*2160)));
  budget.resize(844,390);assert.equal(budget.pixelRatio,1.25);
  budget.setProfile(high);assert.equal(budget.pixelRatio,2);
  budget.resize(390,844);assert.equal(budget.pixelRatio,2);
  assert.equal(budget.profile.quality,'high');assertBudget(renderer,high);
});

test('static batching preserves rotated, nonuniformly scaled geometry and ray hits',()=>{
  const root=new T.Group();root.position.set(1.8,.7,-2);root.rotation.set(.08,.22,-.04);root.scale.set(1.1,.8,1.25);
  const material=new T.MeshStandardMaterial({color:'#b9a396'}),objects=[];
  for(let i=0;i<3;i++){
    const mesh=new T.Mesh(new T.BoxGeometry(1.2,1.4,.9),material);
    mesh.position.set((i-1)*3,.15*i,-.25*i);mesh.rotation.set(.1*i,.27*i,-.08*i);mesh.scale.set(1+i*.12,1.2-i*.1,.8+i*.13);
    root.add(mesh);objects.push(mesh);
  }
  const rays=objects.map(mesh=>sampleRay(root,mesh));
  const expected=rays.map(ray=>firstHit(ray,root).point.clone());
  // Compare actual world-space vertices, not transformed local AABB envelopes.
  const boundsBefore=new T.Box3().setFromObject(root,true),stats=batchStaticMeshes(T,root);
  assert.equal(stats.batches,1);assert.equal(stats.savedDraws,2);
  rays.forEach((ray,i)=>assert.ok(firstHit(ray,root).point.distanceTo(expected[i])<1e-5,'world-space surface moved'));
  const boundsAfter=new T.Box3().setFromObject(root,true);
  assert.ok(boundsBefore.min.distanceTo(boundsAfter.min)<1e-5);
  assert.ok(boundsBefore.max.distanceTo(boundsAfter.max)<1e-5);
});

test('batching preserves interaction ancestry, protected objects and later dynamic movement',()=>{
  const root=new T.Group();root.userData.action='grind';
  const material=new T.MeshStandardMaterial(),geometry=new T.BoxGeometry();
  for(let i=0;i<3;i++){const m=new T.Mesh(geometry,material);m.position.set(i*2,0,0);root.add(m);}
  const protectedMesh=new T.Mesh(geometry,material);protectedMesh.position.set(0,4,0);root.add(protectedMesh);
  const namedMesh=new T.Mesh(geometry,material);namedMesh.name='dial-pointer';namedMesh.position.set(2,4,0);root.add(namedMesh);
  const actionMesh=new T.Mesh(geometry,material);actionMesh.userData.action='power';actionMesh.position.set(4,4,0);root.add(actionMesh);
  const dynamicMesh=new T.Mesh(geometry,material);dynamicMesh.userData.dynamic=true;dynamicMesh.position.set(6,4,0);root.add(dynamicMesh);
  const transparentMesh=new T.Mesh(geometry,new T.MeshStandardMaterial({transparent:true,opacity:.1}));transparentMesh.position.set(8,4,0);root.add(transparentMesh);
  const stats=batchStaticMeshes(T,root,new Set([protectedMesh]));assert.equal(stats.savedDraws,2);
  for(const mesh of [protectedMesh,namedMesh,actionMesh,dynamicMesh,transparentMesh])assert.equal(mesh.parent,root);
  protectedMesh.position.set(-3,4,0);const movedHit=firstHit(sampleRay(root,protectedMesh),root);
  assert.equal(movedHit.object,protectedMesh);
  const batch=root.getObjectByName('static-material-batch'),hit=firstHit(sampleRay(root,batch),root);
  assert.equal(hit.object.parent.userData.action,'grind','merged surface still resolves its original action group');
});

test('batching retains child meshes and reflected-scale front faces',()=>{
  const root=new T.Group(),material=new T.MeshStandardMaterial(),geometry=new T.BoxGeometry(1,1,1);
  const holder=new T.Mesh(geometry,material);holder.position.set(-3,0,0);root.add(holder);
  const handle=new T.Mesh(new T.BoxGeometry(.3,.3,.5),material);handle.userData.action='handle';handle.position.set(0,0,.8);holder.add(handle);
  const mirrored=new T.Mesh(geometry,material);mirrored.position.set(0,0,0);mirrored.scale.x=-1;root.add(mirrored);
  for(let i=0;i<3;i++){const mesh=new T.Mesh(geometry,material);mesh.position.set(3+i*2,0,0);root.add(mesh);}
  const mirrorRay=sampleRay(root,mirrored),handleRay=sampleRay(root,handle),mirrorPoint=firstHit(mirrorRay,root).point.clone();
  batchStaticMeshes(T,root);
  assert.equal(handle.parent,holder);assert.equal(holder.parent,root,'a retained handle cannot lose its mesh parent');
  assert.equal(firstHit(handleRay,root).object,handle);
  assert.ok(firstHit(mirrorRay,root).point.distanceTo(mirrorPoint)<1e-5,'reflection must preserve front-face visibility');
});

test('nested static batches preserve indices and stay attached to moving branches',()=>{
  const root=new T.Group(),material=new T.MeshStandardMaterial(),geometry=new T.BoxGeometry();
  const moving=new T.Group();moving.userData.dynamic=true;moving.position.x=5;root.add(moving);
  for(const anchor of [root,moving])for(const x of [-1,1]){
    const parent=new T.Group();parent.position.z=2;anchor.add(parent);
    const mesh=new T.Mesh(geometry,material);mesh.position.x=x;parent.add(mesh);
  }
  assert.equal(batchStaticMeshes(T,root,new Set(),{nested:true}).batches,2);
  const movingBatch=moving.getObjectByName('static-material-batch');
  assert.equal(movingBatch.geometry.index.count,geometry.index.count*2);
  assert.equal(movingBatch.geometry.attributes.position.count,geometry.attributes.position.count*2);
  const before=new T.Box3().setFromObject(moving),fixed=new T.Box3().setFromObject(root.children.find(object=>object.isMesh));
  moving.position.x+=3;
  assert.ok(Math.abs(new T.Box3().setFromObject(moving).min.x-before.min.x-3)<1e-6);
  assert.ok(fixed.max.x<before.min.x);
});

test('static shadow batches reuse the exact stationary casters and leave moving ones independent',()=>{
  const root=new T.Group(),geometry=new T.BoxGeometry();
  const fixed=[];
  for(let index=0;index<4;index++){
    const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial());
    mesh.position.set(index,0,0);mesh.castShadow=true;root.add(mesh);
    if(index<3)fixed.push(mesh);else mesh.userData.dynamic=true;
  }
  const moving=root.children[3];
  freezeStaticTransforms(root);
  assert.equal(batchStaticShadowCasters(T,root),2);
  assert.ok(fixed.every(mesh=>!mesh.castShadow));
  assert.equal(moving.castShadow,true);
  const batch=root.getObjectByName('static-shadow-casters');
  assert.equal(batch.castShadow,true);
  assert.equal(batch.material.colorWrite,false);
  assert.equal(batch.material.depthWrite,false);
  assert.equal(batch.geometry.index.count,geometry.index.count*3);
  assert.equal(new T.Raycaster().intersectObject(batch).length,0);
});

test('mobile extrusion rebuild preserves bounds, closed faces, shared identity and disposal order',()=>{
  const shape=new T.Shape();
  shape.moveTo(-1.8,-1);shape.lineTo(1.8,-1);shape.quadraticCurveTo(2,-1,2,-.8);
  shape.lineTo(2,.8);shape.quadraticCurveTo(2,1,1.8,1);shape.lineTo(-1.8,1);
  shape.quadraticCurveTo(-2,1,-2,.8);shape.lineTo(-2,-.8);shape.quadraticCurveTo(-2,-1,-1.8,-1);
  const geometry=new T.ExtrudeGeometry(shape,{depth:.46,steps:2,curveSegments:8,bevelEnabled:true,bevelSegments:3,bevelSize:.035,bevelThickness:.035});
  geometry.translate(.3,-.2,-.23);geometry.computeBoundingBox();
  const expected=geometry.boundingBox.clone(),center=expected.getCenter(new T.Vector3());
  const root=new T.Group(),material=new T.MeshStandardMaterial(),mesh=new T.Mesh(geometry,material);
  const twin=new T.Mesh(geometry,material);twin.position.x=10;root.add(mesh,twin);
  const rays=[];
  for(const axis of ['x','y','z'])for(const sign of [-1,1]){
    const direction=new T.Vector3();direction[axis]=sign;
    const origin=center.clone().addScaledVector(direction,8);
    rays.push(new T.Raycaster(origin,direction.negate()));
  }
  const points=rays.map(ray=>firstHit(ray,mesh).point.clone());
  let disposed=0;geometry.addEventListener('dispose',()=>{
    disposed++;root.traverse(object=>assert.notEqual(object.geometry,geometry,'no reference may retain a retired surface'));
  });
  const stats=simplifyMobileGeometry(T,root),reduced=mesh.geometry;
  assert.equal(stats.geometries,1);assert.ok(stats.savedTriangles>0);assert.equal(disposed,1);
  assert.notEqual(reduced,geometry);assert.equal(twin.geometry,reduced,'shared geometry is rebuilt once');
  assert.ok(reduced.boundingBox.min.distanceTo(expected.min)<1e-6);
  assert.ok(reduced.boundingBox.max.distanceTo(expected.max)<1e-6);
  rays.forEach((ray,i)=>assert.ok(firstHit(ray,mesh).point.distanceTo(points[i])<1e-6,'all six closed faces retain their hit position'));
  assert.equal(reduced.parameters.options.steps,2);
  assert.equal(reduced.parameters.options.curveSegments,6);assert.equal(reduced.parameters.options.bevelSegments,3);
  assert.equal(simplifyMobileGeometry(T,root).savedTriangles,0,'a second call does not simplify repeatedly');
  assert.equal(disposed,1);
});

test('mobile surface caps preserve constructor openings, arcs, paths and existing low detail',()=>{
  const path=new T.CatmullRomCurve3([new T.Vector3(1,0,0),new T.Vector3(0,1,0),new T.Vector3(-1,0,0),new T.Vector3(0,-1,0)],true);
  const profile=[new T.Vector2(0,0),new T.Vector2(.7,0),new T.Vector2(.5,1),new T.Vector2(0,1)];
  const cases=[
    [new T.TorusGeometry(1,.2,12,80,Math.PI*1.3),{radialSegments:8,tubularSegments:56}],
    [new T.CylinderGeometry(1,.8,2,64,3,true,.2,Math.PI*1.3),{radialSegments:48}],
    [new T.CylinderGeometry(1,.8,2,64,2,false),{radialSegments:48}],
    [new T.LatheGeometry(profile,72,.3,Math.PI*1.7),{segments:48}],
    [new T.TubeGeometry(path,72,.12,12,true),{tubularSegments:48,radialSegments:8}],
    [new T.SphereGeometry(1,32,24,.4,Math.PI*1.5,.2,Math.PI*.7),{widthSegments:20,heightSegments:14}]
  ];
  const root=new T.Group(),material=new T.MeshStandardMaterial();
  const meshes=cases.map(([geometry])=>{const mesh=new T.Mesh(geometry,material);root.add(mesh);return mesh;});
  const stats=simplifyMobileGeometry(T,root);assert.equal(stats.geometries,cases.length);assert.ok(stats.trianglesAfter<stats.trianglesBefore);
  cases.forEach(([original,changes],i)=>{
    assert.deepEqual(meshes[i].geometry.parameters,{...original.parameters,...changes});
    for(const value of meshes[i].geometry.attributes.position.array)assert.ok(Number.isFinite(value));
  });
  const topRay=new T.Raycaster(new T.Vector3(0,4,0),new T.Vector3(0,-1,0));
  assert.equal(topRay.intersectObject(meshes[1]).length,0,'open cylinders must remain open');
  assert.ok(topRay.intersectObject(meshes[2]).length>0,'closed cylinder caps must remain hittable');
});

test('mobile simplification leaves custom pitcher buffers, decals and low-detail surfaces untouched',()=>{
  const root=new T.Group(),material=new T.MeshStandardMaterial();
  const custom=new T.BufferGeometry();custom.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
  const geometries=[custom,new T.PlaneGeometry(2,1,10,1),new T.TorusGeometry(1,.1,5,20),new T.CylinderGeometry(1,1,1,8),new T.SphereGeometry(1,8,6),new T.LatheGeometry(undefined,8)];
  const meshes=geometries.map(geometry=>{geometry.addEventListener('dispose',()=>assert.fail('unchanged geometry must not be disposed'));const mesh=new T.Mesh(geometry,material);root.add(mesh);return mesh;});
  const stats=simplifyMobileGeometry(T,root);assert.equal(stats.geometries,0);assert.equal(stats.savedTriangles,0);
  meshes.forEach((mesh,i)=>assert.equal(mesh.geometry,geometries[i]));
});
