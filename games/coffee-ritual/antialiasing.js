import {createScreenReflections} from './screen-reflections.js?v=20261202-ultra-aa';
import {FXAAShader} from './assets/FXAAShader.js';
import {OutputShader} from './assets/OutputShader.js';

// Apply FXAA to display-space color, after ACES. The scene target must retain HDR:
// rendering a lit scene straight into RGBA8 would clip reflections before ACES.
export function createSceneAntialiasing(T,renderer,{quality='medium'}={}) {
  if(renderer.isCanvasRenderer){
    renderer.setQuality?.(quality);
    return {
      setQuality(level){renderer.setQuality?.(level);},
      render(scene,camera){renderer.render(scene,camera);},
      get mode(){return renderer.supersamplingRatio>1?'ssaa':'canvas';},
      get samples(){return 0;},dispose(){}
    };
  }

  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  if(!hdr)return {
    setQuality(){},compile(scene,camera){return renderer.compileAsync(scene,camera);},
    render(scene,camera){renderer.render(scene,camera);},
    get mode(){return renderer.getContextAttributes()?.antialias?'context-msaa':'direct';},
    get samples(){return 0;},dispose(){}
  };

  const gl=renderer.getContext();
  let availableSamples=[];
  try{
    // A device's global maxSamples is not necessarily supported by HDR + depth.
    const color=Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES));
    const depth=Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,gl.SAMPLES));
    availableSamples=color.filter(n=>n>0&&n<=4&&n<=renderer.capabilities.maxSamples&&depth.includes(n));
  }catch(_){/* FXAA remains available even without multisampling. */}
  const sceneTarget=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,format:T.RGBAFormat,depthBuffer:true,stencilBuffer:false,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,
    colorSpace:T.LinearSRGBColorSpace,resolveDepthBuffer:false,resolveStencilBuffer:false
  });
  sceneTarget.texture.name='cafe-linear-hdr';
  const displayTarget=new T.WebGLRenderTarget(1,1,{
    type:T.UnsignedByteType,format:T.RGBAFormat,depthBuffer:false,stencilBuffer:false,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false,
    // RGB is already sRGB-encoded by OutputShader. Do not decode it while sampling.
    colorSpace:T.NoColorSpace
  });
  displayTarget.texture.name='cafe-display-color';
  const outputMaterial=new T.RawShaderMaterial({
    name:'CafeACESOutput',uniforms:T.UniformsUtils.clone(OutputShader.uniforms),
    vertexShader:OutputShader.vertexShader,fragmentShader:OutputShader.fragmentShader,
    depthTest:false,depthWrite:false,toneMapped:false
  });
  const fxaaMaterial=new T.ShaderMaterial({
    name:'CafeFXAA',uniforms:T.UniformsUtils.clone(FXAAShader.uniforms),
    vertexShader:FXAAShader.vertexShader,fragmentShader:FXAAShader.fragmentShader,
    depthTest:false,depthWrite:false,toneMapped:false
  });
  outputMaterial.uniforms.tDiffuse.value=sceneTarget.texture;
  fxaaMaterial.uniforms.tDiffuse.value=displayTarget.texture;
  fxaaMaterial.uniforms.resolution.value.set(1,1);
  // One oversized triangle avoids a diagonal seam and double fragment work.
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([-1,3,0,-1,-1,0,3,-1,0],3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute([0,2,0,0,2,0],2));
  const triangle=new T.Mesh(geometry,outputMaterial);triangle.frustumCulled=false;
  const postScene=new T.Scene();postScene.add(triangle);
  const postCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const size=new T.Vector2();
  let toneMapping=null,colorSpace=null,disposed=false;

  const supportedSamples=Math.max(0,...availableSamples);
  let reflections=null,direct=false;
  function setQuality(level){
    if(disposed)return;
    const nextDirect=level==='low';
    if(nextDirect&&!direct){
      sceneTarget.setSize(1,1);
      displayTarget.setSize(1,1);
      fxaaMaterial.uniforms.resolution.value.set(1,1);
    }
    direct=nextDirect;
    if(level==='ultra'&&!reflections){
      reflections=createScreenReflections(T,supportedSamples);
      sceneTarget.setSize(1,1);
    }
    if(level!=='ultra'&&reflections){reflections.dispose();reflections=null;}
    const samples=level==='high'?supportedSamples:0;
    if(sceneTarget.samples!==samples){sceneTarget.dispose();sceneTarget.samples=samples;}
  }
  function syncOutput(){
    outputMaterial.uniforms.toneMappingExposure.value=renderer.toneMappingExposure;
    if(toneMapping===renderer.toneMapping&&colorSpace===renderer.outputColorSpace)return;
    toneMapping=renderer.toneMapping;colorSpace=renderer.outputColorSpace;
    const defines={};
    if(colorSpace===T.SRGBColorSpace)defines.SRGB_TRANSFER='';
    const mappings=[[T.LinearToneMapping,'LINEAR_TONE_MAPPING'],[T.ReinhardToneMapping,'REINHARD_TONE_MAPPING'],
      [T.CineonToneMapping,'CINEON_TONE_MAPPING'],[T.ACESFilmicToneMapping,'ACES_FILMIC_TONE_MAPPING'],
      [T.AgXToneMapping,'AGX_TONE_MAPPING'],[T.NeutralToneMapping,'NEUTRAL_TONE_MAPPING']];
    for(const [value,name] of mappings)if(value===toneMapping)defines[name]='';
    outputMaterial.defines=defines;outputMaterial.needsUpdate=true;
  }
  setQuality(quality);
  return {
    setQuality,
    get reflections(){return !!reflections;},
    get mode(){return direct?'direct':this.samples?'msaa-fxaa':'fxaa';},
    get samples(){return reflections?supportedSamples:sceneTarget.samples;},
    compile(scene,camera){
      if(direct)return renderer.compileAsync(scene,camera);
      renderer.getDrawingBufferSize(size);
      const previousTarget=renderer.getRenderTarget();
      // The shader hooks and linear target must match the real world pass.
      try{
        renderer.setRenderTarget(reflections?.begin(scene,camera,size.x,size.y)??sceneTarget);
        return renderer.compileAsync(scene,camera);
      }finally{renderer.setRenderTarget(previousTarget);}
    },
    render(scene,camera){
      if(disposed)return;
      if(direct){renderer.render(scene,camera);return;}
      renderer.getDrawingBufferSize(size);
      const width=Math.max(1,size.x),height=Math.max(1,size.y);
      if(!reflections)sceneTarget.setSize(width,height);
      if(displayTarget.width!==width||displayTarget.height!==height){
        displayTarget.setSize(width,height);
        fxaaMaterial.uniforms.resolution.value.set(1/width,1/height);
      }
      syncOutput();
      const previousTarget=renderer.getRenderTarget(),previousAutoClear=renderer.autoClear;
      const previousAutoReset=renderer.info.autoReset;
      renderer.autoClear=true;renderer.info.autoReset=false;renderer.info.reset();
      try{
        const worldTarget=reflections?.begin(scene,camera,width,height)??sceneTarget;
        renderer.setRenderTarget(worldTarget);renderer.render(scene,camera);
        reflections?.commit(scene,camera);
        outputMaterial.uniforms.tDiffuse.value=worldTarget.texture;
        renderer.setRenderTarget(displayTarget);triangle.material=outputMaterial;renderer.render(postScene,postCamera);
        renderer.setRenderTarget(previousTarget);triangle.material=fxaaMaterial;renderer.render(postScene,postCamera);
      }finally{
        renderer.setRenderTarget(previousTarget);renderer.autoClear=previousAutoClear;renderer.info.autoReset=previousAutoReset;
      }
    },
    dispose(){
      if(disposed)return;disposed=true;
      reflections?.dispose();sceneTarget.dispose();displayTarget.dispose();outputMaterial.dispose();fxaaMaterial.dispose();geometry.dispose();
    }
  };
}
