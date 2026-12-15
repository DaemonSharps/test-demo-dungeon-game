import * as T from 'three'
export const {sin,cos,pow,abs,min,max,sqrt,exp,PI,floor}=Math
export const clamp=(n,a=0,b=1)=>max(a,min(n,b))
export const smooth=(a,b,x)=>{const u=clamp((x-a)/(b-a));return u*u*(3-2*u)}
export const seeded=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
export const rand=seeded(109424)
export function canvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h
 return c.getContext('2d',{willReadFrequently:true})
}
export const V=(...a)=>new T.Vector3(...a)
export const scene=new T.Scene()
export const camera=new T.PerspectiveCamera(58,1,.035,225)
export const lamp=V(-1.88,3.21,-5.75)
export const time={value:0},gust={value:0},resolution={value:new T.Vector2(1000,700)}
export const wind=t=>.17+.8*pow(.5+.5*sin(t*.463+sin(.309*t)*1.5),4)*(.57+.43*cos(t*.21))
export const path=d=>1.3*sin(d*.192)-.52*sin(d*.374)+.45*sin(d*.075)-1.51*smooth(38,46,d)+1.4*smooth(49,54,d)
export const hill=d=>.09*sin(d*.37)+.15*sin(d*.205)+1.55*smooth(22,42,d)+.96*smooth(42,57,d)
export const lights=[]
export function mesh(parent,g,m,x=0,y=0,z=0){
 const o=new T.Mesh(g,m);parent.add(o);o.position.set(x,y,z);return o
}
export function geometry(pos,index,attrs={}){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 if(index)g.setIndex(index)
 for(const [k,[data,n]] of Object.entries(attrs))g.setAttribute(k,new T.Float32BufferAttribute(data,n))
 return g
}
export function noiseMap(){
 const r=seeded(314), data=new Uint8Array(256*256*4)
 for(let i=0;i<data.length;i++)data[i]=r()*256
 const tex=new T.DataTexture(data,256,256,T.RGBAFormat)
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true
 return tex
}
const noise=noiseMap()
export function shader(vertexShader,fragmentShader,uniforms={},props={}){
 return new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{t:time,wind:gust,lamp:{value:lamp},rn:{value:noise},res:resolution,...uniforms},...props})
}
// Shaders use display-referred colours for a cool, photographic night palette.
export const common=`
uniform vec3 lamp;
uniform sampler2D rn;
uniform float t,wind;
uniform vec2 res;
float sat(float v){return clamp(v,0.,1.);}
float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){vec2 f=fract(p);return texture2D(rn,(floor(p)+f*f*(3.-2.*f)+.5)/256.).x;}
float fbm(vec2 p){return noise(p)*.49+noise(p*2.08)*.255+noise(p*4.29)*.14+noise(p*8.46)*.074+noise(p*17.73)*.041;}
vec3 moon=normalize(vec3(.064,.327,-1.));
vec3 key=normalize(vec3(.46,.51,-1.));
vec3 haze(vec3 c,vec3 p){
 vec3 v=p-cameraPosition;
 float d=length(v);
 float fog=1.-exp(-.009*max(0.,d-3.)-.000105*d*d);
 vec3 air=mix(vec3(.084,.164,.292),vec3(.39,.5,.65),.23+.62*pow(max(0.,dot(normalize(v),moon)),7.));
 air+=vec3(.079,.042,.026)*exp(-abs(p.y-2.)*.18);
 return mix(c,air,fog);
}
float pool(vec3 p){
 vec3 v=p-lamp;float r=length(v.xz);
 return (1.-smoothstep(2.15,5.25,r))*(.15+.84*exp(-r*r*.143));
}
`
export const vWorld=`
 varying vec3 p,n;
 varying vec2 tc;
 void main(){
  p=(modelMatrix*vec4(position,1.)).xyz;n=mat3(modelMatrix)*normal;tc=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`
