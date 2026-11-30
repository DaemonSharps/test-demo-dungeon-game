const TAU=2*Math.PI;
const gaussian=(value,width)=>Math.exp(-((value/width)**2));

// Real-scale facial features follow the shape of the face instead of floating in
// front of it. The existing head bone still drives pose, gaze and silhouette.
export function createCustomerFace(T,profile,keep,material){
  const face=new T.Group(),shape=profile.headScale;
  const wide=profile.id==='lev'?1.06:profile.id==='asya'?.96:1;
  const width=.522*shape*wide,height=.705*shape,depth=.495*shape;
  const front=.057;
  const skin=material(profile.skin,.62);
  skin.userData.surface='skin';
  const baseTone=new T.Color(profile.skin),shade=new T.Color();
  function headWidth(y){
    return width * (1 - .16 * gaussian(y + .52,.28));
  }
  function features(x,y,frontness){
    const temple=Math.abs(x);
    const bridge=.105*gaussian(x,.068)*gaussian(y-.02,.19);
    const nose=(profile.id==='lev'?.16:.132)*gaussian(x,.113)*gaussian(y+.10,.079);
    const eyes=-.036*gaussian(temple-.197,.105)*gaussian(y-.058,.063);
    const cheeks=.038*gaussian(temple-.29,.125)*gaussian(y+.12,.10);
    const chin=.055*gaussian(x,.18)*gaussian(y+.425,.12);
    return frontness*(bridge+nose+eyes+cheeks+chin+.043);
  }
  function surfaceDepth(x,y){
    const normalZ=Math.sqrt(Math.max(0,1-(x/headWidth(y))**2-(y/height)**2));
    return front + depth * normalZ + features(x,y,normalZ);
  }
  const skull=keep(new T.SphereGeometry(1,48,32)),positions=skull.attributes.position,colors=[];
  for(let i=0;i<positions.count;i++){
    const y=positions.getY(i)*height,frontness=Math.max(0,positions.getZ(i));
    const x=positions.getX(i)*headWidth(y),z=front+positions.getZ(i)*depth+features(x,y,frontness);
    positions.setXYZ(i,x,y,z);
    const warmth=frontness*(.10*gaussian(Math.abs(x)-.26,.15)*gaussian(y+.13,.16)+.07*gaussian(x,.2)*gaussian(y+.105,.17));
    const mottling=.019*Math.sin(x*83+y*61)*Math.sin(y*69);
    shade.copy(baseTone);
    shade.r=(1+warmth*.15+mottling)*shade.r;
    shade.g=(1-warmth*.66+mottling)*shade.g;
    shade.b=(1-warmth*.34+mottling)*shade.b;
    colors.push(shade.r,shade.g,shade.b);
  }
  skull.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  skull.computeVertexNormals();skull.computeBoundingSphere();
  const faceSkin=material('#ffffff',.619,null,true);
  faceSkin.userData.surface='skin';
  const head=new T.Mesh(skull,faceSkin);head.name='customer-detailed-face';
  head.castShadow=true;head.receiveShadow=true;face.add(head);

  const ear=keep(new T.SphereGeometry(1,16,10));
  function volume(geo,mat,x,y,z,sx,sy,sz){
    const mesh=new T.Mesh(geo,mat);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);
    face.add(mesh);return mesh;
  }
  const hair=material(profile.hair,.52);
  hair.userData.surface='hair';
  const cap=keep(new T.SphereGeometry(1,42,21,0,TAU,0,1));
  const capPositions=cap.attributes.position;
  for(let i=0;i<capPositions.count;i++){
    const u=cap.attributes.uv.getX(i),angle=TAU*u;
    const forehead=Math.max(0,Math.sin(angle));
    const limit=1.76-.66*forehead**4+.07*Math.sin(angle*3);
    const t=(1-cap.attributes.uv.getY(i))*limit;
    const strands=1+.019*Math.sin(angle*33+t*5)+.012*Math.sin(angle*17+t*11);
    capPositions.setXYZ(i,-Math.cos(angle)*Math.sin(t)*(width+.056)*strands,
      .047+Math.cos(t)*(height+.028)*strands,.008+Math.sin(angle)*Math.sin(t)*(depth+.095)*strands);
  }
  cap.computeVertexNormals();cap.computeBoundingSphere();
  const hairPart=volume(cap,hair,0,0,0,1,1,1);hairPart.castShadow=true;
  if(profile.hairStyle==='bob'){
    volume(ear,hair,0,-.21,-.29,.49,.51,.28);
    for(const side of [-1,1]){
      const lock=volume(ear,hair,side*.47,-.17,-.023,.12,.48,.34);
      lock.rotation.z=-side*.16;
    }
  }else if(profile.hairStyle==='bun'){
    const bun=volume(ear,hair,0,.37,-.48,.25,.25,.27);
    bun.castShadow=true;
  }else if(profile.hairStyle==='curls'){
    for(let i=0;i<7;i++){
      const angle=i/6*Math.PI;
      volume(ear,hair,Math.cos(angle)*.40,.56+Math.sin(angle)*.12,.27,.14,.13,.15);
    }
  }
  const seam=material('#5e4540',.79);
  const glasses=material('#493b33',.53);
  const eye=material('#ded9cb',.36);
  const iris=material(profile.id==='mira'?'#615c4e':'#574b3d',.40);
  const pupil=material('#201814',.38);
  const lip=material(profile.id==='asya'?'#ab6a63':'#a86c5d',.54);
  // Curved patches follow the cheeks, eyelids and mouth as the view turns.
  const details=[],detailColors=[],detailIndices=[];
  function oval(x,y,rx,ry,z,mat,tilt=0){
    const start=details.length/3,tint=mat.color;
    details.push(x,y,surfaceDepth(x,y)+z);detailColors.push(tint.r,tint.g,tint.b);
    for(let i=0;i<=24;i++){
      const theta=i*TAU/24,px=x+Math.cos(theta)*rx,py=y+Math.sin(theta)*ry+(px-x)*tilt;
      details.push(px,py,surfaceDepth(px,py)+z);detailColors.push(tint.r,tint.g,tint.b);
      if(i>0)detailIndices.push(start,start+i,start+i+1);
    }
  }
  const eyeX=.193*shape,eyeY=.047;
  let glassesRim=null;
  if(profile.hairStyle==='short')glassesRim=keep(new T.TorusGeometry(.135,.012,5,24));
  for(const side of [-1,1]){
    const x=eyeX*side;
    volume(ear,skin,side*(width-.011),-.057,-.026,.086,.145,.098);
    oval(x,eyeY,.115,.038,.008,seam,side*.10);
    oval(x,eyeY-.004,.100,.026,.010,eye,side*.10);
    oval(x-side*.010,eyeY-.002,.031,.030,.014,iris);
    oval(x-side*.010,eyeY-.002,.016,.022,.016,pupil);
    oval(x,eyeY+.106,.115,.020,.009,hair,side*-.16);
    if(glassesRim)volume(glassesRim,glasses,x,eyeY,surfaceDepth(x,eyeY)+.064,1.04,.78,1);
  }
  if(glassesRim)volume(keep(new T.BoxGeometry(.143,.024,.024)),glasses,0,eyeY+.040,surfaceDepth(0,eyeY)+.025,1,1,1);
  oval(0,-.287,.124,.029,.005,lip);
  oval(0,-.291,.117,.010,.007,seam);
  const featuresGeometry=keep(new T.BufferGeometry());
  featuresGeometry.setAttribute('position',new T.Float32BufferAttribute(details,3));
  featuresGeometry.setAttribute('color',new T.Float32BufferAttribute(detailColors,3));
  featuresGeometry.setIndex(detailIndices);featuresGeometry.computeVertexNormals();
  face.add(new T.Mesh(featuresGeometry,material('#ffffff',.54,null,true)));
  return face;
}
