/* One shadow-casting sun, a baked reflection environment, and cheap contact cues. */
import {captureRoomProbe} from './reflection-probe.js?v=20261130-session';
export function createCafeLighting(T,renderer,scene,profile,loadingManager) {
  let quality=profile.quality||'medium',shadowTime=-Infinity;
  let shadowPending=false,wasMoving=false;
  const sky=new T.HemisphereLight(0xdce9f4,0xa98e7a,1.05);scene.add(sky);
  const sun=new T.DirectionalLight(0xffe4c1,3.1);sun.name='afternoon-window-sun';
  sun.position.set(-22,22,-42);sun.target.position.set(0,-2,-10);sun.castShadow=!profile.canvas&&profile.shadowSize>0;
  Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:1,far:105});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(profile.shadowSize,profile.shadowSize);
  sun.shadow.normalBias=.045;sun.shadow.bias=-.00015;sun.shadow.radius=2;
  sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=sun.castShadow;
  scene.add(sun,sun.target);
  const bounce=new T.DirectionalLight(0xffeee3,.42);bounce.position.set(6,8,12);scene.add(bounce);
  scene.fog=new T.Fog(0xc6d7da,65,165);
  renderer.shadowMap.enabled=sun.castShadow;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=sun.castShadow;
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
  // Daylight scattered through a nearby tree. The cookie modulates illumination on
  // the actual room geometry; the spotlight shadow keeps the tools grounded.
  let windowLight=null,roomProbe=null;
  const hdrSupported=!profile.canvas&&!!(renderer.extensions?.has('EXT_color_buffer_float')
    ||renderer.extensions?.has('EXT_color_buffer_half_float'));
  const probeLights=[
    {size:[7,6],position:[-9,4,-19.8],gain:6.2,color:0xffead0},
    {size:[2.6,6],position:[-7,4,5],gain:4.3,color:0xffe7c9},
    {size:[1.4,5],position:[6,3.4,4],gain:2.8,color:0xe5edff},
    {size:[3.7,3.6],position:[0,1.5,8.6],gain:2.05,color:0xfff5e9},
    {size:[5,3],position:[3.3,8.8,-3.4],gain:2.7,color:0xffe5cb},
    {size:[1.2,6.5],position:[-3.4,1.0,4.7],gain:.8,color:0x514641},
    {size:[2,.8],position:[1,-.16,3.5],gain:.6,color:0x8b6549}
  ];
  function setWindowLight(enabled){
    if(profile.canvas)return;
    if(enabled&&!windowLight){
      windowLight=new T.SpotLight(0xffe1b8,415,46,.83,.70,1.65);
      windowLight.position.set(-10,6.6,-12.8);windowLight.target.position.set(-2.8,-.20,1);
      new T.TextureLoader(loadingManager).load(new URL('./assets/finishes/canopy.png',import.meta.url).href,map=>{
        if(windowLight)windowLight.map=map;
        else map.dispose();
      });
      scene.add(windowLight,windowLight.target);
    }
    if(windowLight)windowLight.visible=enabled;
  }

  return {sun,sky,environment,setQuality(next){
    quality=next.quality;
    sun.castShadow=!next.canvas&&next.shadowSize>0;
    const ultra=quality==='ultra'&&!next.canvas;
    setWindowLight(ultra);
    if(ultra){
      sun.position.set(.2,8.6,-40);sun.target.position.set(-14,.45,-4);
    }else{
      sun.position.set(-22,22,-42);sun.target.position.set(0,-2,-10);
    }
    sun.intensity=ultra?2.7:3.1;sky.intensity=ultra?.93:1.05;
    sun.shadow.radius=ultra?48:2;
    sun.shadow.intensity=ultra?.87:1;
    bounce.intensity=ultra?.57:.42;
    bounce.position.set(ultra?-5:6,8,12);
    renderer.toneMappingExposure=ultra?1.07:1.05;
    if(sun.shadow.mapSize.x!==next.shadowSize){
      sun.shadow.map?.dispose();sun.shadow.map=null;
      sun.shadow.mapPass?.dispose();sun.shadow.mapPass=null;
      sun.shadow.mapSize.set(next.shadowSize,next.shadowSize);
    }
    sun.shadow.needsUpdate=sun.castShadow;
    renderer.shadowMap.needsUpdate=sun.castShadow;
    shadowPending=wasMoving=false;
    shadowTime=-Infinity;
    if(!next.canvas){
      if(ultra&&!roomProbe&&hdrSupported){
        roomProbe=captureRoomProbe(T,renderer,[.9,2.15,1.55],{
          room:{size:[30,15.5,30],position:[0,1.25,-4.5],color:0xc29b8f},
          floor:{size:[30,30],position:[0,-6.47,-4.5],color:0x9f7960},
          lights:probeLights
        });
      }
      scene.environment=ultra&&roomProbe?roomProbe.texture:environment.texture;
      scene.environmentIntensity=ultra?.76:.82;
    }
  },update(time,moving=true){
    if(!sun.castShadow)return;
    // Include a final update after a moving object settles. A quiet room
    // keeps its directional depth map instead of redrawing it on a timer.
    shadowPending||=moving||wasMoving;
    wasMoving=moving;
    const interval=quality==='ultra'?.14:quality==='high'?.10:.20;
    if(shadowPending&&time-shadowTime>interval){
      sun.shadow.needsUpdate=true;
      renderer.shadowMap.needsUpdate=true;
      shadowTime=time;shadowPending=false;
    }
  },dispose(){
    if(scene.environment===environment?.texture||scene.environment===roomProbe?.texture)scene.environment=null;
    roomProbe?.dispose();environment?.dispose();sun.shadow.dispose();
    if(windowLight){windowLight.map?.dispose();windowLight.shadow.dispose();windowLight.removeFromParent();windowLight.target.removeFromParent();windowLight=null;}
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
