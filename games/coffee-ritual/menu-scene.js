import * as T from './assets/three.module.min.js';
import {CanvasRenderer} from './canvas-renderer.js?v=20261201-frame-budget';
import {createGameRenderer} from './renderer-setup.js?v=20261130-perf';
import {createModels} from './models.js?v=20261201-menu-scene';

const TAU=Math.PI*2;

// Flattened ellipses and a small pitch/yaw cycle keep all four silhouettes readable.
const flightPaths=[
  {name:'machine',x:-.23,y:.02,z:.3,scale:1.04,pitch:.10,yaw:.34,roll:-.08,period:12,phase:0,dx:.20,dy:.36,shadow:[2.8,-2.14]},
  {name:'grinder',x:-2.80,y:.46,z:-.15,scale:1.06,pitch:.06,yaw:-.31,roll:-.15,period:9,phase:2.1,dx:.19,dy:.37,shadow:[1.25,-1.47]},
  {name:'milkBottle',x:2.55,y:1.62,z:.04,scale:1.50,pitch:.05,yaw:-.23,roll:.25,period:8,phase:.7,dx:.28,dy:.44,shadow:[.80,-.98]},
  {name:'portafilter',x:2.36,y:-1.72,z:.60,scale:1.34,pitch:.47,yaw:.98,roll:-.15,period:10,phase:3.3,dx:.32,dy:.34,shadow:[2.1,-.60]}
];

function studioEnvironment(){
  const width=64,height=32,data=new Uint8Array(width*height*4);
  for(let y=0;y<height;y++){
    for(let x=0;x<width;x++){
      const u=x/width,v=y/height;
      const key=Math.exp(-((u-.35)**2/.020+(v-.28)**2/.045));
      const rim=Math.exp(-((u-.78)**2/.008+(v-.43)**2/.10));
      const value=52+181*key+140*rim+32*(1-v);
      const i=4*(y*width+x);
      data[i]=Math.min(255,value*1.04);
      data[i+1]=Math.min(255,value);
      data[i+2]=Math.min(255,value*.95+5);
      data[i+3]=255;
    }
  }
  const map=new T.DataTexture(data,width,height);
  map.mapping=T.EquirectangularReflectionMapping;
  map.colorSpace=T.SRGBColorSpace;
  map.needsUpdate=true;
  return map;
}

function shadowTexture(){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d');
  const gradient=ctx.createRadialGradient(32,32,1,32,32,32);
  gradient.addColorStop(0,'rgba(63,40,24,.24)');
  gradient.addColorStop(.46,'rgba(63,40,24,.11)');
  gradient.addColorStop(1,'rgba(63,40,24,0)');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return map;
}

export function createMenuScene(host,notebook,toolbar){
  const renderer=createGameRenderer(T,CanvasRenderer);
  const canvas=renderer.domElement,isCanvas=!!renderer.isCanvasRenderer;
  canvas.setAttribute('aria-hidden','true');
  renderer.setClearColor(0xffffff);
  renderer.setQuality?.('low');
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.16;

  const scene=new T.Scene();scene.background=new T.Color(0xffffff);
  if(!isCanvas){scene.environment=studioEnvironment();scene.environmentIntensity=.88;}
  const camera=new T.OrthographicCamera(-1,1,1,-1,.1,40);
  camera.position.z=17;
  scene.add(new T.HemisphereLight(0xfffaf3,0xb7abb6,1.9));
  const key=new T.DirectionalLight(0xffead8,2.4);key.position.set(-4,7,8);scene.add(key);
  const fill=new T.DirectionalLight(0xe4eeff,1.35);fill.position.set(5,2,1);scene.add(fill);

  const models=createModels(T,{menuOnly:true});
  const shadowMaterial=new T.MeshBasicMaterial({map:shadowTexture(),transparent:true,depthWrite:false,opacity:.76,toneMapped:false});
  const shadowGeometry=new T.PlaneGeometry(1,1);
  const objects=flightPaths.map(path=>{
    const object=models[path.name];
    object.position.set(0,0,0);
    const center=new T.Box3().setFromObject(object).getCenter(new T.Vector3());
    const pivot=new T.Group();
    object.position.copy(center).negate();pivot.add(object);scene.add(pivot);
    pivot.scale.setScalar(path.scale);
    const shadow=new T.Mesh(shadowGeometry,shadowMaterial);
    shadow.scale.set(path.shadow[0],.22,1);scene.add(shadow);
    return {path,pivot,shadow};
  });

  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  let running=false,frame=null,elapsed=0,previous=null;
  const frameInterval=isCanvas?1000/30:1000/60;

  function resize(){
    const viewport=host.getBoundingClientRect(),book=notebook.getBoundingClientRect();
    const width=viewport.width,height=viewport.height;
    const stacked=width<=575&&width<height;
    const left=stacked?8:Math.min(book.right-viewport.left+8,width*.68);
    const top=stacked?Math.max(12,toolbar.getBoundingClientRect().bottom-viewport.top+6):40;
    const bottom=stacked?Math.max(top+1,book.top-viewport.top-17):height-12;
    const viewWidth=Math.max(1,width-left-8),viewHeight=Math.max(1,bottom-top);
    canvas.style.left=left+'px';canvas.style.top=top+'px';
    renderer.setPixelRatio(Math.min(devicePixelRatio,isCanvas?1:1.5,Math.sqrt(780000/(viewWidth*viewHeight))));
    renderer.setSize(viewWidth,viewHeight);
    const aspect=viewWidth/viewHeight;
    const span=Math.max(6.7,8.3/aspect);
    camera.top=span/2;camera.bottom=-span/2;
    camera.left=-span*aspect/2;camera.right=span*aspect/2;
    camera.updateProjectionMatrix();
  }

  function draw(){
    for(const {path,pivot,shadow} of objects){
      const a=elapsed*TAU/path.period+path.phase;
      const sway=Math.sin(a),lift=Math.cos(a);
      pivot.position.set(path.x+path.dx*sway,path.y+path.dy*lift,path.z+.17*sway);
      pivot.rotation.set(path.pitch+.11*sway,path.yaw+.19*lift,path.roll+.055*sway);
      shadow.position.set(pivot.position.x+.06,path.y+path.shadow[1]-.14,-4);
      shadow.scale.x=path.shadow[0]*(.93+.10*lift);
    }
    renderer.render(scene,camera);
  }
  function schedule(){
    if(running&&frame===null&&!document.hidden&&!reducedMotion.matches)frame=requestAnimationFrame(animate);
  }
  function animate(now){
    frame=null;
    if(!running||document.hidden||reducedMotion.matches)return;
    if(previous===null||now-previous>=frameInterval-1){
      if(previous!==null)elapsed+=Math.min(.1,(now-previous)/1000);
      previous=now;
      draw();
    }
    schedule();
  }
  function syncMotion(){
    if(frame!==null)cancelAnimationFrame(frame);
    frame=null;previous=null;
    schedule();
  }
  const observer=new ResizeObserver(()=>{if(running){resize();draw();}});

  return {
    async show(){
      resize();
      if(!isCanvas)await renderer.compileAsync(scene,camera);
      resize();draw();
      host.appendChild(canvas);
      running=true;observer.observe(host);observer.observe(notebook);observer.observe(toolbar);
      document.addEventListener('visibilitychange',syncMotion);
      reducedMotion.addEventListener('change',syncMotion);
      schedule();
    },
    dispose(){
      running=false;syncMotion();observer.disconnect();
      document.removeEventListener('visibilitychange',syncMotion);
      reducedMotion.removeEventListener('change',syncMotion);
      canvas.remove();
      const geometries=new Set(),materials=new Set(),textures=new Set();
      if(scene.environment)textures.add(scene.environment);
      scene.traverse(object=>{
        if(object.geometry)geometries.add(object.geometry);
        if(object.material)materials.add(object.material);
      });
      for(const material of materials){
        if(material.map)textures.add(material.map);
        material.dispose();
      }
      for(const geometry of geometries)geometry.dispose();
      for(const texture of textures)texture.dispose();
      renderer.dispose();
      renderer.forceContextLoss?.();
    }
  };
}
