import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {createCafeSurfaceMaterials} from '../games/coffee-ritual/surface-materials.js';

function documentMock(){
  const images=[];
  return {images,createElement(type){
    assert.equal(type,'canvas');
    const image={width:0,height:0,getContext(){return {
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),
      putImageData(pixels){image.pixels=pixels.data;}
    };}};
    images.push(image);return image;
  }};
}
function fixture(surfaceNames,quality='medium'){
  const documentRef=documentMock(),root=new T.Group(),materials={};
  for(const surface of surfaceNames){
    const material=new T.MeshStandardMaterial({color:'#c6959f',roughness:.7});material.userData.surface=surface;
    materials[surface]=material;root.add(new T.Mesh(new T.BoxGeometry(1,1,1),material));
  }
  return {root,materials,documentRef,library:createCafeSurfaceMaterials(T,{quality,documentRef})};
}
const allSurfaces=['plaster','wood','stone','ceramic','enamel','paint','plastic','fabric','leaf','steel','brass','darkMetal','soil','coffee','rubber','paper'];
function textureSet(materials){return new Set(Object.values(materials).flatMap(m=>[m.map,m.normalMap,m.roughnessMap]).filter(Boolean));}

test('physical surfaces get shared color, tangent-normal and roughness maps within a bounded texture budget',()=>{
  const {root,materials,documentRef,library}=fixture(allSurfaces,'high');
  assert.equal(library.stats.textureCount,0,'creating a library alone does not allocate textures');
  const tint=materials.wood.color.clone();library.apply(root);
  assert.deepEqual(materials.wood.color,tint,'textures must preserve the chosen material tint');
  assert.equal(library.stats.familyCount,10);assert.equal(library.stats.textureCount,30);
  assert.equal(documentRef.images.length,10,'each shared family owns one source canvas');
  assert.ok(library.stats.estimatedMipTextureBytes<12*1024*1024);
  assert.equal(materials.ceramic.map,materials.enamel.map);assert.equal(materials.paint.map,materials.plastic.map);
  assert.equal(materials.steel.normalMap,materials.brass.normalMap);assert.equal(materials.steel.map,materials.darkMetal.map);
  assert.equal(materials.coffee.map,materials.soil.map);
  for(const material of Object.values(materials)){
    assert.equal(material.map.isCanvasTexture,true);assert.equal(material.map.colorSpace,T.SRGBColorSpace);
    assert.equal(material.map.image.width,256);assert.equal(material.map.image.height,256);
    assert.equal(material.map.userData.surfacePixels.buffer,material.map.image.pixels.buffer,'CPU samples share rather than duplicate image bytes');
    assert.equal(material.normalMap.isDataTexture,true);assert.equal(material.normalMap.colorSpace,T.NoColorSpace);
    assert.equal(material.roughnessMap.isDataTexture,true);assert.equal(material.roughnessMap.colorSpace,T.NoColorSpace);
    assert.equal(material.normalMapType,T.TangentSpaceNormalMap);
    assert.ok(material.normalScale.x>0&&material.normalScale.x<=.5);
    for(const map of [material.map,material.normalMap,material.roughnessMap]){
      assert.equal(map.wrapS,T.RepeatWrapping);assert.equal(map.wrapT,T.RepeatWrapping);
      assert.equal(map.generateMipmaps,true);assert.equal(map.minFilter,T.LinearMipmapLinearFilter);assert.equal(map.magFilter,T.LinearFilter);
    }
  }
  assert.deepEqual(materials.wood.map.repeat.toArray(),[2,4]);
  assert.deepEqual(materials.fabric.map.repeat.toArray(),[5,5]);
  assert.deepEqual(materials.steel.map.repeat.toArray(),[1,2]);
  library.dispose();
});

test('polished steel keeps grain but drops repeating normal grooves only on Ultra',()=>{
  const {root,materials,library}=fixture(['steel'],'high');
  materials.steel.userData.polishedMetal=true;
  library.apply(root);
  const normal=materials.steel.normalMap;
  assert.ok(normal);
  library.setQuality('ultra');
  assert.equal(materials.steel.normalMap,null);
  assert.ok(materials.steel.roughnessMap);
  assert.ok(materials.steel.map);
  library.setQuality('high');
  assert.equal(materials.steel.normalMap,normal);
  library.dispose();
});

test('normal tiles contain finite near-unit relief with no exceptional discontinuity at a wrapped edge',()=>{
  const {root,materials,library}=fixture(allSurfaces);library.apply(root);
  const normals=new Set(Object.values(materials).map(m=>m.normalMap));
  for(const map of normals){
    const {data,width:n}=map.image;let deviation=0,interiorJump=0,seamJump=0;
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const i=(y*n+x)*4,nx=data[i]/127.5-1,ny=data[i+1]/127.5-1,nz=data[i+2]/127.5-1;
      assert.ok(Math.abs(Math.hypot(nx,ny,nz)-1)<.014,'8-bit normal must still be approximately unit length');
      assert.ok(nz>0);assert.equal(data[i+3],255);deviation=Math.max(deviation,Math.abs(nx),Math.abs(ny));
      for(let channel=0;channel<3;channel++){
        if(x>0)interiorJump=Math.max(interiorJump,Math.abs(data[i+channel]-data[i-4+channel]));
        if(y>0)interiorJump=Math.max(interiorJump,Math.abs(data[i+channel]-data[i-n*4+channel]));
        if(x===0)seamJump=Math.max(seamJump,Math.abs(data[i+channel]-data[(y*n+n-1)*4+channel]));
        if(y===0)seamJump=Math.max(seamJump,Math.abs(data[i+channel]-data[((n-1)*n+x)*4+channel]));
      }
    }
    assert.ok(deviation>.01,'a normal map must contain actual relief rather than only flat blue');
    assert.ok(seamJump<=interiorJump+3,'wrapping must not introduce a larger seam than the repeating surface itself');
  }
  for(const material of Object.values(materials)){
    const data=material.roughnessMap.image.data;
    for(let i=0;i<data.length;i+=4){assert.ok(data[i]>=220&&data[i]<=255);assert.equal(data[i],data[i+1]);assert.equal(data[i],data[i+2]);assert.equal(data[i+3],255);}
  }
  library.dispose();
});

test('normal directions and roughness rows align with the authored Canvas albedo after UV upload',()=>{
  const {root,materials,library}=fixture(['wood']);library.apply(root);
  const map=materials.wood.map,normal=materials.wood.normalMap,roughness=materials.wood.roughnessMap;
  const n=map.image.width,color=map.userData.surfacePixels,norm=normal.image.data,rough=roughness.image.data;
  assert.equal(map.flipY,true);assert.equal(normal.flipY,false);assert.equal(roughness.flipY,false);
  let checks=0;
  for(let y=0;y<n;y+=3)for(let x=0;x<n;x+=3){
    const q=((n-1-y)*n+x)*4;
    const dx=color[(y*n+(x+1)%n)*4]-color[(y*n+(x+n-1)%n)*4];
    const dy=color[(((y+1)%n)*n+x)*4]-color[(((y+n-1)%n)*n+x)*4];
    if(Math.abs(dx)>2){assert.equal(Math.sign(norm[q]-127.5),-Math.sign(dx));checks++;}
    if(Math.abs(dy)>2){assert.equal(Math.sign(norm[q+1]-127.5),Math.sign(dy));checks++;}
    assert.ok(rough[q]>=220&&rough[q]<=255);
  }
  assert.ok(checks>100,'test must cover the non-flat grain, including wrapped samples');library.dispose();
});

test('explicit level changes rebind before disposal, preserve identities and do not accumulate textures',()=>{
  const {root,materials,library}=fixture(['wood','steel','ceramic']);library.apply(root);
  const objects=[...root.children],ids=objects.map(o=>o.uuid),oldMaps=textureSet(materials),version=materials.wood.version;
  let disposed=0;
  for(const map of oldMaps)map.addEventListener('dispose',()=>{
    assert.ok(!textureSet(materials).has(map),'no live material may point at a retired texture');disposed++;
  });
  const normalBefore=materials.wood.normalMap;library.apply(root);library.setQuality('medium');
  assert.equal(materials.wood.version,version);assert.equal(materials.wood.normalMap,normalBefore);assert.equal(disposed,0);
  library.setQuality('low');assert.equal(disposed,oldMaps.size);
  assert.equal(library.stats.resolution,64);assert.equal(library.stats.textureCount,9);assert.equal(library.stats.materialCount,3);
  assert.deepEqual(root.children.map(o=>o.uuid),ids);
  for(const material of Object.values(materials))assert.equal(material.normalMap.image.width,64);
  library.setQuality('high');assert.equal(library.stats.resolution,256);assert.equal(library.stats.textureCount,9);
  library.setQuality('medium');assert.equal(library.stats.resolution,128);assert.equal(library.stats.textureCount,9);
  library.dispose();library.dispose();library.setQuality('high');library.apply(root);
  assert.equal(library.stats.textureCount,0);assert.equal(library.stats.materialCount,0);
  for(const material of Object.values(materials)){assert.equal(material.map,null);assert.equal(material.normalMap,null);assert.equal(material.roughnessMap,null);}
});

test('authored labels, untagged liquids, basic materials and clear glass keep their existing appearance',()=>{
  const documentRef=documentMock(),library=createCafeSurfaceMaterials(T,{documentRef}),root=new T.Group();
  const artwork=new T.Texture(),externalNormal=new T.Texture();
  const label=new T.MeshStandardMaterial({map:artwork,normalMap:externalNormal});label.userData.surface='paper';
  const glazedLabel=new T.MeshStandardMaterial({map:artwork});glazedLabel.userData.surface='ceramic';glazedLabel.userData.preserveAlbedo=true;
  const liquid=new T.MeshStandardMaterial({color:'#9f6b3d',roughness:.21});
  const explicitLiquid=new T.MeshStandardMaterial({map:artwork});explicitLiquid.userData={surface:'coffee',dynamicLiquid:true};
  const glass=new T.MeshStandardMaterial({color:'#c2d8dc',transparent:true,opacity:.085,depthWrite:false,roughness:.085});glass.userData.surface='glass';
  const basic=new T.MeshBasicMaterial({map:artwork});basic.userData.surface='wood';
  for(const material of [label,glazedLabel,liquid,explicitLiquid,glass,basic])root.add(new T.Mesh(new T.BoxGeometry(),material));
  let artworkDisposals=0;artwork.addEventListener('dispose',()=>artworkDisposals++);
  library.apply(root);library.setQuality('high');
  assert.equal(label.map,artwork);assert.equal(label.normalMap,externalNormal);assert.equal(label.roughnessMap,null);
  assert.equal(glazedLabel.map,artwork);assert.ok(glazedLabel.normalMap,'a physical glazed body may keep its printed color and gain subtle relief');
  assert.equal(liquid.map,null);assert.equal(liquid.normalMap,null);assert.equal(liquid.roughness,.21);
  assert.equal(explicitLiquid.map,artwork);assert.equal(explicitLiquid.normalMap,null);
  assert.equal(glass.map,null);assert.equal(glass.normalMap,null);assert.equal(glass.opacity,.085);assert.equal(glass.transparent,true);assert.equal(glass.depthWrite,false);
  assert.equal(basic.map,artwork);assert.equal(library.stats.materialCount,1);
  library.dispose();assert.equal(glazedLabel.map,artwork);assert.equal(glazedLabel.normalMap,null);assert.equal(artworkDisposals,0);
});

test('metal relief avoids mirror-sharp roughness and managed clones do not retain disposed generated maps',()=>{
  const {root,materials,library}=fixture(['steel']);materials.steel.roughness=.01;
  library.apply(root);assert.ok(materials.steel.roughness>=.2);
  const clone=materials.steel.clone();root.add(new T.Mesh(new T.BoxGeometry(),clone));library.apply(root);
  assert.equal(clone.map,materials.steel.map);assert.equal(library.stats.familyCount,1);assert.equal(library.stats.materialCount,2);
  library.setQuality('high');assert.equal(clone.normalMap,materials.steel.normalMap);
  library.dispose();assert.equal(materials.steel.roughness,.01);assert.equal(clone.map,null);assert.equal(clone.normalMap,null);assert.equal(clone.roughnessMap,null);
});
