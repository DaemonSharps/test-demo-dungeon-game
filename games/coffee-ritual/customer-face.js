const TAU=2*Math.PI;
const gaussian=(value,width)=>Math.exp(-((value/width)**2));

// Nose dimensions: projection, width and vertical scale of the bridge and tip.
export const CUSTOMER_HEAD_SHAPES={
  mira:{width:.462,height:.735,depth:.509,jaw:.90,nose:[.160,.90,1.03],cheek:.074,eye:.206,eyeOpening:.92,eyeTilt:.035,smile:.006,mouthWidth:.88,lip:'#9a574c',brow:.015},
  lev:{width:.523,height:.748,depth:.519,jaw:1.10,nose:[.201,1.12,1.03],cheek:.054,eye:.212,eyeOpening:.83,smile:.039,mouthWidth:1.08,brow:.019},
  asya:{width:.503,height:.724,depth:.517,jaw:1,nose:[.178,1.02,1.09],cheek:.079,eye:.201,eyeOpening:.78,smile:.050,mouthWidth:1.05,lip:'#8e594f',brow:.014},
  danya:{width:.469,height:.681,depth:.480,jaw:.94,nose:[.139,1.09,.86],cheek:.080,eye:.192,eyeOpening:1.07,smile:.049,mouthWidth:.89,brow:.015},
  nika:{width:.487,height:.760,depth:.508,jaw:.97,nose:[.175,1.23,.99],cheek:.081,eye:.214,eyeOpening:.94,smile:.013,eyeTilt:.082,mouthWidth:1.17,lip:'#77443f',brow:.019},
  timur:{width:.470,height:.756,depth:.516,jaw:.91,nose:[.183,.97,1.07],cheek:.059,eye:.186,eyeOpening:.71,smile:.021,eyeTilt:.055,lip:'#9d6252',brow:.018},
  rita:{width:.474,height:.724,depth:.502,jaw:.91,nose:[.159,.93,.91],cheek:.082,eye:.210,eyeOpening:.88,smile:.006,eyeTilt:.085,mouthWidth:.95,lip:'#9a4f50',brow:.013},
  oleg:{width:.520,height:.741,depth:.539,jaw:1.13,nose:[.210,1.13,1.04],cheek:.071,eye:.210,eyeOpening:.76,smile:.017,eyeTilt:-.044,mouthWidth:1.11,brow:.023},
  sasha:{width:.474,height:.744,depth:.512,jaw:.93,nose:[.177,.94,1.02],cheek:.063,eye:.200,eyeOpening:.89,smile:.008,eyeTilt:.017,mouthWidth:.92,lip:'#9a6259',brow:.018},
  maks:{width:.469,height:.755,depth:.511,jaw:.96,nose:[.179,.95,1.02],cheek:.057,eye:.196,smile:.012,eyeTilt:.05,lip:'#a36458',brow:.016},
  author:{width:.486,height:.775,depth:.528,jaw:1.04,nose:[.195,1.08,1.08],cheek:.057,eye:.192,
    smile:.002,eyeTilt:-.018,lip:'#a26760',brow:.021}
};

// Height, half width, and front/back depths across chin, jaw, cheekbones and skull.
const HEAD_SECTIONS=[
  [-.98,.20,.35,.15],[-.92,.43,.65,.31],[-.82,.59,.79,.53],[-.68,.73,.88,.72],
  [-.54,.84,.92,.86],[-.42,.90,.96,.94],[-.33,.92,.99,.98],[-.27,.95,1.01,1.02],
  [-.22,.98,1.02,1.04],[-.17,1,1.031,1.05],[-.12,1,1.031,1.055],[-.07,1,1.026,1.06],
  [0,.987,1.025,1.075],[.08,.97,1.02,1.08],[.17,.958,1.027,1.09],[.26,.944,1.038,1.07],
  [.38,.934,1.015,1.04],[.52,.887,.954,.99],[.70,.773,.82,.86],[.85,.56,.66,.65],[.96,.30,.39,.36]
];

// Each section gives the center projection, ridge width and strength of the
// two wings. Moving through several widths forms a bridge, tip and underside.
const NOSE_SECTIONS=[
  [-.249,0,.077,0],[-.218,.10,.081,.05],[-.186,.45,.096,.21],[-.154,.86,.130,.25],
  [-.116,1,.126,.21],[-.076,.93,.106,.10],[-.031,.76,.092,.03],[.025,.56,.083,0],
  [.091,.42,.080,0],[.158,.23,.076,0],[.224,.09,.075,0],[.284,0,.073,0]
];

// Rim angle at the temples, forehead reduction and extra nape coverage.
const hairlines={
  'blunt-bob':[2.44,1.33,.16],
  'short-curls':[1.66,.72,.24],
  'silver-crop':[1.78,.78,.28],
  'short-fringe':[1.67,.62,.25],
  afro:[1.89,.75,.30],
  'neat-part':[1.67,.73,.30],
  pixie:[1.64,.71,.26],
  'short-shag':[1.94,.88,.36],
  'curtain-part':[1.82,.94,.55],
  'loose-curls':[1.79,1.00,.38]
};

// The head uses broad planes. Small patches follow the actual triangles, so
// the eyelids, lips and creases stay in place when the guest turns or looks up.
export function createCustomerFace(T,profile,keep,material){
  const face=new T.Group(),shape=CUSTOMER_HEAD_SHAPES[profile.id],scale=profile.headScale;
  const {jaw,nose,cheek}=shape;
  const width=shape.width*scale,height=shape.height*scale,depth=shape.depth*scale,front=.055;
  const soft=profile.smoothShading===true;
  const skin=material(profile.skin,.84,false,false,!soft);skin.userData.surface='skin';
  const baseTone=new T.Color(profile.skin),shade=new T.Color();
  const stubble=profile.stubble?new T.Color(profile.stubble):null;
  const [noseDepth,noseWidth,noseLength]=nose;
  const noseX=.079*noseWidth*scale,noseY=-.176*noseLength*scale;
  function nasalSection(y){
    const level=y/(noseLength*scale);
    if(level<=NOSE_SECTIONS[0][0]||level>=NOSE_SECTIONS.at(-1)[0])return NOSE_SECTIONS[0].slice(1);
    const upper=NOSE_SECTIONS.findIndex(section=>section[0]>level);
    const [below,above]=[NOSE_SECTIONS[upper-1],NOSE_SECTIONS[upper]];
    const t=(level-below[0])/(above[0]-below[0]);
    return below.slice(1).map((value,index)=>T.MathUtils.lerp(value,above[index+1],t));
  }
  const skull=new T.BufferGeometry(),positions=[],skinColors=[],headIndices=[],frontTriangles=[];
  const halfAngles=[0,.073,.147,.219,.291,.395,.556,.747,.96,1.19,1.44,1.70,2.00,2.45,2.84];
  const angles=[...halfAngles,Math.PI,...halfAngles.slice(1).reverse().map(angle=>TAU-angle)];
  const ring=angles.length;
  function headVertex(x,y,z,blush=0,underNose=0,facialHair=0){
    positions.push(x,y,z);
    shade.copy(baseTone);shade.r*=1+blush*.15-underNose*.26;shade.g*=1-blush*.54-underNose*.43;shade.b*=1-blush*.26-underNose*.31;
    if(stubble)shade.lerp(stubble,facialHair);
    skinColors.push(shade.r,shade.g,shade.b);
  }
  for(const [level,halfWidth,faceDepth,backDepth] of HEAD_SECTIONS){
    const y=level*height;
    const [ridge,ridgeWidth,wings]=nasalSection(y);
    const jawWidth=1+(jaw-1)*T.MathUtils.smoothstep(-level,.18,.84);
    for(const angle of angles){
      const sine=Math.sin(angle),cosine=Math.cos(angle),facing=Math.max(cosine,0);
      // The temple and the jaw turn more abruptly into the sides than an oval.
      const x=width*halfWidth*jawWidth*sine*(1+.41*sine*sine*(1-sine*sine));
      const side=Math.abs(x);
      const noseRidge=1-T.MathUtils.smoothstep(side/(ridgeWidth*noseWidth*scale),.04,1);
      const noseWings=gaussian(side-.086*noseWidth*scale,.047*noseWidth*scale);
      const nostril=facing*gaussian(side-noseX,.023*scale)*gaussian(y-noseY,.020*scale);
      const nasalRelief=scale*noseDepth*(ridge*noseRidge+wings*noseWings)-.026*nostril;
      const features=nasalRelief-.046*gaussian(side-shape.eye*scale,.094)*gaussian(y-.045,.083)
        +cheek*gaussian(side-width*.66,.128)*gaussian(y+.133,.134)
        +.033*gaussian(side-width*.57,.13)*gaussian(y-.165,.12)
        +.033*gaussian(x,.212)*gaussian(y+.34,.13)+.030;
      const z=front+cosine*depth*(cosine>=0?faceDepth:backDepth)+facing*features
        +.061*gaussian(level+.89,.16)-.025*Math.max(0,level);
      const blush=facing*.12*gaussian(side-width*.61,.15)*gaussian(y+.14,.16);
      let facialHair=0;
      if(stubble){
        const chinLine=-.595+.36*(side/width)**1.55;
        const chin=.35*gaussian(y-chinLine,.093)*gaussian(x,width*.85);
        const upperLip=.15*gaussian(side-.080,.082)*gaussian(y+.234,.040);
        facialHair=facing*(chin+upperLip);
      }
      headVertex(x,y,z,blush,nostril*.12,facialHair);
    }
  }
  const bottomPole=positions.length/3;headVertex(0,-height,front+.075);
  const topPole=positions.length/3;headVertex(0,height,front-.025);
  function triangle(a,b,c){
    headIndices.push(a,b,c);a*=3;b*=3;c*=3;
    const ax=positions[a],ay=positions[a+1],bx=positions[b],by=positions[b+1],cx=positions[c],cy=positions[c+1];
    const determinant=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
    if(determinant>1e-8)frontTriangles.push({a,b,c,ax,ay,bx,by,cx,cy,determinant,
      minX:Math.min(ax,bx,cx),maxX:Math.max(ax,bx,cx),minY:Math.min(ay,by,cy),maxY:Math.max(ay,by,cy)});
  }
  for(let row=0;row<HEAD_SECTIONS.length-1;row++)for(let i=0;i<ring;i++){
    const a=row*ring+i,b=row*ring+(i+1)%ring;
    if((row+i)%2){triangle(a,b,b+ring);triangle(a,b+ring,a+ring);}
    else{triangle(a,b,a+ring);triangle(b,b+ring,a+ring);}
  }
  for(let i=0;i<ring;i++){
    const next=(i+1)%ring,top=(HEAD_SECTIONS.length-1)*ring;
    triangle(bottomPole,next,i);triangle(top+i,top+next,topPole);
  }
  function surface(x,y){
    let z=-Infinity;
    for(const {a,b,c,ax,ay,bx,by,cx,cy,determinant,minX,maxX,minY,maxY} of frontTriangles){
      if(x<minX-1e-6||x>maxX+1e-6||y<minY-1e-6||y>maxY+1e-6)continue;
      const u=((x-ax)*(cy-ay)-(cx-ax)*(y-ay))/determinant;
      const v=((bx-ax)*(y-ay)-(x-ax)*(by-ay))/determinant;
      if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001)z=Math.max(z,positions[a+2]*(1-u-v)+positions[b+2]*u+positions[c+2]*v);
    }
    return Number.isFinite(z)?z:front;
  }
  skull.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  skull.setAttribute('color',new T.Float32BufferAttribute(skinColors,3));
  skull.setIndex(headIndices);
  skull.computeVertexNormals();
  // Keep broad bone planes visible and soften the cartilage around the nose.
  const headGeometry=keep(skull.toNonIndexed());
  const headPositions=headGeometry.attributes.position,headNormals=headGeometry.attributes.normal;
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),plane=new T.Vector3(),corner=new T.Vector3();
  for(let i=0;i<headPositions.count;i+=3){
    a.fromBufferAttribute(headPositions,i);b.fromBufferAttribute(headPositions,i+1);c.fromBufferAttribute(headPositions,i+2);
    const side=Math.abs((a.x+b.x+c.x)/3),y=(a.y+b.y+c.y)/3;
    const facet=T.MathUtils.lerp(.39,.84,T.MathUtils.smoothstep(side,width*.53,width*.96))
      +.09*gaussian(y+.53,.13)-.24*gaussian(side,.139)*gaussian(y+.08,.28);
    plane.subVectors(b,a).cross(c.sub(a)).normalize();
    for(let j=i;j<i+3;j++){
      corner.fromBufferAttribute(headNormals,j).lerp(plane,soft?facet*.30:facet).normalize();
      headNormals.setXYZ(j,corner.x,corner.y,corner.z);
    }
  }
  headGeometry.computeBoundingSphere();
  mesh(headGeometry,material('#ffffff',.87,false,true),0,0,0).name='customer-detailed-face';

  function mesh(geo,mat,x,y,z,sx=1,sy=1,sz=1,shadow=true){
    const object=new T.Mesh(geo,mat);object.position.set(x,y,z);object.scale.set(sx,sy,sz);
    object.castShadow=shadow;face.add(object);return object;
  }
  const ear=keep(new T.SphereGeometry(1,9,6));
  const earShade=material('#'+new T.Color(profile.skin).multiplyScalar(.78).getHexString(),.90,false,false,!soft);
  for(const side of [-1,1]){
    const x=side*(width-.010);
    mesh(ear,skin,x,-.067,.036,.087,.132,.093).rotation.z=side*-.15;
    mesh(ear,earShade,x+side*.023,-.067,.105,.038,.073,.023,false);
  }
  if(profile.earrings){
    const earringSize=profile.earringSize??1;
    const ring=keep(new T.TorusGeometry(.050*earringSize,.010,5,12));
    const gold=material(profile.earrings,.53);
    for(const side of [-1,1]){
      mesh(ring,gold,side*(width+.027),-.16-.046*earringSize,.109,1,1.17,1,false).rotation.y=side*.28;
    }
  }
  const hair=material(profile.hair,.93,false,false,!soft);
  const style=profile.hairStyle,bob=style==='blunt-bob',afro=style==='afro';
  const sculptedFringe=bob||style==='curtain-part'||style==='loose-curls'||style==='short-fringe'||style==='neat-part'||style==='pixie'||style==='short-shag';
  const [temple,forehead,nape]=hairlines[style]??[];
  const cap=style==='bald'?null:keep(new T.SphereGeometry(1,soft?24:16,afro?12:soft?10:8,0,TAU,0,1));
  if(cap){
    const capPositions=cap.attributes.position,uv=cap.attributes.uv;
    const scalpRay=new T.Ray(),intersection=new T.Vector3();
    for(let i=0;i<capPositions.count;i++){
      const phi=TAU*uv.getX(i),headOn=Math.max(0,Math.sin(phi)),back=Math.max(0,-Math.sin(phi));
      // The front plates define the hairline of the two swept hairstyles. Keep
      // the crown behind them so its rim cannot cross the forehead as steps.
      const side=1-headOn;
      const edge=afro?1.06+.15*side+.46*side*side+.14*back+.060*Math.sin(phi*9)
        :temple-forehead*headOn**(bob?2.6:5)+nape*back**1.25+.06*Math.sin(phi*3);
      const length=1-uv.getY(i),t=(afro?Math.min(length*12/11,1):length)*edge;
      const innerRim=afro&&length>.98;
      const hem=bob?back*T.MathUtils.smoothstep(length,.68,1):0;
      const texture=afro?1+Math.sin(phi*13+t*12)*.035*Math.sin(t)**2+Math.cos(phi*9-t*8)*.029*Math.sin(t):1;
      const x=-Math.cos(phi)*(Math.sin(t)+.105*hem)*(width+(afro?.327:bob?.115:.066))*texture;
      const y=.048+Math.cos(t)*(height+(afro?.366:.054))*texture-.064*hem;
      const z=.004+Math.sin(phi)*(Math.sin(t)+.092*hem)*(depth+(afro?.307:.074))*texture;
      const radius=Math.hypot(x,z-front);
      let fittedRadius=radius;
      let scalpRadius=0;
      // Fit each section of the cap over the skull in every direction. A small
      // clearance also keeps the triangles between vertices away from the skin.
      if(radius>1e-6&&Math.abs(y)<height){
        scalpRay.origin.set(0,y,front);
        scalpRay.direction.set(x/radius,0,(z-front)/radius);
        for(let j=0;j<headPositions.count;j+=3){
          const ya=headPositions.getY(j),yb=headPositions.getY(j+1),yc=headPositions.getY(j+2);
          if(y<Math.min(ya,yb,yc)||y>Math.max(ya,yb,yc))continue;
          a.fromBufferAttribute(headPositions,j);b.fromBufferAttribute(headPositions,j+1);c.fromBufferAttribute(headPositions,j+2);
          if(scalpRay.intersectTriangle(a,b,c,false,intersection)){
            scalpRadius=Math.max(scalpRadius,intersection.distanceTo(scalpRay.origin));
            fittedRadius=Math.max(fittedRadius,scalpRadius+.031);
          }
        }
      }
      // Let the separately shaped fringe define the front rim on these styles.
      const capFit=sculptedFringe?1-T.MathUtils.smoothstep(headOn,.30,.68):1;
      // Fold the wide afro rim into the scalp so the crown has a closed underside.
      const fit=(innerRim?scalpRadius*.975:T.MathUtils.lerp(radius,fittedRadius,capFit))/Math.max(radius,1e-6);
      capPositions.setXYZ(i,x*fit,y,front+(z-front)*fit);
    }
    cap.computeVertexNormals();cap.computeBoundingSphere();
    mesh(cap,hair,0,0,0).name='customer-hair-cap';
  }

  const lockPositions=[],lockColors=[],lockIndices=[],hairBase=new T.Color(profile.hair);
  for(const [sections,tint] of hairPlanes(style)){
    const start=lockPositions.length/3;
    for(let i=0;i<sections.length;i++)for(let j=0;j<3;j++){
      const [x,y,z]=sections[i][j];
      lockPositions.push(x*scale,y*scale,z*scale);
      shade.copy(hairBase).multiplyScalar(tint*[.92,1.10,.81][j]);lockColors.push(shade.r,shade.g,shade.b);
    }
    function triangle(a,b,c){
      const ax=lockPositions[b*3]-lockPositions[a*3],ay=lockPositions[b*3+1]-lockPositions[a*3+1];
      const bx=lockPositions[c*3]-lockPositions[a*3],by=lockPositions[c*3+1]-lockPositions[a*3+1];
      if(ax*by-ay*bx>0)lockIndices.push(a,b,c);else lockIndices.push(a,c,b);
    }
    for(let i=1;i<sections.length;i++)for(let j=0;j<2;j++){
      const p=start+3*i+j,q=p-3;
      triangle(q,p,q+1);triangle(q+1,p,p+1);
    }
  }
  const point=new T.Vector3(),offset=new T.Vector3(),sides=style==='loose-curls'?10:soft?7:6;
  for(const [coordinates,radius,flatten,tint] of hairLocks(style)){
    const curve=new T.CatmullRomCurve3(coordinates.map(([x,y,z])=>new T.Vector3(x*scale,y*scale,z*scale)));
    const steps=coordinates.length+(style==='loose-curls'?3:1),frames=curve.computeFrenetFrames(steps,false),start=lockPositions.length/3;
    for(let i=0;i<=steps;i++){
      const u=i/steps;curve.getPointAt(u,point);
      const taper=Math.max(.08,Math.sin(Math.PI*u)**.37);
      for(let j=0;j<sides;j++){
        const angle=TAU*j/sides,r=radius*scale*taper;
        offset.copy(point).addScaledVector(frames.normals[i],Math.cos(angle)*r)
          .addScaledVector(frames.binormals[i],Math.sin(angle)*r*flatten);
        lockPositions.push(offset.x,offset.y,offset.z);
        const tone=tint*(1+(soft?.048:.085)*Math.cos(angle*2+u*.7));
        shade.copy(hairBase).multiplyScalar(tone);lockColors.push(shade.r,shade.g,shade.b);
        if(i!==steps){
          const a=start+i*sides+j,b=start+i*sides+(j+1)%sides;
          lockIndices.push(a,b,a+sides,b,b+sides,a+sides);
        }
      }
    }
  }
  if(lockIndices.length){
    const locksGeometry=keep(new T.BufferGeometry());
    locksGeometry.setAttribute('position',new T.Float32BufferAttribute(lockPositions,3));
    locksGeometry.setAttribute('color',new T.Float32BufferAttribute(lockColors,3));
    locksGeometry.setIndex(lockIndices);locksGeometry.computeVertexNormals();
    const lockMaterial=material('#ffffff',.94,false,true,!soft);
    mesh(locksGeometry,lockMaterial,0,0,0).name='customer-sculpted-locks';
  }

  // All inked facial details in an expression share one draw call.
  function patches(){
    const vertices=[],colors=[],indices=[];
    function patch(x,y,rx,ry,z,tint,{tilt=0,almond=false,top=1,bottom=1,clipY}={}){
      const start=vertices.length/3,color=new T.Color(tint);
      function add(px,py){
        const pyClipped=clipY?clipY(px,py):py;
        vertices.push(px,pyClipped,surface(px,pyClipped)+z);colors.push(color.r,color.g,color.b);
      }
      add(x,y);
      const segments=20;
      for(let i=0;i<=segments;i++){
        const theta=i*TAU/segments,sine=Math.sin(theta),dx=rx*Math.cos(theta);
        add(x+dx,y+sine*ry*(sine<0?bottom:top)*(almond?.62+.38*Math.abs(sine):1)+dx*tilt);
        if(i)indices.push(start,start+i,start+i+1);
      }
    }
    function stroke(points,radius,z,tint){
      const curve=new T.CatmullRomCurve3(points.map(([x,y])=>new T.Vector3(x,y,0)));
      const start=vertices.length/3,color=new T.Color(tint),n=14;
      for(let i=0;i<=n;i++){
        const u=i/n,p=curve.getPoint(u),t=curve.getTangent(u),r=radius*(.12+.88*Math.sin(Math.PI*u)**.54);
        for(const sign of [-1,1]){
          const x=p.x-sign*t.y*r,y=p.y+sign*t.x*r;
          vertices.push(x,y,surface(x,y)+z);colors.push(color.r,color.g,color.b);
        }
        if(i){const a=start+i*2;indices.push(a-2,a,a-1,a-1,a,a+1);}
      }
    }
    function build(name){
      const geometry=keep(new T.BufferGeometry());
      geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geometry.setIndex(indices);geometry.computeVertexNormals();
      const object=mesh(geometry,material('#ffffff',.76,false,true),0,0,0,1,1,1,false);
      object.name=name;return object;
    }
    return {patch,stroke,build};
  }
  const eyeDetail=patches(),eyeY=.045;
  const eyeOpening=shape.eyeOpening??1;
  const lidTint=new T.Color(profile.skin).lerp(new T.Color('#50302a'),.43);
  for(const side of [-1,1]){
    const x=shape.eye*scale*side,y=eyeY+(side<0?.004:0),tilt=side*(shape.eyeTilt??(profile.mature?.025:.073));
    const gazeX=x-side*.004;
    const clipY=(px,py)=>{
      const sine=Math.sqrt(Math.max(0,1-((px-x)/.105)**2));
      const center=y-.003+(px-x)*tilt,r=.031*eyeOpening*sine*(.62+.38*sine);
      return T.MathUtils.clamp(py,center-r,center+r);
    };
    eyeDetail.patch(x,y,.111,.040*eyeOpening,.007,lidTint,{tilt,almond:true,bottom:.76});
    eyeDetail.patch(x,y-.003,.105,.032*eyeOpening,.011,'#e3dac6',{tilt,almond:true});
    eyeDetail.patch(gazeX,y-.002,.036,.034,.016,profile.iris,{clipY});
    eyeDetail.patch(gazeX+.001,y-.003,.018,.024,.020,'#281d17',{clipY});
    eyeDetail.patch(gazeX-.010,y+.010,.006,.007,.024,'#efe3cc',{clipY});
    eyeDetail.stroke([[x-.106,y-.007],[x-.067,y+.023*eyeOpening],[x+.010,y+.033*eyeOpening],[x+.103,y+.007]],.005,.014,'#614437');
    eyeDetail.stroke([[x-.098,y-.013],[x-.030,y-.030*eyeOpening],[x+.061,y-.025*eyeOpening],[x+.104,y-.009]],.004,.012,lidTint);
    const nostrilShade=new T.Color(profile.skin).lerp(new T.Color('#54382f'),.48);
    const nostrilEdge=[[noseX-.026*scale,noseY-.008*scale],[noseX-.010*scale,noseY+.004*scale],
      [noseX+.008*scale,noseY+.007*scale],[noseX+.024*scale,noseY-.002*scale]];
    eyeDetail.stroke(nostrilEdge.map(([x,y])=>[side*x,y]),.007*scale,.009,nostrilShade);
    if(profile.mature){
      const crease=new T.Color(profile.skin).lerp(new T.Color('#754c36'),.31);
      eyeDetail.stroke([[side*.305,-.011],[side*.342,-.037],[side*.364,-.053]],.004,.012,crease);
      eyeDetail.stroke([[side*.118,-.165],[side*.171,-.222],[side*.183,-.277]],.005,.014,crease);
    }
  }
  eyeDetail.build('customer-eyes-and-lids');

  const lipTint=new T.Color(profile.skin).lerp(new T.Color(shape.lip??(profile.id==='mira'?'#9e5e49':'#a66d54')),.52);
  const mouthLine=new T.Color(profile.skin).lerp(new T.Color('#5b3528'),.55);
  const browTint=profile.mature?'#7b6252':new T.Color(profile.hair).lerp(new T.Color('#5b392b'),.29);
  if(profile.beard){
    const vertices=[],colors=[],indices=[],color=new T.Color(profile.beard);
    const length=profile.beardLength??1;
    const outline=[[-.485,.047,-.210],[-.414,-.074,-.355],[-.351,-.202,-.470],[-.265,-.244,-.556],[-.146,-.299,-.620],
      [0,-.329,-.650],[.144,-.299,-.619],[.263,-.243,-.550],[.352,-.202,-.470],[.415,-.075,-.354],[.480,.038,-.213]];
    for(let i=0;i<outline.length;i++){
      const [x,top,bottom]=outline[i];
      for(let row=0;row<3;row++){
        const y=T.MathUtils.lerp(top+(bottom-top)*length,top,row*.5),edge=i===0||i===outline.length-1;
        vertices.push(x,y,surface(x,y)+(edge?.018:row===1?.051:row===0?.032:.026));
        shade.copy(color).multiplyScalar((row===1?1.085:row===0?.88:1)*(.96+(i%3)*.02));colors.push(shade.r,shade.g,shade.b);
        if(i>0&&row>0){const p=i*3+row;indices.push(p-4,p-1,p-3,p-3,p-1,p);}
      }
    }
    const geometry=keep(new T.BufferGeometry());
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();
    const beardMaterial=material('#ffffff',.954,false,true);beardMaterial.flatShading=true;
    mesh(geometry,beardMaterial,0,0,0).name='customer-faceted-beard';
  }
  for(const upset of [false,true]){
    const expression=patches(),lift=upset?-.021:shape.smile;
    const mouthWidth=shape.mouthWidth??1;
    for(const side of [-1,1]){
      const x=side*shape.eye,inner=x-side*.103,outer=x+side*.125;
      expression.stroke([[inner,upset?.138:.164],[x-side*.039,upset?.159:.181],
        [x+side*.027,upset?.180:.186+(side<0?.006:0)],[outer,upset?.170:.153]],shape.brow??.017,.011,browTint);
    }
    const smile=[[-.140,-.273+lift*.62],[-.064,-.274-lift*.20],[.012,-.276-lift*.19],
      [.077,-.273+lift*.03],[.143,-.270+lift*.68]].map(([x,y])=>[x*mouthWidth,y]);
    expression.stroke(smile.map(([x,y])=>[x,y-.006]),.017,.010,lipTint);
    expression.stroke(smile,.006,.016,mouthLine);
    if(profile.beard){
      const moustache=new T.Color(profile.beard).multiplyScalar(1.20);
      expression.stroke([[-.171,-.265],[-.095,-.229],[-.041,-.225],[.008,-.241]],.018,.022,moustache);
      expression.stroke([[-.010,-.241],[.051,-.225],[.103,-.233],[.171,-.263]],.018,.022,moustache);
    }
    if(profile.moustache){
      expression.stroke([[-.187,-.261],[-.130,-.232],[-.067,-.215],[-.024,-.223],[0,-.238]],.024,.018,profile.moustache);
      expression.stroke([[0,-.238],[.033,-.218],[.079,-.219],[.142,-.236],[.187,-.266]],.024,.018,profile.moustache);
    }
    expression.build(upset?'customer-expression-upset':'customer-expression-calm').visible=!upset;
  }
  if(profile.glasses){
    const roundedSquare=profile.glasses==='rounded-square';
    const square=profile.glasses==='square';
    const wire=profile.glasses==='round-wire',fitted=roundedSquare||wire;
    const frameColor=profile.glassesColor??(roundedSquare?'#382824':profile.mature?'#a27656':'#593f35');
    const frameMaterial=material(frameColor,wire?.48:.66);
    const outline=roundedSquare
      ?[[-.143,.022],[-.120,.081],[-.064,.110],[.022,.114],[.104,.087],[.141,.036],[.139,-.043],
        [.104,-.098],[.030,-.118],[-.053,-.105],[-.118,-.069]]
      :[[-.143,.047],[-.106,.084],[.099,.080],[.141,.053],[.127,-.048],[.095,-.074],[-.087,-.074],[-.133,-.047]];
    const rim=keep(square||roundedSquare
      ?new T.TubeGeometry(new T.CatmullRomCurve3(outline.map(([x,y])=>new T.Vector3(x,y,0)),true),24,roundedSquare?.011:.012,5,true)
      :new T.TorusGeometry(wire?.163:.123,wire?.0075:profile.mature?.009:.011,6,26));
    const frameY=wire?eyeY-.049:eyeY,frameX=shape.eye*scale+(wire?.016:0);
    const frameDepth=x=>surface(x,eyeY)+(wire?.069:.070);
    for(const side of [-1,1]){
      const x=side*frameX;
      const frameZ=frameDepth(x);
      const frame=mesh(rim,frameMaterial,x,frameY,frameZ,fitted?1.03:1.12,roundedSquare?1.07:wire?.98:square?1:.84,1,false);
      frame.rotation.y=side*(fitted?.24:-.18);frame.rotation.z=side*-.05;
      if(fitted){
        const arm=keep(new T.TubeGeometry(new T.CatmullRomCurve3([
          new T.Vector3(x+side*(wire?.157:.147),wire?frameY+.029:.087,frameZ-(wire?.038:.030)),
          new T.Vector3(side*width,.083,.349),
          new T.Vector3(side*(width+.018),.065,.104),
          new T.Vector3(side*width,.008,.027)
        ]),7,wire?.008:.011,4,false));
        mesh(arm,frameMaterial,0,0,0,1,1,1,false);
      }
    }
    const bridgeX=wire?.044:.081,bridgeY=wire?.036:.049;
    const endDepth=x=>wire?frameDepth(Math.sign(x)*frameX)+.039:surface(x,bridgeY)+(fitted?.081:.058);
    const bridge=keep(new T.TubeGeometry(new T.CatmullRomCurve3([
      new T.Vector3(-bridgeX,bridgeY,endDepth(-bridgeX)),
      new T.Vector3(0,.085,surface(0,.085)+(wire?.025:fitted?.071:.054)),
      new T.Vector3(bridgeX,bridgeY,endDepth(bridgeX))]),8,wire?.0075:.010,6,false));
    mesh(bridge,frameMaterial,0,0,0,1,1,1,false);
  }
  return face;
}

function hairPlanes(style){
  if(style!=='blunt-bob')return [];
  const fringe=[[-.455,.282],[-.355,.252],[-.243,.244],[-.116,.236],[.008,.237],
    [.132,.242],[.255,.250],[.365,.254],[.457,.279]];
  const sections=fringe.map(([x,edge])=>{
    const z=.630-.324*(Math.abs(x)/.46)**2;
    return [[x*.42,.715,.387],[x*.82,.491,z-.032],[x,edge,z]];
  });
  return [[sections,1.10]];
}

function hairLocks(style){
  const locks=[],add=(points,r=.15,flat=.78,tint=1)=>locks.push([points,r,flat,tint]);
  if(style==='blunt-bob'){
    for(const side of [-1,1]){
      add([[side*.26,.70,.19],[side*.444,.53,.281],[side*.527,.231,.321],[side*.531,-.116,.308],
        [side*.507,-.424,.271],[side*.486,-.534,.198]],.155,.76,side<0?1.09:1);
      add([[side*.34,.56,-.174],[side*.49,.312,-.172],[side*.542,-.012,-.175],
        [side*.527,-.326,-.162],[side*.503,-.536,-.10]],.144,.88,.92);
    }
    add([[.03,.692,-.21],[.04,.490,-.464],[.058,.121,-.558],[.062,-.228,-.553],[.082,-.512,-.421]],.306,.72,.92);
  }else if(style==='short-curls'){
    for(const [x,y,tint] of [[-.40,.52,1.03],[-.25,.643,1.11],[-.09,.704,1.15],[.095,.688,1.05],[.270,.648,1.10],[.409,.52,.95]]){
      add([[x+.08,y-.02,.222],[x+.062,y+.101,.356],[x-.027,y+.092,.484],[x-.105,y-.012,.512],
        [x-.039,y-.115,.503],[x+.069,y-.074,.428]],.112,.87,tint);
    }
    add([[-.40,.53,-.213],[-.252,.685,-.353],[-.032,.745,-.339],[.204,.645,-.403],[.405,.457,-.309]],.126,.95,.97);
  }else if(style==='silver-crop'){
    add([[.342,.600,.234],[.209,.713,.421],[-.034,.735,.484],[-.275,.649,.453],[-.475,.456,.354],[-.535,.214,.208]],.140,.81,1.14);
    add([[.24,.712,.104],[.021,.768,.200],[-.248,.708,.306],[-.458,.546,.269],[-.534,.327,.151]],.134,.82,1.03);
    add([[.346,.628,.219],[.456,.534,.258],[.524,.389,.198],[.545,.153,.102],[.468,-.104,-.023]],.121,.81,.94);
    add([[.381,.527,-.207],[.257,.573,-.399],[-.044,.552,-.487],[-.334,.387,-.432],[-.455,.134,-.281]],.157,.88,.93);
  }else if(style==='short-fringe'){
    add([[-.117,.681,.214],[-.201,.624,.437],[-.269,.454,.504],[-.219,.334,.488],[-.145,.307,.428]],.115,.76,1.12);
    add([[.178,.664,.242],[.157,.607,.478],[.059,.432,.565],[-.032,.340,.546],[-.101,.317,.478]],.130,.83,1.03);
    add([[.276,.621,.222],[.381,.526,.399],[.366,.420,.411],[.331,.296,.351],[.430,.180,.230]],.105,.76,.98);
    add([[-.302,.551,.211],[-.445,.410,.320],[-.497,.260,.263],[-.465,.094,.175]],.104,.85,.93);
  }else if(style==='afro'){
    for(const [tilt,count,phase] of [[.32,5,.3],[.58,8,0],[.82,10,.5],[1.10,12,.1]]){
      for(let i=0;i<count;i++){
        const phi=TAU*(i+phase)/count,cos=Math.cos(phi),sin=Math.sin(phi);
        if(tilt>1&&sin>.76)continue;
        const t=tilt+.031*Math.sin(i*2.7),ct=Math.cos(t),st=Math.sin(t);
        const center=[-.844*cos*st,.048+1.157*ct,.851*sin*st];
        const strand=Array.from({length:5},(_,point)=>{
          const angle=TAU*point/5+phi*.83;
          const across=.074*Math.cos(angle),along=.072*Math.sin(angle);
          return [center[0]+sin*across-cos*ct*along,center[1]-st*along,center[2]+cos*across+sin*ct*along];
        });
        add(strand,.071,.80,1+.065*Math.sin(i*2.1+phase));
      }
    }
  }else if(style==='neat-part'){
    add([[.302,.628,.219],[.173,.732,.416],[-.075,.700,.555],[-.288,.551,.514],[-.445,.363,.379],[-.477,.261,.227]],.135,.79,1.14);
    add([[.287,.707,.084],[.059,.759,.235],[-.148,.730,.334],[-.369,.571,.312],[-.487,.406,.194]],.116,.79,1.04);
    add([[.342,.645,.180],[.466,.540,.273],[.517,.392,.218],[.531,.224,.141],[.496,.059,.080]],.110,.79,.95);
  }else if(style==='pixie'){
    add([[-.263,.684,.245],[-.098,.718,.438],[.110,.624,.550],[.298,.469,.476],[.417,.383,.333],[.458,.338,.239]],.116,.80,1.15);
    add([[-.218,.732,.123],[.006,.784,.231],[.253,.725,.363],[.425,.541,.334],[.509,.429,.173]],.122,.85,1.08);
    add([[-.292,.658,.171],[-.432,.522,.282],[-.520,.380,.203],[-.503,.201,.089]],.115,.80,.96);
    add([[.286,.677,-.192],[.390,.516,-.369],[.354,.297,-.475],[.241,.099,-.492],[.064,-.074,-.436]],.142,.86,.92);
  }else if(style==='short-shag'){
    add([[.194,.731,.342],[.014,.758,.467],[-.209,.641,.527],[-.368,.462,.488],[-.472,.265,.393],[-.453,.139,.284]],.128,.80,1.17);
    add([[.214,.689,.292],[.393,.626,.393],[.509,.459,.386],[.522,.244,.269],[.476,.063,.133]],.147,.83,1.05);
    for(const side of [-1,1]){
      add([[side*.31,.555,-.204],[side*.471,.367,-.354],[side*.527,.104,-.390],
        [side*.505,-.148,-.349],[side*.520,-.305,-.245],[side*.482,-.448,-.124]],.145,.80,.93);
    }
    add([[0,.683,-.253],[-.01,.473,-.482],[.05,.220,-.556],[.083,-.113,-.553],[.119,-.360,-.443]],.200,.88,.94);
  }else if(style==='loose-curls'){
    add([[-.54,.18,.18],[-.61,.39,.27],[-.607,.64,.34],[-.53,.81,.448],[-.39,.81,.544],
      [-.329,.70,.602],[-.398,.56,.615],[-.506,.54,.542]],.127,.85,1.05);
    add([[-.42,.59,.409],[-.429,.86,.37],[-.285,.979,.431],[-.147,.932,.524],[-.152,.777,.608],
      [-.272,.669,.635],[-.363,.708,.549]],.124,.83,1.14);
    add([[-.265,.626,.459],[-.224,.834,.502],[-.120,.970,.396],[-.041,1.011,.293],
      [.017,.921,.350],[-.027,.761,.483],[-.155,.692,.60]],.112,.88,1.01);
    add([[-.033,.698,.373],[.102,.956,.259],[.219,1.019,.280],[.330,.945,.381],
      [.286,.779,.540],[.173,.682,.602],[.101,.587,.581],[.156,.476,.515]],.115,.84,1.15);
    add([[.215,.714,.370],[.347,.895,.289],[.483,.877,.349],[.541,.734,.458],
      [.447,.586,.547],[.346,.513,.520]],.136,.85,1.02);
    add([[.410,.616,.281],[.559,.740,.223],[.654,.633,.313],[.632,.472,.382],[.521,.379,.395],
      [.477,.238,.319],[.523,.175,.209]],.132,.88,.92);
    add([[-.241,.841,.088],[-.436,.786,-.059],[-.555,.640,-.176],[-.606,.421,-.214],
      [-.563,.218,-.244],[-.488,.031,-.292]],.154,.95,.94);
    add([[.104,.876,-.020],[.252,.790,-.234],[.358,.629,-.391],[.408,.395,-.476],
      [.359,.173,-.526],[.268,-.071,-.510]],.157,.90,.91);
    add([[-.127,.721,-.274],[-.295,.630,-.457],[-.376,.365,-.536],[-.270,.113,-.569],
      [-.146,-.071,-.591],[.073,-.207,-.528]],.142,.90,.98);
  }else if(style==='curtain-part'){
    add([[-.055,.767,.335],[-.162,.698,.524],[-.292,.531,.566],[-.366,.344,.484],[-.448,.201,.354],[-.463,.098,.253]],.127,.80,1.10);
    add([[.012,.770,.288],[.162,.717,.464],[.294,.554,.544],[.386,.374,.462],[.456,.229,.348],[.510,.180,.203]],.145,.84,1.17);
    add([[.092,.738,.171],[.315,.706,.296],[.435,.538,.371],[.491,.374,.313],[.535,.231,.182],[.533,.134,.082]],.143,.80,1.02);
    add([[-.182,.718,.205],[-.358,.595,.361],[-.494,.390,.334],[-.545,.177,.212],[-.542,.025,.095]],.126,.83,.94);
    add([[.220,.597,-.260],[.384,.421,-.378],[.441,.144,-.389],[.454,-.106,-.342],[.423,-.332,-.266]],.139,.88,.95);
    add([[-.271,.503,-.276],[-.418,.296,-.353],[-.463,.051,-.367],[-.469,-.185,-.275],[-.390,-.361,-.230]],.136,.83,.88);
  }
  return locks;
}
