import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {CanvasRenderer} from '../games/coffee-ritual/canvas-renderer.js';

function environment({secondContext='ok',firstContext='ok'}={}) {
  const canvases=[];let now=0;
  const previousDocument=globalThis.document,previousPerformance=globalThis.performance;
  globalThis.performance={now:()=>now};
  globalThis.document={createElement(tag){
    assert.equal(tag,'canvas');
    const calls=[],state={width:1,height:1,writes:0};
    const context=new Proxy({calls},{get(target,key){
      if(key in target)return target[key];
      return (...args)=>{calls.push({name:key,args});};
    }});
    const index=canvases.length;
    const canvas={style:{},state,context,setAttribute(){},
      get width(){return state.width;},set width(value){state.width=value;state.writes++;},
      get height(){return state.height;},set height(value){state.height=value;state.writes++;},
      getContext(kind){
        assert.equal(kind,'2d');
        const result=index===0?firstContext:secondContext;
        if(result==='throw')throw new Error('Canvas surface unavailable');
        return result==='null'?null:context;
      }
    };
    canvases.push(canvas);return canvas;
  }};
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,2,.1,30);
  camera.position.z=4;
  scene.add(new T.Mesh(new T.PlaneGeometry(2,1),new T.MeshBasicMaterial({color:0xdeadbb})));
  return {canvases,scene,camera,
    frame(renderer,dt=50){now+=dt;renderer.render(scene,camera);},
    restore(){globalThis.document=previousDocument;globalThis.performance=previousPerformance;}
  };
}

test('medium Canvas quality supersamples paths and presents one filtered image on the original input canvas',()=>{
  const e=environment();
  try {
    const renderer=new CanvasRenderer(T),visible=renderer.domElement;
    renderer.setSize(200,100);
    assert.equal(renderer.quality,'medium');assert.equal(renderer.supersamplingRatio,1.35);
    assert.equal(e.canvases.length,2);
    const source=e.canvases[1];
    assert.deepEqual([source.width,source.height],[270,135]);
    assert.deepEqual([visible.width,visible.height],[200,100]);
    e.frame(renderer);
    const copies=visible.context.calls.filter(call=>call.name==='drawImage');
    assert.equal(copies.length,1);
    assert.deepEqual(copies[0].args,[source,0,0,270,135,0,0,200,100]);
    assert.equal(visible.context.imageSmoothingEnabled,true);
    assert.equal(visible.context.imageSmoothingQuality,'high');
    assert.ok(source.context.calls.some(call=>call.name==='fill'),'triangle paths must be drawn into the larger source');
    assert.equal(visible.context.calls.some(call=>call.name==='fill'),false,'the source must be filtered instead of redrawing sharp paths over it');
    const writes=e.canvases.map(canvas=>canvas.state.writes);
    e.frame(renderer);e.frame(renderer);
    assert.equal(e.canvases.length,2,'frames reuse the same two surfaces');
    assert.deepEqual(e.canvases.map(canvas=>canvas.state.writes),writes,'frames do not reallocate backing stores');
    assert.equal(renderer.domElement,visible,'pointer listeners keep their original target');
    assert.equal(visible.context.calls.filter(call=>call.name==='drawImage').length,3);
    renderer.dispose();assert.deepEqual([source.width,source.height],[1,1]);
  } finally {e.restore();}
});

test('direct Canvas paints every frame requested by the shared scheduler',()=>{
  const e=environment();
  try {
    const renderer=new CanvasRenderer(T);
    renderer.setQuality('low');renderer.setSize(200,100);
    for(let i=0;i<60;i++)e.frame(renderer,1000/60);
    assert.equal(renderer.domElement.context.calls.filter(call=>call.name==='clearRect').length,60);
  } finally {e.restore();}
});

test('manual Low, Medium and High change supersampling immediately without changing input coordinates',()=>{
  const e=environment();
  try {
    const renderer=new CanvasRenderer(T),visible=renderer.domElement;
    renderer.setPixelRatio(2);renderer.setSize(200,100);
    for(const [quality,expected] of [['low',1],['medium',1.35],['high',1.5]]) {
      renderer.setQuality(quality);
      assert.equal(renderer.quality,quality);assert.equal(renderer.supersamplingRatio,expected);
      assert.equal(renderer.domElement,visible);
      assert.deepEqual([visible.width,visible.height],[400,200]);
      assert.deepEqual([visible.style.width,visible.style.height],['200px','100px']);
      visible.context.calls.length=0;e.frame(renderer);
      assert.equal(visible.context.calls.filter(call=>call.name==='drawImage').length,quality==='low'?0:1);
      if(quality==='low')assert.ok(visible.context.calls.some(call=>call.name==='fill'),'Low keeps the direct Canvas path');
    }
    renderer.setQuality('invalid');assert.equal(renderer.quality,'medium');
    renderer.setPixelRatio(4);renderer.setSize(100,100);
    assert.deepEqual([visible.width,visible.height],[300,300],'the renderer accepts the external High budget up to DPR3');
  } finally {e.restore();}
});

test('manual geometry detail preserves scene and raycast objects, fits their bounds, and disposes only cached copies',()=>{
  const e=environment();
  try {
    const renderer=new CanvasRenderer(T);
    const shape=new T.Shape();shape.absarc(0,0,1,0,Math.PI*2,false);
    const curve=new T.CatmullRomCurve3([new T.Vector3(-1,0,0),new T.Vector3(0,1,.2),new T.Vector3(1,0,1)]);
    const originals=[
      new T.CylinderGeometry(.8,1,2,64,1,true,.2,Math.PI*1.5),
      new T.LatheGeometry([new T.Vector2(.3,-1),new T.Vector2(1,0),new T.Vector2(.6,1)],64,.1,Math.PI*1.7),
      new T.TorusGeometry(1,.2,16,96,Math.PI*1.8),
      new T.TubeGeometry(curve,96,.1,16,false),
      new T.ExtrudeGeometry(shape,{depth:.14,bevelSize:.025,bevelThickness:.04,bevelSegments:6,curveSegments:16})
    ];
    for(const geometry of originals){geometry.translate(1,2,3);geometry.computeBoundingBox();}
    const mesh=new T.Mesh(originals[0],new T.MeshBasicMaterial({side:T.DoubleSide}));
    mesh.updateMatrixWorld(true);
    const ray=new T.Raycaster(new T.Vector3(1,2,8),new T.Vector3(0,0,-1));
    const before=ray.intersectObject(mesh)[0];assert.ok(before);
    let sourceDisposals=0;for(const source of originals)source.addEventListener('dispose',()=>sourceDisposals++);
    let priorCopies=[],priorDisposals=[],priorOriginalEntry=null;
    for(const [quality,radial,torus,tube,extrude] of [
      ['low',24,[6,32],[6,20],[3,1]],
      ['medium',32,[8,40],[8,28],[4,2]],
      ['high',48,[10,64],[10,48],[6,3]],
      ['low',24,[6,32],[6,20],[3,1]]
    ]){
      renderer.setQuality(quality);
      assert.ok(priorDisposals.every(count=>count===1),'each retired copy is disposed exactly once on a quality change');
      const originalEntry=renderer._geometry(originals[0]);
      assert.notEqual(originalEntry,priorOriginalEntry,'quality changes also release projected/source-buffer caches');
      priorOriginalEntry=originalEntry;
      const copies=originals.map(source=>renderer._detail(source));
      assert.equal(copies[0].parameters.radialSegments,radial);assert.equal(copies[1].parameters.segments,radial);
      assert.deepEqual([copies[2].parameters.radialSegments,copies[2].parameters.tubularSegments],torus);
      assert.deepEqual([copies[3].parameters.radialSegments,copies[3].parameters.tubularSegments],tube);
      assert.deepEqual([copies[4].parameters.options.curveSegments,copies[4].parameters.options.bevelSegments],extrude);
      assert.equal(copies[0].parameters.openEnded,true);
      assert.equal(copies[0].parameters.thetaStart,.2);assert.equal(copies[0].parameters.thetaLength,Math.PI*1.5);
      assert.equal(copies[1].parameters.phiStart,.1);assert.equal(copies[1].parameters.phiLength,Math.PI*1.7);
      assert.equal(copies[3].parameters.closed,false);
      for(let i=0;i<copies.length;i++){
        assert.notEqual(copies[i],originals[i]);assert.notEqual(copies[i],priorCopies[i]);
        assert.equal(renderer._detail(originals[i]),copies[i],'each quality creates a copy once');
        copies[i].computeBoundingBox();
        for(const corner of ['min','max'])for(const axis of ['x','y','z'])
          assert.ok(Math.abs(copies[i].boundingBox[corner][axis]-originals[i].boundingBox[corner][axis])<1e-6,
            `${quality} ${copies[i].type} must preserve ${corner}.${axis}`);
      }
      const geometryEntry=renderer._geometry(copies[0]);
      renderer.setQuality(quality);
      assert.equal(renderer._detail(originals[0]),copies[0],'reselecting the same quality keeps cached geometry');
      assert.equal(renderer._geometry(copies[0]),geometryEntry,'reselecting the same quality keeps projected buffers');
      assert.equal(mesh.geometry,originals[0]);
      assert.ok(ray.intersectObject(mesh)[0].point.distanceTo(before.point)<1e-12,'visual detail must not change hit testing');
      priorCopies=copies;priorDisposals=copies.map(()=>0);
      const counts=priorDisposals;
      copies.forEach((copy,index)=>copy.addEventListener('dispose',()=>counts[index]++));
    }
    renderer.dispose();assert.ok(priorDisposals.every(count=>count===1));
    assert.equal(sourceDisposals,0,'scene-owned original geometries are never disposed by the renderer');
  } finally {e.restore();}
});

test('supersampling remains within each manual source budget and never enlarges a lower-resolution source',()=>{
  const e=environment();
  try {
    const renderer=new CanvasRenderer(T);
    for(const [quality,width,height,ratio,maxPixels] of [
      ['low',390,844,1,1200000],
      ['medium',390,844,1.5,2400000],
      ['high',390,844,2.5,6000000],
      ['medium',2000,1200,Math.sqrt(1500000/(2000*1200)),2400000],
      ['high',2000,1200,Math.sqrt(3000000/(2000*1200)),6000000]
    ]) {
      renderer.setPixelRatio(ratio);renderer.setQuality(quality);renderer.setSize(width,height);
      const source=e.canvases[1],output=renderer.domElement;
      assert.ok(source.width*source.height<=maxPixels,`${quality} source exceeds its fixed pixel budget`);
      assert.ok(renderer.supersamplingRatio>=1);
      if(renderer.supersamplingRatio>1){
        assert.ok(source.width>=output.width&&source.height>=output.height,'source must not be enlarged during presentation');
      }
    }
    renderer.setPixelRatio(3);renderer.setQuality('medium');renderer.setSize(2000,1200);
    assert.equal(renderer.supersamplingRatio,1,'an oversized external output falls back to direct drawing instead of upscaling a capped source');
    e.frame(renderer);
    assert.equal(renderer.domElement.context.calls.some(call=>call.name==='drawImage'),false);
  } finally {e.restore();}
});

test('a refused supersampling surface keeps direct Canvas rendering available',()=>{
  for(const secondContext of ['null','throw']){
    const e=environment({secondContext});
    try {
      const renderer=new CanvasRenderer(T);
      renderer.setPixelRatio(2);renderer.setSize(200,100);renderer.setQuality('high');
      assert.equal(renderer.supersamplingRatio,1);
      assert.doesNotThrow(()=>e.frame(renderer));
      assert.ok(renderer.context.calls.some(call=>call.name==='fill'));
      assert.equal(renderer.context.calls.some(call=>call.name==='drawImage'),false);
      assert.deepEqual([renderer.domElement.width,renderer.domElement.height],[400,200]);
      renderer.dispose();
    } finally {e.restore();}
  }
  const e=environment({firstContext:'null'});
  try {
    const renderer=new CanvasRenderer(T);renderer.setQuality('high');renderer.setSize(200,100);
    assert.equal(e.canvases.length,1);assert.equal(renderer.supersamplingRatio,1);
    assert.doesNotThrow(()=>e.frame(renderer));renderer.dispose();
  } finally {e.restore();}
});
