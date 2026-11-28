/* Original, bounded approximation of sunlight in air. No raymarch or extra render pass. */
export function createCafeAtmosphere(T,{mobile=false,compact=mobile,canvas=false,reduced=false}={}) {
  const root=new T.Group();root.name='cafe-window-atmosphere';
  const economical=compact||canvas,beamCount=economical?2:4,dustCount=economical?24:64;
  const geometries=[],materials=[],textures=[],beams=[];
  // The direction agrees with lighting.js: (-22,22,-42) -> (0,-2,-10).
  const sunX=22,sunY=-24,sunZ=32,floor=-6.5;
  const ignoreRaycast=()=>{};

  function texture(width,height,paint) {
    const surface=document.createElement('canvas');surface.width=width;surface.height=height;
    const context=surface.getContext('2d'),pixels=context.createImageData(width,height);
    paint(pixels.data,width,height);context.putImageData(pixels,0,0);
    const map=new T.CanvasTexture(surface);map.colorSpace=T.SRGBColorSpace;
    textures.push(map);return map;
  }
  // A single shared gradient feathers both edges and ends, avoiding a solid light curtain.
  const beamMap=texture(64,256,(data,w,h)=>{
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=x/(w-1),v=y/(h-1),i=(y*w+x)*4;
      const edge=Math.pow(Math.sin(Math.PI*u),1.8);
      const length=Math.pow(Math.sin(Math.PI*v),.65)*(1-.58*v);
      data[i]=255;data[i+1]=241;data[i+2]=215;data[i+3]=Math.round(200*edge*length);
    }
  });
  const beamMaterial=new T.MeshBasicMaterial({map:beamMap,color:0xffffff,
    transparent:true,opacity:canvas?.055:.065,depthWrite:false,depthTest:true,
    side:T.DoubleSide,toneMapped:false,alphaTest:.001});
  materials.push(beamMaterial);
  const positions=[[-9.80,5.35],[-5.00,5.35],[-9.80,.55],[-5.00,.55]];
  for(let i=0;i<beamCount;i++){
    const [x,y]=positions[i],z=-19.77,width=4.12,travel=(y-floor-.09)/-sunY;
    const geometry=new T.PlaneGeometry(1,1),p=geometry.attributes.position;
    p.setXYZ(0,x-width/2,y,z);p.setXYZ(1,x+width/2,y,z);
    p.setXYZ(2,x-width/2+sunX*travel,y+sunY*travel,z+sunZ*travel);
    p.setXYZ(3,x+width/2+sunX*travel,y+sunY*travel,z+sunZ*travel);
    geometry.computeVertexNormals();geometry.computeBoundingSphere();geometries.push(geometry);
    const beam=new T.Mesh(geometry,beamMaterial);beam.name=`window-sunbeam-${i+1}`;
    // Canvas draws the room furniture and visitors later; WebGL also depth-tests the beams.
    beam.renderOrder=-2700;beam.raycast=ignoreRaycast;beam.userData.noBatch=true;
    root.add(beam);beams.push({x,y,z,width,travel});
  }

  const dustMap=texture(32,32,(data,w,h)=>{
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const dx=(x+.5)/w*2-1,dy=(y+.5)/h*2-1,r2=dx*dx+dy*dy,i=(y*w+x)*4;
      const edge=Math.max(0,1-r2);
      data[i]=255;data[i+1]=240;data[i+2]=207;
      data[i+3]=Math.round(230*edge*edge*edge);
    }
  });
  const dustMaterial=canvas?
    new T.MeshBasicMaterial({map:dustMap,color:0xffffff,transparent:true,opacity:.24,
      depthWrite:false,depthTest:true,side:T.DoubleSide,toneMapped:false}):
    new T.PointsMaterial({map:dustMap,color:0xffefce,size:.06,sizeAttenuation:true,
      transparent:true,opacity:.26,depthWrite:false,depthTest:true,vertexColors:true,
      toneMapped:false,alphaTest:.002});
  materials.push(dustMaterial);
  const dustGeometry=canvas?new T.PlaneGeometry(1,1):new T.BufferGeometry();
  const locations=new Float32Array(dustCount*3),colors=new Float32Array(dustCount*3);
  if(!canvas){
    dustGeometry.setAttribute('position',new T.BufferAttribute(locations,3).setUsage(T.DynamicDrawUsage));
    dustGeometry.setAttribute('color',new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage));
  }
  geometries.push(dustGeometry);
  // The compatibility renderer textures PlaneGeometry, so its pool uses shared instanced quads.
  const dust=canvas?new T.InstancedMesh(dustGeometry,dustMaterial,dustCount):new T.Points(dustGeometry,dustMaterial);
  dust.name='window-dust-pool';dust.renderOrder=-2690;dust.raycast=ignoreRaycast;
  dust.userData.dynamic=true;dust.userData.noBatch=true;root.add(dust);
  const bounds=new T.Sphere(new T.Vector3(-3,-.5,-12),17);
  if(canvas){dust.instanceMatrix.setUsage(T.DynamicDrawUsage);dust.boundingSphere=bounds;}
  else dustGeometry.boundingSphere=bounds;
  const instance=new T.Object3D();instance.rotation.x=-.25;
  const seeds=new Float32Array(dustCount*4);let seed=63049;
  for(let i=0;i<seeds.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;seeds[i]=seed/4294967296;
  }
  function placeDust(time) {
    for(let i=0;i<dustCount;i++){
      const beam=beams[i%beamCount],s=i*4,p=i*3,phase=seeds[s+2]*Math.PI*2;
      const progress=.13+seeds[s]*.70+.028*Math.sin(time*.075+phase);
      const along=beam.travel*progress;
      const across=(seeds[s+1]-.5)*beam.width*.66+.075*Math.sin(time*.11+phase*1.7);
      const x=beam.x+sunX*along+across;
      const y=beam.y+sunY*along+.11*Math.sin(time*.09+phase*1.3);
      const z=beam.z+sunZ*along+.08*Math.cos(time*.07+phase);
      // Smooth, very slow variation; particles never respawn or jump across the room.
      const glint=.53+.25*Math.sin(time*.13+phase)*Math.sin(time*.13+phase);
      if(canvas){
        const size=(.055+seeds[s+3]*.035)*(.82+glint*.18);
        instance.position.set(x,y,z);instance.scale.setScalar(size);instance.updateMatrix();
        dust.setMatrixAt(i,instance.matrix);
      }else{
        locations[p]=x;locations[p+1]=y;locations[p+2]=z;
        colors[p]=glint;colors[p+1]=glint;colors[p+2]=glint;
      }
    }
    if(canvas)dust.instanceMatrix.needsUpdate=true;
    else{dustGeometry.attributes.position.needsUpdate=true;dustGeometry.attributes.color.needsUpdate=true;}
  }
  placeDust(0);
  let disposed=false,time=0;
  const stats=Object.freeze({beams:beamCount,particles:dustCount,textures:textures.length,
    drawObjects:beamCount+1,triangles:beamCount*2+(canvas?dustCount*2:0),raymarch:false});
  return {root,stats,
    update(dt,elapsed){
      if(disposed||reduced)return;
      time=Number.isFinite(elapsed)?elapsed:time+Math.max(0,Math.min(.1,dt||0));
      placeDust(time);
    },
    dispose(){
      if(disposed)return;disposed=true;root.removeFromParent();root.clear();
      if(canvas)dust.dispose();
      for(const geometry of geometries)geometry.dispose();
      for(const material of materials)material.dispose();
      for(const map of textures)map.dispose();
    }
  };
}
