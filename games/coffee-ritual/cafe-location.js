import {createModels} from './models.js?v=20261202-ultra-aa';
import {createCafeRoom} from './cafe-room.js?v=20261212-drink-prices';
import {createCafeCameraController,createFacadeVisibility} from './cafe-camera.js?v=20261212-exercise';
import {createVisitors} from './visitors.js?v=20261212-drink-prices';
import {loadCustomerAsset} from './customer-asset.js?v=20261204-autumn-people';
import {createStreet} from './street.js?v=20261130-geometry';
import {createCafeAtmosphere} from './atmosphere.js?v=20261128-manual-aa';
import {createCafeLighting} from './lighting.js?v=20261201-frame-budget';
import {batchStaticMeshes,freezeStaticTransforms,batchStaticShadowCasters} from './render-quality.js?v=20261202-ultra-aa';

export async function createCafeLocation(T,{renderer,profile,onLeave,reduced=false,loadingManager}){
  const customerAsset=await loadCustomerAsset();
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,1,.1,180);
  const models=createModels(T);models.root.position.x=-2;scene.add(models.root);
  // The simulation has one fixed pool, independent of graphics quality or device.
  // Changing quality must never restart a guest, replace a cup, or cancel a gesture.
  const worldProfile={compact:true,canvas:profile.canvas};
  const street=createStreet(T,{...worldProfile,facadeCulling:!profile.canvas,loadingManager});scene.add(street.root);
  const cafe=createCafeRoom(T,{canvas:profile.canvas});scene.add(cafe.root);
  const cameraController=createCafeCameraController(T,camera,cafe.roomBounds,cafe.menuCard,cafe.orderBoard);
  const facadeView=profile.canvas?null:createFacadeVisibility(T,cafe.facadeZ,cafe.openings);
  const visitors=createVisitors(T,{...worldProfile,open:false,onLeave,customerAsset});visitors.root.renderOrder=-1500;scene.add(visitors.root);
  const lighting=createCafeLighting(T,renderer,scene,profile,loadingManager);
  const atmosphere=createCafeAtmosphere(T,{...worldProfile,reduced});scene.add(atmosphere.root);
  let savedDraws=0;
  // Keep original tool geometry on phones too. Resolution and AA are user choices.
  if(!profile.canvas){
    const preserve=new Set(Object.values(models).filter(o=>o?.isObject3D));
    preserve.add(models.powerSwitch.userData.rocker);
    for(const root of [models.root,cafe.root])savedDraws+=batchStaticMeshes(T,root,preserve,{nested:true}).savedDraws;
    savedDraws+=batchStaticMeshes(T,visitors.root,preserve).savedDraws;
    for(const root of [models.root,cafe.root]){
      freezeStaticTransforms(root,preserve);
      batchStaticShadowCasters(T,root);
    }
  }
  scene.updateMatrixWorld(true);
  const world=object=>object.getWorldPosition(new T.Vector3());
  const homes={dose:world(models.doseCup),filter:world(models.portafilter),tamper:world(models.tamper),cup:world(models.cup),pitcher:world(models.milkPitcher),water:world(models.waterKettle)};
  const mount=models.groupTarget.clone().add(models.root.position),freshCupSpot=new T.Vector3(2.60,.04,.15);
  const steamDock=models.steamDock.clone().add(models.root.position),steamTip=models.steamTip.clone().add(models.root.position);
  const activeCup=models.cup,liquid=models.liquid,cupFoam=models.cupFoam;
  const cupTemplate=models.cup.clone(true);cupTemplate.userData={};
  const cremaMap=liquid.material.map;liquid.material=liquid.material.clone();
  models.portafilter.userData.action='filter';models.tamper.userData.action='tamper';models.doseCup.userData.action='dose';activeCup.userData.action='cup';
  const movable={dose:models.doseCup,filter:models.portafilter,tamper:models.tamper,pitcher:models.milkPitcher,water:models.waterKettle};
  const mountTarget=new T.Mesh(new T.CylinderGeometry(.47,.47,.19,20),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));mountTarget.position.copy(mount);mountTarget.userData.action='group';scene.add(mountTarget);
  // Small transparent hit volumes enlarge physical switches without adding screen controls.
  for(const [object,radius] of [[models.powerSwitch,.22],[models.grindLever,.24]]){const hit=new T.Mesh(new T.SphereGeometry(radius,8,6),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));object.add(hit);}

  // Coffee grains, two espresso streams, and steam belong to the scene too.
  const grainPositions=new Float32Array(120*3),grainGeometry=new T.BufferGeometry();grainGeometry.setAttribute('position',new T.BufferAttribute(grainPositions,3));
  const grains=new T.Points(grainGeometry,new T.PointsMaterial({color:0x5b371f,size:.026}));grains.frustumCulled=false;grains.visible=false;scene.add(grains);
  const streams=new T.Group();scene.add(streams);streams.visible=false;
  for(const dx of [-.16,.16]){const m=new T.Mesh(new T.CylinderGeometry(.016,.022,1,8),new T.MeshStandardMaterial({color:0x794923,roughness:.27}));m.position.x=mount.x+dx;m.position.z=mount.z+.015;streams.add(m);}
  const steamCanvas=document.createElement('canvas');steamCanvas.width=64;steamCanvas.height=64;const st=steamCanvas.getContext('2d'),sg=st.createRadialGradient(32,32,0,32,32,32);sg.addColorStop(0,'rgba(255,248,226,.5)');sg.addColorStop(1,'rgba(255,248,226,0)');st.fillStyle=sg;st.fillRect(0,0,64,64);
  const steamPositions=new Float32Array(22*3),steamGeometry=new T.BufferGeometry();steamGeometry.setAttribute('position',new T.BufferAttribute(steamPositions,3));
  const steam=new T.Points(steamGeometry,new T.PointsMaterial({map:new T.CanvasTexture(steamCanvas),size:.23,transparent:true,opacity:.25,depthWrite:false}));steam.frustumCulled=false;steam.visible=false;scene.add(steam);
  const frotherPositions=new Float32Array(28*3),frotherGeometry=new T.BufferGeometry();frotherGeometry.setAttribute('position',new T.BufferAttribute(frotherPositions,3));
  const frotherSteam=new T.Points(frotherGeometry,new T.PointsMaterial({map:new T.CanvasTexture(steamCanvas),size:.31,transparent:true,opacity:.63,depthWrite:false}));frotherSteam.frustumCulled=false;frotherSteam.visible=false;scene.add(frotherSteam);
  const milkStream=new T.Mesh(new T.CylinderGeometry(.024,.018,1,10),new T.MeshStandardMaterial({color:0xfff7ed,roughness:.5}));milkStream.visible=false;scene.add(milkStream);
  const waterStream=new T.Mesh(new T.CylinderGeometry(.019,.014,1,10),new T.MeshStandardMaterial({color:0xb9dde8,roughness:.16,transparent:true,opacity:.78}));waterStream.visible=false;scene.add(waterStream);
  cafe.setSound(false);
  return {
    scene,camera,models,cafe,cameraController,facadeView,visitors,street,lighting,atmosphere,savedDraws,
    homes,mount,mountTarget,freshCupSpot,steamDock,steamTip,activeCup,liquid,cupFoam,cupTemplate,cremaMap,movable,
    grainPositions,grainGeometry,grains,streams,steamPositions,steamGeometry,steam,
    frotherPositions,frotherGeometry,frotherSteam,milkStream,waterStream
  };
}
