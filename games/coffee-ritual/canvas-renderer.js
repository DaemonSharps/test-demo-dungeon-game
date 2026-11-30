/* Canvas2D compatibility renderer. Projects the same Three.js geometry and animations
   when a browser/device does not provide a WebGL context. No network or static substitute. */
const CANVAS_QUALITY = {
  low: { supersampling: 1, maxSourcePixels: 1200000, radial: 24, torus: [6,32], tube: [6,20], extrude: [3,1] },
  medium: { supersampling: 1.35, maxSourcePixels: 2400000, radial: 32, torus: [8,40], tube: [8,28], extrude: [4,2] },
  ultra: { supersampling: 1.5, maxSourcePixels: 6000000, radial: 64, torus: [12,72], tube: [12,64], extrude: [8,3] },
  high: { supersampling: 1.5, maxSourcePixels: 6000000, radial: 48, torus: [10,64], tube: [10,48], extrude: [6,3] }
};

export class CanvasRenderer {
  constructor(THREE) {
    this.THREE = THREE;
    this.isCanvasRenderer = true;
    this.domElement = document.createElement('canvas');
    this.domElement.setAttribute('aria-label', 'Интерактивная сцена кофейного уголка');
    this.context = this.domElement.getContext('2d', { alpha: true });
    // Reuse one larger image and filter it once into the input canvas. Canvas
    // image smoothing alone does not antialias the projected triangle paths.
    this._sampleCanvas = null;
    this._sampleContext = null;
    if (this.context) {
      try {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d', { alpha: true });
        if (context) { this._sampleCanvas = canvas; this._sampleContext = context; }
      } catch (_) { /* A second surface is optional; direct Canvas still works. */ }
    }
    this._quality = 'medium';
    this._bufferActive = false;
    this._supersamplingRatio = 1;
    this.shadowMap = {};
    this.info = { render: { triangles: 0, calls: 0, points: 0 } };
    this._ratio = 1;
    this._width = this._height = 1;
    this._alpha = 0;
    this._clear = '#f3f0e8';
    this._lastTime = -Infinity;
    this._geometryCache = new WeakMap();
    // A shared bind-pose geometry can be worn by several independently posed
    // people. Their deformed projection buffers therefore belong to each mesh.
    this._skinCache = new WeakMap();
    this._detailCache = new WeakMap();
    this._generatedGeometries = new Set();
    this._faces = [];
    this._pool = [];
    this._count = 0;
    this._pv = new THREE.Matrix4();
    this._frustum = new THREE.Frustum();
    this._world = new THREE.Matrix4();
    this._instance = new THREE.Matrix4();
    this._mvp = new THREE.Matrix4();
    this._normal = new THREE.Matrix3();
    this._boneMatrix = new THREE.Matrix4();
    this._skinMatrix = new THREE.Matrix4();
    this._skinSphere = new THREE.Sphere();
    // Two reusable homogeneous polygons: xyz, w and uv. Large room surfaces can
    // cross the eye/near plane; dropping such a triangle would open the ceiling.
    this._clipInput = new Float64Array(36);
    this._clipOutput = new Float64Array(36);
    const light = new THREE.Vector3(-.4, .8, .5).normalize();
    this._light = [light.x, light.y, light.z];
    this._view = [0, 0, 1];
    this._colorLookup = new Uint8Array(4097);
    for (let i = 0; i <= 4096; i++) {
      const v = i / 4096;
      this._colorLookup[i] = Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - .055));
    }
  }

  setPixelRatio(ratio) { this._ratio = Math.min(3, Math.max(.25, ratio || 1)); }
  setQuality(level) {
    const quality = Object.hasOwn(CANVAS_QUALITY, level) ? level : 'medium';
    if (quality !== this._quality) { this._quality = quality; this._clearGeometryCaches(); }
    this.setSize(this._width, this._height, false);
    return this;
  }
  get quality() { return this._quality; }
  get supersamplingRatio() { return this._supersamplingRatio; }
  setSize(width, height, updateStyle = true) {
    this._width = Math.max(1, width); this._height = Math.max(1, height);
    const outputWidth = Math.max(1, Math.round(this._width * this._ratio));
    const outputHeight = Math.max(1, Math.round(this._height * this._ratio));
    if (this.domElement.width !== outputWidth) this.domElement.width = outputWidth;
    if (this.domElement.height !== outputHeight) this.domElement.height = outputHeight;
    this._bufferActive = false; this._supersamplingRatio = 1;
    if (this._sampleContext) {
      const quality = CANVAS_QUALITY[this._quality];
      const sampleRatio = Math.max(this._ratio, Math.min(this._ratio * quality.supersampling,
        Math.sqrt(quality.maxSourcePixels / (this._width * this._height))));
      const sampleWidth = Math.max(outputWidth, Math.floor(this._width * sampleRatio));
      const sampleHeight = Math.max(outputHeight, Math.floor(this._height * sampleRatio));
      this._bufferActive = sampleWidth > outputWidth || sampleHeight > outputHeight;
      // Low quality draws directly; release the large backing store but retain
      // the canvas/context for the next explicit quality change.
      const bufferWidth = this._bufferActive ? sampleWidth : 1;
      const bufferHeight = this._bufferActive ? sampleHeight : 1;
      if (this._sampleCanvas.width !== bufferWidth) this._sampleCanvas.width = bufferWidth;
      if (this._sampleCanvas.height !== bufferHeight) this._sampleCanvas.height = bufferHeight;
      if (this._bufferActive) this._supersamplingRatio = Math.min(sampleWidth / outputWidth, sampleHeight / outputHeight);
    }
    if (updateStyle) { this.domElement.style.width = width + 'px'; this.domElement.style.height = height + 'px'; }
    this._lastTime = -Infinity;
  }
  setClearColor(color, alpha = 1) {
    const c = color && color.isColor ? color : new this.THREE.Color(color);
    this._clear = '#' + c.getHexString(this.THREE.SRGBColorSpace);
    this._alpha = alpha;
  }
  compile() {}
  _clearGeometryCaches() {
    // These are renderer-owned copies only. Original scene/raycast geometries
    // remain live when the user changes quality, including shared originals.
    for (const geometry of this._generatedGeometries) geometry.dispose();
    this._generatedGeometries.clear();
    this._detailCache = new WeakMap(); this._geometryCache = new WeakMap();
  }
  dispose() {
    this._faces.length = 0; this._pool.length = 0;
    this._clearGeometryCaches();
    this._skinCache = new WeakMap();
    if (this._sampleCanvas) { this._sampleCanvas.width = 1; this._sampleCanvas.height = 1; }
    this._sampleCanvas = null; this._sampleContext = null;
    this._bufferActive = false; this._supersamplingRatio = 1;
  }

  _detail(source) {
    // Re-tessellate curved primitives once, without changing the scene objects or raycasting.
    // This preserves closed surfaces instead of dropping arbitrary small triangles.
    if (this._detailCache.has(source)) return this._detailCache.get(source);
    const T=this.THREE,p=source.parameters,q=CANVAS_QUALITY[this._quality];let reduced=source;
    if(p){
      if(source.type==='CylinderGeometry'&&p.radialSegments>q.radial)
        reduced=new T.CylinderGeometry(p.radiusTop,p.radiusBottom,p.height,q.radial,p.heightSegments,p.openEnded,p.thetaStart,p.thetaLength);
      else if(source.type==='LatheGeometry'&&p.segments>q.radial)
        reduced=new T.LatheGeometry(p.points,q.radial,p.phiStart,p.phiLength);
      else if(source.type==='TorusGeometry'&&(p.tubularSegments>q.torus[1]||p.radialSegments>q.torus[0]))
        reduced=new T.TorusGeometry(p.radius,p.tube,Math.min(q.torus[0],p.radialSegments),Math.min(q.torus[1],p.tubularSegments),p.arc);
      else if(source.type==='TubeGeometry'&&(p.tubularSegments>q.tube[1]||p.radialSegments>q.tube[0]))
        reduced=new T.TubeGeometry(p.path,Math.min(q.tube[1],p.tubularSegments),p.radius,Math.min(q.tube[0],p.radialSegments),p.closed);
      else if(source.type==='ExtrudeGeometry'){
        const o=p.options||{},curveSegments=Math.min(o.curveSegments??12,q.extrude[0]),bevelSegments=Math.min(o.bevelSegments??3,q.extrude[1]);
        if(curveSegments!==(o.curveSegments??12)||(o.bevelEnabled!==false&&bevelSegments!==(o.bevelSegments??3)))
          reduced=new T.ExtrudeGeometry(p.shapes,{...o,curveSegments,bevelSegments});
      }
      if(reduced!==source){
        source.computeBoundingBox();reduced.computeBoundingBox();
        const before=source.boundingBox,after=reduced.boundingBox;
        const scale=new T.Vector3(),offset=new T.Vector3();let usable=true;
        for(const axis of ['x','y','z']){
          const span=after.max[axis]-after.min[axis],target=before.max[axis]-before.min[axis];
          if(span===0&&target!==0){usable=false;break;}
          scale[axis]=span===0?1:target/span;
          offset[axis]=before.min[axis]-after.min[axis]*scale[axis];
        }
        if(usable){
          // In particular, bevel reduction must not shrink a thin translated
          // plate or move its visible surface away from the interaction model.
          reduced.applyMatrix4(new T.Matrix4().makeScale(scale.x,scale.y,scale.z).setPosition(offset));
          reduced.computeVertexNormals();this._generatedGeometries.add(reduced);
        }else{reduced.dispose();reduced=source;}
      }
    }
    this._detailCache.set(source,reduced);return reduced;
  }

  _geometry(geometry) {
    const pos = geometry.attributes.position;
    if (!pos) return null;
    const normal = geometry.attributes.normal, uv = geometry.attributes.uv, color = geometry.attributes.color;
    let entry = this._geometryCache.get(geometry);
    if (!entry || entry.positionAttribute !== pos || entry.version !== pos.version || entry.count !== pos.count ||
      entry.normalAttribute !== normal || entry.normalVersion !== normal?.version ||
      entry.uvAttribute !== uv || entry.uvVersion !== uv?.version ||
      entry.colorAttribute !== color || entry.colorVersion !== color?.version || entry.indexAttribute !== geometry.index) {
      const positions = new Float32Array(pos.count * 3);
      const normals = normal ? new Float32Array(pos.count * 3) : null;
      const uvs = uv ? new Float32Array(pos.count * 2) : null;
      const colors = color ? new Float32Array(pos.count * 3) : null;
      for (let i = 0; i < pos.count; i++) {
        positions[i*3] = pos.getX(i); positions[i*3+1] = pos.getY(i); positions[i*3+2] = pos.getZ(i);
        if (normal) { normals[i*3] = normal.getX(i); normals[i*3+1] = normal.getY(i); normals[i*3+2] = normal.getZ(i); }
        if (uv) { uvs[i*2] = uv.getX(i); uvs[i*2+1] = uv.getY(i); }
        if (color) { colors[i*3] = color.getX(i); colors[i*3+1] = color.getY(i); colors[i*3+2] = color.getZ(i); }
      }
      entry = { positions, normals, uvs, colors, count: pos.count, version: pos.version,
        positionAttribute:pos,normalAttribute:normal,normalVersion:normal?.version,
        uvAttribute:uv,uvVersion:uv?.version,colorAttribute:color,colorVersion:color?.version,indexAttribute:geometry.index,
        projected: new Float64Array(pos.count * 4), clip: new Float64Array(pos.count * 4), index: geometry.index ? geometry.index.array : null };
      this._geometryCache.set(geometry, entry);
    }
    return entry;
  }

  _skinnedGeometry(object) {
    const geometry=object.geometry,source=this._geometry(geometry);
    const indices=geometry.attributes.skinIndex,weights=geometry.attributes.skinWeight,skeleton=object.skeleton;
    if(!source||!indices||!weights||!skeleton)return source;
    let entry=this._skinCache.get(object);
    if(!entry||entry.count!==source.count||!!entry.normals!==!!source.normals){
      entry={count:source.count,positions:new Float32Array(source.count*3),
        normals:source.normals?new Float32Array(source.count*3):null,
        projected:new Float64Array(source.count*4),clip:new Float64Array(source.count*4),
        sphere:new this.THREE.Sphere(),matrices:null};
      this._skinCache.set(object,entry);
    }
    entry.index=source.index;entry.uvs=source.uvs;entry.colors=source.colors;
    // Matrix worlds have already been refreshed by render(). Use precisely the
    // bind-inverse × bone-world × bone-inverse × bind transform used by Three's
    // skinning shader, including moved/scaled parents and nonidentity binds.
    skeleton.update();
    const length=skeleton.bones.length*16;
    if(!entry.matrices||entry.matrices.length!==length)entry.matrices=new Float32Array(length);
    const matrices=entry.matrices;
    for(let i=0;i<length;i+=16){
      this._boneMatrix.fromArray(skeleton.boneMatrices,i);
      this._skinMatrix.multiplyMatrices(object.bindMatrixInverse,this._boneMatrix).multiply(object.bindMatrix).toArray(matrices,i);
    }
    const p=source.positions,n=source.normals,out=entry.positions,normals=entry.normals;
    let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
    for(let i=0,j=0;i<source.count;i++,j+=3){
      const x=p[j],y=p[j+1],z=p[j+2],nx=n?n[j]:0,ny=n?n[j+1]:0,nz=n?n[j+2]:0;
      let px=0,py=0,pz=0,dx=0,dy=0,dz=0;
      for(let k=0;k<4;k++){
        const weight=weights.getComponent(i,k);if(weight===0)continue;
        const offset=indices.getComponent(i,k)*16;
        px+=weight*(matrices[offset]*x+matrices[offset+4]*y+matrices[offset+8]*z+matrices[offset+12]);
        py+=weight*(matrices[offset+1]*x+matrices[offset+5]*y+matrices[offset+9]*z+matrices[offset+13]);
        pz+=weight*(matrices[offset+2]*x+matrices[offset+6]*y+matrices[offset+10]*z+matrices[offset+14]);
        if(n){
          dx+=weight*(matrices[offset]*nx+matrices[offset+4]*ny+matrices[offset+8]*nz);
          dy+=weight*(matrices[offset+1]*nx+matrices[offset+5]*ny+matrices[offset+9]*nz);
          dz+=weight*(matrices[offset+2]*nx+matrices[offset+6]*ny+matrices[offset+10]*nz);
        }
      }
      out[j]=px;out[j+1]=py;out[j+2]=pz;
      if(n){const inverse=1/(Math.hypot(dx,dy,dz)||1);normals[j]=dx*inverse;normals[j+1]=dy*inverse;normals[j+2]=dz*inverse;}
      if(px<minX)minX=px;if(py<minY)minY=py;if(pz<minZ)minZ=pz;
      if(px>maxX)maxX=px;if(py>maxY)maxY=py;if(pz>maxZ)maxZ=pz;
    }
    // The AABB's enclosing sphere is conservative for every current pose. A
    // bind-pose bound could otherwise cull an arm reaching into the frame.
    entry.sphere.center.set((minX+maxX)/2,(minY+maxY)/2,(minZ+maxZ)/2);
    entry.sphere.radius=Math.hypot(maxX-minX,maxY-minY,maxZ-minZ)/2;
    return entry;
  }

  _project(entry, matrix) {
    const e = matrix.elements, p = entry.positions, out = entry.projected, clip = entry.clip;
    const hw = this._width / 2, hh = this._height / 2;
    for (let i = 0, j = 0; i < p.length; i += 3, j += 4) {
      const x=p[i], y=p[i+1], z=p[i+2];
      const w = e[3]*x + e[7]*y + e[11]*z + e[15];
      const inv = w ? 1/w : 0;
      clip[j]=e[0]*x + e[4]*y + e[8]*z + e[12];
      clip[j+1]=e[1]*x + e[5]*y + e[9]*z + e[13];
      clip[j+2]=e[2]*x + e[6]*y + e[10]*z + e[14];clip[j+3]=w;
      out[j] = (clip[j] * inv + 1) * hw;
      out[j+1] = (1 - clip[j+1] * inv) * hh;
      out[j+2] = clip[j+2] * inv;
      out[j+3] = w;
    }
  }

  _face() {
    let face = this._pool[this._count];
    if (!face) this._pool[this._count] = face = {};
    this._faces[this._count++] = face;
    return face;
  }

  _shade(material, nx, ny, nz, back, cr=1, cg=1, cb=1) {
    if (back) { nx=-nx; ny=-ny; nz=-nz; }
    const il = 1 / (Math.hypot(nx, ny, nz) || 1); nx*=il;ny*=il;nz*=il;
    const light = this._light;
    let brightness = material.isMeshBasicMaterial ? 1 : .65 + .40 * Math.round(Math.max(0, nx*light[0] + ny*light[1] + nz*light[2])*24)/24;
    // Broad studio reflections keep the machine's metal readable on the compatibility path.
    if ((material.metalness || 0) > .5) {
      const view=this._view, nv=nx*view[0]+ny*view[1]+nz*view[2];
      const rx=2*nx*nv-view[0], ry=2*ny*nv-view[1];
      const band = .5 + .5 * Math.sin(rx*7.2 + .5);
      const metalLight = .43 + .28*Math.max(0,ry) + .33*Math.pow(band,5) + .12*Math.max(0,ny);
      brightness = brightness*(1-material.metalness) + metalLight*material.metalness;
    }
    const c=material.color || {r:1,g:1,b:1}, e=material.emissive, ei=material.emissiveIntensity || 0;
    const lut=this._colorLookup;
    const r=lut[Math.min(4096,Math.max(0,Math.round((c.r*cr*brightness+(e?e.r*ei:0))*4096)))];
    const g=lut[Math.min(4096,Math.max(0,Math.round((c.g*cg*brightness+(e?e.g*ei:0))*4096)))];
    const b=lut[Math.min(4096,Math.max(0,Math.round((c.b*cb*brightness+(e?e.b*ei:0))*4096)))];
    return (r<<16)|(g<<8)|b;
  }

  _faceShade(entry,a,b,c,material,nx,ny,nz,back){
    const colors=material.vertexColors&&entry.colors;
    if(!colors)return this._shade(material,nx,ny,nz,back);
    return this._shade(material,nx,ny,nz,back,
      (colors[a*3]+colors[b*3]+colors[c*3])/3,
      (colors[a*3+1]+colors[b*3+1]+colors[c*3+1])/3,
      (colors[a*3+2]+colors[b*3+2]+colors[c*3+2])/3);
  }

  _clipPolygon(source,destination,count,positiveW=false) {
    let outputCount=0,previous=(count-1)*6;
    let previousDistance=positiveW?source[previous+3]-1e-8:source[previous+2]+source[previous+3];
    for(let i=0;i<count;i++){
      const current=i*6,distance=positiveW?source[current+3]-1e-8:source[current+2]+source[current+3];
      const inside=distance>=0,previousInside=previousDistance>=0;
      if(inside!==previousInside){
        const t=previousDistance/(previousDistance-distance),offset=outputCount++*6;
        for(let j=0;j<6;j++)destination[offset+j]=source[previous+j]+t*(source[current+j]-source[previous+j]);
      }
      if(inside){const offset=outputCount++*6;for(let j=0;j<6;j++)destination[offset+j]=source[current+j];}
      previous=current;previousDistance=distance;
    }
    return outputCount;
  }

  _collectClippedTriangle(entry,a,b,c,material,nm,order,textured) {
    const clip=entry.clip,input=this._clipInput,output=this._clipOutput,uv=entry.uvs;
    const da=clip[a*4+2]+clip[a*4+3],db=clip[b*4+2]+clip[b*4+3],dc=clip[c*4+2]+clip[c*4+3];
    if(da<0&&db<0&&dc<0)return;
    for(let i=0;i<3;i++){
      const vertex=i===0?a:i===1?b:c,offset=i*6,source=vertex*4;
      for(let j=0;j<4;j++)input[offset+j]=clip[source+j];
      input[offset+4]=uv?uv[vertex*2]:0;input[offset+5]=uv?uv[vertex*2+1]:0;
    }
    // Clip before perspective division. UVs follow the same edge parameter.
    let count=this._clipPolygon(input,output,3);
    if(count<3)return;
    count=this._clipPolygon(output,input,count,true);
    if(count<3)return;
    const n=entry.normals,positions=entry.positions;
    let nx,ny,nz;
    if(n){nx=n[a*3]+n[b*3]+n[c*3];ny=n[a*3+1]+n[b*3+1]+n[c*3+1];nz=n[a*3+2]+n[b*3+2]+n[c*3+2];}
    else{
      const ux=positions[b*3]-positions[a*3],uy=positions[b*3+1]-positions[a*3+1],uz=positions[b*3+2]-positions[a*3+2];
      const vx=positions[c*3]-positions[a*3],vy=positions[c*3+1]-positions[a*3+1],vz=positions[c*3+2]-positions[a*3+2];
      nx=uy*vz-uz*vy;ny=uz*vx-ux*vz;nz=ux*vy-uy*vx;
    }
    const wx=nm[0]*nx+nm[3]*ny+nm[6]*nz,wy=nm[1]*nx+nm[4]*ny+nm[7]*nz,wz=nm[2]*nx+nm[5]*ny+nm[8]*nz;
    const image=textured&&uv&&material.map?.image,iw=image&&(image.width||image.videoWidth),ih=image&&(image.height||image.videoHeight);
    const flip=material.map?.flipY!==false,hw=this._width/2,hh=this._height/2;
    for(let i=0;i<count;i++){
      const offset=i*6,w=input[offset+3];
      input[offset]=(input[offset]/w+1)*hw;
      input[offset+1]=(1-input[offset+1]/w)*hh;
      input[offset+2]/=w;
    }
    // A near-clipped triangle is a triangle or quad. A fan keeps its winding.
    for(let i=1;i<count-1;i++){
      const j=i*6,k=(i+1)*6,x0=input[0],y0=input[1],x1=input[j],y1=input[j+1],x2=input[k],y2=input[k+1];
      if((x0<0&&x1<0&&x2<0)||(x0>this._width&&x1>this._width&&x2>this._width)||(y0<0&&y1<0&&y2<0)||(y0>this._height&&y1>this._height&&y2>this._height))continue;
      const z0=input[2],z1=input[j+2],z2=input[k+2];if(z0>1&&z1>1&&z2>1)continue;
      const area=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0);if(Math.abs(area)<.009)continue;
      const back=area>0;
      if(material.side!==this.THREE.DoubleSide&&(material.side===this.THREE.BackSide?!back:back))continue;
      const f=this._face();f.type=0;f.x0=x0;f.y0=y0;f.x1=x1;f.y1=y1;f.x2=x2;f.y2=y2;
      f.z=(z0+z1+z2)/3;f.order=order;f.alpha=material.opacity??1;f.edgeWidth=material.userData?.canvasSeamWidth??.45;
      f.color=this._faceShade(entry,a,b,c,material,wx,wy,wz,back);f.image=iw&&ih?image:null;
      if(f.image){
        f.s0=input[4]*iw;f.t0=(flip?1-input[5]:input[5])*ih;
        f.s1=input[j+4]*iw;f.t1=(flip?1-input[j+5]:input[j+5])*ih;
        f.s2=input[k+4]*iw;f.t2=(flip?1-input[k+5]:input[k+5])*ih;
      }
    }
  }

  _collectMesh(object, camera) {
    // Skin indices refer to the original vertices, so skinned surfaces must not
    // be replaced by a reduced primitive before their joints are projected.
    if(!object.isSkinnedMesh&&object.frustumCulled&&!this._frustum.intersectsObject(object))return;
    const geometry=object.isSkinnedMesh?object.geometry:this._detail(object.geometry);
    const entry=object.isSkinnedMesh?this._skinnedGeometry(object):this._geometry(geometry);
    if (!entry) return;
    if(object.isSkinnedMesh&&object.frustumCulled&&entry.sphere){
      this._skinSphere.copy(entry.sphere).applyMatrix4(object.matrixWorld);
      if(!this._frustum.intersectsSphere(this._skinSphere))return;
    }
    const materialArray=Array.isArray(object.material) ? object.material : null;
    const defaultMaterial=materialArray ? materialArray[0] : object.material;
    if (!defaultMaterial || defaultMaterial.isShadowMaterial) return;
    const index=entry.index, count=index ? index.length : entry.count;
    const range=geometry.drawRange || {start:0,count:Infinity};
    const start=Math.max(0,range.start), end=Math.min(count,range.start+range.count);
    const iterations=object.isInstancedMesh ? object.count : 1;
    const p=entry.projected,clip=entry.clip,n=entry.normals,uv=entry.uvs,positions=entry.positions;
    const isTexturedPlane=geometry.type==='PlaneGeometry';
    let order=object.renderOrder||0;
    if(!order){let ancestor=object.parent;while(ancestor&&!order){order=ancestor.renderOrder||0;ancestor=ancestor.parent;}}
    for (let inst=0; inst<iterations; inst++) {
      if (object.isInstancedMesh) {
        object.getMatrixAt(inst,this._instance);
        this._world.multiplyMatrices(object.matrixWorld,this._instance);
      } else this._world.copy(object.matrixWorld);
      this._mvp.multiplyMatrices(this._pv,this._world);
      this._normal.getNormalMatrix(this._world);
      const nm=this._normal.elements;
      this._project(entry,this._mvp);
      let groupIndex=0;
      for (let i=start;i+2<end;i+=3) {
        let material=defaultMaterial;
        if (materialArray) {
          while (groupIndex<geometry.groups.length-1 && i>=geometry.groups[groupIndex].start+geometry.groups[groupIndex].count) groupIndex++;
          material=materialArray[geometry.groups[groupIndex]?.materialIndex || 0];
        }
        if (!material || material.visible===false || material.isShadowMaterial || material.opacity<=0) continue;
        const a=index?index[i]:i,b=index?index[i+1]:i+1,c=index?index[i+2]:i+2;
        const ai=a*4,bi=b*4,ci=c*4;
        if(clip[ai+2]+clip[ai+3]<0||clip[bi+2]+clip[bi+3]<0||clip[ci+2]+clip[ci+3]<0||p[ai+3]<=1e-8||p[bi+3]<=1e-8||p[ci+3]<=1e-8){
          this._collectClippedTriangle(entry,a,b,c,material,nm,order,isTexturedPlane);continue;
        }
        const x0=p[ai],y0=p[ai+1],x1=p[bi],y1=p[bi+1],x2=p[ci],y2=p[ci+1];
        if((x0<0&&x1<0&&x2<0)||(x0>this._width&&x1>this._width&&x2>this._width)||(y0<0&&y1<0&&y2<0)||(y0>this._height&&y1>this._height&&y2>this._height))continue;
        const z0=p[ai+2],z1=p[bi+2],z2=p[ci+2];
        if((z0<-1&&z1<-1&&z2<-1)||(z0>1&&z1>1&&z2>1))continue;
        const area=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0);
        if(Math.abs(area)<.009)continue;
        const back=area>0;
        if(material.side!==this.THREE.DoubleSide && (material.side===this.THREE.BackSide ? !back : back))continue;
        let nx,ny,nz;
        if(n){nx=n[a*3]+n[b*3]+n[c*3];ny=n[a*3+1]+n[b*3+1]+n[c*3+1];nz=n[a*3+2]+n[b*3+2]+n[c*3+2];}
        else {
          const ux=positions[b*3]-positions[a*3],uy=positions[b*3+1]-positions[a*3+1],uz=positions[b*3+2]-positions[a*3+2];
          const vx=positions[c*3]-positions[a*3],vy=positions[c*3+1]-positions[a*3+1],vz=positions[c*3+2]-positions[a*3+2];
          nx=uy*vz-uz*vy;ny=uz*vx-ux*vz;nz=ux*vy-uy*vx;
        }
        const wx=nm[0]*nx+nm[3]*ny+nm[6]*nz,wy=nm[1]*nx+nm[4]*ny+nm[7]*nz,wz=nm[2]*nx+nm[5]*ny+nm[8]*nz;
        const f=this._face();f.type=0;f.x0=x0;f.y0=y0;f.x1=x1;f.y1=y1;f.x2=x2;f.y2=y2;
        f.z=(z0+z1+z2)/3; f.order=order; f.alpha=material.opacity ?? 1;f.edgeWidth=material.userData?.canvasSeamWidth??.45;
        f.color=this._faceShade(entry,a,b,c,material,wx,wy,wz,back);f.image=null;
        if(isTexturedPlane&&uv&&material.map&&material.map.image){
          f.image=material.map.image;
          const iw=f.image.width||f.image.videoWidth,ih=f.image.height||f.image.videoHeight;
          if(iw&&ih){
            const flip=material.map.flipY!==false;
            f.s0=uv[a*2]*iw;f.t0=(flip?1-uv[a*2+1]:uv[a*2+1])*ih;
            f.s1=uv[b*2]*iw;f.t1=(flip?1-uv[b*2+1]:uv[b*2+1])*ih;
            f.s2=uv[c*2]*iw;f.t2=(flip?1-uv[c*2+1]:uv[c*2+1])*ih;
          } else f.image=null;
        }
      }
    }
  }

  _collectPoints(object,camera) {
    const entry=this._geometry(object.geometry),material=object.material;
    if(!entry||!material||material.opacity<=0)return;
    this._mvp.multiplyMatrices(this._pv,object.matrixWorld);this._project(entry,this._mvp);
    const p=entry.projected;
    const scale=this._height*camera.projectionMatrix.elements[5]/2;
    for(let i=0;i<entry.count;i++){
      const j=i*4;if(p[j+3]<=0||p[j+2]<-1||p[j+2]>1)continue;
      const size=Math.max(.6,(material.size||1)*scale/(camera.isPerspectiveCamera?p[j+3]:1));
      if(p[j]<-size||p[j]>this._width+size||p[j+1]<-size||p[j+1]>this._height+size)continue;
      const f=this._face();f.type=1;f.x0=p[j];f.y0=p[j+1];f.z=p[j+2];f.order=object.renderOrder||0;f.size=size;
      f.alpha=material.opacity??1;f.image=material.map?.image||null;f.color=this._shade(material,0,1,0,false);
    }
  }

  _drawTexture(ctx,f) {
    const ds1=f.s1-f.s0,dt1=f.t1-f.t0,ds2=f.s2-f.s0,dt2=f.t2-f.t0;
    const determinant=ds1*dt2-ds2*dt1;if(Math.abs(determinant)<1e-9)return;
    const dx1=f.x1-f.x0,dy1=f.y1-f.y0,dx2=f.x2-f.x0,dy2=f.y2-f.y0;
    const a=(dx1*dt2-dx2*dt1)/determinant,b=(dy1*dt2-dy2*dt1)/determinant;
    const c=(ds1*dx2-ds2*dx1)/determinant,d=(ds1*dy2-ds2*dy1)/determinant;
    ctx.save();ctx.beginPath();ctx.moveTo(f.x0,f.y0);ctx.lineTo(f.x1,f.y1);ctx.lineTo(f.x2,f.y2);ctx.closePath();ctx.clip();
    ctx.globalAlpha=f.alpha;ctx.transform(a,b,c,d,f.x0-a*f.s0-c*f.t0,f.y0-b*f.s0-d*f.t0);
    ctx.drawImage(f.image,0,0);ctx.restore();
  }

  render(scene,camera) {
    const now=performance.now();if(now-this._lastTime<49)return;
    this._lastTime=now;
    if(!this.context)return;
    scene.updateMatrixWorld();camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    this._pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    this._frustum.setFromProjectionMatrix(this._pv);
    const ce=camera.matrixWorld.elements;const vl=Math.hypot(ce[8],ce[9],ce[10])||1;
    this._view[0]=ce[8]/vl;this._view[1]=ce[9]/vl;this._view[2]=ce[10]/vl;
    this._count=0;
    scene.traverseVisible(object=>{if(object.isMesh)this._collectMesh(object,camera);else if(object.isPoints)this._collectPoints(object,camera);});
    this._faces.length=this._count;
    this._faces.sort((a,b)=>a.order-b.order||b.z-a.z);
    const ctx=this._bufferActive?this._sampleContext:this.context;
    const target=this._bufferActive?this._sampleCanvas:this.domElement;
    ctx.setTransform(target.width/this._width,0,0,target.height/this._height,0,0);ctx.globalAlpha=1;
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    ctx.clearRect(0,0,this._width,this._height);
    if(this._alpha>0){ctx.globalAlpha=this._alpha;ctx.fillStyle=this._clear;ctx.fillRect(0,0,this._width,this._height);ctx.globalAlpha=1;}
    let color=-1,alpha=-1,edgeWidth=.45,batch=0,calls=0,triangles=0,points=0;
    ctx.lineWidth=.45;ctx.lineJoin='round';
    const flush=()=>{if(batch){ctx.fill();if(alpha>.98)ctx.stroke();batch=0;calls++;}};
    for(const f of this._faces){
      if(f.type===1){
        flush();ctx.globalAlpha=f.alpha;
        if(f.image)ctx.drawImage(f.image,f.x0-f.size/2,f.y0-f.size/2,f.size,f.size);
        else{ctx.fillStyle='#'+f.color.toString(16).padStart(6,'0');ctx.beginPath();ctx.arc(f.x0,f.y0,f.size/2,0,Math.PI*2);ctx.fill();}
        color=-1;alpha=-1;calls++;points++;continue;
      }
      triangles++;
      if(f.image){flush();this._drawTexture(ctx,f);color=-1;alpha=-1;calls++;continue;}
      if(f.color!==color||f.alpha!==alpha||f.edgeWidth!==edgeWidth||batch>500){
        flush();color=f.color;alpha=f.alpha;edgeWidth=f.edgeWidth;ctx.lineWidth=edgeWidth;ctx.globalAlpha=alpha;ctx.fillStyle=ctx.strokeStyle='#'+color.toString(16).padStart(6,'0');ctx.beginPath();
      } else if(!batch)ctx.beginPath();
      // A DoubleSide solid can contribute front and back triangles to the same
      // color batch. Opposite path windings cancel under Canvas's nonzero fill
      // rule and open holes (notably in the ceiling). Normalize the fill path
      // only; the original winding has already selected culling and shading.
      ctx.moveTo(f.x0,f.y0);
      if((f.x1-f.x0)*(f.y2-f.y0)-(f.y1-f.y0)*(f.x2-f.x0)>0){
        ctx.lineTo(f.x2,f.y2);ctx.lineTo(f.x1,f.y1);
      }else{ctx.lineTo(f.x1,f.y1);ctx.lineTo(f.x2,f.y2);}
      ctx.closePath();batch++;
    }
    flush();ctx.globalAlpha=1;
    if(this._bufferActive){
      const output=this.context;
      output.setTransform(1,0,0,1,0,0);output.globalAlpha=1;
      output.imageSmoothingEnabled=true;output.imageSmoothingQuality='high';
      output.clearRect(0,0,this.domElement.width,this.domElement.height);
      output.drawImage(this._sampleCanvas,0,0,this._sampleCanvas.width,this._sampleCanvas.height,
        0,0,this.domElement.width,this.domElement.height);
      calls++;
    }
    this.info.render.triangles=triangles;this.info.render.calls=calls;this.info.render.points=points;
  }
}
