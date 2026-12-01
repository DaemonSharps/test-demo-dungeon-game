/* Continuous, reusable café characters. The body is one welded surface, bound
   to a small skeleton; hair and facial details are ordinary bone attachments. */

import {createCustomerFace,CUSTOMER_HEAD_SHAPES} from './customer-face.js?v=20261201-guest-portraits';

export const CUSTOMER_PROFILES = Object.freeze([
  Object.freeze({id:'mira',name:'Мира',ageGroup:'adult',appearance:'charcoal-knit-blunt-bob',heightScale:.99,width:.94,headScale:1,
    skin:'#d8a788',top:'#474e50',pants:'#746456',hair:'#342721',iris:'#625040',accent:'#383f40',shoes:'#47382f',
    sole:'#342a24',cuff:'#3c4544',style:'sweater',hairStyle:'blunt-bob',smoothShading:true,headTop:9.25}),
  Object.freeze({id:'lev',name:'Лев',ageGroup:'adult',appearance:'light-denim-ginger-curls',heightScale:1.045,width:1.12,headScale:.98,
    skin:'#e0aa88',top:'#6c94a7',pants:'#61554d',hair:'#a15e39',iris:'#6b7b76',accent:'#e9d8bd',shoes:'#604b3d',
    sole:'#3f3028',cuff:'#587d90',style:'overshirt',hairStyle:'short-curls',beard:'#a16840',smoothShading:true,headTop:9.35}),
  Object.freeze({id:'asya',name:'Ася',ageGroup:'adult',appearance:'dark-knit-white-crop',heightScale:.965,width:1.02,headScale:1,
    skin:'#d0a181',top:'#584c46',pants:'#51544e',hair:'#c6bdb0',iris:'#746951',accent:'#6c5a51',shoes:'#584136',
    cuff:'#49403c',style:'sweater',hairStyle:'silver-crop',glasses:'square',glassesColor:'#6e5548',mature:true,smoothShading:true,headTop:9.25}),
  Object.freeze({id:'danya',name:'Даня',ageGroup:'child',appearance:'brick-striped-sweater-short-hair',heightScale:.84,width:.88,headScale:1.08,
    skin:'#bd8562',top:'#97443d',pants:'#465865',hair:'#3b2b24',iris:'#543b27',accent:'#69342f',shoes:'#a4513d',
    cuff:'#6d3732',style:'sweater',hairStyle:'short-fringe',stripe:'#d9a77d',smoothShading:true,headTop:9.18}),
  Object.freeze({id:'nika',name:'Ника',ageGroup:'adult',appearance:'black-knit-afro-gold-hoops',heightScale:.985,width:.98,headScale:.97,
    skin:'#8f5a43',top:'#4b3b40',pants:'#7a6050',hair:'#312420',iris:'#4b3225',accent:'#5f4844',shoes:'#513a32',
    cuff:'#423337',style:'sweater',hairStyle:'afro',earrings:'#c7a361',earringSize:1.34,smoothShading:true,headTop:9.56}),
  Object.freeze({id:'timur',name:'Тимур',ageGroup:'adult',appearance:'charcoal-shirt-side-part-glasses',heightScale:1.06,width:.97,headScale:1,
    skin:'#c79171',top:'#383a41',pants:'#695c51',hair:'#312823',iris:'#4d372a',accent:'#50505a',shoes:'#453a34',
    sole:'#322b29',cuff:'#353643',style:'overshirt',hairStyle:'neat-part',glasses:'square',glassesColor:'#66574f',smoothShading:true,headTop:9.23}),
  Object.freeze({id:'rita',name:'Рита',ageGroup:'adult',appearance:'dark-jacket-blonde-pixie',heightScale:.97,width:.94,headScale:1,
    skin:'#d6a082',top:'#53424c',pants:'#62534f',hair:'#bc9b6b',iris:'#6a796f',accent:'#302c35',shoes:'#503a35',
    sole:'#352a27',cuff:'#493a42',style:'coat',hairStyle:'pixie',earrings:'#bb9868',earringSize:.65,smoothShading:true,headTop:9.19}),
  Object.freeze({id:'oleg',name:'Олег',ageGroup:'adult',appearance:'earth-coat-bald-white-beard',heightScale:1.025,width:1.13,headScale:1.01,
    skin:'#c79476',top:'#765944',pants:'#56504d',hair:'#b9ada1',iris:'#736654',accent:'#514441',shoes:'#594438',
    sole:'#382e29',cuff:'#5c483b',style:'coat',hairStyle:'bald',beard:'#c9bfb1',beardLength:1.12,mature:true,smoothShading:true,headTop:9.0}),
  Object.freeze({id:'sasha',name:'Саша',ageGroup:'adult',appearance:'denim-jacket-short-shag',heightScale:.995,width:.92,headScale:1,
    skin:'#d0a182',top:'#607b8b',pants:'#45474f',hair:'#49352d',iris:'#5d6150',accent:'#40383c',shoes:'#625044',
    sole:'#382f2a',cuff:'#536978',style:'overshirt',hairStyle:'short-shag',smoothShading:true,headTop:9.27}),
  Object.freeze({id:'maks',name:'Макс',ageGroup:'adult',appearance:'ivory-hoodie-headphones-backpack',heightScale:1.04,width:.99,headScale:.98,
    skin:'#e0ac8d',top:'#e7d4be',pants:'#4f4f59',hair:'#573629',iris:'#665244',accent:'#d7ba99',shoes:'#67584b',
    sole:'#4a423b',style:'hoodie',hairStyle:'curtain-part',glasses:'rounded-square',accessories:'backpack-headphones',headTop:9.23}),
  Object.freeze({id:'author',name:'Автор',ageGroup:'adult',appearance:'white-tee-brown-curls-wire-glasses',statureMeters:2,width:.97,headScale:.93,smoothShading:true,
    skin:'#e0ae91',top:'#eee7dd',pants:'#4e565e',hair:'#513d2d',iris:'#5d7378',accent:'#e3d9cd',shoes:'#61584b',sole:'#463e38',
    cuff:'#ddd3c7',stubble:'#795e4b',style:'t-shirt',hairStyle:'loose-curls',glasses:'round-wire',glassesColor:'#827a70',headTop:9.242})
]);

// The 10.4-unit café doorway is approximately 2.10 m high.
const CAFE_UNITS_PER_METER=4.95;
const ADULT_FACE_Y_OFFSET=-.17;
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const smoothMin=(a,b,k=.13)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;};
const BONE_NAMES=['hips','spine','chest','neck','head','upperArmL','forearmL','handL','upperArmR','forearmR','handR','thighL','shinL','footL','thighR','shinR','footR'];
const PARENTS=[-1,0,1,2,3,2,5,6,2,8,9,0,11,12,0,14,15];
const SHOULDER_X=.98,SHOULDER_Y=6.66;
const REST=[[0,4.05,0],[0,5.45,0],[0,6.85,0],[0,7.5,0],[0,8.38,.04],[-SHOULDER_X,SHOULDER_Y,0],[-1.8,5.1,.10],[-2.35,3.65,.18],[SHOULDER_X,SHOULDER_Y,0],[1.8,5.1,.10],[2.35,3.65,.18],[-.49,4.05,0],[-.51,2.15,.08],[-.51,.30,.17],[.49,4.05,0],[.51,2.15,.08],[.51,.30,.17]];
const BONE_SEGMENTS=[[5,6],[6,7],[8,9],[9,10],[11,12],[12,13],[14,15],[15,16]];
const shirtHem=style=>style==='cardigan'?4.63:style==='overshirt'||style==='t-shirt'?4.43:4.24;
// Height, half-width, depth and front/back offset through the shirt. The top
// tapers continuously into the neck, leaving the sleeve cap below the slope.
const TORSO_PROFILE=[[4.24,.66,.41,0],[4.63,.76,.44,.01],[5.16,.77,.45,.025],[5.73,.85,.48,.015],
  [6.30,.93,.49,.01],[6.68,.98,.44,-.01],[6.92,.85,.40,-.03],[7.12,.60,.34,-.03],[7.29,.288,.245,-.019]];

// Low-detail silhouette pieces above the shared cap: center, radii, roll.
const STREET_HAIR={
  'blunt-bob':[
    [0,-.20,-.26,.59,.55,.37,0],[-.48,-.10,.09,.19,.50,.30,-.10],[.48,-.09,.08,.19,.49,.30,.10],
    [0,.438,.433,.46,.143,.23,0]
  ],
  'short-curls':[[-.29,.59,.30,.28,.22,.24,.15],[.19,.67,.27,.36,.21,.23,-.18],[.48,.46,.15,.18,.20,.27,-.32]],
  'silver-crop':[[-.23,.59,.30,.38,.20,.25,.27],[.36,.45,.24,.22,.21,.24,-.29]],
  'short-fringe':[[-.13,.53,.42,.43,.15,.19,.21],[.41,.45,.19,.24,.19,.23,-.20]],
  afro:[[0,.49,-.07,.81,.61,.72,0],[-.47,.40,.15,.33,.36,.41,.19],[.47,.42,.14,.33,.35,.42,-.18]],
  'neat-part':[[-.15,.58,.35,.43,.19,.25,.38],[.41,.42,.24,.23,.22,.23,-.24]],
  pixie:[[.16,.57,.36,.39,.19,.23,-.31],[-.366,.41,.23,.24,.18,.21,.35]],
  bald:[],
  'short-shag':[[-.20,.57,.41,.36,.18,.23,.27],[.27,.51,.38,.30,.18,.22,-.31],[0,-.22,-.32,.47,.39,.27,0]],
  'curtain-part':[
    [-.24,.51,.38,.32,.16,.24,.72],[.29,.49,.38,.33,.18,.25,-.68],[0,-.18,-.34,.49,.38,.26,0]
  ],
  'loose-curls':[
    [-.344,.720,.315,.309,.255,.273,.31],[.193,.768,.246,.34,.248,.273,-.34],
    [-.557,.473,.060,.155,.331,.321,.07],[.529,.468,.033,.183,.334,.328,-.13],
    [.023,.355,-.320,.504,.494,.289,0]
  ]
};

function createBackpackOutfit(T,hoodieColor){
  const positions=[],colors=[],indices=[];
  const transform=new T.Object3D(),point=new T.Vector3(),color=new T.Color();
  // The clothing and accessories attach to the same chest bone. Bake them
  // into one small mesh so they travel together in a single draw.
  function add(geometry,tint,position=[0,0,0],scale=[1,1,1],rotation=[0,0,0]){
    const vertex=geometry.getAttribute('position'),base=positions.length/3;
    transform.position.fromArray(position);transform.scale.fromArray(scale);
    transform.rotation.set(...rotation,'YXZ');transform.updateMatrix();color.set(tint);
    for(let i=0;i<vertex.count;i++){
      point.fromBufferAttribute(vertex,i).applyMatrix4(transform.matrix);
      positions.push(point.x,point.y,point.z);colors.push(color.r,color.g,color.b);
    }
    const index=geometry.index;
    for(let i=0;i<(index?.count??vertex.count);i++)indices.push(base+(index?index.getX(i):i));
    geometry.dispose();
  }
  function tube(points,radius,tint,segments=12){
    const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)));
    add(new T.TubeGeometry(curve,segments,radius,6),tint);
  }
  function bagSection(outline,depth,z,tint){
    const shape=new T.Shape();
    outline.forEach(([x,y],index)=>index===0?shape.moveTo(x,y):shape.lineTo(x,y));shape.closePath();
    add(new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:.063,bevelSize:.064,bevelSegments:1}),tint,[0,0,z]);
  }
  bagSection([[-.54,-1.63],[.53,-1.63],[.64,-1.43],[.60,-.29],[.46,-.064],[.27,.018],
    [-.29,.023],[-.51,-.08],[-.63,-.31],[-.65,-1.43]],.46,-.99,'#292734');
  bagSection([[-.43,-1.48],[.40,-1.48],[.49,-1.37],[.46,-.98],[.34,-.88],
    [-.36,-.89],[-.48,-1.01],[-.50,-1.35]],.083,-1.11,'#3b3944');
  const strapSections=[
    [.40,.12,-.50,.124],[.49,.326,-.27,.121],[.554,.318,-.052,.114],[.594,.255,.134,.111],
    [.633,.145,.263,.102],[.660,-.13,.377,.100],[.675,-.46,.414,.096],[.669,-.76,.417,.088],
    [.651,-1.06,.369,.073],[.614,-1.34,.271,.054],[.577,-1.48,.055,.047],[.510,-1.50,-.476,.046]
  ];
  for(const side of [-1,1]){
    const strap=new T.BufferGeometry(),vertices=[],faces=[];
    strapSections.forEach(([x,y,z,width],row)=>{
      for(const [across,rise] of [[-1,0],[0,.028],[1,0]]){
        vertices.push(side*(x+across*width),y-Math.max(0,across)*.031,z+rise);
      }
      if(row)for(let band=0;band<2;band++){
        const i=row*3+band;
        if(side>0)faces.push(i-3,i,i-2,i-2,i,i+1);
        else faces.push(i-3,i-2,i,i-2,i+1,i);
      }
    });
    strap.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    strap.setIndex(faces);add(strap,'#332c34');
  }
  add(new T.SphereGeometry(1,12,8),hoodieColor,[0,.291,-.332],[.562,.402,.382]);
  const collarTone=new T.Color(hoodieColor).multiplyScalar(1.05);
  for(const side of [-1,1]){
    tube([[side*.052,.187,.404],[side*.247,.249,.379],[side*.389,.377,.154],[side*.452,.472,-.141],
      [side*.379,.592,-.367],[side*.192,.555,-.532],[0,.516,-.566]],.069,collarTone,10);
    tube([[side*.151,.15,.451],[side*.158,-.19,.499],[side*.198,-.43,.494]],.014,'#c7af91',6);
  }
  tube([[-.326,.115,.569],[-.391,.332,.355],[-.304,.455,.028],[-.127,.475,-.111],
    [.130,.492,-.115],[.352,.434,.038],[.406,.268,.341],[.337,.199,.557]],.050,'#9b7955',12);
  for(const side of [-1,1]){
    const x=side*.269,y=side>0?.103:.036,z=.587;
    const angle=[Math.PI/2,side*.37,side*-.20];
    add(new T.CylinderGeometry(1,.96,.115,12), '#785b42',[x,y,z],[.206,1,.253],angle);
    add(new T.CylinderGeometry(.96,.91,.130,12), '#c49e6c',[x+side*.019,y,z+.055],[.198,1,.243],angle);
    add(new T.CylinderGeometry(.97,.90,.041,12), '#dfb987',[x+side*.035,y,z+.124],[.157,1,.196],angle);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  return geometry;
}

function createTailoring(T,profile,frontDepth,keep,material){
  const garment=new T.Group(),positions=[],colors=[],indices=[];
  const top=new T.Color(profile.top),shirt=new T.Color(profile.accent),shade=new T.Color();
  const cardigan=profile.style==='cardigan',tShirt=profile.style==='t-shirt',sweater=profile.style==='sweater';
  function panel(rows,tint,relief,across=3,side=1){
    const start=positions.length/3;
    rows.forEach(([y,left,right],row)=>{
      for(let column=0;column<=across;column++){
        const u=column/across,x=T.MathUtils.lerp(left,right,u);
        positions.push(x,y-REST[2][1],frontDepth(x,y,side)+side*(.026+relief*Math.sin(Math.PI*u)));
        shade.copy(tint).multiplyScalar(column===0||column===across?.91:1+.018*(row%2));
        colors.push(shade.r,shade.g,shade.b);
        if(row&&column){
          const p=start+row*(across+1)+column,q=p-across-1;
          if(side===1)indices.push(q-1,q,p-1,q,p,p-1);
          else indices.push(q-1,p-1,q,q,p-1,p);
        }
      }
    });
  }
  function collar(side,tint){
    // The points run around a folded collar leaf from the back of the neck to
    // its pointed tip. The raised middle is the fold, not part of the torso.
    const shape=cardigan?[[.215,7.44,-.047],[.315,7.39,-.025],[.498,7.10,.018],[.406,6.82,.095],[.217,7.05,.053],[.324,7.21,.111]]:
      [[.216,7.42,-.040],[.328,7.39,-.017],[.536,7.105,.016],[.413,6.81,.101],[.215,7.015,.050],[.340,7.19,.114]];
    const start=positions.length/3;
    for(let i=0;i<shape.length;i++){
      const [x,y,lift]=shape[i];
      positions.push(side*x,y-REST[2][1],frontDepth(side*x,y)+lift);
      shade.copy(tint).multiplyScalar([.87,.91,1.02,.97,.80,1.10][i]);
      colors.push(shade.r,shade.g,shade.b);
    }
    for(let i=0;i<5;i++){
      const next=(i+1)%5;
      if(side<0)indices.push(start+i,start+next,start+5);
      else indices.push(start+next,start+i,start+5);
    }
  }
  function crewNeck(){
    const neckline=[[-.241,7.194],[-.169,7.137],[-.087,7.087],[.006,7.071],[.109,7.090],[.181,7.133],[.237,7.195]];
    const start=positions.length/3;
    neckline.forEach(([x,edge],i)=>{
      for(const y of [sweater?edge-.053:6.975,edge-.025,edge]){
        positions.push(x,y-REST[2][1],frontDepth(x,y)+(sweater?.023:.036));
        shade.copy(sweater?top:shirt).multiplyScalar(y===edge?.84:sweater?1.12:1);colors.push(shade.r,shade.g,shade.b);
      }
      if(i)for(let band=0;band<2;band++){
        const p=start+3*i+band;
        indices.push(p-3,p,p-2,p-2,p,p+1);
      }
    });
  }
  if(tShirt){
    crewNeck();
    const print=new T.Color('#c88980');
    panel([[6.13,.442,.453],[6.21,.390,.495],[6.27,.377,.511],[6.30,.389,.502]],print,.002,2);
    panel([[6.29,.382,.443],[6.33,.392,.432]],print,.002,1);
    panel([[6.29,.450,.503],[6.33,.462,.494]],print,.002,1);
  }else if(sweater){
    crewNeck();
    if(profile.stripe){
      const stripe=new T.Color(profile.stripe),w=.69*profile.width;
      for(const [y,height] of [[5.39,.077],[5.60,.133],[5.82,.077],[6.02,.105]]){
        const band=[[y,-w,w],[y+height,-w*1.024,w*1.024]];
        panel(band,stripe,.005,8);panel(band,stripe,.005,8,-1);
      }
    }
  }else if(cardigan){
    panel([[5.74,-.046,.048],[5.98,-.115,.128],[6.40,-.232,.244],[6.76,-.344,.351],[7.07,-.335,.348]],shirt,.031);
    // Exposed skin in the open V connects the neck to the shirt instead of
    // leaving a strip of cardigan between the two collar leaves.
    panel([[6.98,-.012,.013],[7.105,-.095,.099],[7.27,-.183,.190],[7.413,-.208,.214]],new T.Color(profile.skin),.045);
    panel([[4.88,.032,.141],[5.44,.037,.151],[5.78,.042,.163],[6.21,.169,.261],[6.67,.306,.407],[7.12,.450,.535]],top.clone().multiplyScalar(.96),.028,2);
    panel([[5.76,-.127,-.043],[6.22,-.267,-.183],[6.67,-.408,-.316],[7.12,-.534,-.446]],top.clone().multiplyScalar(1.10),.026,2);
  }else{
    const open=profile.style==='overshirt',bottom=open?4.49:4.84;
    panel([[bottom,-.184,.184],[5.63,-.184,.185],[6.42,-.209,.208],[6.81,-.267,.257],[7.04,-.245,.227]],shirt,.024);
    crewNeck();
    panel([[bottom+.01,.176,.315],[5.62,.176,.320],[6.44,.199,.339],[6.90,.255,.408]],top.clone().multiplyScalar(.90),.036,2);
    panel([[bottom+.02,-.318,-.177],[5.65,-.321,-.177],[6.40,-.348,-.203],[6.91,-.408,-.260]],top.clone().multiplyScalar(1.078),.034,2);
    if(open){
      panel([[6.06,.512,.607],[6.13,.436,.663],[6.46,.420,.670]],top.clone().multiplyScalar(.91),.018,2);
      panel([[6.41,.421,.671],[6.47,.422,.670]],top.clone().multiplyScalar(1.07),.029,2);
      panel([[6.63,-.725,.735],[6.76,-.757,.748],[7.02,-.596,.614]],top.clone().multiplyScalar(.96),.009,3,-1);
    }
  }
  if(!tShirt&&!sweater){
    const collarTone=(cardigan?shirt:top).clone().multiplyScalar(cardigan?1.28:1.13);
    collar(-1,collarTone);collar(1,collarTone);
    panel([[7.20,-.295,.295],[7.30,-.256,.258],[7.415,-.203,.206]],collarTone,.026,3,-1);
  }
  if(profile.sole&&!tShirt&&!sweater){
    const y=shirtHem(profile.style),w=.69*profile.width,tint=top.clone().multiplyScalar(.93);
    const band=(l,r)=>[[y-.022,l,r],[y+.034,l*1.018,r*1.018],[y+.147,l,r]];
    panel(band(-w,w),tint,.017,7,-1);
    if(cardigan)panel(band(-w,w),tint,.019,7);
    else{panel(band(-w,-.184),tint,.017,4);panel(band(.182,w),tint,.017,4);}
  }
  const geometry=keep(new T.BufferGeometry());
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  const fabric=material('#ffffff',.945,false,true,!profile.smoothShading);
  const tailoring=new T.Mesh(geometry,fabric);tailoring.name='customer-tailoring';garment.add(tailoring);
  if(tShirt||sweater)return garment;
  const size=cardigan?.044:.039,button=keep(new T.CylinderGeometry(size,size*1.10,.026,8));
  const buttons=new T.InstancedMesh(button,material(cardigan?'#9b7952':'#9a866d',.87),4),transform=new T.Object3D();
  transform.rotation.x=Math.PI/2;
  for(let i=0;i<4;i++){
    const x=cardigan?(i===0?.021:.084):-.259,y=6.61-i*.53;
    transform.position.set(x,y-REST[2][1],frontDepth(x,y)+.062);
    transform.updateMatrix();buttons.setMatrixAt(i,transform.matrix);
  }
  buttons.name='customer-garment-buttons';garment.add(buttons);
  return garment;
}

export function createCustomerLibrary(T,{canvas=false}={}){
  const geometryCache=new Map(),geometries=new Set(),materials=new Map(),instances=new Set();let disposed=false;
  const keep=g=>(geometries.add(g),g);
  const colorCache=new Map();
  const color=hex=>{if(!colorCache.has(hex))colorCache.set(hex,new T.Color(hex));return colorCache.get(hex);};
  function material(hex,roughness=.78,basic=false,vertexColors=false,flatShading=false){
    const key=`${hex}:${roughness}:${basic}:${vertexColors}:${flatShading}`;
    if(!materials.has(key))materials.set(key,basic?new T.MeshBasicMaterial({color:hex}):new T.MeshStandardMaterial({color:hex,roughness,vertexColors,flatShading}));
    return materials.get(key);
  }
  const bodyMaterial=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.92,flatShading:true});materials.set('body',bodyMaterial);
  bodyMaterial.userData.customerCloth=true;
  const cloth=new T.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,roughness:.94,flatShading:true});
  cloth.userData.surface='fabric';materials.set('detailed-cloth',cloth);
  const exposedSkin=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.87,flatShading:true});
  exposedSkin.userData.surface='skin';materials.set('detailed-skin',exposedSkin);
  const smoothBody=bodyMaterial.clone();smoothBody.flatShading=false;materials.set('smooth-body',smoothBody);
  const smoothCloth=cloth.clone();smoothCloth.flatShading=false;materials.set('smooth-cloth',smoothCloth);
  const smoothSkin=exposedSkin.clone();smoothSkin.flatShading=false;materials.set('smooth-skin',smoothSkin);
  const faces=new Map(),garments=new Map(),chestSurfaces=new Map();
  let backpackOutfit;
  const sphere=keep(new T.SphereGeometry(1,14,10));
  const hairCap=keep(new T.SphereGeometry(1,24,12,0,Math.PI*2,0,1));
  // A hairline is high over the forehead, longer at the temples and nape.
  // A uniform spherical cap would incorrectly cover the eyes in front.
  for(let i=0;i<hairCap.attributes.position.count;i++){
    const phi=hairCap.attributes.uv.getX(i)*Math.PI*2;
    const edge=1.80-.78*Math.pow(Math.max(0,Math.sin(phi)),4),theta=(1-hairCap.attributes.uv.getY(i))*edge;
    hairCap.attributes.position.setXYZ(i,-Math.cos(phi)*Math.sin(theta),Math.cos(theta),Math.sin(phi)*Math.sin(theta));
  }
  hairCap.computeVertexNormals();
  const eyeGeo=keep(new T.SphereGeometry(1,10,8));
  const box=keep(new T.BoxGeometry(1,1,1));
  const glassesGeo=keep(new T.TorusGeometry(.166,.022,5,16));
  const smileGeo=keep(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(-.125,0,0),new T.Vector3(0,-.036,.008),new T.Vector3(.125,0,0)]),8,.014,5,false));
  function bodyGeometry(profile,detailed=false,compact=false,headless=false){
    const key=`${profile.id}:${detailed}:${compact}:${headless}`;
    if(geometryCache.has(key))return geometryCache.get(key);
    const shapes=[],w=profile.width,h=profile.headScale;
    const loafers=profile.style==='cardigan',tailored=loafers||profile.style==='overshirt',hem=shirtHem(profile.style);
    const shortSleeves=profile.style==='t-shirt';
    const ellipsoid=(cx,cy,cz,rx,ry,rz,kind,bone)=>shapes.push({type:0,cx,cy,cz,rx,ry,rz,kind,bone});
    const capsule=(a,b,r0,r1,kind,first,last,hem=-Infinity)=>{
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      shapes.push({type:1,a,b,dx,dy,dz,l2:dx*dx+dy*dy+dz*dz,r0,r1,kind,first,last,hem});
    };
    ellipsoid(0,4.35,0,.77*w,.57,.47,'pants',0);
    shapes.push({type:2,kind:'top',bone:2,width:w,hem});
    if(loafers)ellipsoid(0,4.98,.006,.79*w,.27,.468,'top',0);
    if(headless)ellipsoid(0,7.23,.035,.317,.26,.273,'skin',3);
    capsule([0,7.15,.005],[0,7.94,.035],headless?.259:.249,.237,'skin',3,4);
    if(!headless){
      const {width,height,depth,jaw,nose}=CUSTOMER_HEAD_SHAPES[profile.id];
      ellipsoid(0,8.46,.027,width*1.14*h,(height+.015)*h,(depth+.077)*h,'skin',4);
      ellipsoid(0,8.12,.073,width*.89*jaw*h,.47*h,(depth+.027)*h,'skin',4);
      ellipsoid(0,8.25,(depth+.016)*h,.169*nose[1]*h,.226*nose[2]*h,(.095+nose[0]*.39)*h,'skin',4);
      for(const side of [-1,1])ellipsoid(side*width*1.10*h,8.34,.04,.095,.160,.116,'skin',4);
    }
    for(const side of [-1,1]){
      const upper=side<0?5:8,lower=upper+1,hand=upper+2,thigh=side<0?11:14,shin=thigh+1,foot=thigh+2;
      capsule(REST[upper],REST[lower],.295*w,.265*w,shortSleeves?'short-sleeve':'top',upper,lower);
      capsule(REST[lower],REST[hand],.265*w,.208*w,shortSleeves?'skin':'sleeve',lower,hand);
      const wrist=REST[hand];
      ellipsoid(wrist[0]+side*.07,wrist[1]-.22,wrist[2]+.025,(detailed?.18:.22)*w,.34,detailed?.17:.23,'skin',hand);
      if(detailed)ellipsoid(wrist[0]-side*.075,wrist[1]-.15,wrist[2]+.094,.097*w,.16,.10,'skin',hand);
      if(tailored){
        const legHem=loafers?.54:.64,knee=loafers?.274:.298;
        capsule(REST[thigh],REST[shin],(loafers?.337:.362)*w,knee*w,'pants',thigh,shin);
        capsule(REST[shin],[side*.51,legHem,.17],knee*w,(loafers?.251:.241)*w,'pants',shin,foot,legHem);
        capsule([side*.51,legHem+.10,.153],[side*.51,.275,.16],.153*w,.161*w,loafers?'skin':'shoes',shin,foot);
        ellipsoid(side*.51,.185,.282,(loafers?.245:.275)*w,loafers?.135:.159,loafers?.437:.465,'shoes',foot);
        ellipsoid(side*.51,.080,.279,(loafers?.266:.287)*w,.076,loafers?.458:.484,'sole',foot);
        if(loafers)ellipsoid(side*.51,.282,.421,.205*w,.037,.113,'sole',foot);
        else ellipsoid(side*.51,.395,.177,.205*w,.255,.238,'shoes',foot);
      }else{
        capsule(REST[thigh],REST[shin],.385*w,.31*w,'pants',thigh,shin);
        capsule(REST[shin],REST[foot],.31*w,.245*w,'pants',shin,foot);
        ellipsoid(side*.51,.245,.32,.31*w,.245,.52,'shoes',foot);
      }
    }
    function distance(s,x,y,z){
      if(s.type===2){
        let next=1;
        while(next<TORSO_PROFILE.length-1&&y>TORSO_PROFILE[next][0])next++;
        const [bottom,w0,d0,z0]=TORSO_PROFILE[next-1],[top,w1,d1,z1]=TORSO_PROFILE[next];
        const t=Math.max(0,Math.min(1,(y-bottom)/(top-bottom)));
        const rx=s.width*(w0+(w1-w0)*t),rz=d0+(d1-d0)*t,center=z0+(z1-z0)*t;
        const section=(Math.hypot(x/rx,(z-center)/rz)-1)*Math.min(rx,rz);
        return Math.max(section,s.hem-y,y-TORSO_PROFILE.at(-1)[0]);
      }
      if(!s.type){
        const dx=x-s.cx,dy=y-s.cy,dz=z-s.cz,k0=Math.hypot(dx/s.rx,dy/s.ry,dz/s.rz),k1=Math.hypot(dx/(s.rx*s.rx),dy/(s.ry*s.ry),dz/(s.rz*s.rz));
        return k1<1e-9?-Math.min(s.rx,s.ry,s.rz):k0*(k0-1)/k1;
      }
      const t=Math.max(0,Math.min(1,((x-s.a[0])*s.dx+(y-s.a[1])*s.dy+(z-s.a[2])*s.dz)/s.l2));
      const section=Math.hypot(x-s.a[0]-s.dx*t,y-s.a[1]-s.dy*t,z-s.a[2]-s.dz*t)-(s.r0+(s.r1-s.r0)*t);
      return Math.max(section,s.hem-y);
    }
    function field(x,y,z){let d=100;for(const shape of shapes)d=smoothMin(d,distance(shape,x,y,z));return d;}
    // Marching tetrahedra uses a single edge cache across cells: shoulder,
    // crotch and joint vertices are shared, rather than overlapping primitives.
    const fine=detailed&&!compact;
    const step=fine?.24:compact?.34:.26,minX=-2.95,minY=-.10,minZ=-.95;
    const nx=fine?26:compact?19:24,nz=fine?9:compact?7:9;
    const layers=Array.from({length:fine?36:compact?30:headless?34:39},(_,i)=>minY+i*step);
    if(shortSleeves)layers.splice(layers.findIndex(y=>y>hem),0,hem);
    const ny=layers.length;
    const total=nx*ny*nz,values=new Float32Array(total),coords=new Float32Array(total*3);
    const gid=(x,y,z)=>(z*ny+y)*nx+x;
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
      const i=gid(x,y,z),px=minX+x*step,py=layers[y],pz=minZ+z*step;coords.set([px,py,pz],i*3);values[i]=field(px,py,pz);
    }
    const positions=[],normals=[],indices=[],edgeCache=new Map();
    function vertex(a,b){
      const lo=Math.min(a,b),hi=Math.max(a,b),key=lo*total+hi;
      if(edgeCache.has(key))return edgeCache.get(key);
      const t=values[a]/(values[a]-values[b]),ia=a*3,ib=b*3;
      const x=coords[ia]+(coords[ib]-coords[ia])*t,y=coords[ia+1]+(coords[ib+1]-coords[ia+1])*t,z=coords[ia+2]+(coords[ib+2]-coords[ia+2])*t;
      const e=.012,dx=field(x+e,y,z)-field(x-e,y,z),dy=field(x,y+e,z)-field(x,y-e,z),dz=field(x,y,z+e)-field(x,y,z-e),len=Math.hypot(dx,dy,dz)||1;
      const index=positions.length/3;positions.push(x,y,z);normals.push(dx/len,dy/len,dz/len);edgeCache.set(key,index);return index;
    }
    function triangle(a,b,c){
      const ax=positions[b*3]-positions[a*3],ay=positions[b*3+1]-positions[a*3+1],az=positions[b*3+2]-positions[a*3+2],bx=positions[c*3]-positions[a*3],by=positions[c*3+1]-positions[a*3+1],bz=positions[c*3+2]-positions[a*3+2];
      const nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
      const dot=nx*(normals[a*3]+normals[b*3]+normals[c*3])+ny*(normals[a*3+1]+normals[b*3+1]+normals[c*3+1])+nz*(normals[a*3+2]+normals[b*3+2]+normals[c*3+2]);
      indices.push(a,dot>=0?b:c,dot>=0?c:b);
    }
    const tetrahedra=[[0,5,1,6],[0,1,2,6],[0,2,3,6],[0,3,7,6],[0,7,4,6],[0,4,5,6]];
    for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
      const c=[gid(x,y,z),gid(x+1,y,z),gid(x+1,y+1,z),gid(x,y+1,z),gid(x,y,z+1),gid(x+1,y,z+1),gid(x+1,y+1,z+1),gid(x,y+1,z+1)];
      for(const tet of tetrahedra){
        const inside=[],outside=[];for(const v of tet)(values[c[v]]<0?inside:outside).push(c[v]);
        if(inside.length===1){const a=inside[0];triangle(vertex(a,outside[0]),vertex(a,outside[1]),vertex(a,outside[2]));}
        else if(inside.length===3){const a=outside[0];triangle(vertex(a,inside[0]),vertex(a,inside[1]),vertex(a,inside[2]));}
        else if(inside.length===2){const a=vertex(inside[0],outside[0]),b=vertex(inside[0],outside[1]),c=vertex(inside[1],outside[0]),d=vertex(inside[1],outside[1]);triangle(a,b,c);triangle(b,d,c);}
      }
    }
    const skinIndices=[],skinWeights=[],colors=[],uvs=[],skinFlags=[],weights=new Float64Array(17),distances=new Float64Array(shapes.length);
    const skin=color(profile.skin),top=color(profile.top),pants=color(profile.pants),shoes=color(profile.shoes),accent=color(profile.accent);
    const cuff=profile.cuff?color(profile.cuff):top,sole=profile.sole?color(profile.sole):accent;
    const stripe=profile.stripe&&color(profile.stripe);
    const foldContrast=profile.smoothShading?.038:.065;
    const fabricShade=(x,y,z)=>1-foldContrast*(.5+.5*Math.sin(y*3+x*x*1.6+z*2))**3;
    for(let v=0;v<positions.length;v+=3){
      const x=positions[v],y=positions[v+1],z=positions[v+2];weights.fill(0);let nearest=100;
      for(let j=0;j<shapes.length;j++){distances[j]=distance(shapes[j],x,y,z);nearest=Math.min(nearest,distances[j]);}
      let r=0,g=0,b=0,sum=0,skinShare=0;
      for(let j=0;j<shapes.length;j++){
        const s=shapes[j],share=Math.exp(-Math.max(0,distances[j]-nearest)*18);if(share<.0001)continue;
        let tint=s.kind==='skin'?skin:s.kind==='pants'?pants:s.kind==='shoes'?shoes:s.kind==='sole'?sole:top;
        if(s.type===1){
          const t=Math.max(0,Math.min(1,((x-s.a[0])*s.dx+(y-s.a[1])*s.dy+(z-s.a[2])*s.dz)/s.l2));
          const atEnd=smooth(.66,1,t)*.5;
          weights[s.first]+=share*(1-atEnd);weights[s.last]+=share*atEnd;
          if(s.first===5||s.first===8){const shoulder=(1-smooth(0,.27,t))*.74;weights[s.first]-=share*shoulder;weights[2]+=share*shoulder;}
          if(s.first===6||s.first===9){const upper=s.first-1,start=(1-smooth(0,.28,t))*.5;weights[s.first]-=share*start;weights[upper]+=share*start;}
          if(s.first===12||s.first===15){const upper=s.first-1,start=(1-smooth(0,.28,t))*.5;weights[s.first]-=share*start;weights[upper]+=share*start;}
          if(s.kind==='sleeve'&&t>.83)tint=t>(tailored?.92:.86)?skin:cuff;
          if(s.kind==='short-sleeve'&&t>.52)tint=t>.62?skin:cuff;
        }else{
          if(s.kind==='top'||s.kind==='pants'&&s.bone===0){
            if(y<5.45){const t=smooth(4.25,5.45,y);weights[0]+=share*(1-t);weights[1]+=share*t;}
            else{const t=smooth(5.45,6.75,y);weights[1]+=share*(1-t);weights[2]+=share*t;}
          }else weights[s.bone]+=share;
        }
        if(!headless&&s.kind==='top'){
          if(stripe&&y>5.38&&y<6.12&&Math.abs(x)<.83*w&&Math.sin((y-5.38)*30)>0)tint=stripe;
          if(!shortSleeves&&profile.style!=='hoodie'&&profile.style!=='sweater'&&z>.27&&y>4.67&&y<7.13&&Math.abs(x)<(profile.style==='cardigan'?.055+.30*smooth(5.85,7.05,y):.21+.068*smooth(6.3,7.1,y)))tint=accent;
        }
        if(tailored&&y>hem-.26&&y<hem+.26&&Math.abs(x)<.90*w&&(s.kind==='top'||s.kind==='pants'))tint=y<hem?pants:top;
        if(!tailored&&s.kind==='shoes'&&y<.16)tint=sole;
        const colorWeight=headless?share*share:share;
        if(tint===skin)skinShare+=colorWeight;
        r+=tint.r*colorWeight;g+=tint.g*colorWeight;b+=tint.b*colorWeight;sum+=colorWeight;
      }
      const ranked=Array.from(weights,(weight,index)=>({weight,index})).sort((a,b)=>b.weight-a.weight).slice(0,4),weightSum=ranked.reduce((s,x)=>s+x.weight,0)||1;
      for(const entry of ranked){skinIndices.push(entry.index);skinWeights.push(entry.weight/weightSum);}
      const isSkin=skinShare>sum*.58;
      const folds=isSkin?1:fabricShade(x,y,z);
      if(shortSleeves&&Math.abs(y-hem)<step+.005&&Math.abs(x)<w){
        const garment=y<=hem+1e-5?pants:top;
        colors.push(folds*garment.r,folds*garment.g,folds*garment.b);
      }else colors.push(folds*r/sum,folds*g/sum,folds*b/sum);
      if(detailed)uvs.push(x*.5+z*.36,y*.48);
      if(detailed)skinFlags.push(isSkin?1:0);
    }
    if(shortSleeves){
      // The grid already has a ring at the hem. Duplicate only its color
      // vertices above the ring so the two fabrics share position and motion.
      const shirtVertices=new Map();
      const vertexData=[[positions,3],[normals,3],[skinIndices,4],[skinWeights,4]];
      if(detailed)vertexData.push([uvs,2],[skinFlags,1]);
      for(let i=0;i<indices.length;i+=3){
        const [a,b,c]=[indices[i],indices[i+1],indices[i+2]];
        if(Math.max(positions[a*3+1],positions[b*3+1],positions[c*3+1])<=hem+1e-5)continue;
        for(let j=i;j<i+3;j++){
          const v=indices[j],x=positions[v*3],y=positions[v*3+1];
          if(Math.abs(y-hem)>1e-5||Math.abs(x)>=w)continue;
          if(!shirtVertices.has(v)){
            shirtVertices.set(v,positions.length/3);
            for(const [data,size] of vertexData)data.push(...data.slice(v*size,v*size+size));
            const shade=fabricShade(x,y,positions[v*3+2]);
            colors.push(top.r*shade,top.g*shade,top.b*shade);
          }
          indices[j]=shirtVertices.get(v);
        }
      }
    }
    const geometry=keep(new T.BufferGeometry());
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndices,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeights,4));geometry.setIndex(indices);
    if(uvs.length)geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
    if(detailed){
      const fabricIndices=[],skinFaces=[];
      for(let i=0;i<indices.length;i+=3){
        const [a,b,c]=[indices[i],indices[i+1],indices[i+2]];
        const facesForMaterial=skinFlags[a]+skinFlags[b]+skinFlags[c]>=2?skinFaces:fabricIndices;
        facesForMaterial.push(a,b,c);
      }
      geometry.setIndex(fabricIndices.concat(skinFaces));
      geometry.addGroup(0,fabricIndices.length,0);
      geometry.addGroup(fabricIndices.length,skinFaces.length,1);
    }
    geometry.computeBoundingBox();geometry.computeBoundingSphere();geometry.userData.customerContinuous=true;geometry.userData.customerProfile=profile.id;
    if(headless&&profile.style!=='hoodie'&&!chestSurfaces.has(profile.id)){
      chestSurfaces.set(profile.id,(x,y,side=1)=>{
        let lo=0,hi=.83;
        for(let i=0;i<13;i++){
          const middle=(lo+hi)*.5;
          if(field(x,y,side*middle)<0)lo=middle;else hi=middle;
        }
        return side*(lo+hi)*.5;
      });
    }
    geometryCache.set(key,geometry);return geometry;
  }

  function create(index=0){
    if(disposed)throw new Error('Customer library has been disposed');
    const count=CUSTOMER_PROFILES.length;
    const source=CUSTOMER_PROFILES[((index%count)+count)%count];
    const skullTop=REST[4][1]+ADULT_FACE_Y_OFFSET+CUSTOMER_HEAD_SHAPES[source.id].height*source.headScale;
    const heightScale=source.statureMeters?source.statureMeters*CAFE_UNITS_PER_METER/skullTop:source.heightScale;
    const profile={...source,heightScale,height:source.headTop*heightScale};
    const root=new T.Group();root.name=`character-${profile.id}`;root.scale.setScalar(profile.heightScale);
    Object.assign(root.userData,{customerProfile:profile.id,customerAgeGroup:profile.ageGroup,noBatch:true});
    const baseMaterial=profile.smoothShading?smoothBody:bodyMaterial;
    const mesh=new T.SkinnedMesh(bodyGeometry(profile),baseMaterial);mesh.name='customer-body';mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
    Object.assign(mesh.userData,{customerBody:true,noBatch:true,customerProfile:profile.id});root.add(mesh);
    const bones=[],boneByName={},worldPositions=REST.map(p=>new T.Vector3(...p)),worldRotations=REST.map(()=>new T.Quaternion()),bindDirections=new Map();
    for(let i=0;i<REST.length;i++){
      const bone=new T.Bone();bone.name=BONE_NAMES[i];bone.userData.noBatch=true;bone.userData.customerBone=bone.name;
      bone.position.fromArray(REST[i]);if(PARENTS[i]>=0){bone.position.sub(new T.Vector3(...REST[PARENTS[i]]));bones[PARENTS[i]].add(bone);}else mesh.add(bone);
      bones.push(bone);boneByName[bone.name]=bone;
    }
    root.updateMatrixWorld(true);const skeleton=new T.Skeleton(bones);mesh.bind(skeleton);mesh.normalizeSkinWeights();
    for(const [from,to] of BONE_SEGMENTS)bindDirections.set(from,new T.Vector3(...REST[to]).sub(new T.Vector3(...REST[from])).normalize());
    const head=bones[4],chest=bones[2];
    function detail(geometry,mat,parent,x,y,z,sx=1,sy=1,sz=1){const part=new T.Mesh(geometry,mat);part.position.set(x,y,z);part.scale.set(sx,sy,sz);part.castShadow=true;part.userData.noBatch=true;part.userData.customerDetail=true;parent.add(part);return part;}
    if(profile.accessories==='backpack-headphones'){
      backpackOutfit??=keep(createBackpackOutfit(T,profile.top));
      detail(backpackOutfit,bodyMaterial,chest,0,0,0).name='customer-backpack-outfit';
    }
    const hair=material(profile.hair,.93,false,false,!profile.smoothShading),dark=material('#352e2b',.8,true);
    const hs=profile.headScale,headShape=CUSTOMER_HEAD_SHAPES[profile.id],eyeX=headShape.eye*hs;
    // Keep the cap clear of the sampled head surface even in Canvas painter
    // sorting, which cannot resolve nearly coincident skin/hair triangles.
    if(profile.hairStyle!=='bald'){
      detail(hairCap,hair,head,0,.08,-.032,(headShape.width+.094)*hs,(headShape.height+.100)*hs,.678*hs);
    }
    for(const [x,y,z,sx,sy,sz,roll] of STREET_HAIR[profile.hairStyle]){
      detail(sphere,hair,head,x*hs,y*hs,z*hs,sx*hs,sy*hs,sz*hs).rotation.z=roll;
    }
    if(profile.beard)detail(sphere,material(profile.beard,.93),head,0,-.46,.36,.40,.25*(profile.beardLength??1),.23);
    if(profile.moustache)detail(sphere,material(profile.moustache,.93),head,0,-.234,.608*hs,.19,.052,.045);
    if(profile.glasses){
      const frame=profile.glassesColor?material(profile.glassesColor,.60):profile.glasses==='rounded-square'?material('#382824',.66):profile.mature?material('#987658',.72):dark;
      const wire=profile.glasses==='round-wire';
      for(const x of [-eyeX,eyeX])detail(glassesGeo,frame,head,x,wire?.012:.040,.67*hs,.80,wire?.71:.62,wire?.43:.8);
      detail(box,frame,head,0,.055,.681*hs,.14,.019,.018);
    }
    const brows=[];
    for(const side of [-1,1]){
      detail(eyeGeo,material('#f2e7d8',.65),head,side*eyeX,.038,.600*hs,.091,.050,.037);
      detail(eyeGeo,dark,head,side*eyeX,.037,.632*hs,.034,.036,.022);
      detail(eyeGeo,material('#fff8e8',.6,true),head,side*eyeX-.011,.050,.650*hs,.010,.011,.007);
      const brow=detail(box,hair,head,side*eyeX,.173,.592*hs,.16,.031,.029);brow.rotation.z=side<0?.08:-.08;brow.userData.cafeExpression='brow';brows.push(brow);
    }
    const mouth=detail(smileGeo,material('#8c5b50',.8,true),head,0,-.29,.576*hs);mouth.userData.cafeExpression='mouth';
    const direction=new T.Vector3(),inverse=new T.Quaternion(),headEuler=new T.Euler(),wristL=new T.Vector3(...REST[7]),wristR=new T.Vector3(...REST[10]);
    let bodyY=0;
    function setPose(pose={}){
      bodyY=Number.isFinite(pose.bodyY)?pose.bodyY:0;
      for(let i=0;i<17;i++){worldPositions[i].fromArray(REST[i]);worldRotations[i].identity();}
      for(let i=0;i<=10;i++)worldPositions[i].y+=bodyY;
      for(const arm of pose.arms||[]){const a=arm.side<0?5:8;worldPositions[a+1].copy(arm.elbow);worldPositions[a+1].y+=bodyY;worldPositions[a+2].copy(arm.wrist);worldPositions[a+2].y+=bodyY;}
      for(const leg of pose.legs||[]){const a=leg.side<0?11:14;worldPositions[a].copy(leg.hip);worldPositions[a+1].copy(leg.knee);worldPositions[a+2].copy(leg.ankle);}
      for(const [from,to] of BONE_SEGMENTS){
        direction.subVectors(worldPositions[to],worldPositions[from]).normalize();worldRotations[from].setFromUnitVectors(bindDirections.get(from),direction);
      }
      worldRotations[7].copy(worldRotations[6]);worldRotations[10].copy(worldRotations[9]);
      headEuler.set(0,pose.headYaw||0,pose.headTilt||0);worldRotations[4].setFromEuler(headEuler);
      for(let i=0;i<17;i++){
        const parent=PARENTS[i];bones[i].position.copy(worldPositions[i]);bones[i].quaternion.copy(worldRotations[i]);
        if(parent>=0){inverse.copy(worldRotations[parent]).invert();bones[i].position.sub(worldPositions[parent]).applyQuaternion(inverse);bones[i].quaternion.premultiply(inverse);}
      }
      wristL.copy(worldPositions[7]);wristR.copy(worldPositions[10]);
      mouth.rotation.z=pose.angry?Math.PI:0;brows[0].rotation.z=pose.angry?-.30:.08;brows[1].rotation.z=pose.angry?.30:-.08;
      if(calmExpression){calmExpression.visible=!pose.angry;upsetExpression.visible=!!pose.angry;}
      root.updateMatrixWorld(true);skeleton.update();
    }
    function getHandPoint(side,target){return target.copy(side<0?wristL:wristR).multiplyScalar(profile.heightScale).add(root.position);}
    const standardHead=[...head.children];
    const detailedMaterials=profile.smoothShading?[smoothCloth,smoothSkin]:[cloth,exposedSkin];
    let detailedHead=null,tailoring=null,calmExpression,upsetExpression,level=null,distant=false;
    function selectAppearance(){
      const sculpted=level!==null&&!distant;
      const detailed=level==='ultra'&&!canvas;
      const compact=level==='low'||distant&&level!==null&&(level!=='high'||canvas);
      mesh.geometry=bodyGeometry(profile,detailed,compact,sculpted);
      mesh.material=detailed?detailedMaterials:baseMaterial;
      for(const part of standardHead)part.visible=!sculpted;
      if(detailedHead)detailedHead.visible=sculpted;
      if(tailoring)tailoring.visible=sculpted;
      if(detailed&&!mesh.boundingSphere)mesh.boundingSphere=new T.Sphere(new T.Vector3(0,4.4,0),5.85);
      mesh.frustumCulled=detailed;
    }
    function setDistant(value){
      if(value===distant)return;
      distant=value;
      selectAppearance();
    }
    function setQuality(next){
      if(next===level)return;
      level=next;
      if(!detailedHead){
        if(!faces.has(profile.id))faces.set(profile.id,createCustomerFace(T,profile,keep,material));
        detailedHead=faces.get(profile.id).clone(true);head.add(detailedHead);
        if(profile.ageGroup==='adult')detailedHead.position.set(0,ADULT_FACE_Y_OFFSET,.028);
        detailedHead.traverse(object=>{object.userData.noBatch=true;});
        calmExpression=detailedHead.getObjectByName('customer-expression-calm');
        upsetExpression=detailedHead.getObjectByName('customer-expression-upset');
      }
      // Prepare both forms while loading, so crossing the doorway can simply swap buffers.
      const detailed=next==='ultra'&&!canvas;
      bodyGeometry(profile,detailed,next==='low',true);
      bodyGeometry(profile,detailed,next!=='high'||canvas,false);
      if(profile.style!=='hoodie'&&!tailoring){
        if(!garments.has(profile.id))garments.set(profile.id,createTailoring(T,profile,chestSurfaces.get(profile.id),keep,material));
        tailoring=garments.get(profile.id).clone(true);chest.add(tailoring);
        tailoring.traverse(object=>{object.userData.noBatch=true;});
      }
      selectAppearance();
    }
    const actor={root,mesh,bones:boneByName,head,profile,setPose,getHandPoint,setQuality,setDistant};instances.add(actor);setPose();return actor;
  }
  function dispose(){if(disposed)return;disposed=true;for(const actor of instances){actor.mesh.skeleton.dispose();actor.root.removeFromParent();}instances.clear();for(const g of geometries)g.dispose();for(const m of materials.values())m.dispose();geometryCache.clear();faces.clear();garments.clear();chestSurfaces.clear();geometries.clear();materials.clear();}
  return {create,dispose,setQuality(level){for(const actor of instances)actor.setQuality(level);}};
}
