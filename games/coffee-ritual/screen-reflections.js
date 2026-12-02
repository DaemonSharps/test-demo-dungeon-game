import {softShadowChunk} from './soft-shadows.js?v=20261130-perf';

// Reproject the previous displayed frame into its own camera space. The history
// and current framebuffer are always distinct, so Ultra needs one world draw.
const declarations = `
uniform bool cafeTraceEnabled;
uniform sampler2D cafeDepth;
uniform sampler2D cafeRadiance;
uniform mat4 cafeProjection;
uniform mat4 cafeHistoryView;
uniform vec2 cafeTexel;
uniform float cafeDistanceScale;

vec2 cafeProject(vec3 point) {
  vec2 focal = vec2(cafeProjection[0][0],cafeProjection[1][1]);
  return 0.5 + 0.5 * (focal * (point.xy / -point.z) - cafeProjection[2].xy);
}
float cafeDistance(vec2 uv) {
  float ndc = textureLod(cafeDepth,uv,0.0).r * 2.0 - 1.0;
  return cafeProjection[3][2] / (ndc + cafeProjection[2][2]);
}
#ifdef CAFE_SURFACE_CONTACT
float cafeContact(vec3 point, vec3 normal) {
  vec2 uv = cafeProject(point);
  vec2 focal = vec2(cafeProjection[0][0],cafeProjection[1][1]);
  float radius = 0.7 * cafeDistanceScale;
  vec2 spread = 0.5 * radius * focal / max(-point.z,0.10);
  float coverage = 0.0;
  vec2 sampleDir = vec2(1.0,0.0);
  const mat2 goldenRotation = mat2(-0.737369,0.675491,-0.675491,-0.737369);
  for (int i = 0; i < 6; i++) {
    vec2 sampleUV = uv + spread * (0.36 + float(i) * 0.10) * sampleDir;
    sampleDir = goldenRotation * sampleDir;
    float depth = cafeDistance(sampleUV);
    vec3 delta = vec3((sampleUV * 2.0 - 1.0 + cafeProjection[2].xy) * depth / focal,-depth) - point;
    float distanceToSurface = length(delta);
    coverage += max(dot(normal,delta) / max(distanceToSurface,0.001) - 0.08,0.0)
      * (1.0 - smoothstep(0.08 * cafeDistanceScale,radius,distanceToSurface));
  }
  return clamp(1.0 - coverage * 0.34,0.54,1.0);
}
#endif
vec4 cafeTrace(vec3 start, vec3 ray, float roughness) {
  float previous = 0.0;
  float travel = 0.055;
  bool inFront = false;
  for (int i = 0; i < 17; i++) {
    vec3 point = start + ray * (travel * cafeDistanceScale);
    if (point.z >= -0.10) break;
    vec2 uv = cafeProject(point);
    if (any(lessThan(uv,vec2(0.005))) || any(greaterThan(uv,vec2(0.995)))) break;
    float gap = -point.z - cafeDistance(uv);
    if (inFront && gap > 0.0 && gap < (0.14 + (travel - previous) * abs(ray.z)) * cafeDistanceScale) {
      float lo = previous, hi = travel;
      for (int j = 0; j < 3; j++) {
        float mid = (lo + hi) * 0.5;
        vec3 probe = start + ray * (mid * cafeDistanceScale);
        if (-probe.z > cafeDistance(cafeProject(probe))) hi = mid;
        else lo = mid;
      }
      vec3 refined = start + ray * (hi * cafeDistanceScale);
      uv = cafeProject(refined);
      if (abs(-refined.z - cafeDistance(uv)) > 0.16 * cafeDistanceScale) break;
      vec2 edge = min(uv,1.0 - uv);
      float confidence = 0.69 * smoothstep(0.01,0.09,min(edge.x,edge.y))
        * (1.0 - smoothstep(6.0,13.0,hi)) * (1.0 - smoothstep(0.28,0.54,roughness));
      vec2 blur = cafeTexel * (2.0 + min(11.0,roughness * hi * 3.2));
      vec3 light = textureLod(cafeRadiance,uv,0.0).rgb * 0.50
        + textureLod(cafeRadiance,uv + blur * vec2(0.83,0.58),0.0).rgb * 0.25
        + textureLod(cafeRadiance,uv - blur * vec2(0.83,0.58),0.0).rgb * 0.25;
      return vec4(light,confidence);
    }
    inFront = gap < -0.012 * cafeDistanceScale;
    previous = travel;
    travel = travel * 1.225 + 0.068;
  }
  return vec4(0.0);
}
`;
const shading = `
if (cafeTraceEnabled) {
  vec3 view = normalize(vViewPosition);
  vec3 historyNormal = mat3(cafeHistoryView) * normal;
  vec3 point = (cafeHistoryView * vec4(-vViewPosition,1.0)).xyz;
  #ifdef CAFE_SURFACE_CONTACT
    float contact = cafeContact(point,historyNormal);
    reflectedLight.indirectDiffuse *= contact;
    reflectedLight.directDiffuse *= mix(1.0,contact,0.30);
  #endif
  if (material.roughness < 0.54 && (metalnessFactor > 0.20 || dot(normal,view) < 0.85)) {
    vec3 ray = mat3(cafeHistoryView) * reflect(-view,normal);
    vec4 hit = cafeTrace(point + historyNormal * (0.035 * cafeDistanceScale),ray,material.roughness);
    vec3 response = EnvironmentBRDF(normal,view,material.specularColor,material.specularF90,material.roughness);
    reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular,hit.rgb * response,hit.a);
  }
}
`;

export function createScreenReflections(T,samples=0) {
  const makeTarget = () => new T.WebGLRenderTarget(1,1,{
    // Both halves become the sampled history on alternate frames. Their HDR
    // colour and matching DEPTH_COMPONENT24 must resolve together after the draw.
    type:T.HalfFloatType, colorSpace:T.LinearSRGBColorSpace, samples,
    resolveDepthBuffer:true, resolveStencilBuffer:false,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)
  });
  let output=makeTarget(),history=makeTarget(),historyScene=null;
  const historyInverse=new T.Matrix4(),historyPosition=new T.Vector3();
  const uniforms={
    cafeTraceEnabled:{value:false}, cafeProjection:{value:new T.Matrix4()},
    cafeHistoryView:{value:new T.Matrix4()}, cafeTexel:{value:new T.Vector2(1,1)},
    cafeDepth:{value:null}, cafeRadiance:{value:null}, cafeDistanceScale:{value:1}
  };
  const prepared=new WeakSet(),originals=new Map();
  const shadowChunk=softShadowChunk(T.ShaderChunk.shadowmap_pars_fragment);
  const litFragment=T.ShaderChunk.lights_fragment_begin.replace(
    '( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap',
    '( directLight.visible && receiveShadow && max(dot(geometryNormal,directLight.direction),dot(geometryClearcoatNormal,directLight.direction)) > 0.0 ) ? getShadow( directionalShadowMap'
  );
  function prepare(scene){
    if(prepared.has(scene))return;
    scene.traverse(object=>{
      for(const material of Array.isArray(object.material)?object.material:[object.material]){
        if(!material?.isMeshStandardMaterial||originals.has(material))continue;
        const reflective=material.userData.screenReflection===true;
        const thinGlass=material.userData.thinGlass===true;
        if(!reflective&&!thinGlass&&!object.receiveShadow)continue;
        const compile=material.onBeforeCompile,cacheKey=material.customProgramCacheKey;
        originals.set(material,{compile,cacheKey});
        const key=cacheKey.call(material);
        const contact=material.userData.screenContact===true;
        const suffix=reflective?(contact?'-cafe-soft-ssr-contact':'-cafe-soft-ssr'):'-cafe-soft';
        material.customProgramCacheKey=()=>key+suffix+(thinGlass?'-thin-glass':'');
        material.onBeforeCompile=function(shader,renderer){
          compile.call(this,shader,renderer);
          shader.fragmentShader=shader.fragmentShader.replace('#include <shadowmap_pars_fragment>',shadowChunk);
          shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',litFragment);
          if(thinGlass){
            // The clear shell has no depth in the history buffer. Its highlight comes
            // from the filtered room probe, while the beans show through the tint.
            shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
              float grazing = 1.0 - saturate(abs(dot(normal,geometryViewDir)));
              float coverage = mix(diffuseColor.a * 0.42,0.5,grazing * grazing * grazing);
              // Alpha blending attenuates the tint. Preserve the reflected light,
              // splitting its contribution between the two faces of the glass.
              outgoingLight = totalDiffuse + totalSpecular * (0.5 / coverage);
              diffuseColor.a = coverage;
              #include <opaque_fragment>`);
          }
          if(reflective){
            Object.assign(shader.uniforms,uniforms);
            const contactDefine=contact?'#define CAFE_SURFACE_CONTACT\n':'';
            shader.fragmentShader=shader.fragmentShader.replace('void main() {',contactDefine+declarations+'\nvoid main() {')
              .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n'+shading);
          }
        };
        material.needsUpdate=true;
      }
    });
    prepared.add(scene);
  }
  return {
    begin(scene,camera,width,height){
      prepare(scene);
      const resized=output.width!==width||output.height!==height;
      if(resized){
        output.setSize(width,height);history.setSize(width,height);
        uniforms.cafeTexel.value.set(1/width,1/height);
      }
      camera.updateMatrixWorld();
      const distanceScale=scene.userData.reflectionDistanceScale??1;
      const cameraTravel=historyPosition.distanceToSquared(camera.position);
      uniforms.cafeTraceEnabled.value=!resized&&historyScene===scene&&cameraTravel<4*distanceScale*distanceScale;
      uniforms.cafeDistanceScale.value=distanceScale;
      uniforms.cafeHistoryView.value.multiplyMatrices(historyInverse,camera.matrixWorld);
      uniforms.cafeDepth.value=uniforms.cafeTraceEnabled.value?history.depthTexture:null;
      uniforms.cafeRadiance.value=uniforms.cafeTraceEnabled.value?history.texture:null;
      return output;
    },
    commit(scene,camera){
      historyScene=scene;
      historyPosition.copy(camera.position);
      historyInverse.copy(camera.matrixWorldInverse);
      uniforms.cafeProjection.value.copy(camera.projectionMatrix);
      [output,history]=[history,output];
    },
    dispose(){
      for(const [material,{compile,cacheKey}] of originals){
        material.onBeforeCompile=compile;material.customProgramCacheKey=cacheKey;material.needsUpdate=true;
      }
      originals.clear();output.dispose();history.dispose();
    }
  };
}
