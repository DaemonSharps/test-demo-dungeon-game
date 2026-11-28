/* One shadow-casting sun, a baked reflection environment, and cheap contact cues. */
export function createCafeLighting(T,renderer,scene,profile) {
  let quality=profile.quality||'medium';
  const sky=new T.HemisphereLight(0xdce9f4,0xa98e7a,1.05);scene.add(sky);
  const sun=new T.DirectionalLight(0xffe4c1,3.1);sun.name='afternoon-window-sun';
  sun.position.set(-22,22,-42);sun.target.position.set(0,-2,-10);sun.castShadow=!profile.canvas;
  Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:1,far:105});
  sun.shadow.mapSize.set(profile.shadowSize,profile.shadowSize);
  sun.shadow.normalBias=.045;sun.shadow.bias=-.00015;sun.shadow.radius=2;
  scene.add(sun,sun.target);
  const bounce=new T.DirectionalLight(0xffeee3,.42);bounce.position.set(6,8,12);scene.add(bounce);
  scene.fog=new T.Fog(0xc6d7da,65,165);
  renderer.shadowMap.enabled=!profile.canvas;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.05;renderer.setClearColor(0xc6d7da,1);

  let environment=null;
  if(!profile.canvas){
    // Captured once: large window and lamp shapes create readable reflections in steel.
    const room=new T.Scene(),materials=[],geometries=[];
    function panel(w,h,d,x,y,z,color,gain=1,side=T.FrontSide){
      const material=new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(gain),side});
      const geometry=new T.BoxGeometry(w,h,d);const mesh=new T.Mesh(geometry,material);
      mesh.position.set(x,y,z);room.add(mesh);materials.push(material);geometries.push(geometry);
    }
    panel(24,20,24,0,0,0,0xb9acaa,1,T.BackSide);
    panel(23,.15,23,0,-6,0,0x8b7564);
    panel(23,.1,23,0,9,0,0xeee7dc);
    panel(9,10,.06,-6,2,-11.5,0xe5f3ff,4.4);
    panel(.16,10,.08,-6,2,-11.4,0x7e5a59);
    panel(9,.18,.08,-6,2,-11.4,0x7e5a59);
    panel(4,8,.06,7,0,-11.5,0xdbe9f0,2.0);
    for(const x of [-7,1,8])panel(2,.06,2,x,7,-3,0xffcf98,3.3);
    const pmrem=new T.PMREMGenerator(renderer);
    environment=pmrem.fromScene(room,.035,.1,70);scene.environment=environment.texture;scene.environmentIntensity=.82;
    pmrem.dispose();for(const m of materials)m.dispose();for(const g of geometries)g.dispose();
  }

  let patch=null;
  if(profile.canvas){
    // The compatibility renderer has no shadow maps. Project the window's panes
    // onto the actual café floor along the same sunlight direction.
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
    const c=canvas.getContext('2d');c.clearRect(0,0,256,256);
    for(const x of [7,132])for(const y of [7,132]){
      const g=c.createRadialGradient(x+58,y+58,22,x+58,y+58,83);
      g.addColorStop(0,'rgba(255,231,173,.44)');g.addColorStop(.82,'rgba(255,231,173,.35)');g.addColorStop(1,'rgba(255,231,173,0)');
      c.fillStyle=g;c.fillRect(x,y,117,117);
    }
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const geometry=new T.PlaneGeometry(1,1),p=geometry.attributes.position;
    for(let i=0;i<4;i++){
      const x=p.getX(i)<0?-12.45:-2.95,y=p.getY(i)>0?5.85:-3.65;
      const fall=(y+6.47)/24;p.setXYZ(i,x+22*fall,-6.47,-20.05+32*fall);
    }
    geometry.computeVertexNormals();geometry.computeBoundingSphere();
    patch=new T.Mesh(geometry,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide}));
    patch.name='window-light-on-floor';patch.renderOrder=-2980;scene.add(patch);
  }
  let shadowTime=-1;
  return {sun,sky,environment,setQuality(next){
    quality=next.quality;
    if(sun.shadow.mapSize.x!==next.shadowSize){
      sun.shadow.map?.dispose();sun.shadow.map=null;
      sun.shadow.mapPass?.dispose();sun.shadow.mapPass=null;
      sun.shadow.mapSize.set(next.shadowSize,next.shadowSize);
    }
    renderer.shadowMap.needsUpdate=true;
  },update(time){
    const interval=quality==='high'?.05:quality==='low'?.25:.14;
    if(time-shadowTime>interval){renderer.shadowMap.needsUpdate=true;shadowTime=time;}
  },dispose(){
    if(environment&&scene.environment===environment.texture)scene.environment=null;
    environment?.dispose();sun.shadow.dispose();
    for(const object of [sun,sun.target,sky,bounce,patch])object?.removeFromParent();
    if(patch){patch.material.map.dispose();patch.material.dispose();patch.geometry.dispose();}
  }};
}

export function refineToolMaterials(T,root,profile) {
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
  const c=canvas.getContext('2d');c.fillStyle='#dedede';c.fillRect(0,0,128,128);
  let seed=319;for(let y=0;y<128;y++){seed=(1664525*seed+1013904223)>>>0;const v=195+seed%42;c.fillStyle=`rgb(${v},${v},${v})`;c.fillRect(0,y,128,1);}
  const brush=new T.CanvasTexture(canvas);brush.wrapS=brush.wrapT=T.RepeatWrapping;brush.repeat.set(2,3);
  const seen=new Set();root.traverse(o=>{
    const materials=Array.isArray(o.material)?o.material:[o.material];
    for(const material of materials){
      if(!material||seen.has(material)||!material.isMeshStandardMaterial)continue;seen.add(material);
      if(material.metalness>.65&&!material.map){material.roughness=Math.max(.17,Math.min(.38,material.roughness));material.roughnessMap=brush;material.envMapIntensity=1.15;}
      if(material.map)material.map.anisotropy=4;
    }
  });
  return {brush};
}
