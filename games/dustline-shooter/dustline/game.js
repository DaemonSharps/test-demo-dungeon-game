// PROTOTYPE - NOT FOR PRODUCTION
// Question: A complete 4 vs 4 arena with pistol and knife.
// Date: 2026-12-08
'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const CHEAP = params.get('render') === 'cheap';
  const clock = window.GAME_CLOCK || { now: () => performance.now() / 1000 };
  const STEP = 1 / 60;
  const tune = new Proxy({}, { get: (_, key) => window.CONFIG[key]?.value });
  const down = new Set(), hit = new Set(), events = [];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let seed = Number(params.get('seed')) || CONFIG.seed;
  function rng() {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({canvas:$('game'), antialias:!CHEAP, powerPreference:'high-performance'});
  } catch (error) {
    $('loading').hidden = true; $('unsupported').hidden = false;
    $('error-detail').textContent = error.message;
    return;
  }
  renderer.setPixelRatio(CHEAP ? 0.5 : Math.min(devicePixelRatio || 1, 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = !CHEAP;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.autoClear = false;
  const scene3D = new THREE.Scene();
  scene3D.background = new THREE.Color(0xc5d5cf);
  scene3D.fog = new THREE.Fog(0xc5d5cf, 52, 140);
  // A local, generated light probe gives metal readable reflections without remote HDR files.
  const envCanvas=document.createElement('canvas');envCanvas.width=256;envCanvas.height=128;
  const envContext=envCanvas.getContext('2d'),envGradient=envContext.createLinearGradient(0,0,0,128);
  envGradient.addColorStop(0,'#c4e6ed');envGradient.addColorStop(.48,'#eff4dd');
  envGradient.addColorStop(.52,'#c3ba9a');envGradient.addColorStop(1,'#697a73');
  envContext.fillStyle=envGradient;envContext.fillRect(0,0,256,128);
  const environmentTexture=new THREE.CanvasTexture(envCanvas);environmentTexture.colorSpace=THREE.SRGBColorSpace;
  environmentTexture.mapping=THREE.EquirectangularReflectionMapping;
  const pmrem=new THREE.PMREMGenerator(renderer);
  const environmentTarget=pmrem.fromEquirectangular(environmentTexture);
  scene3D.environment=environmentTarget.texture;scene3D.environmentIntensity=.65;
  environmentTexture.dispose();pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(tune.fov, innerWidth / innerHeight, .08, 250);
  camera.rotation.order = 'YXZ';
  const worldGroup = new THREE.Group(); worldGroup.name = 'DryDockArena';
  scene3D.add(worldGroup);
  const world = DustWorld.create(worldGroup, DUST_ARENA, CHEAP);
  scene3D.add(new THREE.HemisphereLight(0xdcefea, 0x85745b, 2.3));
  const sun = new THREE.DirectionalLight(0xffefd0, 3.4);
  sun.position.set(-18, 30, 16); sun.castShadow = !CHEAP;
  Object.assign(sun.shadow.camera, {left:-35,right:35,top:32,bottom:-32,near:1,far:90});
  sun.shadow.mapSize.set(2048,2048); sun.shadow.normalBias = .025; sun.shadow.bias = -.00012;
  scene3D.add(sun);
  const fill = new THREE.DirectionalLight(0x9fe5ee, .7); fill.position.set(20,12,-30); scene3D.add(fill);
  // Distant geometry is original scenery and lies beyond the collision boundary.
  const distant = new THREE.Group(); scene3D.add(distant);
  const ridgeMaterial = new THREE.MeshStandardMaterial({color:0xaf9e85,roughness:1});
  for(let i=0;i<20;i++) {
    const angle=i*2.39996, radius=65+(i%3)*12;
    const ridge=new THREE.Mesh(new THREE.IcosahedronGeometry(1,0),ridgeMaterial);
    ridge.position.set(Math.sin(angle)*radius,2,Math.cos(angle)*radius);
    ridge.scale.set(10+i%4*3,6+i%5*2,9+i%3*3); ridge.rotation.y=angle; distant.add(ridge);
  }
  const planet = new THREE.Mesh(new THREE.SphereGeometry(12,32,24), new THREE.MeshBasicMaterial({color:0xe9ddd2,fog:false}));
  planet.position.set(49,54,-110); scene3D.add(planet);
  const orbit=new THREE.Mesh(new THREE.RingGeometry(15,17,64),new THREE.MeshBasicMaterial({color:0xd9cbb9,side:THREE.DoubleSide,transparent:true,opacity:.65,fog:false}));
  orbit.position.copy(planet.position); orbit.rotation.set(1.05,.2,.3); scene3D.add(orbit);

  /** Batch static geometry by material while keeping articulated groups intact. */
  function batchMeshes(root) {
    for (const child of [...root.children]) if (!child.isMesh) batchMeshes(child);
    const batches = new Map();
    for(const child of [...root.children]) {
      if(!child.isMesh || Array.isArray(child.material)) continue;
      const key=child.material.uuid+':'+child.castShadow+':'+child.receiveShadow;
      if(!batches.has(key)) batches.set(key,[]);
      batches.get(key).push(child);
    }
    for(const meshes of batches.values()) {
      if(meshes.length<2) continue;
      const chunks=[];
      for(const mesh of meshes) {
        mesh.updateMatrix();
        const g=mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
        g.applyMatrix4(mesh.matrix); chunks.push(g);
      }
      const g=new THREE.BufferGeometry();
      for(const key of ['position','normal','uv']) {
        if(!chunks.every(c=>c.attributes[key])) continue;
        const length=chunks.reduce((n,c)=>n+c.attributes[key].array.length,0);
        const data=new Float32Array(length); let offset=0;
        for(const c of chunks){data.set(c.attributes[key].array,offset);offset+=c.attributes[key].array.length;}
        g.setAttribute(key,new THREE.BufferAttribute(data,chunks[0].attributes[key].itemSize));
      }
      const combined=new THREE.Mesh(g,meshes[0].material);
      combined.castShadow=meshes[0].castShadow;combined.receiveShadow=meshes[0].receiveShadow;
      root.add(combined); meshes.forEach(m=>root.remove(m)); chunks.forEach(c=>c.dispose());
    }
  }
  // Flatten the mostly static world into batches. Preserve the reactor core for its pulse.
  worldGroup.updateMatrixWorld(true);
  const staticWorld=new THREE.Group(); scene3D.add(staticWorld);
  const staticMeshes=[];
  worldGroup.traverse(o=>{if(o.isMesh && o.name!=='reactor-core') staticMeshes.push(o);});
  for(const mesh of staticMeshes) {
    mesh.matrixWorld.decompose(mesh.position,mesh.quaternion,mesh.scale);
    staticWorld.add(mesh);
  }
  batchMeshes(staticWorld);
  const sim = new DustSimulation({arena:DUST_ARENA,tune,rng});
  const audio = new DustAudio({volume:tune.volume});
  let muted=false;
  try {
    const saved=JSON.parse(localStorage.getItem('dustline-settings')||'null');
    if(saved){CONFIG.volume.value=clamp(saved.volume??.5,0,1);CONFIG.sensitivity.value=clamp(saved.sensitivity??.002,.0005,.004);muted=!!saved.muted;}
  }catch(_){ /* Storage is optional for local files and private browsing. */ }
  audio.setVolume(tune.volume);audio.setMuted(muted);
  const actors=sim.state.actors.map(actor=>{
    const model=DustModels.createCharacter(actor.team,actor.id%4);
    batchMeshes(model);scene3D.add(model);return model;
  });
  const viewScene = new THREE.Scene();
  viewScene.environment=scene3D.environment;viewScene.environmentIntensity=.8;
  const viewCamera = new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.01,10);
  viewScene.add(new THREE.HemisphereLight(0xe4f6ed,0x768179,3));
  const viewLight=new THREE.DirectionalLight(0xfff0d7,3);viewLight.position.set(-2,3,4);viewScene.add(viewLight);
  const weaponRoot=new THREE.Group();viewScene.add(weaponRoot);
  const pistol=DustModels.createPistol(), knife=DustModels.createKnife();
  weaponRoot.add(pistol,knife);
  const sleeveMat=new THREE.MeshStandardMaterial({color:0x263e43,roughness:.7,metalness:.18});
  const gloveMat=new THREE.MeshStandardMaterial({color:0x172b30,roughness:.7});
  const arm=new THREE.Mesh(new THREE.BoxGeometry(.14,.14,.56),sleeveMat);
  arm.position.set(.03,-.21,.35);arm.rotation.x=-.25;weaponRoot.add(arm);
  const glove=new THREE.Mesh(new THREE.BoxGeometry(.145,.16,.15),gloveMat);
  glove.position.set(0,-.17,.12);weaponRoot.add(glove);
  const wristBand=new THREE.Mesh(new THREE.BoxGeometry(.155,.03,.13),new THREE.MeshStandardMaterial({color:0xa5dfcd,metalness:.5,roughness:.3}));
  wristBand.position.set(.01,-.19,.25);weaponRoot.add(wristBand);
  const muzzleMat=new THREE.MeshBasicMaterial({color:0xb6fff1,transparent:true,opacity:1,depthWrite:false});
  const muzzle=new THREE.Mesh(new THREE.ConeGeometry(.055,.18,5),muzzleMat);
  muzzle.rotation.x=-Math.PI/2;muzzle.position.set(0,0,-.43);weaponRoot.add(muzzle);muzzle.visible=false;
  const tracers=[], impactParticles=[];
  const particleGeo=new THREE.BoxGeometry(.035,.035,.035);
  const particleMats=[new THREE.MeshBasicMaterial({color:0xafffe8}),new THREE.MeshBasicMaterial({color:0xffbb77})];
  const feed=[];
  let scene=params.get('scene')||'title', uiTime=0, yaw=0, pitch=0, firing=false, aiming=false, dragging=false;
  let recoil=0, slash=0, muzzleTime=0, hitTime=0, damageTime=0, confirmTime=0, stepTime=0, emptyTime=0;
  let hudTime=0, shots=0, landed=0, fromMenu=false, fallback=false, lastWeapon='pistol';
  const map=$('minimap').getContext('2d');
  function saveSettings(){try{localStorage.setItem('dustline-settings',JSON.stringify({volume:tune.volume,sensitivity:tune.sensitivity,muted}));}catch(_){}}
  function applySettings(){
    audio.setVolume(tune.volume);audio.setMuted(muted);
    $('mute').classList.toggle('muted',muted);$('mute').setAttribute('aria-label',muted?'Включить звук':'Выключить звук');
    $('volume').value=Math.round(tune.volume*100);$('volume-value').textContent=Math.round(tune.volume*100)+'%';
    $('sensitivity').value=Math.round(tune.sensitivity*10000);$('sensitivity-value').textContent=(tune.sensitivity*1000).toFixed(1);
  }
  function setMuted(value){muted=value;applySettings();saveSettings();}
  function pointerLock(){
    if(params.get('manual')==='1')return;
    try{const p=$('game').requestPointerLock();if(p?.catch)p.catch(()=>{fallback=true;$('pointer-message').hidden=false;});}
    catch(_){fallback=true;$('pointer-message').hidden=false;}
  }
  function clearInput(){down.clear();hit.clear();firing=false;aiming=false;dragging=false;}
  function setScene(next){
    scene=next;
    $('title-screen').hidden=next!=='title';$('hud').hidden=!['play','pause','results'].includes(next)||fromMenu;
    $('pause-screen').hidden=next!=='pause';$('results-screen').hidden=next!=='results';
    $('scores-panel').hidden=true;
    $('brandbar').hidden=next==='figures';$('vignette').hidden=next==='figures';
    document.body.classList.toggle('playing',['play','pause','results'].includes(next)&&!fromMenu);
    if(next!=='play'){clearInput();document.body.classList.remove('aiming');if(document.pointerLockElement)document.exitPointerLock();}
    if(next==='pause'){ $('pause-title').textContent=fromMenu?'НАСТРОЙКИ':'ПЕРЕДЫШКА';$('pause-eyebrow').textContent=fromMenu?'ПОДГОТОВКА К БОЮ':'СЕССИЯ ПРИОСТАНОВЛЕНА';$('resume').firstElementChild.textContent=fromMenu?'ГОТОВО':'ПРОДОЛЖИТЬ';$('return-menu').hidden=fromMenu; }
  }
  function reset(){
    seed=Number(params.get('seed'))||CONFIG.seed;sim.reset();yaw=0;pitch=0;shots=0;landed=0;
    recoil=0;slash=0;muzzleTime=0;damageTime=0;hitTime=0;confirmTime=0;stepTime=0;
    feed.length=0;events.length=0;fromMenu=false;clearInput();
    for(const tracer of tracers){scene3D.remove(tracer.mesh);tracer.mesh.geometry.dispose();tracer.mesh.material.dispose();}tracers.length=0;
    for(const p of impactParticles)scene3D.remove(p.mesh);impactParticles.length=0;
    $('killfeed').replaceChildren();$('pointer-message').hidden=!fallback;
  }
  function startMatch(lock=true){reset();setScene('play');audio.unlock();audio.play('respawn',{volume:.55});if(lock)pointerLock();updateHud();}
  function resume(){if(fromMenu){fromMenu=false;setScene('title');return;}setScene('play');audio.unlock();pointerLock();}
  function toMenu(){fromMenu=false;reset();setScene('title');}
  $('start').addEventListener('click',()=>startMatch());
  $('resume').addEventListener('click',resume);
  $('restart').addEventListener('click',()=>startMatch());
  $('return-menu').addEventListener('click',toMenu);$('results-menu').addEventListener('click',toMenu);
  document.querySelector('.brand').addEventListener('click',e=>{e.preventDefault();if(scene==='play'){fromMenu=false;setScene('pause');}});
  $('mute').addEventListener('click',()=>{audio.unlock();setMuted(!muted);});
  $('settings').addEventListener('click',()=>{fromMenu=scene==='title';if(scene==='play'||scene==='title')setScene('pause');});
  $('volume').addEventListener('input',e=>{CONFIG.volume.value=Number(e.target.value)/100;applySettings();saveSettings();audio.unlock();});
  $('sensitivity').addEventListener('input',e=>{CONFIG.sensitivity.value=Number(e.target.value)/10000;applySettings();saveSettings();});
  addEventListener('tune',applySettings);
  addEventListener('keydown',e=>{
    if(e.target instanceof HTMLInputElement)return;
    audio.unlock();
    if(['Tab','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
    if(!e.repeat){down.add(e.code);hit.add(e.code);}
    if(e.code==='Enter'&&scene==='title'){startMatch();hit.delete(e.code);}
    else if(e.code==='Enter'&&scene==='pause'){resume();hit.delete(e.code);}
  });
  addEventListener('keyup',e=>{down.delete(e.code);if(e.code==='Tab')$('scores-panel').hidden=true;});
  addEventListener('blur',()=>{clearInput();if(scene==='play'){fromMenu=false;setScene('pause');}});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&scene==='play'){fromMenu=false;setScene('pause');}});
  document.addEventListener('pointerlockchange',()=>{
    if(document.pointerLockElement){fallback=false;$('pointer-message').hidden=true;}
    else if(scene==='play'&&!fallback&&params.get('manual')!=='1'){fromMenu=false;setScene('pause');}
  });
  document.addEventListener('pointerlockerror',()=>{fallback=true;$('pointer-message').hidden=false;});
  $('game').addEventListener('contextmenu',e=>e.preventDefault());
  $('game').addEventListener('pointerdown',e=>{
    audio.unlock();if(scene!=='play')return;
    if(!document.pointerLockElement&&!fallback){pointerLock();return;}
    if(e.button===0){firing=!fallback;dragging=true;}if(e.button===2)aiming=true;
  });
  addEventListener('pointerup',e=>{if(e.button===0){firing=false;dragging=false;}if(e.button===2)aiming=false;});
  addEventListener('mousemove',e=>{
    if(scene!=='play'||!sim.state.actors[0].alive)return;
    if(document.pointerLockElement||fallback&&dragging){yaw-=e.movementX*tune.sensitivity;pitch=clamp(pitch-e.movementY*tune.sensitivity,-1.35,1.35);}
  });
  $('game').addEventListener('wheel',e=>{if(scene==='play'){e.preventDefault();hit.add(sim.state.actors[0].weapon==='pistol'?'Digit2':'Digit1');}},{passive:false});
  function soundAt(name,actorId,volume=1){
    const a=sim.state.actors[actorId],p=sim.state.actors[0];
    if(actorId===0){audio.play(name,{volume});return;}
    const dx=a.x-p.x,dz=a.z-p.z,dist=Math.hypot(dx,dz);
    if(dist>42)return;
    const pan=clamp((dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(dist,1),-1,1);
    audio.play(name,{volume:volume*Math.min(.55,4/(dist+3)),pan});
  }
  function makeShot(e){
    const a=sim.state.actors[e.actor];
    let from=new THREE.Vector3(e.from.x,e.from.y,e.from.z);
    if(e.actor===0){from.set(.27,-.16,-.6).applyQuaternion(camera.quaternion).add(camera.position);recoil=1;muzzleTime=.065;shots++;}
    const to=new THREE.Vector3(e.to.x,e.to.y,e.to.z);
    const geo=new THREE.BufferGeometry().setFromPoints([from,to]);
    const mat=new THREE.LineBasicMaterial({color:a.team===0?0xb3ffe7:0xffba8f,transparent:true,opacity:.75});
    const mesh=new THREE.Line(geo,mat);mesh.frustumCulled=false;scene3D.add(mesh);tracers.push({mesh,life:.07});
    // Spark trajectories use a visual-only deterministic sequence, never the gameplay RNG.
    for(let i=0;i<4;i++){
      const mesh=new THREE.Mesh(particleGeo,particleMats[a.team]);mesh.position.copy(to);scene3D.add(mesh);
      impactParticles.push({mesh,life:.23,velocity:new THREE.Vector3(Math.sin(i*2.4+uiTime)*1.3,.7+i*.4,Math.cos(i*2.4+uiTime)*1.3)});
    }
    soundAt('pistol',e.actor,e.actor===0?.8:.7);
  }
  function showFeed(e){
    const a=sim.state.actors[e.actor],b=sim.state.actors[e.target];
    const row=document.createElement('div');row.className='kill-row'+(e.actor===0?' you':'');
    const attacker=document.createElement('span');attacker.className=a.team===0?'blue-name':'red-name';attacker.textContent=a.id===0?'ВЫ':a.name;
    const victim=document.createElement('span');victim.className=b.team===0?'blue-name':'red-name';victim.textContent=b.id===0?'ВЫ':b.name;
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 42 20');icon.classList.add('kill-gun');
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d',e.weapon==='knife'?'M2 17 12 7l4 4L6 20zM16 8 40 1 24 14z':'M2 3h34v6H19l-2 10H8l1-10H2z');icon.append(path);
    row.append(attacker,icon,victim);$('killfeed').prepend(row);feed.unshift({node:row,life:5});
    while(feed.length>4)feed.pop().node.remove();
  }
  function processEvents(){
    for(const e of sim.consumeEvents()){
      events.push(e);if(events.length>150)events.shift();
      if(e.type==='shot')makeShot(e);
      if(e.type==='knife'){soundAt('knife',e.actor,.65);if(e.actor===0)slash=1;}
      if(e.type==='reload')soundAt('reload',e.actor,.7);
      if(e.type==='hit'){
        if(e.actor===0){hitTime=.17;if(sim.state.actors[0].weapon==='pistol')landed++;audio.play('hit',{volume:.6});$('hitmarker').classList.remove('kill');}
        if(e.target===0){damageTime=.4;audio.play('hurt',{volume:.6});}
      }
      if(e.type==='kill'){
        showFeed(e);
        if(e.actor===0){confirmTime=1.6;hitTime=.3;$('hitmarker').classList.add('kill');$('kill-confirm').textContent='+1 / '+sim.state.actors[e.target].name+' УСТРАНЁН';audio.play('kill',{volume:.6});}
      }
      if(e.type==='respawn'&&e.actor===0){yaw=0;pitch=0;recoil=0;audio.play('respawn',{volume:.55});}
      if(e.type==='end'){
        setScene('results');$('result-title').textContent=e.winner===null?'НИЧЬЯ':e.winner===0?'ПОБЕДА':'ПОРАЖЕНИЕ';
        $('result-copy').textContent=e.winner===0?'Линия под вашим контролем.':e.winner===null?'Равные силы. Новый бой решит всё.':'Перегруппируйтесь. Следующий бой — ваш.';
        $('final-blue').textContent=sim.state.scores[0];$('final-red').textContent=sim.state.scores[1];
        $('your-kills').textContent=sim.state.actors[0].kills;$('your-deaths').textContent=sim.state.actors[0].deaths;
        $('your-accuracy').textContent=(shots?Math.round(Math.min(1,landed/shots)*100):0)+'%';
        audio.play(e.winner===0?'win':'lose',{volume:.65});
      }
    }
  }
  function updateHud(){
    const s=sim.state,p=s.actors[0];
    $('blue-score').textContent=s.scores[0];$('red-score').textContent=s.scores[1];$('goal-score').textContent=tune.score_limit;
    const secs=Math.max(0,Math.ceil(s.timeLeft));$('timer').textContent=String(Math.floor(secs/60)).padStart(2,'0')+':'+String(secs%60).padStart(2,'0');
    $('health').textContent=Math.ceil(p.hp);$('health-bar').style.width=(p.hp/tune.max_health*100)+'%';
    $('health-bar').style.background=p.hp<35?'var(--coral)':'var(--mint)';
    $('ammo').textContent=p.weapon==='knife'?'—':p.ammo;$('reserve').textContent=p.weapon==='knife'?'∞':p.reserve;
    $('ammo').style.color=p.ammo<=3&&p.weapon==='pistol'?'var(--coral)':'var(--paper)';
    $('weapon-name').textContent=p.weapon==='knife'?'КЛИНОК / БЛИЖНИЙ БОЙ':'P-12 / ПИСТОЛЕТ';
    $('reload-state').textContent=p.reload>0?'ПЕРЕЗАРЯДКА':p.weapon==='pistol'&&p.ammo===0?'МАГАЗИН ПУСТ':'';
    $('slot-pistol').classList.toggle('selected',p.weapon==='pistol');$('slot-knife').classList.toggle('selected',p.weapon==='knife');
    $('death-notice').hidden=p.alive;$('respawn-count').textContent=Math.max(1,Math.ceil(p.respawn));
    $('crosshair').hidden=!p.alive;$('spawn-shield').hidden=!(p.invuln>0&&p.alive);
    $('player-status').textContent=p.alive?'БОЕЦ ВЕКТОРА':'СИГНАЛ ПОТЕРЯН';
    for(let team=0;team<2;team++)$(''+(team===0?'blue':'red')+'-slots').innerHTML=s.actors.filter(a=>a.team===team).map(a=>'<i'+(!a.alive?' class="dead"':'')+'></i>').join('');
    if(down.has('Tab')){
      $('scores-panel').hidden=false;
      $('scores-table').innerHTML=[0,1].map(t=>'<div class="score-team-title '+(t?'red':'')+'">'+(t?'ГЕЛИОС':'ВЕКТОР')+' / '+s.scores[t]+'</div><div class="score-row header"><span>БОЕЦ</span><span>УСТР.</span><span>ГИБЕЛИ</span></div>'+s.actors.filter(a=>a.team===t).map(a=>'<div class="score-row '+(!a.alive?'dead ':'')+(a.id===0?'you':'')+'"><span>'+ (a.id===0?'ВЫ / '+a.name:a.name)+'</span><span>'+a.kills+'</span><span>'+a.deaths+'</span></div>').join('')).join('');
    }else $('scores-panel').hidden=true;
    drawMap();
  }
  function drawMap(){
    const w=220,h=182,scale=4.2,cx=w/2,cz=h/2;
    map.clearRect(0,0,w,h);map.fillStyle='#192f33';map.fillRect(8,7,204,168);
    map.strokeStyle='#66877c';map.lineWidth=1;map.strokeRect(8,7,204,168);
    map.strokeStyle='#2d4748';for(let x=10;x<w;x+=25){map.beginPath();map.moveTo(x,7);map.lineTo(x,175);map.stroke();}
    for(const o of DUST_ARENA.obstacles){map.fillStyle=o.kind==='reactor'?'#598778':'#7b8a80';map.fillRect(cx+(o.x-o.w/2)*scale,cz+(o.z-o.d/2)*scale,o.w*scale,o.d*scale);}
    for(const a of sim.state.actors){
      if(!a.alive)continue;
      const p=sim.state.actors[0];
      if(a.team===1 && Math.hypot(a.x-p.x,a.z-p.z)>18)continue;
      map.save();map.translate(cx+a.x*scale,cz+a.z*scale);map.rotate(-a.yaw);
      map.fillStyle=a.id===0?'#f7fff0':a.team===0?'#78e0c3':'#ffa07a';
      map.beginPath();map.moveTo(0,-(a.id===0?6:4));map.lineTo(3.5,4);map.lineTo(-3.5,4);map.closePath();map.fill();map.restore();
    }
  }
  function updateEffects(dt){
    recoil=Math.max(0,recoil-dt*6);slash=Math.max(0,slash-dt*3.2);muzzleTime=Math.max(0,muzzleTime-dt);
    hitTime=Math.max(0,hitTime-dt);damageTime=Math.max(0,damageTime-dt);confirmTime=Math.max(0,confirmTime-dt);emptyTime=Math.max(0,emptyTime-dt);
    for(let i=tracers.length-1;i>=0;i--){const t=tracers[i];t.life-=dt;t.mesh.material.opacity=Math.max(0,t.life/.07*.75);if(t.life<=0){scene3D.remove(t.mesh);t.mesh.geometry.dispose();t.mesh.material.dispose();tracers.splice(i,1);}}
    for(let i=impactParticles.length-1;i>=0;i--){const p=impactParticles[i];p.life-=dt;p.mesh.position.addScaledVector(p.velocity,dt);p.velocity.y-=dt*7;if(p.life<=0){scene3D.remove(p.mesh);impactParticles.splice(i,1);}}
    for(let i=feed.length-1;i>=0;i--){feed[i].life-=dt;if(feed[i].life<=0){feed[i].node.remove();feed.splice(i,1);}}
  }
  function step(){
    if(hit.has('KeyM'))setMuted(!muted);
    if(scene==='title'&&(hit.has('Enter')||hit.has('Space')))startMatch(false);
    else if(scene==='results'&&(hit.has('Enter')||hit.has('KeyR')))startMatch(false);
    else if(scene==='play'&&(hit.has('Escape')||hit.has('KeyP'))){fromMenu=false;setScene('pause');}
    else if(scene==='pause'&&(hit.has('Escape')||hit.has('KeyP')||hit.has('Enter'))){if(fromMenu){fromMenu=false;setScene('title');}else setScene('play');}
    if(scene==='play'){
      const forward=(down.has('KeyW')||down.has('ArrowUp')?1:0)-(down.has('KeyS')||down.has('ArrowDown')?1:0);
      const right=(down.has('KeyD')?1:0)-(down.has('KeyA')?1:0);
      if(down.has('ArrowLeft'))yaw+=STEP*1.6;if(down.has('ArrowRight'))yaw-=STEP*1.6;
      const fire=firing||down.has('KeyF')||hit.has('KeyF')||hit.has('Mouse0');
      const p=sim.state.actors[0];
      if(fire&&p.alive&&p.weapon==='pistol'&&p.ammo===0&&p.reload===0&&emptyTime===0){audio.play('empty',{volume:.65});emptyTime=.4;}
      sim.step(STEP,{moveX:-Math.sin(yaw)*forward+Math.cos(yaw)*right,moveZ:-Math.cos(yaw)*forward-Math.sin(yaw)*right,yaw,pitch,fire,aim:aiming,sprint:down.has('ShiftLeft')||down.has('ShiftRight'),jump:hit.has('Space'),reload:hit.has('KeyR'),weapon:hit.has('Digit1')?'pistol':hit.has('Digit2')?'knife':undefined});
      processEvents();updateEffects(STEP);
      const player=sim.state.actors[0];
      if(player.moving&&player.alive&&player.y<.01){stepTime+=STEP;if(stepTime>(down.has('ShiftLeft')?.28:.4)){audio.play('footstep',{volume:.3,rate:1+(player.x%1)*.08});stepTime=0;}}else stepTime=0;
      hudTime+=STEP;if(hudTime>.08){updateHud();hudTime=0;}
      document.body.classList.toggle('aiming',aiming);
    }
    if(scene!=='pause'&&scene!=='results')uiTime+=STEP;
    hit.clear();
  }
  const tempVec=new THREE.Vector3();
  function drawFrame(){
    const p=sim.state.actors[0], inMatch=['play','pause','results'].includes(scene)&&!fromMenu;
    world.update(uiTime);
    for(const a of sim.state.actors){
      const model=actors[a.id];model.visible=a.alive && (!inMatch||a.id!==0);
      model.position.set(a.x,a.y,a.z);model.rotation.y=a.yaw;
      const data=model.userData,walk=a.moving&&scene==='play'?Math.sin(sim.state.time*10+a.id)*.45:0;
      if(data.leftLeg)data.leftLeg.rotation.x=walk;if(data.rightLeg)data.rightLeg.rotation.x=-walk;
      if(data.head)data.head.rotation.x=-a.pitch;
      if(data.pistol)data.pistol.visible=a.weapon==='pistol';if(data.knife)data.knife.visible=a.weapon==='knife';
      if(data.leftArm)data.leftArm.rotation.x=-walk*.25;
      if(data.rightArm)data.rightArm.rotation.x=walk*.15;
    }
    if(scene==='figures'){drawFigures();return;}
    if(inMatch){
      const bob=p.moving&&p.alive&&p.y<.01?Math.sin(sim.state.time*11)*.022:0;
      camera.position.set(p.x,p.y+(p.alive?tune.camera_height:.65)+bob,p.z);
      camera.rotation.set(pitch+recoil*.016,yaw,0,'YXZ');
      camera.fov += ((aiming?tune.fov-15:tune.fov)-camera.fov)*.18;
    }else{
      camera.position.set(29+Math.sin(uiTime*.06)*1.3,17,30+Math.cos(uiTime*.06));
      camera.lookAt(-3,0,-2);camera.fov=55;
    }
    camera.updateProjectionMatrix();renderer.clear();renderer.render(scene3D,camera);
    if(inMatch&&p.alive){
      const reloadProgress=p.reload>0?Math.sin(Math.PI*(1-p.reload/tune.pistol_reload)):0;
      const walk=p.moving?Math.sin(sim.state.time*10)*.012:Math.sin(uiTime*2)*.003;
      const change=lastWeapon!==p.weapon;lastWeapon=p.weapon;if(change)recoil=.45;
      weaponRoot.position.set(aiming?.03:.29,(aiming?-.22:-.27)+walk-reloadProgress*.2,-.55+recoil*.075);
      weaponRoot.rotation.set(recoil*.1-reloadProgress*.6+(slash>0?Math.sin(slash*Math.PI)*.8:0),reloadProgress*-.3,slash>0?Math.sin(slash*Math.PI)*-1.0:walk*.5);
      pistol.visible=p.weapon==='pistol';knife.visible=p.weapon==='knife';
      muzzle.visible=muzzleTime>0&&p.weapon==='pistol';muzzle.rotation.z=uiTime*75;
      renderer.clearDepth();renderer.render(viewScene,viewCamera);
    }
    $('hitmarker').style.opacity=hitTime>0?'1':'0';$('damage-flash').style.opacity=String(Math.min(.5,damageTime));
    $('kill-confirm').style.opacity=confirmTime>0?'1':'0';
  }
  let figureScene,figureCamera,figureLabels=[];
  function setupFigures(){
    figureScene=new THREE.Scene();figureScene.background=new THREE.Color(0x142830);
    figureScene.add(new THREE.HemisphereLight(0xe3f6eb,0x5c7069,3));
    const light=new THREE.DirectionalLight(0xffe6c6,4);light.position.set(-4,8,7);figureScene.add(light);
    figureCamera=new THREE.PerspectiveCamera(37,innerWidth/innerHeight,.05,60);figureCamera.position.set(0,5.5,13.2);figureCamera.lookAt(0,.8,0);
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(30,25),new THREE.MeshStandardMaterial({color:0x263d41,roughness:.8}));ground.rotation.x=-Math.PI/2;ground.position.y=-.04;figureScene.add(ground);
    const title=document.createElement('div');title.className='figure-title';title.innerHTML='DUSTLINE / АРСЕНАЛ<small>ОРИГИНАЛЬНЫЕ ПРОЦЕДУРНЫЕ МОДЕЛИ</small>';document.body.append(title);
    for(let i=0;i<8;i++){
      const model=DustModels.createCharacter(i<4?0:1,i%4);model.position.set((i%4-1.5)*2.1,0,i<4?1.7:-1.6);model.rotation.y=Math.PI;
      batchMeshes(model);figureScene.add(model);
      const label=document.createElement('div');label.className='figure-label';label.textContent=sim.state.actors[i].name;document.body.append(label);figureLabels.push({node:label,pos:new THREE.Vector3(model.position.x,-.32,model.position.z)});
    }
  }
  function drawFigures(){
    if(!figureScene)setupFigures();
    figureCamera.aspect=innerWidth/innerHeight;figureCamera.updateProjectionMatrix();renderer.clear();renderer.render(figureScene,figureCamera);
    for(const l of figureLabels){tempVec.copy(l.pos).project(figureCamera);l.node.style.left=(tempVec.x*.5+.5)*innerWidth+'px';l.node.style.top=(-tempVec.y*.5+.5)*innerHeight+'px';}
  }
  addEventListener('resize',()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();viewCamera.aspect=innerWidth/innerHeight;viewCamera.updateProjectionMatrix();});
  let last=clock.now(),acc=0;
  function tick(){const now=clock.now();acc+=Math.max(0,Math.min(now-last,.25));last=now;while(acc>=STEP){step();acc-=STEP;}drawFrame();}
  function frame(){tick();requestAnimationFrame(frame);}
  /** Stable prototype hooks: the same inputs and fixed simulation step used by normal play. */
  window.game={
    get scene(){return scene;},get state(){return sim.state;},get events(){return events;},
    press(code){hit.add(code);},hold(code,on){on?down.add(code):down.delete(code);},
    step(n=1,draw=true){for(let i=0;i<n;i++)step();if(draw)drawFrame();},
    get rendering(){return {drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,version:THREE.REVISION};},
    /** Export original geometry to a portable binary GLB for reuse. */
    async exportAsset(name){
      const asset=name==='arena'?(()=>{const group=new THREE.Group();DustWorld.create(group,DUST_ARENA,true);return group;})():name==='pistol'?DustModels.createPistol():name==='knife'?DustModels.createKnife():DustModels.createCharacter(name==='helios'?1:0,0);
      asset.traverse(o=>{o.userData={};});asset.name=name;asset.updateMatrixWorld(true);
      const Exporter=THREE.GLTFExporter || window.GLTFExporter;
      if(!Exporter)throw new Error('GLTFExporter unavailable');
      return new Promise((resolve,reject)=>new Exporter().parse(asset,resolve,reject,{binary:true}));
    }
  };
  if(!['title','play','figures','pause','results'].includes(scene))scene='title';
  applySettings();setScene(scene);updateHud();$('loading').hidden=true;
  if(params.get('manual')==='1')drawFrame();else{requestAnimationFrame(frame);setInterval(()=>{if(document.visibilityState==='visible'&&clock.now()-last>.1)tick();},50);}
})();
