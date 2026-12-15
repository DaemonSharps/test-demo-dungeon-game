import * as T from 'three'
import {V,common,vWorld,mesh,shader,geometry,scene,lights,path,hill,sin,cos,abs,min,max,sqrt,exp,PI,smooth,canvas,seeded,lamp} from './base.js'

export function night(){
 const dome=mesh(scene,new T.SphereGeometry(160,48,32),shader(vWorld,common+`
 varying vec3 p;
 void main(){
  vec3 ray=normalize(p-cameraPosition);
  float h=max(0.,ray.y);
  vec2 uv=ray.xz/(h+.125);
  float d=distance(ray,moon);
  float high=exp(-h*4.);
  vec3 sky=mix(vec3(.016,.043,.115),vec3(.195,.31,.48),high);
  sky+=vec3(.055,.078,.115)*exp(-d*d*3.);
  vec2 st=ray.xy/(.7+abs(ray.z))*550.;
  vec2 cell=floor(st);
  float k=hash(cell);
  float star=smoothstep(.994,1.,k)*(1.-smoothstep(.0,.45,length(fract(st)-.5)));
  sky+=star*(.37)*smoothstep(.04,.3,h);
  vec2 u=uv*vec2(1.94,4.)+vec2(.01,0.);
  float clouds=smoothstep(.34,.77,fbm(u+1.6*fbm(u*.8))*.78+.22*fbm(u*3.));
  sky+=mix(vec3(.078,.091,.13),vec3(.28,.29,.315),exp(-d*4.))*clouds;
  sky+=vec3(.18,.22,.255)*exp(-d*6.)+vec3(.49,.54,.56)*exp(-d*27.);
  float r=.033;
  vec2 q=(ray.xy-moon.xy)/r;
  float maria=fbm(q*2.15+8.1)*.66+.34*fbm(q*10.);
  float rock=smoothstep(.44,.67,maria);
  vec3 disc=vec3(1.,1.,.959)-vec3(.176,.15,.105)*rock-.053*pow(min(1.,d/r),6.);
  sky=mix(sky,disc,1.-smoothstep(r-.0007,r+.0007,d));
  sky+=vec3(.14,.125,.14)*exp(-h*14.);
  float az=atan(ray.x,-ray.z);
  for(int i=0;i<3;i++){
   float b=float(i);
   float y=.049+.033*b+.068*sin(az*5.+b*.5-1.6)+.036*sin(az*12.+b)+.08*(fbm(vec2(az*26.,b))-.48);
   float edge=y+.012*noise(vec2(az*820.,b));
   sky=mix(sky,vec3(.092,.16,.265)+(.094-.043*b)+.09*(ray.y-y),1.-smoothstep(edge-.001,edge+.001,ray.y));
  }
  gl_FragColor=vec4(sky+(hash(gl_FragCoord.xy)-.5)*.009,1.);
 }`,{},{side:T.BackSide,depthWrite:false}))
 dome.renderOrder=3
 return dome
}

const seed=seeded(572),vals=Array.from({length:65536},()=>seed()-.5)
function n(x,z){
 const a=Math.floor(x),b=Math.floor(z),s=smooth(0,1,x-a),t=smooth(0,1,z-b)
 const i=(b*256+a)&65535
 return (vals[i]*(1-s)+vals[(i+1)&65535]*s)*(1-t)+(vals[(i+256)&65535]*(1-s)+vals[(i+257)&65535]*s)*t
}
export function width(d){return .67+.087*sin(d*1.42)+.083*sin(d*2.147)+.115*n(.4,d*3.2)}
export function height(x,d){
 const u=x-path(d),a=abs(u),edge=a-width(d)+.105*n(x*5,d*5)
 const rough=.026*n(4*x,4*d)+.009*n(12*x,d*12)
 const bank=.56+.37*n(x*.65,d*.6)+.18*n(x*1.36,d*1.36)+.18*n(x*.2,d*.37)
 const fringe=.136*exp(-((edge-.27)**2)*13)*(1+.9*n(4*x,d*3))
 return hill(d)+smooth(-.13,1.22,edge)*bank+fringe+rough+
  (.145*n(x*1.8,d*1.8)+.53*n(x*.47,d*.47)+.56*n(x*.16,d*.16))*smooth(1.4,4.7,a)
  +smooth(4,12,a)*(.84+1.1*n(x*.23,d*.23))*(1-smooth(21,33,d))
}

function footprints(){
 const ctx=canvas(384,4096),r=seeded(77)
 ctx.fillStyle='#000';ctx.fillRect(0,0,384,4096)
 for(let row=0;row<4;row++){
  let step=0
  for(let d=-5;d<59;d+=.44+r()*.19){
   const side=step++%2?1:-1
   const x=(row===3?0:(row-1.6)*.19)+sin(d*.98+row)*.11+side*.12+r()*.06-.03
   ctx.save();ctx.translate(192+x*64,(d+5)*64);ctx.rotate(side*.15+(r()-.5)*.42+PI*(row%2))
   const shade=row===3?.91:.16+.245*r()
   ctx.fillStyle='rgba(255,255,255,'+shade+')'
   ctx.shadowBlur=3;ctx.shadowColor='white'
   ctx.beginPath();ctx.ellipse(0,3.8,3.38,6.1,0,0,PI*2);ctx.fill()
   ctx.beginPath();ctx.roundRect(-2.87,-8.4,5.74,5.5,1.8);ctx.fill()
   ctx.shadowBlur=0;ctx.fillStyle='rgba(20,20,20,.32)'
   for(let j=0;j<4;j++)ctx.fillRect(-2,1.8+j*1.6,4,.65)
   for(let j=0;j<25;j++){ctx.fillStyle='rgba(255,255,255,'+r()*.4+')';ctx.fillRect((r()-.5)*12,(r()-.5)*21,r()*2,r()*2)}
   ctx.restore()
  }
 }
 const tex=new T.CanvasTexture(ctx.canvas);tex.flipY=false;tex.anisotropy=2
 return tex
}

const shadow=canvas(1024,2048)
shadow.fillStyle='#fff';shadow.fillRect(0,0,1024,2048)
shadow.setTransform(32,0,0,32,512,192)
export function shade(x,d,w,h,strength,angle=0){
 shadow.save();shadow.translate(x,d);shadow.rotate(angle);shadow.scale(w,h)
 const g=shadow.createRadialGradient(0,0,0,0,0,1)
 g.addColorStop(0,'rgba(0,0,0,'+strength+')');g.addColorStop(1,'rgba(0,0,0,0)')
 shadow.fillStyle=g;shadow.fillRect(-1,-1,2,2);shadow.restore()
}

export function ground(){
 const b=new T.CanvasTexture(shadow.canvas);b.flipY=false
 const pos=[],uv=[],indices=[],lines=[]
 for(let i=0;i<=148;i++){
  const a=i/74-1
  lines.push(a*3.96+Math.sign(a)*26*pow8(abs(a)))
 }
 function pow8(t){return t*t*t*t*t*t*t*t}
 const stride=lines.length
 for(let j=0;j<=748;j++){
  const d=-9+j*.091+max(0,j-686)**2*.008
  for(let i=0;i<stride;i++){
   const u=lines[i],x=u+path(d)
   pos.push(x,height(x,d),-d);uv.push(u,abs(u)-width(d))
   const k=j*stride+i
   if(i*j)indices.push(k-stride-1,k-stride,k,k,k-1,k-stride-1)
  }
 }
 const g=geometry(pos,indices,{uv:[uv,2]});g.computeVertexNormals()
 const lamps=lights.slice(0,24).map(({x,y,z})=>V(x,y,z))
 while(lamps.length<24)lamps.push(V(100,0,100))
 mesh(scene,g,shader(vWorld,common+`
 varying vec3 p,n;
 varying vec2 tc;
 uniform sampler2D tracks,ao;
 uniform vec3 wins[24];
 void main(){
  vec2 st=p.xz;
  vec2 uv=vec2(tc.x/6.+.5,(5.-p.z)/64.);
  vec3 dir=p-cameraPosition;
  
  float shadow=texture2D(ao,vec2(p.x/32.+.5,(6.-p.z)/64.)).x;
  float f=noise(st*9.);
  float surface=fbm(st*1.6);
  float footway=1.-smoothstep(-.28,.25,tc.y+(f-.5)*.26);
  vec2 cut=uv+vec2((f-.5)*.004,(noise(st*26.)-.5)*.00044);
  vec2 stepSize=vec2(.0013,.00012);
  float boot=.40*texture2D(tracks,cut).r+.15*(
    texture2D(tracks,cut+stepSize).r+texture2D(tracks,cut-stepSize).r+
    texture2D(tracks,cut+vec2(stepSize.x,-stepSize.y)).r+texture2D(tracks,cut+vec2(-stepSize.x,stepSize.y)).r);
  boot*=footway;
  vec2 micro=texture2D(rn,st*.28).rg-.5;
  float ruts=(noise(st*13.)-.45)*.025*footway;
  float h=ruts-boot*.018+f*.003;
  vec3 N=normalize(n),dx=dFdx(p),dy=dFdy(p);
  vec3 ax=cross(dy,N),ay=cross(N,dx);
  float det=dot(dx,ax);
  vec3 grad=(dFdx(h)*ax+dFdy(h)*ay)*sign(det)/max(abs(det),.0000005);
  N=normalize(N-grad+vec3(micro.x,0.,micro.y)*(.145+.225*footway));
  vec3 L=normalize(lamp-p);
  float m=sat(dot(N,key));
  float moonlight=(.42+.55*m+.15*surface)*(.42+.58*shadow)*(.72+.28*N.y);
  moonlight*=1.-smoothstep(2.5,8.,abs(tc.x))*.44;
  vec3 snow=vec3(.353,.49,.688)*moonlight+vec3(.022,.048,.095);
  float lit=pool(p)*(.8+.2*shadow);
  float shine=sat(dot(L,N));
  vec3 warm=vec3(1.,.62,.27)*lit*(.29+1.04*shine);
  snow=mix(snow,vec3(.195,.143,.124),smoothstep(.0,.85,lit));
  vec2 away=p.xz-lamp.xz;
  float post=(1.-smoothstep(.041,.15+.042*length(away),abs(away.y)))*smoothstep(.71,.81,-away.x);
  snow+=warm*(1.-post*.76)*(.53+.47*shadow);
  snow+=vec3(.109,.054,.008)*exp(-dot(away,away)*.102);
  snow*=mix(.42,1.,smoothstep(.084,.28,length(away+vec2(.76,0.))));
  if(p.z < -21.){
   for(int i=0;i<24;i++){
    vec3 u=wins[i]-p;
    if(dot(u,u)<24.)snow+=vec3(.92,.434,.11)*max(0.,dot(N,normalize(u)))*exp(-dot(u,u)*.19);
   }
  }
  float sparkle=texture2D(rn,st*.511).b;
  float glint=pow(max(0.,dot(reflect(normalize(dir),N),key)),12.);
  snow+=smoothstep(.82,1.,sparkle)*(.07+glint*.48+lit*.12);
  float rim=exp(-pow(abs(tc.y-.095)*4.,2.));
  snow*=(1.-.08*footway-.124*rim-.36*boot)*(.94+.12*surface);
  snow+=vec3(.028,.046,.078)*pow(1.-sat(dot(N,-normalize(dir))),3.);
  gl_FragColor=vec4(haze(snow,p)+(hash(gl_FragCoord.xy)-.5)*.018,1.);
 }`,{tracks:{value:footprints()},ao:{value:b},wins:{value:lamps}}))
}
