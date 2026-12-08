// PROTOTYPE - NOT FOR PRODUCTION
// Procedural hard-surface character and weapon models for DUSTLINE.
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) throw new Error('DUSTLINE models need THREE loaded first');

  const fallback = {};
  const fallbackColors = {
    ivory:0xe9e5d7, ivoryShade:0xb9c0b9, dark:0x17252a, chrome:0x9caeaa,
    steel:0x53656a, rubber:0x18272a, fabric:0x233b40, cyan:0x00aeb3,
    coral:0xe8583d, glassCyan:0x65e5df, glassAmber:0xffad74,
    gold:0xd89044, teal:0x17444b
  };
  function material(name) {
    const library = window.DustMaterials;
    if (library && typeof library.get === 'function') {
      const shared = library.get(name);
      if (shared) return shared;
    }
    if (!fallback[name]) {
      const color = fallbackColors[name] || 0x889999;
      fallback[name] = new T.MeshStandardMaterial({
        color,
        roughness: name.startsWith('glass') ? 0.2 : (name === 'chrome' || name === 'steel' ? 0.32 : 0.62),
        metalness: ['chrome','steel','gold','teal','cyan','coral'].includes(name) ? 0.55 : 0.18,
        emissive: name === 'cyan' ? 0x004b50 : name === 'coral' ? 0x50160e : 0x000000,
        emissiveIntensity: 0.6,
        transparent: name.startsWith('glass'), opacity: name.startsWith('glass') ? 0.82 : 1
      });
    }
    return fallback[name];
  }
  const M = Object.fromEntries(['ivory','ivoryShade','dark','chrome','steel','rubber','fabric','cyan','coral','glassCyan','glassAmber','gold','teal'].map(n => [n,material(n)]));
  const roundGeo = T.RoundedBoxGeometry ? new T.RoundedBoxGeometry(1,1,1,1,0.1) : new T.BoxGeometry(1,1,1);
  const ballGeo = new T.SphereGeometry(1,16,12);
  const smallBallGeo = new T.SphereGeometry(1,10,8);
  const cylGeo = new T.CylinderGeometry(1,1,1,16,1);
  const fineCylGeo = new T.CylinderGeometry(1,1,1,12,1);
  const torusGeo = new T.TorusGeometry(1,0.12,8,24);
  const boxGeo = new T.BoxGeometry(1,1,1);
  const capsuleGeometries = new Map();

  function mesh(parent, geometry, mat, p, s, rot, shadow=true) {
    const o = new T.Mesh(geometry,mat);
    o.position.set(p[0],p[1],p[2]);
    o.scale.set(s[0],s[1],s[2]);
    if (rot) o.rotation.set(rot[0],rot[1],rot[2]);
    o.castShadow=shadow; o.receiveShadow=true;
    if (mat.transparent) o.userData.noBatch=true;
    parent.add(o); return o;
  }
  function plate(parent,mat,p,s,r) { return mesh(parent,roundGeo,mat,p,s,r); }
  function orb(parent,mat,p,s,small=false) { return mesh(parent,small?smallBallGeo:ballGeo,mat,p,s); }
  function cyl(parent,mat,p,s,rot,geo=cylGeo) { return mesh(parent,geo,mat,p,s,rot); }
  function tube(parent,mat,points,radius,segments=20) {
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(p[0],p[1],p[2])));
    return mesh(parent,new T.TubeGeometry(curve,segments,radius,8,false),mat,[0,0,0],[1,1,1]);
  }
  function screw(parent,x,y,z,side=1,mat=M.chrome) {
    cyl(parent,mat,[x,y,z],[0.013,0.013,0.008],[Math.PI/2,0,0],fineCylGeo);
    plate(parent,M.dark,[x,y,z+side*0.005],[0.012,0.0025,0.002],null);
  }
  function addSerrations(parent,x,zStart,count,mat=M.steel) {
    for(let i=0;i<count;i++) plate(parent,mat,[x,0.085,zStart+i*0.027],[0.011,0.035,0.012]);
  }
  function addSegment(arm, from, to, radius, mat) {
    const a=new T.Vector3(from[0],from[1],from[2]), b=new T.Vector3(to[0],to[1],to[2]);
    const delta=b.clone().sub(a);
    const cylinderLength=Math.max(0.01,delta.length()-radius*2);
    const key=radius.toFixed(3)+':'+cylinderLength.toFixed(3);
    let g=capsuleGeometries.get(key);
    if(!g) { g=new T.CapsuleGeometry(radius,cylinderLength,4,10); capsuleGeometries.set(key,g); }
    const part=mesh(arm,g,mat,[(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2],[1,1,1]);
    part.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());
    return part;
  }
  function addHose(arm, start, end, side) {
    const x=side*0.1;
    tube(arm,M.rubber,[start,[x*1.35,start[1]-0.08,start[2]+0.035],[x*1.18,end[1]+0.09,end[2]-0.015],end],0.018,16);
    for(const p of [start,end]) orb(arm,M.chrome,p,[0.033,0.033,0.033],true);
  }

  function createPistol() {
    const g=new T.Group();
    g.name='P-12 impulse pistol';
    // Forward is local -Z. Rounded shell volumes keep the receiver and grip tactile under light.
    plate(g,M.dark,[0,0.018,-0.035],[0.177,0.15,0.31]);
    plate(g,M.steel,[0,0.073,-0.125],[0.166,0.115,0.31]);
    plate(g,M.ivory,[0,0.019,0.085],[0.185,0.12,0.19]);
    plate(g,M.teal,[0,0.101,-0.145],[0.14,0.025,0.26]);
    // Slide rails, top optic channel, front and rear sights.
    plate(g,M.chrome,[0,0.137,-0.13],[0.13,0.018,0.3]);
    plate(g,M.dark,[0,0.154,-0.035],[0.034,0.016,0.055]);
    plate(g,M.cyan,[0,0.158,-0.235],[0.045,0.014,0.06]);
    // Barrel, recessed dark bore, and bright machined muzzle crown.
    cyl(g,M.steel,[0,0.018,-0.315],[0.041,0.041,0.19],[Math.PI/2,0,0]);
    cyl(g,M.chrome,[0,0.018,-0.414],[0.051,0.051,0.018],[Math.PI/2,0,0]);
    mesh(g,torusGeo,M.chrome,[0,0.018,-0.429],[0.043,0.043,0.043]);
    const bore=cyl(g,M.rubber,[0,0.018,-0.425],[0.028,0.028,0.004],[Math.PI/2,0,0],fineCylGeo);
    // Frame and angled grippy pistol grip.
    plate(g,M.rubber,[0,-0.128,0.113],[0.126,0.28,0.145],[0.18,0,0]);
    plate(g,M.dark,[0,-0.139,0.115],[0.14,0.205,0.142],[0.18,0,0]);
    plate(g,M.gold,[0,-0.105,0.035],[0.11,0.07,0.11]);
    // Two rows of molded grip panels and fasteners.
    for(const side of [-1,1]) {
      plate(g,M.teal,[side*0.073,-0.138,0.12],[0.012,0.17,0.12],[0.18,0,0]);
      for(let i=0;i<5;i++) plate(g,M.steel,[side*0.081,-0.205+i*0.029,0.12],[0.006,0.008,0.095],[0.18,0,0]);
      screw(g,side*0.086,0.057,-0.145,side);
      screw(g,side*0.086,-0.01,0.025,side,M.gold);
      // Slide serrations with shallow raised steel ridges.
      for(let i=0;i<6;i++) plate(g,M.ivoryShade,[side*0.086,0.083,-0.005+i*0.026],[0.01,0.074,0.009]);
    }
    // Trigger bow and separate trigger blade on each side.
    for(const side of [-1,1]) {
      const x=side*0.078;
      tube(g,M.chrome,[[x,-0.02,0.0],[x,-0.09,0.005],[x,-0.132,-0.045],[x,-0.124,-0.11],[x,-0.07,-0.12]],0.008,14);
      plate(g,M.gold,[side*0.081,-0.096,-0.057],[0.008,0.052,0.016],[0.12,0,0]);
    }
    // Side ejection port, slide catch and an illuminated, removable power cell.
    plate(g,M.rubber,[0.09,0.095,-0.105],[0.009,0.037,0.095]);
    plate(g,M.cyan,[0.096,0.096,-0.105],[0.006,0.012,0.054]);
    plate(g,M.chrome,[0.091,0.015,0.025],[0.018,0.055,0.047]);
    plate(g,M.gold,[0.093,-0.05,0.095],[0.02,0.058,0.07]);
    plate(g,M.glassCyan,[0.105,-0.05,0.095],[0.008,0.033,0.045]);
    // A compact under-rail, ports and team-neutral serial plaque.
    plate(g,M.dark,[0,-0.065,-0.12],[0.105,0.05,0.12]);
    plate(g,M.chrome,[0,0.095,0.185],[0.037,0.025,0.035]);
    plate(g,M.chrome,[0,0.099,-0.286],[0.043,0.025,0.038]);
    return g;
  }

  const knifeShape=new T.Shape();
  knifeShape.moveTo(-0.068,0.0); knifeShape.lineTo(0.068,0.0); knifeShape.lineTo(0.056,-0.23);
  knifeShape.lineTo(0.042,-0.34); knifeShape.lineTo(0,-0.46); knifeShape.lineTo(-0.048,-0.34); knifeShape.lineTo(-0.062,-0.2); knifeShape.closePath();
  const knifeBladeGeo=new T.ExtrudeGeometry(knifeShape,{depth:0.03,steps:1,bevelEnabled:true,bevelSegments:2,bevelSize:0.009,bevelThickness:0.01,curveSegments:4});

  function createKnife() {
    const g=new T.Group();
    g.name='DUSTLINE field knife';
    // Rounded grip with pommel, textured panels and a short crossguard.
    plate(g,M.rubber,[0,-0.005,0.135],[0.105,0.105,0.27],[0.12,0,0]);
    plate(g,M.teal,[0,-0.008,0.145],[0.112,0.079,0.19],[0.12,0,0]);
    plate(g,M.gold,[0,-0.009,0.28],[0.115,0.105,0.04]);
    plate(g,M.chrome,[0,0.002,0.015],[0.205,0.045,0.065]);
    for(const side of [-1,1]) {
      plate(g,M.ivoryShade,[side*0.058,-0.004,0.135],[0.008,0.05,0.19],[0.12,0,0]);
      for(let i=0;i<5;i++) plate(g,M.rubber,[side*0.061,-0.027+i*0.012,0.07+i*0.03],[0.009,0.004,0.012]);
      screw(g,side*0.062,0.006,0.06,side,M.chrome);
    }
    // Faceted double-edge profile extruded with a real bevel instead of a flat icon blade.
    const blade=new T.Mesh(knifeBladeGeo,M.chrome); blade.rotation.x=Math.PI/2; blade.position.set(0,0.016,0.045); blade.castShadow=true; blade.receiveShadow=true; g.add(blade);
    // Raised central fuller and steel cutting-edge bevel inlays.
    plate(g,M.steel,[0,0.024,-0.17],[0.018,0.006,0.23]);
    plate(g,M.ivoryShade,[-0.043,0.022,-0.16],[0.009,0.005,0.21],[0,0,-0.05]);
    plate(g,M.ivoryShade,[0.043,0.022,-0.16],[0.009,0.005,0.21],[0,0,0.05]);
    return g;
  }

  function createCharacter(team,variant=0) {
    const v=((variant%4)+4)%4;
    const accent=team===0?M.cyan:M.coral;
    const glass=team===0?M.glassCyan:M.glassAmber;
    const root=new T.Group(); root.name=team===0?'Vector operator':'Helios operator'; root.userData.team=team;

    // Hip pivots match the shared gameplay rig and leave both boot soles at world Y=0.
    const leftLeg=new T.Group(), rightLeg=new T.Group();
    leftLeg.position.set(-0.15,0.91,0); rightLeg.position.set(0.15,0.91,0);
    root.add(leftLeg,rightLeg);
    for(const [leg,side] of [[leftLeg,-1],[rightLeg,1]]) {
      addSegment(leg,[0,-0.025,0],[0,-0.42,0],0.092,M.fabric);
      plate(leg,M.ivory,[0,-0.22,-0.015],[0.185,0.34,0.19],[0.03,0,side*0.015]);
      plate(leg,accent,[0,-0.205,-0.119],[0.148,0.2,0.025]);
      plate(leg,M.ivoryShade,[0,-0.43,-0.014],[0.2,0.1,0.2]);
      addSegment(leg,[0,-0.46,0],[0,-0.77,0.006],0.073,M.rubber);
      plate(leg,M.ivory,[0,-0.6,-0.019],[0.17,0.31,0.16],[0.02,0,side*0.02]);
      plate(leg,accent,[0,-0.585,-0.105],[0.125,0.19,0.026]);
      plate(leg,M.dark,[0,-0.835,-0.035],[0.23,0.15,0.35],[0.04,0,0]);
      plate(leg,M.rubber,[0,-0.875,-0.075],[0.225,0.07,0.34]);
      plate(leg,M.ivoryShade,[0,-0.762,-0.164],[0.14,0.034,0.025]);
      plate(leg,M.chrome,[0,-0.495,-0.121],[0.16,0.026,0.026]);
      for(const x of [-0.065,0.065]) screw(leg,x,-0.45,-0.134,1,M.chrome);
      if(v===2 && side===-1) {
        plate(leg,M.gold,[0.09,-0.28,0.01],[0.055,0.2,0.17]);
        plate(leg,accent,[0.105,-0.28,-0.085],[0.018,0.14,0.045]);
      }
    }

    // Pelvis and naturally tapered torso, with a layered breastplate over the undersuit.
    plate(root,M.fabric,[0,0.98,0.015],[0.39,0.22,0.27]);
    plate(root,M.dark,[0,0.91,-0.02],[0.42,0.105,0.29]);
    plate(root,M.ivoryShade,[0,0.91,-0.177],[0.14,0.07,0.023]);
    plate(root,accent,[0.115,0.91,-0.195],[0.09,0.045,0.022]);
    plate(root,M.fabric,[0,1.19,0.005],[0.47,0.46,0.29]);
    plate(root,M.ivory,[0,1.23,-0.045],[0.5,0.39,0.29]);
    plate(root,M.ivoryShade,[0,1.25,-0.199],[0.43,0.3,0.055]);
    // Large colored chest armor reads clearly at distance while ivory stays the main shell.
    plate(root,accent,[0,1.27,-0.233],[0.35,0.26,0.055]);
    plate(root,M.ivory,[0,1.36,-0.268],[0.19,0.055,0.022]);
    plate(root,M.teal,[0,1.19,-0.269],[0.22,0.075,0.022]);
    plate(root,M.chrome,[0,1.17,-0.287],[0.105,0.035,0.015]);
    // Breastplate side wings, shoulder line and machined fasteners.
    for(const side of [-1,1]) {
      plate(root,M.ivory,[side*0.195,1.27,-0.16],[0.12,0.25,0.18],[0,0,side*0.16]);
      plate(root,accent,[side*0.205,1.3,-0.249],[0.09,0.17,0.027],[0,0,side*0.15]);
      screw(root,side*0.145,1.365,-0.279,1,M.chrome);
    }
    // Collar ring and rear equipment pack with twin thermal cylinders.
    plate(root,M.dark,[0,1.49,0.015],[0.31,0.105,0.24]);
    plate(root,M.ivoryShade,[0,1.545,0.018],[0.33,0.055,0.23]);
    plate(root,M.teal,[0,1.22,0.197],[0.34,0.38,0.19]);
    plate(root,M.ivoryShade,[0,1.25,0.297],[0.29,0.3,0.055]);
    plate(root,M.dark,[0,1.04,0.33],[0.26,0.085,0.03]);
    for(const side of [-1,1]) {
      cyl(root,M.chrome,[side*0.105,1.25,0.34],[0.058,0.058,0.25],[Math.PI/2,0,0]);
      cyl(root,M.cyan,[side*0.105,1.25,0.365],[0.03,0.03,0.06],[Math.PI/2,0,0]);
      plate(root,accent,[side*0.174,1.26,0.23],[0.027,0.23,0.06]);
    }
    // Two flexible coolant hoses link the pack, shoulder and collar.
    addHose(root,[-0.16,1.42,0.19],[-0.25,1.49,-0.015],-1);
    addHose(root,[0.16,1.42,0.19],[0.25,1.49,-0.015],1);
    plate(root,M.gold,[0,1.02,-0.2],[0.12,0.035,0.025]);

    // Arms are separate shoulder pivots so the main game can animate a walking gait.
    const leftArm=new T.Group(), rightArm=new T.Group();
    leftArm.position.set(-0.31,1.405,0.0); rightArm.position.set(0.31,1.405,0.0);
    root.add(leftArm,rightArm);
    for(const [arm,side] of [[leftArm,-1],[rightArm,1]]) {
      orb(arm,M.fabric,[0,-0.04,0],[0.12,0.13,0.13]);
      addSegment(arm,[0,-0.07,0],[side*0.015,-0.34,-0.015],0.075,M.fabric);
      plate(arm,M.ivory,[side*0.005,-0.19,-0.01],[0.17,0.25,0.19],[0,0,side*-0.06]);
      plate(arm,accent,[side*0.006,-0.16,-0.112],[0.145,0.12,0.027],[0,0,side*-0.06]);
      plate(arm,M.ivoryShade,[side*0.005,-0.305,-0.01],[0.15,0.075,0.17]);
      addSegment(arm,[side*0.012,-0.34,-0.015],[side*0.018,-0.49,-0.045],0.064,M.fabric);
      plate(arm,M.ivory,[side*0.018,-0.405,-0.05],[0.145,0.18,0.15],[0.18,0,side*-0.04]);
      plate(arm,accent,[side*0.018,-0.4,-0.13],[0.11,0.115,0.025]);
      plate(arm,M.dark,[side*0.018,-0.485,-0.05],[0.14,0.065,0.14]);
      for(let i=0;i<3;i++) plate(arm,M.chrome,[side*0.02,-0.35,-0.137+i*0.018],[0.09,0.008,0.007]);
      if(v===1 && side===1) {
        plate(arm,M.ivoryShade,[0.105,-0.15,-0.01],[0.1,0.24,0.2],[0,0,-0.14]);
        plate(arm,accent,[0.145,-0.15,-0.115],[0.04,0.15,0.028]);
      }
    }

    // Helmet proportions: adult-sized shell, lower jaw, wraparound visor, seals and team stripe.
    const head=new T.Group(); head.position.set(0,1.57,-0.01); root.add(head);
    orb(head,M.ivory,[0,0,0],[0.225,0.205,0.225]);
    plate(head,M.ivoryShade,[0,-0.14,-0.01],[0.29,0.115,0.23]);
    plate(head,M.dark,[0,-0.105,-0.158],[0.26,0.095,0.048]);
    // Spherical lens gives a curved, dark optical surface instead of a flat face slit.
    orb(head,M.dark,[0,0.01,-0.187],[0.199,0.115,0.073]);
    orb(head,glass,[0,0.012,-0.236],[0.164,0.077,0.026]);
    plate(head,M.chrome,[0,-0.077,-0.2],[0.105,0.018,0.022]);
    plate(head,accent,[0,0.154,-0.135],[0.15,0.055,0.035]);
    plate(head,M.teal,[0,0.19,0.055],[0.22,0.047,0.19]);
    // Side ear seals and helmet bolts.
    for(const side of [-1,1]) {
      cyl(head,M.dark,[side*0.216,-0.035,0],[0.045,0.045,0.09],[0,0,Math.PI/2]);
      cyl(head,M.chrome,[side*0.235,-0.035,-0.005],[0.029,0.029,0.025],[0,0,Math.PI/2],fineCylGeo);
      screw(head,side*0.15,0.14,-0.13,1,M.chrome);
      plate(head,accent,[side*0.211,0.04,-0.08],[0.025,0.11,0.09]);
    }
    if(v===0) {
      // Slim comms aerial, contained inside the 1.85 m silhouette.
      cyl(head,M.dark,[-0.12,0.202,0.03],[0.012,0.075,0.012],[0,0,-0.25],fineCylGeo);
      orb(head,accent,[-0.129,0.242,0.03],[0.019,0.019,0.019],true);
    } else if(v===1) {
      // Broad surveyor brow and compact rangefinder.
      plate(head,M.ivoryShade,[0,0.2,-0.14],[0.32,0.08,0.08]);
      plate(head,M.glassAmber,[0.16,0.075,-0.206],[0.06,0.055,0.025]);
      plate(head,M.teal,[0,0.244,0.02],[0.19,0.055,0.16]);
    } else if(v===2) {
      // Asymmetric side sensor pod and armored neck side.
      plate(head,M.ivoryShade,[0.22,0.01,0.01],[0.09,0.17,0.18]);
      plate(head,accent,[0.27,0.015,-0.055],[0.025,0.085,0.08]);
      cyl(head,M.gold,[0.27,-0.05,0.04],[0.04,0.04,0.09],[0,0,Math.PI/2]);
    } else {
      // Distinct finned helmet crown, still below the shared full-height silhouette.
      plate(head,M.ivoryShade,[0,0.215,0.015],[0.27,0.065,0.17]);
      plate(head,accent,[0,0.25,-0.015],[0.13,0.027,0.09]);
      for(const side of [-1,1]) plate(head,M.chrome,[side*0.145,0.196,0.02],[0.045,0.1,0.14],[0,0,side*0.16]);
    }
    // Fine seams, shoulder fasteners and forearm status lights finish the field armor.
    for(const side of [-1,1]) {
      screw(root,side*0.25,1.43,-0.04,1,M.chrome);
      plate(root,M.chrome,[side*0.38,1.1,-0.015],[0.018,0.075,0.105]);
      plate(root,accent,[side*0.39,1.1,-0.075],[0.012,0.045,0.018]);
    }

    // Weapon props attach at the hand line and aim along the operator's forward -Z axis.
    const pistol=createPistol(); pistol.position.set(0,-0.39,-0.095); rightArm.add(pistol);
    const knife=createKnife(); knife.position.set(0,-0.48,-0.18); knife.rotation.x=-0.12; leftArm.add(knife);
    root.userData.leftLeg=leftLeg; root.userData.rightLeg=rightLeg;
    root.userData.leftArm=leftArm; root.userData.rightArm=rightArm;
    root.userData.pistol=pistol; root.userData.knife=knife; root.userData.head=head;
    root.userData.weaponMounts={pistol:rightArm,knife:leftArm};
    return root;
  }

  function createViewArms() {
    const view=new T.Group(); view.name='P-12 first-person gauntlet';
    // This local arrangement aligns the glove around the gun grip at (0,-0.14,+0.1),
    // then carries a plated sleeve back toward the player along +Z.
    const sleeve=new T.Group(); view.add(sleeve);
    addSegment(sleeve,[0.035,-0.2,0.16],[0.07,-0.29,0.61],0.083,M.fabric);
    plate(sleeve,M.teal,[0.06,-0.26,0.41],[0.18,0.19,0.42],[0.16,0.06,-0.13]);
    plate(sleeve,M.ivory,[0.05,-0.26,0.38],[0.16,0.11,0.25],[0.16,0.06,-0.13]);
    plate(sleeve,M.gold,[0.047,-0.254,0.24],[0.17,0.035,0.04],[0.12,0.04,-0.1]);
    plate(sleeve,M.chrome,[0.01,-0.195,0.17],[0.18,0.035,0.055]);
    plate(sleeve,M.cyan,[0.05,-0.2,0.34],[0.03,0.045,0.17],[0.16,0.06,-0.13]);
    // Palm bridge, thumb and three visible curled fingers around the grip.
    orb(view,M.rubber,[0,-0.145,0.085],[0.085,0.061,0.075]);
    plate(view,M.dark,[0.052,-0.16,0.065],[0.05,0.037,0.105],[0.1,0,0.2]);
    for(let i=0;i<3;i++) {
      const x=-0.045+i*0.045;
      plate(view,M.rubber,[x,-0.19,0.065],[0.038,0.032,0.09],[0.1,0,0]);
      plate(view,M.ivoryShade,[x,-0.191,0.021],[0.027,0.01,0.018]);
    }
    plate(view,M.rubber,[0.06,-0.11,0.09],[0.075,0.034,0.04],[0,0,-0.55]);
    for(const side of [-1,1]) screw(sleeve,0.05+side*0.057,-0.25,0.29,1,M.chrome);
    return view;
  }

  window.DustModels={createCharacter,createPistol,createKnife,createViewArms};
})();
