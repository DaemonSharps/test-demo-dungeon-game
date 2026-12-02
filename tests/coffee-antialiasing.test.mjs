import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {createSceneAntialiasing} from '../games/coffee-ritual/antialiasing.js';

function fakeRenderer({hdr=true,halfFloat=false,width=780,height=1688,colorSamples=[4,2],depthSamples=[4,2],maxSamples=4,antialias=false,queryThrows=false}={}) {
  const gl={RENDERBUFFER:0x8d41,RGBA16F:0x881a,DEPTH_COMPONENT24:0x81a6,SAMPLES:0x80a9,
    getInternalformatParameter(target,format,parameter){
      assert.equal(target,this.RENDERBUFFER);assert.equal(parameter,this.SAMPLES);
      if(queryThrows)throw new Error('sample query unavailable');
      return new Int32Array(format===this.RGBA16F?colorSamples:depthSamples);
    }};
  return {
    width,height,target:null,autoClear:false,calls:[],targetChanges:[],
    toneMapping:T.ACESFilmicToneMapping,toneMappingExposure:1.05,outputColorSpace:T.SRGBColorSpace,
    capabilities:{maxSamples},extensions:{has:name=>name==='EXT_color_buffer_float'?hdr:name==='EXT_color_buffer_half_float'?halfFloat:false},
    getContext:()=>gl,getContextAttributes:()=>({antialias}),
    getDrawingBufferSize(size){return size.set(this.width,this.height);},
    getRenderTarget(){return this.target;},
    setRenderTarget(target){this.target=target;this.targetChanges.push(target);},
    info:{autoReset:true,resets:0,render:{calls:0,triangles:0},reset(){this.resets++;this.render.calls=0;this.render.triangles=0;}},
    render(scene,camera){
      if(this.info.autoReset)this.info.reset();
      const mesh=scene.children[0],material=mesh?.material;
      const post=material?.name==='CafeACESOutput'||material?.name==='CafeFXAA';
      this.info.render.calls+=post?1:17;this.info.render.triangles+=post?1:200;
      this.calls.push({scene,camera,target:this.target,mesh,material,
        defines:material?{...material.defines}:null,
        resolution:material?.uniforms?.resolution?.value.clone(),autoClear:this.autoClear,autoReset:this.info.autoReset});
      if(this.throwAt===this.calls.length)throw new Error('render interrupted');
    }
  };
}

function draw(pipeline,renderer) {
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();pipeline.render(scene,camera);
  return {scene,camera,passes:renderer.calls.slice(-3)};
}

test('FXAA runs after linear HDR rendering and display conversion without double color encoding',()=>{
  const renderer=fakeRenderer(),pipeline=createSceneAntialiasing(T,renderer);
  const {scene,camera,passes}=draw(pipeline,renderer),[scenePass,outputPass,fxaaPass]=passes;
  assert.equal(passes.length,3);assert.equal(scenePass.scene,scene);assert.equal(scenePass.camera,camera);
  assert.equal(scenePass.target.texture.type,T.HalfFloatType);
  assert.equal(scenePass.target.texture.colorSpace,T.LinearSRGBColorSpace);
  assert.equal(scenePass.target.depthBuffer,true);assert.equal(scenePass.target.stencilBuffer,false);
  assert.equal(scenePass.target.resolveDepthBuffer,false);assert.equal(scenePass.target.texture.generateMipmaps,false);
  assert.equal(outputPass.material.isRawShaderMaterial,true);
  assert.equal(outputPass.material.uniforms.tDiffuse.value,scenePass.target.texture);
  assert.equal(outputPass.target.texture.type,T.UnsignedByteType);
  assert.equal(outputPass.target.texture.colorSpace,T.NoColorSpace,'FXAA samples already encoded display values');
  assert.equal(outputPass.target.depthBuffer,false);
  assert.deepEqual(outputPass.defines,{SRGB_TRANSFER:'',ACES_FILMIC_TONE_MAPPING:''});
  assert.equal(outputPass.material.uniforms.toneMappingExposure.value,1.05);
  assert.equal(fxaaPass.material.uniforms.tDiffuse.value,outputPass.target.texture);
  assert.equal(fxaaPass.material.toneMapped,false);assert.equal(fxaaPass.target,null);
  assert.equal(fxaaPass.material.fragmentShader.includes('#include <colorspace_fragment>'),false);
  assert.equal(outputPass.mesh,fxaaPass.mesh);assert.equal(fxaaPass.mesh.geometry.attributes.position.count,3);
  assert.equal(fxaaPass.mesh.frustumCulled,false);
  for(const pass of [outputPass,fxaaPass]){
    assert.equal(pass.material.depthTest,false);assert.equal(pass.material.depthWrite,false);
  }
  assert.equal(pipeline.mode,'fxaa');assert.equal(pipeline.samples,0);pipeline.dispose();
});

test('FXAA uses the actual buffer dimensions at initialization and after resize or DPR changes',()=>{
  const renderer=fakeRenderer({width:1,height:1}),pipeline=createSceneAntialiasing(T,renderer);
  let {passes}=draw(pipeline,renderer);
  assert.deepEqual(passes[2].resolution.toArray(),[1,1],'the first 1×1 frame must not retain vendor default resolution');
  const sceneTarget=passes[0].target,displayTarget=passes[1].target;
  for(const [width,height] of [[780,1688],[1170,2532],[2532,1170],[390,844]]){
    renderer.width=width;renderer.height=height;({passes}=draw(pipeline,renderer));
    assert.equal(passes[0].target,sceneTarget);assert.equal(passes[1].target,displayTarget);
    assert.equal(sceneTarget.width,width);assert.equal(sceneTarget.height,height);
    assert.equal(displayTarget.width,width);assert.equal(displayTarget.height,height);
    assert.deepEqual(passes[2].resolution.toArray(),[1/width,1/height]);
  }
  pipeline.dispose();
});

test('High and Ultra use only sample counts supported by both HDR color and depth',()=>{
  const cases=[
    [{colorSamples:[8,4,2],depthSamples:[4,2],maxSamples:8},4],
    [{colorSamples:[4,2],depthSamples:[2],maxSamples:4},2],
    [{colorSamples:[4,2],depthSamples:[4,2],maxSamples:2},2],
    [{colorSamples:[4],depthSamples:[2],maxSamples:8},0],
    [{colorSamples:[8],depthSamples:[8],maxSamples:8},0],
    [{maxSamples:0},0],
    [{queryThrows:true},0]
  ];
  for(const [options,expected] of cases){
    const renderer=fakeRenderer(options),pipeline=createSceneAntialiasing(T,renderer,{quality:'high'});
    assert.equal(pipeline.samples,expected);assert.equal(pipeline.mode,expected?'msaa-fxaa':'fxaa');
    assert.equal(draw(pipeline,renderer).passes[0].target.samples,expected);
    pipeline.setQuality('ultra');assert.equal(pipeline.samples,expected);
    assert.equal(pipeline.mode,expected?'msaa-fxaa':'fxaa');
    assert.equal(draw(pipeline,renderer).passes[0].target.samples,expected);
    pipeline.setQuality('medium');assert.equal(pipeline.samples,0);assert.equal(pipeline.mode,'fxaa');
    pipeline.setQuality('low');assert.equal(pipeline.samples,0);
    pipeline.setQuality('high');assert.equal(pipeline.samples,expected);pipeline.dispose();
  }
});

test('low renders straight to the display and returning to medium restores FXAA',()=>{
  const renderer=fakeRenderer(),pipeline=createSceneAntialiasing(T,renderer,{quality:'low'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  pipeline.render(scene,camera);
  assert.equal(pipeline.mode,'direct');
  assert.equal(renderer.calls.length,1);
  assert.equal(renderer.calls[0].scene,scene);
  assert.equal(renderer.calls[0].target,null);
  assert.equal(renderer.info.render.triangles,200);
  pipeline.setQuality('medium');
  assert.equal(pipeline.mode,'fxaa');
  assert.equal(draw(pipeline,renderer).passes.length,3);
  pipeline.dispose();
});

test('stable frames reuse resources and quality changes only retire the scene framebuffer',()=>{
  const renderer=fakeRenderer(),pipeline=createSceneAntialiasing(T,renderer);
  const {passes}=draw(pipeline,renderer);
  const resources=[passes[0].target,passes[1].target,passes[1].material,passes[2].material,passes[2].mesh.geometry];
  const disposalCounts=resources.map(()=>0);
  resources.forEach((resource,i)=>resource.addEventListener('dispose',()=>disposalCounts[i]++));
  const outputVersion=passes[1].material.version;
  for(let i=0;i<12;i++){
    const next=draw(pipeline,renderer).passes;
    assert.equal(next[0].target,resources[0]);assert.equal(next[1].target,resources[1]);
    assert.equal(next[1].material,resources[2]);assert.equal(next[2].material,resources[3]);
    assert.equal(next[2].mesh.geometry,resources[4]);
  }
  assert.deepEqual(disposalCounts,[0,0,0,0,0]);assert.equal(resources[2].version,outputVersion);
  pipeline.setQuality('high');assert.deepEqual(disposalCounts,[1,0,0,0,0]);
  pipeline.setQuality('high');assert.deepEqual(disposalCounts,[1,0,0,0,0]);
  pipeline.setQuality('medium');assert.deepEqual(disposalCounts,[2,0,0,0,0]);
  pipeline.dispose();assert.deepEqual(disposalCounts,[3,1,1,1,1]);
  const calls=renderer.calls.length;pipeline.dispose();pipeline.setQuality('high');draw(pipeline,renderer);
  assert.deepEqual(disposalCounts,[3,1,1,1,1]);assert.equal(renderer.calls.length,calls);
});

test('the three passes keep whole-frame statistics and restore renderer state even on errors',()=>{
  for(const throwAt of [undefined,1,2,3]){
    const renderer=fakeRenderer(),previousTarget=new T.WebGLRenderTarget(8,8);
    renderer.target=previousTarget;renderer.throwAt=throwAt;
    const pipeline=createSceneAntialiasing(T,renderer);
    if(throwAt)assert.throws(()=>draw(pipeline,renderer),/render interrupted/);else draw(pipeline,renderer);
    assert.equal(renderer.getRenderTarget(),previousTarget);
    assert.equal(renderer.autoClear,false);assert.equal(renderer.info.autoReset,true);
    assert.equal(renderer.info.resets,1,'statistics reset once for the complete frame');
    for(const call of renderer.calls){assert.equal(call.autoClear,true);assert.equal(call.autoReset,false);}
    if(!throwAt){assert.equal(renderer.info.render.calls,19);assert.equal(renderer.info.render.triangles,202);}
    pipeline.dispose();previousTarget.dispose();
  }
});

test('output uniforms follow exposure changes and rebuild shader defines only when needed',()=>{
  const renderer=fakeRenderer(),pipeline=createSceneAntialiasing(T,renderer);
  let {passes}=draw(pipeline,renderer);const material=passes[1].material,version=material.version;
  renderer.toneMappingExposure=.85;draw(pipeline,renderer);
  assert.equal(material.uniforms.toneMappingExposure.value,.85);assert.equal(material.version,version);
  renderer.toneMapping=T.ReinhardToneMapping;({passes}=draw(pipeline,renderer));
  assert.deepEqual(passes[1].defines,{SRGB_TRANSFER:'',REINHARD_TONE_MAPPING:''});
  renderer.toneMapping=T.NoToneMapping;renderer.outputColorSpace=T.LinearSRGBColorSpace;
  ({passes}=draw(pipeline,renderer));assert.deepEqual(passes[1].defines,{});
  pipeline.dispose();
});

test('half-float support enables the pipeline while devices without HDR retain direct rendering',()=>{
  const supported=fakeRenderer({hdr:false,halfFloat:true});
  const hdrPipeline=createSceneAntialiasing(T,supported);draw(hdrPipeline,supported);
  assert.equal(supported.calls.length,3);assert.equal(hdrPipeline.mode,'fxaa');hdrPipeline.dispose();
  for(const antialias of [false,true]){
    const renderer=fakeRenderer({hdr:false,antialias});
    renderer.getContext=()=>assert.fail('no HDR path should query or allocate offscreen GPU resources');
    const pipeline=createSceneAntialiasing(T,renderer),scene=new T.Scene(),camera=new T.PerspectiveCamera();
    pipeline.setQuality('high');pipeline.render(scene,camera);pipeline.dispose();
    assert.equal(renderer.calls.length,1);assert.equal(renderer.calls[0].scene,scene);
    assert.equal(renderer.targetChanges.length,0);assert.equal(pipeline.samples,0);
    assert.equal(pipeline.mode,antialias?'context-msaa':'direct');
  }
});

test('Canvas delegates its selected quality and rendering without constructing WebGL passes',()=>{
  const calls=[],renderer={isCanvasRenderer:true,supersamplingRatio:1,
    setQuality(quality){calls.push(['quality',quality]);this.supersamplingRatio=quality==='low'?1:2;},
    render(scene,camera){calls.push(['render',scene,camera]);}
  };
  const pipeline=createSceneAntialiasing(T,renderer),scene=new T.Scene(),camera=new T.PerspectiveCamera();
  assert.deepEqual(calls,[['quality','medium']]);assert.equal(pipeline.mode,'ssaa');
  pipeline.setQuality('low');assert.equal(pipeline.mode,'canvas');
  pipeline.render(scene,camera);assert.deepEqual(calls.at(-1),['render',scene,camera]);
  assert.equal(pipeline.samples,0);pipeline.dispose();
});

test('Ultra renders the world once and reprojects only marked materials from the previous framebuffer',()=>{
  const renderer=fakeRenderer(),pipeline=createSceneAntialiasing(T,renderer,{quality:'ultra'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera();
  const polished=new T.MeshStandardMaterial(),plaster=new T.MeshStandardMaterial();
  polished.userData.screenReflection=true;
  const geometry=new T.BoxGeometry(),wall=new T.Mesh(geometry,plaster);
  wall.receiveShadow=true;
  scene.add(new T.Mesh(geometry,polished),wall);
  const original=polished.onBeforeCompile;
  pipeline.render(scene,camera);
  const front=renderer.calls[0].target;
  const makeShader=()=>({uniforms:{},fragmentShader:`#include <shadowmap_pars_fragment>
void main() {
#include <lights_fragment_end>
}`});
  const metalShader=makeShader(),wallShader=makeShader();
  polished.onBeforeCompile(metalShader,renderer);plaster.onBeforeCompile(wallShader,renderer);
  assert.equal(pipeline.reflections,true);assert.equal(pipeline.samples,4);
  assert.equal(renderer.calls.length,3);
  assert.equal(front.depthTexture.isDepthTexture,true);
  assert.equal(metalShader.uniforms.cafeTraceEnabled.value,false);
  assert.equal(wallShader.uniforms.cafeTraceEnabled,undefined);
  assert.match(wallShader.fragmentShader,/cafeSoftShadow/);

  camera.position.x=.1;
  pipeline.render(scene,camera);
  const back=renderer.calls[3].target;
  assert.notEqual(back,front);
  for(const target of [front,back]){
    assert.equal(target.samples,4);assert.equal(target.resolveDepthBuffer,true);
    assert.equal(target.depthTexture.type,T.UnsignedIntType);
  }
  assert.equal(metalShader.uniforms.cafeTraceEnabled.value,true);
  assert.equal(metalShader.uniforms.cafeDepth.value,front.depthTexture);
  assert.equal(metalShader.uniforms.cafeRadiance.value,front.texture);
  assert.equal(metalShader.uniforms.cafeHistoryView.value.elements[12],.1);
  renderer.width=901;renderer.height=601;pipeline.render(scene,camera);
  assert.equal(metalShader.uniforms.cafeTraceEnabled.value,false);
  for(const target of [front,back])assert.deepEqual([target.width,target.height],[901,601]);
  pipeline.render(new T.Scene(),camera);
  assert.equal(metalShader.uniforms.cafeTraceEnabled.value,false);

  let released=0;
  for(const target of [front,back])target.addEventListener('dispose',()=>released++);
  pipeline.setQuality('high');assert.equal(pipeline.reflections,false);assert.equal(released,2);
  assert.equal(polished.onBeforeCompile,original);
  pipeline.dispose();polished.dispose();plaster.dispose();geometry.dispose();
});
