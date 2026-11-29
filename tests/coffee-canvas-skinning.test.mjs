import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {CanvasRenderer} from '../games/coffee-ritual/canvas-renderer.js';

function setup(){
  const previousDocument=globalThis.document,previousPerformance=globalThis.performance;
  let now=0;const context=new Proxy({}, {get:(target,key)=>target[key]??(()=>{})});
  globalThis.document={createElement:()=>({style:{},width:1,height:1,setAttribute(){},getContext:()=>context})};
  globalThis.performance={now:()=>now};
  const renderer=new CanvasRenderer(T);renderer.setQuality('low');renderer.setSize(480,640);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(55,480/640,.1,100);camera.position.set(0,0,12);camera.lookAt(0,0,0);
  return {renderer,scene,camera,draw(){now+=50;renderer.render(scene,camera);return renderer._faces;},
    restore(){renderer.dispose();globalThis.document=previousDocument;globalThis.performance=previousPerformance;}};
}
function tube(){
  const geometry=new T.CylinderGeometry(.3,.3,4,12,10);
  const indices=[],weights=[],colors=[];
  for(let i=0;i<geometry.attributes.position.count;i++){
    const y=geometry.attributes.position.getY(i),upper=T.MathUtils.clamp((y+.6)/1.2,0,1);
    indices.push(0,1,0,0);weights.push(1-upper,upper,0,0);colors.push(upper,.2,1-upper);
  }
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  return geometry;
}
function rig(geometry,parent){
  const material=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,side:T.DoubleSide});
  const mesh=new T.SkinnedMesh(geometry,material),lower=new T.Bone(),upper=new T.Bone();
  lower.position.y=-2;upper.position.y=2;lower.add(upper);mesh.add(lower);parent.add(mesh);
  parent.updateMatrixWorld(true);mesh.bind(new T.Skeleton([lower,upper]));
  return {mesh,lower,upper};
}
function assertPositionsMatch(mesh,entry){
  const expected=new T.Vector3(),actual=new T.Vector3();
  for(let i=0;i<entry.count;i++){
    mesh.getVertexPosition(i,expected);actual.fromArray(entry.positions,i*3);
    assert.ok(actual.distanceTo(expected)<2e-5,`deformed vertex ${i} matches Three.js skinning`);
  }
}

test('Canvas projects actual skeleton poses with nonidentity bind and parent transforms',()=>{
  const e=setup();
  try{
    const parent=new T.Group();parent.position.set(.7,-.3,-.5);parent.rotation.y=.3;parent.scale.set(1.2,.9,1.1);e.scene.add(parent);
    const geometry=tube(),source=geometry.attributes.position.array.slice(),{mesh,upper}=rig(geometry,parent);
    upper.rotation.z=.85;upper.rotation.x=.2;parent.position.x=-.4;parent.rotation.y=-.2;
    e.draw();const entry=e.renderer._skinCache.get(mesh);
    assert.ok(entry&&e.renderer.info.render.triangles>0);assertPositionsMatch(mesh,entry);
    assert.deepEqual(geometry.attributes.position.array,source,'the bind geometry stays reusable');
    const matrix=new T.Matrix4(),normal=new T.Vector3(),expected=new T.Vector3(),n=geometry.attributes.normal;
    matrix.multiplyMatrices(mesh.bindMatrixInverse,new T.Matrix4().multiplyMatrices(upper.matrixWorld,mesh.skeleton.boneInverses[1])).multiply(mesh.bindMatrix);
    for(let i=0;i<entry.count;i++){
      normal.fromArray(entry.normals,i*3);assert.ok(Math.abs(normal.length()-1)<1e-6);
      if(geometry.attributes.skinWeight.getY(i)===1){
        expected.fromBufferAttribute(n,i).transformDirection(matrix);
        assert.ok(normal.distanceTo(expected)<1e-6,'the fully weighted surface normal follows its bone');
      }
    }
  }finally{e.restore();}
});

test('shared bind geometry keeps independent poses and reuses per-instance buffers across frames and quality changes',()=>{
  const e=setup();
  try{
    const geometry=tube(),a=rig(geometry,e.scene),b=rig(geometry,e.scene);
    a.mesh.position.x=-1.3;b.mesh.position.x=1.3;a.upper.rotation.z=.7;b.upper.rotation.z=-.7;
    e.draw();const first=e.renderer._skinCache.get(a.mesh),second=e.renderer._skinCache.get(b.mesh);
    assert.notEqual(first.positions,second.positions);assert.notDeepEqual(first.positions,second.positions);
    assertPositionsMatch(a.mesh,first);assertPositionsMatch(b.mesh,second);
    const buffers={positions:first.positions,normals:first.normals,projected:first.projected,clip:first.clip,matrices:first.matrices};
    for(let i=0;i<25;i++){a.upper.rotation.z=.5+i*.01;e.draw();}
    for(const key of Object.keys(buffers))assert.equal(first[key],buffers[key],`${key} is reused during animation`);
    for(const quality of ['high','medium','low']){
      e.renderer.setQuality(quality);e.draw();assert.equal(e.renderer._skinCache.get(a.mesh),first);
      for(const key of Object.keys(buffers))assert.equal(first[key],buffers[key]);
      assertPositionsMatch(a.mesh,first);assert.equal(a.mesh.geometry,geometry);assert.equal(b.mesh.geometry,geometry);
    }
    // CylinderGeometry duplicates its UV seam positions. Equal positions and
    // weights must deform identically, otherwise even a welded body would tear.
    const seam=new Map(),p=geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>x.toFixed(5)).join(',');
      if(seam.has(key)){
        const j=seam.get(key);for(let axis=0;axis<3;axis++)assert.ok(Math.abs(first.positions[i*3+axis]-first.positions[j*3+axis])<1e-6);
      }else seam.set(key,i);
    }
  }finally{e.restore();}
});

test('frustum culling uses the deformed body, including a limb moved into view from outside its bind bounds',()=>{
  const e=setup();
  try{
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute([49,-.4,0,51,-.4,0,50,.4,0],3));
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(Array(12).fill(0),4));
    geometry.setAttribute('skinWeight',new T.Float32BufferAttribute([1,0,0,0,1,0,0,0,1,0,0,0],4));geometry.computeVertexNormals();geometry.computeBoundingSphere();
    const mesh=new T.SkinnedMesh(geometry,new T.MeshBasicMaterial({side:T.DoubleSide})),bone=new T.Bone();mesh.add(bone);e.scene.add(mesh);mesh.bind(new T.Skeleton([bone]));
    bone.position.x=-50;const faces=e.draw();assert.equal(faces.length,1,'the visibly deformed triangle must not be culled by the original far-away geometry');
    assert.ok(faces[0].x0<240&&faces[0].x1>240);
    bone.position.x=50;assert.equal(e.draw().length,0,'an entirely offscreen pose is still culled');
  }finally{e.restore();}
});

test('vertex colors tint both normal and near-clipped faces and track explicit color updates',()=>{
  const e=setup();
  try{
    e.camera.position.set(0,0,0);e.camera.lookAt(0,0,-1);
    const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute([-.4,-.3,-1,.4,-.3,-1,0,.4,.25],3));
    geometry.setAttribute('color',new T.Float32BufferAttribute([1,0,0,1,0,0,1,0,0],3));geometry.computeVertexNormals();
    const material=new T.MeshBasicMaterial({color:0xffffff,vertexColors:true,side:T.DoubleSide}),mesh=new T.Mesh(geometry,material);e.scene.add(mesh);
    let faces=e.draw();assert.equal(faces.length,2);assert.ok(faces.every(face=>face.color===0xff0000));
    const colors=geometry.attributes.color;for(let i=0;i<3;i++)colors.setXYZ(i,0,1,0);colors.needsUpdate=true;
    faces=e.draw();assert.ok(faces.every(face=>face.color===0x00ff00),'colors refresh without changing positions');
    geometry.attributes.position.setZ(2,-1);geometry.attributes.position.needsUpdate=true;geometry.computeBoundingSphere();
    faces=e.draw();assert.equal(faces.length,1);assert.equal(faces[0].color,0x00ff00);
    material.vertexColors=false;assert.equal(e.draw()[0].color,0xffffff,'ordinary material shading remains available');
  }finally{e.restore();}
});
