import {createShopScene} from './shop-scene.js?v=20261202-checkout';
import {createStreet} from './street.js?v=20261130-warmup';
import {captureRoomProbe} from './reflection-probe.js?v=20261130-session';
import {productById,quoteCart} from './shop-catalog.js?v=20261129-shop';

const EYE_HEIGHT=1.65,PLAYER_RADIUS=.26,WALK_SPEED=2.35,REACH=2.65;
const BASKET_WIDE_ASPECT=1.35;
const finite=(value,fallback=0)=>Number.isFinite(value)?value:fallback;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
function blockedAt(x,z,colliders,radius){
  for(let i=0;i<colliders.length;i++){
    const box=colliders[i];
    if(x>box.minX-radius&&x<box.maxX+radius&&z>box.minZ-radius&&z<box.maxZ+radius)return true;
  }
  return false;
}

// Small, axis-separated sweeps preserve sliding along shelves and never step
// through a thin counter when a render frame is delayed.
export function moveShopPlayer(position,deltaX,deltaZ,colliders,bounds,radius=PLAYER_RADIUS){
  let x=finite(position.x),z=finite(position.z);
  const dx=finite(deltaX),dz=finite(deltaZ);
  const steps=Math.max(1,Math.ceil(Math.max(Math.abs(dx),Math.abs(dz))/.1));
  const sx=dx/steps,sz=dz/steps;
  for(let step=0;step<steps;step++){
    const nx=clamp(x+sx,bounds.minX+radius,bounds.maxX-radius);
    if(!blockedAt(nx,z,colliders,radius))x=nx;
    const nz=clamp(z+sz,bounds.minZ+radius,bounds.maxZ-radius);
    if(!blockedAt(x,nz,colliders,radius))z=nz;
  }
  return {x,z};
}

export function shopPanelDistance(size,aspect,fov=57){
  const tangent=Math.tan(fov*Math.PI/360),safeAspect=Math.max(.05,finite(aspect,1));
  return Math.max(size.height/(2*tangent*.82),size.width/(2*tangent*safeAspect*.86),.65);
}

function visible(object){for(let node=object;node;node=node.parent)if(!node.visible)return false;return true;}
function actionFor(object){for(let node=object;node;node=node.parent)if(node.userData?.shopAction)return node;return null;}
const movementKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight']);
const codeFor=event=>event.code||({w:'KeyW',a:'KeyA',s:'KeyS',d:'KeyD',e:'KeyE'}[String(event.key).toLowerCase()]??event.key);

export function createShopExperience(T,{host,career,canvas=false,loadingManager,onExit=()=>{},onStatus=()=>{},documentRef=globalThis.document,windowRef=globalThis.window}={}){
  const world=createShopScene(T,{canvas}),scene=new T.Scene();
  scene.background=new T.Color('#d9ccbc');
  scene.fog=new T.Fog('#d9ccbc',15,32);
  scene.userData.reflectionDistanceScale=.25;
  const camera=new T.PerspectiveCamera(57,1,.06,55);
  camera.rotation.order='YXZ';scene.add(world.root,camera);camera.add(world.basket);
  const controls=documentRef?.getElementById('shop-controls'),stick=documentRef?.getElementById('shop-stick'),stickKnob=documentRef?.getElementById('shop-stick-knob');
  const qualityPanel=documentRef?.getElementById('quality-panel');
  const resumeButton=documentRef?.getElementById('shop-resume-look'),crosshair=documentRef?.getElementById('shop-crosshair');
  const raycaster=new T.Raycaster(),pointer=new T.Vector2(),panelNormal=new T.Vector3();
  const viewProjection=new T.Matrix4(),shopFrustum=new T.Frustum();
  const keys=new Set(),cart=new Map(),listeners=[];
  let active=false,mode='browse',yaw=0,pitch=0,look=null,stickPointer=null,stickX=0,stickY=0;
  let width=1,height=1,returnPose=null,receipt=null,message='',purchaseNumber=0,visitToken='',walkAmount=0;
  let settingsWasOpen=false,lastData='';
  let approach=null;
  let desktopMouse=false,mouseFallback=false,mousePoint=null,lockRequest=null;
  let basketQuote={lines:[],total:0,count:0};
  const basketHome=world.basket.position.clone(),basketScale=world.basket.scale.clone(),basketTilt=world.basket.rotation.z;
  function listen(target,event,handler,options){target?.addEventListener?.(event,handler,options);listeners.push(()=>target?.removeEventListener?.(event,handler,options));}
  const settingsOpen=()=>qualityPanel?.hidden===false;
  const cartItems=()=>Array.from(cart,([id,quantity])=>({id,quantity}));
  // Quoting creates receipt rows; do that only when a product changes, never
  // once per animation frame while a shopper is merely walking around.
  const quote=()=>basketQuote;
  function announce(text){message=text;onStatus(text);}
  const canLook=()=>active&&mode==='browse'&&!settingsOpen()&&!documentRef?.hidden;
  const locked=()=>documentRef?.pointerLockElement===host;
  function syncControls(){
    const canBrowse=canLook(),freeLook=locked()||mouseFallback;
    if(controls)controls.hidden=!canBrowse;
    if(resumeButton)resumeButton.hidden=!canBrowse||!desktopMouse||freeLook;
    if(crosshair)crosshair.hidden=desktopMouse&&!freeLook;
    if(active)host?.setAttribute?.('data-shop-look',locked()?'locked':mouseFallback?'free':desktopMouse?'paused':'touch');
  }
  function releaseMouseLook(){
    lockRequest=null;mouseFallback=false;mousePoint=null;
    if(locked())documentRef.exitPointerLock?.();
  }
  function lockFailed(request){
    if(!request||lockRequest!==request)return;
    lockRequest=null;
    mouseFallback=canLook();
    syncControls();
  }
  function resumeMouseLook(){
    if(!desktopMouse||!canLook()||locked()||lockRequest)return;
    if(!host.requestPointerLock){
      mouseFallback=true;syncControls();return;
    }
    const request={};
    lockRequest=request;
    try{
      host.requestPointerLock()?.catch(()=>lockFailed(request));
    }catch{lockFailed(request);}
  }
  function handleLockChange(){
    lockRequest=null;mousePoint=null;
    if(locked()){
      mouseFallback=false;
      if(!canLook())releaseMouseLook();
    }else{
      clearInput();
    }
    syncControls();
  }
  function suspendInput(){clearInput();releaseMouseLook();syncControls();}
  function setSettingsOpen(open){
    settingsWasOpen=open;
    if(open)suspendInput();else syncControls();
  }
  function setData(){
    if(!active)return;
    const q=quote(),data=[active,mode,q.count,q.total,camera.position.x.toFixed(2),camera.position.z.toFixed(2)].join('|');
    if(data===lastData)return;lastData=data;
    host?.setAttribute?.('data-shop-modal',mode);
    host?.setAttribute?.('data-shop-count',String(q.count));
    host?.setAttribute?.('data-shop-total',String(q.total));
    host?.setAttribute?.('data-shop-position',`${camera.position.x.toFixed(2)},${camera.position.y.toFixed(2)},${camera.position.z.toFixed(2)}`);
  }
  function refreshCheckout(note='',paid=false){
    const q=paid&&receipt?receipt:quote();
    world.setCheckout({...q,balance:career.snapshot().balance,message:note,paid});
  }
  function refreshBasket(){basketQuote=quoteCart(cartItems())||{lines:[],total:0,count:0};world.setBasket(basketQuote.lines);setData();}
  function releaseCapture(element,id){if(id==null)return;try{if(element?.hasPointerCapture?.(id))element.releasePointerCapture(id);}catch{}}
  function resetStick(){const id=stickPointer;stickPointer=null;releaseCapture(stick,id);stickX=0;stickY=0;if(stickKnob)stickKnob.style.transform='translate(0px, 0px)';}
  function clearInput(){
    keys.clear();const id=look?.id;look=null;releaseCapture(host,id);resetStick();
  }
  function applyLook(){camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld(true);}
  function framePanel(){
    if(mode==='browse')return;
    const pose=mode==='checkout'?world.checkoutPose:world.exitPose,size=mode==='checkout'?world.checkoutSize:world.exitSize;
    panelNormal.copy(pose.position).sub(pose.target).normalize();
    camera.fov=57;
    let distance=shopPanelDistance(size,camera.aspect,camera.fov),limit=Infinity;
    for(const axis of ['x','z']){
      const component=panelNormal[axis],suffix=axis.toUpperCase();
      if(component>1e-8)limit=Math.min(limit,(world.bounds[`max${suffix}`]-.08-pose.target[axis])/component);
      else if(component< -1e-8)limit=Math.min(limit,(world.bounds[`min${suffix}`]+.08-pose.target[axis])/component);
    }
    if(distance>limit&&limit>.2){
      distance=limit;
      const halfExtent=Math.max(size.height/(2*.82),size.width/(2*Math.max(.0001,camera.aspect)*.86));
      camera.fov=Math.min(179,2*Math.atan(halfExtent/distance)*180/Math.PI);
    }
    camera.updateProjectionMatrix();
    camera.position.copy(pose.target).addScaledVector(panelNormal,distance);
    camera.lookAt(pose.target);camera.updateMatrixWorld(true);
    if(approach){
      approach.to.copy(camera.position);
      approach.toRotation.copy(camera.quaternion);
      approach.toFov=camera.fov;
      updateApproach(0);
    }
  }
  function updateApproach(seconds){
    const motion=approach;
    motion.progress=Math.min(1,motion.progress+seconds/.55);
    const t=motion.progress*motion.progress*(3-2*motion.progress);
    camera.position.lerpVectors(motion.from,motion.to,t);
    camera.quaternion.slerpQuaternions(motion.fromRotation,motion.toRotation,t);
    camera.fov=motion.fromFov+(motion.toFov-motion.fromFov)*t;
    camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
    if(motion.progress===1)approach=null;
  }
  function openPanel(next){
    if(mode!=='browse')return;
    returnPose={position:camera.position.clone(),yaw,pitch};mode=next;
    suspendInput();
    world.basket.visible=false;world.showCheckout(next==='checkout');world.showExit(next==='exit',{unpaidCount:quote().count});
    if(next==='checkout'){
      receipt=null;refreshCheckout();announce('Касса самообслуживания.');
      if(!windowRef?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches){
        approach={from:camera.position.clone(),to:new T.Vector3(),fromRotation:camera.quaternion.clone(),
          toRotation:new T.Quaternion(),fromFov:camera.fov,toFov:camera.fov,progress:0};
      }
    }
    else announce(quote().count?'Точно выйти? Неоплаченные товары останутся в магазине.':'Точно выйти в кофейню?');
    framePanel();syncControls();setData();
  }
  function closePanel(){
    if(mode==='browse')return;
    approach=null;clearInput();world.showCheckout(false);world.showExit(false);world.basket.visible=true;
    mode='browse';receipt=null;camera.fov=57;camera.updateProjectionMatrix();
    if(returnPose){camera.position.copy(returnPose.position);yaw=returnPose.yaw;pitch=returnPose.pitch;returnPose=null;applyLook();}
    syncControls();setData();
    announce('');
  }
  function pick(clientX,clientY){
    const rect=host.getBoundingClientRect();
    pointer.set((clientX-rect.left)/Math.max(1,rect.width)*2-1,-(clientY-rect.top)/Math.max(1,rect.height)*2+1);
    scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);raycaster.setFromCamera(pointer,camera);
    const roots=world.interactiveRoots.filter(root=>visible(root)&&(root.userData.shopScope||'browse')===mode);
    const obstacle=raycaster.intersectObjects((world.pickOccluders||[]).filter(visible),true).find(hit=>visible(hit.object));
    for(const hit of raycaster.intersectObjects(roots,true)){
      const object=actionFor(hit.object);
      if(!object||!visible(hit.object)||!visible(object))continue;
      if(obstacle&&obstacle.distance+.035<hit.distance)return null;
      if(mode==='browse'&&hit.distance>REACH)return null;
      return object;
    }
    return null;
  }
  function activate(object){
    if(!active||approach||settingsOpen()||!object)return false;
    const {shopAction:action,sku}=object.userData;
    if(action==='product'&&mode==='browse'){
      const product=productById(sku),count=cart.get(sku)||0;
      if(!product)return false;
      if(count>=99){announce('В корзине уже 99 таких упаковок.');return false;}
      cart.set(sku,count+1);receipt=null;refreshBasket();
      announce(`${product.label} · ${product.packLabel} — в корзине. Всего ${quote().total} ₽.`);return true;
    }
    if(action==='checkout'&&mode==='browse'){openPanel('checkout');return true;}
    if(action==='exit'&&mode==='browse'){openPanel('exit');return true;}
    if(action==='close-checkout'&&mode==='checkout'||action==='exit-no'&&mode==='exit'){closePanel();resumeMouseLook();return true;}
    if(['remove','increase','delete-line'].includes(action)&&mode==='checkout'&&!receipt){
      const count=cart.get(sku)||0;if(!count)return false;
      if(action==='increase'&&count>=99)return false;
      const quantity=action==='delete-line'?0:count+(action==='increase'?1:-1);
      if(quantity)cart.set(sku,quantity);else cart.delete(sku);
      refreshBasket();refreshCheckout();
      const product=productById(sku);
      announce(`${product.label} · ${product.packLabel}. ${quantity?'В корзине: '+quantity+' шт.':'Позиция удалена.'}`);
      return true;
    }
    if(action==='pay'&&mode==='checkout'&&!receipt){
      const q=quote();
      if(!q.count){refreshCheckout();announce('Корзина пуста.');return false;}
      const result=career.purchase(cartItems(),`${visitToken}:${++purchaseNumber}`);
      if(!result.ok){
        const text=result.reason==='insufficient-funds'?'Недостаточно денег. Убери часть товаров.':'Оплата не прошла. Корзина сохранена.';
        refreshCheckout(text);announce(text);return false;
      }
      receipt=q;cart.clear();refreshBasket();
      const text=`Оплачено ${result.total} ₽. Покупки доставлены в кофейню.`;
      refreshCheckout(text,true);announce(text);return true;
    }
    if(action==='exit-yes'&&mode==='exit'){leave();onExit();return true;}
    return false;
  }
  function rotate(dx,dy){
    yaw-=finite(dx)*.004;
    pitch=clamp(pitch-finite(dy)*.004,-1.16,1.16);
    applyLook();
  }
  function pointerDown(event){
    if(!active||approach||settingsOpen()||look||event.button>0)return;
    event.preventDefault?.();host.focus?.({preventScroll:true});
    const mouse=event.pointerType==='mouse';
    if(mouse&&mode==='browse'){
      desktopMouse=true;
      if(!locked()&&!mouseFallback){
        resumeMouseLook();syncControls();return;
      }
    }
    look={id:event.pointerId,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,dragged:false,mouse};
    if(!locked())try{host.setPointerCapture(event.pointerId);}catch{}
  }
  function pointerMove(event){
    if(!active||settingsOpen())return;
    if(event.pointerType==='mouse'){
      if(mouseFallback&&canLook()){
        if(mousePoint)rotate(event.clientX-mousePoint.x,event.clientY-mousePoint.y);
        mousePoint={x:event.clientX,y:event.clientY};
      }
      return;
    }
    if(!look||look.id!==event.pointerId)return;
    event.preventDefault?.();
    if(Math.hypot(event.clientX-look.startX,event.clientY-look.startY)>7)look.dragged=true;
    if(look.dragged&&mode==='browse')rotate(event.clientX-look.x,event.clientY-look.y);
    look.x=event.clientX;look.y=event.clientY;
  }
  function aim(){
    const rect=host.getBoundingClientRect();
    return pick(rect.left+rect.width/2,rect.top+rect.height/2);
  }
  function pointerUp(event,cancelled=false){
    if(!look||look.id!==event.pointerId)return;
    const clicked=!cancelled&&!look.dragged,hadLock=look.mouse&&locked();
    const id=look.id;look=null;releaseCapture(host,id);
    if(clicked&&active&&!settingsOpen())activate(hadLock?aim():pick(event.clientX,event.clientY));
  }
  function joystickMove(event){
    if(event.pointerId!==stickPointer)return;
    const rect=stick.getBoundingClientRect(),radius=Math.max(12,Math.min(rect.width,rect.height)*.28);
    let x=(event.clientX-rect.left-rect.width/2)/radius,y=(event.clientY-rect.top-rect.height/2)/radius;
    const length=Math.hypot(x,y);if(length>1){x/=length;y/=length;}
    stickX=x;stickY=y;
    if(stickKnob)stickKnob.style.transform=`translate(${(x*radius).toFixed(1)}px, ${(y*radius).toFixed(1)}px)`;
    event.preventDefault?.();event.stopPropagation?.();
  }
  function joystickDown(event){
    if(!active||mode!=='browse'||settingsOpen()||stickPointer!==null)return;
    stickPointer=event.pointerId;try{stick.setPointerCapture(event.pointerId);}catch{}joystickMove(event);
  }
  function joystickUp(event){if(event.pointerId===stickPointer){event.preventDefault?.();event.stopPropagation?.();resetStick();}}
  function keyDown(event){
    if(!active||settingsOpen()||event.target?.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName||''))return;
    const code=codeFor(event);
    if(movementKeys.has(code)){if(mode==='browse')keys.add(code);event.preventDefault?.();}
    else if((code==='KeyE'||code==='Enter')&&!event.repeat&&mode==='browse'){
      event.preventDefault?.();activate(aim());
    }else if(code==='Escape'&&mode!=='browse'){event.preventDefault?.();closePanel();}
    else if(code==='Escape'&&mouseFallback){event.preventDefault?.();suspendInput();}
  }
  listen(host,'pointerdown',pointerDown);listen(host,'pointermove',pointerMove);
  listen(host,'pointerup',event=>pointerUp(event));listen(host,'pointercancel',event=>pointerUp(event,true));
  listen(host,'lostpointercapture',event=>{if(look?.id===event.pointerId)look=null;});
  listen(host,'contextmenu',event=>{if(active)event.preventDefault?.();});
  listen(host,'pointerleave',()=>{mousePoint=null;});
  listen(resumeButton,'click',()=>{
    host.focus?.({preventScroll:true});
    resumeMouseLook();
  });
  listen(documentRef,'mousemove',event=>{if(locked()&&canLook())rotate(event.movementX,event.movementY);});
  listen(documentRef,'pointerlockchange',handleLockChange);
  listen(documentRef,'pointerlockerror',()=>lockFailed(lockRequest));
  listen(stick,'pointerdown',joystickDown);listen(stick,'pointermove',joystickMove);
  listen(stick,'pointerup',joystickUp);listen(stick,'pointercancel',joystickUp);listen(stick,'lostpointercapture',joystickUp);
  listen(windowRef,'keydown',keyDown);listen(windowRef,'keyup',event=>keys.delete(codeFor(event)));
  listen(windowRef,'blur',suspendInput);
  listen(documentRef,'visibilitychange',()=>{if(documentRef.hidden)suspendInput();else syncControls();});
  function resize(nextWidth,nextHeight){
    width=Math.max(1,finite(nextWidth,1));height=Math.max(1,finite(nextHeight,1));
    world.setViewport?.(width,height);
    camera.aspect=width/height;camera.updateProjectionMatrix();
    const narrow=camera.aspect<BASKET_WIDE_ASPECT,scale=narrow?.65*Math.min(1,camera.aspect/.4):1;
    world.basket.position.copy(basketHome);world.basket.position.x=narrow?0:.26;
    world.basket.position.y=narrow?-.40:-.44;
    world.basket.scale.copy(basketScale).multiplyScalar(scale);
    framePanel();
  }
  function resetView(){
    yaw=world.yaw||0;pitch=0;camera.fov=57;camera.updateProjectionMatrix();
    camera.position.copy(world.spawn);camera.position.y=EYE_HEIGHT;applyLook();
  }
  function enter(){
    clearInput();active=true;mode='browse';cart.clear();receipt=null;returnPose=null;approach=null;
    desktopMouse=!!windowRef?.matchMedia?.('(pointer: fine)')?.matches;
    visitToken=globalThis.crypto?.randomUUID?.()||`${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    purchaseNumber=0;walkAmount=0;resetView();
    world.basket.visible=true;world.showCheckout(false);world.showExit(false);refreshBasket();refreshCheckout();
    settingsWasOpen=settingsOpen();syncControls();
    announce('');
    setData();return true;
  }
  function leave(){
    active=false;suspendInput();mode='browse';cart.clear();receipt=null;returnPose=null;approach=null;
    world.showCheckout(false);world.showExit(false);world.basket.visible=true;refreshBasket();syncControls();
    for(const key of ['data-shop-modal','data-shop-count','data-shop-total','data-shop-position','data-shop-look'])host?.removeAttribute?.(key);
    lastData='';
  }
  function update(dt,elapsed){
    if(!active)return;
    const settings=settingsOpen();if(settings!==settingsWasOpen)setSettingsOpen(settings);
    const seconds=clamp(finite(dt),0,.1);
    if(approach&&!settings&&!documentRef?.hidden)updateApproach(Math.max(0,finite(dt)));
    let moving=0;
    if(mode==='browse'&&!settings&&!documentRef?.hidden){
      let right=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'))+stickX;
      let forward=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'))-stickY;
      const length=Math.hypot(right,forward);if(length>1){right/=length;forward/=length;}
      if(length>.045){
        const dx=(right*Math.cos(yaw)-forward*Math.sin(yaw))*WALK_SPEED*seconds;
        const dz=(-right*Math.sin(yaw)-forward*Math.cos(yaw))*WALK_SPEED*seconds;
        const next=moveShopPlayer(camera.position,dx,dz,world.colliders,world.bounds);
        moving=Math.hypot(next.x-camera.position.x,next.z-camera.position.z);
        camera.position.x=next.x;camera.position.z=next.z;camera.position.y=EYE_HEIGHT;camera.updateMatrixWorld(true);
      }
    }
    walkAmount+=moving*5;
    if(mode==='browse'){
      const restY=camera.aspect<BASKET_WIDE_ASPECT?-.40:-.44;
      world.basket.position.y=restY+(moving>0?Math.sin(walkAmount)*.012:0);
      world.basket.rotation.z=basketTilt+(moving>0?Math.sin(walkAmount*.5)*.014:0);
    }
    world.update(seconds,elapsed,camera,height);
    if(exterior){
      viewProjection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      exterior.root.visible=shopFrustum.setFromProjectionMatrix(viewProjection).intersectsBox(world.storefrontBounds);
      if(exterior.root.visible)exterior.update(seconds);
    }
    setData();
  }
  let exterior=null,probe=null;
  function setQuality(level,renderer,hdr){
    const ultra=level==='ultra'&&!canvas;
    world.setQuality(level);
    if(!exterior){
      exterior=createStreet(T,{compact:true,canvas,loadingManager});
      exterior.root.scale.setScalar(.23);
      exterior.root.rotation.y=Math.PI;
      exterior.root.position.set(exterior.entry.x*.23,-exterior.entry.y*.23,7+exterior.entry.z*.23);
      scene.add(exterior.root);
    }
    exterior.setQuality(level);
    if(hdr&&!probe){
      probe=captureRoomProbe(T,renderer,[0,1.55,1.2],{
        room:{size:[12,3.5,14],position:[0,1.75,0],color:0xb5a996},
        floor:{size:[12,14],position:[0,.01,0],color:0x9c7f58},
        lights:[
          {size:[2,2.1],position:[0,1.64,6.87],gain:3.2,color:0xf6e8d2},
          {size:[2.4,1.88],position:[-4.10,1.74,6.87],gain:3.7,color:0xffefdd},
          {size:[2.4,1.88],position:[3.93,1.74,6.87],gain:3.7,color:0xf1f0ec},
          {size:[1.0,2.8],position:[5.1,2.84,-1.6],gain:2.8,color:0xe9f2ff},
          {size:[4.0,.9],position:[-2.6,3.22,-2.2],gain:2.4,color:0xffd4a1}
        ]
      });
    }
    scene.environment=probe?.texture??null;
    scene.environmentIntensity=ultra?.80:.55;
    if(ultra)renderer.shadowMap.needsUpdate=true;
  }
  function snapshot(){const q=quote();return {active,mode,position:camera.position.toArray(),yaw,pitch,cart:cartItems(),count:q.count,total:q.total,message,paid:!!receipt};}
  function dispose(){leave();for(const remove of listeners)remove();probe?.dispose();exterior?.dispose();world.dispose();}
  const rect=host.getBoundingClientRect();resize(rect.width,rect.height);syncControls();
  return {scene,camera,world,setQuality,resumeMouseLook,setSettingsOpen,suspendInput,get active(){return active;},enter,leave,update,resetView,resize,dispose,snapshot};
}
