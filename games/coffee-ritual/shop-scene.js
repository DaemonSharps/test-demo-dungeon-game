/* A small walkable grocery. All shopping controls belong to physical objects;
   the terminal and door confirmations are textures in the same 3D world. */
import {SHOP_PRODUCTS, productById} from './shop-catalog.js?v=20261129-shop';
import {createCafePlantGeometry} from './cafe-plants.js?v=20261130-shop-plants';

const TAU=Math.PI*2;
const FRUIT_DETAIL_FAR=40,FRUIT_DETAIL_NEAR=46; // Projected diameter in CSS pixels.
const rubles=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
const money=value=>`${rubles.format(Number(value)||0)} ₽`;
function itemNoun(count){
  const lastTwo=Math.abs(Math.floor(count))%100,last=lastTwo%10;
  return lastTwo>=11&&lastTwo<=14?'товаров':last===1?'товар':last>=2&&last<=4?'товара':'товаров';
}
function fruitGeometry(T,kind,latitudeSegments,radialSegments){
  const latitude=Array.from({length:latitudeSegments+1},(_,i)=>{
    const t=i*Math.PI/latitudeSegments;
    const radius=Math.sin(t)*(1+(kind===0?.15*Math.cos(2*t):0));
    const y=-Math.cos(t)+(kind===0?.18*Math.cos(t)*Math.exp(-5*radius):0);
    return new T.Vector2(radius,y);
  });
  const geometry=new T.LatheGeometry(latitude,radialSegments);
  const {position}=geometry.attributes,index=geometry.index.array,indices=[];
  const origin=new T.Vector3(),edge=new T.Vector3(),otherEdge=new T.Vector3();
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2];
    origin.fromBufferAttribute(position,a);
    edge.fromBufferAttribute(position,b).sub(origin);
    otherEdge.fromBufferAttribute(position,c).sub(origin);
    if(edge.cross(otherEdge).lengthSq()>0)indices.push(a,b,c);
  }
  // Keep the original attributes, including the lathe's normals at the poles.
  geometry.setIndex(indices);
  return geometry;
}
const SKU_IDS=SHOP_PRODUCTS.map(product=>product.id);
const SHORT_NAMES={
  'water-5000':['Вода','5 л'],
  'milk-250':['Молоко','250 мл'],'milk-500':['Молоко','500 мл'],'milk-1000':['Молоко','1 л'],
  'beans-250':['Кофейные зёрна','250 г'],'beans-500':['Кофейные зёрна','500 г'],'beans-1000':['Кофейные зёрна','1 кг']
};

export function createShopScene(T,{canvas=false}={}){
  const root=new T.Group();root.name='grocery-store';
  const geometries=new Set(),materials=new Set(),textures=new Set();
  const interactiveRoots=[],pickOccluders=[],colliders=[],pools=new Map(),dummy=new T.Object3D();
  const ownedGeometry=value=>(geometries.add(value),value);
  const boxGeometry=ownedGeometry(new T.BoxGeometry(1,1,1));
  const planeGeometry=ownedGeometry(new T.PlaneGeometry(1,1));
  const cylinderGeometry=ownedGeometry(new T.CylinderGeometry(1,1,1,16));
  const stemGeometry=ownedGeometry(new T.CylinderGeometry(1,1,1,5));
  const sphereGeometry=ownedGeometry(new T.SphereGeometry(1,12,8));
  const produceGeometry=ownedGeometry(new T.SphereGeometry(1,8,6));
  const bowlGeometry=ownedGeometry(new T.CylinderGeometry(1,.75,1,16));
  const archGeometry=ownedGeometry(new T.TorusGeometry(1,.07,6,24,Math.PI));
  let disposed=false,checkoutOpen=false,exitOpen=false,message='',previousCheckout='',previousBasket='';
  let checkoutState={lines:[],total:0,count:0,balance:0,message:'',paid:false};
  const m=(name,color,surface='plastic',extra={})=>{
    const material=new T.MeshPhysicalMaterial({color,roughness:.7,...extra});
    material.name=`shop-${name}`;material.userData.surface=surface;materials.add(material);return material;
  };
  const basic=(name,extra={})=>{
    const material=new T.MeshBasicMaterial({color:'#ffffff',...extra});material.name=`shop-${name}`;materials.add(material);return material;
  };
  const oak=m('natural-oak','#b48c64','wood');
  const oakLight=m('light-oak','#c8a57c','wood');
  const oakDark=m('smoked-oak','#75533d','wood');
  const cream=m('warm-plaster','#eee9dd','plaster');
  const brick=m('white-brick','#e6e4dd','plaster');
  const joint=m('brick-mortar','#c7c7bf','stone');
  const charcoal=m('iron','#303c36','darkMetal',{metalness:.5,roughness:.4});
  const brass=m('brushed-bronze','#ae8051','brass',{metalness:.72,roughness:.26});
  const green=m('forest-green','#315746','paint');
  const sage=m('sage-green','#81947b','paint');
  const ivory=m('ivory','#f3eddd','plastic');
  const waterBody=m('water-bottle','#b9d5d4','plastic',{roughness:.22,metalness:.03});
  const waterCap=m('water-cap','#496a77','plastic');
  const milkBody=m('milk-bottle','#f4efe4','plastic',{roughness:.3});
  const milkCap=m('milk-cap','#75917a','plastic');
  const paper=m('coffee-kraft','#b48b5b','paper');
  const paperDark=m('coffee-fold','#947049','paper');
  const terracotta=m('terracotta','#a6765e','ceramic');
  const soil=m('soil','#423d31','soil');
  const leaf=m('leaves','#426846','leaf');
  const foliage=new T.MeshStandardMaterial({color:'#ffffff',roughness:.68,side:T.DoubleSide,vertexColors:true});
  foliage.name='shop-plant-leaves';foliage.userData.surface='leaf';foliage.userData.preserveAlbedo=true;
  materials.add(foliage);
  const red=m('red-apple','#b74435','enamel');
  const appleGreen=m('green-apple','#87a346','enamel');
  const yellow=m('citrus','#e3b74b','enamel');
  const orange=m('orange','#d48235','enamel');
  const aubergine=m('aubergine','#4e3e51','enamel');
  const bread=m('bread','#bf965c','paper');
  const darkBread=m('bread-crust','#9b7048','paper');
  const egg=m('eggs','#e4d7bc','ceramic');
  const jarGlass=m('jar','#947a45','ceramic',{roughness:.3});
  const tomato=m('tomato-jar','#8d3f2d','plastic');
  const yellowLabel=m('yellow-label','#e4c77d','paper');
  const roseLabel=m('rose-label','#bc8e87','paper');
  const glow=basic('warm-bulb',{color:'#fff0cb'});
  const shadow=m('refrigerator-interior','#bdcac1','steel',{roughness:.38,metalness:.12});
  const glass=m('fridge-glass','#c6ddd3','glass',{transparent:true,opacity:canvas?.12:.14,depthWrite:false,roughness:.13,metalness:.12,side:T.DoubleSide});
  const counterStone=m('stone-worktop','#d9ccba','stone',{roughness:.35});
  const oakFloor=oakLight.clone();
  oakFloor.name='shop-oak-plank-floor';materials.add(oakFloor);
  Object.assign(oakFloor.userData,{photoFinish:'floorOak',ultraColor:'#c4a07a'});
  for(const material of [oak,oakLight,oakDark])material.userData.photoFinish='wood';
  for(const material of [cream,brick])material.userData.photoFinish='plaster';
  Object.assign(counterStone.userData,{photoFinish:'worktop',screenReflection:true,screenContact:true});
  Object.assign(shadow.userData,{photoFinish:'satin',screenReflection:true,ultraBrushing:.51,ultraMetalness:.68});
  for(const material of [brass,waterBody,glass,jarGlass])material.userData.screenReflection=true;
  const hitMaterial=basic('invisible-controls',{transparent:true,opacity:0,depthWrite:false,colorWrite:false});

  function mesh(geometry,material,parent,x=0,y=0,z=0,sx=1,sy=1,sz=1){
    const object=new T.Mesh(geometry,material);object.position.set(x,y,z);object.scale.set(sx,sy,sz);
    object.castShadow=true;object.receiveShadow=true;parent.add(object);return object;
  }
  const box=(parent,material,x,y,z,sx,sy,sz)=>mesh(boxGeometry,material,parent,x,y,z,sx,sy,sz);
  function shellBox(material,x,y,z,sx,sy,sz){
    const object=box(root,material,x,y,z,sx,sy,sz);object.userData.shopShell=true;
    // A software painter cannot depth-test huge room triangles against nearby
    // small objects. Only the enclosing room shell belongs to this back layer.
    if(canvas)object.renderOrder=-1000;return object;
  }
  const cylinder=(parent,material,x,y,z,radius,height)=>mesh(cylinderGeometry,material,parent,x,y,z,radius,height,radius);
  function group(name,x=0,y=0,z=0,rotation=0,parent=root){
    const object=new T.Group();object.name=name;object.position.set(x,y,z);object.rotation.y=rotation;parent.add(object);return object;
  }
  function texture(name,width,height,paint){
    const image=document.createElement('canvas');image.width=width;image.height=height;
    const context=image.getContext('2d');if(!context)throw new Error('The shop requires a 2D canvas context');
    if(paint)paint(context,width,height);
    const map=new T.CanvasTexture(image);map.name=`shop-${name}`;map.colorSpace=T.SRGBColorSpace;
    map.minFilter=T.LinearFilter;map.magFilter=T.LinearFilter;map.generateMipmaps=false;textures.add(map);
    return {map,context,image};
  }
  function flat(parent,map,width,height,x=0,y=0,z=0,extra={}){
    const face=mesh(planeGeometry,basic('printed-face',{map,...extra}),parent,x,y,z,width,height,1);
    face.castShadow=false;face.receiveShadow=false;return face;
  }
  function sign(parent,text,subtitle,width,height,x,y,z,{background='#e9e2d2',color='#355340',border=false}={}){
    const longest=Math.max(width,height);
    const density=Math.min(1536/longest,Math.max(360,448/longest));
    const draw=texture('sign-'+text,Math.round(width*density),Math.round(height*density),(c,w,h)=>{
      c.fillStyle=background;c.fillRect(0,0,w,h);
      const inset=Math.min(w,h)*.08;
      if(border){
        c.strokeStyle=color;c.lineWidth=Math.max(1,inset*.13);
        c.strokeRect(inset,inset,w-2*inset,h-2*inset);
      }
      c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
      function line(value,position,nominal,weight){
        c.font=`${weight} ${nominal}px Arial, sans-serif`;
        const ratio=(w-4*inset)/Math.max(1,c.measureText(value).width);
        c.font=`${weight} ${Math.min(1,ratio)*nominal}px Arial, sans-serif`;
        c.fillText(value,w/2,h*position);
      }
      line(text,subtitle?.34:.51,h*(subtitle?.44:.59),600);
      if(subtitle)line(subtitle,.73,h*.23,400);
    });
    draw.map.minFilter=T.LinearMipmapLinearFilter;
    draw.map.generateMipmaps=true;
    const face=flat(parent,draw.map,width,height,x,y,z);
    face.name='shop-sign-'+text;
    return face;
  }
  function action(object,type,sku,scope='browse'){
    object.userData.shopAction=type;object.userData.shopScope=scope;if(sku)object.userData.sku=sku;
    object.userData.noBatch=true;object.traverse(child=>child.userData.noBatch=true);interactiveRoots.push(object);return object;
  }
  function collider(minX,maxX,minZ,maxZ,name){colliders.push({minX,maxX,minZ,maxZ,name});}
  function instance(geometry,material,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
    const key=`${geometry.id}:${material.id}`;let pool=pools.get(key);
    if(!pool){pool={geometry,material,matrices:[]};pools.set(key,pool);}
    dummy.position.set(x,y,z);dummy.rotation.set(rx,ry,rz);dummy.scale.set(sx,sy,sz);dummy.updateMatrix();pool.matrices.push(dummy.matrix.clone());
  }
  function segment(parent,material,start,end,radius=.012){
    const a=new T.Vector3(...start),b=new T.Vector3(...end),center=a.clone().add(b).multiplyScalar(.5);
    const object=mesh(stemGeometry,material,parent,center.x,center.y,center.z,radius,a.distanceTo(b),radius);
    object.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize());return object;
  }

  // Closed shell: low eye height and colliders prevent seeing through the roof.
  const floor=shellBox(oakLight,0,-.09,0,12,.18,14);floor.name='shop-wood-floor';
  const ceiling=shellBox(cream,0,3.58,0,12.2,.16,14.2);ceiling.name='shop-solid-ceiling';
  shellBox(cream,-6.08,1.75,0,.16,3.5,14.2);
  shellBox(cream,6.08,1.75,0,.16,3.5,14.2);
  shellBox(oakDark,0,1.75,-7.08,12,3.5,.16);
  const storefrontGlass=m('storefront-glass','#e8efed','glass',{
    transparent:true,opacity:canvas?.08:.12,depthWrite:false,roughness:.17,side:T.DoubleSide
  });
  if(!canvas)storefrontGlass.userData.screenReflection=true;
  const storefrontZ=7.08,storefrontDepth=.16;
  const storefrontBounds=new T.Box3(new T.Vector3(-6,0,storefrontZ-storefrontDepth/2),
    new T.Vector3(6,3.5,storefrontZ+storefrontDepth/2));
  const windowWidth=2.44,sill=.80,head=2.68;
  function storefrontSpan(minX,maxX,center,label){
    const left=center-windowWidth/2,right=center+windowWidth/2;
    function wall(x0,x1,y0,y1){
      shellBox(cream,(x0+x1)/2,(y0+y1)/2,storefrontZ,x1-x0,y1-y0,storefrontDepth).name='shop-storefront-wall';
    }
    wall(minX,left,0,3.5);wall(right,maxX,0,3.5);
    wall(left,right,0,sill);wall(left,right,head,3.5);
    const height=head-sill,frame=group('shop-window-'+label,center,(head+sill)/2,7.035,Math.PI);
    const frameWidth=.12;
    for(const x of [-windowWidth/2,windowWidth/2])box(frame,oakDark,x,0,0,frameWidth,height+frameWidth,.16);
    for(const y of [-height/2,height/2])box(frame,oakDark,0,y,0,windowWidth-frameWidth,frameWidth,.16);
    box(frame,charcoal,0,0,.023,.052,height,.085);
    box(frame,oakLight,0,-height/2,.085,windowWidth+.19,.075,.30);
    const pane=mesh(planeGeometry,storefrontGlass,frame,0,0,0,windowWidth,height,1);
    pane.name='shop-window-pane';pane.castShadow=false;pane.receiveShadow=false;
  }
  storefrontSpan(-6,-1.10,-4.10,'left');
  storefrontSpan(1.10,6,3.93,'right');
  shellBox(cream,0,3.12,storefrontZ,2.2,.76,storefrontDepth);
  // Fine joints establish the scale of the timber floor without a large atlas.
  for(let x=-5.75;x<6;x+=.5)instance(boxGeometry,oakDark,x,.008,0,.008,.006,14);
  for(let row=0;row<24;row++)for(let z=-5.9+(row%3)*.7;z<7;z+=2.1){
    const x=-5.75+row*.5;instance(boxGeometry,oakDark,x,.009,z,.49,.005,.008);
  }
  const tileMap=texture('encaustic-floor',768,1024,(c,w,h)=>{
    c.fillStyle='#e6e2d5';c.fillRect(0,0,w,h);const size=96;
    for(let y=0;y<h;y+=size)for(let x=0;x<w;x+=size){
      c.strokeStyle='#aaa99c';c.lineWidth=2;c.strokeRect(x+1,y+1,size-2,size-2);
      c.save();c.translate(x+size/2,y+size/2);c.rotate(Math.PI/4);
      c.strokeStyle='#929d94';c.lineWidth=6;c.strokeRect(-25,-25,50,50);
      c.fillStyle='#f7f2e5';c.fillRect(-18,-18,36,36);c.fillStyle='#788d7c';c.fillRect(-6,-6,12,12);
      c.restore();
      for(const [dx,dy] of [[9,9],[87,9],[9,87],[87,87]]){c.fillStyle='#b1b4a3';c.beginPath();c.arc(x+dx,y+dy,5,0,TAU);c.fill();}
    }
  });
  const tile=flat(root,tileMap.map,4.05,10.45,0,.018,-1.25);tile.rotation.x=-Math.PI/2;tile.name='shop-patterned-tile-inlay';
  if(canvas)tile.renderOrder=-998;
  const tilePaint=tile.material;
  const tileEdgeWidth=.025,tileEdgeX=2.055,tileEdgeHalfDepth=5.24;
  for(const x of [-tileEdgeX,tileEdgeX])box(root,brass,x,.021,-1.25,tileEdgeWidth,.008,2*tileEdgeHalfDepth+tileEdgeWidth);
  for(const z of [-1.25-tileEdgeHalfDepth,-1.25+tileEdgeHalfDepth]){
    box(root,brass,0,.021,z,2*tileEdgeX-tileEdgeWidth,.008,tileEdgeWidth);
  }
  for(let x=-5.8;x<=5.8;x+=.32)instance(boxGeometry,x%1>.5?oakLight:cream,x,3.47,0,.23,.07,13.95);
  for(const x of [-4.4,0,4.4])box(root,charcoal,x,3.38,0,.045,.07,12.6);
  for(const x of [-5.95,5.95])box(root,oakDark,x,.12,0,.06,.24,13.9);

  // Oak fascia and editorial department labels echo the compact neighbourhood shop.
  const rearFascia=group('rear-department-fascia',0,0,-6.94);
  box(rearFascia,oak,0,2.87,0,11.9,.57,.12);
  sign(rearFascia,'ВОДА  ·  БАКАЛЕЯ  ·  СВЕЖИЙ ХЛЕБ','',10.6,.36,0,2.9,.068,{background:'#b48c64',color:'#f1dfb4'});
  const leftFascia=group('coffee-department-fascia',-5.93,0,-2.3,Math.PI/2);
  box(leftFascia,oak,0,2.78,0,8.4,.54,.10);
  sign(leftFascia,'КОФЕ  И  ПОЛЕЗНЫЕ МЕЛОЧИ','',7.8,.34,0,2.81,.06,{background:'#b48c64',color:'#f1dfb4'});
  const rightFascia=group('milk-department-fascia',5.94,0,-1.8,-Math.PI/2);
  box(rightFascia,oak,0,2.84,0,8.1,.54,.10);
  sign(rightFascia,'МОЛОКО  ·  ФЕРМЕРСКИЕ ПРОДУКТЫ','',7.5,.34,0,2.86,.061,{background:'#b48c64',color:'#f1dfb4'});

  // Decorative shelf products are fixed instanced pools and have no actions.
  function wallShelf(name,x,z,width,rotation=0){
    const shelf=group(name,x,0,z,rotation);
    const back=-.355,front=.45,sideThickness=.09,backThickness=.13,lipThickness=.04;
    const innerWidth=width-2*sideThickness,shelfBack=back+backThickness,shelfFront=front-lipThickness;
    // The side panels own the exterior faces. The back and the shelves fit between them.
    box(shelf,oakDark,0,1.2,back+backThickness/2,innerWidth,2.4,backThickness);
    for(const side of [-1,1]){
      box(shelf,oak,side*(width-sideThickness)/2,1.2,(back+front)/2,sideThickness,2.4,front-back);
    }
    for(const y of [.13,.68,1.22,1.76,2.3]){
      box(shelf,oakLight,0,y,(shelfBack+shelfFront)/2,innerWidth,.07,shelfFront-shelfBack);
      box(shelf,oak,0,y+.015,front-lipThickness/2,innerWidth,.105,lipThickness);
    }
    return shelf;
  }
  const coffeeShelf=wallShelf('coffee-shelf',-5.49,-2.4,3.8,Math.PI/2);
  collider(-5.97,-4.97,-4.34,-.46,'coffee shelves');
  const pantryShelf=wallShelf('pantry-shelf',-5.49,1.85,3.25,Math.PI/2);
  collider(-5.97,-4.97,.19,3.52,'pantry shelves');
  const waterShelf=wallShelf('water-shelf',-3.1,-6.52,3.45);
  collider(-4.88,-1.32,-6.98,-6.02,'water shelves');
  const breadShelf=wallShelf('bread-and-grocery-shelf',1.28,-6.52,4.8);
  collider(-1.17,3.73,-6.98,-6.02,'bakery shelves');
  root.updateMatrixWorld(true);
  const local=new T.Vector3();
  function decorativeItem(shelf,x,y,z,kind,index){
    local.set(x,y,z).applyMatrix4(shelf.matrixWorld);const [wx,wy,wz]=local.toArray();
    if(kind==='jar'){
      instance(cylinderGeometry,index%2?tomato:jarGlass,wx,wy+.13,wz,.095,.26,.095);
      instance(cylinderGeometry,brass,wx,wy+.265,wz,.099,.035,.099);
      instance(cylinderGeometry,index%3?ivory:yellowLabel,wx,wy+.13,wz,.097,.095,.097);
    }else if(kind==='bread'){
      instance(produceGeometry,index%2?bread:darkBread,wx,wy+.10,wz,.24,.11,.15,0,shelf.rotation.y,0);
      for(let cut=0;cut<3;cut++)instance(boxGeometry,ivory,wx+(cut-1)*.10,wy+.19,wz,.045,.012,.16,0,.25,0);
    }else if(kind==='eggs'){
      instance(boxGeometry,paper,wx,wy+.04,wz,.4,.08,.28);
      for(let e=0;e<6;e++)instance(produceGeometry,egg,wx+(e%3-1)*.105,wy+.11,wz+(e<3?-.06:.06),.045,.065,.045);
    }else{
      instance(boxGeometry,[sage,roseLabel,yellowLabel,ivory][index%4],wx,wy+.16,wz,.15,.32,.13,0,shelf.rotation.y,0);
      instance(boxGeometry,ivory,wx,wy+.17,wz,.153,.08,.133,0,shelf.rotation.y,0);
    }
  }
  for(let row=0;row<4;row++)for(let i=0;i<12;i++)decorativeItem(pantryShelf,-1.42+i*.255,.18+row*.54,.10,row<2?'jar':'box',i+row);
  for(let row=0;row<4;row++)for(let i=0;i<10;i++)decorativeItem(breadShelf,-2.12+i*.46,.18+row*.54,.13,row===0?'eggs':row===1?'bread':row===2?'jar':'box',i+row);

  // Products use a handful of shared geometries. Printed front labels are planes,
  // which also retain legibility in the software renderer.
  const productTemplates=new Map(),labelMaps=new Map();
  function packLabel(sku){
    if(labelMaps.has(sku))return labelMaps.get(sku);
    const [title,pack]=SHORT_NAMES[sku],isCoffee=sku.startsWith('beans'),isWater=sku.startsWith('water');
    const palette=isCoffee?'#375846':isWater?'#4d7480':'#76917b';
    const t=texture(sku+'-label',384,448,(c,w,h)=>{
      c.fillStyle=isCoffee?'#f3e9d4':'#f3f1e7';c.fillRect(0,0,w,h);
      c.fillStyle=palette;c.fillRect(0,0,w,90);c.fillStyle='#fff8e9';c.textAlign='center';c.textBaseline='middle';c.font='600 44px Georgia, serif';c.fillText('ЛИСТ',w/2,47);
      c.fillStyle=palette;c.font=`600 ${isCoffee?36:48}px Arial, sans-serif`;
      if(isCoffee){c.fillText('КОФЕ',w/2,157);c.font='31px Arial, sans-serif';c.fillText('в зёрнах',w/2,204);}
      else c.fillText(title.toUpperCase(),w/2,175);
      c.strokeStyle=palette;c.lineWidth=4;c.beginPath();c.ellipse(w/2,276,25,43,.5,0,TAU);c.stroke();c.beginPath();c.moveTo(w/2-13,305);c.quadraticCurveTo(w/2+20,276,w/2+12,247);c.stroke();
      c.font='600 44px Arial, sans-serif';c.fillText(pack,w/2,374);
      c.font='20px Arial, sans-serif';c.fillText(isCoffee?'СВЕЖАЯ ОБЖАРКА':isWater?'ПИТЬЕВАЯ · БЕЗ ГАЗА':'ФЕРМЕРСКОЕ · 3,2%',w/2,420,w-25);
    });labelMaps.set(sku,t.map);return t.map;
  }
  function makeProduct(sku){
    const product=productById(sku);if(!product)throw new Error('Unknown grocery product: '+sku);
    const item=new T.Group();item.name=`shop-pack-${sku}`;item.userData.productModel=sku;
    if(sku.startsWith('beans')){
      const size=sku.endsWith('1000')?1.43:sku.endsWith('500')?1.19:1;
      box(item,paper,0,.135*size,0,.19*size,.27*size,.105*size);
      const fold=box(item,paperDark,0,.284*size,0,.191*size,.035*size,.08*size);fold.rotation.z=.015;
      box(item,paperDark,0,.019*size,0,.192*size,.026*size,.108*size);
      flat(item,packLabel(sku),.145*size,.18*size,0,.151*size,.054*size);
      item.userData.packHeight=.30*size;
    }else if(sku.startsWith('water')){
      cylinder(item,waterBody,0,.19,0,.16,.34);
      mesh(bowlGeometry,waterBody,item,0,.375,0,.10,.06,.10).rotation.z=Math.PI;
      cylinder(item,waterCap,0,.425,0,.071,.05);
      for(const y of [.085,.30])cylinder(item,waterBody,0,y,0,.165,.026);
      const handle=mesh(archGeometry,waterCap,item,0,.416,0,.13,.09,.13);handle.rotation.z=0;
      flat(item,packLabel(sku),.205,.24,0,.213,.162);
      item.userData.packHeight=.50;
    }else{
      const size=sku.endsWith('1000')?1.34:sku.endsWith('500')?1.13:.92;
      cylinder(item,milkBody,0,.115*size,0,.067*size,.22*size);
      mesh(bowlGeometry,milkBody,item,0,.237*size,0,.051*size,.055*size,.051*size).rotation.z=Math.PI;
      cylinder(item,milkCap,0,.273*size,0,.039*size,.034*size);
      flat(item,packLabel(sku),.105*size,.153*size,0,.135*size,.069*size);
      item.userData.packHeight=.292*size;
    }
    return item;
  }
  for(const sku of SKU_IDS)productTemplates.set(sku,makeProduct(sku));
  function productDisplay(parent,sku,x,y,z,{copies=3,spread=.25,rotation=0,scale=1}={}){
    const product=productById(sku),model=productTemplates.get(sku);
    const display=group(`shop-display-${sku}`,x,y,z,rotation,parent);display.scale.setScalar(scale);display.userData.productModel=sku;
    model.updateMatrixWorld(true);
    for(const part of model.children){
      const stock=new T.InstancedMesh(part.geometry,part.material,copies);stock.name=`${sku}-stock-part`;
      for(let i=0;i<copies;i++)stock.setMatrixAt(i,new T.Matrix4().makeTranslation((i-(copies-1)/2)*spread/scale,0,0).multiply(part.matrix));
      stock.instanceMatrix.needsUpdate=true;stock.castShadow=true;stock.receiveShadow=true;stock.computeBoundingBox();stock.computeBoundingSphere();display.add(stock);
    }
    action(display,'product',sku);
    const label=group(`price-${sku}`,x,y-.055,parent.name==='open-dairy-refrigerator'?.756:.459,0,parent);
    const pack=SHORT_NAMES[sku][1];
    sign(label,`${pack}   ·   ${money(product.price)}`,`${money(product.unitPrice)} / ${product.unitLabel}`,.68,.14,0,0,0,{background:'#f0eadc',color:'#2b4d3a'});
    const target=mesh(planeGeometry,hitMaterial,label,0,0,.005,.69,.17,1);action(target,'product',sku);
  }
  for(const [index,sku] of ['beans-250','beans-500','beans-1000'].entries()){
    const spread=sku==='beans-1000'?.30:.24;
    productDisplay(coffeeShelf,sku,(index-1)*1.12,1.255,.10,{copies:3,spread});
    productDisplay(coffeeShelf,sku,(index-1)*1.12,.715,.10,{copies:3,spread});
  }
  for(let i=0;i<12;i++)decorativeItem(coffeeShelf,-1.63+i*.295,1.80,.10,'box',i);
  productDisplay(waterShelf,'water-5000',0,.715,.09,{copies:5,spread:.55});
  productDisplay(waterShelf,'water-5000',0,.18,.09,{copies:5,spread:.55});
  sign(waterShelf,'ЧИСТАЯ ВОДА','5 литров для вашей кофейни',2.8,.36,0,1.90,.2,{background:'#dde5dc'});

  // An open dairy refrigerator avoids glass obstructing the grab interaction.
  const fridge=group('open-dairy-refrigerator',5.45,0,-1.8,-Math.PI/2);
  const cabinetBack=-.55,cabinetFront=.23,baseFront=.83,sideX=2.61,sideWidth=.08;
  const fridgeInnerWidth=2*sideX-sideWidth,panelZ=.258,panelDepth=.055;
  box(fridge,charcoal,0,1.26,(cabinetBack+cabinetFront)/2,5.4,2.52,cabinetFront-cabinetBack);
  box(fridge,shadow,0,1.29,panelZ,fridgeInnerWidth,2.16,panelDepth);
  const fridgeShelfBack=panelZ+panelDepth/2,fridgeShelfFront=.725;
  for(const y of [.22,.71,1.20,1.69,2.18]){
    box(fridge,ivory,0,y,(fridgeShelfBack+fridgeShelfFront)/2,fridgeInnerWidth,.045,fridgeShelfFront-fridgeShelfBack);
  }
  for(const x of [-sideX,sideX])box(fridge,charcoal,x,1.28,.41,sideWidth,2.5,.78);
  for(const x of [-2.55,2.55])box(fridge,glass,x,1.26,.40,.022,2.3,.70);
  for(const x of [-2.48,2.48])box(fridge,glow,x,1.30,.72,.025,2.0,.018);
  box(fridge,charcoal,0,.12,(cabinetFront+baseFront)/2,5.4,.24,baseFront-cabinetFront);
  for(let i=0;i<35;i++)box(fridge,shadow,-2.46+i*.145,.12,.837,.055,.11,.015);
  for(const [index,sku] of ['milk-250','milk-500','milk-1000'].entries()){
    productDisplay(fridge,sku,(index-1)*1.52,1.235,.44,{copies:5,spread:.22,scale:1.05});
    productDisplay(fridge,sku,(index-1)*1.52,.745,.44,{copies:5,spread:.22,scale:1.05});
  }
  root.updateMatrixWorld(true);
  for(let i=0;i<11;i++)decorativeItem(fridge,-2.28+i*.45,1.73,.43,'eggs',i);
  collider(4.60,5.96,-4.54,.94,'open refrigerator');

  // Tiered produce island: many fruits, few geometries/materials/draw calls.
  const produce=group('produce-island',0,0,-1.68);
  box(produce,oakLight,0,.43,0,3.15,.86,3.22);
  box(produce,oakDark,0,.095,0,3.26,.19,3.34);
  for(const z of [-1.57,1.57])for(let x=-1.36;x<1.5;x+=.35)box(produce,oak,x,.48,z,.31,.66,.035);
  for(const x of [-1.56,1.56])for(let z=-1.35;z<1.5;z+=.35)box(produce,oak,x,.48,z,.035,.66,.31);
  const fruitMats=[appleGreen,red,orange,yellow,appleGreen,aubergine];
  const trayWidth=.98,trayDepth=1.42,baseThickness=.08,rimThickness=.04,rimHeight=.175;
  for(let row=0;row<2;row++)for(let col=0;col<3;col++){
    const x=(col-1)*1.02,z=(row-.5)*1.52,y=.91+row*.17;
    const baseTop=y-.02,rimY=baseTop+rimHeight/2;
    box(produce,oakDark,x,baseTop-baseThickness/2,z,trayWidth,baseThickness,trayDepth);
    for(const side of [-1,1]){
      box(produce,oakLight,x+side*(trayWidth-rimThickness)/2,rimY,z,rimThickness,rimHeight,trayDepth);
      box(produce,oakLight,x,rimY,z+side*(trayDepth-rimThickness)/2,trayWidth-2*rimThickness,rimHeight,rimThickness);
    }
    for(let i=0;i<35;i++){
      const fx=x+(i%5-2)*.17+Math.sin(i*2.1+row)*.037;
      const fz=z+(Math.floor(i/5)-3)*.176+Math.cos(i*3.7+col)*.021;
      const fy=y+.132+Math.sin(i*1.8+col)*.023;
      const radius=.087+(i%3)*.007,mat=fruitMats[row*3+col];
      instance(produceGeometry,mat,fx,fy,fz-1.68,radius,row===1&&col===2?radius*1.5:radius*.93,radius,0,i*.5,.15);
      if((i+col)%3===0)instance(stemGeometry,leaf,fx,fy+radius,fz-1.68,.006,.035,.006,0,0,.14);
    }
    sign(produce,[['ЯБЛОКИ','ТОМАТЫ','АПЕЛЬСИНЫ'],['ЛИМОНЫ','ГРУШИ','БАКЛАЖАНЫ']][row][col],'свежие каждый день',.74,.145,x,y+.02,z+trayDepth/2+.008,{background:'#e8deca',color:'#526b4a'});
  }
  const marketSign=group('produce-sign',0,0,-1.55);
  for(const x of [-1.1,1.1])box(marketSign,charcoal,x,1.73,0,.025,1.05,.025);
  box(marketSign,oakDark,0,2.2,0,2.58,.53,.07);
  sign(marketSign,'СВЕЖЕЕ РЯДОМ','маленькие радости каждый день',2.47,.43,0,2.2,.044,{background:'#315746',color:'#f4ecd5'});
  collider(-1.64,1.64,-3.36,.02,'produce island');

  const plantings=[];
  function plant(name,x,y,z,potScale,kind,size,depth=1){
    const pot=group(name,x,y,z);
    mesh(bowlGeometry,terracotta,pot,0,.18*potScale,0,.22*potScale,.36*potScale,.22*potScale);
    const dirt=cylinder(pot,soil,0,.36*potScale,0,.205*potScale,.014*potScale);
    dirt.castShadow=false;
    plantings.push({base:[x,y+.366*potScale,z],size,depth,kind,seed:1877+plantings.length*743});
    if(kind==='pothos')for(let i=0;i<3;i++){
      const a=i*TAU/3;
      segment(root,brass,[x+Math.cos(a)*.20*potScale,y+.34*potScale,z+Math.sin(a)*.20*potScale],[x,3.49,z],.006);
    }
  }
  // The white brick pier and hanging pothos anchor the right side of the shop.
  const pier=group('white-brick-column',4.32,0,-4.95);
  box(pier,joint,0,1.75,0,.68,3.5,.72);
  for(let row=0;row<19;row++){
    const y=.09+row*.18;
    for(let side=0;side<4;side++){
      const angle=side*Math.PI/2,normalX=Math.sin(angle),normalZ=Math.cos(angle);
      for(let col=0;col<2;col++){
        const offset=(col-.5)*.32+(row%2?.08:0);
        instance(boxGeometry,brick,4.32+normalX*.37+Math.cos(angle)*offset,y,-4.95+normalZ*.37-Math.sin(angle)*offset,.30,.165,.025,0,angle,0);
      }
    }
  }
  collider(3.91,4.73,-5.36,-4.54,'brick column');
  plant('hanging-pothos',4.16,2.60,-4.18,1.05,'pothos',.36,.78);
  plant('hanging-herbs-left',-4.45,2.65,3.75,.87,'pothos',.38);
  plant('large-door-plant',-3.92,0,6.08,1.84,'fiddle',.49,.76);
  plant('checkout-herbs',4.45,1.065,5.08,.58,'basil',.245);
  const greenery=mesh(ownedGeometry(createCafePlantGeometry(T,plantings,{compact:true})),foliage,root);
  greenery.name='shop-plant-foliage';greenery.castShadow=false;
  collider(-4.45,-3.40,5.61,6.58,'entrance planter');
  const eco=group('eco-poster',4.32,0,-4.56);
  sign(eco,'БЕРЕЖНО','к природе и к вам',.56,.69,0,1.9,.025,{background:'#d9e2b9',color:'#496b39',border:true});
  const welcome=group('welcome-wall',-5.94,0,5.18,Math.PI/2);
  box(welcome,oakDark,0,1.94,0,1.62,1.58,.06);
  sign(welcome,'ЛИСТ','соседский магазин',1.46,1.42,0,1.94,.04,{background:'#315746',color:'#efe8d2',border:true});
  const instructions=group('shop-entrance-instructions',-1.9,0,6.91,Math.PI);
  box(instructions,oakDark,0,1.63,0,1.65,1.17,.07);
  const instructionMap=texture('shopping-instructions',768,540,(c,w,h)=>{
    c.fillStyle='#e8e4d5';c.fillRect(0,0,w,h);c.textAlign='left';c.textBaseline='middle';c.fillStyle='#315746';
    c.font='600 43px Georgia, serif';c.fillText('Устраивайтесь поудобнее',37,66);
    c.font='34px Arial, sans-serif';
    for(const [index,text] of ['WASD / стик — ходить','Мышь / свайп — обзор','ЛКМ / E — взять товар','Оплата — на кассе','Выход — через дверь'].entries())c.fillText(text,37,157+index*73);
  });
  flat(instructions,instructionMap.map,1.55,1.09,0,1.63,.041);

  // Simple warm pendants and a small fixed light budget. No shadow map per lamp.
  const lamps=[],fixtures=[];
  for(const [index,[x,z]] of [[-2.8,-3.7],[.2,-4.7],[2.65,-3.4],[-2.8,.85],[0,1.18],[2.75,.68]].entries()){
    const y=2.79+(index%2)*.14,r=.26+(index%3)*.035;
    segment(root,charcoal,[x,3.47,z],[x,y+.18,z],.009);
    cylinder(root,charcoal,x,3.4,z,.065,.045);
    const shade=mesh(sphereGeometry,brass,root,x,y,z,r,r,r);
    const bulb=mesh(sphereGeometry,glow,root,x,y-r*.57,z,r*.70,r*.30,r*.70);
    shade.userData.noBatch=true;bulb.userData.noBatch=true;
    fixtures.push({x,y,z,r,shade,bulb});
    cylinder(root,charcoal,x,y+r,z,.055,.065);
    if(index<4){const light=new T.PointLight('#ffe2ac',7.5,7,2);light.position.set(x,y-.15,z);root.add(light);lamps.push({light,phase:index*1.8});}
  }
  for(const x of [-4.4,0,4.4])for(const z of [-5,-1,3]){
    const lamp=cylinder(root,charcoal,x,3.25,z,.065,.20);lamp.rotation.z=.30;
    cylinder(root,glow,x+.03,3.155,z,.052,.012);
  }
  const ambient=new T.HemisphereLight('#ffedcf','#819281',2.1);
  const daylight=new T.DirectionalLight('#fff6df',2.2);
  daylight.position.set(-3,7,4);
  Object.assign(daylight.shadow.camera,{left:-7.4,right:7.4,top:7.4,bottom:-7.4,near:.20,far:22});
  daylight.shadow.camera.updateProjectionMatrix();
  daylight.shadow.mapSize.set(1024,1024);
  daylight.shadow.normalBias=.009;daylight.shadow.bias=-.00027;
  daylight.shadow.radius=58;daylight.shadow.intensity=.75;daylight.shadow.autoUpdate=false;
  root.add(ambient,daylight,daylight.target);

  // The physical terminal has two preallocated receipt canvases. Resizing only
  // swaps the layout/map and transforms existing screen, bezel and hit meshes.
  const checkout=group('self-checkout',3.8,0,4.65);
  box(checkout,green,0,.49,0,1.42,.98,1.12);
  const checkoutTop=box(checkout,oakLight,0,1.015,0,1.66,.10,1.28);
  checkoutTop.name='shop-checkout-countertop';
  box(checkout,charcoal,0,.12,-.585,1.25,.12,.025);
  box(checkout,charcoal,-.40,1.086,-.10,.47,.025,.56);
  box(checkout,glass,-.40,1.11,-.10,.38,.016,.45);
  box(checkout,charcoal,.32,1.16,.1,.12,.22,.15);
  const smallScreen=group('checkout-idle-screen',.32,1.46,-.02,Math.PI,checkout);
  box(smallScreen,charcoal,0,0,0,.73,.54,.07);
  sign(smallScreen,'МОЯ КОРЗИНА','Коснитесь, чтобы оплатить',.67,.48,0,0,.043,{background:'#dbe4d5',color:'#315746'});
  action(checkout,'checkout');
  collider(2.94,4.68,3.99,5.31,'self checkout');
  sign(checkout,'КАССА','самообслуживания',1.12,.36,0,.62,-.568,{background:'#315746',color:'#e5dfc8'}).rotation.y=Math.PI;
  const checkoutSize={width:1.28,height:2};
  const checkoutPose={position:new T.Vector3(3.8,2.13,1.8),target:new T.Vector3(3.8,2.13,4.10)};
  const checkoutPanel=group('checkout-immersive-panel',3.8,2.13,4.10,Math.PI);
  checkoutPanel.visible=false;checkoutPanel.userData.noBatch=true;
  if(canvas)checkoutPanel.renderOrder=5;
  const checkoutTextures={portrait:texture('checkout-receipt-portrait',768,1200),wide:texture('checkout-receipt-wide',1536,736)};
  let checkoutTexture=checkoutTextures.portrait,checkoutLayout=receiptLayout(false);
  checkoutPanel.userData.checkoutLayout='portrait';
  const checkoutScreen=flat(checkoutPanel,checkoutTexture.map,checkoutSize.width,checkoutSize.height);
  checkoutScreen.name='checkout-receipt-face';checkoutScreen.userData.noBatch=true;
  const checkoutBezel=[];
  for(const side of [-1,1]){
    const vertical=box(checkoutPanel,charcoal,side*(checkoutSize.width/2+.025),0,-.018,.05,checkoutSize.height+.1,.065);
    const horizontal=box(checkoutPanel,charcoal,0,side*(checkoutSize.height/2+.025),-.018,checkoutSize.width,.05,.065);
    checkoutBezel.push({object:vertical,side,vertical:true},{object:horizontal,side,vertical:false});
  }
  const minusButtons=new Map();
  function screenButton(parent,type,centerX,centerY,pixelWidth,pixelHeight,size,pixels,sku,scope){
    const object=mesh(planeGeometry,hitMaterial,parent,(centerX/pixels.width-.5)*size.width,(.5-centerY/pixels.height)*size.height,.009,pixelWidth/pixels.width*size.width,pixelHeight/pixels.height*size.height,1);
    object.name=`shop-${type}${sku?'-'+sku:''}`;return action(object,type,sku,scope);
  }
  const receiptPixels={width:768,height:1200};
  for(let index=0;index<7;index++)minusButtons.set(SKU_IDS[index],screenButton(checkoutPanel,'remove',700,190+index*98,88,90,checkoutSize,receiptPixels,SKU_IDS[index],'checkout'));
  const payButton=screenButton(checkoutPanel,'pay',204,1098,336,144,checkoutSize,receiptPixels,null,'checkout');
  const closeCheckoutButton=screenButton(checkoutPanel,'close-checkout',564,1098,336,144,checkoutSize,receiptPixels,null,'checkout');
  checkoutPanel.traverse(object=>object.userData.noBatch=true);

  function receiptLayout(wide){
    const rows=SKU_IDS.map((sku,index)=>({sku,x:24+(wide&&index>=4?768:0),y:wide?150+(index%4)*100:190+index*98,width:720,height:94}));
    return wide?{kind:'wide',wide:true,width:1536,height:736,physicalWidth:2.4,physicalHeight:1.15,rows,
      pay:{x:384,y:650,width:700,height:150},back:{x:1152,y:650,width:700,height:150},mainFont:44,detailFont:44}
      :{kind:'portrait',wide:false,width:768,height:1200,physicalWidth:1.28,physicalHeight:2,rows,
        pay:{x:204,y:1098,width:336,height:144},back:{x:564,y:1098,width:336,height:144},mainFont:44,detailFont:36};
  }
  function moveReceiptButton(object,rect){
    object.position.set((rect.x/checkoutLayout.width-.5)*checkoutSize.width,(.5-rect.y/checkoutLayout.height)*checkoutSize.height,.009);
    object.scale.set(rect.width/checkoutLayout.width*checkoutSize.width,rect.height/checkoutLayout.height*checkoutSize.height,1);
  }
  function setViewport(width,height){
    if(disposed)return;
    const w=Math.max(1,Number(width)||1),h=Math.max(1,Number(height)||1),wide=w/h>=1.45||(h<=420&&w>h);
    if(checkoutLayout.wide===wide)return;
    checkoutLayout=receiptLayout(wide);checkoutTexture=checkoutTextures[checkoutLayout.kind];
    checkoutSize.width=checkoutLayout.physicalWidth;checkoutSize.height=checkoutLayout.physicalHeight;
    checkoutScreen.scale.set(checkoutSize.width,checkoutSize.height,1);checkoutScreen.material.map=checkoutTexture.map;
    checkoutPanel.position.y=1.13+checkoutSize.height/2;
    checkoutPose.position.y=checkoutPose.target.y=checkoutPanel.position.y;
    for(const frame of checkoutBezel){
      if(frame.vertical){frame.object.position.x=frame.side*(checkoutSize.width/2+.025);frame.object.scale.set(.05,checkoutSize.height+.1,.065);}
      else{frame.object.position.y=frame.side*(checkoutSize.height/2+.025);frame.object.scale.set(checkoutSize.width,.05,.065);}
    }
    for(const row of checkoutLayout.rows)moveReceiptButton(minusButtons.get(row.sku),{x:row.x+(wide?610:676),y:row.y,width:88,height:90});
    moveReceiptButton(payButton,checkoutLayout.pay);moveReceiptButton(closeCheckoutButton,checkoutLayout.back);
    checkoutPanel.userData.checkoutLayout=checkoutLayout.kind;drawCheckout(true);checkoutPanel.updateMatrixWorld(true);
  }

  function wrappedLines(c,text,width,maxLines=2){
    const lines=[];let line='';
    for(const word of String(text).split(/\s+/)){
      const next=line?line+' '+word:word;
      if(line&&c.measureText(next).width>width){lines.push(line);line=word;}else line=next;
    }
    if(line)lines.push(line);
    if(lines.length>maxLines){let last=lines.slice(maxLines-1).join(' ');while(last.length&&c.measureText(last+'…').width>width)last=last.slice(0,-1);lines[maxLines-1]=last.trimEnd()+'…';lines.length=maxLines;}
    return lines;
  }

  function countsFrom(lines){
    const result=new Map();
    for(const line of lines||[]){
      const sku=line.sku||line.id||line.productId;
      const count=Math.max(0,Math.floor(Number(line.count??line.quantity??line.qty)||0));
      if(SKU_IDS.includes(sku)&&count)result.set(sku,(result.get(sku)||0)+count);
    }
    return result;
  }
  function drawCheckout(force=false){
    const state=checkoutState,counts=countsFrom(state.lines),key=JSON.stringify([checkoutLayout.kind,SKU_IDS.map(id=>counts.get(id)||0),state.total,state.balance,state.message,state.paid]);
    if(!force&&key===previousCheckout)return;previousCheckout=key;
    const c=checkoutTexture.context,{width:w,height:h,wide,rows,pay,back}=checkoutLayout;
    c.fillStyle='#f1ede2';c.fillRect(0,0,w,h);c.fillStyle='#315746';c.fillRect(0,0,w,wide?96:130);
    c.textAlign='left';c.textBaseline='middle';c.fillStyle='#f4ecdb';c.font=`600 ${wide?60:68}px Georgia, serif`;c.fillText(wide?'ЛИСТ · КАССА':'ЛИСТ',40,wide?50:51);
    if(!wide){c.font='36px Arial, sans-serif';c.fillText('ВАША КОРЗИНА',40,105);}
    const count=state.count||[...counts.values()].reduce((a,b)=>a+b,0);
    c.textAlign='right';c.font=`${wide?44:36}px Arial, sans-serif`;c.fillText(`${count} ${itemNoun(count)}`,w-(wide?200:40),wide?50:54);
    rows.forEach((row,index)=>{
      const {sku,x,y,width,height}=row,count=counts.get(sku)||0,product=productById(sku);
      c.fillStyle=index%2?'#e9e6d9':'#f5f2e9';c.fillRect(x,y-height/2,width,height);
      c.fillStyle=count?'#2a4836':'#7b8574';c.textAlign='left';c.font='600 44px Arial, sans-serif';
      const title=sku.startsWith('beans')?'Кофе':SHORT_NAMES[sku][0];
      c.fillText(`${title} · ${SHORT_NAMES[sku][1]}`,x+20,y-21);
      c.font=`${checkoutLayout.detailFont}px Arial, sans-serif`;c.fillText(`${count}${wide?'':' шт.'} × ${money(product.price)}`,x+20,y+25);
      c.textAlign='right';c.font='600 44px Arial, sans-serif';c.fillText(count?money(count*product.price):'—',x+(wide?530:596),y+25);
      const minusX=x+(wide?610:676),canRemove=count>0&&!state.paid;
      c.fillStyle=canRemove?'#d4ddca':'#e3e5db';c.fillRect(minusX-40,y-41,80,82);c.fillStyle=canRemove?'#315746':'#a2ab97';c.font='52px Arial, sans-serif';c.textAlign='center';c.fillText('−',minusX,y-1);
      minusButtons.get(sku).visible=count>0&&!state.paid;
    });
    const note=state.message||(state.paid?'Оплачено. Продукты уже в кофейне.':'Покупки пополнят запасы вашей кофейни');
    if(wide){
      c.fillStyle=state.paid?'#dce5d3':'#e2e5d8';c.fillRect(792,403,720,94);
      c.textAlign='center';c.fillStyle=state.paid?'#315746':'#6f705a';c.font='38px Arial, sans-serif';
      const lines=wrappedLines(c,note,670,2);lines.forEach((line,index)=>c.fillText(line,1152,lines.length===1?450:427+index*45));
      c.fillStyle='#354c36';c.textAlign='left';c.font='600 48px Arial, sans-serif';c.fillText('Итого',40,540);c.textAlign='right';c.fillText(money(state.total),724,540);
      c.textAlign='left';c.fillStyle='#65735d';c.font='44px Arial, sans-serif';c.fillText('Баланс',806,540);c.textAlign='right';c.fillText(money(state.balance),1496,540);
    }else{
      c.strokeStyle='#c8cebb';c.lineWidth=2;c.beginPath();c.moveTo(40,837);c.lineTo(728,837);c.stroke();
      c.fillStyle='#354c36';c.textAlign='left';c.font='600 48px Arial, sans-serif';c.fillText('Итого',40,870);c.textAlign='right';c.fillText(money(state.total),728,870);
      c.textAlign='left';c.fillStyle='#65735d';c.font='36px Arial, sans-serif';c.fillText('Баланс кофейни',40,924);c.textAlign='right';c.fillText(money(state.balance),728,924);
      c.textAlign='center';c.fillStyle=state.paid?'#315746':'#806d55';c.font='32px Arial, sans-serif';
      const lines=wrappedLines(c,note,700,2);lines.forEach((line,index)=>c.fillText(line,w/2,lines.length===1?986:968+index*36));
    }
    const disabled=!state.count||state.total>state.balance||state.paid;
    c.fillStyle=disabled?'#aab3a0':'#315746';c.fillRect(pay.x-pay.width/2,pay.y-pay.height/2,pay.width,pay.height);
    c.fillStyle='#fbf5e8';c.textAlign='center';c.font=`600 ${wide?52:42}px Arial, sans-serif`;c.fillText(state.paid?'ОПЛАЧЕНО':'ОПЛАТИТЬ',pay.x,pay.y);
    c.fillStyle='#dfe3d4';c.fillRect(back.x-back.width/2,back.y-back.height/2,back.width,back.height);c.fillStyle='#315746';c.font=`${wide?52:42}px Arial, sans-serif`;c.fillText('В МАГАЗИН',back.x,back.y);
    payButton.userData.disabled=!!disabled;payButton.visible=!state.paid;checkoutTexture.map.needsUpdate=true;
  }

  // The exit is a glass door in a deep timber frame. Confirmation stays in-world.
  const door=group('shop-exit-door',0,0,6.89,Math.PI);
  const doorPostX=1.02,doorFrameWidth=.08;
  for(const x of [-doorPostX,doorPostX])box(door,charcoal,x,1.39,0,doorFrameWidth,2.78,.12);
  for(const y of [.04,2.74])box(door,charcoal,0,y,0,2*doorPostX-doorFrameWidth,doorFrameWidth,.12);
  box(door,green,0,.27,.075,1.92,.42,.045);
  const doorGlass=box(door,storefrontGlass,0,1.59,.075,1.89,2.14,.018);
  doorGlass.castShadow=false;doorGlass.receiveShadow=false;
  for(const x of [-.99,0,.99])box(door,charcoal,x,1.39,.11,.055,2.73,.055);
  segment(door,brass,[.16,1.10,.16],[.16,1.58,.16],.025);
  sign(door,'ВЫХОД','в вашу кофейню',.82,.32,-.5,1.78,.14,{background:'#e5e8d9',color:'#315746'});
  action(door,'exit');
  const exitSize={width:1.38,height:1.10};
  const exitPanel=group('shop-exit-confirmation',0,1.7,6.38,Math.PI);exitPanel.visible=false;exitPanel.userData.noBatch=true;
  const exitTexture=texture('exit-confirmation',1024,816);
  const exitScreen=flat(exitPanel,exitTexture.map,exitSize.width,exitSize.height);exitScreen.userData.noBatch=true;
  for(const side of [-1,1]){
    box(exitPanel,oakDark,side*.715,0,-.025,.05,1.2,.06);box(exitPanel,oakDark,0,side*.575,-.025,1.38,.05,.06);
  }
  const exitPixels={width:1024,height:816};
  screenButton(exitPanel,'exit-yes',280,639,416,110,exitSize,exitPixels,null,'exit');
  screenButton(exitPanel,'exit-no',744,639,416,110,exitSize,exitPixels,null,'exit');
  function drawExit(unpaidCount=0){
    const c=exitTexture.context;c.fillStyle='#efeade';c.fillRect(0,0,1024,816);c.fillStyle='#315746';c.fillRect(0,0,1024,164);
    c.textAlign='center';c.textBaseline='middle';c.fillStyle='#f1ead7';c.font='58px Georgia, serif';c.fillText('До встречи в «Листе»',512,83);
    c.fillStyle='#315746';c.font='600 54px Arial, sans-serif';c.fillText('Точно выйти?',512,260);
    c.font='34px Arial, sans-serif';c.fillText('Вы вернётесь в свою кофейню.',512,344);
    c.fillStyle='#796e58';c.font='32px Arial, sans-serif';
    if(unpaidCount>0){c.fillText(`В корзине неоплаченных товаров: ${unpaidCount}`,512,430);c.fillText('Они останутся в магазине.',512,481);}
    else c.fillText('Все оплаченные покупки уже в запасах.',512,446);
    c.fillStyle='#315746';c.fillRect(72,584,416,110);c.fillStyle='#faf3e4';c.font='600 42px Arial, sans-serif';c.fillText('Да, выйти',280,640);
    c.fillStyle='#d6deca';c.fillRect(536,584,416,110);c.fillStyle='#315746';c.fillText('Нет, остаться',744,640);
    c.fillStyle='#8a8c7d';c.font='27px Arial, sans-serif';c.fillText('Спасибо, что заглянули к нам',512,752);exitTexture.map.needsUpdate=true;
  }

  // Camera-local shopping basket. Its fixed slots are reused for the whole visit.
  const basket=new T.Group();basket.name='player-shopping-basket';basket.userData.noBatch=true;
  basket.position.set(.36,-.51,-.78);basket.scale.setScalar(.55);basket.rotation.set(-.16,-.16,.035);
  if(canvas)basket.renderOrder=20;
  const basketFrame=group('basket-frame',0,0,0,0,basket);
  box(basketFrame,green,0,0,0,.75,.055,.52);
  const rimY=.34,basketRail=.026,basketRailX=.39,basketRailZ=.26;
  for(const y of [.06,.17,.28,rimY])for(const side of [-1,1]){
    box(basketFrame,green,0,y,side*basketRailZ,2*basketRailX+basketRail,basketRail,basketRail);
    box(basketFrame,green,side*basketRailX,y,0,basketRail,basketRail,2*basketRailZ-basketRail);
  }
  for(let i=0;i<11;i++)for(const side of [-1,1])box(basketFrame,green,-.37+i*.074,.19,side*.26,.016,.30,.016);
  for(let i=0;i<7;i++)for(const side of [-1,1])box(basketFrame,green,side*.39,.19,-.24+i*.08,.016,.30,.016);
  for(const x of [-.33,.33]){
    segment(basketFrame,charcoal,[x,.33,-.20],[x,.64,-.13],.016);
    segment(basketFrame,charcoal,[x,.64,-.13],[x,.64,.13],.020);
    segment(basketFrame,charcoal,[x,.64,.13],[x,.33,.20],.016);
  }
  const basketContent=group('basket-products',0,0,0,0,basket);
  const basketSlots=[];
  for(let index=0;index<12;index++){
    const slot=new T.Group();slot.name=`basket-slot-${index}`;slot.visible=false;
    slot.position.set((index%3-1)*.22,.035+Math.floor(index/6)*.16,(Math.floor(index/3)%2-.5)*.21);
    slot.rotation.set(0,(index%2?.12:-.1),index>=6?.17:0);basketContent.add(slot);
    basketSlots.push({root:slot,models:new Map(),sku:null});
  }
  // Build each SKU only once per slot when it is first needed. Subsequent cart
  // changes only toggle the finite pool; they do not allocate geometry/textures.
  function setBasket(lines){
    if(disposed)return;const counts=countsFrom(lines),signature=JSON.stringify([...counts]);if(signature===previousBasket)return;previousBasket=signature;
    const visible=[];for(const sku of SKU_IDS)for(let i=0;i<(counts.get(sku)||0)&&visible.length<12;i++)visible.push(sku);
    basketSlots.forEach((slot,index)=>{
      const sku=visible[index];slot.root.visible=!!sku;if(!sku)return;
      if(!slot.models.has(sku)){
        const model=productTemplates.get(sku).clone(true);model.scale.setScalar(sku==='water-5000'?.62:.70);slot.root.add(model);slot.models.set(sku,model);
      }
      for(const [id,model] of slot.models)model.visible=id===sku;slot.sku=sku;
    });
    basket.userData.itemCount=[...counts.values()].reduce((a,b)=>a+b,0);basket.userData.visibleItems=visible.length;
  }
  // A label physically attached to the basket gives quiet, transient feedback.
  const basketLabel=texture('basket-message',768,203,(c,w,h)=>{c.fillStyle='#e5e8d7';c.fillRect(0,0,w,h);});
  // A rigid card clips onto the upper front rim. Its backing and ink sit beyond
  // the basket bars and above the lower viewport edge, even in a narrow view.
  box(basketFrame,green,0,.445,.298,.710,.205,.018).name='basket-message-backing';
  for(const x of [-.26,.26])box(basketFrame,brass,x,.353,.286,.025,.065,.045);
  const basketCard=flat(basketFrame,basketLabel.map,.68,.18,0,.445,.311);
  basketCard.name='basket-message-card';if(canvas)basketCard.renderOrder=21;
  function setMessage(value){
    if(disposed)return;message=String(value||'');const c=basketLabel.context,{width,height}=basketLabel.image;
    c.fillStyle='#e6e9d9';c.fillRect(0,0,width,height);c.textAlign='center';c.textBaseline='middle';c.fillStyle='#315746';
    c.font='600 34px Arial, sans-serif';
    const words=(message||'ЛИСТ · корзина для покупок').split(/\s+/),lines=[];let line='';
    for(const word of words){
      const candidate=line?line+' '+word:word;
      if(c.measureText(candidate).width>706&&line){lines.push(line);line=word;}else line=candidate;
    }
    if(line)lines.push(line);
    if(lines.length>2){let last=lines.slice(1).join(' ');while(last.length&&c.measureText(last+'…').width>706)last=last.slice(0,-1);lines[1]=last.trimEnd()+'…';lines.length=2;}
    lines.forEach((text,index)=>c.fillText(text,width/2,lines.length===1?height*.5:height*(.34+index*.32)));basketLabel.map.needsUpdate=true;
  }
  setMessage('');

  const fruitBatches=[];
  for(const {geometry,material,matrices} of pools.values()){
    if(!matrices.length)continue;const object=new T.InstancedMesh(geometry,material,matrices.length);object.name='shop-static-pool-'+material.name;
    matrices.forEach((matrix,index)=>object.setMatrixAt(index,matrix));object.instanceMatrix.needsUpdate=true;object.castShadow=true;object.receiveShadow=true;object.computeBoundingBox();object.computeBoundingSphere();
    if(geometry===produceGeometry&&fruitMats.includes(material)){
      fruitBatches.push({object,material,
        center:object.boundingBox.getCenter(new T.Vector3()),
        half:object.boundingBox.getSize(new T.Vector3()).multiplyScalar(.5),
        radius:matrices.reduce((max,matrix)=>Math.max(max,matrix.getMaxScaleOnAxis()),0)});
    }
    if(canvas&&geometry===boxGeometry&&[oakDark,oakLight,cream].includes(material))object.renderOrder=-999;
    root.add(object);
  }
  for(const object of interactiveRoots)object.traverse(child=>child.userData.noBatch=true);
  // Retain opaque structural geometry for interaction occlusion even if the app
  // batches other static decor. Printed signs and products never mask a grab.
  root.traverse(object=>{
    if(!object.isMesh||object.isInstancedMesh||object.geometry!==boxGeometry||object.material.transparent)return;
    const extents=[Math.abs(object.scale.x),Math.abs(object.scale.y),Math.abs(object.scale.z)].sort((a,b)=>b-a);
    if(extents[0]*extents[1]<.50)return;
    let ancestor=object;while(ancestor){if(ancestor.userData.shopAction||ancestor===checkoutPanel||ancestor===exitPanel)return;ancestor=ancestor.parent;}
    object.userData.shopOccluder=true;object.userData.noBatch=true;pickOccluders.push(object);
  });
  let detailed=null,ultra=false;
  function setQuality(level){
    if(disposed)return;
    ultra=level==='ultra'&&!canvas;
    if(ultra&&!detailed){
      const produceSkin=new Map(),fruitShapes=new Map();
      for(const [kind,material] of [[0,appleGreen],[0,red],[1,orange],[1,yellow],[2,aubergine]]){
        const peel=material.clone();
        peel.userData.surface='produce';
        peel.roughness=kind===1?.66:.48;
        materials.add(peel);
        if(!fruitShapes.has(kind))fruitShapes.set(kind,{
          full:ownedGeometry(fruitGeometry(T,kind,12,14)),
          far:ownedGeometry(fruitGeometry(T,kind,10,12))
        });
        produceSkin.set(material,{peel,...fruitShapes.get(kind)});
      }
      const rim=ownedGeometry(new T.LatheGeometry([[.37,.48],[.45,.46],[.63,.33],
        [.92,-.10],[1.04,-.34],[1.02,-.42],[.97,-.43],[.95,-.33]]
        .map(([r,y])=>new T.Vector2(r,y)),40));
      const warmBrass=brass.clone();
      warmBrass.name='shop-spun-brass';
      warmBrass.side=T.DoubleSide;
      warmBrass.emissive.set('#9b5522');
      warmBrass.emissiveIntensity=.12;
      warmBrass.userData.photoFinish='satin';warmBrass.userData.ultraBrushing=.46;
      warmBrass.userData.ultraRoughness=.34;warmBrass.userData.screenReflection=false;
      materials.add(warmBrass);
      const ceramic=m('fixture-diffuser','#fff2d4','ceramic',{emissive:'#fdca87',emissiveIntensity:2.3,roughness:.39});
      for(const fixture of fixtures){
        const {x,y,z,r}=fixture;
        fixture.metal=mesh(rim,warmBrass,root,x,y,z,r,r,r);
        fixture.diffuser=mesh(sphereGeometry,ceramic,root,x,y-r*.39,z,r*.93,r*.075,r*.93);
        fixture.diffuser.castShadow=false;
      }
      const tileCeramic=m('porcelain-floor-inset','#eee9de','stone',{map:tileMap.map,roughness:.54});
      detailed={produceSkin,tileCeramic};
    }
    floor.material=ultra?oakFloor:oakLight;
    checkoutTop.material=ultra?counterStone:oakLight;
    tile.material=ultra?detailed.tileCeramic:tilePaint;
    tile.receiveShadow=ultra;
    ambient.intensity=ultra?1.21:2.1;
    ambient.groundColor.set(ultra?'#8c7861':'#819281');
    daylight.intensity=ultra?1.62:2.2;
    daylight.castShadow=ultra;
    daylight.position.set(-3,ultra?3.29:7,ultra?6.7:4);
    daylight.target.position.set(0,0,ultra?-2.8:0);
    daylight.shadow.needsUpdate=ultra;
    if(ultra)basket.traverse(object=>{if(object.isMesh)object.castShadow=false;});
    if(detailed)for(const {object,material} of fruitBatches){
      const skin=detailed.produceSkin.get(material);
      object.geometry=ultra?skin.full:produceGeometry;
      object.material=ultra?skin.peel:material;
      object.computeBoundingSphere();
    }
    for(const fixture of fixtures){
      fixture.shade.visible=fixture.bulb.visible=!ultra;
      if(fixture.metal)fixture.metal.visible=fixture.diffuser.visible=ultra;
    }
  }
  function updateFruitDetail(camera,viewportHeight){
    // Keep the full silhouettes when the directional light bakes its static map.
    if(!ultra||daylight.shadow.needsUpdate||!camera)return;
    const view=camera.matrixWorldInverse.elements;
    const projectionScale=camera.projectionMatrix.elements[5]*viewportHeight;
    for(const {object,material,center,half,radius} of fruitBatches){
      // Use the nearest point of the batch so a visible large fruit keeps its detail.
      const depth=-(view[2]*center.x+view[6]*center.y+view[10]*center.z+view[14]);
      const extent=Math.abs(view[2])*half.x+Math.abs(view[6])*half.y+Math.abs(view[10])*half.z;
      const diameter=projectionScale*radius/Math.max(camera.near,depth-extent);
      const {full,far}=detailed.produceSkin.get(material);
      const next=diameter>=(object.geometry===far?FRUIT_DETAIL_NEAR:FRUIT_DETAIL_FAR)?full:far;
      if(object.geometry!==next){object.geometry=next;object.computeBoundingSphere();}
    }
  }
  drawCheckout(true);drawExit();
  root.updateMatrixWorld(true);basket.updateMatrixWorld(true);
  return {
    root,colliders,storefrontBounds,bounds:{minX:-5.74,maxX:5.74,minZ:-6.74,maxZ:6.65},spawn:new T.Vector3(0,1.65,5.4),yaw:0,
    interactiveRoots,pickOccluders,basket,checkoutSize,exitSize,checkoutPanel,exitPanel,
    checkoutPose,
    exitPose:{position:new T.Vector3(0,1.7,4.3),target:new T.Vector3(0,1.7,6.38)},
    setBasket,setViewport,setQuality,
    setCheckout(state){if(disposed)return;checkoutState={...checkoutState,...state};drawCheckout();},
    showCheckout(value){if(disposed)return;checkoutOpen=!!value;checkoutPanel.visible=checkoutOpen;if(checkoutOpen){exitOpen=false;exitPanel.visible=false;drawCheckout();}},
    showExit(value,{unpaidCount=0}={}){if(disposed)return;exitOpen=!!value;exitPanel.visible=exitOpen;if(exitOpen){checkoutOpen=false;checkoutPanel.visible=false;drawExit(unpaidCount);}},
    setMessage,
    update(dt,elapsed,camera,viewportHeight){
      if(disposed)return;
      for(const {light,phase} of lamps)light.intensity=(ultra?9.8:7.5)+Math.sin(elapsed*.65+phase)*.16;
      updateFruitDetail(camera,viewportHeight);
    },
    get checkoutLayout(){return checkoutLayout;},
    get stats(){return {geometryCount:geometries.size,materialCount:materials.size,textureCount:textures.size,productSKUs:SKU_IDS.length,basketSlots:basketSlots.length,decorativePools:pools.size};},
    dispose(){
      if(disposed)return;disposed=true;root.removeFromParent();basket.removeFromParent();
      // Only our own maps are retired; the shared surface library owns its PBR maps.
      daylight.shadow.dispose();
      for(const geometry of geometries)geometry.dispose();for(const material of materials)material.dispose();for(const map of textures)map.dispose();
      root.clear();basket.clear();interactiveRoots.length=0;pickOccluders.length=0;
    }
  };
}
