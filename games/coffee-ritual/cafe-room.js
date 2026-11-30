/* Original procedural café environment. Text lives on objects inside the room. */
import { DRINKS } from './recipes.js?v=20261129-shifts';
import { createCafeDecor } from './cafe-decor.js?v=20261130-ultra';

export function createCafeRoom(T, options={}) {
  const root = new T.Group(); root.name = 'single-room-cafe';
  const mat = (color, roughness=.65, metalness=0, extra={}) => {
    const m=new T.MeshPhysicalMaterial({color,roughness,metalness,...extra});m.userData.surface=metalness>.5?'brass':'ceramic';return m;
  };
  const plaster=mat('#d2c3c3',.96), sage=mat('#b8a5aa',.88), deepSage=mat('#9f8990',.87);
  const oak=mat('#b7a08e',.63), lightOak=mat('#d1bba6',.49), walnut=mat('#6d5a50',.58);
  const stone=mat('#e0d9ce',.39), brass=mat('#b69c79',.29,.72), dark=mat('#3e3938',.65);
  const cream=mat('#e9e2d9',.36), terracotta=mat('#ac9194',.68), leafMat=mat('#61735a',.83);
  const upholstery=mat('#b49ba4',.94);
  for(const [surface,list] of [['plaster',[plaster,sage,deepSage]],['wood',[oak,lightOak,walnut]],['stone',[stone]],['darkMetal',[dark]],['leaf',[leafMat]],['fabric',[upholstery]]]){
    for(const m of list){m.name=`cafe-${surface}-${m.color.getHexString()}`;m.userData.surface=surface;}
  }
  for(const [material,finish,color] of [
    [plaster,'plaster','#d4aaa2'],[sage,'plaster','#ba9189'],[deepSage,'plaster','#986966'],
    [oak,'wood','#bb8357'],[lightOak,'wood','#d5a575'],[walnut,'wood','#855d47'],[stone,'worktop','#f0dfc9']
  ])Object.assign(material.userData,{photoFinish:finish,ultraColor:color});
  Object.assign(stone.userData,{screenReflection:true,screenContact:true,ultraRoughness:.29});
  const mesh=(g,m,p=root,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o;};
  const box=(w,h,d,m,p=root,x=0,y=0,z=0)=>mesh(new T.BoxGeometry(w,h,d),m,p,x,y,z);
  const cyl=(rt,rb,h,m,p=root,x=0,y=0,z=0,n=24)=>mesh(new T.CylinderGeometry(rt,rb,h,n),m,p,x,y,z);
  const sphere=(r,m,p=root,x=0,y=0,z=0)=>mesh(new T.SphereGeometry(r,12,8),m,p,x,y,z);
  function roundShape(w,h,r){const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;}
  function rounded(w,h,d,r,m,p=root,x=0,y=0,z=0){const g=new T.ExtrudeGeometry(roundShape(w,h,r),{depth:d-.02,bevelEnabled:true,bevelSize:.012,bevelThickness:.01,bevelSegments:1,curveSegments:3,steps:1});g.translate(0,0,-d/2+.01);return mesh(g,m,p,x,y,z);}
  function texture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;return t;}
  function paper(w,h,map,p=root,x=0,y=0,z=0,roughness=.9){const o=mesh(new T.PlaneGeometry(w,h),mat('#ffffff',roughness,0,{map,transparent:true}),p,x,y,z);o.material.userData.surface='paper';o.castShadow=false;return o;}
  function flatLabel(w,h,map,x,y,z){const o=paper(w,h,map,root,x,y,z);o.rotation.x=-Math.PI/2;return o;}
  function wrap(ctx,text,maxWidth){const words=String(text).split(/\s+/),lines=[];let line='';for(const word of words){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>maxWidth){lines.push(line);line=word;}else line=next;}if(line)lines.push(line);return lines;}

  // Small, deterministic surface maps add material detail without downloaded assets.
  let surfaceSeed=41737;
  const surfaceRandom=()=>((surfaceSeed=(Math.imul(surfaceSeed,1664525)+1013904223)>>>0)/4294967296);
  const grainMap=texture(256,256,(c,w,h)=>{
    c.fillStyle='#eee6df';c.fillRect(0,0,w,h);
    for(let i=0;i<150;i++){const y=surfaceRandom()*h;c.strokeStyle=`rgba(104,77,65,${.035+surfaceRandom()*.09})`;c.lineWidth=.35+surfaceRandom()*.9;c.beginPath();c.moveTo(0,y);c.bezierCurveTo(w*.27,y+Math.sin(i)*4,w*.72,y+Math.cos(i*1.7)*4,w,y);c.stroke();}
    for(let i=0;i<900;i++){c.fillStyle=surfaceRandom()>.5?'rgba(255,255,255,.10)':'rgba(77,52,43,.035)';c.fillRect(surfaceRandom()*w,surfaceRandom()*h,2+surfaceRandom()*13,.6);}
  });
  grainMap.wrapS=grainMap.wrapT=T.RepeatWrapping;grainMap.repeat.set(1,2);
  const surfaceNoise=texture(128,128,(c,w,h)=>{
    c.fillStyle='#d6d6d6';c.fillRect(0,0,w,h);
    for(let i=0;i<8000;i++){const value=170+Math.floor(surfaceRandom()*70);c.fillStyle=`rgb(${value},${value},${value})`;c.fillRect(surfaceRandom()*w,surfaceRandom()*h,1,1);}
  });
  surfaceNoise.colorSpace=T.NoColorSpace;surfaceNoise.wrapS=surfaceNoise.wrapT=T.RepeatWrapping;surfaceNoise.repeat.set(4,4);
  const plasterMap=texture(256,256,(c,w,h)=>{
    c.fillStyle='#f7f5f3';c.fillRect(0,0,w,h);
    for(let i=0;i<5000;i++){c.fillStyle=surfaceRandom()>.5?'rgba(85,69,67,.025)':'rgba(255,255,255,.14)';c.fillRect(surfaceRandom()*w,surfaceRandom()*h,1+surfaceRandom()*3,1+surfaceRandom()*3);}
  });
  plasterMap.wrapS=plasterMap.wrapT=T.RepeatWrapping;plasterMap.repeat.set(3,3);
  for(const material of [plaster,sage,deepSage]){material.map=plasterMap;material.roughnessMap=surfaceNoise;if(!options.canvas){material.bumpMap=surfaceNoise;material.bumpScale=.014;}}
  for(const material of [oak,lightOak,walnut]){material.map=grainMap;material.roughnessMap=surfaceNoise;if(!options.canvas){material.bumpMap=surfaceNoise;material.bumpScale=.006;}}
  const stoneMap=texture(256,256,(c,w,h)=>{
    c.fillStyle='#faf6f1';c.fillRect(0,0,w,h);
    for(let i=0;i<1900;i++){c.fillStyle=['rgba(99,80,74,.055)','rgba(178,141,133,.08)','rgba(255,255,255,.4)'][i%3];const r=.25+surfaceRandom()*1.6;c.fillRect(surfaceRandom()*w,surfaceRandom()*h,r,r);}
    c.strokeStyle='rgba(137,114,112,.09)';c.lineWidth=.75;
    for(let i=0;i<4;i++){const y=surfaceRandom()*h;c.beginPath();c.moveTo(0,y);c.bezierCurveTo(w*.28,y-30,w*.7,y+22,w,y-7);c.stroke();}
  });
  stoneMap.wrapS=stoneMap.wrapT=T.RepeatWrapping;stoneMap.repeat.set(3,1);
  stone.map=stoneMap;stone.roughnessMap=surfaceNoise;
  const clothMap=texture(128,128,(c,w,h)=>{
    c.fillStyle='#f6eeee';c.fillRect(0,0,w,h);c.lineWidth=.8;
    for(let i=0;i<128;i+=3){c.strokeStyle=i%2?'rgba(103,72,80,.12)':'rgba(255,255,255,.45)';c.beginPath();c.moveTo(i,0);c.lineTo(i,h);c.stroke();c.beginPath();c.moveTo(0,i);c.lineTo(w,i);c.stroke();}
  });
  clothMap.wrapS=clothMap.wrapT=T.RepeatWrapping;clothMap.repeat.set(3,3);upholstery.map=clothMap;upholstery.roughnessMap=surfaceNoise;

  // The rear facade is built around two real openings, never covered by a backdrop.
  const floorMap=texture(options.mobile?512:1024,options.mobile?512:1024,(c,w,h)=>{
    c.fillStyle='#b69e91';c.fillRect(0,0,w,h);const rowHeight=h/16;
    for(let row=0;row<16;row++){c.fillStyle=['#c1a89a','#cbb3a4','#bba092','#d2bbad'][row%4];c.fillRect(0,row*rowHeight,w,rowHeight-1);c.fillStyle='rgba(84,64,58,.36)';for(let col=-1;col<5;col++)c.fillRect(col*w/4+(row%2)*w/8,row*rowHeight,1,rowHeight);}
    c.globalAlpha=.16;c.strokeStyle='#765b50';c.lineWidth=.7;for(let i=0;i<270;i++){const y=surfaceRandom()*h;c.beginPath();c.moveTo(0,y);c.bezierCurveTo(w*.3,y+4,w*.7,y-3,w,y+1);c.stroke();}c.globalAlpha=1;
  });
  const floor=paper(31,33,floorMap,root,0,-6.5,-5.0);floor.name='cafe-wood-floor';floor.rotation.x=-Math.PI/2;floor.renderOrder=-3000;floor.material.transparent=false;floor.material.roughness=.57;floor.material.roughnessMap=surfaceNoise;floor.material.userData.surface='wood';
  const rearWalls=new T.Group();rearWalls.name='rear-wall-segments';root.add(rearWalls);
  const facadeZ=-20.2;
  const windowBounds=[-12.5,-2.9,-3.7,5.9],doorBounds=[8.2,11.8,-6.5,3.9];
  const [windowLeft,windowRight,windowBottom,windowTop]=windowBounds;
  const [doorLeft,doorRight,,doorTop]=doorBounds;
  function wallSegment(x0,x1,y0,y1){const wall=box(x1-x0,y1-y0,.32,plaster,rearWalls,(x0+x1)/2,(y0+y1)/2,facadeZ);wall.renderOrder=-2900;return wall;}
  wallSegment(-15.3,windowLeft,-6.5,9);wallSegment(windowRight,doorLeft,-6.5,9);wallSegment(doorRight,15.3,-6.5,9);
  wallSegment(windowLeft,windowRight,-6.5,windowBottom);wallSegment(windowLeft,windowRight,windowTop,9);wallSegment(doorLeft,doorRight,doorTop,9);
  const left=box(.32,15.5,31,plaster,root,-15.15,1.25,-4.8);left.renderOrder=-2900;
  const right=box(.32,15.5,31,sage,root,15.15,1.25,-4.8);right.renderOrder=-2900;
  // A closed roof and the wall behind the player keep the camera inside a room.
  // The façade retains its real window/door openings; this is not an outside sky lid.
  const ceilingMaterial=mat('#ddd7ce',.94,0,{side:T.DoubleSide});ceilingMaterial.userData.surface='plaster';ceilingMaterial.name='cafe-ceiling-plaster';
  const ceiling=box(30.7,.26,31.2,ceilingMaterial,root,0,9.13,-4.78);ceiling.name='cafe-solid-ceiling';ceiling.renderOrder=-2860;
  const backWall=box(30.6,15.5,.32,plaster,root,0,1.25,10.7);backWall.name='cafe-wall-behind-player';backWall.renderOrder=-2900;
  const corniceMaterial=mat('#c8beb2',.82);corniceMaterial.userData.surface='plaster';
  const cornices=new T.Group();cornices.name='cafe-ceiling-cornices';cornices.renderOrder=-2850;root.add(cornices);
  for(const z of [-19.91,10.41])box(30.0,.20,.20,corniceMaterial,cornices,0,8.88,z);
  for(const x of [-14.88,14.88])box(.20,.20,30.35,corniceMaterial,cornices,x,8.88,-4.75);
  for(const z of [-15.8,-5.5,5.0])box(29.8,.16,.12,corniceMaterial,cornices,0,8.9,z);
  const roomBounds={minX:-14.99,maxX:14.99,minY:-6.5,maxY:9,minZ:-20.04,maxZ:10.54};
  for(const [x0,x1,top] of [[-15,-12.5,-3.35],[-12.5,-2.9,-3.84],[-2.9,8.12,-3.35],[11.88,15,-3.35]]){
    box(x1-x0,top+6.4,.08,deepSage,root,(x0+x1)/2,(top-6.4)/2,-19.98).renderOrder=-2890;
    box(x1-x0,.12,.18,walnut,root,(x0+x1)/2,top,-19.87).renderOrder=-2880;
    box(x1-x0,.17,.14,walnut,root,(x0+x1)/2,-6.32,-19.88).renderOrder=-2880;
  }
  box(.15,3.1,30,deepSage,root,14.94,-4.9,-4.8).renderOrder=-2890;
  box(.18,.12,30,walnut,root,14.8,-3.35,-4.8).renderOrder=-2880;

  // A low-opacity pane preserves the real street view without a transmission pass.
  const glassMaterial=mat('#c2d8dc',.085,.12,{transparent:true,opacity:options.canvas?.045:.085,depthWrite:false,side:T.DoubleSide,envMapIntensity:.72});
  glassMaterial.userData.surface='glass';
  const windowGroup=new T.Group();windowGroup.name='cafe-window';windowGroup.position.set(-7.7,1.1,-20.02);root.add(windowGroup);
  const windowGlass=mesh(new T.PlaneGeometry(9.48,9.48),glassMaterial,windowGroup,0,0,.04);windowGlass.name='cafe-window-glass';windowGlass.castShadow=false;windowGlass.receiveShadow=false;windowGlass.renderOrder=-2800;
  for(const x of [-4.8,0,4.8])box(.17,9.7,.31,walnut,windowGroup,x,0,.13).renderOrder=-2790;
  for(const y of [-4.8,0,4.8])box(9.7,.18,.31,walnut,windowGroup,0,y,.13).renderOrder=-2790;
  box(10,.25,.75,stone,windowGroup,0,-4.86,.28).renderOrder=-2790;
  for(const x of [-4.67,4.67])box(.035,9.35,.045,brass,windowGroup,x,0,.30).renderOrder=-2785;

  // Glass entrance on an actual hinge: the same opening connects street and cafe.
  const doorFrame=new T.Group();doorFrame.name='cafe-entry-door';doorFrame.position.set(10,-1.3,-20.02);root.add(doorFrame);
  for(const x of [-1.82,1.82])box(.19,10.6,.32,walnut,doorFrame,x,0,.07).renderOrder=-2780;
  box(3.83,.20,.32,walnut,doorFrame,0,5.25,.07).renderOrder=-2780;
  const threshold=box(3.58,.07,.58,stone,doorFrame,0,-5.16,.10);threshold.renderOrder=-2780;
  const doorHinge=new T.Group();doorHinge.name='entry-door-hinge';doorHinge.userData.dynamic=true;doorHinge.position.set(-1.65,-5.15,.12);doorFrame.add(doorHinge);
  const doorLeaf=new T.Group();doorLeaf.name='entry-door-leaf';doorLeaf.position.set(1.65,5.15,0);doorHinge.add(doorLeaf);
  for(const x of [-1.57,1.57])box(.16,10.26,.17,walnut,doorLeaf,x,0,0).renderOrder=-2760;
  for(const y of [-5.05,.25,5.05])box(3.14,.16,.17,walnut,doorLeaf,0,y,0).renderOrder=-2760;
  const doorPane=mesh(new T.PlaneGeometry(3.0,9.96),glassMaterial,doorLeaf,0,0,0);doorPane.name='cafe-door-glass';doorPane.castShadow=false;doorPane.receiveShadow=false;doorPane.renderOrder=-2770;
  box(3.12,.86,.12,deepSage,doorLeaf,0,-4.54,.01).renderOrder=-2760;
  const doorHandle=cyl(.055,.055,.82,brass,doorLeaf,1.28,-.36,.18,12);doorHandle.renderOrder=-2750;
  for(const y of [-.68,-.04]){const mount=box(.065,.065,.15,brass,doorLeaf,1.28,y,.12);mount.renderOrder=-2750;}
  const openSign=texture(384,192,(c,w,h)=>{c.fillStyle='#fff0f4';c.fillRect(0,0,w,h);c.strokeStyle='#b56f8d';c.lineWidth=5;c.strokeRect(10,10,w-20,h-20);c.fillStyle='#733f59';c.font='bold 39px Georgia';c.textAlign='center';c.fillText('ОТКРЫТО',w/2,104);});
  paper(1.65,.82,openSign,doorLeaf,0,1.8,.12).renderOrder=-2750;
  const door={frame:doorFrame,hinge:doorHinge,leaf:doorLeaf,glass:doorPane,openingAngle:-1.48};

  // A framed, physical menu replaces the print between the window and door.
  // Its cup diagrams use the game's recipe proportions, without implying real millilitres.
  const menuDescriptions={
    espresso:['Эспрессо без добавок','Ручка вправо → затем в центр'],
    americano:['Эспрессо + вода','Долей воду в готовый эспрессо'],
    cappuccino:['Эспрессо + молоко + пена','Добавь вспененное молоко']
  };
  const menuMap=texture(1024,1280,(c,w,h)=>{
    c.fillStyle='#fff0f4';c.fillRect(0,0,w,h);c.strokeStyle='#d39bad';c.lineWidth=3;
    c.beginPath();c.roundRect(28,28,w-56,h-56,22);c.stroke();
    c.fillStyle='#9d607c';c.textAlign='center';c.font='27px Arial';c.fillText('МАЛЕНЬКАЯ КОФЕЙНЯ',w/2,99);
    c.fillStyle='#4e2d3c';c.font='bold 91px Georgia';c.fillText('МЕНЮ',w/2,203);
    c.strokeStyle='#d39bad';c.lineWidth=2;c.beginPath();c.moveTo(76,242);c.lineTo(w-76,242);c.stroke();
    const rowHeight=(h-440)/DRINKS.length;
    DRINKS.forEach((drink,i)=>{
      const y=281+i*rowHeight+(rowHeight-180)/2,x=114,cupY=y+21,cupW=112,cupH=117;
      const total=drink.coffee+(drink.water||0)+drink.milk+drink.foam;
      c.save();c.beginPath();c.roundRect(x,cupY,cupW,cupH,15);c.clip();
      let bottom=cupY+cupH;
      for(const [amount,color] of [[drink.coffee,'#8b5c48'],[drink.water||0,'#a9cbd6'],[drink.milk,'#f4d8b6'],[drink.foam,'#fffdf5']]){
        if(amount<=0)continue;
        const height=amount/Math.max(1,total)*(cupH-9);bottom-=height;c.fillStyle=color;c.fillRect(x,bottom,cupW,height+1);
      }
      c.restore();c.strokeStyle='#733f59';c.lineWidth=4;c.beginPath();c.roundRect(x,cupY,cupW,cupH,15);c.stroke();
      c.beginPath();c.arc(x+cupW+9,cupY+51,25,-Math.PI/2,Math.PI/2);c.stroke();
      c.beginPath();c.moveTo(x-12,cupY+cupH+13);c.lineTo(x+cupW+19,cupY+cupH+13);c.stroke();
      c.textAlign='left';c.fillStyle='#4e2d3c';c.font='bold 49px Georgia';c.fillText(drink.label,291,y+49,455);
      c.textAlign='right';c.font='35px Arial';c.fillText(`${drink.price} ₽`,w-86,y+49,170);c.textAlign='left';
      c.font='31px Arial';c.fillStyle='#733f59';const detail=menuDescriptions[drink.id]||[];
      detail.forEach((line,j)=>c.fillText(line,291,y+103+j*43,650));
      if(i<DRINKS.length-1){const divider=281+(i+1)*rowHeight-12;c.strokeStyle='#e7bdcf';c.lineWidth=2;c.beginPath();c.moveTo(78,divider);c.lineTo(w-78,divider);c.stroke();}
    });
    c.textAlign='center';c.fillStyle='#733f59';c.font='25px Arial';c.fillText('Любой эспрессо можно дополнить водой или молоком',w/2,h-168,884);
    c.font='bold 29px Arial';c.fillText('ПАР  ←  НАГРЕВ  →  ЭСПРЕССО',w/2,h-122,884);
    c.fillStyle='#9d607c';c.font='25px Arial';c.fillText('Перед доливом и выдачей верни ручку в центр',w/2,h-76,884);
  });
  const menuCard=new T.Group();menuCard.name='cafe-drink-menu';menuCard.position.set(2,2.2,-19.88);menuCard.userData.action='menu';root.add(menuCard);
  rounded(5.65,7,.17,.08,walnut,menuCard).renderOrder=-2780;
  paper(5.28,6.62,menuMap,menuCard,0,0,.10).renderOrder=-2770;
  for(const y of [-1.4,-3.8]){box(5.5,.18,1.1,lightOak,root,1.3,y,-19.3).renderOrder=-2700;for(const x of [-1,3.5])box(.12,.8,.64,walnut,root,x,y-.45,-19.5).renderOrder=-2700;}
  for(let i=0;i<5;i++){const x=-.6+i*.91;const m=i%2?terracotta:cream;cyl(.27,.28,.67,m,root,x,-1.03,-19.12,18);cyl(.28,.28,.055,walnut,root,x,-.666,-19.12,18);}
  for(let i=0;i<4;i++){const x=-.2+i*.88;rounded(.55,.82,.24,.05,[sage,cream,terracotta,lightOak][i],root,x,-3.29,-19.1);}

  function chair(x,z,angle=0){const g=new T.Group();g.position.set(x,-6.5,z);g.rotation.y=angle;root.add(g);rounded(1.65,.25,1.6,.18,upholstery,g,0,2.15,0);rounded(1.65,1.65,.2,.2,upholstery,g,0,3.02,-.68);for(const sx of [-.59,.59])for(const sz of [-.55,.55]){const leg=box(.12,2.03,.12,walnut,g,sx,1.03,sz);leg.rotation.z=-sx*.06;}return g;}
  function table(x,z){const g=new T.Group();g.position.set(x,-6.5,z);root.add(g);cyl(2.0,2.0,.22,lightOak,g,0,4.0,0,32);cyl(.15,.20,3.8,dark,g,0,1.95,0,16);cyl(.9,1.04,.14,dark,g,0,.1,0,24);return g;}
  table(-9,-10.8);chair(-11.7,-10.8,Math.PI/2);chair(-6.5,-10.9,-Math.PI/2);
  table(-3,-15.3);chair(-3,-12.6,Math.PI);chair(-5.65,-15.3,Math.PI/2);
  table(9,-11.2);chair(11.6,-11.1,-Math.PI/2);chair(6.35,-11.2,Math.PI/2);
  // A rug separates the seating area from the work counter without blocking the path.
  const rugMap=texture(512,512,(c,w,h)=>{c.fillStyle='#a98e98';c.fillRect(0,0,w,h);c.strokeStyle='#d1bfc1';c.lineWidth=18;c.strokeRect(25,25,w-50,h-50);c.lineWidth=3;c.strokeRect(51,51,w-102,h-102);for(let i=0;i<12;i++){c.beginPath();c.moveTo(70,78+i*32);c.lineTo(w-70,78+i*32);c.stroke();}});
  const rug=flatLabel(10.6,7.8,rugMap,-7,-6.485,-12.6);rug.renderOrder=-2990;rug.material.userData.surface='fabric';

  function plant(x,z,size=1){const g=new T.Group();g.position.set(x,-6.5,z);g.scale.setScalar(size);root.add(g);cyl(.78,.58,1.2,terracotta,g,0,.6,0,24);cyl(.72,.72,.05,mat('#524331',.95),g,0,1.2,0,20);for(let i=0;i<8;i++){const a=i*2.39996,h=2.3+(i%3)*.45;const stem=cyl(.025,.04,h-1.1,leafMat,g,Math.cos(a)*.13,(h+1.1)/2,Math.sin(a)*.13,8);stem.rotation.z=Math.cos(a)*.12;const leaf=sphere(.58,leafMat,g,Math.cos(a)*.48,h,Math.sin(a)*.48);leaf.scale.set(.54,1.35,.20);leaf.rotation.z=-Math.cos(a)*.8;leaf.rotation.y=-a;}return g;}
  plant(-13,-17,1.3);plant(13,-15.8,1.15);
  const decor=createCafeDecor(T);root.add(decor.root);

  // Pendant pools are economical unshadowed spotlights; only the sun owns a shadow map.
  const poolMap=texture(128,128,(c,w,h)=>{const g=c.createRadialGradient(w/2,h/2,2,w/2,h/2,w/2);g.addColorStop(0,'rgba(255,226,175,.40)');g.addColorStop(.42,'rgba(255,226,175,.16)');g.addColorStop(1,'rgba(255,226,175,0)');c.fillStyle=g;c.fillRect(0,0,w,h);});
  const lampFixtures=[];
  [[-8,-10],[3,-14],[9,-8.5]].forEach(([x,z],index)=>{
    const group=new T.Group();group.name=`cafe-pendant-${index}`;group.userData.dynamic=true;group.position.set(x,8.98,z);root.add(group);
    cyl(.025,.025,3.08,dark,group,0,-1.54,0,8);
    const shade=mesh(new T.CylinderGeometry(.7,1.15,1,options.mobile?16:24,1,true),terracotta,group,0,-3.58,0);
    const glowMaterial=mat('#fff0d5',.38,0,{emissive:'#ffd399',emissiveIntensity:1.05});
    const glow=cyl(.95,.95,.035,glowMaterial,group,0,-4.09,0,options.mobile?16:24);glow.castShadow=false;glow.userData.dynamic=true;
    const rim=mesh(new T.TorusGeometry(1.12,.035,5,options.mobile?18:28),brass,group,0,-4.075,0);rim.rotation.x=Math.PI/2;
    const light=new T.SpotLight(0xffd9aa,260,21,.76,.78,2);light.name=`pendant-light-${index}`;light.position.set(0,-4.16,0);light.castShadow=false;light.visible=!options.canvas&&(!options.mobile||index!==1);group.add(light);
    const target=new T.Object3D();target.position.set(0,-15.48,0);group.add(target);light.target=target;
    const poolMaterial=new T.MeshBasicMaterial({map:poolMap,transparent:true,opacity:options.canvas?.7:.18,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
    const pool=mesh(new T.PlaneGeometry(13,13),poolMaterial,root,x,-6.465,z);pool.name=`pendant-light-pool-${index}`;pool.rotation.x=-Math.PI/2;pool.renderOrder=-2980;pool.castShadow=false;pool.receiveShadow=false;pool.userData.dynamic=true;
    lampFixtures.push({group,shade,light,target,glow,pool,baseIntensity:260,x,z,index});
  });
  function update(dt,elapsed,{doorOpen=false}={}){
    dt=Math.max(0,Math.min(.2,Number(dt)||0));const time=Number.isFinite(elapsed)?elapsed:0;
    const desired=doorOpen?door.openingAngle:0;doorHinge.rotation.y+=(desired-doorHinge.rotation.y)*(1-Math.exp(-dt*(doorOpen?9:4.5)));
    if(Math.abs(desired-doorHinge.rotation.y)<.0001)doorHinge.rotation.y=desired;
    for(const fixture of lampFixtures){
      const sway=.008*Math.sin(time*.34+fixture.index*1.9),pulse=1+.016*Math.sin(time*.43+fixture.index*1.7)+.006*Math.sin(time*.17+fixture.index);
      fixture.group.rotation.z=sway;fixture.group.rotation.x=.004*Math.sin(time*.28+fixture.index*1.3);
      fixture.light.intensity=fixture.baseIntensity*pulse;fixture.glow.material.emissiveIntensity=1.05*pulse;
      fixture.pool.position.x=fixture.x+Math.sin(sway)*15.48;fixture.pool.position.z=fixture.z-Math.sin(fixture.group.rotation.x)*15.48;
      fixture.pool.material.opacity=(options.canvas?.7:.18)*pulse;
    }
  }

  // Group distant room objects behind the bar in the Canvas compatibility painter.
  // Explicit floor/wall orders remain even farther back; WebGL still uses depth normally.
  const roomBackground=new T.Group();roomBackground.name='cafe-background';roomBackground.renderOrder=-2000;
  const backdropChildren=[...root.children];root.add(roomBackground);for(const child of backdropChildren)roomBackground.add(child);

  // The bar itself. Its working surface is the coordinate origin for all tools.
  const millwork=deepSage.clone();Object.assign(millwork.userData,{photoFinish:'wood',ultraColor:'#775237'});
  const counterBody=box(13.95,6.18,4.65,millwork,root,0,-3.34,.4);counterBody.renderOrder=-1100;
  const top=rounded(14.35,.22,4.9,.16,stone,root,0,-.11,.4);top.renderOrder=-1000;
  const rim=box(14.25,.13,.09,brass,root,0,-.29,2.86);rim.renderOrder=-1050;
  const fronts=new T.InstancedMesh(new T.BoxGeometry(.12,5.1,.1),lightOak,55);const dummy=new T.Object3D();
  for(let i=0;i<55;i++){dummy.position.set(-6.8+i*.25,-3.35,2.777);dummy.updateMatrix();fronts.setMatrixAt(i,dummy.matrix);}fronts.renderOrder=-1090;fronts.castShadow=true;root.add(fronts);

  let fluting=null;
  function setQuality(level){
    const ultra=level==='ultra'&&!options.canvas;
    if(ultra&&!fluting){
      const ribs=new T.ExtrudeGeometry(roundShape(.167,.145,.026),{depth:5.96,bevelEnabled:false,curveSegments:3});
      ribs.rotateX(-Math.PI/2);ribs.translate(0,-2.98,0);
      fluting=new T.InstancedMesh(ribs,lightOak,55);
      for(let i=0;i<55;i++){
        dummy.position.set(-6.8+i*.25,-3.36,2.76);dummy.updateMatrix();fluting.setMatrixAt(i,dummy.matrix);
      }
      fluting.castShadow=true;fluting.receiveShadow=true;fluting.renderOrder=fronts.renderOrder;root.add(fluting);
      const profile=[[.53,.54],[.62,.53],[.68,.49],[.71,.42],[1.09,-.35],[1.14,-.44],[1.15,-.48],[1.13,-.50],[1.105,-.46]];
      const spun=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),72);
      const lacquer=new T.MeshPhysicalMaterial({color:'#b98175',metalness:.24,roughness:.32,clearcoat:.76,clearcoatRoughness:.15,side:T.DoubleSide});
      const diffuserRim=new T.TorusGeometry(1.132,.031,8,72);
      const litGlass=new T.MeshStandardMaterial({color:'#fff2d5',emissive:'#ffbc69',emissiveIntensity:2.8,roughness:.24});
      for(const fixture of lampFixtures){
        fixture.diffuserRim=mesh(diffuserRim,litGlass,fixture.group,0,-4.07,0);
        fixture.diffuserRim.rotation.x=Math.PI/2;fixture.diffuserRim.castShadow=false;
        fixture.ultraShade=mesh(spun,lacquer,fixture.group,0,-3.58,0);
        fixture.ultraShade.castShadow=false;
      }
    }
    fronts.visible=!ultra;if(fluting)fluting.visible=ultra;
    for(const fixture of lampFixtures){
      fixture.shade.visible=!ultra;if(fixture.diffuserRim)fixture.diffuserRim.visible=ultra;
      if(fixture.ultraShade)fixture.ultraShade.visible=ultra;
    }
  }

  // Service tray: cups placed here can be collected by a waiting guest.
  const serviceSpot=new T.Vector3(5,.12,.3);
  const serviceTray=new T.Group();serviceTray.name='service-tray';serviceTray.position.set(5,.06,.3);serviceTray.userData.action='serve';root.add(serviceTray);
  const tray=rounded(1.9,.08,1.7,.16,walnut,serviceTray);tray.renderOrder=-900;
  const liner=rounded(1.68,.015,1.48,.12,cream,serviceTray,0,.046,0);liner.renderOrder=-890;
  const servingRing=mesh(new T.TorusGeometry(.51,.012,5,36),brass,serviceTray,0,.065,0);servingRing.rotation.x=Math.PI/2;
  const serviceLabel=texture(512,160,(c,w,h)=>{c.fillStyle='#733f59';c.fillRect(0,0,w,h);c.fillStyle='#fff0f4';c.font='bold 54px Arial';c.textAlign='center';c.fillText('ВЫДАЧА',w/2,105);});
  const sl=paper(1.3,.40,serviceLabel,serviceTray,0,.016,.86);sl.rotation.x=-.12;

  // An order card is attached to the back of the tray, rather than to the screen.
  const orderCanvas=document.createElement('canvas');orderCanvas.width=768;orderCanvas.height=384;const orderCtx=orderCanvas.getContext('2d');
  const orderTexture=new T.CanvasTexture(orderCanvas);orderTexture.colorSpace=T.SRGBColorSpace;
  const orderStand=rounded(2.10,1.06,.07,.08,walnut,serviceTray,0,.64,-.85);orderStand.rotation.x=-.2;
  const orderPaper=paper(1.98,.96,orderTexture,serviceTray,0,.65,-.795);orderPaper.rotation.x=-.2;
  let orderTitle='',orderSubtitle='';
  function setOrder(text='Кофе, пожалуйста',subtext=''){
    text=String(text);subtext=String(subtext);if(text===orderTitle&&subtext===orderSubtitle)return;
    orderTitle=text;orderSubtitle=subtext;
    const c=orderCtx,w=768,h=384;c.fillStyle='#fff0f4';c.fillRect(0,0,w,h);
    c.strokeStyle='#d39bad';c.lineWidth=2;c.strokeRect(15,15,w-30,h-30);
    c.fillStyle='#9d607c';c.font='25px Arial';c.textAlign='center';c.fillText('ДЛЯ ГОСТЯ',w/2,60);
    c.fillStyle='#4e2d3c';let size=60,lines=[];
    do{c.font=`bold ${size}px Georgia`;lines=wrap(c,text,680);if(lines.length<=2||size<=38)break;size-=2;}while(size>=38);
    lines=lines.slice(0,2);const firstY=subtext?(lines.length===1?164:139):(lines.length===1?211:177);
    lines.forEach((line,i)=>c.fillText(line,w/2,firstY+i*64,680));
    if(subtext){c.fillStyle='#733f59';c.font='31px Arial';const details=wrap(c,subtext,670).slice(0,2);details.forEach((line,i)=>c.fillText(line,w/2,270+i*42,670));}
    orderTexture.needsUpdate=true;
  }
  setOrder('Гость скоро придёт');

  // Knock box, with an open dark interior and a rubber-covered bar.
  const knockBox=new T.Group();knockBox.name='knock-box';knockBox.position.set(2.75,0,1.75);knockBox.userData.action='knock';root.add(knockBox);
  rounded(.87,.065,.8,.08,dark,knockBox,0,.04,0);
  for(const x of [-.42,.42])rounded(.07,.46,.79,.025,terracotta,knockBox,x,.27,0);
  for(const z of [-.36,.36])rounded(.78,.46,.07,.025,terracotta,knockBox,0,.27,z);
  const knockBar=cyl(.07,.07,.95,mat('#442b39',.98),knockBox,0,.44,0,14);knockBar.rotation.z=Math.PI/2;
  const knockLabel=texture(384,96,(c,w,h)=>{c.fillStyle='#ae6585';c.fillRect(0,0,w,h);c.fillStyle='#fff0f4';c.font='bold 37px Arial';c.textAlign='center';c.fillText('СБРОС КОФЕ',w/2,63);});
  paper(.67,.17,knockLabel,knockBox,0,.28,.404);

  // A little radio controls the sound in the room.
  const radio=new T.Group();radio.name='table-radio';radio.position.set(-5.55,.02,-.6);radio.rotation.y=.12;radio.userData.action='sound';root.add(radio);
  rounded(.98,.64,.49,.08,lightOak,radio,0,.34,0);
  rounded(.47,.43,.025,.1,dark,radio,-.19,.34,.263);
  const speakerSlats=new T.InstancedMesh(new T.BoxGeometry(.34,.012,.015),lightOak,9);for(let i=0;i<9;i++){dummy.position.set(-.19,.18+i*.04,.281);dummy.updateMatrix();speakerSlats.setMatrixAt(i,dummy.matrix);}radio.add(speakerSlats);
  const radioKnob=cyl(.11,.11,.065,brass,radio,.28,.24,.29,24);radioKnob.rotation.x=Math.PI/2;radio.userData.knob=radioKnob;
  const radioLed=sphere(.035,mat('#7e8b61',.35,0,{emissive:'#bad68a',emissiveIntensity:0}),radio,.28,.49,.267);
  const antenna=cyl(.014,.014,.78,brass,radio,.28,1.02,-.13,8);antenna.rotation.z=-.22;
  const radioMap=texture(384,96,(c,w,h)=>{c.fillStyle='#dca1b8';c.fillRect(0,0,w,h);c.fillStyle='#4e2d3c';c.font='bold 37px Arial';c.textAlign='center';c.fillText('РАДИО',w/2,63);});
  paper(.32,.10,radioMap,radio,.28,.38,.272);
  function setSound(enabled){radioLed.material.emissiveIntensity=enabled?1:0;radioLed.material.color.set(enabled?'#b8ce91':'#708064');radioKnob.rotation.y=enabled?-.5:0;}

  // A menu booklet gives the player a nearby object to open, clear of the milk tools.
  const helpCard=new T.Group();helpCard.name='little-menu-book';helpCard.position.set(3.65,.03,2.12);helpCard.rotation.y=-.12;helpCard.userData.action='menu';root.add(helpCard);
  rounded(.72,.055,.63,.035,cream,helpCard,0,0,0);
  const helpMap=texture(512,448,(c,w,h)=>{c.fillStyle='#733f59';c.fillRect(0,0,w,h);c.strokeStyle='#e7bdcf';c.lineWidth=5;c.strokeRect(25,25,w-50,h-50);c.fillStyle='#fff2f7';c.font='bold 81px Georgia';c.textAlign='center';c.fillText('МЕНЮ',w/2,176);c.font='31px Arial';c.fillText('Кофе · вода · молоко',w/2,244);c.fillStyle='#e7bdcf';c.font='25px Arial';c.fillText('Ручка: пар / нагрев / кофе',w/2,294,442);c.font='28px Arial';c.fillText('Нажми, чтобы открыть',w/2,354);});
  const helpCover=paper(.70,.61,helpMap,helpCard,0,.031,0);helpCover.rotation.x=-Math.PI/2;

  // A low, gently tilted counter card stays below the sightline to the dosing cup.
  const statusBoard=new T.Group();statusBoard.name='counter-instructions';statusBoard.position.set(-2.60,.29,2.10);statusBoard.rotation.x=-1.20;statusBoard.userData.action='help';root.add(statusBoard);
  const statusBacking=rounded(3.65,1.19,.10,.07,walnut,statusBoard);statusBacking.name='status-board-backing';statusBacking.renderOrder=-820;
  const statusCanvas=document.createElement('canvas');statusCanvas.width=1095;statusCanvas.height=345;const statusCtx=statusCanvas.getContext('2d');
  const statusTexture=new T.CanvasTexture(statusCanvas);statusTexture.colorSpace=T.SRGBColorSpace;
  const statusFace=paper(3.48,1.08,statusTexture,statusBoard,0,0,.059);statusFace.name='status-board-text';statusFace.renderOrder=-819;
  let currentText='Включи кофемашину',currentSub='Нажми на её кнопку питания',currentMode='Нагрев',shiftHeader=null;
  const shiftMoney=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2});
  function redrawStatus(){const c=statusCtx,w=1095,h=345;c.fillStyle='#733f59';c.fillRect(0,0,w,h);c.fillStyle='#e7bdcf';c.font=shiftHeader?'28px Arial':'23px Arial';c.textAlign='left';c.fillText(shiftHeader?.left||'МАЛЕНЬКИЙ КОФЕЙНЫЙ РИТУАЛ',38,43,530);c.textAlign='right';c.fillStyle='#ffd9e8';c.fillText(shiftHeader?.right||currentMode.toLocaleUpperCase('ru'),w-38,43,460);c.textAlign='left';c.fillStyle='#fff4f8';c.font='bold 60px Georgia';const main=wrap(c,currentText,w-76).slice(0,2);main.forEach((line,i)=>c.fillText(line,38,105+i*65));c.fillStyle='#f2d6e1';c.font='44px Arial';const sub=wrap(c,currentSub,w-76).slice(0,2);sub.forEach((line,i)=>c.fillText(line,38,230+i*50));statusTexture.needsUpdate=true;}
  function updateStatus(text,subtext=''){currentText=String(text);currentSub=String(subtext);redrawStatus();}
  function setMode(text){currentMode=String(text);redrawStatus();}
  function setShift(summary){
    let next=null;
    if(summary){
      const seconds=Math.max(0,Math.ceil(Number(summary.remaining)||0)),time=`${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;
      next={left:`СМЕНА ${Number(summary.number)||1} · ${time}`,right:`КОФЕ: ${Number(summary.sold)||0} · ${shiftMoney.format(Number(summary.revenue)||0)} ₽`};
    }
    if(next?.left===shiftHeader?.left&&next?.right===shiftHeader?.right)return;
    shiftHeader=next;redrawStatus();
  }
  redrawStatus();

  const modePlaque=new T.Group();modePlaque.name='recipe-marker';modePlaque.position.set(2.60,.045,.95);root.add(modePlaque);
  rounded(.83,.05,.43,.025,lightOak,modePlaque);
  const markerMap=texture(512,240,(c,w,h)=>{c.fillStyle='#e7b8c8';c.fillRect(0,0,w,h);c.fillStyle='#4e2d3c';c.font='bold 40px Arial';c.textAlign='center';c.fillText('ЧИСТЫЕ',w/2,104);c.fillText('ЧАШКИ',w/2,163);});
  const markerPaper=paper(.79,.39,markerMap,modePlaque,0,.028,0);markerPaper.rotation.x=-Math.PI/2;

  const anchors={service:serviceSpot.clone(),knock:new T.Vector3(2.75,.5,1.75),sound:new T.Vector3(-5.25,.3,-.3),help:new T.Vector3(3.65,.08,2.12),entry:new T.Vector3(10,-6.5,-18.2),queue:new T.Vector3(5,-6.5,-3.8),doorThreshold:new T.Vector3(10,-6.5,-20.2),windowCenter:new T.Vector3(-7.7,1.1,-20.02)};
  return {root,setQuality,serviceSpot,serviceTray,knockBox,radio,helpCard,menuCard,modePlaque,statusBoard,updateStatus,setMode,setShift,setOrder,setSound,anchors,door,windowGlass,lampFixtures,ceiling,backWall,roomBounds,facadeZ,openings:[windowBounds,doorBounds],decor,update};
}
