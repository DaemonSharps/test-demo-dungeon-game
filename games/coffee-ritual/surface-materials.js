/* Shared, tileable PBR surfaces. They are generated once per family and explicit
   quality setting, never per frame. Physical maps leave material tint untouched. */
const SIZES={low:64,medium:128,high:256,ultra:256};
const SURFACES={
  plaster:['plaster',.30],wood:['wood',.30],stone:['stone',.20],
  ceramic:['glaze',.08],enamel:['glaze',.08],paint:['glaze',.10],plastic:['glaze',.08],
  fabric:['fabric',.40],leaf:['leaf',.15],steel:['metal',.08],brass:['metal',.08],darkMetal:['metal',.08],
  soil:['granular',.50],coffee:['granular',.50],rubber:['rubber',.20],paper:['paper',.08],
  skin:['glaze',.06],hair:['metal',.10],produce:['peel',.19],bread:['granular',.22]
};
const FAMILY={
  plaster:{seed:17,repeat:[3,3],base:246,contrast:28,normal:.04},
  wood:{seed:31,repeat:[2,4],base:237,contrast:70,normal:.035},
  stone:{seed:47,repeat:[2,2],base:245,contrast:38,normal:.035},
  glaze:{seed:61,repeat:[2,2],base:251,contrast:14,normal:.045},
  fabric:{seed:79,repeat:[5,5],base:244,contrast:36,normal:.04},
  leaf:{seed:97,repeat:[1,1],base:246,contrast:32,normal:.04},
  metal:{seed:113,repeat:[1,2],base:250,contrast:24,normal:.035},
  peel:{seed:131,repeat:[2,1],base:242,contrast:50,normal:.04},
  granular:{seed:139,repeat:[2,2],base:234,contrast:85,normal:.055},
  rubber:{seed:157,repeat:[2,2],base:247,contrast:28,normal:.04},
  paper:{seed:181,repeat:[2,2],base:250,contrast:16,normal:.035}
};
const level=value=>Object.hasOwn(SIZES,value)?value:'medium';
const clampByte=value=>Math.max(0,Math.min(255,Math.round(value)));
const smooth=value=>value*value*(3-2*value);
const tau=Math.PI*2;

function hash(x,y,seed){
  let value=Math.imul(x+seed,374761393)^Math.imul(y+seed*3,668265263);
  value=Math.imul(value^(value>>>13),1274126177);
  return ((value^(value>>>16))>>>0)/4294967295;
}
function noise(u,v,cells,seed){
  const x=u*cells,y=v*cells,ix=Math.floor(x),iy=Math.floor(y),fx=smooth(x-ix),fy=smooth(y-iy);
  const x0=ix%cells,y0=iy%cells,x1=(ix+1)%cells,y1=(iy+1)%cells;
  const a=hash(x0,y0,seed),b=hash(x1,y0,seed),c=hash(x0,y1,seed),d=hash(x1,y1,seed);
  return (a+(b-a)*fx)*(1-fy)+(c+(d-c)*fx)*fy;
}
function heightAt(family,u,v,size,seed){
  const fine=Math.min(64,size/4),n4=noise(u,v,4,seed),n16=noise(u,v,16,seed+7),grain=noise(u,v,fine,seed+19);
  switch(family){
    case 'wood':{
      const bend=.22*Math.sin(tau*v*2)+.16*(n4-.5);
      return .45+.18*Math.sin(tau*(u*9+bend))+.07*Math.sin(tau*(u*27+bend*2))+.07*grain;
    }
    case 'stone':{
      const vein=Math.pow(Math.abs(Math.sin(tau*(u*3+v*2+.40*n4))),18);
      return .30+.27*n4+.13*n16+.10*grain-.09*vein;
    }
    case 'glaze':return .48+.035*n16+.025*grain;
    case 'fabric':{
      const frequency=Math.min(32,size/4),warp=Math.sin(tau*u*frequency),weft=Math.sin(tau*v*frequency);
      return .50+.12*warp+.12*weft+.04*warp*weft+.025*grain;
    }
    case 'leaf':{
      const midrib=Math.pow(.5+.5*Math.cos(tau*u),24);
      const veins=Math.pow(.5+.5*Math.cos(tau*(v*8+Math.sin(tau*u)*1.2)),12);
      return .38+.18*midrib+.08*veins+.08*n4+.025*grain;
    }
    case 'metal':return .50+.025*Math.sin(tau*v*Math.min(64,size/4))+.018*noise(u,v,16,seed+23)+.012*grain;
    case 'peel':return .48+.18*n4+.07*n16-.30*Math.pow(grain,5);
    case 'granular':return .24+.30*grain+.18*n16+.10*n4;
    case 'rubber':return .44+.09*grain+.06*n16+.025*n4;
    case 'paper':return .48+.035*grain+.03*n16+.025*n4;
    default:return .34+.22*n4+.18*n16+.16*grain;
  }
}

export function createCafeSurfaceMaterials(T,{quality='medium',canvas=false,documentRef=globalThis.document,loadingManager}={}){
  let currentLevel=level(quality),cache=new Map(),disposed=false;
  const records=new Map(),ownedTextures=new WeakSet();

  const photographs=new Map(),fabricSheen=new T.Color(0xb5a79b);
  const finishes={
    plaster:{file:'plaster',repeat:[6,4],bump:.028},
    enamel:{file:'plaster',repeat:[3.1,2.2],bump:.012},
    floorOak:{file:'oak',repeat:[9,4],bump:.011},
    worktop:{file:'worktop',repeat:[.44,1.4],bump:.078},
    satin:{file:'satin-steel',repeat:[.92,2.8],bump:.017},
    ashlar:{file:'ashlar',repeat:[3,2],bump:.075},
    wood:{file:'oak',repeat:[2,3],bump:.009},
    stone:{file:'limestone',repeat:[1.25,1.25],bump:.008},
    botanical:{file:'botanical-leaf',repeat:[1,1],bump:.003},
    steel:{file:'brushed-steel',repeat:[2,2],bump:.0018}
  };
  // The local swatches have their illumination removed and tile across both edges.
  function photograph(name){
    const finish=finishes[name];
    if(!finish||!documentRef?.createElementNS)return null;
    if(!photographs.has(name)){
      const sample={ready:false};photographs.set(name,sample);
      sample.color=new T.TextureLoader(loadingManager).load(new URL(`./assets/finishes/${finish.file}.png`,import.meta.url).href,texture=>{
        if(disposed||photographs.get(name)!==sample)return;
        texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.repeat.set(...finish.repeat);
        texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=8;
        sample.height=texture.clone();sample.height.colorSpace=T.NoColorSpace;sample.height.needsUpdate=true;
        sample.ready=true;
        for(const record of records.values()){
          if(record.finish===name)bind(record,cache.get(SURFACES[record.surface][0]));
        }
      });
    }
    const sample=photographs.get(name);
    return sample.ready?sample:null;
  }
  function clearPhotographs(){
    for(const sample of photographs.values()){sample.color.dispose();sample.height?.dispose();}
    photographs.clear();
  }

  function configure(texture,family,size,colorSpace,kind){
    texture.name=`cafe-${family}-${kind}-${size}`;texture.colorSpace=colorSpace;
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.repeat.set(...FAMILY[family].repeat);
    texture.generateMipmaps=true;texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;
    texture.userData.surfaceFamily=family;texture.userData.surfaceResolution=size;
    texture.userData.surfaceMapKind=kind;
    texture.userData.surfaceGenerated=true;texture.needsUpdate=true;ownedTextures.add(texture);
    return texture;
  }
  function generate(family,size){
    const config=FAMILY[family],count=size*size,height=new Float32Array(count);
    let mean=0;
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=y*size+x,value=heightAt(family,x/size,y/size,size,config.seed);height[i]=value;mean+=value;
    }
    mean/=count;
    const image=documentRef.createElement('canvas');image.width=size;image.height=size;
    const context=image.getContext('2d');
    if(!context)throw new Error('Surface texture requires a 2D canvas context');
    const pixels=context.createImageData?.(size,size)||{data:new Uint8ClampedArray(count*4),width:size,height:size};
    const normalData=new Uint8Array(count*4),roughnessData=new Uint8Array(count*4);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=y*size+x,p=i*4,h=height[i],variation=h-mean;
      const shade=clampByte(config.base+variation*config.contrast);
      pixels.data[p]=pixels.data[p+1]=pixels.data[p+2]=shade;pixels.data[p+3]=255;
      // Wrap derivative neighbors, including at each edge of the tile. Scaling
      // by texel spacing keeps the same relief when the chosen resolution changes.
      const left=height[y*size+(x+size-1)%size],right=height[y*size+(x+1)%size];
      const above=height[((y+size-1)%size)*size+x],below=height[((y+1)%size)*size+x];
      // Image rows run downwards while a texture's V axis runs upwards.
      const nx=(left-right)*size*.5*config.normal,ny=(below-above)*size*.5*config.normal;
      const length=Math.hypot(nx,ny,1);
      // Reverse data rows explicitly to match CanvasTexture's image upload.
      // Typed-array uploads do not need an implementation-specific flip path.
      const q=((size-1-y)*size+x)*4;
      normalData[q]=clampByte((nx/length*.5+.5)*255);
      normalData[q+1]=clampByte((ny/length*.5+.5)*255);
      normalData[q+2]=clampByte((1/length*.5+.5)*255);normalData[q+3]=255;
      const rough=clampByte(Math.max(family==='metal'?235:220,Math.min(255,244+variation*32)));
      roughnessData[q]=roughnessData[q+1]=roughnessData[q+2]=rough;roughnessData[q+3]=255;
    }
    context.putImageData(pixels,0,0);
    const map=configure(new T.CanvasTexture(image),family,size,T.SRGBColorSpace,'albedo');
    // This view shares ImageData's bytes, allowing the Canvas fallback to sample
    // base color without getImageData or an additional copied RGBA allocation.
    map.userData.surfacePixels=new Uint8Array(pixels.data.buffer,pixels.data.byteOffset,pixels.data.byteLength);
    const normalMap=configure(new T.DataTexture(normalData,size,size,T.RGBAFormat,T.UnsignedByteType),family,size,T.NoColorSpace,'normal');
    const roughnessMap=configure(new T.DataTexture(roughnessData,size,size,T.RGBAFormat,T.UnsignedByteType),family,size,T.NoColorSpace,'roughness');
    normalMap.flipY=false;roughnessMap.flipY=false;
    return {map,normalMap,roughnessMap};
  }
  function familyMaps(family,target=cache,size=SIZES[currentLevel]){
    if(!target.has(family))target.set(family,generate(family,size));
    return target.get(family);
  }
  function signature(material){return [!!material.map,!!material.normalMap,!!material.bumpMap,!!material.roughnessMap,!!material.clearcoat,!!material.anisotropy,!!material.sheen,material.normalMapType].join(':');}
  function bind(record,maps){
    const {material,surface,original}=record,before=signature(material);
    if(!original.map&&!material.userData.preserveAlbedo)material.map=maps.map;
    else material.map=original.map;
    material.normalMap=maps.normalMap;material.normalMapType=T.TangentSpaceNormalMap;
    material.normalScale.set(SURFACES[surface][1],SURFACES[surface][1]);
    material.roughnessMap=maps.roughnessMap;
    material.roughness=SURFACES[surface][0]==='metal'?Math.max(.22,original.roughness):original.roughness;
    material.bumpMap=original.bumpMap;material.bumpScale=original.bumpScale;
    const ultra=currentLevel==='ultra';
    // On smooth curved steel the repeated grooves in the normal map break
    // a narrow highlight into stripes. Keep the grain in colour and roughness.
    if(ultra&&material.userData.polishedMetal)material.normalMap=null;
    const sample=ultra&&photograph(record.finish);
    if(sample){
      material.map=sample.color;material.bumpMap=sample.height;material.normalMap=null;
      material.bumpScale=finishes[record.finish].bump;
      if(record.finish!=='botanical')material.roughnessMap=sample.height;
    }
    if(material.isMeshPhysicalMaterial){
      const coats={enamel:[.72,.17],ceramic:[.76,.15],plastic:[.29,.23],
        wood:[.15,.33],leaf:[.17,.29],stone:[.44,.20],produce:[.22,.29]};
      const coating=coats[surface];
      if(material.userData.ultraBrushing)material.anisotropy=ultra?material.userData.ultraBrushing:original.anisotropy;
      material.clearcoat=ultra&&coating?coating[0]:original.clearcoat;
      material.clearcoatRoughness=ultra&&coating?coating[1]:original.clearcoatRoughness;
      if(surface==='fabric'){
        material.sheen=ultra?.26:original.sheen;
        material.sheenColor.copy(ultra?fabricSheen:original.sheenColor);
        material.sheenRoughness=ultra?.76:original.sheenRoughness;
      }
    }
    if(ultra){
      const gloss={steel:.83,brass:.80,ceramic:.78,enamel:.73,glass:1,wood:.95,stone:.88};
      material.roughness=material.userData.ultraRoughness??Math.max(.09,original.roughness*(gloss[surface]??1));
    }
    if(material.userData.ultraColor)material.color.copy(ultra?record.ultraColor:original.color);
    if(material.userData.ultraMetalness!=null)material.metalness=ultra?material.userData.ultraMetalness:original.metalness;
    if(signature(material)!==before)material.needsUpdate=true;
  }
  function apply(root){
    if(disposed)return;
    root.traverse(object=>{
      for(const material of Array.isArray(object.material)?object.material:[object.material]){
        if(!material?.isMeshStandardMaterial||material.userData.dynamicLiquid)continue;
        const surface=material.userData.surface;
        if(!Object.hasOwn(SURFACES,surface))continue;
        // Printed paper already carries its authored ink and legibility. The
        // library does not touch untagged decals, liquid materials or clear glass.
        if(surface==='paper'&&material.map&&!ownedTextures.has(material.map))continue;
        let record=records.get(material);
        if(!record){
          // A photographed brush pattern makes the broad curved highlights break into
          // patches when used as both bump and roughness. Keep the fine metal grain here.
          record={material,surface,finish:material.userData.photoFinish||(surface==='steel'&&!material.map&&!material.userData.polishedMetal?'steel':null),
            ultraColor:material.userData.ultraColor?new T.Color(material.userData.ultraColor):null,original:{
            sheen:material.sheen,sheenColor:material.sheenColor?.clone(),sheenRoughness:material.sheenRoughness,anisotropy:material.anisotropy,clearcoat:material.clearcoat,clearcoatRoughness:material.clearcoatRoughness,
            color:material.color.clone(),metalness:material.metalness,bumpMap:material.bumpMap,bumpScale:material.bumpScale,
            map:ownedTextures.has(material.map)?null:material.map,
            normalMap:ownedTextures.has(material.normalMap)?null:material.normalMap,
            roughnessMap:ownedTextures.has(material.roughnessMap)?null:material.roughnessMap,
            normalMapType:material.normalMapType,normalScale:material.normalScale.clone(),roughness:material.roughness
          }};
          records.set(material,record);
        }else record.surface=surface;
        bind(record,familyMaps(SURFACES[surface][0]));
      }
    });
  }
  function retire(families){for(const maps of families.values())for(const texture of Object.values(maps))texture.dispose();}
  function setQuality(value){
    const next=level(value);if(disposed||next===currentLevel)return;
    let replacement=cache;
    if(SIZES[next]!==SIZES[currentLevel]){
      replacement=new Map();
      try{for(const record of records.values())familyMaps(SURFACES[record.surface][0],replacement,SIZES[next]);}
      catch(error){retire(replacement);throw error;}
    }
    const previous=cache;cache=replacement;currentLevel=next;
    for(const record of records.values())bind(record,cache.get(SURFACES[record.surface][0]));
    if(cache!==previous)retire(previous);
    if(next!=='ultra')clearPhotographs();
  }
  return {
    apply,setQuality,
    get stats(){
      const size=SIZES[currentLevel],textures=cache.size*3,baseBytes=textures*size*size*4;
      return {quality:currentLevel,canvas:!!canvas,resolution:size,materialCount:records.size,
        familyCount:cache.size,textureCount:textures,baseTextureBytes:baseBytes,
        estimatedMipTextureBytes:Math.ceil(baseBytes*4/3)};
    },
    dispose(){
      if(disposed)return;disposed=true;
      for(const {material,original} of records.values()){
        const before=signature(material);
        if(material.isMeshPhysicalMaterial){
          material.sheen=original.sheen;material.sheenColor.copy(original.sheenColor);
          material.sheenRoughness=original.sheenRoughness;material.anisotropy=original.anisotropy;
          material.clearcoat=original.clearcoat;material.clearcoatRoughness=original.clearcoatRoughness;
        }
        material.color.copy(original.color);material.metalness=original.metalness;
        material.bumpMap=original.bumpMap;material.bumpScale=original.bumpScale;
        material.map=original.map;material.normalMap=original.normalMap;material.roughnessMap=original.roughnessMap;
        material.normalMapType=original.normalMapType;material.normalScale.copy(original.normalScale);material.roughness=original.roughness;
        if(signature(material)!==before)material.needsUpdate=true;
      }
      clearPhotographs();retire(cache);cache.clear();records.clear();
    }
  };
}
