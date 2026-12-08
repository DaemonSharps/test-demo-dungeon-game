// PROTOTYPE - NOT FOR PRODUCTION
// Original low-poly character and weapon models for DUSTLINE.
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) throw new Error('DUSTLINE models need THREE loaded first');

  const mats = {
    undersuit: new T.MeshStandardMaterial({ color: 0x182b32, roughness: 0.78, metalness: 0.2 }),
    joint: new T.MeshStandardMaterial({ color: 0x30444a, roughness: 0.62, metalness: 0.42 }),
    ivory: new T.MeshStandardMaterial({ color: 0xe9e5d7, roughness: 0.42, metalness: 0.32 }),
    ivoryShade: new T.MeshStandardMaterial({ color: 0xb9c0b9, roughness: 0.52, metalness: 0.38 }),
    dark: new T.MeshStandardMaterial({ color: 0x17252a, roughness: 0.3, metalness: 0.68 }),
    chrome: new T.MeshStandardMaterial({ color: 0x9caeaa, roughness: 0.22, metalness: 0.82 }),
    cyan: new T.MeshStandardMaterial({ color: 0x00aeb3, emissive: 0x00575d, emissiveIntensity: 0.72, roughness: 0.25, metalness: 0.24 }),
    coral: new T.MeshStandardMaterial({ color: 0xe8583d, emissive: 0x5e1c12, emissiveIntensity: 0.45, roughness: 0.32, metalness: 0.22 }),
    glassCyan: new T.MeshStandardMaterial({ color: 0x6ff4ed, emissive: 0x1e9d9a, emissiveIntensity: 1.3, roughness: 0.16, metalness: 0.28 }),
    glassAmber: new T.MeshStandardMaterial({ color: 0xffc18c, emissive: 0xa4461b, emissiveIntensity: 1.05, roughness: 0.19, metalness: 0.2 }),
    gold: new T.MeshStandardMaterial({ color: 0xd89044, roughness: 0.34, metalness: 0.56 })
  };
  const boxGeo = new T.BoxGeometry(1, 1, 1);
  const cylGeo = new T.CylinderGeometry(1, 1, 1, 8, 1);
  const sphGeo = new T.IcosahedronGeometry(1, 1);
  function part(parent, geo, mat, p, s, rot) {
    const m = new T.Mesh(geo, mat);
    m.position.set(p[0], p[1], p[2]);
    m.scale.set(s[0], s[1], s[2]);
    if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  function box(parent, mat, p, s, rot) { return part(parent, boxGeo, mat, p, s, rot); }
  function cyl(parent, mat, p, s, rot) { return part(parent, cylGeo, mat, p, s, rot); }
  function ball(parent, mat, p, s) { return part(parent, sphGeo, mat, p, s); }
  function bar(parent, mat, a, b, radius, sides) {
    const d = new T.Vector3(b[0]-a[0], b[1]-a[1], b[2]-a[2]);
    const g = new T.CylinderGeometry(radius * 0.82, radius, d.length(), sides || 8, 1);
    const m = new T.Mesh(g, mat);
    m.position.set((a[0]+b[0])/2, (a[1]+b[1])/2, (a[2]+b[2])/2);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), d.normalize());
    m.castShadow = true;
    parent.add(m);
    return m;
  }
  function createPistol() {
    const g = new T.Group();
    // Compact squared receiver, the long axis points toward -Z.
    box(g, mats.dark, [0,0,0], [0.16,0.17,0.43]);
    box(g, mats.chrome, [0,0.038,-0.12], [0.145,0.075,0.24]);
    box(g, mats.ivory, [0,0.016,0.012], [0.19,0.13,0.2]);
    box(g, mats.cyan, [0,0.084,-0.058], [0.052,0.012,0.115]);
    box(g, mats.dark, [0,-0.139,0.12], [0.12,0.28,0.14], [-0.16,0,0]);
    box(g, mats.joint, [0,-0.13,0.123], [0.126,0.135,0.145], [-0.16,0,0]);
    // Barrel, muzzle and tactile side controls.
    cyl(g, mats.chrome, [0,0.004,-0.275], [0.045,0.15,0.045], [Math.PI/2,0,0]);
    box(g, mats.dark, [0,0.014,-0.328], [0.105,0.07,0.062]);
    box(g, mats.coral, [0.091,0.025,-0.1], [0.017,0.035,0.095]);
    box(g, mats.dark, [-0.084,0.034,0.005], [0.018,0.028,0.07]);
    box(g, mats.chrome, [0,0.099,0.072], [0.025,0.024,0.035]);
    box(g, mats.chrome, [0,0.1,-0.205], [0.031,0.024,0.04]);
    // Underslung power cell.
    box(g, mats.gold, [0,-0.075,-0.085], [0.095,0.07,0.095]);
    box(g, mats.glassCyan, [0,-0.079,-0.09], [0.048,0.014,0.061]);
    return g;
  }
  function createKnife() {
    const g = new T.Group();
    box(g, mats.dark, [0,-0.002,0.11], [0.105,0.105,0.22]);
    box(g, mats.gold, [0,0.003,-0.006], [0.19,0.045,0.07]);
    // Faceted blade tip leading forward along -Z.
    const shape = new T.Shape();
    shape.moveTo(-0.06,0); shape.lineTo(0.06,0); shape.lineTo(0.052,-0.27); shape.lineTo(0,-0.43); shape.lineTo(-0.045,-0.31); shape.closePath();
    const geo = new T.ExtrudeGeometry(shape, { depth:0.018, bevelEnabled:true, bevelSegments:1, steps:1, bevelSize:0.008, bevelThickness:0.008 });
    const blade = new T.Mesh(geo, mats.chrome);
    blade.rotation.x = Math.PI / 2;
    blade.position.set(0,0.014,0.018);
    blade.castShadow = true;
    g.add(blade);
    box(g, mats.cyan, [0,0.039,-0.06], [0.018,0.012,0.14]);
    // Ribbed dark grip.
    for (let i=0;i<4;i++) box(g, mats.ivoryShade, [0,-0.008,0.043+i*0.043], [0.11,0.018,0.012]);
    return g;
  }
  function createCharacter(team, variant) {
    const v = (variant || 0) % 4;
    const accent = team === 0 ? mats.cyan : mats.coral;
    const visor = team === 0 ? mats.glassCyan : mats.glassAmber;
    const root = new T.Group();
    root.userData.team = team;
    // Leg pivots at the hips and arms at the shoulders for simple walk animation.
    const leftLeg = new T.Group(); leftLeg.position.set(-0.16,0.83,0); root.add(leftLeg);
    const rightLeg = new T.Group(); rightLeg.position.set(0.16,0.83,0); root.add(rightLeg);
    [leftLeg,rightLeg].forEach((leg,i)=>{
      box(leg,mats.undersuit,[0,-0.19,0],[0.18,0.39,0.2]);
      box(leg,mats.ivory,[0,-0.22,0.014],[0.205,0.25,0.22]);
      box(leg,accent,[0,-0.21,-0.117],[0.16,0.17,0.022]);
      box(leg,mats.joint,[0,-0.43,-0.025],[0.23,0.11,0.34]);
      box(leg,mats.undersuit,[0,-0.555,-0.02],[0.16,0.28,0.18]);
      box(leg,mats.ivory,[0,-0.575,-0.105],[0.19,0.29,0.045]);
      box(leg,accent,[0,-0.56,-0.134],[0.14,0.19,0.022]);
      box(leg,mats.dark,[0,-0.76,-0.045],[0.235,0.1,0.37]);
      box(leg,mats.chrome,[0,-0.722,-0.145],[0.13,0.055,0.022]);
      if (v === 1 && i === 0) box(leg,mats.gold,[0.105,-0.24,0],[0.045,0.18,0.18]);
    });
    box(root,mats.undersuit,[0,0.91,0],[0.38,0.26,0.24]);
    box(root,mats.ivory,[0,1.08,-0.005],[0.52,0.43,0.3]);
    // Contoured-looking overlapping chest plates and team identification.
    box(root,mats.ivoryShade,[0,1.18,-0.166],[0.38,0.18,0.035]);
    box(root,accent,[0,1.14,-0.202],[0.38,0.25,0.045]);
    box(root,mats.ivory,[0,1.22,-0.23],[0.14,0.055,0.018]);
    box(root,accent,[0,1.065,-0.232],[0.2,0.045,0.018]);
    box(root,mats.dark,[0,1.015,-0.17],[0.2,0.07,0.025]);
    box(root,mats.gold,[0.12,1.025,-0.192],[0.044,0.036,0.02]);
    // Belt, cell and compact backpack; no oversize shape affects collision profile.
    box(root,mats.dark,[0,0.87,-0.006],[0.4,0.1,0.25]);
    box(root,mats.ivoryShade,[0.04,0.87,-0.14],[0.13,0.12,0.06]);
    box(root,accent,[-0.13,0.88,-0.146],[0.06,0.07,0.025]);
    box(root,mats.joint,[0,1.08,0.2],[0.34,0.37,0.17]);
    box(root,mats.ivory,[0,1.13,0.292],[0.28,0.25,0.06]);
    box(root,accent,[0,1.11,0.33],[0.12,0.055,0.025]);
    box(root,mats.glassCyan,[0,1.31,0.205],[0.1,0.075,0.025]);
    // Shoulder pivots and plated arms.
    const leftArm = new T.Group(); leftArm.position.set(-0.33,1.2,-0.005); root.add(leftArm);
    const rightArm = new T.Group(); rightArm.position.set(0.33,1.2,-0.005); root.add(rightArm);
    [leftArm,rightArm].forEach((arm,i)=>{
      const side=i===0?-1:1;
      ball(arm,mats.ivory,[side*0.055,-0.015,0],[0.15,0.15,0.14]);
      box(arm,mats.ivory,[side*0.06,-0.12,-0.005],[0.18,0.22,0.2],[0,0,side*-0.08]);
      box(arm,accent,[side*0.055,-0.045,-0.112],[0.16,0.13,0.035]);
      box(arm,mats.joint,[side*0.055,-0.27,-0.01],[0.145,0.11,0.15]);
      box(arm,mats.undersuit,[side*0.055,-0.35,-0.018],[0.135,0.12,0.14]);
      box(arm,mats.dark,[side*0.055,-0.415,-0.025],[0.14,0.075,0.15]);
      if (v===2 && i===0) box(arm,mats.ivoryShade,[side*0.08,-0.22,-0.105],[0.08,0.035,0.025]);
    });
    // Helmet shell and broad luminous faceplate make teams readable at range.
    const head = new T.Group(); head.position.set(0,1.57,-0.008); root.add(head);
    ball(head,mats.ivory,[0,0,0],[0.245,0.255,0.24]);
    box(head,mats.ivoryShade,[0,-0.145,0.01],[0.26,0.055,0.25]);
    box(head,mats.dark,[0,0.025,-0.207],[0.3,0.105,0.04]);
    box(head,visor,[0,0.025,-0.232],[0.23,0.052,0.022]);
    box(head,mats.chrome,[0,-0.05,-0.225],[0.075,0.018,0.02]);
    box(head,accent,[0,0.145,-0.13],[0.11,0.04,0.028]);
    if (v===0) {
      bar(head,mats.joint,[-0.14,0.18,0.035],[-0.19,0.25,0.055],0.014,6);
      ball(head,accent,[-0.19,0.255,0.055],[0.035,0.035,0.035]);
    } else if (v===1) {
      box(head,mats.ivoryShade,[0,0.125,0.16],[0.34,0.1,0.12]);
      box(head,accent,[0,0.12,0.225],[0.12,0.035,0.022]);
    } else if (v===2) {
      box(head,mats.ivoryShade,[0.14,0.01,0],[0.12,0.18,0.2]);
      box(head,mats.gold,[0.18,0,-0.095],[0.025,0.035,0.07]);
    } else {
      box(head,mats.chrome,[0,0.18,0.03],[0.27,0.06,0.12]);
      box(head,accent,[0,0.214,0.01],[0.08,0.024,0.08]);
    }
    // Weapons sit at the glove line; their local -Z axes aim forward with arms lowered.
    const pistol = createPistol(); pistol.position.set(0,-0.39,-0.11); rightArm.add(pistol);
    const knife = createKnife(); knife.position.set(0,-0.39,-0.11); knife.rotation.x = -0.2; leftArm.add(knife);
    root.userData.leftLeg=leftLeg; root.userData.rightLeg=rightLeg;
    root.userData.leftArm=leftArm; root.userData.rightArm=rightArm;
    root.userData.pistol=pistol; root.userData.knife=knife; root.userData.head=head;
    root.userData.weaponMounts={pistol:rightArm,knife:leftArm};
    return root;
  }
  window.DustModels = { createCharacter, createPistol, createKnife };
})();
