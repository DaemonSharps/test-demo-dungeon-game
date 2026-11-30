/* A compact, real 3D street. Repeated details are instanced; traffic uses a fixed pool. */
export function createStreet(T, options = {}) {
  const mobile = !!(options.compact??options.mobile), canvasMode = !!options.canvas;
  const root = new T.Group(); root.name = 'street-outside-cafe'; root.renderOrder = -4000;
  const geometries = new Set(), materials = new Set(), textures = new Set();
  const facadeBounds=[];
  const geometry = value => { geometries.add(value); return value; };
  const material = (color, roughness = .8, metalness = 0, extra = {}) => {
    const value = new T.MeshStandardMaterial({color, roughness, metalness, ...extra});
    value.userData.surface=metalness>.45?'steel':roughness>.85?'stone':'paint';
    materials.add(value); return value;
  };
  let seed = 73439;
  const random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  function texture(width, height, draw, repeatX = 1, repeatY = 1) {
    const image = document.createElement('canvas'); image.width = width; image.height = height;
    draw(image.getContext('2d'), width, height);
    const map = new T.CanvasTexture(image); map.colorSpace = T.SRGBColorSpace;
    map.wrapS = map.wrapT = T.RepeatWrapping; map.repeat.set(repeatX, repeatY);
    map.anisotropy = mobile ? 2 : 4; textures.add(map); return map;
  }
  const unitBox = geometry(new T.BoxGeometry(1,1,1));
  const unitPlane = geometry(new T.PlaneGeometry(1,1));
  const trunkGeometry = geometry(new T.CylinderGeometry(.72,1,1,8));
  const crownGeometry = geometry(new T.SphereGeometry(1,mobile || canvasMode ? 8 : 10,7));
  const smallCylinder = geometry(new T.CylinderGeometry(1,1,1,10));
  const transform = new T.Object3D();
  function addMesh(g,m,parent=root,x=0,y=0,z=0,sx=1,sy=1,sz=1) {
    const o = new T.Mesh(g,m); o.position.set(x,y,z); o.scale.set(sx,sy,sz);
    o.receiveShadow = false; o.castShadow = false; o.userData.outdoorOpaque=true;parent.add(o);return o;
  }
  function instances(name, g, m, entries, order = -4000, parent = root) {
    const o = new T.InstancedMesh(g,m,entries.length); o.name = name; o.renderOrder = order;
    o.castShadow = false; o.receiveShadow = false; o.userData.outdoorOpaque=true;
    entries.forEach((v,i) => {
      transform.position.set(v.x || 0,v.y || 0,v.z || 0);
      transform.rotation.set(v.rx || 0,v.ry || 0,v.rz || 0);
      transform.scale.set(v.sx ?? 1,v.sy ?? 1,v.sz ?? 1);
      transform.updateMatrix(); o.setMatrixAt(i,transform.matrix);
    });
    o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere(); parent.add(o); return o;
  }
  function ground(name,width,depth,z,y,m,order) {
    const o = addMesh(unitPlane,m,root,0,y,z,width,depth,1); o.rotation.x = -Math.PI/2;
    o.name = name; o.renderOrder = order; return o;
  }

  // Small procedural maps give surfaces real variation without external image downloads.
  const asphaltMap = texture(256,256,(c,w,h) => {
    c.fillStyle = '#a4a8a5'; c.fillRect(0,0,w,h);
    for(let i=0;i<5800;i++) { const v=110+Math.floor(random()*86); c.fillStyle=`rgba(${v},${v+3},${v+2},.35)`; c.fillRect(random()*w,random()*h,1,1); }
    c.strokeStyle='rgba(60,65,63,.14)'; c.lineWidth=.7;
    for(let i=0;i<4;i++) {const x=random()*w,y=random()*h;c.beginPath();c.moveTo(x,y);c.lineTo(x+9,y+15);c.lineTo(x+6,y+32);c.stroke();}
  },22,3);
  const pavingMap = texture(256,256,(c,w,h) => {
    c.fillStyle='#c7c5bc';c.fillRect(0,0,w,h);
    for(let y=0;y<4;y++)for(let x=0;x<4;x++) {
      const v=184+Math.floor(random()*22);c.fillStyle=`rgb(${v+7},${v+5},${v-1})`;c.fillRect(x*64+1,y*64+1,62,62);
      c.fillStyle='rgba(255,255,245,.16)';c.fillRect(x*64+2,y*64+2,60,1);
    }
    for(let i=0;i<1700;i++){c.fillStyle=random()>.5?'rgba(255,255,255,.08)':'rgba(55,50,40,.06)';c.fillRect(random()*w,random()*h,1,1);}
  },18,1.35);
  const grassMap = texture(256,256,(c,w,h) => {
    c.fillStyle='#91a082';c.fillRect(0,0,w,h);
    for(let i=0;i<3500;i++){const v=random();c.strokeStyle=v>.5?'rgba(200,209,168,.2)':'rgba(43,63,40,.18)';const x=random()*w,y=random()*h;c.beginPath();c.moveTo(x,y);c.lineTo(x+1,y-2-random()*4);c.stroke();}
  },18,5);
  const stoneMap = texture(128,128,(c,w,h) => {
    c.fillStyle='#e1ddd3';c.fillRect(0,0,w,h);
    for(let i=0;i<2200;i++){const v=140+Math.floor(random()*85);c.fillStyle=`rgba(${v},${v},${v},.15)`;c.fillRect(random()*w,random()*h,1,1);}
  },3,5);
  const brickMap = texture(256,256,(c,w,h) => {
    c.fillStyle='#c9bbad';c.fillRect(0,0,w,h);
    for(let row=0;row<10;row++)for(let col=-1;col<5;col++){
      const v=185+Math.floor(random()*34);c.fillStyle=`rgb(${v+11},${v+4},${v-5})`;
      c.fillRect(col*64+(row%2)*32+1,row*26+1,62,24);
    }
  },3,4);
  const reflectionMap = texture(128,256,(c,w,h) => {
    const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#b9cbd1');g.addColorStop(.42,'#839ba3');g.addColorStop(.6,'#afc0c4');g.addColorStop(1,'#50646b');c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle='rgba(238,242,236,.28)';c.beginPath();c.moveTo(0,0);c.lineTo(50,0);c.lineTo(128,170);c.lineTo(128,210);c.closePath();c.fill();
    c.fillStyle='rgba(36,56,47,.14)';for(let i=0;i<7;i++)c.fillRect(i*23,h*.73+(i%3)*9,16,80);
  });
  const asphalt = material('#8a9295',1,0,{map:asphaltMap});
  const paving = material('#ddd8cb',.94,0,{map:pavingMap});
  const curb = material('#d4d0c2',.92);
  const grass = material('#738263',1,0,{map:grassMap});
  const pathMaterial = material('#c4b49a',1,0,{map:stoneMap});
  const markings = material('#e8e2d1',.95);
  const steel = material('#3e4b49',.63,.52);
  const benchWood = material('#967359',.77);
  const bark = material('#766859',.98);
  const leaves = [material('#617552',.92),material('#75865d',.92),material('#84936c',.93)];
  for(const value of [benchWood,bark])value.userData.surface='wood';
  for(const value of [grass,...leaves])value.userData.surface='leaf';

  const skyMap = texture(512,256,(c,w,h) => {
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#aabfc9');g.addColorStop(.52,'#d3dcd9');g.addColorStop(1,'#e9e3d4');c.fillStyle=g;c.fillRect(0,0,w,h);
    for(const [x,y,rx,ry] of [[65,87,73,17],[130,76,54,16],[312,53,86,13],[365,62,62,18]]){
      const cloud=c.createRadialGradient(x,y,2,x,y,rx);cloud.addColorStop(0,'rgba(255,251,237,.45)');cloud.addColorStop(1,'rgba(255,251,237,0)');c.save();c.translate(x,y);c.scale(1,ry/rx);c.fillStyle=cloud;c.translate(-x,-y);c.fillRect(x-rx,y-rx,rx*2,rx*2);c.restore();
    }
  });
  const skyMaterial=new T.MeshBasicMaterial({map:skyMap,color:'#ffffff',depthWrite:false});materials.add(skyMaterial);
  const sky=addMesh(unitPlane,skyMaterial,root,0,24,-105,180,80,1);sky.name='outdoor-sky';sky.renderOrder=-4500;
  ground('park-lawn',142,30,-66,-6.53,grass,-4190);
  ground('park-walking-path',142,3.1,-56.4,-6.46,pathMaterial,-4185);
  const parkCrossPath=ground('path-toward-buildings',4.2,25,-66,-6.455,pathMaterial,-4184);parkCrossPath.position.x=10;
  ground('far-sidewalk',142,4,-49.4,-6.36,paving,-4110);
  ground('two-lane-road',142,16,-39,-6.55,asphalt,-4050);
  ground('cafe-sidewalk',142,10.7,-25.45,-6.36,paving,-3960);
  const curbEntries=[{x:0,y:-6.35,z:-30.9,sx:142,sy:.38,sz:.5},{x:0,y:-6.35,z:-47.1,sx:142,sy:.38,sz:.5}];
  instances('street-curbstones',unitBox,curb,curbEntries,-3950);
  const laneMarks=[];for(let x=-68;x<=68;x+=8)laneMarks.push({x,y:-6.515,z:-39,sx:4.5,sy:.025,sz:.17});
  for(const z of [-31.8,-46.2])laneMarks.push({x:0,y:-6.515,z,sx:142,sy:.025,sz:.12});
  for(let i=0;i<10;i++)laneMarks.push({x:10,y:-6.50,z:-32.5-i*1.45,sx:4.7,sy:.035,sz:.72});
  instances('road-lanes-and-crossing',unitBox,markings,laneMarks,-4040);
  const drainMaterial=material('#515957',.9);
  instances('road-drains',unitBox,drainMaterial,[-46,-18,15,44].map(x=>({x,y:-6.49,z:-30.6,sx:1.3,sy:.025,sz:.55})),-3949);

  // Five facades have shared instanced glazing, lintels and cornices.
  const facadeColours=['#c7b7a4','#d9c9b8','#bcae9d','#d3b9aa','#c2c4b8'];
  const facades=[[-49,19,29,-84],[-28,20,34,-85],[-5,23,25,-87],[21,24,32,-85],[47,23,28,-84]];
  const darkGlass=material('#70858b',.24,.23,{map:reflectionMap});
  const warmGlass=material('#a29b84',.35,.08,{map:reflectionMap});
  darkGlass.userData.surface=warmGlass.userData.surface='glass';
  const frameMaterial=material('#ddd7ca',.72,.03);
  const roofMaterial=material('#6e7776',.8,.18);
  const windowEntries=[],warmEntries=[],trimEntries=[],roofEntries=[],shopEntries=[];
  facades.forEach(([x,width,height,z],index)=>{
    const wallMat=material(facadeColours[index],.92,0,{map:index%2?brickMap:stoneMap});
    Object.assign(wallMat.userData,{photoFinish:'ashlar',ultraColor:facadeColours[index]});
    const building=addMesh(unitBox,wallMat,root,x,-6.5+height/2,z,width,height,10);building.name=`street-building-${index+1}`;building.renderOrder=-4320;
    const front=z+5.035,columns=4,rows=Math.floor((height-5)/5.3),spacing=width/(columns+1);
    const bandLevels=[-6.1,-1.4,height-6.5-.35];
    for(const y of bandLevels)trimEntries.push({x,y,z:front+.1,sx:width+.32,sy:.22,sz:.35});
    for(let row=0;row<rows;row++)for(let column=0;column<columns;column++){
      const wx=x-width/2+spacing*(column+1),wy=.9+row*5.2,wh=2.85,ww=2.25;
      const entry={x:wx,y:wy,z:front+.07,sx:ww,sy:wh,sz:1};
      (index+row+column)%7===0?warmEntries.push(entry):windowEntries.push(entry);
      for(const dx of [-ww/2-.07,ww/2+.07])trimEntries.push({x:wx+dx,y:wy,z:front+.12,sx:.12,sy:wh+.3,sz:.2});
      for(const dy of [-wh/2-.09,wh/2+.09])trimEntries.push({x:wx,y:wy+dy,z:front+.12,sx:ww+.25,sy:.13,sz:.26});
      trimEntries.push({x:wx,y:wy,z:front+.14,sx:.07,sy:wh,sz:.08});
      trimEntries.push({x:wx,y:wy-.1,z:front+.14,sx:ww,sy:.06,sz:.08});
    }
    for(let j=0;j<3;j++)shopEntries.push({x:x+(j-1)*width*.27,y:-3.8,z:front+.07,sx:width*.21,sy:4.05,sz:1});
    roofEntries.push({x,y:height-6.5+.14,z,sx:width+.5,sy:.32,sz:10.5});
    roofEntries.push({x:x-width*.2,y:height-5.5,z:z-1,sx:1.6,sy:2.0,sz:1.3});
    roofEntries.push({x:x+width*.3,y:height-5.95,z:z-1,sx:2.8,sy:1.1,sz:2.4});
  });
  instances('building-windows',unitPlane,darkGlass,windowEntries,-4310);
  instances('building-warm-windows',unitPlane,warmGlass,warmEntries,-4310);
  instances('ground-floor-shop-windows',unitPlane,darkGlass,shopEntries,-4310);
  instances('building-window-stonework',unitBox,frameMaterial,trimEntries,-4300);
  instances('building-roofs-and-chimneys',unitBox,roofMaterial,roofEntries,-4300);
  const awningMaterials=[material('#7b8d88',.96),material('#a87a72',.96),material('#8a8372',.96)];
  for(const value of awningMaterials)value.userData.surface='fabric';
  for(let i=0;i<3;i++){
    const [x,width,,z]=facades[i+1];const canopy=addMesh(unitBox,awningMaterials[i],root,x,-1.1,z+5.9,width*.82,.17,1.65);canopy.rotation.x=.13;canopy.renderOrder=-4290;
    addMesh(unitBox,awningMaterials[i],root,x,-1.33,z+6.71,width*.82,.42,.06).renderOrder=-4290;
  }

  // Tree crowns are a few smooth lobes, with denser silhouettes only off the crossing.
  const treeSites=[[-53,-59,1.08],[-36,-66,1.2],[-21,-62,.95],[-5,-69,1.15],[22,-63,1.1],[39,-67,1.18],[55,-58,.95]];
  const trunks=[],crowns=[[],[],[]],shrubs=[[],[],[]];
  treeSites.forEach(([x,z,scale],i)=>{
    trunks.push({x,y:-6.5+3.8*scale,z,sx:.35*scale,sy:7.6*scale,sz:.35*scale});
    for(let j=0;j<6;j++){
      const angle=j*2.4,radial=j===0?0:1.65*scale;
      crowns[(i+j)%3].push({x:x+Math.cos(angle)*radial,y:-6.5+(8.2+(j%3)*.9)*scale,z:z+Math.sin(angle)*radial,sx:(2.45+(j%2)*.25)*scale,sy:(2.7+(j%3)*.25)*scale,sz:2.3*scale});
    }
    for(let j=0;j<3;j++)shrubs[(i+j)%3].push({x:x+(j-1)*1.5*scale,y:-5.65,z:z+2.2,sx:1.1,sy:.9,sz:.85});
  });
  instances('park-tree-trunks',trunkGeometry,bark,trunks,-4170);
  const crownMeshes=crowns.map((entries,i)=>instances(`park-tree-crowns-${i}`,crownGeometry,leaves[i],entries,-4160));
  function cacheFacadeBounds(group){
    if(!options.facadeCulling)return;
    const box=new T.Box3();
    group.updateWorldMatrix(true,true);
    group.traverse(object=>{
      // Coarse crowns already follow the exterior quality and texture state.
      if(!object.isMesh||crownMeshes.includes(object))return;
      box.setFromObject(object);
      facadeBounds.push({object,center:box.getCenter(new T.Vector3()),half:box.getSize(new T.Vector3()).multiplyScalar(.5)});
    });
  }
  let exteriorDetails=null,ready=false,ultra=false,realGlass=null;
  function setQuality(level){
    if(canvasMode||disposed)return;
    ultra=level==='ultra';
    if(ultra&&!exteriorDetails){buildExteriorDetails();cacheFacadeBounds(exteriorDetails);}
    updateExterior();
    setTrafficDetail(ultra);
  }
  function updateExterior(){
    if(exteriorDetails)exteriorDetails.visible=ultra;
    if(canopies)canopies.visible=ready;
    for(const crown of crownMeshes)crown.visible=!ultra||!ready;
    for(const material of [darkGlass,warmGlass]){
      material.map=ultra&&realGlass?realGlass:reflectionMap;
    }
  }
  let canopies=null;
  function buildExteriorDetails(){
    exteriorDetails=new T.Group();
    exteriorDetails.name='street-architectural-detail';
    root.add(exteriorDetails);
    const moulding=[],rebates=[];
    for(const entry of [...windowEntries,...warmEntries]){
      const {x,y,z,sx,sy}=entry;
      moulding.push({x,y:y-sy*.52,z:z+.19,sx:sx+.52,sy:.15,sz:.48},
        {x,y:y+sy*.55,z:z+.11,sx:sx+.38,sy:.18,sz:.30});
      rebates.push({x:x-sx*.5,y,z:z+.028,sx:.11,sy:sy+.15,sz:.17},
        {x:x+sx*.5,y,z:z+.028,sx:.11,sy:sy+.15,sz:.17});
    }
    for(const [x,width,height,z] of facades){
      for(const y of [-1.72,height-7.25])moulding.push({x,y,z:z+5.20,sx:width+.30,sy:.29,sz:.56});
      for(const side of [-1,1]){
        moulding.push({x:x+side*(width*.5-.52),y:height*.5-6.5,z:z+5.10,sx:.87,sy:height,sz:.24});
      }
    }
    instances('facade-sills-and-cornices',unitBox,frameMaterial,moulding,-4295,exteriorDetails);
    const bronze=material('#524a3f',.52,.25);
    instances('recessed-window-frames',unitBox,bronze,rebates,-4294,exteriorDetails);
    instances('ground-floor-window-base',unitBox,frameMaterial,shopEntries.map(entry=>({
      x:entry.x,y:entry.y-1.82,z:entry.z+.12,sx:entry.sx+.2,sy:.2,sz:.36
    })),-4294,exteriorDetails);

    canopies=new T.Group();
    canopies.name='layered-tree-canopies';
    exteriorDetails.add(canopies);
    const branchettes=[],leafEntries=[[],[]],tints=[[],[]];
    const nearSites=[[-13.3,-28.6,1.04],[15.4,-30.5,.78]];
    const barkTone=material('#604d3b',.91);
    barkTone.userData.surface='wood';
    const axis=new T.Vector3(0,1,0),vector=new T.Vector3(),rotation=new T.Euler(),spin=new T.Quaternion();
    function branch(x,y,z,dx,dy,dz,r){
      vector.set(dx,dy,dz);
      const span=vector.length();
      rotation.setFromQuaternion(spin.setFromUnitVectors(axis,vector.normalize()));
      branchettes.push({x:x+dx*.5,y:y+dy*.5,z:z+dz*.5,sx:r,sy:span,sz:r,rx:rotation.x,ry:rotation.y,rz:rotation.z});
    }
    const lobes=crowns.flat();
    for(const [x,z,scale] of nearSites){
      branch(x,-6.46,z,.47,10.95*scale,-.18,.34*scale);
      for(let i=0;i<9;i++){
        const a=i*2.399963,span=2.0+(i%3)*.72,dx=Math.cos(a)*span, dz=Math.sin(a)*span;
        const y=-6.46+(6.7+(i%5)*.49)*scale;
        branch(x+.31,y,z,dx,2.7*scale,dz,(.14-(i%3)*.024)*scale);
        lobes.push({x:x+.31+dx,y:y+3.20*scale,z:z+dz,sx:2.35,sy:1.82,sz:1.77});
      }
    }
    for(const lobe of lobes){
      for(let i=0;i<19;i++){
        const angle=i*2.399963+lobe.x,h=(i+.5)/9.5-1,r=Math.sqrt(1-h*h);
        const size=.47+(i%7)*.086,index=i%2;
        leafEntries[index].push({x:lobe.x+Math.cos(angle)*r*lobe.sx,y:lobe.y+h*lobe.sy,
          z:lobe.z+Math.sin(angle)*r*lobe.sz,sx:lobe.sx*size,sy:lobe.sy*size,
          rx:Math.sin(angle)*.47,ry:angle,rz:Math.sin(angle*3)*.54});
        tints[index].push(.72+.27*(.5+.5*Math.sin(i*3.1+lobe.z)));
      }
    }
    instances('sidewalk-tree-branches',trunkGeometry,barkTone,branchettes,-4159,canopies);
    canopies.visible=false;
    if(!globalThis.document?.createElementNS)return;
    const loader=new T.TextureLoader(options.loadingManager);
    const map=loader.load(new URL('./assets/finishes/foliage.png',import.meta.url).href,()=>{
      if(disposed)return;
      ready=true;
      updateExterior();
    });
    map.colorSpace=T.SRGBColorSpace;textures.add(map);
    const leafCards=material('#d0dfa1',.95,0,{map,alphaTest:.33,side:T.DoubleSide});
    leafCards.userData.surface='leaf';
    for(let i=0;i<2;i++){
      const patch=geometry(unitPlane.clone()),uv=patch.attributes.uv;
      for(let v=0;v<uv.count;v++)uv.setX(v,uv.getX(v)*.488+i*.50+.006);
      const branches=instances('sunlit-leaf-clusters',patch,leafCards,leafEntries[i],-4160,canopies);
      for(let j=0;j<tints[i].length;j++){
        const shade=tints[i][j];
        branches.setColorAt(j,new T.Color().setRGB(shade,shade,.85*shade));
      }
    }
    const glassMap=loader.load(new URL('./assets/finishes/street-glass.png',import.meta.url).href,()=>{
      if(disposed)return;
      realGlass=glassMap;
      updateExterior();
    });
    glassMap.colorSpace=T.SRGBColorSpace;textures.add(glassMap);
  }
  shrubs.forEach((entries,i)=>instances(`park-shrubs-${i}`,crownGeometry,leaves[i],entries,-4150));
  const woodParts=[],benchFrames=[];
  for(const [x,z] of [[-26,-54.3],[-2,-54.3],[30,-54.3]]){
    for(let i=0;i<5;i++)woodParts.push({x,y:-4.85,z:z+(i-2)*.24,sx:5.2,sy:.12,sz:.20});
    for(let i=0;i<3;i++)woodParts.push({x,y:-4.4+i*.28,z:z-.67,sx:5.2,sy:.22,sz:.13});
    for(const dx of [-1.9,1.9]){
      benchFrames.push({x:x+dx,y:-5.67,z,sx:.18,sy:1.65,sz:.75});
      benchFrames.push({x:x+dx,y:-4.67,z:z-.65,sx:.13,sy:2.2,sz:.13});
    }
  }
  instances('park-bench-wood',unitBox,benchWood,woodParts,-4140);
  instances('park-bench-frames',unitBox,steel,benchFrames,-4140);
  const poleEntries=[],lampHeads=[],lampGlobes=[];
  for(const [x,z] of [[-45,-29.8],[-13,-49.8],[18,-29.8],[48,-49.8]]){
    poleEntries.push({x,y:-.95,z,sx:.10,sy:10.8,sz:.10});
    lampHeads.push({x,y:4.7,z,sx:.74,sy:.17,sz:.74});
    lampHeads.push({x,y:4.0,z,sx:.54,sy:.13,sz:.54});
    lampGlobes.push({x,y:4.35,z,sx:.42,sy:.55,sz:.42});
  }
  instances('street-lamp-poles',smallCylinder,steel,poleEntries,-3930);
  instances('street-lamp-caps',unitBox,steel,lampHeads,-3930);
  instances('street-lamp-glass',unitBox,material('#ece5d0',.55,.08),lampGlobes,-3930);
  cacheFacadeBounds(root);

  // All cars share their geometry. No vehicles or particles are spawned during update().
  const shape = new T.Shape();
  shape.moveTo(-3.35,.65);shape.lineTo(3.45,.65);shape.quadraticCurveTo(3.68,.65,3.68,.91);
  shape.lineTo(3.52,1.51);shape.lineTo(2.9,1.7);shape.lineTo(-2.9,1.76);
  shape.quadraticCurveTo(-3.57,1.7,-3.58,1.35);shape.lineTo(-3.58,.91);shape.quadraticCurveTo(-3.58,.65,-3.35,.65);
  const bodyGeometry=geometry(new T.ExtrudeGeometry(shape,{depth:2.75,bevelEnabled:true,bevelSize:.12,bevelThickness:.12,bevelSegments:1,curveSegments:3,steps:1}));bodyGeometry.translate(0,0,-1.375);
  const cabinShape=new T.Shape();cabinShape.moveTo(-1.95,1.73);cabinShape.lineTo(1.73,1.73);cabinShape.lineTo(.66,3.02);cabinShape.lineTo(-1.1,3.02);cabinShape.closePath();
  const cabinGeometry=geometry(new T.ExtrudeGeometry(cabinShape,{depth:2.31,bevelEnabled:false,curveSegments:1,steps:1}));cabinGeometry.translate(0,0,-1.155);
  const wheelGeometry=geometry(new T.CylinderGeometry(.66,.66,.30,12));wheelGeometry.rotateX(Math.PI/2);
  const hubGeometry=geometry(new T.CylinderGeometry(.34,.34,.315,10));hubGeometry.rotateX(Math.PI/2);
  const spokeGeometry=geometry(new T.BoxGeometry(.50,.075,.035));
  const tyre=material('#303636',.94),hub=material('#b8bdb9',.34,.73),carGlass=material('#8caaae',.19,.36);
  tyre.userData.surface='rubber';carGlass.userData.surface='glass';
  const headlight=material('#e7e7d9',.25,.05,{emissive:'#e8dfbf',emissiveIntensity:.15});
  const taillight=material('#b45e51',.31,.05,{emissive:'#802b20',emissiveIntensity:.08});
  const grille=material('#4d5353',.8,.2),plate=material('#d8d8cb',.75);
  const contactMap=texture(128,128,(c,w,h)=>{const g=c.createRadialGradient(w/2,h/2,4,w/2,h/2,w/2);g.addColorStop(0,'rgba(29,37,33,.35)');g.addColorStop(.65,'rgba(29,37,33,.16)');g.addColorStop(1,'rgba(29,37,33,0)');c.fillStyle=g;c.fillRect(0,0,w,h);});
  const contactMaterial=new T.MeshBasicMaterial({map:contactMap,transparent:true,depthWrite:false,opacity:.6});materials.add(contactMaterial);
  const parkShadows=treeSites.map(([x,z,scale])=>({x:x+.8,y:-6.435,z:z+.6,sx:7.5*scale,sy:6.8*scale,sz:1,rx:-Math.PI/2}));
  for(const x of [-26,-2,30])parkShadows.push({x,y:-6.435,z:-54.1,sx:6.0,sy:2.4,sz:1,rx:-Math.PI/2});
  instances('park-contact-shadows',unitPlane,contactMaterial,parkShadows,-4180);
  const carSpecs=mobile||canvasMode?[[-16,-35,1,'#758d95',5.2],[25,-43,-1,'#9c665b',4.7],[-57,-43,-1,'#c0b39b',4.7]]:[[-16,-35,1,'#758d95',5.2],[35,-35,1,'#8e997e',5.2],[22,-43,-1,'#9c665b',4.7],[-27,-43,-1,'#c0b39b',4.7],[-61,-35,1,'#a5a7a3',5.2]];
  const cars=[];const wheelPositions=[[-2.25,.72,-1.46],[-2.25,.72,1.46],[2.28,.72,-1.46],[2.28,.72,1.46]];
  carSpecs.forEach(([x,z,direction,color,speed],index)=>{
    const group=new T.Group();group.name=`street-car-${index+1}`;group.position.set(x,-6.50,z);group.rotation.y=direction<0?Math.PI:0;group.renderOrder=-4010;root.add(group);
    const paint=material(color,.29,.27);
    const body=addMesh(bodyGeometry,paint,group);addMesh(cabinGeometry,carGlass,group);
    addMesh(unitBox,paint,group,-.22,3.045,0,1.85,.10,2.40);
    // The B pillars and narrow sill keep glass from reading as one blue solid block.
    for(const zSide of [-1.176,1.176]){
      addMesh(unitBox,paint,group,-.20,2.36,zSide,.12,1.25,.06);
      addMesh(unitBox,paint,group,-.1,1.79,zSide,3.9,.10,.07);
    }
    const wheels=wheelPositions.map(([wx,wy,wz])=>({x:wx,y:wy,z:wz}));
    const tyres=instances('car-tyres',wheelGeometry,tyre,wheels,0,group);
    instances('car-wheel-hubs',hubGeometry,hub,wheels,0,group);
    const spokes=instances('car-wheel-spokes',spokeGeometry,grille,wheels,0,group);
    const lights=[{x:3.57,y:1.30,z:-.94,sx:.20,sy:.29,sz:.61},{x:3.57,y:1.30,z:.94,sx:.20,sy:.29,sz:.61}];
    instances('car-headlights',unitBox,headlight,lights,0,group);
    instances('car-rear-lights',unitBox,taillight,lights.map(l=>({...l,x:-3.55,y:1.28})),0,group);
    addMesh(unitBox,grille,group,3.65,.99,0,.04,.24,1.2);
    addMesh(unitBox,plate,group,-3.66,1.0,0,.025,.20,.65);
    const shadow=addMesh(unitPlane,contactMaterial,root,x,-6.505,z,8.1,4.3,1);shadow.rotation.x=-Math.PI/2;shadow.renderOrder=-4030;
    cars.push({group,body,tyres,wheels,shadow,spokes,direction,speed,rotation:0});
  });

  let detailedBody=null,detailedTyre=null;
  function setTrafficDetail(enabled){
    if(enabled&&!detailedBody){
      const panel=new T.Shape();
      panel.moveTo(-3.45,.48);
      for(const axle of [-2.25,2.28]){
        panel.lineTo(axle-.70,.48);
        panel.bezierCurveTo(axle-.74,1.69,axle+.74,1.69,axle+.70,.48);
      }
      panel.lineTo(3.42,.48);
      panel.quadraticCurveTo(3.6,.54,3.6,.82);
      panel.bezierCurveTo(3.60,1.39,3.18,1.56,2.72,1.59);
      panel.quadraticCurveTo(.24,1.83,-2.98,1.71);
      panel.bezierCurveTo(-3.49,1.64,-3.61,1.36,-3.58,.72);
      panel.quadraticCurveTo(-3.57,.54,-3.45,.48);
      detailedBody=geometry(new T.ExtrudeGeometry(panel,{depth:2.66,bevelEnabled:true,
        bevelSize:.09,bevelThickness:.10,bevelSegments:3,curveSegments:12,steps:1}));
      detailedBody.translate(0,0,-1.33);
      detailedTyre=geometry(new T.CylinderGeometry(.66,.66,.30,26));
      detailedTyre.rotateX(Math.PI/2);
      const ring=geometry(new T.TorusGeometry(.35,.038,6,24));
      const chrome=material('#b2afa7',.32,.72),rubberTrim=material('#343739',.74,.20);
      for(const car of cars){
        const details=new T.Group();details.name='street-car-trim';car.group.add(details);car.details=details;
        const trims=[],handles=[];
        for(const side of [-1,1]){
          trims.push({x:0,y:1.71,z:side*1.375,sx:6.48,sy:.045,sz:.027},
            {x:-.17,y:1.28,z:side*1.425,sx:.026,sy:.78,sz:.016},
            {x:.99,y:1.89,z:side*1.37,sx:.30,sy:.145,sz:.255,ry:side*.20});
          for(const x of [-1.34,.28])handles.push({x,y:1.46,z:side*1.427,sx:.24,sy:.046,sz:.034});
        }
        instances('door-lines-and-mirrors',unitBox,rubberTrim,trims,0,details);
        instances('door-handles',unitBox,chrome,handles,0,details);
        instances('polished-wheel-rims',ring,chrome,car.wheels.map(w=>({...w,z:w.z+Math.sign(w.z)*.152})),0,details);
      }
    }
    carGlass.color.set(enabled?'#526775':'#8caaae');
    for(const car of cars){
      car.body.geometry=enabled?detailedBody:bodyGeometry;
      car.tyres.geometry=enabled?detailedTyre:wheelGeometry;
      if(car.details)car.details.visible=enabled;
    }
  }

  root.updateMatrixWorld(true);
  const stats={cars:cars.length,buildings:facades.length,trees:treeSites.length,instancedMeshes:0,meshes:0,triangles:0};
  root.traverse(o=>{if(o.isMesh){stats.meshes++;if(o.isInstancedMesh)stats.instancedMeshes++;const count=o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count;stats.triangles+=count/3*(o.isInstancedMesh?o.count:1);}});
  const carCenter=new T.Vector3(),carHalfSize=new T.Vector3(4.4,2.2,2.5);
  let disposed=false;
  return {
    root,stats,setQuality,entry:new T.Vector3(10,-6.5,-20.2),sidewalkZ:-24.5,
    update(dt,visibleOutside) {
      if(disposed)return;
      dt=Math.min(.1,Math.max(0,Number(dt)||0));
      const canSee=typeof visibleOutside==='function'?visibleOutside:null;
      for(const {object,center,half} of facadeBounds)object.visible=!canSee||canSee(center,half);
      for(const car of cars){
        car.group.position.x+=dt*car.speed*car.direction;
        if(car.group.position.x>76)car.group.position.x=-76;
        else if(car.group.position.x<-76)car.group.position.x=76;
        car.shadow.position.x=car.group.position.x;
        car.rotation-=dt*car.speed/.66;
        carCenter.copy(car.group.position);carCenter.y+=1.15;
        car.group.visible=car.shadow.visible=!canSee||canSee(carCenter,carHalfSize);
        if(!car.group.visible)continue;
        for(let i=0;i<4;i++){
          const p=wheelPositions[i];transform.position.set(p[0],p[1],p[2]+(p[2]<0?-.17:.17));transform.rotation.set(0,0,car.rotation);transform.scale.set(1,1,1);transform.updateMatrix();car.spokes.setMatrixAt(i,transform.matrix);
        }
        car.spokes.instanceMatrix.needsUpdate=true;
      }
    },
    dispose(){if(disposed)return;disposed=true;root.removeFromParent();root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
  };
}
