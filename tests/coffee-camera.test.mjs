import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {createCafeCameraController,createFacadeVisibility} from '../games/coffee-ritual/cafe-camera.js';

test('outdoor culling keeps both openings and boxes crossing a pane edge visible',()=>{
  const view=createFacadeVisibility(T,-5,[[-3,-1,0,3],[1,2,-1,3]]);
  const center=new T.Vector3(),size=new T.Vector3(.3,.3,.3);
  view.setEye(new T.Vector3(0,1,0));
  assert.equal(view.intersects(center.set(0,1,-10),size),false);
  assert.equal(view.intersects(center.set(-4,1,-10),size),true);
  assert.equal(view.intersects(center.set(3,1,-10),size),true);
  assert.equal(view.intersects(center.set(-1.86,1,-10),size),true);
  assert.equal(view.intersects(center.set(0,1,-5.2),size),true);
  view.setEye(new T.Vector3(2,1,0));
  assert.equal(view.intersects(center.set(0,1,-10),size),true);
});

test('camera remains below the ceiling and inside all walls through portrait, zoom and pan extremes',()=>{
  const camera=new T.PerspectiveCamera(43,1,.1,180);
  const controller=createCafeCameraController(T,camera);
  for(const [width,height] of [[390,844],[320,1024],[844,390],[1363,936],[3840,1080]]){
    for(const zoom of [.7,1,1.5,2.5])for(const pitch of [.2,.39,.72])for(const x of [-4,0,4])for(const yaw of [-.65,.1,.65]){
      controller.update({x,yaw,pitch,zoom},width,height);
      const p=camera.position,b=controller.bounds;
      assert.ok(p.x>=b.minX&&p.x<=b.maxX);
      assert.ok(p.y>=b.minY&&p.y<=8.25);
      assert.ok(p.z>=b.minZ&&p.z<=9.9);
      assert.ok(camera.fov>=43&&camera.fov<=80);
      assert.equal(camera.aspect,width/height);
      assert.ok(camera.matrixWorld.elements.every(Number.isFinite));
      assert.ok(camera.projectionMatrix.elements.every(Number.isFinite));
      const focus=new T.Vector3(x,.75,-.7).project(camera);
      assert.ok(Math.abs(focus.x)<1e-10&&Math.abs(focus.y)<1e-10,'the worktop focus remains centered for picking');
    }
  }
});

test('wall-constrained lens preserves default worktop framing without accumulating FOV drift',()=>{
  const camera=new T.PerspectiveCamera(43,1,.1,180),controller=createCafeCameraController(T,camera);
  for(const [width,height,zoom] of [[1363,936,1],[390,844,1.5]]){
    const orbit={x:width<750?-.8:0,yaw:.1,pitch:.39,zoom};
    const aspect=width/height,tangent=Math.tan(T.MathUtils.degToRad(43/2));
    const previousDistance=Math.max(16,13.3/(2*tangent*aspect))/zoom;
    controller.update(orbit,width,height);
    const distance=camera.position.distanceTo(new T.Vector3(orbit.x,.75,-.7));
    const visibleHalfHeight=distance*Math.tan(T.MathUtils.degToRad(camera.fov/2));
    assert.ok(Math.abs(visibleHalfHeight-previousDistance*tangent)<1e-10);
    const firstPosition=camera.position.clone(),firstFov=camera.fov;
    for(let i=0;i<100;i++)controller.update(orbit,width,height);
    assert.equal(camera.fov,firstFov);assert.ok(camera.position.equals(firstPosition));
  }
});

test('zoom remains monotonic inside the enclosure and invalid controls cannot poison the camera',()=>{
  const camera=new T.PerspectiveCamera(43,1,.1,180),controller=createCafeCameraController(T,camera);
  let previousSize=Infinity;
  for(const zoom of [.7,1,1.5,2,2.5]){
    controller.update({x:0,yaw:.1,pitch:.39,zoom},390,844);
    const distance=camera.position.distanceTo(new T.Vector3(0,.75,-.7));
    const view=distance*Math.tan(T.MathUtils.degToRad(camera.fov/2));
    assert.ok(view<=previousSize+1e-10);previousSize=view;
  }
  controller.update({x:NaN,yaw:Infinity,pitch:NaN,zoom:-Infinity},NaN,0);
  assert.ok(camera.position.toArray().every(Number.isFinite));
  assert.ok(camera.projectionMatrix.elements.every(Number.isFinite));
  assert.ok(camera.position.y<=8.25&&camera.position.z<=9.9);
});

test('the in-scene menu close-up fits the original frame through live viewport changes',()=>{
  const menu=new T.Mesh(new T.BoxGeometry(5.65,7,.17));menu.position.set(2,2.2,-19.88);
  const camera=new T.PerspectiveCamera(43,1,.1,180),controller=createCafeCameraController(T,camera,undefined,menu);
  const orbit={x:1.5,yaw:.1,pitch:.39,zoom:1.3};
  for(const [width,height] of [[360,720],[568,300],[800,600],[1707,825]]){
    controller.update(orbit,width,height);
    const before=camera.position.clone(),lens=camera.fov;
    controller.update(orbit,width,height,1);
    assert.ok(camera.position.z<before.z);
    for(const x of [-2.825,2.825])for(const y of [-3.5,3.5]){
      const corner=menu.localToWorld(new T.Vector3(x,y,.085)).project(camera);
      assert.ok(Math.abs(corner.x)<=.881&&Math.abs(corner.y)<=.881);
    }
    controller.update(orbit,width,height,0);
    assert.ok(camera.position.equals(before));assert.equal(camera.fov,lens);
  }
  assert.deepEqual(menu.position.toArray(),[2,2.2,-19.88]);
});
