/* A bounded render budget. Gameplay time and input are independent of resolution. */
export function deviceProfile({width=1280,pixelRatio=1,coarse=false,canvas=false}={}) {
  const mobile=coarse||width<750;
  return {mobile,canvas,targetFps:canvas?20:mobile?30:60,
    maxPixelRatio:Math.min(pixelRatio,canvas?1.5:mobile?2.25:1.6),
    minPixelRatio:Math.min(pixelRatio,canvas?1:mobile?1.5:1),
    maxPixels:mobile?(canvas?1050000:2500000):2400000,shadowSize:1024};
}

export function createRenderBudget(renderer,profile) {
  const interval=1000/profile.targetFps;
  let width=1,height=1,quality=1,scale=profile.maxPixelRatio,lastFrame=-Infinity;
  let averageInterval=interval,averageCost=0,warmupStart=null,lastChange=-Infinity;
  let slowSince=null,fastSince=null;
  const cap=()=>Math.min(profile.maxPixelRatio,Math.sqrt(profile.maxPixels/(width*height)));
  const floor=()=>Math.min(profile.minPixelRatio??1,cap());
  function apply(){
    scale=Math.min(cap(),Math.max(floor(),cap()*quality));
    renderer.setPixelRatio(scale);renderer.setSize(width,height,false);
  }
  return {
    profile,
    // Keep an adaptive fraction rather than the last absolute pixel ratio. A large
    // viewport must not permanently blur the scene after returning to portrait.
    resize(w,h){width=Math.max(1,w);height=Math.max(1,h);apply();},
    shouldRender(time){if(time-lastFrame<interval-.8)return false;lastFrame=time;return true;},
    reset(){lastFrame=-Infinity;averageInterval=interval;averageCost=0;warmupStart=null;slowSince=null;fastSince=null;},
    observe(frameInterval,cost,time){
      if(profile.canvas)return;
      if(warmupStart===null)warmupStart=time;
      averageInterval+=.045*(Math.min(frameInterval,150)-averageInterval);
      averageCost+=.045*(cost-averageCost);
      // Shader compilation and the first texture uploads are not steady load.
      if(time-warmupStart<6000){slowSince=null;fastSince=null;return;}
      const slow=averageInterval>interval*1.5||averageCost>interval*.88;
      const fast=averageInterval<interval*1.2&&averageCost<interval*.72;
      slowSince=slow?(slowSince??time):null;
      fastSince=fast?(fastSince??time):null;
      if(time-lastChange<6000)return;
      let next=scale;
      if(slowSince!==null&&time-slowSince>=3000)next=Math.max(floor(),scale*.92);
      else if(fastSince!==null&&time-fastSince>=6000)next=Math.min(cap(),scale*1.06);
      if(Math.abs(next-scale)>.025){quality=next/cap();lastChange=time;slowSince=null;fastSince=null;apply();}
    },
    get pixelRatio(){return scale;},
    get averageFrameMs(){return averageInterval;}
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
