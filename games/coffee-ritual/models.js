/* Procedural objects for Coffee Ritual. All geometry is original and generated locally. */
import {createReferenceGrinder} from './models/reference-grinder.js?v=20261202-ultra-aa';
import {createReferencePitcher} from './models/reference-pitcher.js?v=20261202-ultra-aa';
import {createCoffeeGrounds} from './coffee-grounds.js?v=20261129-room-materials';
export function createModels(T,{menuOnly=false}={}) {
  const root = new T.Group();
  root.name = 'coffee-corner';
  const mat = (color, roughness = .5, metalness = 0, extra = {}) => new T.MeshPhysicalMaterial({color, roughness, metalness, ...extra});
  const ivory = mat('#e4dfcb', .29, .05);
  const lightIvory = mat('#f3eedc', .27, .02);
  const taupe = mat('#b8b3a5', .39, .15);
  const darkTaupe = mat('#8a877b', .48, .12);
  const chrome = mat('#d6dfdd', .19, .93);
  const satin = mat('#bbbdb6', .34, .82);
  const black = mat('#302831', .7, .05);
  const rubber = mat('#3d3037', .94);
  const olive = mat('#cb8fa7', .33, .12);
  const oliveDark = mat('#9b5878', .42, .18);
  const brown = mat('#493025', .81);
  const beanMaterial = mat('#442b21', .47);
  const yellow = mat('#edbf23', .2, .02);
  const red = mat('#b64e43', .24);
  for(const [material,surface] of [[ivory,'enamel'],[lightIvory,'enamel'],[taupe,'paint'],[darkTaupe,'paint'],
    [chrome,'steel'],[satin,'steel'],[black,'rubber'],[rubber,'rubber'],[olive,'paint'],[oliveDark,'paint'],
    [brown,'wood'],[beanMaterial,'coffee'],[yellow,'ceramic'],[red,'ceramic']])material.userData.surface=surface;
  // The upper fascia is satin metal beside the enamel housing.
  const fascia=taupe.clone();
  Object.assign(fascia.userData,{photoFinish:'satin',screenReflection:true,ultraBrushing:.64,ultraRoughness:.32,ultraMetalness:.80,ultraColor:'#e3dcd2'});
  for(const material of [chrome,satin,yellow,ivory])material.userData.screenReflection=true;
  Object.assign(ivory.userData,{photoFinish:'enamel',ultraColor:'#eadcc8',ultraRoughness:.26});
  const matteHousing=mat('#e4dfcb',.82,0,{envMapIntensity:.35});
  Object.assign(matteHousing.userData,{surface:'paint',ultraColor:ivory.userData.ultraColor});
  const matteTray=matteHousing.clone();matteTray.color.copy(taupe.color);matteTray.userData.ultraColor='#c1b9a9';
  yellow.userData.ultraColor='#e7a229';red.userData.ultraColor='#ac682f';
  let seed = 93125;
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

  function mesh(geometry, material, parent, x = 0, y = 0, z = 0) {
    const m = new T.Mesh(geometry, material);
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  }
  function roundedGeometry(w, h, d, r = .08, bevelSegments = 3) {
    r = Math.min(r, w / 2 - .001, h / 2 - .001);
    const s = new T.Shape(); const x = -w / 2, y = -h / 2;
    s.moveTo(x+r,y); s.lineTo(x+w-r,y); s.quadraticCurveTo(x+w,y,x+w,y+r);
    s.lineTo(x+w,y+h-r); s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    s.lineTo(x+r,y+h); s.quadraticCurveTo(x,y+h,x,y+h-r);
    s.lineTo(x,y+r); s.quadraticCurveTo(x,y,x+r,y);
    const b = Math.min(.045, d*.24, r*.38);
    const g = new T.ExtrudeGeometry(s,{depth:Math.max(.001,d-2*b),bevelEnabled:true,bevelSegments,steps:1,bevelSize:b,bevelThickness:b,curveSegments:8});
    g.translate(0,0,-d/2+b);
    g.computeVertexNormals();
    return g;
  }
  const box = (p,w,h,d,r,m,x=0,y=0,z=0) => mesh(roundedGeometry(w,h,d,r),m,p,x,y,z);
  const cylinder = (p,rt,rb,h,m,x=0,y=0,z=0,n=48) => mesh(new T.CylinderGeometry(rt,rb,h,n),m,p,x,y,z);
  const torus = (p,r,t,m,x=0,y=0,z=0) => mesh(new T.TorusGeometry(r,t,10,64),m,p,x,y,z);
  function tube(parent, points, radius, material, segments=32) {
    return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),segments,radius,9,false),material,parent);
  }
  function texture(draw,w=1024,h=512) {
    const c=document.createElement('canvas'); c.width=w;c.height=h;const ctx=c.getContext('2d');draw(ctx,w,h);
    const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex;
  }
  function decal(parent,w,h,x,y,z,draw,tw=1024,th=512) {
    const map=texture(draw,tw,th);
    const m=mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,transparent:true,roughness:.5,depthWrite:false}),parent,x,y,z);
    m.castShadow=false;return m;
  }
  const coffeeTexture=menuOnly?null:texture((c,w,h)=>{
    c.fillStyle='#493024';c.fillRect(0,0,w,h);
    for(let i=0;i<7000;i++){const v=35+Math.floor(rand()*65);c.fillStyle=`rgb(${v+20},${v},${Math.floor(v*.65)})`;c.fillRect(rand()*w,rand()*h,1+rand()*3,1+rand()*3);}
  },256,256);
  const coffeeMat=mat('#825b3d',.98,0,{map:coffeeTexture});
  coffeeMat.userData.surface='coffee';

  // Machine: the cream body, large dial, lower badge and steam wand follow the supplied references.
  const machine=new T.Group(); machine.name='espresso-machine'; machine.position.set(.8,0,0);root.add(machine);
  box(machine,2.55,.25,2.1,.19,matteHousing,0,.16,.05).name='cup-area-base';
  for(const x of [-.91,.91])for(const z of [-.72,.8])cylinder(machine,.12,.13,.09,rubber,x,.03,z,24);
  box(machine,2.19,2.55,.59,.11,matteHousing,0,1.53,-.69);
  box(machine,2.12,2.18,.045,.09,matteHousing,0,1.48,-.368).name='cup-area-back-panel';
  const waterTank=new T.Group();waterTank.name='machine-water-tank';waterTank.position.set(-.94,1.57,-.13);machine.add(waterTank);
  const tankGlass=mat('#f3fcff',.22,0,{transparent:true,opacity:.16,depthWrite:false,envMapIntensity:.6});
  const tankWater=mat('#5399ae',.29,0,{transparent:true,opacity:.74,depthWrite:false});
  const tankSurface=new T.MeshBasicMaterial({color:'#3d7785',transparent:true,opacity:.82,depthWrite:false,toneMapped:false});
  const tankShell=mesh(roundedGeometry(.302,2.13,.316,.065,1),tankGlass,waterTank);tankShell.name='water-tank-shell';tankShell.castShadow=false;
  const tankWaterBottom=-.96,tankWaterLevel=.19;
  const waterVolume=mesh(roundedGeometry(.236,tankWaterLevel-tankWaterBottom,.242,.043,1),tankWater,waterTank,0,(tankWaterLevel+tankWaterBottom)/2,0);waterVolume.name='water-tank-liquid';waterVolume.castShadow=false;
  const waterLine=mesh(new T.PlaneGeometry(.232,.04),tankSurface,waterTank,0,tankWaterLevel,.141);waterLine.name='water-tank-surface';waterLine.castShadow=false;
  mesh(roundedGeometry(.309,.077,.32,.034,1),matteHousing,waterTank,0,1.02,0).name='water-tank-lid';
  box(machine,.30,2.18,1.03,.11,matteHousing,1.04,1.59,-.39);
  box(machine,2.62,1.45,1.93,.24,ivory,0,3.24,-.055);
  box(machine,2.35,.18,1.58,.12,taupe,0,2.48,.025);
  box(machine,2.28,.055,1.57,.1,darkTaupe,0,3.985,-.04);
  box(machine,2.25,.045,1.54,.1,ivory,0,4.02,-.04);
  const warmerSlat=roundedGeometry(1.59,.012,.025,.01,1);
  for(let i=0;i<10;i++)mesh(warmerSlat,darkTaupe,machine,0,4.052,-.64+i*.13);
  box(machine,2.11,1.065,.075,.135,darkTaupe,0,3.27,.928);
  box(machine,2.075,1.03,.036,.12,fascia,0,3.27,.973);
  decal(machine,2.05,1.04,0,3.28,1.001,(c,w,h)=>{
    c.strokeStyle='#30352e';c.fillStyle='#30352e';c.lineWidth=5;c.lineCap='round';
    c.font='35px Arial';c.textAlign='center';
    c.fillText('I',w*.54,h*.145);
    c.beginPath();c.arc(w*.54,h*.55,w*.162,Math.PI*1.20,Math.PI*1.8);c.stroke();
    c.font='27px Arial';c.fillText('I',w*.16,h*.57);c.fillText('OK',w*.17,h*.79);
    // Cup and little droplets to the right of the dial.
    const cx=w*.76,cy=h*.17;
    c.beginPath();c.moveTo(cx-21,cy-13);c.lineTo(cx+15,cy-13);c.lineTo(cx+11,cy+12);c.quadraticCurveTo(cx-3,cy+22,cx-17,cy+12);c.closePath();c.stroke();
    c.beginPath();c.arc(cx+20,cy-4,10,-Math.PI/2,Math.PI/2);c.stroke();c.beginPath();c.moveTo(cx-25,cy+25);c.lineTo(cx+25,cy+25);c.stroke();
    for(let i=0;i<2;i++){const dx=cx+52+i*21,dy=cy+i*14;c.beginPath();c.moveTo(dx,dy-13);c.quadraticCurveTo(dx-15,dy+11,dx,dy+14);c.quadraticCurveTo(dx+14,dy+10,dx,dy-13);c.stroke();}
    // Three rising steam strokes at the other end of the scale.
    for(let i=0;i<3;i++){const sx=w*.33+i*14;c.beginPath();c.moveTo(sx,h*.24);c.bezierCurveTo(sx-12,h*.20,sx+11,h*.16,sx,h*.11);c.stroke();}
    c.beginPath();c.ellipse(w*.345,h*.267,26,9,0,0,Math.PI);c.stroke();
    c.lineWidth=2;c.beginPath();c.arc(w*.88,h*.81,36,0,Math.PI*2);c.stroke();
    c.font='17px Arial';c.fillText('E.S.E.',w*.88,h*.83);
    // The three captions sit above the original steam, standby, and coffee symbols.
    c.font='bold 25px Arial';c.fillText('ПАР',w*.345,h*.065);c.fillText('НАГРЕВ',w*.54,h*.065);c.fillText('КОФЕ',w*.79,h*.065);
  });
  // Turn left to steam (+.9), centre to heat (0), and right to pour coffee (-.9).
  const knob=new T.Group();knob.name='mode-dial';knob.position.set(.08,3.19,1.065);knob.userData.action='mode';machine.add(knob);
  const dialBack=cylinder(knob,.365,.365,.14,darkTaupe,0,0,0,64);dialBack.rotation.x=Math.PI/2;
  const dialRim=cylinder(knob,.35,.35,.19,ivory,0,0,.055,64);dialRim.rotation.x=Math.PI/2;
  const knurls=new T.InstancedMesh(new T.BoxGeometry(.012,.029,.14),taupe,64);const dummy=new T.Object3D();
  for(let i=0;i<64;i++){let a=i/64*Math.PI*2;dummy.position.set(Math.cos(a)*.351,Math.sin(a)*.351,.065);dummy.rotation.set(0,0,a-Math.PI/2);dummy.updateMatrix();knurls.setMatrixAt(i,dummy.matrix);}knurls.castShadow=true;knob.add(knurls);
  const dialFace=cylinder(knob,.337,.337,.035,lightIvory,0,0,.17,64);dialFace.rotation.x=Math.PI/2;
  const dialIndicator=box(knob,.023,.117,.008,.01,darkTaupe,0,.252,.195);dialIndicator.name='mode-pointer';
  const powerLed=box(machine,.038,.068,.015,.014,mat('#27372e',.25,0,{emissive:'#75bfe4',emissiveIntensity:0}),-.85,3.22,1.016);
  powerLed.name='power-led';
  const readyLed=box(machine,.038,.068,.015,.014,mat('#2b3825',.25,0,{emissive:'#86e38a',emissiveIntensity:0}),-.85,2.986,1.016);readyLed.name='ready-led';
  // Raised metal nameplate.
  box(machine,.78,.21,.04,.10,chrome,0,2.475,.843);
  box(machine,.7,.145,.012,.065,darkTaupe,0,2.475,.87);
  decal(machine,.68,.14,0,2.475,.88,(c,w,h)=>{c.fillStyle='#eeeede';c.font='bold italic 90px Georgia';c.textAlign='center';c.textBaseline='middle';c.fillText('De’Longhi',w/2,h/2+5);},640,128);
  const modePlaque=new T.Group();modePlaque.name='mode-nameplate';modePlaque.position.set(0,2.73,1.04);machine.add(modePlaque);
  const modeBacking=box(modePlaque,1.70,.185,.022,.04,satin);modeBacking.renderOrder=.1;
  const modeCanvas=document.createElement('canvas');modeCanvas.width=1024;modeCanvas.height=128;const modeContext=modeCanvas.getContext('2d');
  const modeTexture=new T.CanvasTexture(modeCanvas);modeTexture.colorSpace=T.SRGBColorSpace;
  const modeFace=mesh(new T.PlaneGeometry(1.65,.147),new T.MeshStandardMaterial({map:modeTexture,roughness:.65}),modePlaque,0,0,.014);modeFace.name='mode-label-text';modeFace.castShadow=false;modeFace.renderOrder=.2;
  let currentModeLabel='';
  function setModeLabel(label){const next=String(label);if(next===currentModeLabel)return;currentModeLabel=next;const c=modeContext;c.fillStyle='#fff0f4';c.fillRect(0,0,1024,128);c.fillStyle='#4e2d3c';c.font='bold 76px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(next.toLocaleUpperCase('ru'),512,67,964);modeTexture.needsUpdate=true;}
  setModeLabel('НАГРЕВ');
  cylinder(machine,.53,.48,.15,chrome,0,2.365,.70);
  cylinder(machine,.448,.448,.072,black,0,2.265,.70);
  // Drip tray: dark gaps and gently rounded parallel slats.
  box(machine,2.30,.10,1.60,.16,matteTray,0,.30,.28);
  box(machine,2.09,.015,1.39,.13,black,0,.36,.28);
  const traySlat=roundedGeometry(2.0,.04,.046,.018,1);
  for(let i=0;i<13;i++)mesh(traySlat,matteTray,machine,0,.383,-.34+i*.103).name='drip-tray-slat';
  // The power rocker is on the right side, as on the reference machine.
  const powerSwitch=new T.Group();powerSwitch.position.set(1.25,.72,.42);powerSwitch.rotation.y=1.25;powerSwitch.scale.setScalar(1.2);powerSwitch.name='power-switch';powerSwitch.userData.action='power';machine.add(powerSwitch);
  box(powerSwitch,.25,.34,.055,.045,black);
  const rocker=box(powerSwitch,.19,.25,.045,.025,mat('#444b41',.6),0,0,.043);rocker.rotation.x=-.1;
  decal(powerSwitch,.15,.18,0,0,.078,(c,w,h)=>{c.strokeStyle='#eeeede';c.lineWidth=12;c.beginPath();c.moveTo(w/2,h*.1);c.lineTo(w/2,h*.33);c.stroke();c.beginPath();c.arc(w/2,h*.75,29,0,Math.PI*2);c.stroke();},128,192);
  powerSwitch.userData.rocker=rocker;
  // The main dial selects steam. Tapping the wand explains where to put the pitcher.
  const steamWand=new T.Group();steamWand.name='steam-wand';steamWand.userData.action='steam';machine.add(steamWand);
  steamWand.userData.pickPoint=new T.Vector3(1.85,1.3,-.12);
  tube(steamWand,[[1.02,2.55,.10],[1.48,2.40,.10],[1.77,2.08,-.03],[1.85,1.65,-.12],[1.85,.86,-.12]],.046,chrome);
  tube(steamWand,[[1.66,2.24,.025],[1.80,1.98,-.065]],.074,black,12);
  cylinder(steamWand,.061,.052,.22,satin,1.85,.83,-.12,24);
  const nozzle=torus(steamWand,.034,.008,darkTaupe,1.85,.721,-.12);nozzle.rotation.x=Math.PI/2;
  const steamTip=new T.Vector3(2.65,.72,-.12),steamDock=new T.Vector3(2.65,.04,-.12);

  // The steel pitcher follows the user's photo; its spout metadata drives pouring.
  const {milkPitcher,pitcherMilk,pitcherFoam,milkWhite,milkFoamMaterial}=menuOnly?{}:createReferencePitcher(T,{root,mat,mesh,cylinder,torus,chrome,satin});

  // The refill bottle is part of the worktop, with a clear rose paper label.
  const milkBottle=new T.Group();milkBottle.name='milk-bottle';milkBottle.position.set(5.1,.03,-1.0);milkBottle.userData.action='milk';root.add(milkBottle);
  const bottleProfile=[new T.Vector2(0,.015),new T.Vector2(.22,.015),new T.Vector2(.26,.065),new T.Vector2(.265,.79),new T.Vector2(.244,.91),new T.Vector2(.145,1.05),new T.Vector2(.138,1.17),new T.Vector2(0,1.17)];
  mesh(new T.LatheGeometry(bottleProfile,56),mat('#fff8f6',.31,.02),milkBottle);
  cylinder(milkBottle,.153,.153,.105,mat('#b56f8d',.4,.08),0,1.19,0,40);
  const capRing=torus(milkBottle,.148,.009,mat('#c798a1',.4,.1),0,1.16,0);capRing.rotation.x=Math.PI/2;
  mesh(new T.CylinderGeometry(.268,.268,.46,48,1,true),mat('#cc8fa5',.8),milkBottle,0,.58,0);
  const bottleLabel=decal(milkBottle,.47,.40,0,.59,.275,(c,w,h)=>{
    c.fillStyle='#cc8fa5';c.fillRect(0,0,w,h);c.fillStyle='#fff0f4';c.beginPath();c.moveTo(w*.50,h*.08);c.bezierCurveTo(w*.27,h*.30,w*.39,h*.39,w*.50,h*.39);c.bezierCurveTo(w*.61,h*.39,w*.73,h*.30,w*.50,h*.08);c.fill();
    c.fillStyle='#4e2d3c';c.textAlign='center';c.font='bold 65px Georgia';c.fillText('МОЛОКО',w/2,h*.64);c.font='30px Arial';c.fillText('ДЛЯ КОФЕ',w/2,h*.84);
  },512,448);bottleLabel.name='milk-bottle-label';bottleLabel.renderOrder=.1;

  let waterKettle;
  if(!menuOnly){
    waterKettle=new T.Group();waterKettle.name='water-kettle';waterKettle.position.set(7.8,.04,1.65);waterKettle.userData.action='water';root.add(waterKettle);
    const waterPorcelain=mat('#fff0f4',.23,.03),waterRose=mat('#cc8fa5',.30,.04),waterTrim=mat('#c798a1',.31,.35);
    waterPorcelain.userData.screenReflection=true;waterPorcelain.userData.surface='ceramic';waterRose.userData.surface='ceramic';waterTrim.userData.surface='brass';
    const waterProfile=[new T.Vector2(0,.018),new T.Vector2(.21,.018),new T.Vector2(.28,.065),new T.Vector2(.32,.22),new T.Vector2(.315,.43),new T.Vector2(.285,.56),new T.Vector2(.245,.65),new T.Vector2(.235,.69),new T.Vector2(0,.69)];
    mesh(new T.LatheGeometry(waterProfile,56),waterPorcelain,waterKettle);
    const waterFoot=torus(waterKettle,.224,.014,waterTrim,0,.031,0);waterFoot.rotation.x=Math.PI/2;
    cylinder(waterKettle,.246,.246,.027,waterRose,0,.701,0,48);
    const waterLidProfile=[new T.Vector2(.245,.710),new T.Vector2(.23,.717),new T.Vector2(.16,.739),new T.Vector2(.07,.75),new T.Vector2(0,.75)];
    mesh(new T.LatheGeometry(waterLidProfile,48),waterRose,waterKettle);
    cylinder(waterKettle,.035,.047,.055,waterTrim,0,.775,0,28);
    const lidKnob=mesh(new T.SphereGeometry(.064,20,12),waterPorcelain,waterKettle,0,.813,0);lidKnob.scale.y=.66;
    const waterHandle=tube(waterKettle,[[-.265,.57,.07],[-.48,.65,.08],[-.59,.52,.085],[-.51,.27,.09],[-.29,.25,.075]],.049,waterPorcelain,24);
    waterHandle.name='water-kettle-handle';
    const spoutTip=new T.Vector3(.58,.82,.055);
    const spout=tube(waterKettle,[[.272,.33,.06],[.415,.45,.06],[.53,.65,.055],spoutTip.toArray()],.049,waterPorcelain,24);
    const spoutDirection=spout.geometry.parameters.path.getTangent(1);
    const waterSpoutRim=mesh(new T.TorusGeometry(.043,.008,8,24),waterTrim,waterKettle,...spoutTip.toArray());
    waterSpoutRim.name='water-kettle-spout';
    waterSpoutRim.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),spoutDirection);
    const waterSpoutOpening=mesh(new T.CircleGeometry(.034,24),mat('#733f59',.9),waterKettle);
    waterSpoutOpening.position.copy(spoutTip).addScaledVector(spoutDirection,.002);
    waterSpoutOpening.quaternion.copy(waterSpoutRim.quaternion);
    waterKettle.userData.spout=spoutTip;
    const waterLabel=decal(waterKettle,.45,.22,0,.36,.325,(c,w,h)=>{c.fillStyle='#cc8fa5';c.fillRect(0,0,w,h);c.fillStyle='#4e2d3c';c.font='bold 120px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('ВОДА',w/2,h*.53);},512,256);waterLabel.name='water-label';waterLabel.renderOrder=.1;
  }

  // Movable portafilter. Its origin is the top of the basket.
  const portafilter=new T.Group();portafilter.name='portafilter';portafilter.position.set(2.75,.46,1.0);portafilter.userData.action='dose';root.add(portafilter);
  const basketProfile=[new T.Vector2(.0,-.23),new T.Vector2(.25,-.23),new T.Vector2(.34,-.19),new T.Vector2(.39,-.06),new T.Vector2(.39,0),new T.Vector2(.344,0),new T.Vector2(.338,-.145),new T.Vector2(0,-.145)];
  mesh(new T.LatheGeometry(basketProfile,64),chrome,portafilter);
  const basketLip=torus(portafilter,.367,.028,satin,0,0,0);basketLip.rotation.x=Math.PI/2;
  for(const x of [-.396,.396])box(portafilter,.14,.068,.15,.02,chrome,x,-.058,0);
  const basketFloor=cylinder(portafilter,.328,.328,.008,darkTaupe,0,-.142,0,48);
  const perforations=new T.InstancedMesh(new T.CylinderGeometry(.008,.008,.005,5),black,61);let hole=0;
  for(let y=-4;y<=4;y++)for(let x=-4;x<=4;x++){if(x*x+y*y>19||hole>=61)continue;dummy.position.set(x*.062,-.135,y*.062);dummy.rotation.set(0,0,0);dummy.scale.set(1,1,1);dummy.updateMatrix();perforations.setMatrixAt(hole++,dummy.matrix);}perforations.count=hole;portafilter.add(perforations);
  tube(portafilter,[[0,-.18,.27],[0,-.16,.49],[0,-.14,.58]],.10,chrome,10);
  const handle=cylinder(portafilter,.112,.14,1.02,ivory,0,-.12,1.00,32);handle.rotation.x=Math.PI/2;
  const handleEnd=cylinder(portafilter,.126,.126,.035,taupe,0,-.12,1.525,32);handleEnd.rotation.x=Math.PI/2;
  const guard=cylinder(portafilter,.19,.19,.055,ivory,0,-.12,.49,48);guard.rotation.x=Math.PI/2;
  const handleDots=new T.InstancedMesh(new T.SphereGeometry(.012,6,4),darkTaupe,48);
  for(let i=0;i<48;i++){const row=i%12,a=Math.floor(i/12)*Math.PI/2;dummy.position.set(Math.sin(a)*.13,-.12+Math.cos(a)*.13,.62+row*.069);dummy.rotation.set(0,0,0);dummy.scale.set(1,.5,1);dummy.updateMatrix();handleDots.setMatrixAt(i,dummy.matrix);}portafilter.add(handleDots);
  // A symmetrical double spout gives two visible streams during extraction.
  tube(portafilter,[[-.16,-.30,.015],[-.13,-.235,.015],[.13,-.235,.015],[.16,-.30,.015]],.041,chrome,20);
  const buildGrinder=()=>createReferenceGrinder(T,{root,mat,mesh,box,cylinder,torus,tube,decal,texture,rand,coffeeMat,beanMaterial,satin,chrome,black});
  if(menuOnly){
    const {grinder,doseCup}=buildGrinder();
    grinder.attach(doseCup);
    return {root,machine,grinder,portafilter,milkBottle};
  }
  const {grounds,updateGrounds}=createCoffeeGrounds(T,coffeeMat);portafilter.add(grounds);

  // Silicone preparation mat under the portafilter and tamper.
  const prepMat=box(root,1.65,.042,1.96,.12,rubber,3.08,.026,.82);
  prepMat.rotation.y=-.09;
  prepMat.renderOrder=-900;
  for(let i=0;i<9;i++)box(root,1.4,.007,.014,.004,oliveDark,3.08,.052,.12+i*.17).rotation.y=-.09;
  const tamper=new T.Group();tamper.name='tamper';tamper.position.set(3.5,.06,.35);tamper.userData.action='tamp';root.add(tamper);
  cylinder(tamper,.32,.32,.075,chrome,0,.043,0,48);
  cylinder(tamper,.305,.305,.018,satin,0,.008,0,48);
  cylinder(tamper,.117,.185,.13,chrome,0,.13,0,36);
  const tamperProfile=[new T.Vector2(0,.17),new T.Vector2(.115,.17),new T.Vector2(.13,.23),new T.Vector2(.18,.31),new T.Vector2(.20,.43),new T.Vector2(.17,.52),new T.Vector2(.11,.57),new T.Vector2(0,.59)];
  const tamperWood=mat('#76523a',.4);tamperWood.userData.surface='wood';
  mesh(new T.LatheGeometry(tamperProfile,40),tamperWood,tamper);
  cylinder(tamper,.13,.13,.024,chrome,0,.21,0,36);

  // Yellow ceramic mug with the red inner glaze visible in the photographs.
  const cup=new T.Group();cup.name='yellow-cup';cup.position.set(.8,.38,.83);cup.userData.action='brew';root.add(cup);
  const cupProfile=[new T.Vector2(0,.018),new T.Vector2(.30,.018),new T.Vector2(.37,.045),new T.Vector2(.425,.11),new T.Vector2(.455,.25),new T.Vector2(.456,.72),new T.Vector2(.443,.825),new T.Vector2(.419,.85),new T.Vector2(.399,.82),new T.Vector2(.373,.16),new T.Vector2(0,.13)];
  // Two joined, non-overlapping surfaces: yellow outside/rim and inward-facing red glaze.
  // A second overlapping cylinder would produce depth artefacts in software rendering.
  mesh(new T.LatheGeometry(cupProfile.slice(0,9),72),yellow,cup);
  mesh(new T.LatheGeometry(cupProfile.slice(8),72),red,cup);
  const rim=torus(cup,.421,.025,yellow,0,.827,0);rim.rotation.x=Math.PI/2;
  const handlePoints=[];for(let i=0;i<=24;i++){const a=-1.89+i/24*3.78;handlePoints.push([.46+.29*Math.cos(a),.44+.29*Math.sin(a),0]);}
  tube(cup,handlePoints,.073,yellow,40);
  // A warm, subtly marbled crema texture; the liquid itself is animated by the app.
  const cremaTexture=texture((c,w,h)=>{
    const g=c.createRadialGradient(w*.46,h*.48,5,w/2,h/2,w*.53);g.addColorStop(0,'#ca934d');g.addColorStop(.55,'#a97136');g.addColorStop(.85,'#bd8b4d');g.addColorStop(1,'#e3b66c');c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<2400;i++){c.fillStyle=rand()>.7?'rgba(244,208,136,.24)':'rgba(76,38,14,.10)';c.beginPath();c.arc(rand()*w,rand()*h,.4+rand()*1.6,0,Math.PI*2);c.fill();}
    c.strokeStyle='rgba(231,190,112,.25)';c.lineWidth=4;for(let i=0;i<4;i++){c.beginPath();c.ellipse(w*.5,h*.5,35+i*20,22+i*18,.4,0,Math.PI*1.6);c.stroke();}
  },512,512);
  const liquid=cylinder(cup,.391,.391,.012,mat('#d0a36a',.31,0,{map:cremaTexture}),0,.16,0,72);liquid.visible=false;liquid.name='espresso-surface';
  liquid.userData.emptyY=.16;liquid.userData.fullY=.67;
  const foamTexture=texture((c,w,h)=>{
    c.fillStyle='#fffaf4';c.fillRect(0,0,w,h);
    c.strokeStyle='#d5aa7c';c.lineWidth=15;c.beginPath();c.arc(w/2,h/2,w*.438,0,Math.PI*2);c.stroke();
    for(let i=0;i<180;i++){c.fillStyle=i%3?'rgba(201,178,148,.13)':'rgba(255,255,255,.65)';c.beginPath();c.arc((i*61)%w,(i*137)%h,1+i%3,0,Math.PI*2);c.fill();}
  },512,512);
  const cupFoam=cylinder(cup,.391,.391,.020,mat('#fffdf9',.71,0,{map:foamTexture}),0,.18,0,72);cupFoam.name='milk-foam';cupFoam.visible=false;cupFoam.userData.emptyY=.16;cupFoam.userData.fullY=.74;

  // The cylindrical black grinder and removable top bowl follow the supplied photo.
  const {grinder,grinderRotor,grindLever,doseCup,doseGrounds,beans}=buildGrinder();
  // A handful of beans left beside the grinder gives the worktop a lived-in feeling.
  const scattered=new T.InstancedMesh(new T.SphereGeometry(1,9,6),beanMaterial,11);scattered.castShadow=true;scattered.receiveShadow=true;
  for(let i=0;i<11;i++){dummy.position.set(-2.7+rand()*.58,.034,.42+rand()*.7);dummy.rotation.set(0,rand()*Math.PI,rand()*.4);dummy.scale.set(.067,.033,.044);dummy.updateMatrix();scattered.setMatrixAt(i,dummy.matrix);}root.add(scattered);

  const anchors={power:new T.Vector3(2.10,.75,.55),mode:new T.Vector3(.88,3.2,1.30),grind:grindLever.getWorldPosition(new T.Vector3()),dose:doseCup.position.clone().add(new T.Vector3(0,.32,0)),tamp:new T.Vector3(3.5,.67,.36),insert:new T.Vector3(.8,2.26,1.02),steam:steamTip.clone(),pitcher:new T.Vector3(3.5,.82,-.95),milk:new T.Vector3(5.1,.67,-.72),water:new T.Vector3(7.8,.48,1.975)};
  const groupTarget=new T.Vector3(.8,2.38,.79);
  const dockPositions={doseCup:doseCup.position.clone(),portafilter:portafilter.position.clone(),tamper:tamper.position.clone(),cup:cup.position.clone(),group:groupTarget.clone(),milkPitcher:milkPitcher.position.clone(),steam:steamDock.clone(),waterKettle:waterKettle.position.clone()};
  return {root,machine,knob,powerSwitch,powerLed,readyLed,portafilter,grounds,updateGrounds,tamper,cup,liquid,cupFoam,grinder,grinderRotor,grindLever,groupTarget,dockPositions,doseCup,doseGrounds,beans,anchors,steamWand,steamTip,steamDock,milkPitcher,pitcherMilk,pitcherFoam,milkBottle,waterKettle,modePlaque,setModeLabel,prepMat,materials:{ivory,chrome,coffeeMat,milkWhite,milkFoamMaterial}};
}
