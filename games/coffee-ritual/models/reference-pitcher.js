/* Polished steel milk pitcher, built from the supplied reference photograph.
   The open pouring lip is part of the vessel wall; the handle is a flat steel band. */
export function createReferencePitcher(T, h) {
  const { root, mat, mesh, cylinder } = h;
  const milkPitcher = new T.Group();
  milkPitcher.name = 'milk-pitcher';
  milkPitcher.position.set(3.5, .04, -.95);
  milkPitcher.userData.action = 'pitcher';
  root.add(milkPitcher);

  // Keep the animated root unrotated. Only the visual body faces the worktop.
  const body = new T.Group();
  body.name = 'pitcher-reference-body';
  body.rotation.y = -.75;
  body.position.y = -.025;
  milkPitcher.add(body);

  const steel = mat('#dce2e1', .17, .96);
  const innerSteel = mat('#c3cbca', .26, .93);
  const rimSteel = mat('#e4e8e6', .22, .94);
  for(const material of [steel,innerSteel,rimSteel]){
    Object.assign(material.userData,{surface:'steel',polishedMetal:true,ultraRoughness:material.roughness+.06});
  }
  const segments = 80;
  const openingHalfAngle = .43;

  function lipWeight(angle) {
    const a = Math.min(angle, Math.PI * 2 - angle);
    if (a >= openingHalfAngle) return 0;
    return Math.pow(Math.cos(a / openingHalfAngle * Math.PI / 2), 2);
  }

  function point(radius, y, angle, flare = 0, rise = 0) {
    const weight = lipWeight(angle);
    return [radius * Math.sin(angle), y + rise * weight, radius * Math.cos(angle) + flare * weight];
  }

  function wall(profile, inward, material, name) {
    const positions = [], indices = [], uvs = [];
    for (const [radius, y, flare = 0, rise = 0] of profile) {
      for (let i = 0; i <= segments; i++) {
        positions.push(...point(radius, y, i / segments * Math.PI * 2, flare, rise));
        uvs.push(i / segments,y);
      }
    }
    for (let row = 0; row < profile.length - 1; row++) {
      for (let i = 0; i < segments; i++) {
        const a = row * (segments + 1) + i, b = a + 1, d = a + segments + 1, c = d + 1;
        if (inward) indices.push(a, d, b, b, d, c);
        else indices.push(a, b, d, b, c, d);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    // The UV seam runs through the spout. Both copies represent the same
    // point on a symmetric profile and must reflect light in the same direction.
    const normals = geometry.attributes.normal;
    const seam = new T.Vector3();
    for (let row = 0; row < profile.length; row++) {
      const first = row * (segments + 1), last = first + segments;
      seam.set(0, normals.getY(first) + normals.getY(last),
        normals.getZ(first) + normals.getZ(last)).normalize();
      normals.setXYZ(first, seam.x, seam.y, seam.z);
      normals.setXYZ(last, seam.x, seam.y, seam.z);
    }
    const result = mesh(geometry, material, body); result.name = name;
    return result;
  }

  // The rounded foot is broader than the upper wall, as on the photographed pitcher.
  const outerProfile = [
    [.286, .025],
    [.318, .035],
    [.325, .080],
    [.306, .700],
    [.303, .830, .030, .005],
    [.302, .900, .135, .025]
  ];
  const innerProfile = [
    [.301, .068],
    [.291, .700],
    [.291, .830, .030, .005],
    [.290, .900, .135, .025]
  ];
  wall(outerProfile, false, steel, 'pitcher-outer-steel');
  wall(innerProfile, true, innerSteel, 'pitcher-inner-steel');

  // Thin joined upper edge, including the extended open lip. Nothing spans the opening.
  const rimPositions = [], rimIndices = [];
  for (let i = 0; i < segments; i++) {
    const a = i / segments * Math.PI * 2;
    rimPositions.push(...point(.302, .900, a, .135, .025));
    rimPositions.push(...point(.290, .900, a, .135, .025));
  }
  for (let i = 0; i < segments; i++) {
    const outer = i * 2, inner = outer + 1, nextOuter = ((i + 1) % segments) * 2, nextInner = nextOuter + 1;
    rimIndices.push(outer, nextOuter, inner, nextOuter, nextInner, inner);
  }
  const rimGeometry = new T.BufferGeometry();
  rimGeometry.setAttribute('position', new T.Float32BufferAttribute(rimPositions, 3));
  rimGeometry.setIndex(rimIndices); rimGeometry.computeVertexNormals();
  const rim = mesh(rimGeometry, rimSteel, body); rim.name = 'pitcher-open-pouring-rim';

  function floor(radius, y, upward, material, name) {
    const positions = [0, y, 0], indices = [];
    for (let i = 0; i <= segments; i++) {
      const a = i / segments * Math.PI * 2;
      positions.push(Math.sin(a) * radius, y, Math.cos(a) * radius);
    }
    for (let i = 0; i < segments; i++) {
      if (upward) indices.push(0, i + 1, i + 2);
      else indices.push(0, i + 2, i + 1);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    const result = mesh(geometry, material, body); result.name = name;
  }
  floor(.286, .025, false, innerSteel, 'pitcher-base');
  floor(.301, .068, true, innerSteel, 'pitcher-inner-floor');

  // Sweep a rectangular strip instead of a round tube to match the flat bent handle.
  const path = new T.CatmullRomCurve3([
    new T.Vector3(0, .790, -.303),
    new T.Vector3(0, .829, -.416),
    new T.Vector3(0, .761, -.537),
    new T.Vector3(0, .572, -.623),
    new T.Vector3(0, .377, -.626),
    new T.Vector3(0, .275, -.522),
    new T.Vector3(0, .267, -.316)
  ], false, 'centripetal');
  const handleSegments = 36, halfWidth = .048, halfThickness = .0075;
  const handlePositions = [], handleIndices = [];
  for (let i = 0; i <= handleSegments; i++) {
    const t = i / handleSegments, p = path.getPoint(t), tangent = path.getTangent(t).normalize();
    const ny = -tangent.z, nz = tangent.y;
    for (const [x, sign] of [[-halfWidth, 1], [halfWidth, 1], [halfWidth, -1], [-halfWidth, -1]]) {
      handlePositions.push(x, p.y + ny * halfThickness * sign, p.z + nz * halfThickness * sign);
    }
  }
  for (let i = 0; i < handleSegments; i++) {
    for (let j = 0; j < 4; j++) {
      const a = i * 4 + j, b = i * 4 + (j + 1) % 4, d = a + 4, c = b + 4;
      handleIndices.push(a, b, d, b, c, d);
    }
  }
  handleIndices.push(0, 2, 1, 0, 3, 2);
  const end = handleSegments * 4;
  handleIndices.push(end, end + 1, end + 2, end, end + 2, end + 3);
  const handleGeometry = new T.BufferGeometry();
  handleGeometry.setAttribute('position', new T.Float32BufferAttribute(handlePositions, 3));
  handleGeometry.setIndex(handleIndices); handleGeometry.computeVertexNormals();
  const handle = mesh(handleGeometry, steel, body); handle.name = 'pitcher-flat-steel-handle';
  // Small flush weld plates at the two ends of the strip.
  mesh(new T.BoxGeometry(.113, .070, .017), rimSteel, body, 0, .790, -.303).name = 'pitcher-handle-upper-weld';
  mesh(new T.BoxGeometry(.113, .058, .017), rimSteel, body, 0, .267, -.316).name = 'pitcher-handle-lower-weld';

  const milkWhite = mat('#fff5e5', .41);
  const milkFoamMaterial = mat('#fff9ed', .88);
  // Radius remains safely within the tapered wall at every supported fill level.
  const pitcherMilk = cylinder(milkPitcher, .277, .277, .012, milkWhite, 0, .12, 0, 32);
  pitcherMilk.name = 'pitcher-milk'; pitcherMilk.visible = false;
  pitcherMilk.userData.emptyY = .12; pitcherMilk.userData.fullY = .70;
  const pitcherFoam = cylinder(milkPitcher, .279, .279, .026, milkFoamMaterial, 0, .735, 0, 32);
  pitcherFoam.name = 'pitcher-foam'; pitcherFoam.visible = false;
  pitcherFoam.userData.emptyY = .14; pitcherFoam.userData.fullY = .735;

  const yAxis = new T.Vector3(0, 1, 0);
  milkPitcher.userData.spout = new T.Vector3(0, .900, .437).applyAxisAngle(yAxis, body.rotation.y);
  milkPitcher.userData.pourDirection = new T.Vector3(0, 0, 1).applyAxisAngle(yAxis, body.rotation.y).normalize();
  milkPitcher.userData.height = .900;
  milkPitcher.userData.innerRadiusAtFull = .291;
  return { milkPitcher, pitcherMilk, pitcherFoam, milkWhite, milkFoamMaterial };
}
