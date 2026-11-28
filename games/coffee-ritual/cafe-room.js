/* Original procedural café environment. Text lives on objects inside the room. */
import { DRINKS } from './recipes.js';

export function createCafeRoom(T) {
  const root = new T.Group(); root.name = 'single-room-cafe';
  const mat = (color, roughness=.65, metalness=0, extra={}) => new T.MeshStandardMaterial({color,roughness,metalness,...extra});
  const plaster=mat('#f3d9e2',.98), sage=mat('#cc8fa5',.9), deepSage=mat('#b56f8d',.78);
  const oak=mat('#b56f8d',.65), lightOak=mat('#e7b8c8',.63), walnut=mat('#733f59',.64);
  const stone=mat('#f8e5ec',.75), brass=mat('#c798a1',.33,.64), dark=mat('#4e2d3c',.65);
  const cream=mat('#fff0f4',.48), terracotta=mat('#c87998',.79), leafMat=mat('#5d7756',.83);
  const mesh=(g,m,p=root,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o;};
  const box=(w,h,d,m,p=root,x=0,y=0,z=0)=>mesh(new T.BoxGeometry(w,h,d),m,p,x,y,z);
  const cyl=(rt,rb,h,m,p=root,x=0,y=0,z=0,n=24)=>mesh(new T.CylinderGeometry(rt,rb,h,n),m,p,x,y,z);
  const sphere=(r,m,p=root,x=0,y=0,z=0)=>mesh(new T.SphereGeometry(r,12,8),m,p,x,y,z);
  function roundShape(w,h,r){const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;}
  function rounded(w,h,d,r,m,p=root,x=0,y=0,z=0){const g=new T.ExtrudeGeometry(roundShape(w,h,r),{depth:d-.02,bevelEnabled:true,bevelSize:.012,bevelThickness:.01,bevelSegments:1,curveSegments:3,steps:1});g.translate(0,0,-d/2+.01);return mesh(g,m,p,x,y,z);}
  function texture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=2;return t;}
  function paper(w,h,map,p=root,x=0,y=0,z=0,roughness=.9){const o=mesh(new T.PlaneGeometry(w,h),mat('#ffffff',roughness,0,{map,transparent:true}),p,x,y,z);o.castShadow=false;return o;}
  function flatLabel(w,h,map,x,y,z){const o=paper(w,h,map,root,x,y,z);o.rotation.x=-Math.PI/2;return o;}
  function wrap(ctx,text,maxWidth){const words=String(text).split(/\s+/),lines=[];let line='';for(const word of words){const next=line?line+' '+word:word;if(line&&ctx.measureText(next).width>maxWidth){lines.push(line);line=word;}else line=next;}if(line)lines.push(line);return lines;}

  // Room envelope and a patterned wooden floor.
  const floorMap=texture(1024,1024,(c,w,h)=>{
    c.fillStyle='#d9b8c1';c.fillRect(0,0,w,h);
    for(let row=0;row<16;row++){c.fillStyle=['#d0a5b3','#e2bfca','#d5adb9','#ebced7'][row%4];c.fillRect(0,row*64,w,63);c.fillStyle='#ba8e9e';for(let col=0;col<4;col++)c.fillRect(col*256+(row%2)*128,row*64,2,64);}
    c.globalAlpha=.13;c.strokeStyle='#9b657e';c.lineWidth=1;for(let i=0;i<130;i++){const y=(i*73)%1024;c.beginPath();c.moveTo(0,y);c.bezierCurveTo(300,y+7,700,y-5,1024,y+2);c.stroke();}
  });
  const floor=paper(31,33,floorMap,root,0,-6.5,-5.0);floor.rotation.x=-Math.PI/2;floor.renderOrder=-3000;floor.material.transparent=false;
  const back=box(30.6,15.5,.32,plaster,root,0,1.25,-20.2);back.renderOrder=-2900;
  const left=box(.32,15.5,31,plaster,root,-15.15,1.25,-4.8);left.renderOrder=-2900;
  const right=box(.32,15.5,31,sage,root,15.15,1.25,-4.8);right.renderOrder=-2900;
  const backWainscot=box(30,.08,3.0,deepSage);backWainscot.rotation.x=Math.PI/2;backWainscot.position.set(0,-4.9,-19.98);backWainscot.renderOrder=-2890;
  box(30,.12,.18,walnut,root,0,-3.35,-19.72).renderOrder=-2880;
  box(.15,3.1,30,deepSage,root,14.94,-4.9,-4.8).renderOrder=-2890;
  box(.18,.12,30,walnut,root,14.8,-3.35,-4.8).renderOrder=-2880;

  // Large afternoon window. The view is a hand-built, quiet geometric streetscape.
  const windowGroup=new T.Group();windowGroup.position.set(-7.7,1.1,-19.89);root.add(windowGroup);
  const view=texture(768,768,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,'#eedee7');g.addColorStop(.7,'#f9e7ec');g.addColorStop(1,'#dfc5d0');c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle='#fff1df';c.beginPath();c.arc(w*.7,h*.28,75,0,Math.PI*2);c.fill();
    c.fillStyle='#c9b7c2';c.fillRect(0,h*.58,w*.2,h*.42);c.fillRect(w*.66,h*.49,w*.34,h*.51);
    c.fillStyle='#ddc3ce';c.fillRect(w*.2,h*.67,w*.26,h*.33);c.fillStyle='#baa6b5';c.fillRect(w*.47,h*.73,w*.16,h*.27);
    c.fillStyle='#718267';for(let i=0;i<5;i++){c.beginPath();c.ellipse(w*(.13+i*.22),h*.79,76,113,0,0,Math.PI*2);c.fill();}
    c.strokeStyle='#67725c';c.lineWidth=9;for(let i=0;i<5;i++){c.beginPath();c.moveTo(w*(.13+i*.22),h);c.lineTo(w*(.13+i*.22),h*.77);c.stroke();}
  });
  paper(9.4,9.3,view,windowGroup,0,0,.035).renderOrder=-2800;
  for(const x of [-4.8,0,4.8])box(.17,9.7,.22,walnut,windowGroup,x,0,.18).renderOrder=-2790;
  for(const y of [-4.8,0,4.8])box(9.7,.18,.22,walnut,windowGroup,0,y,.18).renderOrder=-2790;
  box(10,.25,.68,lightOak,windowGroup,0,-4.86,.35).renderOrder=-2790;

  // Entry door at the back-right; its clear path is left open for visitors.
  const door=new T.Group();door.position.set(10,-1.28,-19.86);root.add(door);
  rounded(3.6,10.3,.18,.12,walnut,door,0,0,0).renderOrder=-2780;
  rounded(3.12,8.7,.055,.12,mat('#d6b6c7',.45),door,0,.45,.12).renderOrder=-2770;
  box(.13,8.9,.075,walnut,door,0,.45,.18).renderOrder=-2760;
  box(3.2,.13,.075,walnut,door,0,.3,.18).renderOrder=-2760;
  const doorHandle=cyl(.07,.07,.65,brass,door,1.22,-.35,.27,12);doorHandle.rotation.z=Math.PI/2;
  const openSign=texture(384,192,(c,w,h)=>{c.fillStyle='#fff0f4';c.fillRect(0,0,w,h);c.strokeStyle='#b56f8d';c.lineWidth=5;c.strokeRect(10,10,w-20,h-20);c.fillStyle='#733f59';c.font='bold 39px Georgia';c.textAlign='center';c.fillText('ОТКРЫТО',w/2,104);});
  paper(1.65,.82,openSign,door,0,1.8,.24).renderOrder=-2750;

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
      c.textAlign='left';c.fillStyle='#4e2d3c';c.font='bold 49px Georgia';c.fillText(drink.label,291,y+49,650);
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

  function chair(x,z,angle=0){const g=new T.Group();g.position.set(x,-6.5,z);g.rotation.y=angle;root.add(g);const upholstery=mat('#d89db4',.91);rounded(1.65,.25,1.6,.18,upholstery,g,0,2.15,0);rounded(1.65,1.65,.2,.2,upholstery,g,0,3.02,-.68);for(const sx of [-.59,.59])for(const sz of [-.55,.55]){const leg=box(.12,2.03,.12,walnut,g,sx,1.03,sz);leg.rotation.z=-sx*.06;}return g;}
  function table(x,z){const g=new T.Group();g.position.set(x,-6.5,z);root.add(g);cyl(2.0,2.0,.22,lightOak,g,0,4.0,0,32);cyl(.15,.20,3.8,dark,g,0,1.95,0,16);cyl(.9,1.04,.14,dark,g,0,.1,0,24);cyl(.21,.17,.40,terracotta,g,0,4.32,0,14);for(let i=0;i<4;i++){const l=sphere(.18,leafMat,g,Math.sin(i*2)*.2,4.6+i*.10,Math.cos(i*2)*.18);l.scale.set(1,.5,1.5);}return g;}
  table(-9,-10.8);chair(-11.7,-10.8,Math.PI/2);chair(-6.5,-10.9,-Math.PI/2);
  table(-3,-15.3);chair(-3,-12.6,Math.PI);chair(-5.65,-15.3,Math.PI/2);
  table(9,-11.2);chair(11.6,-11.1,-Math.PI/2);chair(6.35,-11.2,Math.PI/2);
  // A rug separates the seating area from the work counter without blocking the path.
  const rugMap=texture(512,512,(c,w,h)=>{c.fillStyle='#b56f8d';c.fillRect(0,0,w,h);c.strokeStyle='#f0c9d8';c.lineWidth=18;c.strokeRect(25,25,w-50,h-50);c.lineWidth=3;c.strokeRect(51,51,w-102,h-102);for(let i=0;i<12;i++){c.beginPath();c.moveTo(70,78+i*32);c.lineTo(w-70,78+i*32);c.stroke();}});
  const rug=flatLabel(10.6,7.8,rugMap,-7,-6.485,-12.6);rug.renderOrder=-2990;

  function plant(x,z,size=1){const g=new T.Group();g.position.set(x,-6.5,z);g.scale.setScalar(size);root.add(g);cyl(.78,.58,1.2,terracotta,g,0,.6,0,24);cyl(.72,.72,.05,mat('#524331',.95),g,0,1.2,0,20);for(let i=0;i<8;i++){const a=i*2.39996,h=2.3+(i%3)*.45;const stem=cyl(.025,.04,h-1.1,leafMat,g,Math.cos(a)*.13,(h+1.1)/2,Math.sin(a)*.13,8);stem.rotation.z=Math.cos(a)*.12;const leaf=sphere(.58,leafMat,g,Math.cos(a)*.48,h,Math.sin(a)*.48);leaf.scale.set(.54,1.35,.20);leaf.rotation.z=-Math.cos(a)*.8;leaf.rotation.y=-a;}return g;}
  plant(-13,-17,1.3);plant(13,-15.8,1.15);

  // Pendant lamps are kept deep in the room, away from the player's working view.
  for(const [x,z] of [[-8,-10],[3,-14],[9,-8.5]]){cyl(.025,.025,3.2,dark,root,x,7.4,z,8);cyl(.7,1.15,1.0,terracotta,root,x,5.4,z,24);const glow=cyl(.95,.95,.04,mat('#fff2f5',.5,0,{emissive:'#ffe1eb',emissiveIntensity:.5}),root,x,4.89,z,24);glow.castShadow=false;}

  // Group distant room objects behind the bar in the Canvas compatibility painter.
  // Explicit floor/wall orders remain even farther back; WebGL still uses depth normally.
  const roomBackground=new T.Group();roomBackground.name='cafe-background';roomBackground.renderOrder=-2000;
  const backdropChildren=[...root.children];root.add(roomBackground);for(const child of backdropChildren)roomBackground.add(child);

  // The bar itself. Its working surface is the coordinate origin for all tools.
  const counterBody=box(13.95,6.18,4.65,deepSage,root,0,-3.34,.4);counterBody.renderOrder=-1100;
  const top=rounded(14.35,.22,4.9,.16,stone,root,0,-.11,.4);top.renderOrder=-1000;
  const rim=box(14.25,.13,.09,brass,root,0,-.29,2.86);rim.renderOrder=-1050;
  const fronts=new T.InstancedMesh(new T.BoxGeometry(.12,5.1,.1),lightOak,55);const dummy=new T.Object3D();
  for(let i=0;i<55;i++){dummy.position.set(-6.8+i*.25,-3.35,2.777);dummy.updateMatrix();fronts.setMatrixAt(i,dummy.matrix);}fronts.renderOrder=-1090;fronts.castShadow=true;root.add(fronts);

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
  let currentText='Включи кофемашину',currentSub='Нажми на её кнопку питания',currentMode='Нагрев';
  function redrawStatus(){const c=statusCtx,w=1095,h=345;c.fillStyle='#733f59';c.fillRect(0,0,w,h);c.fillStyle='#e7bdcf';c.font='23px Arial';c.textAlign='left';c.fillText('МАЛЕНЬКИЙ КОФЕЙНЫЙ РИТУАЛ',38,43);c.textAlign='right';c.fillStyle='#ffd9e8';c.fillText(currentMode.toLocaleUpperCase('ru'),w-38,43);c.textAlign='left';c.fillStyle='#fff4f8';c.font='bold 60px Georgia';const main=wrap(c,currentText,w-76).slice(0,2);main.forEach((line,i)=>c.fillText(line,38,105+i*65));c.fillStyle='#f2d6e1';c.font='44px Arial';const sub=wrap(c,currentSub,w-76).slice(0,2);sub.forEach((line,i)=>c.fillText(line,38,230+i*50));statusTexture.needsUpdate=true;}
  function updateStatus(text,subtext=''){currentText=String(text);currentSub=String(subtext);redrawStatus();}
  function setMode(text){currentMode=String(text);redrawStatus();}
  redrawStatus();

  const modePlaque=new T.Group();modePlaque.name='recipe-marker';modePlaque.position.set(2.60,.045,.95);root.add(modePlaque);
  rounded(.83,.05,.43,.025,lightOak,modePlaque);
  const markerMap=texture(512,240,(c,w,h)=>{c.fillStyle='#e7b8c8';c.fillRect(0,0,w,h);c.fillStyle='#4e2d3c';c.font='bold 40px Arial';c.textAlign='center';c.fillText('ЧИСТЫЕ',w/2,104);c.fillText('ЧАШКИ',w/2,163);});
  const markerPaper=paper(.79,.39,markerMap,modePlaque,0,.028,0);markerPaper.rotation.x=-Math.PI/2;

  const anchors={service:serviceSpot.clone(),knock:new T.Vector3(2.75,.5,1.75),sound:new T.Vector3(-5.25,.3,-.3),help:new T.Vector3(3.65,.08,2.12),entry:new T.Vector3(10,-6.5,-18.2),queue:new T.Vector3(5,-6.5,-3.8)};
  return {root,serviceSpot,serviceTray,knockBox,radio,helpCard,menuCard,modePlaque,statusBoard,updateStatus,setMode,setOrder,setSound,anchors};
}
