// A reusable, closed coffee surface: loose grounds rise into a mound and tamping
// lowers that same surface into a level puck. Its coordinates belong to the basket.
export function createCoffeeGrounds(T,material) {
  const segments=48,rings=7,radius=.329,bottom=-.134;
  const topCount=1+segments*rings,bottomStart=topCount,bottomCenter=topCount+segments;
  const position=new T.Float32BufferAttribute(new Float32Array((bottomCenter+1)*3),3).setUsage(T.DynamicDrawUsage);
  const uv=new T.Float32BufferAttribute(new Float32Array((bottomCenter+1)*2),2);
  const normalizedRadius=new Float32Array(topCount),angles=new Float32Array(topCount),grain=new Float32Array(topCount);
  const indices=[];
  let seed=51437;
  const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  uv.setXY(0,.5,.5);
  for(let ring=1;ring<=rings;ring++)for(let j=0;j<segments;j++){
    const i=1+(ring-1)*segments+j,r=ring/rings,a=j/segments*Math.PI*2;
    normalizedRadius[i]=r;angles[i]=a;grain[i]=(random()-.5)*.004;
    uv.setXY(i,.5+Math.cos(a)*r*.5,.5+Math.sin(a)*r*.5);
  }
  for(let j=0;j<segments;j++)indices.push(0,1+(j+1)%segments,1+j);
  for(let ring=1;ring<rings;ring++)for(let j=0;j<segments;j++){
    const a=1+(ring-1)*segments+j,b=1+(ring-1)*segments+(j+1)%segments;
    const c=1+ring*segments+(j+1)%segments,d=1+ring*segments+j;
    indices.push(a,b,c,a,c,d);
  }
  for(let j=0;j<segments;j++){
    const a=1+(rings-1)*segments+j,b=1+(rings-1)*segments+(j+1)%segments;
    const c=bottomStart+(j+1)%segments,d=bottomStart+j;
    indices.push(a,b,c,a,c,d,bottomCenter,d,c);
    uv.setXY(d,.5+Math.cos(j/segments*Math.PI*2)*.5,.5+Math.sin(j/segments*Math.PI*2)*.5);
  }
  uv.setXY(bottomCenter,.5,.5);
  const geometry=new T.BufferGeometry();geometry.name='deformable-coffee-grounds';
  geometry.setAttribute('position',position);geometry.setAttribute('uv',uv);geometry.setIndex(indices);
  const grounds=new T.Mesh(geometry,material);grounds.name='coffee-puck';
  grounds.castShadow=true;grounds.receiveShadow=true;grounds.visible=false;
  Object.assign(grounds.userData,{dynamic:true,noBatch:true,surface:'coffee',surfaceY:bottom,rimY:bottom,
    packing:0,amount:0,topVertexCount:topCount,bottomY:bottom});
  material.userData.surface='coffee';
  let lastAmount=-1,lastPacking=-1;
  const clamp=value=>Number.isFinite(value)?Math.min(1,Math.max(0,value)):0;

  function updateGrounds(amount,tamped=0,spent=false){
    const fill=clamp(amount),pressed=spent?1:clamp(clamp(tamped)/.86);
    const packing=pressed*pressed*(3-2*pressed);
    grounds.visible=fill>.005;
    if(fill===lastAmount&&packing===lastPacking)return;
    lastAmount=fill;lastPacking=packing;
    // A tiny dose starts as a central pile. Once the basket is usefully filled,
    // the grounds cover its floor while the loose pile grows above the rim.
    const spread=Math.min(1,Math.sqrt(fill/.28)),r=radius*spread;
    const looseRim=bottom+(fill>0?.015+.100*fill:0);
    const packedTop=bottom+(fill>0?.018+.060*fill:0);
    const rim=looseRim+(packedTop-looseRim)*packing;
    const heap=.15*Math.pow(fill,.8)*(1-packing);
    const center=rim+heap;
    position.setXYZ(0,0,center,0);
    for(let i=1;i<topCount;i++){
      const rn=normalizedRadius[i],a=angles[i];
      const dome=Math.pow(Math.max(0,1-rn*rn),1.35);
      const fleck=grain[i]*fill*(1-packing)*(1-rn);
      position.setXYZ(i,Math.cos(a)*r*rn,rim+heap*dome+fleck,Math.sin(a)*r*rn);
    }
    for(let j=0;j<segments;j++){
      const a=j/segments*Math.PI*2;position.setXYZ(bottomStart+j,Math.cos(a)*r,bottom,Math.sin(a)*r);
    }
    position.setXYZ(bottomCenter,0,bottom,0);
    position.needsUpdate=true;
    geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();
    Object.assign(grounds.userData,{surfaceY:center,rimY:rim,packing,amount:fill});
  }
  updateGrounds(0,0);
  return {grounds,updateGrounds};
}
