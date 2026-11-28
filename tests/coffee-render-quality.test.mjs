import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import { deviceProfile, createRenderBudget, batchStaticMeshes, simplifyMobileGeometry } from '../games/coffee-ritual/render-quality.js';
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

test('phone, coarse-pointer and high-DPI profiles obey pixel budgets after resize',()=>{
  for(const input of [
    {width:390,pixelRatio:3},
    {width:844,pixelRatio:3,coarse:true},
    {width:1920,pixelRatio:4},
    {width:3840,pixelRatio:2,canvas:true}
  ]) {
    const profile=deviceProfile(input),renderer=recordingRenderer(),budget=createRenderBudget(renderer,profile);
    for(const [width,height] of [[390,844],[844,390],[1920,1080],[3840,2160]]) {
      budget.resize(width,height);assertBudget(renderer,profile);
    }
    if(input.coarse||input.width<750){assert.equal(profile.mobile,true);assert.ok(profile.maxPixelRatio<=2.25);assert.equal(profile.shadowSize,1024);}
    if(input.canvas){assert.ok(profile.maxPixelRatio<=1.5);assert.equal(profile.targetFps,20);}
  }
});

test('Canvas fallback applies a sub-unit ratio instead of exceeding its 4K pixel budget',()=>{
  const previousDocument=globalThis.document;
  globalThis.document={createElement:()=>({width:0,height:0,style:{},setAttribute(){},getContext:()=>({})})};
  try {
    const renderer=new CanvasRenderer(T),profile=deviceProfile({width:3840,pixelRatio:2,canvas:true});
    const budget=createRenderBudget(renderer,profile);budget.resize(3840,2160);
    assert.ok(budget.pixelRatio<1);
    const actualPixels=renderer.domElement.width*renderer.domElement.height;
    // Rounded integer dimensions may differ by up to one pixel on each edge.
    assert.ok(actualPixels<=profile.maxPixels+3840+2160,`${actualPixels} pixels exceed the fallback budget`);
    renderer.dispose();
  } finally {globalThis.document=previousDocument;}
});

test('render interval gates 60 Hz callbacks and reset permits an immediate resumed frame',()=>{
  for(const [input,expected] of [[{width:390,pixelRatio:3},30],[{width:1400,pixelRatio:2},60],[{width:1400,canvas:true},20]]) {
    const profile=deviceProfile(input),budget=createRenderBudget(recordingRenderer(),profile);
    let renders=0;
    for(let i=0;i<60;i++)if(budget.shouldRender(i*1000/60))renders++;
    assert.equal(renders,expected);
    assert.equal(budget.shouldRender(20000),true,'resume after a long pause');
    assert.equal(budget.shouldRender(20000.1),false,'do not render duplicate callbacks');
    budget.reset();assert.equal(budget.shouldRender(20000.1),true,'reset does not stall the first frame');
  }
});

// Processed render frames, not raw requestAnimationFrame callbacks.
function drive(budget,time,seconds,frameInterval,cost) {
  for(let i=0;i<Math.ceil(seconds*1000/frameInterval);i++){
    time+=frameInterval;budget.observe(frameInterval,cost,time);
  }
  return time;
}

test('retina phones start with a sharp frame and respect native low-DPI limits',()=>{
  const profile=deviceProfile({width:390,pixelRatio:3,coarse:true});
  const renderer=recordingRenderer(),budget=createRenderBudget(renderer,profile);budget.resize(390,844);
  assert.equal(budget.pixelRatio,2.25);assert.equal(profile.maxPixels,2500000);
  assert.equal(profile.minPixelRatio,1.5);assertBudget(renderer,profile);
  const newPixels=renderer.width*renderer.height*renderer.ratio**2;
  const oldPixels=390*844*1.25**2;
  assert.ok(newPixels/oldPixels>3,'the default must actually improve the old phone raster budget');
  for(const pixelRatio of [1,1.25]){
    const lowProfile=deviceProfile({width:390,pixelRatio,coarse:true});
    const lowRenderer=recordingRenderer(),lowBudget=createRenderBudget(lowRenderer,lowProfile);
    lowBudget.resize(390,844);drive(lowBudget,0,120,100,90);
    assert.ok(lowBudget.pixelRatio<=pixelRatio,'do not force a ratio above the physical display');
    assert.ok(lowBudget.pixelRatio>=Math.min(pixelRatio,lowProfile.minPixelRatio));
    assertBudget(lowRenderer,lowProfile);
  }
});

test('brief startup and later stalls do not make a clear phone frame blurry',()=>{
  const profile=deviceProfile({width:390,pixelRatio:3}),renderer=recordingRenderer(),budget=createRenderBudget(renderer,profile);
  budget.resize(390,844);const initial=budget.pixelRatio;
  let time=drive(budget,0,2,150,120); // Initial asset/shader work is not sustained overload.
  assert.equal(budget.pixelRatio,initial);
  time=drive(budget,time,10,1000/30,4);
  assert.equal(budget.pixelRatio,initial);
  time=drive(budget,time,1,100,80);
  drive(budget,time,8,1000/30,4);
  assert.equal(budget.pixelRatio,initial,'a short stall followed by normal frames must not reduce resolution');
});

test('sustained overload reduces resolution only down to the readable phone floor and later recovers',()=>{
  const profile=deviceProfile({width:390,pixelRatio:3}),renderer=recordingRenderer(),budget=createRenderBudget(renderer,profile);
  budget.resize(390,844);const initial=budget.pixelRatio;
  let time=drive(budget,0,120,100,90);
  assert.ok(budget.pixelRatio<initial,'sustained expensive frames should lower resolution');
  assert.ok(budget.pixelRatio>=1.5-1e-10,'the phone must not fall back to sub-CSS-pixel rendering');
  assert.ok(budget.pixelRatio<=1.53,'long overload should reach the bounded quality floor');
  assertBudget(renderer,profile);
  const reduced=budget.pixelRatio;
  drive(budget,time,180,1000/30,4);
  assert.ok(budget.pixelRatio>reduced+.1,'stable inexpensive frames should recover lost detail');
  assert.ok(budget.pixelRatio<=initial+1e-10);assertBudget(renderer,profile);
});

test('resize restores available sharpness instead of retaining a large-viewport pixel cap',()=>{
  const profile=deviceProfile({width:390,pixelRatio:3,coarse:true}),renderer=recordingRenderer(),budget=createRenderBudget(renderer,profile);
  budget.resize(390,844);const initial=budget.pixelRatio;
  budget.resize(3840,2160);assert.ok(budget.pixelRatio<1);assertBudget(renderer,profile);
  budget.resize(844,390);assert.equal(budget.pixelRatio,initial,'returning to phone dimensions restores its backing resolution');
  drive(budget,0,120,100,90);const reduced=budget.pixelRatio;
  budget.resize(3840,2160);assertBudget(renderer,profile);
  budget.resize(390,844);
  assert.ok(Math.abs(budget.pixelRatio-reduced)<1e-8,'resize should preserve learned quality rather than silently pinning an absolute low DPR');
  assertBudget(renderer,profile);
});

test('Canvas keeps its sharper bounded ratio even when the CPU compatibility renderer is slow',()=>{
  const profile=deviceProfile({width:390,pixelRatio:3,coarse:true,canvas:true});
  const renderer=recordingRenderer(),budget=createRenderBudget(renderer,profile);budget.resize(390,844);
  assert.equal(budget.pixelRatio,1.5);assert.equal(profile.maxPixels,1050000);
  const initial=budget.pixelRatio;drive(budget,0,120,100,90);
  assert.equal(budget.pixelRatio,initial,'pixel lowering must not chase Canvas polygon CPU cost');
  assertBudget(renderer,profile);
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
