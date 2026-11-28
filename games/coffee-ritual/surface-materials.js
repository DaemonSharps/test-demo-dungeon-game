/* Shared, tileable PBR surfaces. They are generated once per family and explicit
   quality setting, never per frame. Physical maps leave material tint untouched. */
const SIZES={low:64,medium:128,high:256};
const SURFACES={
  plaster:['plaster',.30],wood:['wood',.30],stone:['stone',.20],
  ceramic:['glaze',.08],enamel:['glaze',.08],paint:['glaze',.10],plastic:['glaze',.08],
  fabric:['fabric',.40],leaf:['leaf',.15],steel:['metal',.08],brass:['metal',.08],darkMetal:['metal',.08],
  soil:['granular',.50],coffee:['granular',.50],rubber:['rubber',.20],paper:['paper',.08]
};
const FAMILY={
  plaster:{seed:17,repeat:[3,3],base:246,contrast:28,normal:.04},
  wood:{seed:31,repeat:[2,4],base:237,contrast:70,normal:.035},
  stone:{seed:47,repeat:[2,2],base:245,contrast:38,normal:.035},
  glaze:{seed:61,repeat:[2,2],base:251,contrast:14,normal:.045},
  fabric:{seed:79,repeat:[5,5],base:244,contrast:36,normal:.04},
  leaf:{seed:97,repeat:[1,1],base:246,contrast:32,normal:.04},
  metal:{seed:113,repeat:[1,2],base:250,contrast:24,normal:.035},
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
    case 'granular':return .24+.30*grain+.18*n16+.10*n4;
    case 'rubber':return .44+.09*grain+.06*n16+.025*n4;
    case 'paper':return .48+.035*grain+.03*n16+.025*n4;
    default:return .34+.22*n4+.18*n16+.16*grain;
  }
}

export function createCafeSurfaceMaterials(T,{quality='medium',canvas=false,documentRef=globalThis.document}={}){
  let currentLevel=level(quality),cache=new Map(),disposed=false;
  const records=new Map(),ownedTextures=new WeakSet();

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
  function signature(material){return [!!material.map,!!material.normalMap,!!material.roughnessMap,material.normalMapType].join(':');}
  function bind(record,maps){
    const {material,surface,original}=record,before=signature(material);
    if(!original.map&&!material.userData.preserveAlbedo)material.map=maps.map;
    else material.map=original.map;
    material.normalMap=maps.normalMap;material.normalMapType=T.TangentSpaceNormalMap;
    material.normalScale.set(SURFACES[surface][1],SURFACES[surface][1]);
    material.roughnessMap=maps.roughnessMap;
    material.roughness=SURFACES[surface][0]==='metal'?Math.max(.22,original.roughness):original.roughness;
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
          record={material,surface,original:{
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
    const replacement=new Map();
    try{for(const record of records.values())familyMaps(SURFACES[record.surface][0],replacement,SIZES[next]);}
    catch(error){retire(replacement);throw error;}
    const previous=cache;cache=replacement;currentLevel=next;
    for(const record of records.values())bind(record,cache.get(SURFACES[record.surface][0]));
    // No live managed material refers to these old textures after rebinding.
    retire(previous);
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
        material.map=original.map;material.normalMap=original.normalMap;material.roughnessMap=original.roughnessMap;
        material.normalMapType=original.normalMapType;material.normalScale.copy(original.normalScale);material.roughness=original.roughness;
        if(signature(material)!==before)material.needsUpdate=true;
      }
      retire(cache);cache.clear();records.clear();
    }
  };
}
