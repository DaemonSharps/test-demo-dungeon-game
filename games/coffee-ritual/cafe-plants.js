const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

// Samples of half-width along each blade. Wide leaves have a narrow colored midrib.
const BLADES = {
  fiddle: [.42, .39, .54, .52, .36],
  heart: [.55, .45, .25],
  oval: [.34, .50, .33],
  narrow: [.22, .28, .16]
};

export function createCafePlantGeometry(T, plantings, {compact = false} = {}) {
  const positions = [], colors = [], uvs = [], indices = [];
  const palette = (mature, young, vein, stem) => [mature, young, vein, stem].map(hex => new T.Color(hex));
  const fig = palette('#233e25', '#65843e', '#a9b278', '#79623e');
  const ficus = palette('#172f23', '#50733c', '#91a86d', '#6a563b');
  const pothos = palette('#31552b', '#87a550', '#bdc487', '#657a41');
  const herbs = palette('#386345', '#83a860', '#a6be7a', '#657d4e');
  const leafColor = new T.Color(), tint = new T.Color();

  for (const {base, size, depth, kind, seed} of plantings) {
    let state = seed;
    const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
    const vector = (x, y, z) => new T.Vector3(x, y, z);
    const radial = (angle, distance, height) => vector(Math.cos(angle) * distance, height, Math.sin(angle) * distance);
    const offset = (point, angle, distance, height) => radial(angle, distance, height).add(point);
    const vertex = (point, color, u, v) => {
      const index = positions.length / 3;
      positions.push(base[0] + point.x * size, base[1] + point.y * size, base[2] + point.z * size * depth);
      colors.push(color.r, color.g, color.b);
      uvs.push(u, v);
      return index;
    };

    function blade(start, azimuth, rise, length, width, profile, palette, young) {
      const [mature, fresh, vein] = palette;
      const widths = BLADES[profile], broad = profile === 'fiddle';
      const columns = broad && !compact ? [-1, -.05, 0, .05, 1] : [-1, 0, 1];
      const direction = radial(azimuth, 1, rise).normalize();
      const side = radial(azimuth + Math.PI / 2, 1, 0).applyAxisAngle(direction, (random() - .5) * 1.3);
      const face = side.clone().cross(direction);
      const point = new T.Vector3();
      const asymmetry = (random() - .5) * .24;
      const droop = length * (.16 + random() * .17);
      leafColor.copy(mature).lerp(fresh, young);
      const first = vertex(start, leafColor, .5, 0);

      widths.forEach((halfWidth, row) => {
        const t = (row + 1) / (widths.length + 1);
        for (const column of columns) {
          const distance = width * halfWidth * column * (1 + asymmetry * column);
          point.copy(start).addScaledVector(direction, length * t).addScaledVector(side, distance);
          point.y -= droop * t * t;
          // A raised central fold catches light while the rim bends away.
          point.addScaledVector(face, width * Math.sin(Math.PI * t) * (.11 - .15 * Math.abs(column)));
          tint.copy(leafColor).multiplyScalar(column < 0 ? .87 : 1);
          if (column === 0) tint.lerp(vein, broad && !compact ? .58 : .13);
          vertex(point, tint, (column + 1) / 2, t);
        }
      });
      point.copy(start).addScaledVector(direction, length);
      point.y -= droop;
      const tip = vertex(point, leafColor, .5, 1);
      const stride = columns.length;
      for (let col = 0; col < stride - 1; col++) {
        indices.push(first, first + 2 + col, first + 1 + col);
        for (let row = 0; row < widths.length - 1; row++) {
          const a = first + 1 + row * stride + col, b = a + stride;
          indices.push(a, a + 1, b, a + 1, b + 1, b);
        }
        const last = tip - stride + col;
        indices.push(last, last + 1, tip);
      }
    }

    function branch(points, radius, color) {
      const first = positions.length / 3;
      const axis = points.at(-1).clone().sub(points[0]).normalize();
      const side = vector(axis.z, 0, -axis.x);
      if (side.lengthSq() < .0001) side.set(1, 0, 0);
      side.normalize();
      const normal = axis.clone().cross(side);
      points.forEach((point, row) => {
        const t = row / (points.length - 1), r = radius * (1 - t * .74);
        for (let ring = 0; ring < 4; ring++) {
          const angle = ring * Math.PI / 2;
          const edge = point.clone().addScaledVector(side, Math.cos(angle) * r).addScaledVector(normal, Math.sin(angle) * r);
          vertex(edge, color, ring / 4, t);
          if (row === 0) continue;
          const a = first + (row - 1) * 4 + ring, b = first + (row - 1) * 4 + (ring + 1) % 4;
          indices.push(a, b, a + 4, b, b + 4, a + 4);
        }
      });
    }

    const root = vector(0, 0, 0);
    const turn = random() * Math.PI * 2;
    if (kind === 'fiddle') {
      const trunk = [root, vector(-.05, 1.05, .03), vector(.12, 2.05, -.06), vector(.04, 3.33, .04)];
      branch(trunk, .066, fig[3]);
      for (let stem = 0; stem < 6; stem++) {
        const angle = turn + stem * GOLDEN_ANGLE;
        const base = trunk[1].clone().lerp(trunk[2], stem / 5);
        const shoot = [base, offset(base, angle, .31, .26), offset(base, angle, .57, .66 + random() * .25)];
        branch(shoot, .033, fig[3]);
        for (let node = 0; node < 3; node++) {
          const at = shoot[1].clone().lerp(shoot[2], node / 2);
          const bearing = angle + (node - 1) * 1.14;
          const petiole = offset(at, bearing, .18, .09);
          branch([at, petiole], .019, fig[3]);
          blade(petiole, bearing, .52 + node * .43, 1.13 + random() * .22, .83 + random() * .25, 'fiddle', fig, .13 + random() * .57);
        }
      }
      for (let node = 0; node < 6; node++) {
        const bearing = turn + GOLDEN_ANGLE * node;
        const at = trunk[2].clone().lerp(trunk[3], node / 5);
        blade(at, bearing, .59 + node * .37, 1.40 - node * .072, .94 - node * .078, 'fiddle', fig, .19 + node * .12);
      }
    } else if (kind === 'ficus') {
      const crown = vector(-.11, 3.75, .05);
      const middle = vector(.11, 2.18, -.07);
      branch([root, middle, crown], .071, ficus[3]);
      for (let tier = 0; tier < 11; tier++) {
        const angle = turn + tier * GOLDEN_ANGLE;
        const reach = .94 - tier * .053;
        const height = 1.15 + tier * .245;
        const at = height < middle.y ? root.clone().lerp(middle, height / middle.y) :
          middle.clone().lerp(crown, (height - middle.y) / (crown.y - middle.y));
        const elbow = offset(at, angle, reach * .51, .27);
        const end = offset(at, angle, reach, .56);
        branch([at, elbow, end], .028, ficus[3]);
        for (const direction of [-1, 1]) {
          const fork = offset(elbow, angle + direction * .88, reach * .68, .46);
          branch([elbow, fork], .014, ficus[3]);
          for (let node = 0; node < 4; node++) {
            const origin = elbow.clone().lerp(fork, .25 + .25 * node);
            const azimuth = angle + direction * (.96 + (node % 2 ? -1 : 1) * .91);
            blade(origin, azimuth, (random() - .48) * 1.8, .47 + random() * .28, .33 + random() * .14, 'oval', ficus, .09 + random() * .69);
          }
        }
        blade(end, angle, -.14, .58, .31, 'oval', ficus, .57);
      }
      for (let tip = 0; tip < 5; tip++) {
        blade(crown, turn + tip * GOLDEN_ANGLE, .52 + random(), .49 + random() * .19, .32, 'oval', ficus, .62 + random() * .27);
      }
    } else if (kind === 'pothos') {
      const vineCount = compact ? 4 : 5;
      for (let vine = 0; vine < vineCount; vine++) {
        const angle = turn + vine * GOLDEN_ANGLE;
        const drop = 1.24 + random() * 1.15;
        const nodes = [root, radial(angle, .32, .17), radial(angle, .54, -.12)];
        for (let node = 1; node <= 4; node++) {
          const t = node / 4;
          nodes.push(radial(angle + Math.sin(node) * .32, .55 + .26 * t, -drop * t));
        }
        branch(nodes, .021, pothos[3]);
        for (let node = 1; node < nodes.length; node++) {
          const bearing = angle + (node % 2 ? .83 : -.81);
          const petiole = offset(nodes[node], bearing, .12, .04);
          branch([nodes[node], petiole], .012, pothos[3]);
          blade(petiole, bearing, node < 3 ? .4 : -.62, .53 - node * .033, .36 - node * .026, 'heart', pothos, .25 + random() * .69);
        }
      }
    } else if (kind === 'fern') {
      for (let frond = 0; frond < 6; frond++) {
        const angle = turn + frond * GOLDEN_ANGLE;
        const reach = .76 + random() * .39, height = .54 + random() * .38;
        const nodes = [root, radial(angle, reach * .38, height * .92), radial(angle, reach * .7, height), radial(angle, reach, height * .68)];
        branch(nodes, .022, herbs[3]);
        const leafletSteps = [nodes[0].clone().lerp(nodes[1], .72), nodes[1], nodes[2], nodes[2].clone().lerp(nodes[3], .64)];
        for (const [pair, at] of leafletSteps.entries()) {
          const length = .43 - pair * .047;
          for (const side of [-1, 1]) blade(at, angle + side * 1.12, .20, length, length * .65, 'narrow', herbs, .34 + random() * .40);
        }
        blade(nodes[3], angle, -.32, .26, .15, 'narrow', herbs, .72);
      }
    } else {
      const woody = kind === 'rosemary';
      for (let stalk = 0; stalk < 6; stalk++) {
        const angle = turn + stalk * GOLDEN_ANGLE;
        const top = radial(angle, .28 + random() * .23, .65 + random() * .48);
        branch([root, top], woody ? .017 : .025, herbs[3]);
        for (let pair = 0; pair < 3; pair++) {
          const at = root.clone().lerp(top, .43 + pair * .24);
          const bearing = angle + pair * Math.PI / 2;
          const length = (woody ? .34 : .51) - pair * .055;
          for (const side of [0, Math.PI]) blade(at, bearing + side, .65 + pair * .2, length,
            length * (woody ? .45 : .75), woody ? 'narrow' : 'oval', herbs, .22 + pair * .21 + random() * .10);
        }
      }
    }
  }

  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
