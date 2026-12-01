import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {createShopScene} from '../games/coffee-ritual/shop-scene.js';
import {SHOP_PRODUCTS,quoteCart} from '../games/coffee-ritual/shop-catalog.js';
import {shopPanelDistance} from '../games/coffee-ritual/shop-experience.js';

const noop=()=>{};
const textDraws=[];
const context=new Proxy({
  measureText:text=>({width:String(text).length*16}),
  fillText:(...args)=>textDraws.push(Object.assign(args,{font:context.font})),
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop})
},{get:(object,key)=>key in object?object[key]:noop});
globalThis.document={createElement:()=>({width:0,height:0,getContext:()=>context})};

function allVisible(object){for(let o=object;o;o=o.parent)if(!o.visible)return false;return true;}
function reachable(shop,target,radius=.22){
  const step=.25,b=shop.bounds,valid=(x,z)=>x>=b.minX+radius&&x<=b.maxX-radius&&z>=b.minZ+radius&&z<=b.maxZ-radius&&!shop.colliders.some(c=>x>c.minX-radius&&x<c.maxX+radius&&z>c.minZ-radius&&z<c.maxZ+radius);
  const start=[Math.round(shop.spawn.x/step),Math.round(shop.spawn.z/step)],queue=[start],seen=new Set([start.join(',')]);
  for(let head=0;head<queue.length;head++){
    const [ix,iz]=queue[head],x=ix*step,z=iz*step;if(Math.hypot(x-target.x,z-target.z)<.36)return true;
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const next=[ix+dx,iz+dz],key=next.join(',');if(seen.has(key)||!valid(next[0]*step,next[1]*step))continue;seen.add(key);queue.push(next);
    }
  }
  return false;
}

test('the store encloses its walkable volume and all seven product aisles are reachable',()=>{
  const shop=createShopScene(T,{canvas:true});shop.root.updateMatrixWorld(true);
  assert.equal(shop.spawn.y,1.65);assert.equal(shop.yaw,0);
  assert.ok(shop.bounds.minX<0&&shop.bounds.maxX>0&&shop.bounds.minZ<0&&shop.bounds.maxZ>0);
  assert.equal(shop.basket.parent,null,'the basket is camera-local, not part of the world');
  const ceiling=shop.root.getObjectByName('shop-solid-ceiling');
  for(const x of [-5.5,0,5.5])for(const z of [-6,0,6]){
    const hits=new T.Raycaster(new T.Vector3(x,1.65,z),new T.Vector3(0,1,0)).intersectObject(ceiling);
    assert.ok(hits.length,`a solid ceiling exists above ${x},${z}`);assert.ok(hits[0].point.y>=3.49&&hits[0].point.y<=3.51);
  }
  const seen=new Set();
  for(const product of shop.interactiveRoots.filter(o=>o.userData.shopAction==='product'&&o.name.startsWith('shop-display-'))){
    if(seen.has(product.userData.sku))continue;seen.add(product.userData.sku);
    const front=new T.Vector3(0,0,1).applyQuaternion(product.getWorldQuaternion(new T.Quaternion()));
    const target=product.getWorldPosition(new T.Vector3()).addScaledVector(front,1.12);
    assert.ok(reachable(shop,target),`${product.userData.sku} has a navigable approach`);
  }
  assert.deepEqual([...seen].sort(),SHOP_PRODUCTS.map(p=>p.id).sort());
  assert.ok(reachable(shop,shop.checkoutPose.position),'checkout is connected to the entrance');
  assert.ok(reachable(shop,shop.exitPose.position),'exit is connected to the entrance');
  assert.ok(shop.colliders.every(c=>c.minX<c.maxX&&c.minZ<c.maxZ));
  shop.dispose();
});

test('printed shop text uses mipmaps and repeated shelf prices share a texture',()=>{
  textDraws.length=0;
  const shop=createShopScene(T),shelf=shop.root.getObjectByName('coffee-shelf');
  const prices=shelf.children.filter(object=>object.name==='price-beans-1000')
    .map(row=>row.children.find(object=>object.name.startsWith('shop-sign-')).material.map);
  assert.equal(prices.length,2);
  assert.equal(prices[0],prices[1]);
  const pack=shelf.getObjectByName('shop-display-beans-1000').children.find(object=>object.material.map);
  const basket=shop.basket.getObjectByName('basket-message-card');
  for(const map of [prices[0],pack.material.map,basket.material.map]){
    assert.equal(map.minFilter,T.LinearMipmapLinearFilter);
    assert.equal(map.generateMipmaps,true);
    assert.equal(map.userData.minimumAnisotropy,4);
  }
  assert.equal(pack.castShadow,false);
  assert.match(textDraws.find(([text])=>text==='КОФЕ').font,/^700 90px /);
  assert.match(textDraws.find(([text])=>text==='Корзина').font,/^700 50px /);
  assert.equal(shop.root.getObjectByName('shop-patterned-tile-inlay').material.map.generateMipmaps,false);
  shop.dispose();
});

test('shop fixtures meet at their edges, and the fruit labels remain in front',()=>{
  const shop=createShopScene(T);
  const isBoard=object=>object.isMesh&&object.geometry.type==='BoxGeometry';
  function assertBoardsFit(boards,name){
    const bounds=boards.map(board=>{
      const half=board.scale.clone().multiplyScalar(.5);
      return new T.Box3(board.position.clone().sub(half),board.position.clone().add(half));
    });
    const overlap=new T.Box3(),size=new T.Vector3();
    for(const [index,box] of bounds.entries())for(const other of bounds.slice(index+1)){
      overlap.copy(box).intersect(other).getSize(size);
      assert.ok(Math.min(size.x,size.y,size.z)<1e-6,`${name} has overlapping boards`);
    }
  }
  const cabinets=['pantry-shelf','coffee-shelf','bread-and-grocery-shelf','water-shelf'];
  for(const name of cabinets){
    const boards=shop.root.getObjectByName(name).children.filter(isBoard);
    assert.equal(boards.length,13);
    assertBoardsFit(boards,name);
  }
  const island=shop.root.getObjectByName('produce-island');
  const labels=island.children.filter(object=>object.name.startsWith('shop-sign-'));
  assert.equal(labels.length,6);
  for(const label of labels){
    const {x,z}=label.position;
    const boards=island.children.filter(board=>isBoard(board)&&board.position.y>.8&&
      Math.abs(board.position.x-x)<.49&&Math.abs(board.position.z-(z-.718))<.71);
    assert.equal(boards.length,5);
    assertBoardsFit(boards,label.name);
    assert.ok(boards.every(board=>z>board.position.z+board.scale.z/2));
  }
  const boardsFrom=(parent,include)=>parent.children.filter(board=>isBoard(board)&&include(board));
  for(const side of ['left','right']){
    const window=shop.root.getObjectByName(`shop-window-${side}`);
    const frame=boardsFrom(window,board=>board.material.name==='shop-smoked-oak');
    assert.equal(frame.length,4);
    assertBoardsFit(frame,window.name);
  }
  const door=shop.root.getObjectByName('shop-exit-door');
  const doorway=boardsFrom(door,board=>board.position.z===0);
  assert.equal(doorway.length,4);
  assertBoardsFit(doorway,door.name);
  const fridge=shop.root.getObjectByName('open-dairy-refrigerator');
  const fridgeShell=boardsFrom(fridge,board=>board.scale.x===5.4);
  assert.equal(fridgeShell.length,2);
  assertBoardsFit(fridgeShell,fridge.name);
  const edging=boardsFrom(shop.root,board=>board.material.name==='shop-brushed-bronze'&&board.position.y===.021);
  assert.equal(edging.length,4);
  assertBoardsFit(edging,'tile edging');
  const basket=shop.basket.getObjectByName('basket-frame');
  const rails=boardsFrom(basket,board=>board.scale.y===.026);
  assert.equal(rails.length,16);
  assertBoardsFit(rails,basket.name);

  const beanDisplays=shop.root.getObjectByName('coffee-shelf').children.filter(object=>object.name==='shop-display-beans-1000');
  assert.equal(beanDisplays.length,2);
  for(const display of beanDisplays){
    const pack=display.children.find(object=>object.material.name==='shop-coffee-kraft');
    const transforms=[new T.Matrix4(),new T.Matrix4()];
    pack.getMatrixAt(0,transforms[0]);pack.getMatrixAt(1,transforms[1]);
    assert.ok(transforms[1].elements[12]-transforms[0].elements[12]>transforms[0].elements[0]);
  }
  shop.dispose();
});

test('only stocked supplies and the physical checkout/door can be selected while browsing',()=>{
  const shop=createShopScene(T),allowed=new Set(SHOP_PRODUCTS.map(p=>p.id));
  const browse=shop.interactiveRoots.filter(o=>o.userData.shopScope==='browse');
  assert.ok(browse.some(o=>o.userData.shopAction==='checkout'));
  assert.ok(browse.some(o=>o.userData.shopAction==='exit'));
  for(const object of browse){
    assert.ok(['product','checkout','exit'].includes(object.userData.shopAction));
    if(object.userData.shopAction==='product')assert.ok(allowed.has(object.userData.sku));
    object.traverse(child=>assert.equal(child.userData.noBatch,true,'actions survive static batching'));
  }
  assert.equal(shop.root.getObjectByName('shop-entrance-instructions'),undefined);
  for(const name of ['produce-island','white-brick-column','pantry-shelf',
    'shop-plant-foliage','hanging-pothos','hanging-herbs-left','large-door-plant','checkout-herbs']){
    shop.root.getObjectByName(name).traverse(object=>assert.equal(object.userData.shopAction,undefined,`${name} remains decorative`));
  }
  assert.ok(shop.pickOccluders.length>20);
  assert.ok(shop.pickOccluders.every(o=>o.userData.shopOccluder&&o.userData.noBatch&&!o.material.transparent));
  for(const tag of browse.filter(o=>o.userData.shopAction==='product'&&o.isMesh)){
    const normal=new T.Vector3(0,0,1).applyQuaternion(tag.getWorldQuaternion(new T.Quaternion()));
    const target=tag.getWorldPosition(new T.Vector3()),origin=target.clone().addScaledVector(normal,.6);
    const obstacles=new T.Raycaster(origin,normal.clone().negate(),0,.59).intersectObjects(shop.pickOccluders,false);
    assert.equal(obstacles.length,0,`${tag.userData.sku} price tag sits in front of its shelf lip`);
  }
  const throughWall=new T.Raycaster(new T.Vector3(-5.7,1.5,-2.4),new T.Vector3(-1,0,0)).intersectObjects(shop.pickOccluders,false);
  assert.ok(throughWall.some(hit=>hit.distance<.4),'the store wall blocks a ray before outside objects');
  shop.dispose();
});

test('the 3D terminal shows every cart line, keeps actions within its bounds, and retires paid controls',()=>{
  const shop=createShopScene(T),cart=quoteCart(SHOP_PRODUCTS.map(p=>({id:p.id,quantity:2})));
  assert.equal(shop.checkoutPanel.visible,false);assert.equal(shop.exitPanel.visible,false);
  textDraws.length=0;
  shop.setCheckout({...cart,balance:10000});shop.showCheckout(true);
  assert.equal(shop.checkoutPanel.visible,true);
  assert.ok(shop.checkoutPanel.position.y-shop.checkoutSize.height/2>1.065,'the entire terminal stays above its oak counter');
  assert.equal(shop.checkoutPose.target.y,shop.checkoutPanel.position.y);
  assert.equal(shop.checkoutPose.position.y,shop.checkoutPanel.position.y);
  const remove=shop.interactiveRoots.filter(o=>o.userData.shopAction==='remove');
  assert.equal(remove.length,7);assert.ok(remove.every(allVisible));
  for(const button of shop.interactiveRoots.filter(o=>o.userData.shopScope==='checkout')){
    assert.ok(Math.abs(button.position.x)+button.scale.x/2<shop.checkoutSize.width/2);
    assert.ok(Math.abs(button.position.y)+button.scale.y/2<shop.checkoutSize.height/2);
    assert.equal(button.userData.noBatch,true);
  }
  for(const product of SHOP_PRODUCTS)assert.ok(textDraws.some(([text])=>String(text).includes(product.packLabel)||String(text).includes(product.price.toLocaleString('ru-RU'))));
  shop.setCheckout({...cart,balance:10000-cart.total,paid:true});
  assert.ok(remove.every(o=>!o.visible),'the paid receipt cannot remove already purchased stock');
  assert.equal(shop.interactiveRoots.find(o=>o.userData.shopAction==='pay').visible,false);
  textDraws.length=0;shop.setCheckout({...quoteCart([{id:'milk-250',quantity:1}]),balance:34.99,paid:false});
  assert.ok(textDraws.some(([text])=>text==='34,99 ₽'),'the displayed balance preserves kopecks');
  assert.equal(shop.interactiveRoots.find(o=>o.userData.shopAction==='pay').userData.disabled,true);
  shop.showExit(true,{unpaidCount:3});assert.equal(shop.checkoutPanel.visible,false);assert.equal(shop.exitPanel.visible,true);
  const yes=shop.interactiveRoots.find(o=>o.userData.shopAction==='exit-yes'),no=shop.interactiveRoots.find(o=>o.userData.shopAction==='exit-no');
  assert.ok(allVisible(yes)&&allVisible(no));assert.ok(textDraws.some(([text])=>String(text).includes('неоплаченных товаров: 3')));
  shop.showExit(false);assert.equal(shop.exitPanel.visible,false);shop.dispose();
});

test('basket and scene rendering have bounded reusable geometry and fixed update allocations',()=>{
  const shop=createShopScene(T,{canvas:true});
  const owned=new Set(),mats=new Set();let triangles=0,meshes=0;
  shop.root.traverse(o=>{if(o.isMesh){meshes++;owned.add(o.geometry);mats.add(o.material);triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);}});
  assert.ok(owned.size<=12);assert.ok(meshes<500,`${meshes} scene mesh objects`);assert.ok(triangles<75000,`${triangles} triangles including instanced stock`);
  const foliage=shop.root.getObjectByName('shop-plant-foliage');
  assert.equal(foliage.castShadow,false);
  assert.equal(foliage.material.vertexColors,true);
  assert.ok(foliage.geometry.index.count/3<=2600,'the four plants share one bounded foliage mesh');
  const potBounds=new T.Box3().setFromObject(shop.root.getObjectByName('checkout-herbs'));
  const topBounds=new T.Box3().setFromObject(shop.root.getObjectByName('shop-checkout-countertop'));
  assert.ok(Math.abs(potBounds.min.y-topBounds.max.y)<1e-6,'the planter rests on the counter');
  assert.ok(potBounds.min.x>=topBounds.min.x&&potBounds.max.x<=topBounds.max.x);
  assert.ok(potBounds.min.z>=topBounds.min.z&&potBounds.max.z<=topBounds.max.z);
  assert.equal(shop.stats.basketSlots,12);
  assert.equal(shop.root.renderOrder,0);assert.equal(shop.basket.renderOrder,20);
  assert.equal(shop.checkoutPanel.renderOrder,5);
  for(const name of ['shop-wood-floor','shop-solid-ceiling','shop-patterned-tile-inlay'])assert.ok(shop.root.getObjectByName(name).renderOrder<0,'only the enclosing shell occupies a Canvas back layer');
  assert.ok(shop.interactiveRoots.every(o=>o.renderOrder===0),'interactive objects retain normal depth sorting');
  shop.setBasket([{id:'water-5000',count:400}]);assert.equal(shop.basket.userData.itemCount,400);assert.equal(shop.basket.userData.visibleItems,12);
  const pool=shop.basket.getObjectByName('basket-products'),size=()=>{let n=0;pool.traverse(()=>n++);return n;};
  const before=size(),stats=shop.stats;
  for(let frame=0;frame<80;frame++){shop.update(1/60,frame/60);shop.setBasket([{id:'water-5000',count:400}]);}
  assert.equal(size(),before);assert.deepEqual(shop.stats,stats);
  shop.setBasket([]);assert.equal(shop.basket.userData.visibleItems,0);assert.ok(pool.children.every(slot=>!slot.visible));
  shop.setBasket([{id:'water-5000',count:400}]);assert.equal(size(),before,'returning to a previous basket reuses its pool');
  textDraws.length=0;shop.setMessage('Товар в корзине. Когда закончите, подойдите к кассе и оплатите покупки.');
  assert.ok(textDraws.length<=2);assert.ok(textDraws.every(args=>args.length===3),'text is wrapped, never squeezed horizontally');
  let foreignDisposed=0;const foreign=new T.Texture();foreign.addEventListener('dispose',()=>foreignDisposed++);
  [...mats][0].normalMap=foreign;
  let disposedGeometry=0;for(const geometry of owned)geometry.addEventListener('dispose',()=>disposedGeometry++);
  shop.dispose();shop.dispose();assert.equal(disposedGeometry,owned.size);assert.equal(foreignDisposed,0,'surface maps are owned by the shared material library');
  foreign.dispose();
});

test('Ultra fruit preserves its surface and switches detail only after the full shadow bake',()=>{
  const shop=createShopScene(T),camera=new T.PerspectiveCamera(57,1280/720,.06,55);
  const shadow=shop.root.children.find(object=>object.isDirectionalLight).shadow;
  camera.position.copy(shop.spawn);camera.lookAt(0,shop.spawn.y,0);camera.updateMatrixWorld(true);
  shop.setQuality('ultra');
  const batches=shop.root.children.filter(object=>object.isInstancedMesh&&object.material.userData.surface==='produce');
  assert.equal(batches.reduce((sum,batch)=>sum+batch.count,0),210);
  const full=batches.map(batch=>batch.geometry),materials=batches.map(batch=>batch.material);
  for(const geometry of new Set(full)){
    const original=new T.LatheGeometry(geometry.parameters.points,14);
    assert.equal(original.index.count/3,336);
    assert.equal(geometry.index.count/3,322);
    for(const attribute of ['position','normal','uv'])assert.deepEqual(geometry.attributes[attribute].array,original.attributes[attribute].array);
    original.dispose();
  }
  shop.update(1/60,0,camera,720);
  assert.deepEqual(batches.map(batch=>batch.geometry),full);

  shadow.needsUpdate=false;
  shop.update(1/60,1,camera,720);
  const far=batches.map(batch=>batch.geometry);
  assert.ok(far.every(geometry=>geometry.index.count/3===228));
  assert.deepEqual(batches.map(batch=>batch.material),materials);

  camera.position.set(.2,1.65,.32);camera.lookAt(.15,1.13,-1.3);camera.updateMatrixWorld(true);
  shop.update(1/60,2,camera,720);
  assert.deepEqual(batches.map(batch=>batch.geometry),full);
  assert.deepEqual(batches.map(batch=>batch.material),materials);
  shop.setQuality('high');
  assert.ok(batches.every(batch=>batch.geometry.isBufferGeometry&&batch.geometry.type==='SphereGeometry'));
  shop.dispose();
});

test('the physical basket message card clears bars and stays in narrow, wide and short views',()=>{
  const shop=createShopScene(T,{canvas:true}),card=shop.basket.getObjectByName('basket-message-card');
  assert.ok(card.position.y-card.scale.y/2>.34,'the card is mounted above the front rim');
  assert.ok(card.position.z>.29,'the text lies outside every front basket bar');
  assert.ok(card.renderOrder>shop.basket.renderOrder,'Canvas draws the physical card after its wire basket');
  const camera=new T.PerspectiveCamera(57,1,.06,55);camera.add(shop.basket);
  for(const aspect of [.2,.40,.485,1,1.34,1.35,1.6,2.7]){
    const narrow=aspect<1.35;camera.aspect=aspect;camera.updateProjectionMatrix();
    shop.basket.position.set(narrow?0:.26,narrow?-.40:-.44,-.78);shop.basket.scale.setScalar(.55*(narrow?.65*Math.min(1,aspect/.4):1));
    camera.updateMatrixWorld(true);
    for(const x of [-.5,.5])for(const y of [-.5,.5]){
      const point=new T.Vector3(x,y,0).applyMatrix4(card.matrixWorld).project(camera);
      assert.ok(Math.abs(point.x)<.94&&Math.abs(point.y)<.94,`message corner stays on screen at aspect ${aspect}: ${point.x},${point.y}`);
    }
  }
  shop.dispose();
});

test('responsive checkout keeps seven readable rows and large pay/back targets without rebuilding controls',()=>{
  const shop=createShopScene(T,{canvas:true}),cart=quoteCart(SHOP_PRODUCTS.map(p=>({id:p.id,quantity:1})));
  const controls=shop.interactiveRoots.filter(o=>o.userData.shopScope==='checkout'),children=[...shop.checkoutPanel.children],stats=shop.stats;
  const screen=shop.root.getObjectByName('checkout-receipt-face'),camera=new T.PerspectiveCamera(57,1,.06,55),maps=new Set();
  shop.showCheckout(true);
  const cases=[[320,568,'portrait',15,12.5],[390,844,'portrait',18,15],[480,240,'wide',11.5,11.5],[844,390,'wide',19,19],[1024,768,'portrait',22,18],[320,568,'portrait',15,12.5]];
  for(const [index,[width,height,kind,minMain,minDetail]] of cases.entries()){
    shop.setViewport(width,height);textDraws.length=0;shop.setCheckout({...cart,balance:10000+index});
    assert.equal(shop.checkoutLayout.kind,kind);assert.equal(shop.checkoutLayout.rows.length,7);
    assert.equal(shop.checkoutPanel.visible,true);assert.ok(shop.checkoutPanel.position.y-shop.checkoutSize.height/2>1.10);
    assert.ok(shop.checkoutPanel.position.y+shop.checkoutSize.height/2<3.3,'the taller portrait screen fits below the ceiling');
    camera.aspect=width/height;camera.updateProjectionMatrix();
    const normal=shop.checkoutPose.position.clone().sub(shop.checkoutPose.target).normalize();
    camera.position.copy(shop.checkoutPose.target).addScaledVector(normal,shopPanelDistance(shop.checkoutSize,camera.aspect,57));
    camera.lookAt(shop.checkoutPose.target);camera.updateMatrixWorld(true);shop.root.updateMatrixWorld(true);
    const bottom=new T.Vector3(0,-.5,0).applyMatrix4(screen.matrixWorld).project(camera),top=new T.Vector3(0,.5,0).applyMatrix4(screen.matrixWorld).project(camera);
    const pixelScale=Math.abs(top.y-bottom.y)*height/2/screen.material.map.image.height;maps.add(screen.material.map);
    assert.ok(44*pixelScale>=minMain,`${width}×${height} product text is ${44*pixelScale}px`);
    assert.ok(shop.checkoutLayout.detailFont*pixelScale>=minDetail,`${width}×${height} price text is ${shop.checkoutLayout.detailFont*pixelScale}px`);
    for(const row of shop.checkoutLayout.rows){
      for(const x of [row.x,row.x+row.width])for(const y of [row.y-row.height/2,row.y+row.height/2]){
        const point=new T.Vector3((x/shop.checkoutLayout.width-.5)*shop.checkoutSize.width,(.5-y/shop.checkoutLayout.height)*shop.checkoutSize.height,.01).applyMatrix4(shop.checkoutPanel.matrixWorld).project(camera);
        assert.ok(Math.abs(point.x)<.91&&Math.abs(point.y)<.87,`${row.sku} stays fully on screen at ${width}×${height}`);
      }
      const product=SHOP_PRODUCTS.find(p=>p.id===row.sku),title=row.sku.startsWith('beans')?'Кофе':row.sku.startsWith('water')?'Вода':'Молоко';
      const label=textDraws.find(([text])=>text===`${title} · ${product.packLabel}`);
      assert.ok(label,`all seven labels are drawn: ${row.sku}`);assert.match(label.font,/44px/);
    }
    for(const type of ['pay','close-checkout']){
      const button=controls.find(o=>o.userData.shopAction===type),r=shop.checkoutLayout[type==='pay'?'pay':'back'];
      assert.ok(r.height*pixelScale>=40,`${type} target is at least 40 CSS pixels tall at ${width}×${height}`);
      assert.ok(Math.abs(button.position.x)+button.scale.x/2<shop.checkoutSize.width/2);
      assert.ok(Math.abs(button.position.y)+button.scale.y/2<shop.checkoutSize.height/2);
    }
    assert.ok(textDraws.every(args=>args.length===3),'receipt text never uses horizontal maxWidth compression');
    assert.ok(textDraws.some(([text])=>text==='7 товаров'),'resize preserves the current cart');
    assert.deepEqual(shop.checkoutPanel.children,children);assert.deepEqual(shop.interactiveRoots.filter(o=>o.userData.shopScope==='checkout'),controls);
    assert.deepEqual(shop.stats,stats);shop.checkoutPanel.traverse(o=>assert.equal(o.userData.noBatch,true));
  }
  assert.equal(maps.size,2,'both orientation textures are preallocated and reused');shop.dispose();
});


test('both storefront windows are glazed openings and physical signs use square pixels',()=>{
  const shop=createShopScene(T),ray=new T.Raycaster();
  for(const name of ['shop-window-left','shop-window-right']){
    const frame=shop.root.getObjectByName(name),pane=frame.getObjectByName('shop-window-pane');
    assert.ok(pane.material.transparent);assert.equal(pane.castShadow,false);
    const front=new T.Vector3(frame.position.x+.4,frame.position.y,6.49);
    ray.set(front,new T.Vector3(0,0,1));
    assert.ok(ray.intersectObject(pane).length>0);
    assert.equal(ray.intersectObjects(shop.pickOccluders).length,0,'the wall leaves the sightline open');
  }
  for(const signName of ['ВОДА  ·  БАКАЛЕЯ  ·  СВЕЖИЙ ХЛЕБ','БЕРЕЖНО','ЛИСТ','ВЫХОД']){
    const face=shop.root.getObjectByName('shop-sign-'+signName),image=face.material.map.image;
    assert.ok(Math.abs(image.height-(image.width/face.scale.x*face.scale.y))<2);
  }
  shop.dispose();
});
