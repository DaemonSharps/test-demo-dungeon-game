import * as T from 'three'
import {scene,shader,geometry,mesh,common,seeded} from './base.js'
import {chimneys,glows} from './village.js'
export const atmosphere=new T.Scene()
const random=seeded(71)
function particles(n,vertex,fragment,source){
 const data=[],params=[]
 for(let i=0;i<n;i++){
  data.push(...source(i))
  params.push(random(),random(),random(),random())
 }
 const mat=shader(common+'\nattribute vec4 seed;varying vec4 col;\n'+vertex,common+'\nvarying vec4 col;\n'+fragment,{},{transparent:true,depthWrite:false,blending:T.AdditiveBlending})
 const cloud=new T.Points(geometry(data,null,{seed:[params,4]}),mat)
 cloud.frustumCulled=false;atmosphere.add(cloud)
 return cloud
}
export function weather(){
 const snow=particles(13900,`
 void main(){
  float a=seed.x*6.28;
  vec3 q=position;
  q.x+=sin(t*.72+a+seed.y*14.)*.38+wind*1.35+.19*t;
  q.y-=t*(.33+.46*seed.y);
  q.z+=cos(t*.84+a)*.34+t*.12;
  vec3 p=mod(q-cameraPosition+vec3(13.,6.,13.),vec3(26.,12.,26.))-vec3(13.,6.,13.)+cameraPosition;
  vec4 v=viewMatrix*vec4(p,1.);
  float d=-v.z;
  gl_Position=projectionMatrix*v;
  float size=(.012+seed.z*seed.z*.032)*res.y/max(d,.6);
  gl_PointSize=clamp(size,1.98,22.);
  float alpha=(.32+.65*seed.w)*smoothstep(.35,2.1,d)*(1.-smoothstep(9.,13.,length(p-cameraPosition)))*min(1.,size);
  float nearLight=exp(-dot(p-lamp,p-lamp)*.112);
  vec3 color=mix(vec3(.64,.784,.97),vec3(1.,.809,.52)*1.58,nearLight);
  col=vec4(color,alpha);
 }`,`
 void main(){
  vec2 p=gl_PointCoord-.5;
  float f=1.-smoothstep(.04,.51,length(p*vec2(1.05,.95)));
  gl_FragColor=vec4(col.rgb,f*col.a);
 }`,()=>[random()*26,random()*12,random()*26])
 snow.renderOrder=6
 const smoke=particles(chimneys.length*35,`
 void main(){
  float age=fract(seed.x+t*(.065+.017*seed.y));
  vec3 p=position;
  p.y+=age*(4.+seed.z*1.9);
  p.x+=age*age*(2.5+wind*1.68)+sin(age*8.+t*.67)*age*.54+(seed.y-.5)*age*2.;
  p.z+=(seed.z-.5)*age*1.8;
  vec4 v=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*v;
  gl_PointSize=res.y*(.66+age*3.94)/max(.2,-v.z);
  col=vec4(.59,.663,.772,.053*(1.-age)*smoothstep(0.,.09,age));
 }`,`
 void main(){
  vec2 uv=gl_PointCoord-.5;
  float f=(1.-smoothstep(0.,.5,length(uv)))*(.69+.72*noise(uv*5.+t*.058));
  gl_FragColor=vec4(col.rgb,col.a*f);
 }`,i=>chimneys[i%chimneys.length].toArray())
 smoke.renderOrder=2
 for(let [p,size,k] of glows){
  const g=mesh(scene,new T.PlaneGeometry(size,size),shader(`
   varying vec2 tc;
   void main(){
    tc=uv-.5;
    vec4 v=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.);
    v.xy+=position.xy;
    gl_Position=projectionMatrix*v;
   }`,common+`
   varying vec2 tc;uniform float k;
   void main(){
    float r=length(tc)*2.;
    float glow=exp(-r*4.3)*.52+exp(-r*11.)*.85+exp(-r*r*5.)*.062;
    vec3 light=vec3(1.,.475,.122)*glow;
    if(k>.9){
      light+=vec3(1.,.77,.35)*.49*exp(-r*13.);
      float beam=1.-smoothstep(.035,.12-.7*min(0.,tc.y),abs(tc.x));
      light+=vec3(.116,.069,.021)*beam*smoothstep(-.5,-.06,tc.y)*(1.-smoothstep(-.18,0.,tc.y));
    }
    gl_FragColor=vec4(light*k,1.-smoothstep(.72,1.,r));
   }`,{k:{value:k}},{transparent:true,depthWrite:false,blending:T.AdditiveBlending}),p.x,p.y,p.z)
  g.renderOrder=4
 }
}
