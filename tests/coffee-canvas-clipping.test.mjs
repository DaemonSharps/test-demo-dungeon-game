import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {CanvasRenderer} from '../games/coffee-ritual/canvas-renderer.js';
import {createCafeCameraController} from '../games/coffee-ritual/cafe-camera.js';
import {createCafeRoom} from '../games/coffee-ritual/cafe-room.js';
import {createStreet} from '../games/coffee-ritual/street.js';

function setup(fillPoints=[]){
  const previousDocument=globalThis.document,previousPerformance=globalThis.performance;
  let now=0;
  const fills=[];let paths=[],path=[];
  const noop=()=>{};
  const context=new Proxy({
    measureText:text=>({width:String(text).length*14}),
    createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),
    beginPath(){paths=[];path=[];},moveTo(x,y){path=[x,y];},lineTo(x,y){path.push(x,y);},
    closePath(){if(fillPoints.length&&path.length===6)paths.push(path);path=[];},
    fill(){if(fillPoints.length)fills.push({color:this.fillStyle,winding:fillPoints.map(([x,y])=>{
      let winding=0;
      for(const p of paths){const f={x0:p[0],y0:p[1],x1:p[2],y1:p[3],x2:p[4],y2:p[5]};
        if(contains(f,x,y))winding+=Math.sign((p[2]-p[0])*(p[5]-p[1])-(p[3]-p[1])*(p[4]-p[0]));}
      return winding;
    })});}
  }, {get:(target,key)=>target[key]??noop});
  globalThis.document={createElement:()=>({style:{},width:1,height:1,setAttribute(){},getContext:()=>context})};
  globalThis.performance={now:()=>now};
  const renderer=new CanvasRenderer(T);renderer.setQuality('low');renderer.setSize(390,844);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,390/844,.1,100);
  camera.lookAt(0,0,-1);
  return {renderer,scene,camera,fills,draw(){now+=50;renderer.render(scene,camera);return renderer._faces;},
    restore(){renderer.dispose();globalThis.document=previousDocument;globalThis.performance=previousPerformance;}};
}
function triangle(positions,{side=T.FrontSide,textured=false,normals=true}={}){
  const geometry=textured?new T.PlaneGeometry():new T.BufferGeometry();
  geometry.setIndex([0,1,2]);geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.5,1],2));
  if(normals)geometry.computeVertexNormals();else geometry.deleteAttribute('normal');
  const material=new T.MeshStandardMaterial({color:0x82796d,side});
  if(textured){material.map=new T.CanvasTexture({width:64,height:32});material.map.flipY=true;}
  const mesh=new T.Mesh(geometry,material);mesh.renderOrder=-2860;return mesh;
}
function finiteFace(face){
  for(const key of ['x0','y0','x1','y1','x2','y2','z','color','alpha','order'])assert.ok(Number.isFinite(face[key]),`${key} must remain finite`);
  assert.ok(face.z>=-1-1e-8&&face.z<=1+1e-8);
}
function contains(face,x,y){
  const cross=(ax,ay,bx,by)=>(bx-ax)*(y-ay)-(by-ay)*(x-ax);
  const a=cross(face.x0,face.y0,face.x1,face.y1),b=cross(face.x1,face.y1,face.x2,face.y2),c=cross(face.x2,face.y2,face.x0,face.y0);
  return (a>=0&&b>=0&&c>=0)||(a<=0&&b<=0&&c<=0);
}

test('a triangle crossing the eye plane is clipped into visible faces instead of disappearing',()=>{
  const e=setup();
  try{
    e.scene.add(triangle([-.4,-.3,-1,.4,-.3,-1,0,.4,.25],{normals:false}));
    const faces=e.draw();assert.equal(faces.length,2);
    for(const face of faces){finiteFace(face);assert.equal(face.order,-2860);}
    assert.ok(faces.some(face=>contains(face,195,422)),'the center of the surviving surface stays covered');
    const pool=e.renderer._pool.slice(),input=e.renderer._clipInput,output=e.renderer._clipOutput;
    for(let i=0;i<10;i++)e.draw();
    assert.equal(e.renderer._clipInput,input);assert.equal(e.renderer._clipOutput,output);
    assert.equal(e.renderer._pool.length,pool.length);
    for(let i=0;i<pool.length;i++)assert.equal(e.renderer._pool[i],pool[i]);
  }finally{e.restore();}
});

test('clipping uses the near plane, preserves face winding, and rejects fully hidden triangles',()=>{
  const e=setup();
  try{
    const mesh=triangle([-.4,-.3,-1,.4,-.3,-1,0,.4,-.05]);e.scene.add(mesh);
    let faces=e.draw();assert.equal(faces.length,2,'a vertex in front of the eye but before the near plane still needs clipping');
    for(const face of faces)finiteFace(face);
    mesh.material.side=T.BackSide;assert.equal(e.draw().length,0,'clipping does not reverse the original winding');
    mesh.material.side=T.DoubleSide;assert.equal(e.draw().length,2);
    mesh.geometry.attributes.position.setXYZ(0,-.4,-.3,-.05);mesh.geometry.attributes.position.setXYZ(1,.4,-.3,.25);mesh.geometry.attributes.position.needsUpdate=true;
    mesh.geometry.computeBoundingSphere();assert.equal(e.draw().length,0,'all vertices before the near plane are hidden');
  }finally{e.restore();}
});

test('texture coordinates are interpolated at clipped edges and stay finite',()=>{
  const e=setup();
  try{
    const mesh=triangle([-.4,-.3,-1,.4,-.3,-1,0,.4,.25],{textured:true});e.scene.add(mesh);
    const faces=e.draw();assert.equal(faces.length,2);
    const textureCoordinates=[];
    for(const face of faces){
      finiteFace(face);assert.equal(face.image,mesh.material.map.image);
      for(let i=0;i<3;i++){
        const u=face[`s${i}`]/64,v=1-face[`t${i}`]/32;
        assert.ok(Number.isFinite(u)&&Number.isFinite(v));assert.ok(u>=0&&u<=1&&v>=0&&v<=1);
        textureCoordinates.push([u,v]);
      }
    }
    // Edges from z=-1 to z=.25 meet near z=-.1 at t=.9/1.25=.72.
    assert.ok(textureCoordinates.some(([u,v])=>Math.abs(u-.36)<1e-7&&Math.abs(v-.72)<1e-7));
    assert.ok(textureCoordinates.some(([u,v])=>Math.abs(u-.64)<1e-7&&Math.abs(v-.72)<1e-7));
  }finally{e.restore();}
});

test('the room-sized ceiling remains closed above the constrained portrait camera',()=>{
  const e=setup();
  try{
    const ceiling=new T.Mesh(new T.BoxGeometry(30.7,.26,31.2),new T.MeshStandardMaterial({color:0xddd7ce,side:T.DoubleSide}));
    ceiling.position.set(0,9.13,-4.78);ceiling.renderOrder=-2860;e.scene.add(ceiling);
    const controller=createCafeCameraController(T,e.camera);
    controller.update({x:-.8,yaw:.1,pitch:.39,zoom:1.5},390,844);
    const faces=e.draw();assert.ok(faces.length>0);
    assert.ok(faces.some(face=>contains(face,195,5)),'the real ceiling covers the top-center view instead of exposing the sky');
    const entry=e.renderer._geometry(ceiling.geometry),p=entry.projected;
    assert.ok(Array.from(p).some((v,i)=>i%4===3&&v<0),'this ceiling actually crosses the camera eye plane');
    for(const face of faces)finiteFace(face);
  }finally{e.restore();}
});

test('real cafe ceiling fill cannot cancel itself and expose the street at the minimum camera pitch',()=>{
  const points=[[700,20],[450,20],[681,5],[900,80]],e=setup(points);
  try{
    const cafe=createCafeRoom(T,{canvas:true}),street=createStreet(T,{compact:true,canvas:true});
    e.scene.add(street.root,cafe.root);e.renderer.setSize(1363,936);
    createCafeCameraController(T,e.camera,cafe.roomBounds).update({x:0,yaw:.18,pitch:.18,zoom:1},1363,936);
    e.scene.updateMatrixWorld(true);
    const ray=new T.Raycaster();
    for(const [x,y] of points){
      ray.setFromCamera(new T.Vector2(x/1363*2-1,1-y/936*2),e.camera);
      assert.ok(ray.intersectObject(cafe.ceiling).length,'each regression pixel physically faces the ceiling');
    }
    // Capture the actual Canvas fill, not only triangle coverage: overlapping
    // front/back roof faces previously canceled in one nonzero-winding batch.
    e.fills.length=0;const faces=e.draw();
    const color='#'+e.renderer._shade(cafe.ceiling.material,0,-1,0,false).toString(16).padStart(6,'0');
    for(let i=0;i<points.length;i++){
      assert.ok(e.fills.some(fill=>fill.color===color&&fill.winding[i]!==0),`ceiling fill must cover ${points[i]}`);
    }
    const lastStreet=Math.max(...faces.map((face,index)=>face.order<=-4000?index:-1));
    const firstCeiling=faces.findIndex(face=>face.order===cafe.ceiling.renderOrder);
    assert.ok(lastStreet>=0&&firstCeiling>lastStreet,'the enclosure is painted after every outside face');
    assert.ok(faces.filter(face=>face.order===cafe.ceiling.renderOrder).length>=2);
  }finally{e.restore();}
});
