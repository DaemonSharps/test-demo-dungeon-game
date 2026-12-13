/* Café guests keep their scene nodes between visits and shifts. */
import { DRINKS } from './recipes.js?v=20261212-drink-prices';
import { createCustomerLibrary, CUSTOMER_PROFILES } from './customer-rig.js?v=20261204-autumn-people';
import { createOrderExercise, selectExerciseOption, isExerciseCorrect } from './order-exercise.js?v=20261212-exercise';

export const PATIENCE_SECONDS = 40;
const STREET_ROSTER=['mira','nika','lev','danya','timur','rita','oleg','asya','baby'];

export function createVisitors(T, options = {}) {
  const root = new T.Group();
  root.name = 'cafe-visitors';
  const floorY = -6.5;
  const doorX = 10, doorZ = -20.2;
  const sidewalkNear = -24.2, sidewalkFar = -27.3, streetEdge = 34;
  const economical = !!((options.compact??options.mobile) || options.canvas);
  const poolSize = economical ? 4 : 6;
  const entry = new T.Vector3(doorX, floorY, -17.4);
  const queue = new T.Vector3(5, floorY, -3.8);
  const seats = [new T.Vector3(6.35, floorY, -11.2), new T.Vector3(-3, floorY, -12.6)];
  const guests = [];
  let active = null, exercise = null, exerciseNumber = 0, clock = 0, spawnAfter = .45, serial = 0, disposed = false, doorOpen = false;
  let open = options.open !== false;
  const randomWord = new Uint32Array(1), cryptoSource = options.crypto ?? globalThis.crypto;
  function nextOrder() {
    // Each customer draws independently, including the first. Repeated orders
    // are valid; rejection sampling avoids a modulo bias for three choices.
    if (typeof options.random !== 'function' && cryptoSource?.getRandomValues) {
      try {
        const limit = 0x100000000 - 0x100000000 % DRINKS.length;
        do { cryptoSource.getRandomValues(randomWord); } while (randomWord[0] >= limit);
        return DRINKS[randomWord[0] % DRINKS.length];
      } catch { /* A restricted browser may not expose the crypto source. */ }
    }
    const sampled = typeof options.random === 'function' ? options.random() : Math.random();
    const value = Number.isFinite(sampled) ? Math.max(0, Math.min(1 - Number.EPSILON, sampled)) : Math.random();
    return DRINKS[Math.floor(value * DRINKS.length)];
  }
  const orderRequest = guest => `${guest.order.label}, пожалуйста`;
  const geometries = new Set(), materials = new Map();
  const g = geometry => (geometries.add(geometry), geometry);
  const characters = createCustomerLibrary(T,options.customerAsset,{canvas:!!options.canvas});
  const streetRigs=STREET_ROSTER.map(id=>characters.create(CUSTOMER_PROFILES.findIndex(profile=>profile.id===id)));
  const counterRigs=streetRigs.filter(rig=>!rig.profile.streetOnly);
  const sidewalkRigs=streetRigs.filter(rig=>rig.profile.streetOnly);
  const spareRigs=[];
  const visitsByProfile=new Map();
  const cylinder = g(new T.CylinderGeometry(1, 1, 1, 12));
  const plane = g(new T.PlaneGeometry(1, 1));
  const cupRing = g(new T.TorusGeometry(.34, .035, 6, 20));
  const cupHandle = g(new T.TorusGeometry(.22, .055, 6, 14));
  function mat(color, roughness = .85) {
    const key = `${color}:${roughness}`;
    if (!materials.has(key)) materials.set(key, new T.MeshStandardMaterial({ color, roughness }));
    return materials.get(key);
  }
  function mesh(geometry, material, parent, x=0, y=0, z=0, sx=1, sy=1, sz=1) {
    const object = new T.Mesh(geometry, material);
    object.position.set(x,y,z); object.scale.set(sx,sy,sz);
    object.castShadow = true; object.receiveShadow = true;
    parent.add(object); return object;
  }
  // Keep the guest's UI above the room, including transparent signs and glass.
  const orderOverlay=new T.Group();
  orderOverlay.name='customer-order-overlay';orderOverlay.renderOrder=100;root.add(orderOverlay);
  const overlayMaterial={side:T.DoubleSide,transparent:true,depthTest:false,depthWrite:false,forceSinglePass:true};
  function label() {
    const canvas = document.createElement('canvas'); canvas.width=768;canvas.height=224;
    const map = new T.CanvasTexture(canvas); map.colorSpace=T.SRGBColorSpace;
    const material = new T.MeshBasicMaterial({...overlayMaterial,map});
    const object = new T.Mesh(plane,material); object.scale.set(3.85,1.12,1);
    object.name='customer-order-bubble';object.renderOrder=orderOverlay.renderOrder+2;
    object.position.set(0,10,.25);object.rotation.x=-.08;object.visible=false;
    let message='';
    const set = value => {
      if(value===message)return;message=value;
      const c=canvas.getContext('2d');c.clearRect(0,0,768,224);
      c.fillStyle='#fff0f4';c.strokeStyle='#cc8fa5';c.lineWidth=3;
      c.beginPath();c.roundRect(8,8,752,180,38);c.fill();c.stroke();
      c.beginPath();c.moveTo(350,188);c.lineTo(377,217);c.lineTo(410,188);c.closePath();c.fill();
      c.fillStyle='#4e2d3c';c.font='42px Arial';c.textAlign='center';c.textBaseline='middle';
      c.fillText(value,384,100,700);map.needsUpdate=true;
    };
    return {object,set,dispose(){map.dispose();material.dispose();}};
  }
  const sharedBubble = label();orderOverlay.add(sharedBubble.object);
  // Object3D keeps the bar aligned without overriding the WebGL group order.
  const patienceBar = new T.Object3D();patienceBar.name='customer-patience';patienceBar.position.set(0,9.28,.29);patienceBar.rotation.x=-.08;patienceBar.visible=false;orderOverlay.add(patienceBar);
  const patienceTrackMaterial=new T.MeshBasicMaterial({...overlayMaterial,color:'#624f53'});
  const patienceFillMaterial=new T.MeshBasicMaterial({...overlayMaterial,color:'#73b488'});
  const patienceTrack=mesh(plane,patienceTrackMaterial,patienceBar,0,0,0,3.65,.22,1);
  const patienceFill=mesh(plane,patienceFillMaterial,patienceBar,0,0,.012,3.53,.12,1);
  patienceTrack.name='customer-patience-track';patienceFill.name='customer-patience-fill';
  for(const part of [patienceTrack,patienceFill]){part.userData.noBatch=true;part.castShadow=false;part.receiveShadow=false;}
  // The Canvas fallback sorts the meshes by their individual orders.
  patienceTrack.renderOrder=orderOverlay.renderOrder;patienceFill.renderOrder=patienceTrack.renderOrder+1;
  const patientGreen=new T.Color('#73b488'),patientOrange=new T.Color('#eda44f'),patientRed=new T.Color('#db6772');
  function updatePatience(guest){
    const ratio=Math.max(0,Math.min(1,1-guest.waited/PATIENCE_SECONDS));
    patienceBar.visible=open&&guest.phase==='waiting'&&ratio>0;
    patienceFill.scale.x=3.53*ratio;patienceFill.position.x=(patienceFill.scale.x-3.53)/2;
    patienceFillMaterial.color.copy(ratio>=.5?patientGreen:patientOrange).lerp(ratio>=.5?patientOrange:patientRed,ratio>=.5?(1-ratio)*2:1-ratio*2);
    guest.group.userData.patienceRemaining=Math.max(0,PATIENCE_SECONDS-guest.waited);
  }
  function makeArm(side) {
    return {side,elbow:new T.Vector3(),wrist:new T.Vector3()};
  }
  function makeLeg(side) {
    return {side,knee:new T.Vector3(),ankle:new T.Vector3()};
  }
  function assignGuestRig(guest,rig){
    const {group,index}=guest,profile=rig.profile;
    if(guest.rig)group.remove(guest.rig.root);
    guest.rig=rig;guest.profile=profile;guest.name=profile.name;
    group.name=`guest-${profile.name}-${index}`;
    group.userData.customerProfile=profile.id;group.userData.customerAgeGroup=profile.ageGroup;
    group.userData.customerHeight=profile.height;
    group.add(rig.root);
  }
  function createGuest(index, rig, ambient=false) {
    const group=new T.Group();
    group.userData.cafeAmbient=ambient;group.userData.cafeVisitorId=index;
    group.position.copy(entry);root.add(group);
    const left=makeArm(-1),right=makeArm(1),legL=makeLeg(-1),legR=makeLeg(1);
    const armParts=[left,right],legParts=[legL,legR];
    const pose={sit:0,bodyY:0,headTilt:0,headYaw:0,angry:false,arms:armParts,legs:legParts};
    const actor={group,pose,left,right,legL,legR,bubble:sharedBubble,index,
      order:null,phase:ambient?'ambient':'passing',age:0,walk:0,sit:ambient?1:0,waited:0,angry:false,leftReported:false,
      path:[],armParts,legParts,cup:null,cupStart:new T.Vector3(),onTaken:null,onDone:null,taken:false,
      ambient,direction:index%2===0?1:-1,seatIndex:-1};
    assignGuestRig(actor,rig);
    if(ambient){group.position.set(-6.5,floorY,-10.9);group.rotation.y=-Math.PI/2;actor.cup=makeAmbientCup();root.add(actor.cup);}
    group.userData.cafeRole=ambient?'resident':'passerby';group.userData.cafePhase=actor.phase;
    guests.push(actor);return actor;
  }
  function makeAmbientCup(){
    const cup=new T.Group();cup.name='ambient-guest-cup';
    mesh(cylinder,mat('#cc8fa5',.45),cup,0,.35,0,.33,.7,.33);
    const rim=mesh(cupRing,mat('#fff0f4'),cup,0,.70,0);rim.rotation.x=Math.PI/2;
    mesh(cylinder,mat('#7b5136'),cup,0,.705,0,.3,.012,.3);
    mesh(cupHandle,mat('#cc8fa5',.45),cup,.4,.37,0);
    return cup;
  }
  function makePath(guest, points) {
    guest.path.length=0;
    for(const [x,z] of points) guest.path.push(new T.Vector3(x,floorY,z));
  }
  function finishCup(guest) {
    if(guest.cup)guest.cup.removeFromParent();
    guest.cup=null;
    const cb=guest.onDone;guest.onDone=null;guest.onTaken=null;
    if(typeof cb==='function')cb();
  }
  function startPassing(guest, x, direction=guest.direction) {
    guest.direction=direction;guest.phase='passing';guest.age=0;guest.sit=0;guest.order=null;guest.seatIndex=-1;guest.waited=0;guest.angry=false;guest.leftReported=false;
    guest.group.userData.orderId=null;guest.group.userData.orderToken=null;guest.group.userData.cafeRole='passerby';guest.group.userData.patienceRemaining=0;
    guest.group.position.set(x,floorY,direction>0?sidewalkNear:sidewalkFar);
    guest.group.rotation.y=direction>0?Math.PI/2:-Math.PI/2;
    if(orderOverlay.parent===guest.group){sharedBubble.object.visible=false;patienceBar.visible=false;}
    makePath(guest,[[direction*streetEdge,guest.group.position.z]]);
  }
  function promote(guest) {
    guest.phase='arriving';guest.age=0;
    const profileId=guest.profile.id;
    visitsByProfile.set(profileId,(visitsByProfile.get(profileId)??0)+1);
    guest.group.userData.cafeRole='customer';
    guest.seatIndex=guests.some(other=>other!==guest&&!other.ambient&&other.seatIndex===0)?1:0;
    guest.group.add(orderOverlay);
    sharedBubble.object.position.y=guest.profile.height+1.02;sharedBubble.object.visible=false;
    patienceBar.position.y=guest.profile.height+.24;patienceBar.visible=false;
    makePath(guest,[[doorX,guest.group.position.z],[doorX,sidewalkNear],[doorX,-21.7],[entry.x,entry.z],[3.3,-15.5],[3.3,-8],[queue.x,queue.z]]);
    active=guest;
  }
  function leaveUnserved(guest,reason){
    if((guest.phase!=='waiting'&&guest.phase!=='exercise')||guest.leftReported)return false;
    guest.leftReported=true;guest.angry=true;guest.phase='leaving';guest.age=0;guest.seatIndex=-1;
    patienceBar.visible=false;
    guest.bubble.set(reason==='timeout'?'Я не дождался…':'Это не мой заказ');guest.bubble.object.visible=true;
    makePath(guest,[[3.3,-8],[3.3,-15.5],[doorX,-17.4],[doorX,-21.7],[doorX,sidewalkNear],[streetEdge,sidewalkNear]]);
    if(active===guest){active=null;exercise=null;}
    spawnAfter=2.8;
    if(typeof options.onLeave==='function')options.onLeave({reason,orderId:guest.order?.id??null,token:guest.group.userData.orderToken});
    return true;
  }
  function choosePasser() {
    let candidate=null,score=Infinity;
    for(const guest of guests) {
      if(guest.ambient||guest.profile.streetOnly||guest.phase!=='passing')continue;
      // Either pavement lane can supply a customer. Restrict the turn-in to
      // people still approaching the door, preserving their continuous path.
      const dx=(doorX-guest.group.position.x)*guest.direction;
      if(dx<-.2||dx>22)continue;
      // Prioritize less frequent visitors, including when a street slot has
      // already carried another profile to the counter.
      const visits=visitsByProfile.get(guest.profile.id)??0;
      const next=visitsByProfile.size===0&&guest.index===0?-1:visits*streetEdge*2+dx;
      if(next<score){candidate=guest;score=next;}
    }
    return candidate;
  }
  function pathMove(guest,dt,speed=3.2){
    let remaining=dt*speed,moved=0;
    while(remaining>0&&guest.path.length){
      const goal=guest.path[0],dx=goal.x-guest.group.position.x,dz=goal.z-guest.group.position.z,distance=Math.hypot(dx,dz);
      if(distance<1e-5){guest.path.shift();continue;}
      const stride=Math.min(distance,remaining),nx=guest.group.position.x+dx/distance*stride,nz=guest.group.position.z+dz/distance*stride;
      // Only an arriving customer yields in the indoor aisle. Walkers on the street use two lanes.
      // Seated people never block a path permanently, and departing people have priority.
      if(guest.phase==='arriving'&&nz>doorZ){
        let occupied=false;
        for(const other of guests){
          if(other===guest||other.ambient||other.phase!=='toSeat'&&other.phase!=='leaving'&&other.phase!=='standing')continue;
          if(Math.hypot(nx-other.group.position.x,nz-other.group.position.z)<1.85){occupied=true;break;}
        }
        if(occupied)break;
      }
      const angle=Math.atan2(dx,dz);let turn=angle-guest.group.rotation.y;
      while(turn>Math.PI)turn-=Math.PI*2;while(turn<-Math.PI)turn+=Math.PI*2;
      guest.group.rotation.y+=turn*Math.min(1,dt*5.5);
      guest.group.position.x=nx;guest.group.position.z=nz;remaining-=stride;moved+=stride;
      if(distance<=stride+1e-6)guest.path.shift();
    }
    guest.walk+=moved*2.1/guest.profile.heightScale;return guest.path.length===0;
  }
  const reachWrist=new T.Vector3(),reachElbow=new T.Vector3();
  function arms(guest, elapsed){
    const walking=guest.phase==='passing'||guest.phase==='arriving'||guest.phase==='toSeat'||guest.phase==='leaving';
    const scale=guest.profile.heightScale,sit=guest.sit,pose=guest.pose;
    pose.sit=sit;
    const swing=walking?Math.sin(guest.walk)*.46:Math.sin(elapsed*1.3+guest.index)*.025;
    // Everyone sits on the same chair height; shorter legs may dangle instead
    // of shrinking the entire seated pose below the cushion.
    const sitDrop=Math.max(0,4.05-2.55/scale);
    pose.bodyY=-sitDrop*sit+(walking?Math.abs(Math.sin(guest.walk))*.055:Math.sin(elapsed*1.4+guest.index)*.024);
    for(const arm of guest.armParts){
      arm.elbow.set(arm.side*1.30,4.95,.12+arm.side*swing*.5);
      arm.wrist.set(arm.side*1.18,3.62,.25+arm.side*swing);
    }
    if(guest.phase==='collect'){
      const reach=Math.min(1,guest.age/.8),lift=Math.max(0,Math.min(1,(guest.age-.8)/.9));
      // Counter coordinates are physical café units, not character units.
      // A child raises the arm to the same cup instead of reaching below it.
      guest.left.wrist.lerp(reachWrist.set(0,(6.70+lift*.45)/scale-pose.bodyY,(3.4-lift*2.1)/scale),reach);
      guest.left.elbow.lerp(reachElbow.set(-.96/scale,(5.8+lift*.2)/scale-pose.bodyY,(1.75-lift*.7)/scale),reach);
    }else if(guest.cup){
      const sipping=(guest.phase==='seated'||guest.ambient)?Math.max(0,Math.sin(elapsed*.72+guest.index)*1.35-.35):0;
      guest.left.wrist.set(-.35*(1-sipping),5.9+sipping*1.58,1.24-sipping*.34);
      guest.left.elbow.set(-1.02,4.9+sipping*.68,.70);
      if(guest.phase==='toSeat'&&guest.age<.7){
        const t=Math.min(1,guest.age/.7),settle=t*t*(3-2*t);
        guest.left.wrist.lerp(reachWrist.set(0,7.15/scale-pose.bodyY,1.3/scale),1-settle);
        guest.left.elbow.lerp(reachElbow.set(-.96/scale,6/scale-pose.bodyY,1.05/scale),1-settle);
      }
      guest.right.wrist.set(.35,5.2,1.0);guest.right.elbow.set(1.15,4.85,.42);
    }
    pose.headTilt=walking?0:Math.sin(elapsed*.65+guest.index)*.018;
    pose.headYaw=guest.phase==='waiting'?Math.sin(elapsed*.35)*.035:0;
    pose.angry=guest.angry;
    guest.group.userData.cafeMood=guest.angry?'angry':'calm';
    for(const leg of guest.legParts){
      const stride=guest.walk+leg.side*Math.PI*.5;
      const walk=walking?Math.sin(stride)*.76:0;
      const lift=walking?Math.max(0,Math.cos(stride))*.26:0;
      leg.knee.set(leg.side*.51,2.15+(2.45/scale-2.15)*sit+lift*.5,.08+sit*1.35+walk*.45);
      leg.ankle.set(leg.side*.51,.30+Math.max(0,1-scale)*1.7*sit+lift,.17+sit*1.35+walk);
    }
    guest.rig.setPose(pose);
  }
  const worldPoint = new T.Vector3(), cupTarget = new T.Vector3();
  const liftedCupOffset=new T.Vector3(.1,.05,.15),carriedCupOffset=new T.Vector3(.1,-.20,.10);
  function cupPose(guest){
    if(!guest.cup)return;
    guest.group.updateMatrixWorld(true);
    if(guest.phase==='collect'){
      if(guest.age<.8)return;
      const t=Math.min(1,(guest.age-.8)/.9),smooth=t*t*(3-2*t);
      guest.rig.getHandPoint(-1,worldPoint).add(liftedCupOffset);guest.group.localToWorld(worldPoint);root.worldToLocal(worldPoint);
      guest.cup.position.lerpVectors(guest.cupStart,worldPoint,smooth);guest.cup.position.y+=Math.sin(t*Math.PI)*.20;
      if(!guest.taken&&t>.32){guest.taken=true;const cb=guest.onTaken;guest.onTaken=null;if(typeof cb==='function')cb();}
    }else{
      guest.rig.getHandPoint(-1,cupTarget).add(carriedCupOffset);guest.group.localToWorld(cupTarget);root.worldToLocal(cupTarget);
      guest.cup.position.copy(cupTarget);
    }
    guest.cup.rotation.set(0,guest.group.rotation.y+.1,0);
  }
  // Only the active street slots are posed or rendered. Reserve models are
  // prepared with the café, then attached beyond the frontage between passes.
  createGuest(6,characters.create(CUSTOMER_PROFILES.findIndex(profile=>profile.id==='asya')),true);
  const initialPasserX=i=>i===0?-7.6:i%2===0?-30+(i-2)*10:24-(i-1)*11;
  spareRigs.push(...streetRigs.slice(poolSize));
  for(let i=0;i<poolSize;i++){
    const guest=createGuest(i,streetRigs[i]);
    startPassing(guest,initialPasserX(i));
  }
  function updateOrderLayer(guest) {
    const outdoors=guest.group.position.z<doorZ;
    guest.group.renderOrder=outdoors?-3050:-1500;
    if(guest.cup)guest.cup.renderOrder=guest.group.renderOrder;
    guest.group.userData.cafePhase=guest.phase;
    guest.group.userData.outdoors=outdoors;
  }
  for(const guest of guests){arms(guest,0);cupPose(guest);updateOrderLayer(guest);}
  const passerCenter=new T.Vector3(),passerHalfSize=new T.Vector3(2.6,5.1,2.6);
  const api={
    root,
    get hasMovingShadow(){
      return guests.some(guest=>guest.group.position.z>doorZ-2&&
        (guest.phase==='arriving'||guest.phase==='collect'||guest.phase==='toSeat'||guest.phase==='standing'||guest.phase==='leaving'));
    },
    cullPassers(visibleOutside){
      for(const guest of guests){
        passerCenter.copy(guest.group.position);passerCenter.y+=guest.profile.height*.5;
        passerHalfSize.y=guest.profile.height*.5+.35;
        guest.group.visible=guest.phase!=='passing'||visibleOutside(passerCenter,passerHalfSize);
      }
    },
    update(dt,elapsed,{patienceDt=dt}={}){
      if(disposed)return;
      const waitDelta=Number.isFinite(patienceDt)?Math.max(0,patienceDt):0;
      dt=Math.max(0,Math.min(.1,Number(dt)||0));clock+=dt;const time=Number.isFinite(elapsed)?elapsed:clock;
      let count=0,counterClear=true;
      for(const guest of guests){
        if(!guest.ambient&&guest.phase!=='passing')count++;
        if((guest.phase==='toSeat'||guest.phase==='leaving')&&Math.hypot(guest.group.position.x-queue.x,guest.group.position.z-queue.z)<2.4)counterClear=false;
      }
      if(open&&!active&&count<2&&counterClear){
        spawnAfter=Math.max(0,spawnAfter-dt);
        if(spawnAfter===0){const passer=choosePasser();if(passer){promote(passer);spawnAfter=3.5;}}
      }
      doorOpen=false;
      for(const guest of guests){
        guest.age+=dt;
        if(guest.phase==='passing'){
          if(pathMove(guest,dt,2.25+(guest.index%3)*.13)){
            const nextRig=spareRigs.shift();
            spareRigs.push(guest.rig);
            assignGuestRig(guest,nextRig);
            startPassing(guest,guest.direction*streetEdge,-guest.direction);
          }
        }else if(guest.phase==='arriving'){
          if(pathMove(guest,dt)){
            guest.phase='exercise';guest.age=0;guest.group.position.copy(queue);guest.group.rotation.y=0;
            exercise=createOrderExercise(exerciseNumber++);
          }
        }else if(guest.phase==='exercise'&&open){
          exercise.remaining=Math.max(0,exercise.remaining-waitDelta);
          if(exercise.remaining<=1e-9)leaveUnserved(guest,'timeout');
        }else if(guest.phase==='waiting'){
          if(open)guest.waited=Math.min(PATIENCE_SECONDS,guest.waited+waitDelta);
          updatePatience(guest);
          if(guest.waited>=PATIENCE_SECONDS-1e-9)leaveUnserved(guest,'timeout');
        }else if(guest.phase==='collect'){
          const approach=Math.min(1,guest.age/.8);guest.group.position.z=T.MathUtils.lerp(-3.8,-3.1,approach);guest.group.rotation.y=0;
          if(guest.age>=1.75){
            if(!guest.taken){guest.taken=true;const cb=guest.onTaken;guest.onTaken=null;if(typeof cb==='function')cb();}
            guest.phase='toSeat';guest.age=0;
            const seat=seats[guest.seatIndex];
            makePath(guest,guest.seatIndex===0?[[7.3,-6.8],[seat.x,seat.z]]:[[3.3,-7.2],[-3,-8.6],[seat.x,seat.z]]);
            guest.bubble.object.visible=false;
            if(active===guest)active=null;spawnAfter=2.8;
          }
        }else if(guest.phase==='toSeat'){
          if(pathMove(guest,dt,2.8)){guest.phase='seated';guest.age=0;guest.group.rotation.y=guest.seatIndex===0?Math.PI/2:Math.PI;}
        }else if(guest.phase==='seated'){
          guest.sit=Math.min(1,guest.sit+dt*1.8);
          if(guest.age>8.5){guest.phase='standing';guest.age=0;}
        }else if(guest.phase==='standing'){
          guest.sit=Math.max(0,guest.sit-dt*2);
          if(guest.sit===0){
            guest.phase='leaving';guest.age=0;
            makePath(guest,guest.seatIndex===0?[[11.4,-14.8],[doorX,-17.4],[doorX,-21.7],[doorX,sidewalkNear],[streetEdge,sidewalkNear]]:[[3.3,-14.8],[doorX,-17.4],[doorX,-21.7],[doorX,sidewalkNear],[streetEdge,sidewalkNear]]);
          }
        }else if(guest.phase==='leaving'){
          if(guest.angry&&guest.age>2&&orderOverlay.parent===guest.group)sharedBubble.object.visible=false;
          if(pathMove(guest,dt,3)){
            finishCup(guest);startPassing(guest,-streetEdge,1);
            if(active===guest)active=null;
          }
        }
        if(!guest.ambient&&guest.phase!=='passing'&&Math.abs(guest.group.position.x-doorX)<2&&Math.abs(guest.group.position.z-doorZ)<3.4)doorOpen=true;
        arms(guest,time);cupPose(guest);updateOrderLayer(guest);
      }
    },
    selectExerciseOption(index){
      return !!(open&&exercise&&selectExerciseOption(exercise,index));
    },
    submitExercise(){
      if(!open||!exercise?.selected.length)return 'pending';
      if(!isExerciseCorrect(exercise)){
        exercise.incorrect=true;
        return 'incorrect';
      }
      const guest=active;
      guest.order=nextOrder();
      guest.group.userData.orderId=guest.order.id;
      guest.group.userData.orderToken=`order-${serial++}`;
      guest.bubble.set(orderRequest(guest));guest.bubble.object.visible=true;
      guest.phase='waiting';guest.age=0;
      updateOrderLayer(guest);updatePatience(guest);
      exercise=null;
      return 'correct';
    },
    canReceive(){return !disposed&&open&&!!active&&active.phase==='waiting'&&active.waited<PATIENCE_SECONDS-1e-9&&!active.cup;},
    remindOrder(){
      if(disposed||!api.canReceive())return false;
      active.bubble.set(`Мне ${active.order.label.toLocaleLowerCase('ru')}, пожалуйста`);
      active.bubble.object.visible=true;return true;
    },
    offer(cup,onTaken,onDone){
      if(disposed||!api.canReceive()||!cup?.isObject3D)return false;
      const guest=active;
      if(cup.userData.drinkReady!==true){api.remindOrder();return false;}
      if(cup.userData.drinkId!==guest.order.id){api.reject('wrong');return false;}
      root.updateMatrixWorld(true);cup.updateWorldMatrix(true,false);root.attach(cup);
      cup.userData.cafeVisitorOwned=true;
      guest.cup=cup;guest.cupStart.copy(cup.position);guest.onTaken=onTaken;guest.onDone=onDone;guest.taken=false;guest.phase='collect';guest.age=0;
      patienceBar.visible=false;
      guest.bubble.set('Спасибо!');return true;
    },
    reject(reason='wrong'){
      if(!api.canReceive())return false;
      return leaveUnserved(active,reason==='timeout'?'timeout':'wrong');
    },
    setOpen(value){open=!!value;if(!open)patienceBar.visible=false;return open;},
    reset({open:nextOpen=true,completedShifts=0}={}){
      if(disposed)return false;
      open=!!nextOpen;active=null;exercise=null;exerciseNumber=0;doorOpen=false;spawnAfter=.45;clock=0;
      sharedBubble.object.visible=false;patienceBar.visible=false;
      root.add(orderOverlay);
      visitsByProfile.clear();
      const offset=completedShifts%counterRigs.length;
      const roster=counterRigs.slice(offset).concat(counterRigs.slice(0,offset),sidewalkRigs);
      spareRigs.length=0;spareRigs.push(...roster.slice(poolSize));
      for(const guest of guests){
        if(guest.ambient)continue;
        finishCup(guest);guest.taken=false;guest.walk=0;
        const i=guest.index;
        assignGuestRig(guest,roster[i]);
        startPassing(guest,initialPasserX(i),i%2===0?1:-1);
        arms(guest,0);updateOrderLayer(guest);
      }
      return true;
    },
    get waitingCount(){return api.canReceive()?1:0;},
    get currentName(){return active?.name||null;},
    get order(){return active?.order||null;},
    get exercise(){return exercise;},
    get phase(){return active?.phase||'quiet';},
    get orderToken(){return active?.group.userData.orderToken??null;},
    get remainingPatience(){return active?.phase==='waiting'?Math.max(0,PATIENCE_SECONDS-active.waited):0;},
    get patienceRatio(){return api.remainingPatience/PATIENCE_SECONDS;},
    get visitorCount(){let count=0;for(const guest of guests)if(!guest.ambient&&guest.phase!=='passing')count++;return count;},
    get pedestrianCount(){let count=0;for(const guest of guests)if(guest.phase==='passing')count++;return count;},
    get doorOpen(){return doorOpen;},
    get actorCount(){return guests.length;},
    dispose(){
      if(disposed)return;disposed=true;
      for(const guest of guests){finishCup(guest);guest.group.removeFromParent();}
      guests.length=0;active=null;exercise=null;doorOpen=false;orderOverlay.removeFromParent();sharedBubble.dispose();
      patienceTrackMaterial.dispose();patienceFillMaterial.dispose();
      characters.dispose();
      for(const geometry of geometries)geometry.dispose();for(const material of materials.values())material.dispose();
      root.removeFromParent();
    }
  };
  return api;
}
