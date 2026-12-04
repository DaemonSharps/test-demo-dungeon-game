// Profiles follow the skinned mesh order in characters.glb.
export const CUSTOMER_PROFILES = Object.freeze([
  {id:'mira',name:'Мира',ageGroup:'adult'},
  {id:'nika',name:'Ника',ageGroup:'adult'},
  {id:'asya',name:'Ася',ageGroup:'adult'},
  {id:'lev',name:'Лев',ageGroup:'adult'},
  {id:'timur',name:'Тимур',ageGroup:'adult'},
  {id:'oleg',name:'Олег',ageGroup:'adult'},
  {id:'rita',name:'Рита',ageGroup:'child'},
  {id:'danya',name:'Даня',ageGroup:'child'},
  {id:'baby',name:'Малыш',ageGroup:'child',streetOnly:true}
].map(Object.freeze));

function canvasTexturePixels(canvas,image) {
  const {width,height} = image;
  canvas.width=width;canvas.height=height;
  const context = canvas.getContext('2d',{willReadFrequently:true});
  context.drawImage(image,0,0);
  return {width,height,data:context.getImageData(0,0,width,height).data};
}

function addCanvasColors(T,geometry,{width,height,data}) {
  const uv = geometry.attributes.uv, colors = new Float32Array(uv.count*3), color = new T.Color();
  for (let i=0;i<uv.count;i++) {
    const x = Math.min(width-1,Math.max(0,Math.floor(uv.getX(i)*width)));
    const y = Math.min(height-1,Math.max(0,Math.floor(uv.getY(i)*height)));
    const pixel = (y*width+x)*4;
    color.setRGB(data[pixel]/255,data[pixel+1]/255,data[pixel+2]/255,T.SRGBColorSpace).toArray(colors,i*3);
  }
  geometry.setAttribute('color',new T.BufferAttribute(colors,3));
}

export function createCustomerLibrary(T,asset,{canvas=false}={}) {
  if (asset.models.length!==CUSTOMER_PROFILES.length) throw new Error('Unexpected character roster in characters.glb');
  const instances = new Set();
  let disposed = false;
  const scratch = canvas ? document.createElement('canvas') : null;
  const pixels = canvas ? asset.images.map(image=>canvasTexturePixels(scratch,image)) : [];
  const textures = canvas ? [] : asset.images.map(image=>{
    const texture = new T.Texture(image);
    texture.colorSpace=T.SRGBColorSpace;texture.flipY=false;texture.needsUpdate=true;
    return texture;
  });
  const materials = asset.images.map((_,index)=>new T.MeshStandardMaterial({
    map:textures[index] ?? null,vertexColors:canvas,roughness:.88
  }));
  const models = asset.models.map((data,index)=>{
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(data.positions,3));
    geometry.setAttribute('normal',new T.BufferAttribute(data.normals,3));
    geometry.setAttribute('uv',new T.BufferAttribute(data.uv,2));
    geometry.setAttribute('skinIndex',new T.BufferAttribute(data.skinIndex,4));
    geometry.setAttribute('skinWeight',new T.BufferAttribute(data.skinWeight,4));
    geometry.setIndex(new T.BufferAttribute(data.indices,1));
    geometry.computeBoundingBox();
    if (canvas) addCanvasColors(T,geometry,pixels[data.image]);

    // Both vertices and inverse binds are in the packed scene's coordinate
    // system. Keep them there and center each actor with its outer group.
    const {min,max} = geometry.boundingBox;
    const origin = new T.Vector3((min.x+max.x)*.5,min.y,0);
    const sourceHeight = max.y-min.y;
    const base = CUSTOMER_PROFILES[index];
    const height = base.ageGroup==='adult' ? sourceHeight*5 : base.streetOnly ? 3.5 : sourceHeight*6;
    const profile = {...base,height,heightScale:height/9.3};
    const inverses = data.joints.map((_,i)=>new T.Matrix4().fromArray(data.inverses,i*16));
    const frames = inverses.map(inverse=>inverse.clone().invert());
    const rest = data.joints.map(({name,parent},i)=>{
      const world = frames[i], local = world.clone();
      if (parent>=0) local.premultiply(inverses[parent]);
      return {
        name,parent,local,position:new T.Vector3().setFromMatrixPosition(world),
        rotation:new T.Quaternion().setFromRotationMatrix(world)
      };
    });
    return {geometry,material:materials[data.image],profile,origin,scale:height/sourceHeight,inverses,rest};
  });

  function create(index) {
    const {geometry,material,profile,origin,scale,inverses,rest} = models[index];
    // Only the guest itself is a Group. Nested Groups reset WebGL's inherited sort order.
    const root = new T.Object3D(), mesh = new T.SkinnedMesh(geometry,material);
    root.scale.setScalar(scale);mesh.position.copy(origin).negate();root.add(mesh);
    mesh.name='customer-body';mesh.userData.customerBody=true;mesh.userData.noBatch=true;
    mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;

    const bones = rest.map(frame=>{
      const bone = new T.Bone();
      bone.name=frame.name;frame.local.decompose(bone.position,bone.quaternion,bone.scale);
      return bone;
    });
    rest.forEach(({parent},i)=>(parent<0?mesh:bones[parent]).add(bones[i]));
    const skeleton = new T.Skeleton(bones,inverses);
    mesh.bind(skeleton,new T.Matrix4());

    const jointIndex = new Map(rest.map(({name},i)=>[name,i]));
    const hips = bones[jointIndex.get('spine')], hipRestY = hips.position.y;
    const head = bones[jointIndex.get('spine.005')], headRest = head.quaternion.clone();
    const headEuler = new T.Euler();
    // The rig names its anatomical sides. Café pose coordinates use signed X.
    function chain(side,names) {
      const [a,b,c] = names.map(name=>jointIndex.get(`${name}.${side<0?'R':'L'}`));
      const first = rest[b].position.clone().sub(rest[a].position);
      const second = rest[c].position.clone().sub(rest[b].position);
      return {
        a,b,c,upper:bones[a],lower:bones[b],end:bones[c],
        firstLength:first.length(),secondLength:second.length(),
        first:first.normalize(),second:second.normalize()
      };
    }
    const arms = [-1,1].map(side=>chain(side,['upper_arm','forearm','hand']));
    const legs = [-1,1].map(side=>chain(side,['thigh','shin','foot']));
    const standingHip = (rest[legs[0].a].position.y+rest[legs[1].a].position.y)*.5-origin.y;
    const from = new T.Vector3(), target = new T.Vector3(), hint = new T.Vector3(), direction = new T.Vector3();
    const bend = new T.Vector3(), middle = new T.Vector3(), segment = new T.Vector3();
    const upperRotation = new T.Quaternion(), lowerRotation = new T.Quaternion(), headRotation = new T.Quaternion();

    function aim(limb,bodyOffset,levelFoot) {
      const {a,b,c,upper,lower,end,first,second,firstLength,secondLength} = limb;
      from.copy(rest[a].position);from.y+=bodyOffset;
      direction.subVectors(target,from);
      const distance = Math.min(firstLength+secondLength-.0001,
        Math.max(Math.abs(firstLength-secondLength)+.0001,direction.length()));
      direction.normalize();
      bend.subVectors(hint,from);
      bend.addScaledVector(direction,-bend.dot(direction)).normalize();
      const along = (firstLength**2-secondLength**2+distance**2)/(2*distance);
      middle.copy(direction).multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,firstLength**2-along**2)));
      upperRotation.setFromUnitVectors(first,segment.copy(middle).normalize()).multiply(rest[a].rotation);
      lowerRotation.setFromUnitVectors(second,segment.copy(direction).multiplyScalar(distance).sub(middle).normalize()).multiply(rest[b].rotation);
      upper.quaternion.copy(rest[rest[a].parent].rotation).invert().multiply(upperRotation);
      lower.quaternion.copy(upperRotation).invert().multiply(lowerRotation);
      if (levelFoot) end.quaternion.copy(lowerRotation).invert().multiply(rest[c].rotation);
    }

    function setPose(pose) {
      const poseUnits = profile.heightScale/scale;
      const seatDrop = Math.max(0,standingHip-2.55/scale);
      const oldDrop = Math.max(0,4.05-2.55/profile.heightScale);
      const bodyOffset = (pose.bodyY+oldDrop*pose.sit)*poseUnits-seatDrop*pose.sit;
      const extraDrop = bodyOffset-pose.bodyY*poseUnits;
      hips.position.y=hipRestY+bodyOffset;
      for (let i=0;i<2;i++) {
        const arm = pose.arms[i],leg = pose.legs[i];
        target.copy(arm.wrist).multiplyScalar(poseUnits).add(origin);target.y+=bodyOffset;
        hint.copy(arm.elbow).multiplyScalar(poseUnits).add(origin);hint.y+=bodyOffset;
        aim(arms[i],bodyOffset,false);
        const foot = rest[legs[i].c].position;
        target.set(foot.x,foot.y+(leg.ankle.y-.30)*poseUnits,foot.z+(leg.ankle.z-.17)*poseUnits);
        hint.copy(leg.knee).multiplyScalar(poseUnits).add(origin);hint.y+=extraDrop;
        aim(legs[i],bodyOffset,true);
      }
      headRotation.setFromEuler(headEuler.set(pose.angry?.11:0,pose.headYaw,pose.headTilt));
      head.quaternion.copy(headRest).multiply(headRotation);
    }
    function getHandPoint(side,target) {
      const hand = arms[side<0?0:1].end;
      hand.getWorldPosition(target);
      return root.parent ? root.parent.worldToLocal(target) : target;
    }
    const actor = {root,mesh,profile,setPose,getHandPoint};
    instances.add(actor);
    return actor;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const actor of instances) {
      actor.mesh.skeleton.dispose();actor.root.removeFromParent();
    }
    instances.clear();
    for (const {geometry} of models) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const texture of textures) texture.dispose();
  }
  return {create,dispose};
}
