import {createShopScene} from './shop-scene.js?v=20261129-shop';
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

export function createShopExperience(T,{host,career,canvas=false,onExit=()=>{},onStatus=()=>{},documentRef=globalThis.document,windowRef=globalThis.window}={}){
  const world=createShopScene(T,{canvas}),scene=new T.Scene();
  scene.background=new T.Color('#d9ccbc');
  scene.fog=new T.Fog('#d9ccbc',15,32);
  const camera=new T.PerspectiveCamera(57,1,.06,55);
  camera.rotation.order='YXZ';scene.add(world.root,camera);camera.add(world.basket);
  const controls=documentRef?.getElementById('shop-controls'),stick=documentRef?.getElementById('shop-stick'),stickKnob=documentRef?.getElementById('shop-stick-knob');
  const qualityPanel=documentRef?.getElementById('quality-panel');
  const raycaster=new T.Raycaster(),pointer=new T.Vector2(),panelNormal=new T.Vector3();
  const keys=new Set(),cart=new Map(),listeners=[];
  let active=false,mode='browse',yaw=0,pitch=0,look=null,stickPointer=null,stickX=0,stickY=0;
  let width=1,height=1,returnPose=null,receipt=null,message='',purchaseNumber=0,visitToken='',walkAmount=0;
  let settingsWasOpen=false,lastData='';
  let basketQuote={lines:[],total:0,count:0};
  const basketHome=world.basket.position.clone(),basketScale=world.basket.scale.clone(),basketTilt=world.basket.rotation.z;
  function listen(target,event,handler,options){target?.addEventListener?.(event,handler,options);listeners.push(()=>target?.removeEventListener?.(event,handler,options));}
  const settingsOpen=()=>qualityPanel?.hidden===false;
  const cartItems=()=>Array.from(cart,([id,quantity])=>({id,quantity}));
  // Quoting creates receipt rows; do that only when a product changes, never
  // once per animation frame while a shopper is merely walking around.
  const quote=()=>basketQuote;
  function announce(text,physical=text){message=text;world.setMessage(physical);onStatus(text);}
  function syncControls(){if(controls)controls.hidden=!active||mode!=='browse'||settingsOpen();}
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
  function clearInput(){keys.clear();releaseCapture(host,look?.id);look=null;resetStick();host?.style&&(host.style.cursor='grab');}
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
  }
  function openPanel(next){
    if(mode!=='browse')return;
    clearInput();returnPose={position:camera.position.clone(),yaw,pitch};mode=next;
    world.basket.visible=false;world.showCheckout(next==='checkout');world.showExit(next==='exit',{unpaidCount:quote().count});
    if(next==='checkout'){receipt=null;refreshCheckout();announce('Касса самообслуживания. Проверь корзину и нажми «Оплатить».');}
    else announce(quote().count?'Точно выйти? Неоплаченные товары останутся в магазине.':'Точно выйти в кофейню?');
    framePanel();syncControls();setData();
  }
  function closePanel(){
    if(mode==='browse')return;
    clearInput();world.showCheckout(false);world.showExit(false);world.basket.visible=true;
    mode='browse';receipt=null;camera.fov=57;camera.updateProjectionMatrix();
    if(returnPose){camera.position.copy(returnPose.position);yaw=returnPose.yaw;pitch=returnPose.pitch;returnPose=null;applyLook();}
    syncControls();setData();
    announce('Товары на полках — в корзину. Покупки оплачиваются на кассе у выхода.');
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
      if(mode==='browse'&&hit.distance>REACH)return {tooFar:true,object};
      return {object};
    }
    return null;
  }
  function activate(hit){
    if(!active||settingsOpen()||!hit)return false;
    if(hit.tooFar){announce('Подойди ближе, чтобы взять товар или воспользоваться кассой.');return false;}
    const {shopAction:action,sku}=hit.object.userData;
    if(action==='product'&&mode==='browse'){
      const product=productById(sku),count=cart.get(sku)||0;
      if(!product)return false;
      if(count>=99){announce('В корзине уже 99 таких упаковок.');return false;}
      cart.set(sku,count+1);receipt=null;refreshBasket();
      announce(`${product.label} · ${product.packLabel} — в корзине. Всего ${quote().total} ₽.`);return true;
    }
    if(action==='checkout'&&mode==='browse'){openPanel('checkout');return true;}
    if(action==='exit'&&mode==='browse'){openPanel('exit');return true;}
    if(action==='close-checkout'&&mode==='checkout'||action==='exit-no'&&mode==='exit'){closePanel();return true;}
    if(action==='remove'&&mode==='checkout'&&!receipt){
      const count=cart.get(sku)||0;if(!count)return false;
      if(count===1)cart.delete(sku);else cart.set(sku,count-1);
      refreshBasket();refreshCheckout();announce('Одна упаковка убрана из корзины.');return true;
    }
    if(action==='pay'&&mode==='checkout'&&!receipt){
      const q=quote();
      if(!q.count){refreshCheckout('Корзина пока пуста. Выбери товары на полках.');announce('Корзина пока пуста.');return false;}
      const result=career.purchase(cartItems(),`${visitToken}:${++purchaseNumber}`);
      if(!result.ok){
        const text=result.reason==='insufficient-funds'?'Недостаточно денег. Убери часть товаров кнопкой «−».':'Оплата не прошла. Корзина сохранена.';
        refreshCheckout(text);announce(text);return false;
      }
      receipt=q;cart.clear();refreshBasket();
      const text=`Оплачено ${result.total} ₽. Покупки доставлены в кофейню.`;
      refreshCheckout(text,true);announce(text);return true;
    }
    if(action==='exit-yes'&&mode==='exit'){leave();onExit();return true;}
    return false;
  }
  function pointerDown(event){
    if(!active||settingsOpen()||look||event.button>0)return;
    event.preventDefault?.();host.focus?.({preventScroll:true});
    look={id:event.pointerId,x:event.clientX,y:event.clientY,startX:event.clientX,startY:event.clientY,dragged:false};
    try{host.setPointerCapture(event.pointerId);}catch{}
  }
  function pointerMove(event){
    if(!active||settingsOpen())return;
    if(!look||look.id!==event.pointerId)return;
    event.preventDefault?.();
    const dx=event.clientX-look.x,dy=event.clientY-look.y;
    if(Math.hypot(event.clientX-look.startX,event.clientY-look.startY)>7)look.dragged=true;
    if(look.dragged&&mode==='browse'){
      yaw-=dx*.004;pitch=clamp(pitch-dy*.004,-1.16,1.16);applyLook();host.style.cursor='grabbing';
    }
    look.x=event.clientX;look.y=event.clientY;
  }
  function pointerUp(event,cancelled=false){
    if(!look||look.id!==event.pointerId)return;
    const clicked=!cancelled&&!look.dragged;
    releaseCapture(host,look.id);look=null;host.style.cursor='grab';
    if(clicked&&active&&!settingsOpen())activate(pick(event.clientX,event.clientY));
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
      event.preventDefault?.();const rect=host.getBoundingClientRect();activate(pick(rect.left+rect.width/2,rect.top+rect.height/2));
    }else if(code==='Escape'&&mode!=='browse'){event.preventDefault?.();closePanel();}
  }
  listen(host,'pointerdown',pointerDown);listen(host,'pointermove',pointerMove);
  listen(host,'pointerup',event=>pointerUp(event));listen(host,'pointercancel',event=>pointerUp(event,true));
  listen(host,'lostpointercapture',event=>{if(look?.id===event.pointerId)look=null;});
  listen(host,'contextmenu',event=>{if(active)event.preventDefault?.();});
  listen(stick,'pointerdown',joystickDown);listen(stick,'pointermove',joystickMove);
  listen(stick,'pointerup',joystickUp);listen(stick,'pointercancel',joystickUp);listen(stick,'lostpointercapture',joystickUp);
  listen(windowRef,'keydown',keyDown);listen(windowRef,'keyup',event=>keys.delete(codeFor(event)));
  listen(windowRef,'blur',clearInput);
  listen(documentRef,'visibilitychange',()=>{if(documentRef.hidden)clearInput();});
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
  function enter(){
    clearInput();active=true;mode='browse';cart.clear();receipt=null;returnPose=null;
    visitToken=globalThis.crypto?.randomUUID?.()||`${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    purchaseNumber=0;walkAmount=0;yaw=world.yaw||0;pitch=0;camera.fov=57;camera.updateProjectionMatrix();camera.position.copy(world.spawn);camera.position.y=EYE_HEIGHT;applyLook();
    world.basket.visible=true;world.showCheckout(false);world.showExit(false);refreshBasket();refreshCheckout();
    settingsWasOpen=settingsOpen();syncControls();
    const movement=width<=750||windowRef?.matchMedia?.('(pointer: coarse)')?.matches?'Стик':'WASD';
    announce(`${movement} — ходить. Потяни экран, чтобы оглянуться. Нажми на товар, чтобы положить его в корзину.`,`${movement} — ходить. Тяни — оглядеться. Нажми на товар, чтобы взять.`);
    setData();return true;
  }
  function leave(){
    clearInput();active=false;mode='browse';cart.clear();receipt=null;returnPose=null;
    world.showCheckout(false);world.showExit(false);world.basket.visible=true;refreshBasket();syncControls();
    for(const key of ['data-shop-modal','data-shop-count','data-shop-total','data-shop-position'])host?.removeAttribute?.(key);
    if(host?.style)host.style.cursor='';lastData='';
  }
  function update(dt,elapsed){
    if(!active)return;
    const settings=settingsOpen();if(settings&&!settingsWasOpen)clearInput();
    if(settings!==settingsWasOpen){settingsWasOpen=settings;syncControls();}
    const seconds=clamp(finite(dt),0,.1);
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
    world.update(seconds,elapsed);setData();
  }
  function snapshot(){const q=quote();return {active,mode,position:camera.position.toArray(),yaw,pitch,cart:cartItems(),count:q.count,total:q.total,message,paid:!!receipt};}
  function dispose(){leave();for(const remove of listeners)remove();world.dispose();}
  const rect=host.getBoundingClientRect();resize(rect.width,rect.height);syncControls();
  return {scene,camera,world,get active(){return active;},enter,leave,update,resize,dispose,snapshot};
}
