/* The compact black grinder follows the supplied photograph; its top bowl is movable. */
export function createReferenceGrinder(T, h) {
  const { root, mat, mesh, box, cylinder, torus, decal, rand, coffeeMat, beanMaterial, satin, chrome, black } = h;
  const shell = mat('#17191a', .25, .13);
  const base = mat('#0d0f10', .32, .08);
  const edge = mat('#333638', .24, .22);
  const buttonMaterial = mat('#25282a', .26, .06);
  // A little opaque edge overlap avoids pale triangle seams in the Canvas fallback.
  for (const material of [shell, base, edge, buttonMaterial]) {material.userData.canvasSeamWidth = .9;material.userData.surface='plastic';}

  // Curved PlaneGeometry keeps the printed markings legible in both renderers.
  function curvedDecal(parent, width, height, y, radius, draw, tw = 1024, th = 256) {
    const object = decal(parent, width, height, 0, y, radius, draw, tw, th);
    object.geometry.dispose();
    const geometry = new T.PlaneGeometry(width, height, 10, 1);
    const positions = geometry.attributes.position;
    for (let i = 0; i < positions.count; i++) {
      const angle = positions.getX(i) / radius;
      positions.setXYZ(i, Math.sin(angle) * radius, positions.getY(i), Math.cos(angle) * radius - radius);
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
    object.geometry = geometry;
    object.renderOrder = .12;
    return object;
  }

  const grinder = new T.Group();
  grinder.name = 'reference-grinder';
  grinder.position.set(-2, 0, -.15);
  root.add(grinder);

  const baseProfile = [
    new T.Vector2(0, .025), new T.Vector2(.47, .025), new T.Vector2(.525, .065),
    new T.Vector2(.548, .14), new T.Vector2(.548, .21), new T.Vector2(.535, .27),
    new T.Vector2(0, .27)
  ];
  mesh(new T.LatheGeometry(baseProfile, 40), base, grinder);
  const bandSteel = satin.clone();
  Object.assign(bandSteel.userData, { polishedMetal: true, screenReflection: false, ultraRoughness: .28 });
  cylinder(grinder, .535, .538, .39, bandSteel, 0, .445, 0, 48).name = 'grinder-steel-band';
  const lowerSeam = torus(grinder, .533, .009, edge, 0, .252, 0); lowerSeam.rotation.x = Math.PI / 2;
  const upperSeam = torus(grinder, .532, .009, chrome, 0, .638, 0); upperSeam.rotation.x = Math.PI / 2;
  const bodyProfile = [
    new T.Vector2(0, .635), new T.Vector2(.528, .635), new T.Vector2(.533, .70),
    new T.Vector2(.523, 1.59), new T.Vector2(.519, 1.72), new T.Vector2(.505, 1.78),
    new T.Vector2(0, 1.78)
  ];
  mesh(new T.LatheGeometry(bodyProfile, 48), shell, grinder);
  cylinder(grinder, .509, .509, .034, black, 0, 1.772, 0, 40);

  const badge = curvedDecal(grinder, .78, .226, .44, .548, (c, w, hh) => {
    c.clearRect(0, 0, w, hh);
    c.fillStyle = '#d7dcde'; c.beginPath(); c.roundRect(20, 16, w - 40, hh - 32, 68); c.fill();
    c.fillStyle = '#111415'; c.beginPath(); c.roundRect(34, 29, w - 68, hh - 58, 54); c.fill();
    c.strokeStyle = '#f2f1e9'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#f2f1e9'; c.font = 'bold 91px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('De’Longhi', w / 2, hh / 2 + 8, w - 110);
  }, 768, 224);
  badge.name = 'grinder-nameplate';

  const marks = curvedDecal(grinder, .92, .286, 1.075, .544, (c, w, hh) => {
    c.clearRect(0, 0, w, hh); c.fillStyle = '#d9d9d2'; c.strokeStyle = '#c4c7c4';
    c.textAlign = 'center'; c.font = '54px Arial';
    c.fillText('COARSE', w * .18, 68); c.fillText('MEDIUM', w * .50, 68); c.fillText('FINE', w * .82, 68);
    c.lineWidth = 4; c.beginPath(); c.moveTo(w * .23, 119); c.lineTo(w * .43, 119); c.moveTo(w * .57, 119); c.lineTo(w * .76, 119); c.stroke();
    for (const x of [.18, .50, .82]) { c.beginPath(); c.arc(w * x, 117, 9, 0, Math.PI * 2); c.stroke(); }
    c.font = '63px Arial';
    [2, 4, 6, 8, 10, 12].forEach((value, i) => c.fillText(String(value), w * (.14 + i * .144), 237));
    for (const x of [w * .035, w * .965]) {
      c.beginPath(); c.moveTo(x - 17, 181); c.lineTo(x + 13, 181); c.lineTo(x + 10, 211); c.quadraticCurveTo(x - 2, 224, x - 14, 211); c.closePath(); c.stroke();
      c.beginPath(); c.arc(x + 15, 195, 10, -Math.PI / 2, Math.PI / 2); c.stroke();
    }
  }, 1024, 288);
  marks.name = 'grinder-measure-markings';

  // The only motor control is the small black key on the front of the body.
  const grindLever = new T.Group();
  grindLever.name = 'grinder-front-key'; grindLever.userData.action = 'grind';
  grindLever.position.set(-.055, .817, .526); grinder.add(grindLever);
  box(grindLever, .49, .244, .045, .108, base, 0, 0, 0);
  const key = box(grindLever, .443, .205, .060, .089, buttonMaterial, 0, 0, .029);
  grindLever.userData.paddle = key;
  box(grindLever, .26, .008, .005, .003, edge, 0, .075, .062);

  // This bowl replaces an external hopper or outlet: it is lifted to transfer the grounds.
  const doseCup = new T.Group();
  doseCup.name = 'grinder-removable-bowl'; doseCup.userData.action = 'dose';
  doseCup.position.set(-2, 1.78, -.15); root.add(doseCup);
  doseCup.userData.pickPoint = new T.Vector3(0, .38, 0);
  doseCup.userData.pourLip = new T.Vector3(.548, .814, 0);
  doseCup.userData.emptyY = .095; doseCup.userData.fullY = .50;
  doseCup.userData.innerRadius = .478;

  cylinder(doseCup, .501, .491, .055, bandSteel, 0, .034, 0, 48);
  // A thin smoked shell shows the beans and picks up the room reflections.
  // Three.js volume transmission would redraw all opaque objects for this cup.
  const glass = new T.MeshStandardMaterial({ color: '#92979b', roughness: .17, metalness: .02,
    transparent: true, opacity: .23, depthWrite: false, side: T.DoubleSide });
  Object.assign(glass.userData,{surface:'glass',thinGlass:true});
  const wall = mesh(new T.CylinderGeometry(.552, .517, .76, 48, 1, true), glass, doseCup, 0, .43, 0);
  wall.name = 'grinder-smoked-bowl'; wall.castShadow = false;
  const glassEdge = mat('#afb5b8', .19, .14, { transparent: true, opacity: .48, depthWrite: false });
  glassEdge.userData.surface='glass';
  const lowerRim = torus(doseCup, .517, .013, glassEdge, 0, .058, 0); lowerRim.rotation.x = Math.PI / 2;
  const upperRim = torus(doseCup, .548, .012, glassEdge, 0, .802, 0); upperRim.rotation.x = Math.PI / 2;

  const grinderRotor = new T.Group(); grinderRotor.name = 'grinder-rotor';
  grinderRotor.position.y = .079; doseCup.add(grinderRotor);
  cylinder(grinderRotor, .063, .073, .062, chrome, 0, .016, 0, 24);
  const blade = box(grinderRotor, .64, .019, .105, .018, bandSteel, 0, .020, 0); blade.rotation.y = .24;

  const beans = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), beanMaterial, 72);
  beans.name = 'bowl-coffee-beans'; beans.castShadow = true; beans.receiveShadow = true;
  const bean = new T.Object3D();
  for (let i = 0; i < 72; i++) {
    const angle = rand() * Math.PI * 2, radius = Math.sqrt(rand()) * .405;
    bean.position.set(Math.cos(angle) * radius, .12 + rand() * .32, Math.sin(angle) * radius);
    bean.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    bean.scale.set(.061, .035, .043); bean.updateMatrix(); beans.setMatrixAt(i, bean.matrix);
  }
  beans.userData.fullCount = 72; beans.userData.emptyY = .095; beans.userData.fullY = .49;
  doseCup.add(beans);
  const doseGrounds = cylinder(doseCup, .478, .478, .025, coffeeMat, 0, .095, 0, 48);
  doseGrounds.name = 'dosing-grounds'; doseGrounds.visible = false;
  doseGrounds.userData.emptyY = .095; doseGrounds.userData.fullY = .50;

  const lid = new T.Group(); lid.name = 'grinder-lid'; lid.position.y = .80; doseCup.add(lid);
  cylinder(lid, .575, .566, .038, base, 0, .013, 0, 48);
  const lidProfile = [new T.Vector2(.575, .028), new T.Vector2(.52, .063), new T.Vector2(.36, .088), new T.Vector2(0, .088)];
  mesh(new T.LatheGeometry(lidProfile, 48), shell, lid);
  cylinder(lid, .18, .20, .017, edge, 0, .093, 0, 32);
  return { grinder, grinderRotor, grindLever, doseCup, doseGrounds, beans };
}
