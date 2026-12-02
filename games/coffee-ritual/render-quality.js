/* Quality is selected by the player. Viewport, pointer type and frame timings
   never select a preset or lower it while the player is making coffee. */
const QUALITY_PRESETS={
  low:{pixelRatio:.75,maxPixels:550000,shadowSize:0,targetFps:null,canvasPixelRatio:.65,canvasPixels:420000},
  medium:{pixelRatio:1.25,maxPixels:1450000,shadowSize:768,targetFps:null,canvasPixelRatio:1,canvasPixels:950000},
  high:{pixelRatio:2,maxPixels:2400000,shadowSize:1536,targetFps:60,canvasPixelRatio:2.5,canvasPixels:3000000},
  ultra:{pixelRatio:2,maxPixels:2560*1440,shadowSize:2048,targetFps:60,canvasPixelRatio:2.5,canvasPixels:3000000}
};

export function qualityProfile({quality='medium',pixelRatio=1,canvas=false}={}) {
  const level=Object.hasOwn(QUALITY_PRESETS,quality)?quality:'medium',preset=QUALITY_PRESETS[level];
  const nativeRatio=Number.isFinite(pixelRatio)&&pixelRatio>0?pixelRatio:1;
  const multisample=level==='high'||level==='ultra';
  return {quality:level,detail:level,compact:level!=='high'&&level!=='ultra',canvas:!!canvas,
    antialias:multisample?'msaa-fxaa':level==='low'?'direct':'fxaa',maxSamples:multisample?4:0,
    targetFps:preset.targetFps,
    maxPixelRatio:Math.min(nativeRatio,canvas?preset.canvasPixelRatio:preset.pixelRatio),
    maxPixels:canvas?preset.canvasPixels:preset.maxPixels,shadowSize:preset.shadowSize};
}

export function createRenderBudget(renderer,profile) {
  let width=1,height=1,scale=profile.maxPixelRatio,nextFrame=null,lastFrame=null,lastIdle=false;
  let bufferWidth,bufferHeight,bufferScale;
  function apply(){
    // The chosen preset's fixed pixel ceiling also bounds large desktop screens.
    // This is sizing, not a performance-based change of the selected quality.
    scale=Math.min(profile.maxPixelRatio,Math.sqrt(profile.maxPixels/(width*height)));
    if(width===bufferWidth&&height===bufferHeight&&scale===bufferScale)return;
    if(scale!==bufferScale)renderer.setPixelRatio(scale);
    renderer.setSize(width,height,false);
    bufferWidth=width;bufferHeight=height;bufferScale=scale;
  }
  function reset(){nextFrame=lastFrame=null;}
  return {
    get profile(){return profile;},
    resize(w,h){width=Number.isFinite(w)?Math.max(1,w):1;height=Number.isFinite(h)?Math.max(1,h):1;apply();},
    setProfile(next){profile=next;reset();apply();},
    shouldRender(time,idle=false){
      if(lastFrame!==null&&time<=lastFrame)return false;
      if(!idle&&profile.targetFps===null){lastFrame=time;lastIdle=false;return true;}
      const frameInterval=1000/(idle?15:profile.targetFps);
      // Carry the fractional display refresh forward and drop missed slots
      // after a long interruption instead of trying to draw them all.
      if(nextFrame===null||idle!==lastIdle||time>=nextFrame+frameInterval){
        nextFrame=time+frameInterval;lastIdle=idle;lastFrame=time;
        return true;
      }
      if(time+.8<nextFrame)return false;
      nextFrame=Math.max(nextFrame+frameInterval,time+frameInterval*.6);
      lastFrame=time;
      return true;
    },
    reset,
    get pixelRatio(){return scale;}
  };
}

// Let the room's opaque faces fill depth before the street is shaded behind
// them. Keep the renderer's ordinary material and depth sort within each set.
export function sortOpaqueInteriorFirst(a,b){
  return Number(!!a.object.userData.outdoorOpaque)-Number(!!b.object.userData.outdoorOpaque)||
    a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||a.material.id-b.material.id||a.z-b.z||a.id-b.id;
}

export function freezeStaticTransforms(root,moving=new Set()){
  root.updateWorldMatrix(true,true);
  function freeze(object){
    if(object!==root&&(moving.has(object)||object.userData.dynamic||object.userData.action))return;
    object.matrixAutoUpdate=false;
    object.matrixWorldAutoUpdate=false;
    for(const child of object.children)freeze(child);
  }
  freeze(root);
}

// Opaque stationary casters share one depth draw per face orientation. Color
// rendering still uses the original meshes and their individual materials.
export function batchStaticShadowCasters(T,root){
  const groups=new Map(),inverse=new T.Matrix4().copy(root.matrixWorld).invert();
  const relative=new T.Matrix4(),point=new T.Vector3();
  root.traverseVisible(mesh=>{
    const m=mesh.material,g=mesh.geometry;
    if(!mesh.isMesh||mesh.isInstancedMesh||mesh.isSkinnedMesh||mesh.matrixWorldAutoUpdate||
       !mesh.castShadow||!m?.visible||m.transparent||m.alphaTest||m.alphaHash||
       m.displacementMap||mesh.customDepthMaterial||!g?.attributes.position||
       g.morphAttributes?.position||g.drawRange.start||g.drawRange.count!==Infinity)return;
    if(relative.multiplyMatrices(inverse,mesh.matrixWorld).determinant()<=0)return;
    const key=[m.side,m.shadowSide,mesh.layers.mask].join(':');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(mesh);
  });
  let savedDraws=0;
  for(const meshes of groups.values()){
    if(meshes.length<3)continue;
    let vertices=0,indices=0;
    for(const mesh of meshes){
      const g=mesh.geometry;
      vertices+=g.attributes.position.count;
      indices+=g.index?.count??g.attributes.position.count;
    }
    const positions=new Float32Array(vertices*3);
    const elements=vertices>65536?new Uint32Array(indices):new Uint16Array(indices);
    let base=0,indexOffset=0;
    for(const mesh of meshes){
      const g=mesh.geometry,source=g.attributes.position;
      relative.multiplyMatrices(inverse,mesh.matrixWorld);
      for(let i=0;i<source.count;i++)point.fromBufferAttribute(source,i).applyMatrix4(relative).toArray(positions,(base+i)*3);
      const count=g.index?.count??source.count;
      for(let i=0;i<count;i++)elements[indexOffset++]=base+(g.index?g.index.getX(i):i);
      base+=source.count;
      mesh.castShadow=false;
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.BufferAttribute(positions,3));
    geometry.setIndex(new T.BufferAttribute(elements,1));
    geometry.computeBoundingSphere();
    const source=meshes[0];
    const material=new T.ShaderMaterial({
      side:source.material.side,colorWrite:false,depthWrite:false,
      vertexShader:'void main(){ gl_Position=vec4(0.0,0.0,2.0,1.0); }',
      fragmentShader:'void main(){ gl_FragColor=vec4(0.0); }'
    });
    material.shadowSide=source.material.shadowSide;
    const caster=new T.Mesh(geometry,material);
    caster.name='static-shadow-casters';caster.castShadow=true;caster.layers.mask=source.layers.mask;
    caster.raycast=()=>{};
    root.add(caster);
    caster.updateWorldMatrix(true,false);
    caster.matrixAutoUpdate=false;caster.matrixWorldAutoUpdate=false;
    savedDraws+=meshes.length-1;
  }
  return savedDraws;
}

/* Rebuild parametric tool surfaces once for phones; never decimate triangles or
   touch the custom pitcher/decal buffers. Call on the model root before batching. */
export function simplifyMobileGeometry(T,root) {
  const replacements=new Map(),retired=new Set();
  let geometries=0,trianglesBefore=0,trianglesAfter=0;
  const triangles=g=>(g.index?g.index.count:g.attributes.position?.count||0)/3;
  function rebuild(g) {
    const p=g.parameters;if(!p)return g;
    let next=null;
    switch(g.type){
      case 'ExtrudeGeometry': {
        const o=p.options||{},curveSegments=Math.min(o.curveSegments??12,6),bevelSegments=Math.min(o.bevelSegments??3,3);
        if(curveSegments===(o.curveSegments??12)&&(o.bevelEnabled===false||bevelSegments===(o.bevelSegments??3)))return g;
        next=new T.ExtrudeGeometry(p.shapes,{...o,curveSegments,bevelSegments});
        // roundedGeometry centers its extrusion after construction. Preserve that
        // translation and the original bevel envelope, including very thin parts.
        g.computeBoundingBox();next.computeBoundingBox();
        const a=g.boundingBox,b=next.boundingBox,scale=new T.Vector3(),offset=new T.Vector3();
        for(const axis of ['x','y','z']){
          const span=b.max[axis]-b.min[axis],target=a.max[axis]-a.min[axis];
          if(span===0&&target!==0){next.dispose();return g;}
          scale[axis]=span===0?1:target/span;
          offset[axis]=a.min[axis]-b.min[axis]*scale[axis];
        }
        next.applyMatrix4(new T.Matrix4().makeScale(scale.x,scale.y,scale.z).setPosition(offset));
        next.computeVertexNormals();
        break;
      }
      case 'TorusGeometry': {
        const radial=Math.min(p.radialSegments,8),tubular=Math.min(p.tubularSegments,56);
        if(radial===p.radialSegments&&tubular===p.tubularSegments)return g;
        next=new T.TorusGeometry(p.radius,p.tube,radial,tubular,p.arc);break;
      }
      case 'CylinderGeometry': {
        const radial=Math.min(p.radialSegments,48);if(radial===p.radialSegments)return g;
        next=new T.CylinderGeometry(p.radiusTop,p.radiusBottom,p.height,radial,p.heightSegments,p.openEnded,p.thetaStart,p.thetaLength);break;
      }
      case 'LatheGeometry': {
        const segments=Math.min(p.segments,48);if(segments===p.segments)return g;
        next=new T.LatheGeometry(p.points,segments,p.phiStart,p.phiLength);break;
      }
      case 'TubeGeometry': {
        const radial=Math.min(p.radialSegments,8),tubular=Math.min(p.tubularSegments,48);
        if(radial===p.radialSegments&&tubular===p.tubularSegments)return g;
        next=new T.TubeGeometry(p.path,tubular,p.radius,radial,p.closed);break;
      }
      case 'SphereGeometry': {
        const width=Math.min(p.widthSegments,20),height=Math.min(p.heightSegments,14);
        if(width===p.widthSegments&&height===p.heightSegments)return g;
        next=new T.SphereGeometry(p.radius,width,height,p.phiStart,p.phiLength,p.thetaStart,p.thetaLength);break;
      }
      default:return g;
    }
    next.name=g.name;next.userData={...g.userData};
    next.computeBoundingBox();next.computeBoundingSphere();
    geometries++;retired.add(g);return next;
  }
  root.traverse(object=>{
    const original=object.geometry;if(!original)return;
    if(!replacements.has(original))replacements.set(original,rebuild(original));
    const replacement=replacements.get(original),instances=object.isInstancedMesh?object.count:1;
    if(object.isMesh){trianglesBefore+=triangles(original)*instances;trianglesAfter+=triangles(replacement)*instances;}
    object.geometry=replacement;
  });
  // Every in-root reference now points at its cached replacement; dispose once.
  for(const geometry of retired)geometry.dispose();
  return {geometries,trianglesBefore,trianglesAfter,savedTriangles:trianglesBefore-trianglesAfter};
}

/* Merge static meshes that share material and draw state. Nested batches stay
   within an interactive or moving branch, in that branch's local space. */
export function batchStaticMeshes(T,root,preserve=new Set(),{nested=false}={}) {
  const owners=new Map();
  const minimum=nested?2:3;
  function eligible(mesh){
    const material=mesh.material,geometry=mesh.geometry;
    return mesh.isMesh&&!mesh.isInstancedMesh&&!mesh.isSkinnedMesh&&mesh.visible&&!mesh.children.length&&
      !preserve.has(mesh)&&!mesh.name&&!mesh.userData.action&&!mesh.userData.dynamic&&!mesh.userData.noBatch&&
      material&&!Array.isArray(material)&&!material.transparent&&material.opacity>=1&&!material.vertexColors&&
      geometry?.attributes.position&&!geometry.morphAttributes?.position&&!geometry.drawRange.start&&
      geometry.drawRange.count===Infinity&&!mesh.customDepthMaterial&&!mesh.customDistanceMaterial;
  }
  function isBoundary(child){
    return child.isMesh||child.isBone||child.userData.action||child.userData.shopAction||
      child.userData.dynamic||child.userData.noBatch||preserve.has(child)||!child.visible;
  }
  function collect(parent,anchor,inheritedOrder){
    const groupOrder=parent.isGroup?parent.renderOrder:inheritedOrder;
    for(const child of parent.children){
      if(eligible(child)){
        const owner=nested?anchor:parent;
        if(!owners.has(owner))owners.set(owner,new Map());
        const groups=owners.get(owner);
        const key=[child.material.uuid,child.castShadow,child.receiveShadow,child.renderOrder,child.layers.mask,groupOrder].join(':');
        if(!groups.has(key))groups.set(key,{meshes:[],groupOrder});
        groups.get(key).meshes.push(child);
      }
      if(child.children.length)collect(child,nested&&!isBoundary(child)?anchor:child,groupOrder);
    }
  }
  let rootGroup=root;while(rootGroup&&!rootGroup.isGroup)rootGroup=rootGroup.parent;
  collect(root,root,rootGroup?.renderOrder??0);
  root.updateWorldMatrix(true,true);
  const toLocal=new T.Matrix4(),transform=new T.Matrix4();
  let sourceMeshes=0,batches=0;
  for(const [owner,groups] of owners){
    toLocal.copy(owner.matrixWorld).invert();
    let parentGroup=owner;while(parentGroup&&!parentGroup.isGroup)parentGroup=parentGroup.parent;
    const orderedOwners=new Map([[parentGroup?.renderOrder??0,owner]]);
    for(const {meshes:candidates,groupOrder} of groups.values()){
      if(candidates.length<minimum)continue;
      const meshes=candidates.filter(mesh=>transform.multiplyMatrices(toLocal,mesh.matrixWorld).determinant()>0);
      if(meshes.length<minimum)continue;
      const transformed=[];let vertices=0,indexCount=0;
      for(const mesh of meshes){
        const geometry=mesh.geometry.clone();
        geometry.applyMatrix4(transform.multiplyMatrices(toLocal,mesh.matrixWorld));
        if(!geometry.attributes.normal)geometry.computeVertexNormals();
        vertices+=geometry.attributes.position.count;
        indexCount+=geometry.index?.count??geometry.attributes.position.count;
        transformed.push(geometry);
      }
      const geometry=new T.BufferGeometry();
      for(const [name,size] of [['position',3],['normal',3],['uv',2]]){
        const array=new Float32Array(vertices*size);let offset=0;
        for(const part of transformed){
          const attribute=part.attributes[name];
          if(attribute)array.set(attribute.array,offset);
          offset+=part.attributes.position.count*size;
        }
        geometry.setAttribute(name,new T.BufferAttribute(array,size));
      }
      const indices=vertices>65536?new Uint32Array(indexCount):new Uint16Array(indexCount);
      let vertexBase=0,indexOffset=0;
      for(const part of transformed){
        const count=part.index?.count??part.attributes.position.count;
        for(let i=0;i<count;i++)indices[indexOffset++]=vertexBase+(part.index?part.index.getX(i):i);
        vertexBase+=part.attributes.position.count;
        part.dispose();
      }
      geometry.setIndex(new T.BufferAttribute(indices,1));
      geometry.computeBoundingSphere();geometry.computeBoundingBox();
      const first=meshes[0],batch=new T.Mesh(geometry,first.material);
      batch.name='static-material-batch';batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;
      batch.renderOrder=first.renderOrder;batch.layers.mask=first.layers.mask;
      for(const mesh of meshes)mesh.removeFromParent();
      if(!orderedOwners.has(groupOrder)){
        const ordered=new T.Group();ordered.renderOrder=groupOrder;
        owner.add(ordered);orderedOwners.set(groupOrder,ordered);
      }
      orderedOwners.get(groupOrder).add(batch);sourceMeshes+=meshes.length;batches++;
    }
  }
  return {sourceMeshes,batches,savedDraws:sourceMeshes-batches};
}
