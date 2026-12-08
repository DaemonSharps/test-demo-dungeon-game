// PROTOTYPE - NOT FOR PRODUCTION
// Sunny offworld training base. Obstacles exactly follow DUST_ARENA's AABBs.
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) throw new Error('DUSTLINE world needs THREE loaded first');
  const mat = {
    sand: new T.MeshStandardMaterial({ color:0xd9bf8e, roughness:0.98 }),
    dune: new T.MeshStandardMaterial({ color:0xc9a875, roughness:1 }),
    floor: new T.MeshStandardMaterial({ color:0xc6c5b5, roughness:0.87, metalness:0.08 }),
    floorLight: new T.MeshStandardMaterial({ color:0xe6e1d0, roughness:0.6, metalness:0.18 }),
    white: new T.MeshStandardMaterial({ color:0xf0eee4, roughness:0.39, metalness:0.3 }),
    pearl: new T.MeshStandardMaterial({ color:0xd1d8d1, roughness:0.46, metalness:0.38 }),
    teal: new T.MeshStandardMaterial({ color:0x123b42, roughness:0.3, metalness:0.62 }),
    dark: new T.MeshStandardMaterial({ color:0x243b3d, roughness:0.38, metalness:0.68 }),
    chrome: new T.MeshStandardMaterial({ color:0x9caea6, roughness:0.22, metalness:0.82 }),
    ochre: new T.MeshStandardMaterial({ color:0xd08b4d, roughness:0.49, metalness:0.26 }),
    coral: new T.MeshStandardMaterial({ color:0xe86f53, roughness:0.44, metalness:0.2 }),
    cyan: new T.MeshStandardMaterial({ color:0x4de5df, emissive:0x078a8b, emissiveIntensity:1.55, roughness:0.2, metalness:0.2 }),
    glass: new T.MeshStandardMaterial({ color:0xa2e9df, emissive:0x257d79, emissiveIntensity:0.65, roughness:0.18, metalness:0.25 }),
    black: new T.MeshStandardMaterial({ color:0x172b30, roughness:0.32, metalness:0.55 })
  };
  const boxGeo = new T.BoxGeometry(1,1,1);
  function box(parent, material, x,y,z, sx,sy,sz, cast=true) {
    const m = new T.Mesh(boxGeo,material); m.position.set(x,y,z); m.scale.set(sx,sy,sz); m.castShadow=cast; m.receiveShadow=true; parent.add(m); return m;
  }
  function cylinder(parent, material,x,y,z, rt,rb,h, sides=8) {
    const m=new T.Mesh(new T.CylinderGeometry(rt,rb,h,sides,1),material); m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true; parent.add(m); return m;
  }
  function octa(parent, material,x,y,z,sx,sy,sz) {
    const m=new T.Mesh(new T.IcosahedronGeometry(1,0),material); m.position.set(x,y,z); m.scale.set(sx,sy,sz); m.castShadow=true; m.receiveShadow=true; parent.add(m); return m;
  }
  function stripe(parent, x,z,w,d, material) { return box(parent,material,x,0.016,z,w,0.025,d,false); }
  function addFloor(scene, width, depth) {
    box(scene,mat.sand,0,-0.25,0,96,0.5,82,false);
    box(scene,mat.floor,0,-0.012,0,width,0.08,depth,false);
    // Broad pale ceramic lanes and flush route markings.
    box(scene,mat.floorLight,0,0.031,0,47.5,0.016,0.32,false);
    box(scene,mat.floorLight,0,0.031,0,0.32,0.016,39.5,false);
    stripe(scene,-15,-9,0.16,9,mat.ochre); stripe(scene,15,9,0.16,9,mat.ochre);
    stripe(scene,-7,14,9,0.12,mat.white); stripe(scene,7,-14,9,0.12,mat.white);
    // Thin inset panel seams form a gridded, readable arena floor.
    for (let x=-21;x<=21;x+=6) stripe(scene,x,0,0.035,39.5,mat.pearl);
    for (let z=-18;z<=18;z+=6) stripe(scene,0,z,47.5,0.035,mat.pearl);
    // Spawn pads: flat rings and directional bars stay flush with the ground.
    for (const team of [-1,1]) for (let i=0;i<4;i++) {
      const x=team<0?(-7+i*5): (7-i*5), z=team*17;
      const ring=new T.Mesh(new T.RingGeometry(0.42,0.52,20), team<0?mat.coral:mat.cyan);
      ring.rotation.x=-Math.PI/2; ring.position.set(x,0.04,z); ring.receiveShadow=true; scene.add(ring);
      box(scene,mat.white,x,0.038,z+team*0.72,0.085,0.018,0.48,false);
    }
  }
  function buildObstacle(scene, o) {
    const g=new T.Group(); g.position.set(o.x,0,o.z); scene.add(g);
    const hx=o.w/2, hz=o.d/2, y=o.h;
    if (o.kind==='reactor') {
      // Solid monolith fills the complete 5x5 collision footprint; the visible core is inset on its front face.
      box(g,mat.teal,0,0.19,0,o.w,0.38,o.d);
      box(g,mat.white,0,0.46,0,o.w*0.9,0.18,o.d*0.9);
      box(g,mat.dark,0,1.87,0,4.7,2.7,4.7);
      box(g,mat.white,0,3.2,0,4.9,0.28,4.9);
      box(g,mat.ochre,0,3.34,0,3.7,0.08,3.7);
      // Panelled cladding and corner rails on the forward (-Z) face.
      box(g,mat.white,0,1.86,-2.39,4.34,2.42,0.08);
      box(g,mat.pearl,0,0.73,-2.445,3.8,0.16,0.04);
      box(g,mat.dark,0,1.87,-2.43,1.82,1.82,0.07);
      box(g,mat.ochre,0,1.87,-2.44,1.55,1.55,0.08);
      const reactorCore=cylinder(g,mat.cyan,0,1.87,-2.42,0.58,0.58,0.14,10); reactorCore.rotation.x=Math.PI/2; reactorCore.name='reactor-core';
      const reactorLens=cylinder(g,mat.glass,0,1.87,-2.48,0.36,0.36,0.03,10); reactorLens.rotation.x=Math.PI/2;
      for(const sx of [-1,1]) {
        box(g,mat.teal,sx*1.93,1.84,-2.46,0.18,2.5,0.08);
        box(g,mat.cyan,sx*1.82,1.84,-2.48,0.06,1.72,0.025);
        box(g,mat.chrome,sx*2.28,1.85,0,0.16,2.65,4.35);
      }
      // The opposite (+Z) face carries the same readable core and an illuminated 07 station mark.
      box(g,mat.white,0,1.86,2.39,4.34,2.42,0.08);
      box(g,mat.pearl,0,0.73,2.445,3.8,0.16,0.04);
      box(g,mat.dark,0,1.87,2.43,1.82,1.82,0.07);
      box(g,mat.ochre,0,1.87,2.44,1.55,1.55,0.08);
      const reactorCoreBack=cylinder(g,mat.cyan,0,1.87,2.42,0.58,0.58,0.14,10); reactorCoreBack.rotation.x=-Math.PI/2; reactorCoreBack.name='reactor-core-back';
      const reactorLensBack=cylinder(g,mat.glass,0,1.87,2.48,0.36,0.36,0.03,10); reactorLensBack.rotation.x=-Math.PI/2;
      for(const sx of [-1,1]) {
        box(g,mat.teal,sx*1.93,1.84,2.46,0.18,2.5,0.08);
        box(g,mat.cyan,sx*1.82,1.84,2.48,0.06,1.72,0.025);
      }
      // Segmented geometric “07” sign, readable on both approaches without texture assets.
      for(const sign of [-1,1]) {
        const z=sign*2.48;
        box(g,mat.dark,-0.43,2.83,z,0.78,0.52,0.035);
        box(g,mat.cyan,-0.64,2.99,z+sign*0.005,0.035,0.28,0.02);
        box(g,mat.cyan,-0.64,2.67,z+sign*0.005,0.035,0.28,0.02);
        box(g,mat.cyan,-0.43,3.13,z+sign*0.005,0.38,0.035,0.02);
        box(g,mat.cyan,-0.43,2.53,z+sign*0.005,0.38,0.035,0.02);
        box(g,mat.cyan,-0.22,2.99,z+sign*0.005,0.035,0.28,0.02);
        box(g,mat.cyan,-0.22,2.67,z+sign*0.005,0.035,0.28,0.02);
        box(g,mat.cyan,0.2,3.13,z+sign*0.005,0.38,0.035,0.02);
        box(g,mat.cyan,0.34,2.95,z+sign*0.005,0.035,0.32,0.02);
        box(g,mat.cyan,0.2,2.77,z+sign*0.005,0.3,0.035,0.02);
      }
      box(g,mat.teal,0,2.93,0,4.2,0.14,4.2);
      for(let i=0;i<4;i++) {
        const a=i*Math.PI/2;
        const fin=box(g,mat.pearl,Math.cos(a)*1.58,2.79,Math.sin(a)*1.58,0.12,0.38,1.05);
        fin.rotation.y=-a;
      }
      return g;
    }
    if (o.kind==='module') {
      // Flush plinth plus three sloped layered shell plates, within declared box.
      box(g,mat.dark,0,0.17,0,o.w,0.34,o.d);
      box(g,mat.white,0,0.44,0,o.w*0.96,0.2,o.d*0.93);
      box(g,mat.teal,0,y*0.55,0,o.w*0.91,y*0.65,o.d*0.83);
      box(g,mat.pearl,0,y*0.77,-0.015,o.w*0.87,y*0.32,o.d*0.78);
      box(g,mat.white,0,y*0.92,0,o.w*0.72,0.12,o.d*0.68);
      // Framed vertical status slit and end caps.
      box(g,mat.black,0,y*0.53,-hz*0.42,0.22,y*0.55,0.035);
      box(g,mat.cyan,0,y*0.54,-hz*0.445,0.08,y*0.39,0.025);
      box(g,mat.black,0,y*0.53,hz*0.42,0.22,y*0.55,0.035);
      box(g,mat.cyan,0,y*0.54,hz*0.445,0.08,y*0.39,0.025);
      for(const sx of [-1,1]) {
        box(g,mat.ochre,sx*(hx-0.18),y*0.53,-hz*0.42,0.12,y*0.76,0.07);
        box(g,mat.chrome,sx*(hx-0.28),y*0.94,0,0.18,0.07,o.d*0.72);
      }
      return g;
    }
    if (o.kind==='cargo') {
      box(g,mat.teal,0,0.16,0,o.w,0.32,o.d);
      box(g,mat.ochre,0,0.48,0,o.w*0.96,0.28,o.d*0.94);
      box(g,mat.white,0,y*0.59,0,o.w*0.91,y*0.58,o.d*0.89);
      box(g,mat.ochre,0,y*0.88,0,o.w*0.92,0.16,o.d*0.9);
      // Cargo ribs and coded end panel.
      for(let x=-1;x<=1;x++) box(g,mat.teal,x*0.82,y*0.55,-hz*0.46,0.13,y*0.64,0.055);
      box(g,mat.black,0,y*0.55,-hz*0.49,0.52,0.47,0.035);
      box(g,mat.cyan,0,y*0.55,-hz*0.515,0.32,0.08,0.018);
      box(g,mat.black,0,y*0.55,hz*0.49,0.52,0.47,0.035);
      box(g,mat.cyan,0,y*0.55,hz*0.515,0.32,0.08,0.018);
      for(let x=-1;x<=1;x++) box(g,mat.ivory||mat.white,x*0.35,y*0.96,0,0.08,0.06,o.d*0.72);
      return g;
    }
    if (o.kind==='pillar') {
      box(g,mat.dark,0,0.24,0,o.w,0.48,o.d);
      box(g,mat.white,0,y*0.51,0,o.w*0.79,y*0.88,o.d*0.78);
      box(g,mat.teal,0,y*0.51,0,o.w*0.49,y*0.9,o.d*0.87);
      box(g,mat.white,0,y*0.94,0,o.w,0.22,o.d);
      box(g,mat.ochre,0,0.54,0,o.w*0.96,0.13,o.d*0.94);
      box(g,mat.cyan,0,y*0.55,-hz*0.445,0.11,y*0.53,0.03);
      box(g,mat.dark,0,y*0.57,-hz*0.47,0.3,y*0.68,0.03);
      box(g,mat.glass,0,y*0.57,-hz*0.49,0.07,y*0.49,0.025);
      box(g,mat.dark,0,y*0.57,hz*0.47,0.3,y*0.68,0.03);
      box(g,mat.glass,0,y*0.57,hz*0.49,0.07,y*0.49,0.025);
      return g;
    }
    // Low cover: layered sloped wedge blocks, kept at or below exact declared height.
    box(g,mat.teal,0,0.12,0,o.w,0.24,o.d);
    box(g,mat.white,0,o.h*0.38,0,o.w*0.98,o.h*0.46,o.d*0.97);
    box(g,mat.ochre,0,o.h*0.73,0,o.w*0.82,0.12,o.d*0.84);
    box(g,mat.pearl,0,o.h*0.94,0,o.w*0.63,0.12,o.d*0.7);
    box(g,mat.cyan,0,o.h*0.48,-hz*0.49,o.w*0.55,0.055,0.025);
    box(g,mat.cyan,0,o.h*0.48,hz*0.49,o.w*0.55,0.055,0.025);
    return g;
  }
  function addBoundary(scene) {
    // Architectural perimeter is beyond the 48x40 playable rectangle.
    for(const z of [-20.42,20.42]) {
      box(scene,mat.teal,0,1.12,z,48.9,2.24,0.52);
      box(scene,mat.white,0,2.32,z,48.7,0.16,0.48);
      box(scene,mat.ochre,0,0.18,z,48.7,0.3,0.52);
      for(let x=-21;x<=21;x+=6) {
        box(scene,mat.white,x,1.18,z,1.65,1.48,0.5);
        box(scene,mat.dark,x,1.28,z-0.27,1.17,0.79,0.025);
        box(scene,mat.cyan,x,1.3,z-0.29,0.72,0.06,0.02);
      }
    }
    for(const x of [-24.42,24.42]) {
      box(scene,mat.teal,x,1.12,0,0.52,2.24,40.5);
      box(scene,mat.white,x,2.32,0,0.48,0.16,40.3);
      box(scene,mat.ochre,x,0.18,0,0.52,0.3,40.3);
      for(let z=-18;z<=18;z+=6) {
        box(scene,mat.white,x,1.18,z,0.5,1.48,1.65);
        box(scene,mat.dark,x+0.27,1.28,z,0.025,0.79,1.17);
        box(scene,mat.cyan,x+0.29,1.3,z,0.02,0.06,0.72);
      }
    }
    // Gate pylons behind the team's baseline and antenna silhouettes out on the dunes.
    for(const z of [-21.2,21.2]) for(const x of [-10.5,10.5]) {
      box(scene,mat.white,x,2.2,z,0.7,4.4,0.7);
      box(scene,mat.ochre,x,0.28,z,1.12,0.56,1.12);
      box(scene,mat.cyan,x,3.62,z,0.22,0.08,0.72);
    }
  }
  function addDunes(scene) {
    // Low angular ridges and sparse basalt fragments beyond the training perimeter.
    for(let i=0;i<13;i++) {
      const x=-43+i*7.2, z=-34-(i%3)*1.7;
      octa(scene,i%3?mat.dune:mat.sand,x,0.55,z,4.6,1.7,2.4);
      octa(scene,i%4?mat.dune:mat.ochre,x+1.5,1.0,z+1,2.5,2.1,1.8);
    }
    for(let i=0;i<13;i++) {
      const x=-43+i*7.2, z=34+(i%3)*1.6;
      octa(scene,i%3?mat.sand:mat.dune,x,0.6,z,4.3,1.8,2.4);
      octa(scene,i%4?mat.dune:mat.ochre,x-1.6,1,z+0.8,2.6,2,1.8);
    }
    // Antenna mast structures outside combat space.
    for(const x of [-31,31]) {
      box(scene,mat.teal,x,2.1,0,0.45,4.2,0.45);
      box(scene,mat.white,x,3.2,0,1.8,0.12,0.12);
      box(scene,mat.ochre,x,1.0,0,1.1,0.32,1.1);
      const dish=cylinder(scene,mat.chrome,x,4.05,0,0.56,0.56,0.08,10); dish.rotation.z=0.16;
      cylinder(scene,mat.cyan,x,4.32,0,0.08,0.08,0.55,8);
    }
  }
  function create(scene, arena, cheap) {
    const width=arena.width||48, depth=arena.depth||40;
    addFloor(scene,width,depth);
    const structures=[];
    for(const o of (arena.obstacles||[])) structures.push(buildObstacle(scene,o));
    addBoundary(scene); addDunes(scene);
    const animated=structures.filter((_,i)=>arena.obstacles[i]&&arena.obstacles[i].kind==='reactor');
    return {
      animated,
      update(time) {
        // Slow reactor heartbeat adds life without per-frame geometry or collision changes.
        for(const g of animated) {
          for(const core of g.children) if(core.name==='reactor-core'||core.name==='reactor-core-back') core.scale.z=1+Math.sin(time*1.8)*0.035;
        }
      },
      dispose() {}
    };
  }
  window.DustWorld={create};
})();
