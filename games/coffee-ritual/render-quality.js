/* Quality is selected by the player. Viewport, pointer type and frame timings
   never select a preset or lower it while the player is making coffee. */
const QUALITY_PRESETS={
  low:{pixelRatio:1,maxPixels:900000,shadowSize:512,targetFps:30,canvasPixelRatio:1,canvasPixels:800000},
  medium:{pixelRatio:2,maxPixels:2400000,shadowSize:1024,targetFps:30,canvasPixelRatio:1.5,canvasPixels:1500000},
  high:{pixelRatio:3,maxPixels:4000000,shadowSize:2048,targetFps:60,canvasPixelRatio:2.5,canvasPixels:3000000}
};

export function qualityProfile({quality='medium',pixelRatio=1,canvas=false}={}) {
  const level=Object.hasOwn(QUALITY_PRESETS,quality)?quality:'medium',preset=QUALITY_PRESETS[level];
  const nativeRatio=Number.isFinite(pixelRatio)&&pixelRatio>0?pixelRatio:1;
  return {quality:level,detail:level,compact:level!=='high',canvas:!!canvas,
    antialias:level==='high'?'msaa-fxaa':'fxaa',maxSamples:level==='high'?4:0,
    targetFps:canvas?20:preset.targetFps,
    maxPixelRatio:Math.min(nativeRatio,canvas?preset.canvasPixelRatio:preset.pixelRatio),
    maxPixels:canvas?preset.canvasPixels:preset.maxPixels,shadowSize:preset.shadowSize};
}

export function createRenderBudget(renderer,profile) {
  let interval=1000/profile.targetFps,width=1,height=1,scale=profile.maxPixelRatio,lastFrame=-Infinity;
  function apply(){
    // The chosen preset's fixed pixel ceiling also bounds large desktop screens.
    // This is sizing, not a performance-based change of the selected quality.
    scale=Math.min(profile.maxPixelRatio,Math.sqrt(profile.maxPixels/(width*height)));
    renderer.setPixelRatio(scale);renderer.setSize(width,height,false);
  }
  return {
    get profile(){return profile;},
    resize(w,h){width=Number.isFinite(w)?Math.max(1,w):1;height=Number.isFinite(h)?Math.max(1,h):1;apply();},
    setProfile(next){profile=next;interval=1000/profile.targetFps;lastFrame=-Infinity;apply();},
    shouldRender(time){if(time-lastFrame<interval-.8)return false;lastFrame=time;return true;},
    reset(){lastFrame=-Infinity;},
    get pixelRatio(){return scale;}
  };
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

/* Merge only static siblings that share a material and draw state. Interactive
   groups, named/animated meshes and all object identities used by app.js survive. */
export function batchStaticMeshes(T,root,preserve=new Set()) {
  const parents=[];root.traverse(o=>{if(o.children.length)parents.push(o);});
  let sourceMeshes=0,batches=0;
  for(const parent of parents){
    const groups=new Map();
    for(const mesh of [...parent.children]){
      const m=mesh.material,g=mesh.geometry;
      if(!mesh.isMesh||mesh.isInstancedMesh||mesh.isSkinnedMesh||!mesh.visible||mesh.children.length||
        preserve.has(mesh)||mesh.name||mesh.userData.action||mesh.userData.dynamic||mesh.userData.noBatch||
        !m||Array.isArray(m)||m.transparent||m.opacity<1||m.vertexColors||!g?.attributes.position||g.morphAttributes?.position||g.drawRange.start||g.drawRange.count!==Infinity)continue;
      mesh.updateMatrix();if(mesh.matrix.determinant()<0)continue;
      const key=[m.uuid,mesh.castShadow,mesh.receiveShadow,mesh.renderOrder,mesh.layers.mask].join(':');
      if(!groups.has(key))groups.set(key,[]);groups.get(key).push(mesh);
    }
    for(const meshes of groups.values()){
      if(meshes.length<3)continue;
      const transformed=[];let vertices=0;
      for(const mesh of meshes){
        mesh.updateMatrix();let g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();
        g.applyMatrix4(mesh.matrix);if(!g.attributes.normal)g.computeVertexNormals();
        vertices+=g.attributes.position.count;transformed.push(g);
      }
      const geometry=new T.BufferGeometry();
      for(const [name,size] of [['position',3],['normal',3],['uv',2]]){
        const array=new Float32Array(vertices*size);let offset=0;
        for(const g of transformed){const a=g.attributes[name];if(a)array.set(a.array,offset);offset+=g.attributes.position.count*size;}
        geometry.setAttribute(name,new T.BufferAttribute(array,size));
      }
      geometry.computeBoundingSphere();geometry.computeBoundingBox();
      const first=meshes[0],batch=new T.Mesh(geometry,first.material);
      batch.name='static-material-batch';batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;
      batch.renderOrder=first.renderOrder;batch.layers.mask=first.layers.mask;
      for(const mesh of meshes)parent.remove(mesh);
      for(const g of transformed)g.dispose();
      parent.add(batch);sourceMeshes+=meshes.length;batches++;
    }
  }
  return {sourceMeshes,batches,savedDraws:sourceMeshes-batches};
}
