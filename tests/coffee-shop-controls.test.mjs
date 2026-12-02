import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';

const source=fs.readFileSync(new URL('../games/coffee-ritual/shop-experience.js',import.meta.url),'utf8')
  .replace(/^import .*;\s*$/gm,'').replace(/export function /g,'function ');
const noop=()=>{};
function element(width=800,height=600,left=17,top=23){
  const events=new Map(),capture=new Set(),attributes=new Map();
  return {hidden:true,style:{},width,height,left,top,attributes,
    addEventListener(type,callback){const list=events.get(type)||[];list.push(callback);events.set(type,list);},
    removeEventListener(type,callback){events.set(type,(events.get(type)||[]).filter(fn=>fn!==callback));},
    emit(type,data={}){for(const callback of events.get(type)||[])callback({pointerId:1,button:0,clientX:0,clientY:0,preventDefault:noop,stopPropagation:noop,...data});},
    setAttribute(key,value){attributes.set(key,value);},removeAttribute(key){attributes.delete(key);},
    setPointerCapture(id){capture.add(id);},hasPointerCapture(id){return capture.has(id);},releasePointerCapture(id){capture.delete(id);},focus:noop,
    getBoundingClientRect(){return {left:this.left,top:this.top,width:this.width,height:this.height};}
  };
}
const products=[{id:'beans-250',label:'Кофе',packLabel:'250 г',price:400},{id:'water-5000',label:'Вода',packLabel:'5 л',price:100}];
const productById=id=>products.find(product=>product.id===id)||null;
function quoteCart(cart){
  const lines=cart.map(({id,quantity})=>({...productById(id),count:quantity,total:productById(id).price*quantity}));
  return {lines,count:lines.reduce((sum,line)=>sum+line.count,0),total:lines.reduce((sum,line)=>sum+line.total,0)};
}
function makeWorld(){
  const root=new T.Group(),basket=new T.Group(),interactiveRoots=[],pickOccluders=[];
  basket.position.set(.36,-.51,-.78);basket.scale.setScalar(.55);
  function action(kind,x,y,z,scope='browse',sku=null,parent=root){
    const mesh=new T.Mesh(new T.BoxGeometry(.32,.32,.08),new T.MeshBasicMaterial());
    mesh.position.set(x,y,z);mesh.userData={shopAction:kind,shopScope:scope,sku};parent.add(mesh);interactiveRoots.push(mesh);return mesh;
  }
  const product=action('product',0,1.65,3.6,'browse','beans-250');
  const checkout=action('checkout',1,1.65,4),exit=action('exit',-.8,1.65,4);
  const checkoutGroup=new T.Group(),exitGroup=new T.Group();root.add(checkoutGroup,exitGroup);checkoutGroup.visible=false;exitGroup.visible=false;
  const pay=action('pay',1,1.2,2.03,'checkout',null,checkoutGroup);
  const remove=action('remove',.6,1.8,2.03,'checkout','beans-250',checkoutGroup);
  const increase=action('increase',1,1.8,2.03,'checkout','beans-250',checkoutGroup);
  const deleteLine=action('delete-line',1.4,1.8,2.03,'checkout','beans-250',checkoutGroup);
  const close=action('close-checkout',1.4,2.2,2.03,'checkout',null,checkoutGroup);
  const yes=action('exit-yes',-1.1,1.45,4.03,'exit',null,exitGroup),no=action('exit-no',-.5,1.45,4.03,'exit',null,exitGroup);
  const world={root,basket,interactiveRoots,pickOccluders,colliders:[],bounds:{minX:-5.75,maxX:5.75,minZ:-6.75,maxZ:6.75},spawn:new T.Vector3(0,1.65,5.4),yaw:0,
    storefrontBounds:new T.Box3(new T.Vector3(-6,0,7),new T.Vector3(6,3.5,7.16)),setQuality:noop,
    checkoutPose:{position:new T.Vector3(1,1.7,4),target:new T.Vector3(1,1.7,2)},checkoutSize:{width:1.38,height:1.62},
    exitPose:{position:new T.Vector3(-.8,1.7,6),target:new T.Vector3(-.8,1.7,4)},exitSize:{width:1.38,height:1.1},
    setBasket(lines){this.basketLines=lines;},setCheckout(view){this.checkoutView=view;pay.visible=!view.paid;remove.visible=!view.paid&&!!view.count;},
    showCheckout(show){checkoutGroup.visible=show;},showExit(show,options){exitGroup.visible=show;this.exitOptions=options;},update:noop,dispose:noop,
    objects:{product,checkout,exit,pay,remove,increase,deleteLine,close,yes,no,checkoutGroup,exitGroup}};
  return world;
}
function setup({balance=1000,desktop=false}={}){
  const host=element(),controls=element(),stick=element(116,116,20,480),knob=element(),quality=element(),windowRef=element(),documentRef=element();
  documentRef.hidden=false;documentRef.getElementById=id=>({'shop-controls':controls,'shop-stick':stick,'shop-stick-knob':knob,'quality-panel':quality}[id]);
  const world=makeWorld();let exitCount=0;const purchases=[],announcements=[];
  const resumeButton=element();
  const originalLookup=documentRef.getElementById;
  documentRef.getElementById=id=>id==='shop-resume-look'?resumeButton:originalLookup(id);
  if(desktop){
    windowRef.matchMedia=()=>({matches:true});
    documentRef.exitPointerLock=()=>{documentRef.pointerLockElement=null;documentRef.emit('pointerlockchange');};
    host.requestPointerLock=()=>{documentRef.pointerLockElement=host;documentRef.emit('pointerlockchange');};
  }
  const career={snapshot:()=>({balance}),purchase(cart,token){
    purchases.push({cart,token});const q=quoteCart(cart);
    if(q.total>balance)return {ok:false,reason:'insufficient-funds'};
    balance-=q.total;return {ok:true,total:q.total,balance};
  }};
  const exterior={root:new T.Group(),entry:new T.Vector3(10,-6.5,-20.2),frames:0,setQuality:noop,update(){this.frames++;},dispose:noop};
  const scope=vm.createContext({T,createShopScene:()=>world,createStreet:()=>exterior,productById,quoteCart,console,Date,Math});
  vm.runInContext(source,scope);
  const experience=scope.createShopExperience(T,{host,career,documentRef,windowRef,onExit:()=>exitCount++,onStatus:text=>announcements.push(text)});
  experience.enter();
  function point(object){
    experience.scene.updateMatrixWorld(true);const p=object.getWorldPosition(new T.Vector3()).project(experience.camera),rect=host.getBoundingClientRect();
    return {clientX:rect.left+(p.x*.5+.5)*rect.width,clientY:rect.top+(-p.y*.5+.5)*rect.height};
  }
  function click(object,{cancel=false,id=1}={}){const p=point(object);host.emit('pointerdown',{...p,pointerId:id});host.emit(cancel?'pointercancel':'pointerup',{...p,pointerId:id});}
  function tick(seconds=.1){experience.update(seconds,1);}
  return {host,controls,stick,knob,quality,windowRef,documentRef,resumeButton,world,exterior,experience,purchases,announcements,career,scope,point,click,tick,get exitCount(){return exitCount;}};
}

test('walking sweeps cannot cross a shelf or room wall, and can slide along the shelf',()=>{
  const {scope}=setup(),bounds={minX:-3,maxX:3,minZ:-3,maxZ:3};
  const shelf=[{minX:-1,maxX:1,minZ:-.1,maxZ:.1}];
  const blocked=scope.moveShopPlayer({x:0,z:2},0,-4,shelf,bounds);
  assert(blocked.z>.35,'a thin obstacle remains solid over a long movement');
  const slide=scope.moveShopPlayer({x:0,z:.36},2,-1,shelf,bounds);
  assert(slide.x>1.9);assert(slide.z<.36,'movement continues around the end rather than sticking');
  const wall=scope.moveShopPlayer({x:0,z:0},10,10,[],bounds);
  assert(wall.x<=2.74&&wall.z<=2.74);
});

test('WASD follows first-person yaw at fixed eye height and diagonals keep the same speed',()=>{
  const forward=setup(),diagonal=setup();
  forward.windowRef.emit('keydown',{code:'KeyW'});diagonal.windowRef.emit('keydown',{code:'KeyW'});diagonal.windowRef.emit('keydown',{code:'KeyD'});
  forward.tick();diagonal.tick();
  const a=forward.experience.snapshot(),b=diagonal.experience.snapshot();
  assert(Math.abs(Math.hypot(a.position[0],a.position[2]-5.4)-Math.hypot(b.position[0],b.position[2]-5.4))<1e-10);
  forward.host.emit('pointerdown',{clientX:400,clientY:300});forward.host.emit('pointermove',{clientX:700,clientY:500});forward.host.emit('pointerup',{clientX:700,clientY:500});
  const before=forward.experience.snapshot();forward.tick();const after=forward.experience.snapshot();
  assert(after.position[0]>before.position[0]);assert.equal(after.position[1],1.65);
  const current=after.position;forward.windowRef.emit('blur');forward.tick();assert.deepEqual(forward.experience.snapshot().position,current);
});

test('distant products and checkout ignore clicks without announcing a status',()=>{
  const h=setup(),{product,checkout}=h.world.objects;
  const previousStatus=h.experience.snapshot().message,previousAnnouncements=[...h.announcements];
  product.position.z=checkout.position.z=-1;
  h.click(product);
  h.click(checkout);
  const state=h.experience.snapshot();
  assert.equal(state.count,0);
  assert.equal(state.mode,'browse');
  assert.equal(state.message,previousStatus);
  assert.deepEqual(h.announcements,previousAnnouncements);
});

test('shelf clicks require visibility and a clear path; drag and cancelled touch do not buy',()=>{
  const h=setup(),{product}=h.world.objects;
  h.click(product,{cancel:true});assert.equal(h.experience.snapshot().count,0);
  const p=h.point(product);h.host.emit('pointerdown',p);h.host.emit('pointermove',{clientX:p.clientX+80,clientY:p.clientY});h.host.emit('pointerup',{clientX:p.clientX+80,clientY:p.clientY});
  assert.equal(h.experience.snapshot().count,0);
  h.experience.enter();const wall=new T.Mesh(new T.BoxGeometry(1,2,.1),new T.MeshBasicMaterial());wall.position.set(0,1.5,4.3);h.world.root.add(wall);h.world.pickOccluders.push(wall);
  h.click(product);assert.equal(h.experience.snapshot().count,0,'opaque shelf backs block products');
  wall.visible=false;product.visible=false;h.click(product);assert.equal(h.experience.snapshot().count,0);
  product.visible=true;h.click(product);assert.equal(h.experience.snapshot().count,1);assert.equal(h.world.basketLines[0].count,1);
  assert.match(h.announcements.at(-1),/Кофе.*в корзине/);
});

test('checkout preserves an unaffordable basket, removes one pack, pays once and keeps a receipt',()=>{
  const h=setup({balance:600}),o=h.world.objects;
  h.click(o.product);h.click(o.product);h.click(o.checkout);
  assert.equal(h.experience.snapshot().mode,'checkout');assert.equal(h.world.checkoutView.count,2);assert.equal(h.world.checkoutView.total,800);
  assert.equal(h.world.basket.visible,false);assert.equal(h.controls.hidden,true);
  for(let i=0;i<6;i++)h.tick();
  h.click(o.pay);assert.equal(h.experience.snapshot().count,2);assert.match(h.world.checkoutView.message,/Недостаточно/);assert.equal(h.career.snapshot().balance,600);
  h.click(o.remove);assert.equal(h.experience.snapshot().count,1);assert.equal(h.world.checkoutView.total,400);
  h.click(o.pay);assert.equal(h.career.snapshot().balance,200);assert.equal(h.experience.snapshot().count,0);assert.equal(h.world.checkoutView.paid,true);assert.equal(h.world.checkoutView.total,400);
  const attempts=h.purchases.length;h.click(o.pay);assert.equal(h.purchases.length,attempts,'a repeated tap cannot debit a paid receipt');
  assert.notEqual(h.purchases[0].token,h.purchases[1].token);
  h.click(o.close);assert.equal(h.experience.snapshot().mode,'browse');assert.equal(h.world.basket.visible,true);
});

test('checkout approaches continuously and edits only selected packs before payment',()=>{
  const h=setup(),o=h.world.objects,camera=h.experience.camera;
  h.click(o.product);
  const start=camera.position.clone();
  h.click(o.checkout);
  assert.equal(camera.position.distanceTo(start),0);
  h.click(o.pay);assert.equal(h.purchases.length,0);
  h.tick();const intermediate=camera.position.clone();
  for(let i=0;i<5;i++)h.tick();
  assert.ok(intermediate.distanceTo(start)>0&&intermediate.distanceTo(camera.position)>0);
  h.click(o.increase);assert.equal(h.world.checkoutView.total,800);
  h.click(o.remove);assert.equal(h.world.checkoutView.count,1);
  h.click(o.increase);h.click(o.deleteLine);assert.equal(h.world.checkoutView.count,0);
  h.click(o.increase);assert.equal(h.experience.snapshot().count,0);
  h.click(o.close);assert.equal(camera.position.distanceTo(start),0);
});

test('door confirmation returns to walking on No and discards only unpaid items on Yes',()=>{
  const h=setup(),o=h.world.objects;
  h.click(o.product);h.click(o.exit);assert.equal(h.experience.snapshot().mode,'exit');assert.equal(h.world.exitOptions.unpaidCount,1);
  h.click(o.no);assert.equal(h.experience.snapshot().mode,'browse');assert.equal(h.experience.snapshot().count,1);assert.equal(h.exitCount,0);
  h.click(o.exit);h.click(o.yes);assert.equal(h.experience.active,false);assert.equal(h.exitCount,1);assert.equal(h.experience.snapshot().count,0);assert.equal(h.career.snapshot().balance,1000);
  assert.equal(h.controls.hidden,true);assert.equal(h.host.attributes.has('data-shop-modal'),false);
});

test('touch stick and look work together, and cancellation, settings and backgrounding stop motion',()=>{
  const h=setup();h.stick.emit('pointerdown',{pointerId:4,clientX:78,clientY:500});
  h.host.emit('pointerdown',{pointerId:9,clientX:650,clientY:250,pointerType:'touch'});
  h.host.emit('pointermove',{pointerId:9,clientX:680,clientY:250,pointerType:'touch'});h.tick();
  const moving=h.experience.snapshot();assert(moving.position[2]<5.4);assert(moving.yaw<0);
  h.stick.emit('pointercancel',{pointerId:4});h.host.emit('pointercancel',{pointerId:9});h.tick();assert.deepEqual(h.experience.snapshot().position,moving.position);
  h.windowRef.emit('keydown',{code:'KeyW'});h.quality.hidden=false;h.tick();assert.deepEqual(h.experience.snapshot().position,moving.position);assert.equal(h.controls.hidden,true);
  h.quality.hidden=true;h.tick();assert.deepEqual(h.experience.snapshot().position,moving.position,'closing settings does not revive a stale held key');
  h.windowRef.emit('keydown',{code:'KeyW'});h.documentRef.hidden=true;h.documentRef.emit('visibilitychange');h.documentRef.hidden=false;h.tick();assert.deepEqual(h.experience.snapshot().position,moving.position);
});

test('the full physical checkout remains visible after portrait, landscape and extreme resizing',()=>{
  const h=setup(),o=h.world.objects,home=h.experience.snapshot().position;
  h.click(o.checkout);
  let viewport=null;
  h.world.setViewport=(width,height)=>{
    viewport=[width,height];
    h.world.checkoutSize.width=width/height>1.5?2.7:1.38;
    h.world.checkoutSize.height=width/height>1.5?1.2:1.62;
  };
  for(const [width,height] of [[320,568],[390,844],[844,390],[480,240],[800,600],[100,1000]]){
    h.host.width=width;h.host.height=height;h.experience.resize(width,height);
    for(let i=0;i<6;i++)h.tick();
    assert.deepEqual(viewport,[width,height]);
    const {checkoutPose:{target},checkoutSize:size,bounds}=h.world,camera=h.experience.camera;
    for(const dx of [-size.width/2,size.width/2])for(const dy of [-size.height/2,size.height/2]){
      const point=target.clone().add(new T.Vector3(dx,dy,0)).project(camera);
      assert(Math.abs(point.x)<.88&&Math.abs(point.y)<.84,`${width}×${height}: corner is contained`);
    }
    assert(camera.position.x>bounds.minX&&camera.position.x<bounds.maxX&&camera.position.z>bounds.minZ&&camera.position.z<bounds.maxZ);
    assert(camera.position.y<3.5);
  }
  h.windowRef.emit('keydown',{code:'Escape'});assert.deepEqual(h.experience.snapshot().position,home);assert.equal(h.experience.camera.fov,57);
});


test('desktop pointer lock rotates without a pressed button and releases for checkout and settings',()=>{
  const h=setup({desktop:true});
  h.experience.resumeMouseLook();
  assert.equal(h.host.attributes.get('data-shop-look'),'locked');
  h.documentRef.emit('mousemove',{movementX:80,movementY:45,buttons:0});
  assert.equal(h.experience.snapshot().yaw,-.32);
  assert.equal(h.experience.snapshot().pitch,-.18);
  h.documentRef.emit('mousemove',{movementX:-80,movementY:-45,buttons:0});
  h.host.emit('pointerdown',{pointerType:'mouse',clientX:4,clientY:4});
  h.host.emit('pointerup',{pointerType:'mouse',clientX:4,clientY:4});
  assert.equal(h.experience.snapshot().count,1,'click uses the crosshair while locked');
  h.quality.hidden=false;
  h.experience.setSettingsOpen(true);
  assert.equal(h.documentRef.pointerLockElement,null);
  h.documentRef.emit('mousemove',{movementX:200,movementY:0});
  assert.equal(h.experience.snapshot().yaw,0);
  h.quality.hidden=true;
  h.experience.setSettingsOpen(false);
  assert.equal(h.resumeButton.hidden,false);
  h.resumeButton.emit('click');
  assert.equal(h.documentRef.pointerLockElement,h.host);
  h.documentRef.exitPointerLock();
  h.click(h.world.objects.checkout);
  assert.equal(h.experience.snapshot().mode,'checkout');
  assert.equal(h.documentRef.pointerLockElement,null);
  h.experience.dispose();
});

test('the desktop fallback rotates with hover when pointer lock is unavailable',()=>{
  const h=setup({desktop:true});
  h.host.requestPointerLock=()=>{h.documentRef.emit('pointerlockerror');};
  h.experience.resumeMouseLook();
  assert.equal(h.host.attributes.get('data-shop-look'),'free');
  h.host.emit('pointermove',{pointerType:'mouse',clientX:200,clientY:200,buttons:0});
  h.host.emit('pointermove',{pointerType:'mouse',clientX:250,clientY:190,buttons:0});
  assert.equal(h.experience.snapshot().yaw,-.20);
  h.windowRef.emit('keydown',{code:'Escape'});
  assert.equal(h.host.attributes.get('data-shop-look'),'paused');
});

test('the street draws and updates only when the storefront can appear in frame',()=>{
  const h=setup({desktop:true});
  h.experience.setQuality('medium',null,false);
  h.tick();
  assert.equal(h.exterior.root.visible,false);
  assert.equal(h.exterior.frames,0);
  h.experience.resumeMouseLook();
  h.documentRef.emit('mousemove',{movementX:Math.PI/.004,movementY:0,buttons:0});
  h.tick();
  assert.equal(h.exterior.root.visible,true);
  assert.equal(h.exterior.frames,1);
  h.documentRef.emit('mousemove',{movementX:-Math.PI/.004,movementY:0,buttons:0});
  h.tick();
  assert.equal(h.exterior.root.visible,false);
  assert.equal(h.exterior.frames,1);
});
