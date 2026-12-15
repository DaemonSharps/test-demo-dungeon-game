import * as T from 'three'
import {V,PI,clamp,sin,cos,smooth,seeded,canvas,mesh,shader,geometry,common,lamp,path,hill} from './base.js'
import {height} from './world.js'

// The walker is drawn over the cached colour and depth, before the snow.
export const walkerScene=new T.Scene()
const r=seeded(275),tau=PI*2
const suede=0,wool=1,fleece=2,leather=3,bark=4,heartwood=5,skin=6,metal=7,print=8,knit=9
const tan=0xa06538,brown=0x613720,trim=0xe6c79a,boots=0x645c54,mitt=0x482c21
const leatherBrown=0x4c2819,rope=0xce9a59,fur=0x726257,brass=0xd09b52
const beard=0xd3cfc2,red=0x9e3021,cheek=0xde8b63
const bones=new Map()
const hem=new T.Vector2()
function joint(parent,x=0,y=0,z=0){
 const o=new T.Group()
 parent.add(o);o.position.set(x,y,z)
 return o
}
function stamp(){
 const c=canvas(512,256)
 c.fillStyle='#f8eed3';c.fillRect(0,0,512,256)
 c.strokeStyle=c.fillStyle='#793528'
 c.lineWidth=6;c.strokeRect(10,10,492,236)
 c.lineWidth=2;c.strokeRect(20,20,472,216)
 for(const x of [210,256,302]){
  c.save();c.translate(x,123);c.rotate((x-256)*.007)
  c.beginPath();c.moveTo(0,0);c.lineTo(0,-78);c.stroke()
  for(let i=0;i<5;i++)for(const s of [-1,1]){
   c.beginPath();c.ellipse(7*s,-20-i*13,5,12,s*.71,0,tau);c.fill()
  }
  c.restore()
 }
 c.font='900 82px Georgia, serif';c.textAlign='center'
 c.fillText('ТОЛОКНО',256,210,444)
 return new T.CanvasTexture(c.canvas)
}

function cloth(){
 return shader(`
  uniform vec2 skirt;
  attribute vec4 dye;
  attribute vec3 local;
  varying vec4 fabric;
  varying vec3 wp,N,q;
  varying vec2 uv0;
  void main(){
   vec3 tailored=position;
   // Ease the front and back panels over each thigh, anchored at the belt.
   float side=smoothstep(-.116,.116,position.x);
   float ease=clamp((.02-position.y)/.32,0.,1.06);
   float drape=mix(skirt.x,skirt.y,side);
   tailored.z+=drape*ease;
   tailored.y+=abs(drape)*ease*max(-position.z,0.)*.6;
   wp=(modelMatrix*vec4(tailored,1.)).xyz;
   N=mat3(modelMatrix)*normal;
   uv0=uv;q=local;fabric=dye;
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  }`,common+`
  uniform sampler2D label;
  varying vec4 fabric;
  varying vec3 wp,N,q;
  varying vec2 uv0;
  void main(){
   vec3 norm=normalize(N),v=normalize(cameraPosition-wp);
   vec3 base=fabric.rgb;
   float kind=floor(fabric.a+.5);
   vec2 st=q.xy+q.z*vec2(.73,.38);
   float thread=noise(st*340.);
   float wear=fbm(st*26.);
   float fuzz=0.;
   if(kind==0.){
    base*=.69+.46*wear+.17*thread;fuzz=.28;
   }else if(kind==1.||kind==2.||kind==9.){
    float nap=noise(st*vec2(198.,110.));
    base*=.48+.38*wear+.41*thread+.27*nap;
    if(kind==9.)base*=.93+.07*sin(st.x*930.+2.*sin(st.y*519.));
    fuzz=kind==2.?1.:.53;
   }else if(kind==4.){
    base*=.47+.71*noise(uv0*vec2(43.,7.))+.4*wear;
   }else if(kind==5.){
    float radius=length((uv0-.5)*2.);
    base*=.88+.12*sin(40.*radius+wear*6.)+.19*thread;
    base*=1.-smoothstep(.85,.96,radius)*.64;
   }else if(kind==8.){
    base*=texture2D(label,uv0).rgb*1.21;
   }else if(kind==3.){
    base*=.73+.37*wear+.18*thread;
   }
   vec3 toLamp=lamp-wp;
   float sun=max(0.,dot(norm,key));
   float rim=pow(1.-sat(dot(v,norm)),3.);
   float gold=exp(-dot(toLamp,toLamp)*.054);
   float incidence=max(0.,dot(normalize(toLamp),norm));
   vec3 moonlight=vec3(.39,.474,.63)*(.85+.37*norm.y)+vec3(.405,.486,.62)*sun;
   vec3 tungsten=vec3(1.,.605,.31)*gold*(.27+1.46*incidence);
   float home=smoothstep(42.,49.,-wp.z);
   vec3 c=base*(moonlight+tungsten+vec3(.58,.253,.061)*home*(.4+max(0.,-norm.z)));
   c+=vec3(.75,.35,.086)*home*rim*.48;
   c+=vec3(.135,.162,.22)*rim*(.25+fuzz)*(.62+1.5*sun);
   c+=vec3(1.,.56,.21)*gold*rim*(.09+.42*incidence);
   if(kind==3.||kind==7.){
    float spec=pow(max(0.,dot(reflect(-key,norm),v)),18.);
    c+=vec3(.39,.47,.59)*spec*(kind==7.?1.:.17);
   }
   if(kind<5.||kind==9.){
    float frost=smoothstep(.57,.84,wear*.52+thread*.48)*smoothstep(.43,.92,norm.y);
    c=mix(c,moonlight+tungsten*.7,frost*.88);
   }
   gl_FragColor=vec4(c,1.);
  }`,{label:{value:stamp()},skirt:{value:new T.Vector2()}},{side:T.DoubleSide})
}

// Bake individual stitches, curls and pieces of wood into their moving part.
function part(parent,g,color,kind,x=0,y=0,z=0,rot=null,scale=V(1,1,1)){
 if(!bones.has(parent))bones.set(parent,{pos:[],normal:[],uv:[],local:[],dye:[],index:[]})
 const b=bones.get(parent),offset=b.pos.length/3
 const quat=rot?.isQuaternion?rot:new T.Quaternion().setFromEuler(new T.Euler(...(rot||[0,0,0])))
 const matrix=new T.Matrix4().compose(V(x,y,z),quat,scale)
 const nm=new T.Matrix3().getNormalMatrix(matrix)
 const pt=V(),a=g.attributes
 for(let i=0;i<a.position.count;i++){
  pt.fromBufferAttribute(a.position,i).applyMatrix4(matrix)
  b.pos.push(pt.x,pt.y,pt.z);b.local.push(pt.x,pt.y,pt.z)
  pt.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm)
  b.normal.push(pt.x,pt.y,pt.z)
  b.uv.push(a.uv?.getX(i)??0,a.uv?.getY(i)??0)
  b.dye.push((color>>16)/255,((color>>8)&255)/255,(color&255)/255,kind)
 }
 for(let i=0;i<(g.index?.count??a.position.count);i++)b.index.push(offset+(g.index?g.index.getX(i):i))
}
function finish(chest){
 const mat=cloth()
 for(const [parent,b] of bones){
  const surface=parent===chest?mat.clone():mat
  if(parent===chest)surface.uniforms.skirt.value=hem
  mesh(parent,geometry(b.pos,b.index,{normal:[b.normal,3],local:[b.local,3],uv:[b.uv,2],dye:[b.dye,4]}),surface)
 }
 bones.clear()
}
const ball=new T.SphereGeometry(1,16,12),tuft=new T.SphereGeometry(1,7,5)
function oval(p,c,m,x,y,z,w,h,d,rot,small=false){
 part(p,small?tuft:ball,c,m,x,y,z,rot,V(w,h,d))
}
function line(p,c,m,points,radius,steps=14){
 const curve=new T.CatmullRomCurve3(points.map(a=>V(...a)))
 part(p,new T.TubeGeometry(curve,steps,radius,6),c,m)
}
function band(p,c,m,y,rx,rz,tube,z=0,wave=0){
 const pts=[]
 for(let i=0;i<33;i++){
  const a=i/32*tau
  pts.push([rx*sin(a),y+wave*cos(a),z+rz*cos(a)])
 }
 line(p,c,m,pts,tube,42)
}
// Rings are [elevation, half width, half depth, offset in Z, pleat depth].
function tailor(p,c,m,rows,segments=32){
 const pos=[],idx=[],uv=[]
 rows.forEach(([y,w,d,z=0,fold=0],j)=>{
  for(let i=0;i<segments;i++){
   const a=tau*i/segments
   const gather=1+fold*(sin(a*9+y*7)+.63*cos(a*14-y*4)+.47*sin(a*5))
   pos.push(w*gather*sin(a),y+.005*fold*15*cos(a*7),z+d*gather*cos(a))
   uv.push(i/segments,j/(rows.length-1))
   const b=j*segments+i,e=j*segments+(i+1)%segments
   if(j)idx.push(b-segments,e-segments,b,b,e-segments,e)
  }
 })
 for(let i=1,n=(rows.length-1)*segments;i<segments-1;i++)idx.push(0,i+1,i,n,n+i,n+i+1)
 const g=geometry(pos,idx,{uv:[uv,2]});g.computeVertexNormals()
 part(p,g,c,m)
}
function trimBand(p,c,y,w,d,size,z=0,wave=0){
 band(p,c,fleece,y,w,d,size,z,wave)
 for(let i=0;i<83;i++){
  const a=i*2.4,rad=size*(.35+.46*r())
  oval(p,c,fleece,(w+size*.5)*sin(a),y+(r()-.5)*size+wave*cos(a),z+(d+.5*size)*cos(a),rad,rad*1.17,rad,null,true)
 }
}

function face(p){
 oval(p,cheek,skin,0,.025,-.008,.116,.149,.124)
 oval(p,0xb7afa2,fleece,0,.012,.052,.125,.129,.087)
 for(let j=0;j<52;j++){
  const a=j*.17
  oval(p,[0xc8beac,0x928e87,0xb0a899,0xd4cbbd][j%4],fleece,.107*sin(a),-.013+.017*sin(17*a),.066+.062*cos(a),.017,.067+.023*sin(j),.014,[-.09,0,.16*sin(a)],true)
 }
 oval(p,0xab553d,skin,0,.012,-.13,.027,.037,.036,[-.3,0,0])
 oval(p,0xf29a70,skin,0,-.002,-.154,.025,.02,.025)
 oval(p,beard,fleece,0,-.072,-.075,.111,.095,.086)
 oval(p,0x632e22,skin,0,-.059,-.157,.034,.009,.009)
 for(let s of [-1,1]){
  oval(p,0xd37c57,skin,s*.069,-.001,-.091,.039,.03,.021)
  oval(p,0x672c24,skin,s*.045,.033,-.124,.024,.009,.011,[0,-s*.28,0])
  oval(p,0x201c1a,leather,s*.046,.034,-.131,.01,.009,.008)
  oval(p,0xffedde,skin,s*.043,.037,-.139,.003,.003,.003)
  oval(p,0xf0dfc8,fleece,s*.053,.057,-.122,.044,.014,.017,[0,-s*.31,-s*.02])
  for(let j=0;j<3;j++)line(p,0x9f4f3d,skin,[[s*.064,.029-j*.004,-.121],[s*.079,.026-j*.007,-.105]],.0016,3)
  oval(p,0xe7daca,fleece,s*.034,-.04,-.156,.048,.022,.021,[0,-s*.33,-s*.32])
  oval(p,beard,fleece,s*.095,-.014,-.044,.023,.068,.039)
 }
 for(let j=0;j<65;j++){
  const a=(r()-.5)*2.8,x=.094*sin(a)
  oval(p,[0xc5c1b6,0xe1dfd4,0xb0a79d,0xcacbc1][j%4],fleece,x,-.088+r()*.025,-.057-.076*cos(a),.019,.044+.055*r(),.02,[.21,0,-x*2.26],true)
 }
 // Ushanka with a rolled brim, lowered flaps and stitching.
 tailor(p,0x513b30,leather,[[.076,.14,.15],[.153,.146,.15],[.194,.126,.133],[.211,.073,.092],[.213,.01,.01]])
 trimBand(p,fur,.087,.134,.142,.037)
 oval(p,0x8c7965,fleece,0,.135,-.137,.134,.059,.041)
 for(let s of [-1,1]){
  oval(p,fur,fleece,s*.128,.012,.007,.039,.119,.081,[.06,0,s*.035])
  oval(p,0x523c2f,leather,s*.155,.018,.021,.017,.096,.061)
  line(p,0x33231c,leather,[[s*.139,-.086,.024],[s*.15,-.106,.02],[s*.158,-.12,.042]],.004)
  line(p,0x825c40,leather,[[0,.215,-.04],[s*.11,.206,-.02],[s*.146,.159,.006],[s*.143,.09,.024]],.003)
 }
 for(let i=0;i<36;i++){
  const a=r()*tau
  oval(p,0xd4e1e9,wool,sin(a)*.105,.206+r()*.004,cos(a)*.102,.003+r()*.009,.004,.006,null,true)
 }
}

function coat(p){
 tailor(p,tan,suede,[
  [-.318,.296,.245,.023,.033],[-.256,.288,.226,.018,.042],[-.171,.265,.205,.019,.033],
  [-.058,.249,.198,.013,.029],[.067,.231,.182,0,.031],[.099,.213,.169,0,.017],
  [.154,.22,.173,0,.014],[.18,.238,.187,0,.035],[.216,.237,.184,-.011,.023],
  [.32,.25,.195,-.013,.009],[.428,.268,.185,-.011,.009],[.482,.248,.17,-.015,.009],
  [.53,.164,.147,-.023,.008],[.541,.112,.119,-.027]
 ],56)
 trimBand(p,trim,-.304,.285,.237,.029,.022)
 band(p,brown,leather,-.258,.291,.232,.008,.021)
 // Sheepskin panel piping, patch pockets and horn toggles.
 for(let s of [-1,1]){
  line(p,brown,leather,[[s*.184,-.28,.212],[s*.16,-.05,.17],[s*.123,.124,.139],[s*.145,.29,.145],[s*.178,.452,.128]],.006)
  line(p,0xe1b383,suede,[[s*.172,-.28,.219],[s*.15,-.05,.173],[s*.112,.124,.144],[s*.135,.29,.146],[s*.17,.452,.134]],.003)
  oval(p,0x86502b,suede,s*.197,-.064,-.127,.074,.102,.018,[0,-s*.69,s*.17])
  line(p,trim,fleece,[[s*.146,-.03,-.174],[s*.197,.0,-.136],[s*.243,.025,-.084]],.014)
 }
 line(p,trim,fleece,[[.022,-.303,-.225],[.022,-.071,-.194],[.015,.13,-.167],[.022,.32,-.209],[.012,.471,-.186]],.018)
 line(p,brown,leather,[[0,-.298,.27],[0,-.08,.22],[0,.128,.176],[0,.324,.183],[0,.431,.184]],.006)
 for(let i=0;i<4;i++){
  const y=-.134+i*.166,z=i===1?-.194:-.209
  line(p,leatherBrown,leather,[[-.081,y,z+.013],[0,y,z-.012],[.07,y,z+.008]],.009)
  oval(p,0x382019,leather,.056,y,z,.015,.029,.014)
 }
 tailor(p,leatherBrown,leather,[[.082,.233,.185],[.089,.236,.188],[.149,.236,.188],[.155,.231,.182]])
 for(const h of [.09,.146])band(p,0x996c44,leather,h,.237,.189,.0027)
 line(p,brass,metal,[[-.045,.151,-.193],[.045,.151,-.193],[.045,.085,-.193],[-.045,.085,-.193],[-.045,.151,-.193]],.007)
 trimBand(p,trim,.491,.213,.173,.053,-.021,.034)
 trimBand(p,0xd4ad7e,.536,.177,.155,.044,-.026,.03)
 band(p,red,knit,.57,.147,.147,.043,-.043,.016)
 band(p,0xd15432,knit,.581,.184,.185,.006,-.043,.016)
 for(let s of [-1,1]){
  const strap=[[s*.164,.133,-.145],[s*.192,.345,-.169],[s*.21,.48,-.134],[s*.217,.55,0],[s*.211,.493,.152],[s*.174,.298,.205]]
  line(p,leatherBrown,leather,strap,.024)
  line(p,0xac784b,suede,strap.map(([x,y,z])=>[x+s*.021,y,z]),.004)
  oval(p,brass,metal,s*.195,.341,-.191,.024,.018,.007)
 }
}

function firewood(p){
 const logs=[[0,0],[.095,.008],[-.094,-.01],[.044,.088],[-.054,.077],[.053,-.079],[-.041,-.092]]
 for(const [y,z] of logs){
  const length=.604+r()*.176,rad=.042+r()*.014
  const x=(r()-.5)*.064
  const wall=new T.CylinderGeometry(rad*.94,rad,length,13,5,true)
  const coords=wall.attributes.position
  for(let i=0;i<coords.count;i++){
   const k=1+.071*sin(i%14*4.74+i/65)
   coords.setX(i,coords.getX(i)*k);coords.setZ(i,coords.getZ(i)*k)
  }
  wall.computeVertexNormals()
  part(p,wall,r()>.49?0x804122:0x60351f,bark,x,y,z,[0,0,-PI/2])
  for(const s of [-1,1]){
   const end=x+s*length*.5
   part(p,new T.CircleGeometry(rad*(s>0?.95:1),13),0xf2bc73,heartwood,end,y,z,[0,s*PI/2,0])
   line(p,brown,bark,[[end+s*.001,y+.01,z+.004],[end+s*.001,y+.022,z-.01],[end+s*.001,y+rad*.93,z-.007]],.0018,4)
  }
  for(let i=0;i<6;i++){
   const a=r()*tau
   const x0=x+(r()-.5)*length*.72
   oval(p,0x382119,bark,x0,y+rad*cos(a),z+rad*sin(a),.019,.005,.006,null,true)
  }
  if(y>.08)for(let i=0;i<16;i++){
   oval(p,0xb6c8d5,wool,x+(r()-.5)*length,y+rad*.94,z,.012+r()*.03,.005+r()*.008,.012,null,true)
  }
 }
 for(const s of [-1,1]){
  const bx=s*.188
  for(let j=0;j<3;j++){
   const loop=[]
   for(let i=0;i<=36;i++){
    const a=tau*i/36
    loop.push([bx+(j-1)*.018+.005*sin(2*a),.144*cos(a),.144*sin(a)])
   }
   line(p,j===0?0x996c3c:rope,knit,loop,.01,42)
  }
  oval(p,rope,knit,bx,0,.15,.028,.022,.021)
  line(p,rope,knit,[[bx,0,.153],[bx+s*.033,-.048,.163],[bx+s*.028,-.116,.156]],.006)
 }
 line(p,rope,knit,[[-.183,-.01,.153],[0,.06,.147],[.19,-.01,.151]],.007)
 line(p,rope,knit,[[-.183,-.01,.152],[0,-.076,.152],[.19,-.01,.151]],.008)
}

function sack(p){
 const linen=0xd6b87d
 tailor(p,linen,wool,[
  [-.417,.072,.062],[-.402,.13,.09,0,.033],[-.363,.143,.098,0,.04],[-.28,.133,.096,0,.024],
  [-.19,.12,.086,0,.026],[-.137,.085,.067,0,.06],[-.107,.046,.039,0,.073],
  [-.08,.04,.034],[-.047,.082,.046,0,.14]
 ],44)
 for(let i=0;i<3;i++)band(p,leatherBrown,leather,-.092-i*.008,.046,.039,.005)
 for(let s of [-1,1])line(p,rope,knit,[[s*.027,-.091,.028],[s*.046,-.034,.024],[s*.021,.012,.02],[0,.016,.0]],.007)
 // Curved cloth label, just above the fullest part of the bag.
 const g=new T.PlaneGeometry(.221,.11,18,4),a=g.attributes.position
 for(let i=0;i<a.count;i++){
  const t=a.getX(i)*8.6
  a.setX(i,.134*sin(t));a.setZ(i,.103*cos(t))
 }
 g.computeVertexNormals()
 part(p,g,0xffffff,print,0,-.276,.004)
}

function boot(p,shaft){
 tailor(shaft,boots,wool,[[-.432,.074,.075],[-.361,.07,.074,0,.013],
  [-.286,.076,.077,0,.015],[-.161,.092,.091],[-.134,.096,.095]])
 oval(p,boots,wool,0,-.018,-.003,.075,.072,.085)
 oval(p,boots,wool,0,-.034,-.088,.082,.062,.143)
 oval(p,0x382d24,leather,0,-.082,-.064,.084,.026,.172)
 band(shaft,0x948677,wool,-.141,.093,.092,.011)
 for(let i=0;i<4;i++)line(p,0x271f1a,leather,[[-.059,-.097,-.162+i*.065],[0,-.107,-.162+i*.065],[.059,-.097,-.162+i*.065]],.007,5)
 for(let i=0;i<27;i++){
  const a=tau*i/27
  oval(p,0xabb7c4,wool,.077*sin(a),-.075+r()*.015,-.065+.159*cos(a),.006+r()*.013,.006+r()*.012,.013,null,true)
 }
}

function limbPair(p,upperY,lowerY){
 const upper=joint(p),lower=joint(p),end=joint(p)
 const down=V(0,-1,0)
 // Two segment inverse kinematics. The pole steers knees forward and elbows back.
 function pose(hip,ankle,pole){
  const v=ankle.clone().sub(hip),d=Math.max(v.length(),.001)
  v.normalize()
  const b=(d*d+upperY**2-lowerY**2)/(2*d)
  const bend=pole.addScaledVector(v,-pole.dot(v)).normalize()
  const pivot=hip.clone().addScaledVector(v,b).addScaledVector(bend,Math.sqrt(Math.max(0,upperY**2-b*b)))
  for(const [part,a,z,len] of [[upper,hip,pivot,upperY],[lower,pivot,ankle,lowerY]]){
   const axis=z.clone().sub(a)
   part.position.copy(a)
   part.scale.y=axis.length()/len
   part.quaternion.setFromUnitVectors(down,axis.normalize())
  }
  end.position.copy(ankle)
 }
 return {upper,lower,end,pose}
}

function legsAndArms(root,chest,s){
 const leg=limbPair(root,.402,.401)
 tailor(leg.upper,0x393d38,wool,[[-.424,.084,.083],[-.384,.092,.096],[-.25,.078,.073,0,.02],[-.16,.061,.061],[.008,.055,.055]])
 tailor(leg.lower,0x45473c,wool,[[-.237,.064,.071],[-.158,.085,.085,0,.045],[-.115,.09,.089,.009,.037],[.012,.094,.093]])
 boot(leg.end,leg.lower)
 const arm=limbPair(chest,.295,.26)
 tailor(arm.upper,tan,suede,[[-.321,.077,.081],[-.258,.084,.087,0,.03],[-.187,.09,.097],[-.07,.103,.112],[.02,.101,.105],[.07,.068,.072],[.083,.019,.023]])
 oval(arm.upper,tan,suede,0,-.293,0,.081,.078,.084)
 tailor(arm.lower,tan,suede,[[-.256,.079,.078],[-.163,.079,.077,0,.017],[-.08,.077,.083,0,.032],[.012,.082,.081]])
 trimBand(arm.lower,trim,-.22,.07,.07,.018)
 band(arm.lower,brown,leather,-.184,.079,.077,.005)
 oval(arm.end,mitt,leather,0,-.038,0,.064,.093,.061)
 oval(arm.end,mitt,leather,-s*.041,-.027,-.047,.035,.053,.027)
 return {leg,arm,s}
}

function shadow(root){
 const c=canvas(128,128)
 const grad=c.createRadialGradient(64,64,1,64,64,64)
 grad.addColorStop(0,'rgba(9,12,24,.94)');grad.addColorStop(.52,'rgba(7,11,23,.55)');grad.addColorStop(1,'rgba(7,14,26,0)')
 c.fillStyle=grad;c.fillRect(0,0,128,128)
 const tex=new T.CanvasTexture(c.canvas)
 function shade(opacity){
  const g=new T.PlaneGeometry(1,1,14,14)
  const m=new T.MeshBasicMaterial({map:tex,color:0x22283e,transparent:true,opacity,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})
  const o=mesh(walkerScene,g,m)
  o.frustumCulled=false
  return (x,z,w,d,angle=0)=>{
   const a=g.attributes.position
   for(let j=0;j<a.count;j++){
    const dx=(g.attributes.uv.getX(j)-.5)*w,dz=(g.attributes.uv.getY(j)-.5)*d
    const px=x+dx*cos(angle)+dz*sin(angle),pz=z+dz*cos(angle)-dx*sin(angle)
    a.setXYZ(j,px,height(px,-pz)+.017,pz)
   }
   a.needsUpdate=true
  }
 }
 const cast=shade(.41),contact=shade(.54),feet=[shade(.81),shade(.81)]
 return (legs,angle)=>{
  const {x,z}=root.position
  const light=lamp.distanceTo(root.position)
  const k=Math.exp(-.053*(light**2))
  const dir=Math.atan2(k*(x-lamp.x)-.52*(1-k),k*(z-lamp.z)+(1-k))
  cast(x+.52*sin(dir),z+.52*cos(dir),.82,2.1,dir)
  contact(x,z,.96,.96,angle)
  legs.forEach(({leg},j)=>{
   const p=leg.end.getWorldPosition(V())
   feet[j](p.x,p.z-.055,.31,.52,angle)
  })
 }
}

function exhale(head){
 const mat=shader(`
  attribute vec2 seed;
  uniform vec3 mouth;
  uniform float t,wind;
  uniform vec2 res;
  uniform vec3 forward;
  varying float a;
  void main(){
   float k=mod(t-1.04*seed.x,3.8)*.6;
   vec3 p=mouth+forward*(.37*k+.06*seed.x);
   p.y+=k*(.28+seed.y*.22);
   p.x+=(seed.y-.5)*k*.22+wind*k*k;
   vec4 v=viewMatrix*vec4(p,1.);
   gl_Position=projectionMatrix*v;
   a=.033*smoothstep(0.,.24,k)*(1.-smoothstep(.26,1.,k));
   gl_PointSize=(.076+.28*k)*res.y/max(.3,-v.z);
  }`,`
  varying float a;
  void main(){
   gl_FragColor=vec4(.8,.87,.98,a*(1.-smoothstep(0.,.5,length(gl_PointCoord-.5))));
  }`,{mouth:{value:V()},forward:{value:V()}},{transparent:true,depthWrite:false})
 const points=new T.Points(geometry(new Float32Array(54),null,{seed:[Array.from({length:36},()=>r()),2]}),mat)
 points.frustumCulled=false
 walkerScene.add(points)
 return ()=>{
  head.localToWorld(mat.uniforms.mouth.value.set(0,-.058,-.178))
  mat.uniforms.forward.value.set(0,0,-1).transformDirection(head.matrixWorld)
 }
}

export function forester(){
 const root=joint(walkerScene),chest=joint(root)
 const head=joint(chest,0,.685,-.086)
 const pack=joint(chest,0,.341,.373)
 const hands=[-1,1].map(s=>legsAndArms(root,chest,s))
 const bag=joint(hands[0].arm.end,-.021,-.08,0)
 const shadows=shadow(root),breathing=exhale(head)
 face(head);coat(chest);firewood(pack);sack(bag)
 finish(chest)
 let gait=0,phase=.08
 return function animate(d,offset,speed,dt,t){
  const pace=clamp(Math.abs(speed)*1.48)
  gait+=(pace-gait)*(1-Math.exp(-dt*9))
  const x=path(d)+offset
  const az=-Math.atan2(path(d+.6)-path(d-.6),1.2)
  root.position.set(x,hill(d),-d);root.rotation.y=az
  phase=(phase+speed*dt/1.16+1)%1
  const wave=sin(phase*tau),rock=cos(phase*tau)
  const breath=sin(t*1.65)
  const lift=.894-.027*gait+.021*gait*(-cos(phase*2*tau))
  chest.position.set(-.017+.032*wave*gait,lift+.0035*breath,0)
  chest.rotation.set(-.183+.023*rock*gait+.01*breath,-.085*rock*gait,.035+.037*wave*gait)
  head.rotation.set(.091+.026*sin(t*1.1)+.031*wave*gait+.098*smooth(43,48,d),.19*sin(.37*t)+.079*sin(t*1.31),-.03)
  pack.rotation.set(.02*wave*gait,-.37,.204+.029*rock*gait)
  for(const {leg,arm,s} of hands){
   const u=(phase+(s<0?.5:0)+10)%1
   const swing=clamp((u-.5)*2),flight=sin(swing*PI)
   const z=(u<=.5?u*1.16-.29:.29-.58*smooth(0,1,swing))*gait+.043*s*(1-gait)
   const side=s*(.112+.015*flight*gait)
   const px=x+side*cos(az)+z*sin(az),pd=d+side*sin(az)-z*cos(az)
   const foot=V(side,height(px,pd)-hill(d)+.102+.123*flight*gait,z)
   leg.pose(V(s*.107+chest.position.x,lift,0),foot,V(s*.08,0,-1))
   leg.end.rotation.set((-.32+.53*swing)*flight*gait,-s*.107,0)
   const knee=leg.lower.position.clone().sub(chest.position).applyQuaternion(chest.quaternion.clone().invert())
   hem.setComponent(s<0?0:1,clamp(.318*knee.z/Math.max(.24,-knee.y)-.04,-.40,.17))
   const arc=s<0?.088:.195
   const hand=V(s*(s<0?.419:.361),-.05+.021*wave*wave*gait-.012*s,-.043+s*arc*rock*gait)
   arm.pose(V(s*.247,.442,0),hand,V(s*.62,.05,1))
   arm.end.rotation.set(.16,.05*s,.0)
  }
  bag.rotation.set(.096*wave*gait-.012,.16+.15*rock*gait,-.047+.073*wave*gait)
  root.updateMatrixWorld(true)
  shadows(hands,az);breathing()
 }
}
