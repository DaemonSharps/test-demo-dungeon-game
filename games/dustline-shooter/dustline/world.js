// PROTOTYPE - NOT FOR PRODUCTION
// Original procedural hard-surface architecture for DUSTLINE. Obstacle AABBs remain authoritative.
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) throw new Error('DUSTLINE world needs THREE loaded first');
  const supplied = window.DustMaterials;
  if (!supplied || typeof supplied.get !== 'function') throw new Error('DUSTLINE world needs DustMaterials.get(name)');
  const material = Object.fromEntries(['sand','rock','concrete','floor','floorLight','ivory','ivoryShade','white','pearl','teal','dark','chrome','steel','ochre','coral','cyan','glass','black','rubber','fabric'].map(n=>[n,supplied.get(n)]));

  function create(scene, arena, cheap) {
    const geometries = new Map(), labelTextures = [], labelMaterials = new Map(), localMaterials = [], localTextures = [];
    const animated = [];
    const geoKey = (kind, args) => `${kind}:${args.map(n=>Number(n).toFixed(3)).join(',')}`;
    function geometry(kind, args, factory) {
      const key=geoKey(kind,args);
      if(!geometries.has(key)) geometries.set(key,factory());
      return geometries.get(key);
    }
    function addMesh(parent, geo, mat, p, rotation=null, cast=true, receive=true, name='') {
      const mesh=new T.Mesh(geo,mat); mesh.position.set(p[0],p[1],p[2]);
      if(rotation) mesh.rotation.set(rotation[0],rotation[1],rotation[2]);
      mesh.castShadow=cast;mesh.receiveShadow=receive;if(name)mesh.name=name;parent.add(mesh);return mesh;
    }
    function rounded(parent,mat,x,y,z,w,h,d,r=.075,cast=true) {
      const seg=1;
      const geo=geometry('round',[w,h,d,r,seg],()=>T.RoundedBoxGeometry?new T.RoundedBoxGeometry(w,h,d,seg,r):new T.BoxGeometry(w,h,d));
      return addMesh(parent,geo,mat,[x,y,z],null,cast,true);
    }
    function cube(parent,mat,x,y,z,w,h,d,cast=true) {
      const geo=geometry('box',[w,h,d],()=>new T.BoxGeometry(w,h,d));
      return addMesh(parent,geo,mat,[x,y,z],null,cast,true);
    }
    function cylinder(parent,mat,x,y,z,r,h,sides=24,rot=null) {
      const geo=geometry('cylinder',[r,h,sides],()=>new T.CylinderGeometry(r,r,h,sides,1));
      return addMesh(parent,geo,mat,[x,y,z],rot,true,true);
    }
    function torus(parent,mat,x,y,z,r,tube,rot=null) {
      const geo=geometry('torus',[r,tube,24,8],()=>new T.TorusGeometry(r,tube,8,24));
      return addMesh(parent,geo,mat,[x,y,z],rot,true,true);
    }
    function panel(parent,mat,x,y,z,w,h,depth=.045,face=1,r=.025) {
      if(face===1 || face===-1) return rounded(parent,mat,x,y,z,w,h,depth,r);
      return rounded(parent,mat,x,y,z,depth,h,w,r);
    }
    function bolt(parent,x,y,z,face=1,r=.045) {
      const rot=face===1?[Math.PI/2,0,0]:face===-1?[-Math.PI/2,0,0]:face===2?[0,0,-Math.PI/2]:[0,0,Math.PI/2];
      const nx=face===2?1:face===-2?-1:0,nz=face===1?1:face===-1?-1:0;
      const disc=cylinder(parent,material.chrome,x,y,z,r,.028,12,rot);
      cylinder(parent,material.dark,x+nx*.02,y,z+nz*.02,r*.23,.03,10,rot);
      return disc;
    }
    function tube(parent,mat,a,b,r=.055,sides=16) {
      const start=new T.Vector3(a[0],a[1],a[2]),end=new T.Vector3(b[0],b[1],b[2]);
      const delta=new T.Vector3().subVectors(end,start),len=delta.length();
      const geo=geometry('tube',[r,len,sides],()=>new T.CylinderGeometry(r,r,len,sides,1));
      const mesh=addMesh(parent,geo,mat,[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2]);
      mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());return mesh;
    }
    function labelTexture(text, accent='#b47739') {
      if(labelMaterials.has(text)) return labelMaterials.get(text);
      const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;
      const ctx=canvas.getContext('2d');ctx.clearRect(0,0,512,192);
      ctx.fillStyle=accent;ctx.fillRect(12,20,10,152);ctx.fillRect(33,18,465,5);ctx.fillRect(33,169,465,5);
      ctx.fillStyle='#efe9d9';ctx.font='700 54px Arial, sans-serif';ctx.textBaseline='middle';ctx.fillText(text,42,96,448);
      ctx.fillStyle='#50d7d0';ctx.fillRect(42,148,150,8);ctx.fillStyle='rgba(234,236,220,.72)';
      for(let i=0;i<7;i++)ctx.fillRect(210+i*34,148,20,8);
      const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;labelTextures.push(tex);
      const mat=material.ochre.clone();mat.map=tex;mat.transparent=true;mat.depthWrite=false;mat.roughness=.78;mat.metalness=.12;mat.needsUpdate=true;
      labelMaterials.set(text,mat);return mat;
    }
    function label(parent,text,x,y,z,w,h,face=1) {
      const geo=geometry('plane',[w,h],()=>new T.PlaneGeometry(w,h));
      const rot=face===1?[0,0,0]:face===-1?[0,Math.PI,0]:face===2?[0,Math.PI/2,0]:[0,-Math.PI/2,0];
      const depth=.006;
      const p=face===1?[x,y,z+depth]:face===-1?[x,y,z-depth]:face===2?[x+depth,y,z]:[x-depth,y,z];
      return addMesh(parent,geo,labelTexture(text),p,rot,false,false);
    }
    function floorPlane(parent,mat,x,y,z,w,d,repeatX,repeatY) {
      let local=mat;
      const textureSlots=['map','normalMap','roughnessMap','metalnessMap','aoMap','bumpMap','displacementMap','emissiveMap','alphaMap','clearcoatMap','clearcoatRoughnessMap'];
      if(textureSlots.some(slot=>mat[slot])) {
        local=mat.clone();
        for(const slot of textureSlots) if(mat[slot]) {
          const tex=mat[slot].clone();tex.wrapS=T.RepeatWrapping;tex.wrapT=T.RepeatWrapping;
          tex.repeat.set(repeatX,repeatY);tex.needsUpdate=true;local[slot]=tex;localTextures.push(tex);
        }
        local.needsUpdate=true;localMaterials.push(local);
      }
      const geo=geometry('plane',[w,d],()=>new T.PlaneGeometry(w,d));
      return addMesh(parent,geo,local,[x,y,z],[-Math.PI/2,0,0],false,true);
    }

    const width=arena.width||48,depth=arena.depth||40;
    // Textured terrain and large-format concrete apron. Distinct local floor map repeats at a physical scale.
    floorPlane(scene,material.sand,0,-.52,0,180,140,45,35);
    floorPlane(scene,material.concrete,0,-.19,0,width+2,depth+2,13,11);
    floorPlane(scene,material.floor,0,-.03,0,width,depth,12,10);
    // Flush service joints, lane markers and tactile spawn pads; these do not add collision geometry.
    for(let x=-21;x<=21;x+=6) cube(scene,material.dark,x,.002,0,.022,.004,39.7,false);
    for(let z=-18;z<=18;z+=6) cube(scene,material.dark,0,.002,z,47.7,.004,.022,false);
    for(let x=-21;x<=21;x+=12) for(let z=-18;z<=18;z+=12) {
      cube(scene,material.pearl,x,.002,z,5.94,.003,.012,false);
      cube(scene,material.pearl,x,.002,z,.012,.003,5.94,false);
    }
    for(const team of [-1,1]) for(let i=0;i<4;i++) {
      const x=team<0?(-7+i*5):(7-i*5),z=team*17;
      const ring=addMesh(scene,geometry('ring',[.52,.045,32],()=>new T.RingGeometry(.475,.52,32)),team<0?material.coral:material.cyan,[x,.012,z],[-Math.PI/2,0,0],false,true);
      cube(scene,material.ochre,x,.014,z+team*.7,.11,.008,.42,false);
      cube(scene,material.cyan,x,.014,z-team*.7,.045,.009,.22,false);
    }

    function buildReactor(o,g) {
      const hx=o.w/2,hz=o.d/2;
      rounded(g,material.dark,0,.14,0,o.w,.28,o.d,.14);
      rounded(g,material.teal,0,.38,0,o.w*.97,.26,o.d*.97,.1);
      rounded(g,material.ivory,0,1.52,0,o.w*.84,2.1,o.d*.84,.15);
      // Lower service belt, top deck and four protected structural corners.
      rounded(g,material.ivoryShade,0,.64,0,o.w*.94,.22,o.d*.94,.08);
      rounded(g,material.white,0,2.72,0,o.w*.94,.28,o.d*.94,.08);
      rounded(g,material.ochre,0,2.89,0,o.w*.74,.07,o.d*.74,.025);
      for(const sx of [-1,1])for(const sz of [-1,1]) {
        rounded(g,material.steel,sx*(hx-.29),1.52,sz*(hz-.29),.22,2.15,.22,.07);
        for(const y of [.72,2.42]) bolt(g,sx*(hx-.29),y,sz*(hz-.29),sz,.045);
      }
      // Front and rear instrument bays with recessed cassettes, toroidal retainers and luminous core discs.
      for(const face of [-1,1]) {
        panel(g,material.ivoryShade,0,1.53,face*(hz-.28),3.98,1.84,.1,face,.1);
        panel(g,material.pearl,0,.78,face*(hz-.24),3.7,.14,.08,face,.035);
        panel(g,material.dark,0,1.58,face*(hz-.20),1.94,1.36,.08,face,.08);
        panel(g,material.steel,0,1.58,face*(hz-.12),1.67,1.12,.06,face,.08);
        panel(g,material.teal,0,1.58,face*(hz-.06),1.39,.89,.05,face,.055);
        const core=cylinder(g,material.cyan,0,1.58,face*(hz-.045),.47,.075,32,face===1?[Math.PI/2,0,0]:[-Math.PI/2,0,0]);
        core.name='reactor-core';core.userData.animated=true;core.userData.pulseOffset=face===1?0:Math.PI;
        torus(g,material.chrome,0,1.58,face*(hz-.02),.52,.015,face===1?null:[0,Math.PI,0]);
        torus(g,material.ochre,0,1.58,face*(hz-.03),.65,.012,face===1?null:[0,Math.PI,0]);
        panel(g,material.black,-1.34,1.58,face*(hz-.14),.52,1.18,.07,face,.04);
        panel(g,material.black,1.34,1.58,face*(hz-.14),.52,1.18,.07,face,.04);
        for(let i=0;i<5;i++) {
          const yy=1.18+i*.2;
          panel(g,i%2?material.steel:material.chrome,-1.34,yy,face*(hz-.08),.34,.075,.045,face,.025);
          panel(g,i%2?material.steel:material.chrome,1.34,yy,face*(hz-.08),.34,.075,.045,face,.025);
        }
        label(g,'D-07 / REACTOR',0,2.45,face*(hz-.035),1.36,.26,face);
        for(const sx of [-1,1]) for(const yy of [.82,2.23]) bolt(g,sx*1.72,yy,face*(hz-.028),face,.052);
        // Narrow status bars and inset inspection glass flank the main instrument cassette.
        panel(g,material.ochre,-1.78,1.56,face*(hz-.10),.08,1.22,.045,face,.025);
        panel(g,material.cyan,1.78,1.56,face*(hz-.085),.05,.82,.035,face,.02);
      }
      // Side radiator banks, rigid copper-toned coolant runs and quick-disconnect collars.
      for(const side of [-1,1]) {
        const fx=side*(hx-.27);
        panel(g,material.teal,fx,1.48,0,3.55,1.7,.12,side*2,.09);
        panel(g,material.black,side*(hx-.17),1.47,0,2.65,1.34,.08,side*2,.04);
        for(let i=0;i<9;i++) panel(g,i%3===0?material.steel:material.pearl,side*(hx-.08),1.47,-1.13+i*.28,.08,1.12,.06,side*2,.035);
        for(const z of [-1.76,1.76]) {
          tube(g,material.chrome,[side*2.39,.52,z],[side*2.39,2.48,z],.045,16);
          cylinder(g,material.ochre,side*2.39,.83,z,.075,.16,16);
          cylinder(g,material.ochre,side*2.39,2.12,z,.075,.16,16);
          bolt(g,side*2.41,2.2,z,side*2,.04);
        }
      }
      // Top access plates and vents stay inside the 3.4 m collision ceiling.
      for(const sx of [-1,1]) for(const sz of [-1,1]) {
        rounded(g,material.pearl,sx*.88,2.89,sz*.89,.84,.035,.78,.045,false);
        for(let i=0;i<4;i++) cube(g,material.dark,sx*.88,2.916,sz*.89-.24+i*.16,.54,.018,.035,false);
      }
      return g;
    }

    function buildModule(o,g) {
      const hx=o.w/2,hz=o.d/2;
      rounded(g,material.dark,0,.16,0,o.w,.32,o.d,.13);
      rounded(g,material.teal,0,.43,0,o.w*.96,.3,o.d*.94,.12);
      rounded(g,material.ivoryShade,0,1.18,0,o.w*.82,1.55,o.d*.78,.16);
      rounded(g,material.ivory,0,1.57,0,o.w*.76,.95,o.d*.72,.16);
      rounded(g,material.white,0,2.46,0,o.w*.72,.16,o.d*.68,.07);
      // End cap assemblies have flush indicator slits, reinforced corners and service labels.
      for(const face of [-1,1]) {
        panel(g,material.ivoryShade,0,1.23,face*(hz-.18),o.w*.66,1.18,.08,face,.08);
        panel(g,material.dark,0,1.24,face*(hz-.11),o.w*.55,.95,.06,face,.06);
        panel(g,material.steel,0,1.24,face*(hz-.055),.68,.78,.045,face,.035);
        panel(g,material.black,0,1.24,face*(hz-.022),.42,.58,.025,face,.02);
        for(let i=0;i<5;i++)panel(g,material.chrome,0,.98+i*.13,face*(hz-.012),.29,.035,.02,face,.01);
        panel(g,material.cyan,0,1.82,face*(hz-.05),.24,.045,.03,face,.015);
        label(g,'AIR / 07',0,2.18,face*(hz-.01),1.15,.24,face);
        for(const sx of [-1,1])for(const yy of [.68,1.82])bolt(g,sx*(hx-.36),yy,face*(hz-.035),face,.045);
      }
      for(const side of [-1,1]) {
        panel(g,material.pearl,side*(hx-.42),1.45,0,1.82,1.52,.12,side*2,.1);
        panel(g,material.dark,side*(hx-.25),1.41,0,1.25,1.11,.08,side*2,.06);
        for(let i=0;i<7;i++)panel(g,i%2?material.steel:material.chrome,side*(hx-.08),1.41,-.47+i*.157,.92,.07,.05,side*2,.03);
        tube(g,material.ochre,[side*(hx-.18),.5,-1.15],[side*(hx-.18),2.25,-1.15],.045,12);
        tube(g,material.ochre,[side*(hx-.18),.5,1.15],[side*(hx-.18),2.25,1.15],.045,12);
      }
      for(const sx of [-1,1]) for(const sz of [-1,1]) {
        rounded(g,material.chrome,sx*(hx-.14),1.37,sz*(hz-.14),.12,1.68,.12,.04);
        for(const yy of [.62,2.08])bolt(g,sx*(hx-.14),yy,sz*(hz-.14),sz,.04);
      }
      return g;
    }

    function buildCargo(o,g) {
      const hx=o.w/2,hz=o.d/2,cy=o.h/2;
      rounded(g,material.dark,0,.12,0,o.w,.24,o.d,.11);
      rounded(g,material.ochre,0,cy,0,o.w*.88,o.h*.76,o.d*.78,.14);
      rounded(g,material.ivoryShade,0,cy,0,o.w*.78,o.h*.6,o.d*.7,.11);
      // Raised perimeter frame and repeated inset cargo panels are individually bevelled.
      for(const sx of [-1,1]) {
        rounded(g,material.teal,sx*(hx-.08),cy,0,.13,o.h*.79,o.d*.94,.045);
        for(const sz of [-1,1])rounded(g,material.steel,sx*(hx-.17),cy,sz*(hz-.12),.08,o.h*.72,.13,.03);
      }
      for(let i=0;i<3;i++) {
        const z=-.82+i*.82;
        panel(g,i===1?material.ivory:material.pearl,0,cy,z,o.w*.56,o.h*.64,.09,1,.08);
        panel(g,material.ochre,0,cy,z,.075,o.h*.48,.12,1,.025);
      }
      for(const face of [-1,1]) {
        panel(g,material.dark,0,cy,face*(hz-.12),1.4,o.h*.54,.08,face,.08);
        panel(g,material.steel,0,cy,face*(hz-.055),1.16,o.h*.37,.05,face,.06);
        label(g,'CARGO 12',0,cy,face*(hz-.012),1.02,.29,face);
        for(const sx of [-1,1]) for(const yy of [.32,o.h-.32]) {
          panel(g,material.chrome,sx*.8,yy,face*(hz-.045),.42,.12,.035,face,.035);
          panel(g,material.black,sx*.8,yy,face*(hz-.018),.2,.045,.02,face,.018);
          bolt(g,sx*1.62,yy,face*(hz-.028),face,.04);
        }
      }
      // Corner latch dogs and compact rubber isolation feet.
      for(const sx of [-1,1])for(const sz of [-1,1]) {
        rounded(g,material.rubber,sx*(hx-.24),.06,sz*(hz-.24),.34,.12,.34,.06);
        rounded(g,material.chrome,sx*(hx-.2),o.h-.12,sz*(hz-.2),.24,.1,.24,.045);
        cylinder(g,material.dark,sx*(hx-.2),o.h-.18,sz*(hz-.2),.045,.14,12);
      }
      return g;
    }

    function buildPillar(o,g) {
      const hx=o.w/2,hz=o.d/2;
      rounded(g,material.dark,0,.18,0,o.w,.36,o.d,.12);
      rounded(g,material.ochre,0,.43,0,o.w*.94,.17,o.d*.94,.06);
      rounded(g,material.teal,0,1.58,0,o.w*.79,2.25,o.d*.84,.22);
      rounded(g,material.ivory,0,1.7,0,o.w*.62,2.05,o.d*.68,.19);
      rounded(g,material.white,0,3.14,0,o.w,.28,o.d,.09);
      for(const face of [-1,1]) {
        panel(g,material.black,0,1.58,face*(hz-.48),.94,1.72,.1,face,.07);
        panel(g,material.ivoryShade,0,1.58,face*(hz-.36),.72,1.46,.08,face,.06);
        for(let i=0;i<8;i++)panel(g,i%2?material.steel:material.chrome,0,1.05+i*.15,face*(hz-.22),.54,.07,.06,face,.025);
        panel(g,material.cyan,0,2.72,face*(hz-.12),.34,.06,.05,face,.02);
        for(const sx of [-1,1])for(const yy of [.64,2.52])bolt(g,sx*.68,yy,face*(hz-.035),face,.042);
      }
      for(const side of [-1,1]) {
        panel(g,material.pearl,side*(hx-.33),1.58,0,4.0,1.62,.1,side*2,.1);
        panel(g,material.dark,side*(hx-.2),1.58,0,3.55,1.34,.075,side*2,.06);
        for(let i=0;i<11;i++)panel(g,i%3===0?material.ochre:material.dark,side*(hx-.1),1.6,-1.7+i*.34,.09,1.28,.055,side*2,.04);
      }
      return g;
    }

    function buildCover(o,g) {
      const hx=o.w/2,hz=o.d/2,h=o.h;
      rounded(g,material.dark,0,.1,0,o.w,.2,o.d,.09);
      rounded(g,material.teal,0,h*.48,0,o.w*.97,h*.68,o.d*.68,.12);
      rounded(g,material.ivoryShade,0,h*.49,0,o.w*.83,h*.59,o.d*.58,.11);
      rounded(g,material.white,0,h*.84,0,o.w*.58,h*.17,o.d*.6,.08);
      rounded(g,material.ochre,0,h*.95,0,o.w*.62,.045,o.d*.63,.018,false);
      for(const face of [-1,1]) {
        panel(g,material.ivoryShade,0,h*.47,face*(hz-.28),o.w*.76,h*.5,.07,face,.05);
        panel(g,material.dark,0,h*.47,face*(hz-.18),o.w*.56,h*.42,.055,face,.04);
        for(let i=0;i<4;i++) panel(g,i%2?material.steel:material.chrome,0,h*.39+i*.12,face*(hz-.1),o.w*.37,.045,.035,face,.016);
        panel(g,material.cyan,0,h*.71,face*(hz-.05),o.w*.28,.035,.025,face,.012);
      }
      for(const sx of [-1,1]) {
        panel(g,material.ivoryShade,sx*(hx-.34),h*.48,0,.8,h*.5,.07,sx*2,.04);
        panel(g,material.dark,sx*(hx-.22),h*.48,0,.62,h*.42,.055,sx*2,.035);
        for(let i=0;i<4;i++)panel(g,material.steel,sx*(hx-.1),h*.39+i*.12,-.54+i*.36,.24,.04,.035,sx*2,.014);
        for(const sz of [-1,1])bolt(g,sx*(hx-.03),h*.38,sz*(hz-.15),sx*2,.033);
        for(const sz of [-1,1])bolt(g,sx*(hx-.24),h*.38,sz*(hz-.035),sz,.033);
      }
      return g;
    }

    const structures=[];
    for(const o of arena.obstacles||[]) {
      const g=new T.Group();g.name=`obstacle-${o.kind}`;g.position.set(o.x,0,o.z);scene.add(g);structures.push(g);
      if(o.kind==='reactor')buildReactor(o,g);
      else if(o.kind==='module')buildModule(o,g);
      else if(o.kind==='cargo')buildCargo(o,g);
      else if(o.kind==='pillar')buildPillar(o,g);
      else buildCover(o,g);
    }

    function buildPerimeter() {
      // All tall boundary equipment is fully beyond the playable 48 by 40 metre rectangle.
      for(const z of [-21.2,21.2]) {
        rounded(scene,material.teal,0,1.45,z,49.8,2.9,.55,.18);
        rounded(scene,material.ivoryShade,0,2.94,z,49.6,.14,.53,.05);
        rounded(scene,material.ochre,0,.12,z,49.6,.24,.54,.08);
        for(let x=-22;x<=22;x+=5.5) {
          rounded(scene,material.ivory,x,1.5,z,4.8,2.42,.24,.12);
          panel(scene,material.dark,x,1.55,z-.15,3.9,.68,.08,1,.04);
          panel(scene,material.glass,x,1.57,z-.205,1.12,.09,.04,1,.03);
          for(let q=-1;q<=1;q++)bolt(scene,x+q*1.63,2.35,z-.13,1,.045);
        }
      }
      for(const x of [-25.2,25.2]) {
        rounded(scene,material.teal,x,1.45,0,.55,2.9,41.8,.18);
        rounded(scene,material.ivoryShade,x,2.94,0,.53,.14,41.6,.05);
        rounded(scene,material.ochre,x,.12,0,.54,.24,41.6,.08);
        for(let z=-18;z<=18;z+=5.5) {
          rounded(scene,material.ivory,x,1.5,z,.24,2.42,4.8,.12);
          panel(scene,material.dark,x-.15,1.55,z,3.9,.68,.08,x>0?2:-2,.04);
          panel(scene,material.glass,x-.205,1.57,z,1.12,.09,.04,x>0?2:-2,.03);
        }
      }
      // Beyond-edge gate pylons and pipeline supports; no geometry enters the combat footprint.
      for(const z of [-22.4,22.4]) for(const x of [-10.5,10.5]) {
        rounded(scene,material.ochre,x,.3,z,1.25,.6,1.25,.12);
        rounded(scene,material.teal,x,2.3,z,.6,4.0,.6,.18);
        rounded(scene,material.ivory,x,2.4,z,.3,3.45,.3,.1);
        cube(scene,material.cyan,x,4.2,z,.86,.08,.08);
        cylinder(scene,material.chrome,x,4.45,z,.12,.45,20);
      }
      // Pipes run outside the north/south walls with supported elbows and union collars.
      for(const z of [-20.95,20.95]) {
        tube(scene,material.steel,[-23,.5,z],[23,.5,z],.08,20);
        tube(scene,material.ochre,[-23,.68,z],[23,.68,z],.032,12);
        for(let x=-22;x<=22;x+=4.4) {
          cylinder(scene,material.teal,x,.5,z,.17,.42,16);
          cube(scene,material.dark,x,.22,z,.44,.12,.36);
        }
      }
    }
    buildPerimeter();

    // Keep generated geometry within the scene's triangle budget; sparse studs, vents and raised labels
    // carry the surface read, while texture-bearing PBR panels provide most of the fine detail.
    function update(time) {
      for(const core of animated) {
        const pulse=1+Math.sin(time*1.8+(core.userData.pulseOffset||0))*.045;
        core.scale.y=pulse;
      }
    }
    const reactor=structures.find(g=>g.name==='obstacle-reactor');
    if(reactor) reactor.traverse(o=>{if(o.isMesh&&o.userData.animated)animated.push(o);});
    return {
      animated,
      update,
      dispose() {
        for(const texture of labelTextures)texture.dispose();
        for(const mat of labelMaterials.values())mat.dispose();
        for(const texture of localTextures)texture.dispose();
        for(const mat of localMaterials)mat.dispose();
        for(const geo of geometries.values())geo.dispose();
        labelTextures.length=0;localTextures.length=0;localMaterials.length=0;geometries.clear();
      }
    };
  }
  window.DustWorld={create};
})();
