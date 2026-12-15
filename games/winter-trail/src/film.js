import * as T from 'three'
import {scene,camera,mesh,shader,resolution} from './base.js'
import {walkerScene} from './forester.js'
import {atmosphere} from './weather.js'

// Retain the colour and depth of a stationary view. Snow can still pass
// behind every twig, while the much denser static meshes rest.
export function film(renderer){
 const target=new T.WebGLRenderTarget(1,1,{depthTexture:new T.DepthTexture(1,1)})
 const screen=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const material=shader(`
  varying vec2 tc;
  void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}
 `,`
  uniform sampler2D photo,depth;
  varying vec2 tc;
  uniform vec2 texel;
  float luma(vec3 x){return dot(x,vec3(.25,.58,.17));}
  void main(){
   vec3 c=texture2D(photo,tc).rgb;
   vec2 shift=texel*.63;
   vec3 v=.5*(texture2D(photo,tc+vec2(0.,shift.y)).rgb+texture2D(photo,tc-vec2(0.,shift.y)).rgb);
   vec3 h=.5*(texture2D(photo,tc+vec2(shift.x,0.)).rgb+texture2D(photo,tc-vec2(shift.x,0.)).rgb);
   vec3 blur=.5*(v+h);
   float edge=abs(luma(c-blur));
   c=mix(c,blur,.22+.38*smoothstep(.017,.16,edge));
   c*=vec3(.986,.994,1.);
   c+=.038*c*(c-.57);
   gl_FragColor=vec4(c,1.);
   gl_FragDepth=texture2D(depth,tc).r;
  }`,{photo:{value:target.texture},depth:{value:target.depthTexture},texel:{value:new T.Vector2()}},{depthFunc:T.AlwaysDepth})
 mesh(screen,new T.PlaneGeometry(2,2),material)
 renderer.autoClear=false
 const origin=new T.Vector3(1e3,0,0),look=new T.Quaternion()
 return function draw(scale=1){
  const w=Math.round(resolution.value.x*scale),h=Math.round(resolution.value.y*scale)
  if(origin.distanceToSquared(camera.position)>.0000001||look.angleTo(camera.quaternion)>.00012||target.width!==w||target.height!==h){
   target.setSize(w,h)
   material.uniforms.texel.value.set(1/w,1/h)
   renderer.setRenderTarget(target);renderer.clear()
   renderer.render(scene,camera)
   renderer.setRenderTarget(null)
   origin.copy(camera.position);look.copy(camera.quaternion)
  }
  renderer.clear()
  renderer.render(screen,ortho)
  renderer.render(walkerScene,camera)
  renderer.render(atmosphere,camera)
 }
}
