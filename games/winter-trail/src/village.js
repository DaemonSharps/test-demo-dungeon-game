import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import {geometry,seeded,V,scene,lights,path,hill,lamp,sin,cos,PI,mesh,shader,common,vWorld} from './base.js'
import {height,shade} from './world.js'
const r=seeded(436)
export const chimneys=[],glows=[]
// Merge static parts into one draw, including wood, glass, powder and cast iron.
const pos=[],ns=[],uv=[],indices=[],ids=[],cache=new Map()
const mat=new T.Matrix4(),norm=new T.Matrix3(),toWorld=new T.Matrix4()
const point=V(),rotation=new T.Quaternion(),Y=V(0,1,0)
function frame(x=0,y=0,z=0,a=0){toWorld.makeRotationY(a).setPosition(x,y,z)}
function shape(g,kind,x,y,z,q,s){
 const {position,normal,uv:tc}=g.attributes,offset=pos.length/3
 mat.compose(V(x,y,z),q,s).premultiply(toWorld)
 norm.getNormalMatrix(mat)
 for(let i=0;i<position.count;i++){
  point.fromBufferAttribute(position,i).applyMatrix4(mat)
  pos.push(point.x,point.y,point.z)
  point.fromBufferAttribute(normal,i).applyMatrix3(norm).normalize()
  ns.push(point.x,point.y,point.z);uv.push(tc.getX(i),tc.getY(i));ids.push(kind)
 }
 if(g.index) for(let j of g.index.array)indices.push(j+offset)
 else for(let j=0;j<position.count;j++)indices.push(offset+j)
}
const core=new T.BoxGeometry()
function box(k,x,y,z,w,h,d,az=0,round=0){
 const q=rotation.setFromAxisAngle(V(0,0,1),az)
 if(!round)return shape(core,k,x,y,z,q,V(w,h,d))
 const key=[w,h,d,round].join('/')
 if(!cache.has(key))cache.set(key,new RoundedBoxGeometry(w,h,d,2,round))
 shape(cache.get(key),k,x,y,z,q,V(1,1,1))
}
function pipe(k,a,b,rad,top=rad,sides=8){
 const key=[rad,top,sides].join('/')
 if(!cache.has(key))cache.set(key,new T.CylinderGeometry(top,rad,1,sides))
 const u=b.clone().sub(a),c=a.clone().lerp(b,.5)
 shape(cache.get(key),k,c.x,c.y,c.z,rotation.setFromUnitVectors(Y,u.clone().normalize()),V(1,u.length(),1))
}
function cylinder(k,x,y,z,h,rad,top=rad,sides=16){pipe(k,V(x,y-h/2,z),V(x,y+h/2,z),rad,top,sides)}
function curve(k,pts,rad){
 const line=new T.CatmullRomCurve3(pts.map(([x,y])=>V(x,y,0)))
 shape(new T.TubeGeometry(line,28,rad,7,false),k,0,0,0,new T.Quaternion(),V(1,1,1))
}
function lantern(){
 const x=lamp.x-.76,d=-lamp.z
 frame(x,0,-d)
 shade(x,d,.6,.51,.89);shade(x-.42,d,.86,.14,.67)
 cylinder(0,0,1.77,0,3.54,.088,.054)
 cylinder(0,0,.41,0,1.1,.161,.116)
 cylinder(0,0,1.03,0,.18,.125,.082)
 for(const [y,h,r] of [[.66,.08,.165],[.89,.06,.153],[.98,.058,.135],[1.16,.045,.099],[3.32,.08,.085],[3.62,.085,.085],[3.94,.08,.079],[4.05,.08,.061]]){
  cylinder(0,0,y,0,h,r);cylinder(2,0,y+h*.54,0,.012,r*1.03)
 }
 cylinder(0,0,4.14,0,.17,.044,.001)
 cylinder(1,0,4.14,0,.087,.05,.028)
 curve(0,[[-.18,3.82],[0,3.9],[.35,4.03],[.66,4.03],[.76,3.92],[.76,3.69]],.034)
 curve(1,[[-.18,3.857],[0,3.94],[.35,4.07],[.66,4.07],[.76,3.96]],.029)
 curve(0,[[0,3.33],[.22,3.62],[.41,3.86],[.47,4.03]],.023)
 curve(0,[[.15,3.88],[.266,3.85],[.265,3.72],[.157,3.67],[.1,3.76],[.146,3.79]],.014)
 frame(lamp.x,lamp.y,lamp.z,PI/6)
 cylinder(0,0,.415,0,.176,.045,.042)
 cylinder(0,0,.34,0,.205,.329,.065,6)
 cylinder(1,0,.377,0,.17,.318,.074,6)
 cylinder(0,0,.237,0,.044,.337,.334,6)
 cylinder(3,0,0,0,.448,.17,.256,6)
 cylinder(0,0,-.243,0,.048,.207,.19,6)
 cylinder(2,0,-.273,0,.024,.154,.193,6)
 cylinder(0,0,-.316,0,.067,.067,.14,6)
 cylinder(0,0,-.387,0,.097,.015,.057)
 for(let j=0;j<6;j++){
  const a=j*PI/3
  pipe(0,V(sin(a)*.176,-.229,cos(a)*.176),V(sin(a)*.265,.23,cos(a)*.265),.012,.013)
 }
 glows.push([lamp.clone().add(V(0,0,.15)),4.64,1])
}
function windowPane(x,y,z,w,h,on){
 box(4,x,y,z,w+.22,h+.26,.12)
 box(on?5:6,x,y,z+.08,w,h,.064)
 for(const sign of [-1,1]){
  box(7,x+sign*(w*.5+.047),y,z+.147,.103,h+.26,.12)
  box(7,x,y+sign*(h*.5+.053),z+.147,w+.29,.115,.146)
  box(1,x,y+sign*(h*.5+.053)+.089,z+.165,w+.33,.09,.19,0,.04)
 }
 box(4,x,y,z+.14,.046,h,.045)
 box(4,x,y+.138*h,z+.144,w,.042,.034)
 if(on){
  const pt=V(x,y,z+.24).applyMatrix4(toWorld)
  glows.push([pt,w*4.49,.62])
  lights.push(pt)
 }
}
function cabin(x,d,a,w,dep,wall,rise,on,porch){
 const y=hill(d)+.29
 frame(x,y,-d,a)
 shade(x,d,w*.99,dep*.94,.88,-a)
 box(4,0,.68,0,w,3.33,dep)
 for(let j=-3;j<Math.ceil((wall+rise)/.202);j++){
  const h=j*.202,span=h>wall?(1-(h-wall)/rise)*w:w
  pipe(4,V(-span/2-.115,h,0),V(span/2+.115,h,0),.126)
  for(const s of [-1,1]){
   pipe(4,V(-span/2-.157,h,s*dep/2),V(span/2+.157,h,s*dep/2),.12)
   if(h<wall+.09)pipe(4,V(w*.5*s,h,-dep*.5-.146),V(w*.5*s,h,dep*.5+.146),.123)
  }
 }
 const theta=Math.atan2(rise,w/2),span=(w/2+.59)/cos(theta)
 for(const s of [-1,1]){
  const mid=s*span*.5*cos(theta),top=wall+rise-span*.5*sin(theta)
  box(4,mid,top,0,span+.11,.214,dep+1.26,-s*theta)
  box(1,mid,top+.216,0,span+.31,.391,dep+1.47,-s*theta,.169)
  box(7,mid,top-.08,dep*.5+.652,span+.17,.194,.13,-s*theta)
  for(let i=0;i<28;i++){
   const off=r()*span
   const len=.064+r()**3*.245
   cylinder(1,s*off*cos(theta),wall+rise-off*sin(theta)-.045-len*.5,dep/2+.722,len,.003,.017+r()*.02,5)
  }
 }
 box(1,0,wall+rise+.26,0,.45,.37,dep+1.42,0,.18)
 const smokeX=-w*.235,smokeY=wall+rise+.97
 box(8,smokeX,smokeY-1,-.38,.63,2.24,.63)
 box(8,smokeX,smokeY+.164,-.38,.78,.173,.78)
 box(1,smokeX,smokeY+.29,-.38,.8,.125,.8,0,.06)
 if(on)chimneys.push(V(smokeX,smokeY+.26,-.38).applyMatrix4(toWorld))
 const face=dep/2+.116
 for(let s of [-1,1])windowPane(s*w*.282,1.52,face,1.01,1.14,on && (s===1 || r()>.17))
 windowPane(0,wall+.715,face,.74,.79,on&&r()>.26)
 box(7,0,1.146,face,1.23,2.292,.15)
 box(4,0,1.08,face+.09,1,2.16,.11)
 for(let i=-2;i<=2;i++)box(7,i*.182,1.08,face+.158,.172,2.09,.038)
 cylinder(2,.36,1.1,face+.225,.081,.052)
 for(let i=0;i<3;i++){
  box(4,0,.19-i*.162,face+.35+i*.27,1.65,.24,.31)
  box(1,0,.31-i*.162,face+.35+i*.27,1.68,.112,.35,0,.046)
 }
 if(porch){
  for(const s of [-1,1])cylinder(4,s*.766,1.29,face+1,2.46,.079)
  box(4,0,2.49,face+.58,1.96,.14,1.46)
  box(1,0,2.63,face+.58,2,.22,1.48,0,.1)
 }
 for(const s of [-1,1]){
  const f=V(s*w*.5,0,0).applyMatrix4(toWorld)
  frame(f.x,f.y,f.z,a+s*PI/2)
  for(let j of [-1,1])windowPane(j*dep*.238,1.55,.105,1.04,1.09,on&&r()>.26)
  frame(x,y,-d,a)
 }
}
function fence(x,d,endX,endD,steps){
 frame()
 let last
 for(let i=0;i<=steps;i++){
  const t=i/steps,u=x+(endX-x)*t,v=d+(endD-d)*t
  const p=V(u,height(u,v),-v)
  box(4,u,p.y+.38,-v,.14,1.04,.14)
  box(1,u,p.y+.949,-v,.188,.166,.188,0,.059)
  if(last){
   for(let h of [.265,.726]){
    let a=last.clone().add(V(0,h,0)),b=p.clone().add(V(0,h,0))
    pipe(4,a,b,.065)
    pipe(1,a.add(V(0,.067,0)),b.add(V(0,.067,0)),.05)
   }
  }
  last=p
 }
}
export function village(){
 lantern()
 cabin(-5.43,33,.25,5.75,5.86,2.83,2.12,true,true)
 cabin(6.76,37.5,-.46,6.14,5.71,2.71,2.45,true,false)
 cabin(-12.2,40,.34,5.45,6,2.7,2.11,false,true)
 cabin(-5.53,46,.26,6.37,5.45,2.96,2.13,false,false)
 cabin(7.5,50,-.34,6.16,6.33,2.68,2.21,true,true)
 cabin(-1.06,54.15,-.082,6.58,5.96,3.04,2.52,true,true)
 fence(-1.99,23,-2.14,28,4);fence(-2.14,28,-9.6,27.3,6)
 fence(3.2,25,3.5,31,5);fence(3.5,31,10,30.54,5)
 fence(-1.94,36,-2.05,43,5);fence(3.4,42,3.8,46,3)
 fence(2,48,8.5,48.55,5);fence(-3,48.5,-11,48,6)
 const lightsList=lights.slice(0,24)
 while(lightsList.length<24)lightsList.push(V(100,0,100))
 mesh(scene,geometry(pos,indices,{normal:[ns,3],uv:[uv,2],kind:[ids,1]}),shader(
  vWorld.replace('void main()', 'attribute float kind; varying float k;void main()').replace('tc=uv;', 'tc=uv;k=kind;'),common+`
 varying vec3 p,n;varying vec2 tc;varying float k;
 uniform vec3 wins[24];
 void main(){
  vec3 N=normalize(n),eye=normalize(cameraPosition-p);
  vec3 l=lamp-p;
  float m=sat(dot(N,key));
  float warm=pow(sat(dot(normalize(l),N)),.7)/(.63+dot(l,l)*.21);
  float spec=pow(sat(dot(reflect(-normalize(l),N),eye)),24.);
  vec3 c=vec3(.014,.023,.039)+vec3(.068,.095,.15)*m;
  if(k<.5){
   c+=vec3(.65,.339,.11)*(warm*.47+spec*.8);
  }else if(k<1.5){
   c=vec3(.31,.43,.62)*(.7+.59*m)*(.84+.23*fbm(p.xz*4.))+vec3(.93,.46,.136)*warm*.94;
   c*=.93+.13*noise(p.xz*4.4+p.y);
  }else if(k<2.5){
   c+=vec3(.84,.4,.09)*(.2+warm+spec);
  }else if(k<3.5){
   gl_FragColor=vec4(1.,.945+.055*sin(tc.y*3.141),.643+.29*sin(tc.y*3.141),1.);return;
  }else if(abs(k-5.)<.1){
   float curtain=smoothstep(.22,.42,abs(tc.x-.5))*(.4+.12*sin(tc.x*61.));
   float grad=sin(tc.x*3.14)*sin(tc.y*3.14);
   c=mix(vec3(1.,.39,.075),vec3(1.,.918,.57),grad*.89+tc.y*.31);
   float veil=fbm(tc*17.+p.x);
   float ice=smoothstep(.33,.56,max(abs(tc.x-.5),abs(tc.y-.5))+.14*(veil-.45));
   c*=1.-curtain*.79-.18*ice;
   c+=vec3(.052,.098,.127)*ice*veil;
   gl_FragColor=vec4(mix(c,haze(c,p),.29),1.);return;
  }else if(abs(k-6.)<.1){
   c=vec3(.062,.126,.19)*(.5+tc.y*.53);
  }else{
   float grain=fbm(vec2(p.x*3.+p.z*3.,p.y*54.)+sin(p.x+p.z)*2.);
   c+=vec3(.102,.063,.042)*(.53+.81*grain)*(.6+.74*N.y);
   if(k>6.5)c+=vec3(.054,.045,.041);
   if(k>7.5)c*=vec3(1.,.68,.6);
  }
  if(k>.5 && p.z< -23.){
   for(int i=0;i<24;i++){
    vec3 a=wins[i]-p;
    if(dot(a,a)<7.)c+=vec3(1.,.426,.086)*(.14+sat(dot(N,normalize(a))))*.71*exp(-dot(a,a)*.82);
   }
  }
  gl_FragColor=vec4(haze(c,p),1.);
 }`,{wins:{value:lightsList}}))
}
