/* Continuous, reusable café characters. The body is one welded surface, bound
   to a small skeleton; hair and facial details are ordinary bone attachments. */

import {createCustomerFace} from './customer-face.js?v=20261130-refined';

export const CUSTOMER_PROFILES = Object.freeze([
  Object.freeze({id:'mira',name:'Мира',ageGroup:'adult',appearance:'rose-knit-bob',heightScale:1,width:.95,headScale:1,skin:'#deb294',top:'#bd8392',pants:'#48555b',hair:'#49362d',accent:'#e8d8bf',shoes:'#d8c9b4',style:'sweater',hairStyle:'bob',headTop:9.22}),
  Object.freeze({id:'lev',name:'Лев',ageGroup:'adult',appearance:'navy-overshirt-glasses',heightScale:1.05,width:1.06,headScale:.98,skin:'#b78462',top:'#526979',pants:'#aa9678',hair:'#302c29',accent:'#e8e0cb',shoes:'#443e39',style:'overshirt',hairStyle:'short',headTop:9.22}),
  Object.freeze({id:'asya',name:'Ася',ageGroup:'adult',appearance:'sage-coat-scarf-bun',heightScale:.98,width:.98,headScale:1,skin:'#e6bd9f',top:'#9da88d',pants:'#605464',hair:'#775540',accent:'#e8d6b7',shoes:'#6b4c3f',style:'coat',hairStyle:'bun',headTop:9.37}),
  Object.freeze({id:'danya',name:'Даня',ageGroup:'child',appearance:'mustard-hoodie-denim',heightScale:.84,width:.87,headScale:1.1,skin:'#c99c78',top:'#d5af5d',pants:'#567588',hair:'#4a3528',accent:'#f0e4c7',shoes:'#bd7866',style:'hoodie',hairStyle:'curls',headTop:9.38})
]);

const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const smoothMin=(a,b,k=.13)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;};
const BONE_NAMES=['hips','spine','chest','neck','head','upperArmL','forearmL','handL','upperArmR','forearmR','handR','thighL','shinL','footL','thighR','shinR','footR'];
const PARENTS=[-1,0,1,2,3,2,5,6,2,8,9,0,11,12,0,14,15];
const REST=[[0,4.05,0],[0,5.45,0],[0,6.85,0],[0,7.5,0],[0,8.38,.04],[-1,6.9,0],[-1.8,5.1,.10],[-2.35,3.65,.18],[1,6.9,0],[1.8,5.1,.10],[2.35,3.65,.18],[-.49,4.05,0],[-.51,2.15,.08],[-.51,.30,.17],[.49,4.05,0],[.51,2.15,.08],[.51,.30,.17]];
const BONE_SEGMENTS=[[5,6],[6,7],[8,9],[9,10],[11,12],[12,13],[14,15],[15,16]];

export function createCustomerLibrary(T,{canvas=false}={}){
  const geometryCache=new Map(),geometries=new Set(),materials=new Map(),instances=new Set();let disposed=false;
  const keep=g=>(geometries.add(g),g);
  const colorCache=new Map();
  const color=hex=>{if(!colorCache.has(hex))colorCache.set(hex,new T.Color(hex));return colorCache.get(hex);};
  function material(hex,roughness=.78,basic=false,vertexColors=false){
    const key=`${hex}:${roughness}:${basic}:${vertexColors}`;
    if(!materials.has(key))materials.set(key,basic?new T.MeshBasicMaterial({color:hex}):new T.MeshStandardMaterial({color:hex,roughness,vertexColors}));
    return materials.get(key);
  }
  const bodyMaterial=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.86});materials.set('body',bodyMaterial);
  bodyMaterial.userData.customerCloth=true;
  const cloth=new T.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,roughness:.89});
  cloth.userData.surface='fabric';materials.set('detailed-cloth',cloth);
  const exposedSkin=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.66});
  exposedSkin.userData.surface='skin';materials.set('detailed-skin',exposedSkin);
  const faces=new Map();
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
  const scarfGeo=keep(new T.TorusGeometry(.32,.10,6,20));

  function bodyGeometry(profile,detailed=false,distant=false){
    const key=profile.id+(detailed?(distant?'-distant':'-detailed'):distant?'-compact':'');
    if(geometryCache.has(key))return geometryCache.get(key);
    const shapes=[],w=profile.width,h=profile.headScale;
    const ellipsoid=(cx,cy,cz,rx,ry,rz,kind,bone)=>shapes.push({type:0,cx,cy,cz,rx,ry,rz,kind,bone});
    const capsule=(a,b,r0,r1,kind,first,last)=>{
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      shapes.push({type:1,a,b,dx,dy,dz,l2:dx*dx+dy*dy+dz*dz,r0,r1,kind,first,last});
    };
    ellipsoid(0,4.35,0,.77*w,.57,.47,'pants',0);
    ellipsoid(0,5.5,0,.85*w,1.20,.51,'top',1);
    ellipsoid(0,6.52,0,.96*w,.70,.52,'top',2);
    if(profile.style==='coat')ellipsoid(0,4.55,.015,.84,.78,.50,'top',0);
    capsule([0,7.02,0],[0,7.97,.025],.26,.24,'skin',3,4);
    if(!detailed){
      ellipsoid(0,8.38,.04,.64*h,.78*h,.59*h,'skin',4);
      ellipsoid(0,8.27,.625*h,.10,.14,.14,'skin',4);
    }
    for(const side of [-1,1]){
      if(!detailed)ellipsoid(side*.625*h,8.34,.035,.115,.175,.13,'skin',4);
      const upper=side<0?5:8,lower=upper+1,hand=upper+2,thigh=side<0?11:14,shin=thigh+1,foot=thigh+2;
      capsule(REST[upper],REST[lower],.34*w,.285*w,'top',upper,lower);
      capsule(REST[lower],REST[hand],.285*w,.215*w,'sleeve',lower,hand);
      const wrist=REST[hand];
      ellipsoid(wrist[0]+side*.07,wrist[1]-.22,wrist[2]+.025,(detailed?.18:.22)*w,.34,detailed?.17:.23,'skin',hand);
      if(detailed)ellipsoid(wrist[0]-side*.075,wrist[1]-.15,wrist[2]+.094,.097*w,.16,.10,'skin',hand);
      capsule(REST[thigh],REST[shin],.385*w,.31*w,'pants',thigh,shin);
      capsule(REST[shin],REST[foot],.31*w,.245*w,'pants',shin,foot);
      ellipsoid(side*.51,.245,.32,.31*w,.245,.52,'shoes',foot);
    }
    function distance(s,x,y,z){
      if(!s.type){
        const dx=x-s.cx,dy=y-s.cy,dz=z-s.cz,k0=Math.hypot(dx/s.rx,dy/s.ry,dz/s.rz),k1=Math.hypot(dx/(s.rx*s.rx),dy/(s.ry*s.ry),dz/(s.rz*s.rz));
        return k1<1e-9?-Math.min(s.rx,s.ry,s.rz):k0*(k0-1)/k1;
      }
      const t=Math.max(0,Math.min(1,((x-s.a[0])*s.dx+(y-s.a[1])*s.dy+(z-s.a[2])*s.dz)/s.l2));
      return Math.hypot(x-s.a[0]-s.dx*t,y-s.a[1]-s.dy*t,z-s.a[2]-s.dz*t)-(s.r0+(s.r1-s.r0)*t);
    }
    function field(x,y,z){let d=100;for(const shape of shapes)d=smoothMin(d,distance(shape,x,y,z));return d;}
    // Marching tetrahedra uses a single edge cache across cells: shoulder,
    // crotch and joint vertices are shared, rather than overlapping primitives.
    const fine=detailed&&!distant,compact=!detailed&&distant;
    const step=fine?.20:compact?.34:.26,minX=-2.95,minY=-.10,minZ=-.95;
    const nx=fine?31:compact?19:24,ny=fine?43:compact?30:detailed?34:39,nz=fine?11:compact?7:9;
    const total=nx*ny*nz,values=new Float32Array(total),coords=new Float32Array(total*3);
    const gid=(x,y,z)=>(z*ny+y)*nx+x;
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
      const i=gid(x,y,z),px=minX+x*step,py=minY+y*step,pz=minZ+z*step;coords.set([px,py,pz],i*3);values[i]=field(px,py,pz);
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
    for(let v=0;v<positions.length;v+=3){
      const x=positions[v],y=positions[v+1],z=positions[v+2];weights.fill(0);let nearest=100;
      for(let j=0;j<shapes.length;j++){distances[j]=distance(shapes[j],x,y,z);nearest=Math.min(nearest,distances[j]);}
      let r=0,g=0,b=0,sum=0,skinShare=0;
      for(let j=0;j<shapes.length;j++){
        const s=shapes[j],share=Math.exp(-Math.max(0,distances[j]-nearest)*18);if(share<.0001)continue;
        let tint=s.kind==='skin'?skin:s.kind==='pants'?pants:s.kind==='shoes'?shoes:top;
        if(s.type){
          const t=Math.max(0,Math.min(1,((x-s.a[0])*s.dx+(y-s.a[1])*s.dy+(z-s.a[2])*s.dz)/s.l2));
          const atEnd=smooth(.66,1,t)*.5;
          weights[s.first]+=share*(1-atEnd);weights[s.last]+=share*atEnd;
          if(s.first===6||s.first===9){const upper=s.first-1,start=(1-smooth(0,.28,t))*.5;weights[s.first]-=share*start;weights[upper]+=share*start;}
          if(s.first===12||s.first===15){const upper=s.first-1,start=(1-smooth(0,.28,t))*.5;weights[s.first]-=share*start;weights[upper]+=share*start;}
          if(s.kind==='sleeve'&&t>.86)tint=skin;
        }else{
          if(s.kind==='top'||s.kind==='pants'&&s.bone===0){
            if(y<5.45){const t=smooth(4.25,5.45,y);weights[0]+=share*(1-t);weights[1]+=share*t;}
            else{const t=smooth(5.45,6.75,y);weights[1]+=share*(1-t);weights[2]+=share*t;}
          }else weights[s.bone]+=share;
        }
        if((s.kind==='top'||s.kind==='sleeve')&&z>.34&&y>4.7&&y<7&&Math.abs(x)<(profile.style==='overshirt'?.20:profile.style==='coat'?.12:0))tint=accent;
        if(s.kind==='shoes'&&y<.16)tint=accent;
        if(tint===skin)skinShare+=share;
        r+=tint.r*share;g+=tint.g*share;b+=tint.b*share;sum+=share;
      }
      const ranked=Array.from(weights,(weight,index)=>({weight,index})).sort((a,b)=>b.weight-a.weight).slice(0,4),weightSum=ranked.reduce((s,x)=>s+x.weight,0)||1;
      for(const entry of ranked){skinIndices.push(entry.index);skinWeights.push(entry.weight/weightSum);}
      const isSkin=skinShare>sum*.58;
      const folds=1-(detailed&&!isSkin?.11*(.5+.5*Math.sin(y*12+x*x*4+z*5))**5:0);
      colors.push(folds*r/sum,folds*g/sum,folds*b/sum);
      if(detailed){uvs.push(x*.5+z*.36,y*.48);skinFlags.push(isSkin?1:0);}
    }
    const geometry=keep(new T.BufferGeometry());
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(skinIndices,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(skinWeights,4));geometry.setIndex(indices);
    if(detailed){
      geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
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
    geometryCache.set(key,geometry);return geometry;
  }

  function create(index=0){
    if(disposed)throw new Error('Customer library has been disposed');
    const source=CUSTOMER_PROFILES[((index%4)+4)%4],profile={...source,height:source.headTop*source.heightScale};
    const root=new T.Group();root.name=`character-${profile.id}`;root.scale.setScalar(profile.heightScale);
    Object.assign(root.userData,{customerProfile:profile.id,customerAgeGroup:profile.ageGroup,noBatch:true});
    const mesh=new T.SkinnedMesh(bodyGeometry(profile),bodyMaterial);mesh.name='customer-body';mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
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
    const hair=material(profile.hair,.86),dark=material('#352e2b',.8,true),skin=material(profile.skin,.65),cream=material(profile.accent,.91);
    const hs=profile.headScale;
    // Keep the cap clear of the sampled head surface even in Canvas painter
    // sorting, which cannot resolve nearly coincident skin/hair triangles.
    detail(hairCap,hair,head,0,.055,-.015,.720*hs,.81*hs,.680*hs);
    if(profile.hairStyle==='bob'){
      detail(sphere,hair,head,0,-.16,-.39,.65,.69,.34);
      for(const side of [-1,1])detail(sphere,hair,head,side*.57,-.22,-.08,.18,.57,.38);
      const fringe=detail(sphere,hair,head,-.20,.55,.42,.49,.16,.15);fringe.rotation.z=-.16;
    }else if(profile.hairStyle==='bun'){
      detail(sphere,hair,head,0,.44,-.57,.36,.34,.32);
      detail(sphere,hair,head,0,.13,-.47,.60,.65,.25);
      const fringe=detail(sphere,hair,head,.16,.56,.41,.49,.15,.16);fringe.rotation.z=.15;
      const scarf=detail(scarfGeo,cream,bones[3],0,-.06,0,1.1,1.1,1.1);scarf.rotation.x=Math.PI/2;
      const tail=detail(box,cream,chest,.25,-.30,.56,.20,.93,.10);tail.rotation.z=-.16;
    }else if(profile.hairStyle==='short'){
      const fringe=detail(sphere,hair,head,-.10,.59,.35,.52,.20,.25);fringe.rotation.z=-.13;
      for(const side of [-1,1])detail(sphere,hair,head,side*.59,.02,-.04,.09,.30,.24);
      const beard=detail(sphere,hair,head,0,-.47,.30,.38,.22,.19);beard.scale.z=.18;
      for(const x of [-.245,.245])detail(glassesGeo,dark,head,x,.055,.67,1,1.05,1);
      detail(box,dark,head,0,.055,.686,.15,.022,.022);
    }else{
      for(let i=0;i<7;i++){const a=i/6*Math.PI;detail(sphere,hair,head,Math.cos(a)*.48,.57+Math.sin(a)*.16,.26,.21,.20,.20);}
      const hood=detail(sphere,material(profile.top),bones[3],0,-.10,-.28,.45,.30,.32);
      hood.userData.customerCloth=true;
    }
    const brows=[];
    for(const side of [-1,1]){
      detail(eyeGeo,material('#f2e7d8',.65),head,side*.245,.045,.606*hs,.092,.108,.037);
      detail(eyeGeo,dark,head,side*.245,.044,.638*hs,.042,.060,.026);
      detail(eyeGeo,material('#fff8e8',.6,true),head,side*.245-.012,.064,.659*hs,.012,.017,.008);
      const brow=detail(box,hair,head,side*.245,.225,.597*hs,.17,.035,.028);brow.rotation.z=side<0?.08:-.08;brow.userData.cafeExpression='brow';brows.push(brow);
    }
    const mouth=detail(smileGeo,material('#8c5b50',.8,true),head,0,-.29,.576*hs);mouth.userData.cafeExpression='mouth';
    const direction=new T.Vector3(),inverse=new T.Quaternion(),headEuler=new T.Euler(),wristL=new T.Vector3(...REST[7]),wristR=new T.Vector3(...REST[10]);
    let bodyY=0;
    function setPose(pose={}){
      bodyY=Number.isFinite(pose.bodyY)?pose.bodyY:0;
      for(let i=0;i<17;i++){worldPositions[i].fromArray(REST[i]);worldRotations[i].identity();}
      for(let i=0;i<=10;i++)worldPositions[i].y+=bodyY;
      for(const arm of pose.arms||[]){const a=arm.side<0?5:8;worldPositions[a].set(arm.side*1.12,6.95+bodyY,0);worldPositions[a+1].copy(arm.elbow);worldPositions[a+1].y+=bodyY;worldPositions[a+2].copy(arm.wrist);worldPositions[a+2].y+=bodyY;}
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
      root.updateMatrixWorld(true);skeleton.update();
    }
    function getHandPoint(side,target){return target.copy(side<0?wristL:wristR).multiplyScalar(profile.heightScale).add(root.position);}
    const standardHead=[...head.children];
    let detailedHead=null,level='high',distant=false;
    function selectBody(){
      const detailed=level==='ultra'&&!canvas;
      const compact=level==='low'||((level==='medium'||detailed)&&distant);
      mesh.geometry=bodyGeometry(profile,detailed,compact);
    }
    function setDistant(value){
      if(value===distant)return;
      distant=value;
      selectBody();
    }
    function setQuality(next){
      if(next===level)return;
      level=next;
      const detailed=next==='ultra'&&!canvas;
      if(detailed&&!detailedHead){
        if(!faces.has(profile.id))faces.set(profile.id,createCustomerFace(T,profile,keep,material));
        detailedHead=faces.get(profile.id).clone(true);head.add(detailedHead);
        detailedHead.traverse(object=>{object.userData.noBatch=true;});
      }
      for(const part of standardHead)part.visible=!detailed;
      if(detailedHead)detailedHead.visible=detailed;
      // Cache both street and counter meshes before the guest starts walking.
      if(detailed||next==='medium'){
        bodyGeometry(profile,detailed);
        bodyGeometry(profile,detailed,true);
      }
      selectBody();
      mesh.material=detailed?[cloth,exposedSkin]:bodyMaterial;
      if(detailed&&!mesh.boundingSphere)mesh.boundingSphere=new T.Sphere(new T.Vector3(0,4.4,0),5.85);
      mesh.frustumCulled=detailed;
    }
    const actor={root,mesh,bones:boneByName,head,profile,setPose,getHandPoint,setQuality,setDistant};instances.add(actor);setPose();return actor;
  }
  function dispose(){if(disposed)return;disposed=true;for(const actor of instances){actor.mesh.skeleton.dispose();actor.root.removeFromParent();}instances.clear();for(const g of geometries)g.dispose();for(const m of materials.values())m.dispose();geometryCache.clear();faces.clear();geometries.clear();materials.clear();}
  return {create,dispose,setQuality(level){for(const actor of instances)actor.setQuality(level);}};
}
