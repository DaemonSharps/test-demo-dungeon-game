import * as T from 'three'
import {V,PI,common,mesh,shader,geometry,scene,path,sin,cos,abs,min,max,sqrt,canvas,seeded,lamp} from './base.js'
import {height,shade} from './world.js'
const r=seeded(3070601413),varied=k=>(r()*2-1)*k
// Paint a pine from the ground up. Each spray has an underside of needles,
// a broken cap of snow and tufts hanging from its lower edge.
const brush=seeded(2815)
export function pineMap(style){
 const r=brush,varied=k=>(r()*2-1)*k
 const c=canvas(768,1792),size=c.canvas.height
 const lean=varied(36),thin=style%3===0,base=thin?.73:.926
 const X=y=>384+lean*(1-y/size)
 function stroke(x,y,u,v,w,color){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
 }
 function tuft(x,y,len,dx,fall,tint,load){
  const u=x+len*dx,v=y+fall*len
  const dark=8+r()*18+tint*10
  stroke(x,y,u,v,len*.24,'rgb('+dark+','+dark+','+dark+')')
  for(let i=0;i<16;i++){
   let f=r(),a=x+(u-x)*f,b=y+(v-y)*f
   let size=len*(.12+r()*.33)*(1-.6*f)
   stroke(a,b,a+(dx+varied(.9))*size,b+size*(r()*1.7-.7),.6+size*.088,'#191919')
  }
  if(r()>load)return
  const light=(.42+.47*tint+r()*.22)*195
  for(let i=0;i<6;i++){
   const f=i/6,rad=len*(1-f*.63)*(.13+r()*.16)
   const a=x+(u-x)*f,b=y+(v-y)*f-len*.125+varied(2)
   const h=light+varied(21)
   c.fillStyle='rgb('+h+','+h+','+h+')'
   c.beginPath();c.ellipse(a,b,rad*1.45,rad,dx*.32,0,PI*2);c.fill()
  }
 }
 c.lineCap='round'
 for(let i=0;i<110;i++){
  const y=size-i*16
  stroke(X(y),y,X(y-17),y-17,1+(y/size)*34,'#181818')
  stroke(X(y)-y/size*13,y,X(y-17)-(y-17)/size*13,y-17,y/size*5,'#414141')
 }
 for(let i=0;i<40;i++){
  let y=base*size*(1-i/40)+varied(13)
  const span=324*(.082+.918*(y/size)**.72)*(thin?.82:1)
  const layers=thin?4:6
  for(let j=0;j<layers;j++){
   if(r()<.1)continue
   const x=X(y),s=j%2?1:-1,dx=s*(j<2?(.77+r()*.32):(.05+r()*.82))
   const length=span*(.7+r()*.4)
   const drop=.12+r()*.44+.19*(1-abs(dx))-.44*(1-y/size)
   let a=x,b=y+varied(17)
   const glow=.18+.49*r()+(dx<0?.21:.07)
   for(let k=1;k<=13;k++){
    const f=k/13, u=x+dx*length*f, v=y+length*(drop*f+.106*sin(f*PI))+varied(5)
    stroke(a,b,u,v,10*(1-f)+1,'#111111')
    const rad=(span*.112+16)*(1.12-.63*f)
    for(let o=0;o<3;o++){
     const side=o===0?-s:s
     tuft(u,v,rad*(r()*.56+.6),side*(r()*.67+.38),r()*.99+(o===1?-.7:.18),glow*(o===2?1:.75),.36+glow*.42)
    }
    a=u;b=v
   }
  }
 }
 for(let j=0;j<20;j++)tuft(X(55),54+r()*14,r()*38+12,varied(.57),-1,.85,.66)
 const tex=new T.CanvasTexture(c.canvas)
 tex.anisotropy=2
 return tex
}

async function forest(){
 const maps=await Promise.all(PINES.map(async url=>{
  const image=new Image()
  image.src=url
  await image.decode()
  const texture=new T.Texture(image)
  texture.needsUpdate=true
  return texture
 }))
 const trees=maps.map(()=>[])
 function tree(x,d,h,w){
  const id=Math.floor(r()*maps.length)
  const twist=d>56?varied(.48):varied(.18)-Math.sign(x)*(.23+r()*.31)
  if(d>57) h*=.65
  if(d<27 && d>0 && x<0) x=Math.min(x,-4.13-w*.31)
  if(d<26&&x>0)x=Math.max(x,3.8+w*.32)
  const y=height(x,d)-.32
  trees[id].push([x,y,-d,w*(r()<.5?-1:1),h,twist,r()])
  if(abs(x)<12){
   shade(x,d,w*.42,w*.42,.77)
   shade(x-1,d-2.7,w*.35,h*.55,.39,-.42)
  }
 }
 for(let sign of [-1,1]){
  for(let i=0;i<68;i++){
   const d=-6+r()*80
   const edge=5.1+9.4*Math.min(1,Math.max(0,(d-18)/13))
   const x=sign*(edge+r()*14)+path(d)*.46
   const h=9+r()*14
   tree(x,d,h,h*(.41+r()*.22))
  }
  for(let d=-3;d<25;d+=2.1+r()*2.2){
   const h=9+r()*8
   tree(sign*(4.75+r()*2.3+max(0,d-18)*.57)+path(d)*.7,d,h,h*.515)
  }
  for(let i=0;i<38;i++){
   const d=-3+r()*29,h=1.35+r()*5.55
   const x=sign*(3.46+r()*3.43+max(0,d-19)*.73)+path(d)*.61
   tree(x,d,h,h*(.46+r()*.22))
  }
  for(let i=0;i<20;i++){
   const d=26+r()*37,h=4+r()*9
   tree(sign*(10+r()*7),d,h,h*.55)
  }
  for(let i=0;i<40;i++){
   const h=7+r()*12
   tree(sign*r()*25,60+r()*13,h,h*.55)
  }
 }
 for(let i=0;i<45;i++)tree(varied(18),-6-r()*2,8+r()*10,4+r()*4)
 trees.forEach((list,i)=>{
  list.sort((a,b)=>a[2]*a[2]+a[0]*a[0]-b[2]*b[2]-b[0]*b[0])
  const pos=[],uv=[],colors=[],idx=[]
  for(const [x,y,z,w,h,ang,k] of list){
   let a=pos.length/3
   for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
    const dx=(u-.5)*w
    pos.push(x+dx*cos(ang),y+h*v,z-dx*sin(ang))
    uv.push(u,v);colors.push(k)
   }
   idx.push(a,a+1,a+2,a,a+2,a+3)
  }
  mesh(scene,geometry(pos,idx,{uv:[uv,2],tint:[colors,1]}),shader(`
   varying vec3 p;varying vec2 tc;varying float k;
   attribute float tint;
   void main(){
    p=position;tc=uv;k=tint;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,common+`
   varying vec3 p;varying vec2 tc;varying float k;uniform sampler2D pine;
   void main(){
    vec4 leaf=texture2D(pine,tc);
    if(leaf.a<.41)discard;
    float s=leaf.r*leaf.a*(.81+.28*noise(p.xy*15.));
    vec3 c=vec3(.007,.018,.037)+vec3(.246,.364,.53)*s*(.55+.45*k)*(.53+.47*smoothstep(.02,.5,tc.y));
    c+=vec3(.052,.073,.105)*smoothstep(.2,1.,tc.y);
    float d=distance(lamp,p);
    c+=vec3(.83,.45,.17)*(.1+s)*exp(-d*d*.094)*(.31+.69*k);
    gl_FragColor=vec4(haze(c,p),1.);
   }`,{pine:{value:maps[i]}},{side:T.DoubleSide})).renderOrder=2
 })
}

const wood=[],ids=[],data=[]
// Tapered polygon tubes carry branch thickness and the depth of the snow cap.
function limb(a,b,r1,r2,sides,cap){
 const axis=b.clone().sub(a).normalize()
 const right=V(0,0,1).cross(axis).normalize()
 const front=axis.clone().cross(right)
 const start=wood.length/3
 const color=.55+r()*.45
 for(let j=0;j<sides;j++){
  const s=j*2*PI/sides,u=right.clone().multiplyScalar(cos(s)).addScaledVector(front,sin(s))
  for(let t=0;t<2;t++){
   const h=t?b:a,radius=t?r2:r1
   const snow=max(0,u.y)*cap
   wood.push(h.x+u.x*radius,h.y+u.y*radius+snow,h.z+u.z*radius)
   data.push(u.x,u.y,u.z,Math.min(1,snow*100)*color)
  }
  const i=start+j*2,k=start+((j+1)%sides)*2
  ids.push(i,i+1,k,k,i+1,k+1)
 }
}
function linden(x,d){
 const y=height(x,d)-.18,z=-d
 const root=V(x,y,z),fork=V(x+varied(.055),y+1.53+varied(.08),z)
 limb(root,fork,.116,.066,9,.01)
 shade(x,d,.82,.79,.96);shade(x,d,.33,.31,.98)
 shade(x-.42,d-.96,.14,1.73,.42,-.45)
 const crown=V(x,y+2.55,z)
 function grow(a,dir,len,radius,level){
  const b=a.clone().addScaledVector(dir,len)
  limb(a,b,radius,radius*.49,level>2?6:4,level*.009+.016)
  if(level<=0){limb(b,b.clone().addScaledVector(dir,.12).add(V(varied(.11),.116,varied(.115))),.005,.001,3,.008);return}
  const children=level===3?3:4
  for(let j=0;j<children;j++){
   const q=dir.clone().add(V(varied(.71),.1+varied(.69),varied(.71))).normalize()
   q.y=max(q.y,level===4?.23:-.43)
   if(b.distanceTo(crown)>1.1)q.addScaledVector(crown.clone().sub(b),.47)
   grow(b,q.normalize(),len*(.56+r()*.22),radius*.54,level-1)
  }
 }
 for(let j=0;j<9;j++){
  const a=j*2.4
  grow(fork,V(cos(a),.58+r()*1.03,sin(a)).normalize(),.59+r()*.14,.041,3)
 }
 // Wooden stakes and dark ties left by the gardeners.
 for(let k of [-1,1]){
  const foot=V(x+.24*k,y,z)
  limb(foot,foot.clone().add(V(0,1.29,0)),.033,.033,6,.007)
  for(const up of [1.01,1.09])limb(V(x,y+up,z),foot.clone().add(V(0,up+.028,0)),.017,.017,5,.008)
 }
}

function weeds(){
 for(let i=0;i<275;i++){
  const d=r()*55,side=r()<.5?-1:1,x=path(d)+side*(1.24+r()**1.5*4)
  const count=3+r()*9,scale=(.035+.244*r()**2)
  for(let j=0;j<count;j++){
   const a=V(x+varied(.12),0,-d+varied(.12));a.y=height(a.x,-a.z)-.038
   const h=(.42+r()*.86)*scale
   const b=a.clone().add(V(varied(h*.41),h,varied(.085)))
   limb(a,b,.0045,.0013,3,0)
   if(r()>.64)limb(b,b.clone().add(V(.018,.034,.017)),.011,.005,3,.011)
  }
 }
}
export async function trees(){
 await forest()
 for(let i=0;i<6;i++)linden(3.47+i*.015,5.15+i*3.74)
 weeds()
 mesh(scene,geometry(wood,ids,{info:[data,4]}),shader(`
  attribute vec4 info;varying vec4 v;varying vec3 p;
  void main(){p=position;v=info;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}
 `,common+`
  varying vec4 v;varying vec3 p;
  void main(){
   vec3 N=normalize(v.xyz);
   float ice=smoothstep(.02,.42,v.w);
   float m=max(0.,dot(N,key));
   vec3 c=mix(vec3(.037,.045,.066)+m*vec3(.087,.11,.14),vec3(.37,.478,.65)*(.74+.45*m),ice);
   vec3 l=lamp-p;
   c+=vec3(1.,.56,.218)*(.3+.67*ice)*(.34+.78*max(0.,dot(normalize(l),N)))*exp(-dot(l,l)*.039);
   gl_FragColor=vec4(haze(c,p),1.);
  }`,{},{side:T.DoubleSide}))
}
