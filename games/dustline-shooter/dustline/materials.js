// PROTOTYPE - NOT FOR PRODUCTION
// Original generated surface atlas -> local albedo, roughness and normal maps.
// Target: desktop WebGL2; shared 512px maps, three texture samples per PBR material.
(function () {
  'use strict';
  const T=window.THREE, SIZE=512, surfaces={}, materials=new Map();
  const families=['paint','metal','fabric','concrete','sand','rock'];
  const palettes=['#e5e0d3','#85888a','#787a7c','#c7c3b9','#d5b484','#bb9877'];
  function texture(canvas,color=false){const t=new T.CanvasTexture(canvas);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;if(color)t.colorSpace=T.SRGBColorSpace;return t;}
  function canvas(){const c=document.createElement('canvas');c.width=c.height=SIZE;return c;}
  for(let i=0;i<families.length;i++){
    const color=canvas(),rough=canvas(),normal=canvas();
    const c=color.getContext('2d');c.fillStyle=palettes[i];c.fillRect(0,0,SIZE,SIZE);
    const r=rough.getContext('2d');r.fillStyle='#bbbbbb';r.fillRect(0,0,SIZE,SIZE);
    const n=normal.getContext('2d');n.fillStyle='#8080ff';n.fillRect(0,0,SIZE,SIZE);
    surfaces[families[i]]={color,rough,normal,map:texture(color,true),roughnessMap:texture(rough),normalMap:texture(normal)};
  }
  // Deliberately subtle normal strengths: scratches read as surface microdetail, not inflated relief.
  const definitions={
    ivory:['paint',0xf3eee3,.55,.18,.18], ivoryShade:['paint',0xb7c1bc,.6,.28,.16],
    white:['paint',0xf0f0e9,.58,.18,.18], pearl:['paint',0xc6ceca,.58,.25,.17],
    floor:['concrete',0xe0e0d5,.92,.02,.4], floorLight:['concrete',0xf1eee4,.86,.04,.3],concrete:['concrete',0xc5c3b9,.96,.01,.5],
    dark:['metal',0x373f43,.55,.82,.16], black:['metal',0x1a282b,.58,.68,.13],teal:['paint',0x284c50,.56,.45,.16],
    chrome:['metal',0xe0e4e1,.28,.95,.1],steel:['metal',0xa3afb1,.42,.9,.16],
    rubber:['fabric',0x343b3c,.97,.01,.38],fabric:['fabric',0x556261,.96,.0,.55],
    gold:['metal',0xc49b61,.44,.78,.13],ochre:['paint',0xe0a15a,.58,.22,.2],
    cyan:['paint',0x2daba9,.48,.3,.16],coral:['paint',0xe1744e,.5,.28,.16],
    sand:['sand',0xe8cead,1,0,.65],rock:['rock',0xc0ad96,.97,.01,.7],
    glass:['metal',0x7dcdc4,.17,.72,.035],glassCyan:['metal',0x1f5559,.13,.86,.025],glassAmber:['metal',0x594634,.14,.86,.025]
  };
  /** Get a cached original PBR material; callers can clone it for per-object UV repeat. */
  function get(name){
    if(materials.has(name))return materials.get(name);
    const spec=definitions[name]||definitions.ivory;
    const surface=surfaces[spec[0]];
    const coated=['ivory','white','pearl','cyan','coral','glass','glassCyan','glassAmber'].includes(name);
    const Constructor=coated?T.MeshPhysicalMaterial:T.MeshStandardMaterial;
    const m=new Constructor({name:'DUSTLINE / '+name,color:spec[1],roughness:spec[2],metalness:spec[3],map:surface.map,roughnessMap:surface.roughnessMap,normalMap:surface.normalMap,normalScale:new T.Vector2(spec[4],spec[4])});
    if(coated){m.clearcoat=name.startsWith('glass')?1:.28;m.clearcoatRoughness=name.startsWith('glass')?.13:.45;}
    if(name==='glass'){m.emissive=new T.Color(0x207e79);m.emissiveIntensity=.25;}
    materials.set(name,m);return m;
  }
  function derive(family,source,index){
    const target=surfaces[family],ctx=target.color.getContext('2d',{willReadFrequently:true});
    const tileW=source.width/3,tileH=source.height/2;
    ctx.drawImage(source,(index%3)*tileW,Math.floor(index/3)*tileH,tileW,tileH,0,0,SIZE,SIZE);
    // Sample the original generated albedo to derive aligned microdetail maps.
    const pixels=ctx.getImageData(0,0,SIZE,SIZE),luma=new Float32Array(SIZE*SIZE);
    for(let i=0;i<luma.length;i++)luma[i]=(pixels.data[i*4]*.2126+pixels.data[i*4+1]*.7152+pixels.data[i*4+2]*.0722)/255;
    const normal=ctx.createImageData(SIZE,SIZE),rough=ctx.createImageData(SIZE,SIZE);
    const strength={paint:1.9,metal:1.3,fabric:2.4,concrete:2.2,sand:2.8,rock:3.2}[family];
    for(let y=0;y<SIZE;y++)for(let x=0;x<SIZE;x++){
      const p=y*SIZE+x,offset=p*4;
      const dx=(luma[y*SIZE+(x+1)%SIZE]-luma[y*SIZE+(x+SIZE-1)%SIZE])*strength;
      const dy=(luma[((y+1)%SIZE)*SIZE+x]-luma[((y+SIZE-1)%SIZE)*SIZE+x])*strength;
      const len=Math.sqrt(dx*dx+dy*dy+1);
      normal.data[offset]=Math.round((-dx/len*.5+.5)*255);normal.data[offset+1]=Math.round((dy/len*.5+.5)*255);normal.data[offset+2]=Math.round((1/len*.5+.5)*255);normal.data[offset+3]=255;
      const base=family==='metal'?.6:family==='paint'?.76:.93;
      const value=Math.round(Math.max(.12,Math.min(1,base+(luma[p]-.5)*.24))*255);
      rough.data[offset]=rough.data[offset+1]=rough.data[offset+2]=value;rough.data[offset+3]=255;
    }
    target.normal.getContext('2d').putImageData(normal,0,0);target.rough.getContext('2d').putImageData(rough,0,0);
    target.map.needsUpdate=target.normalMap.needsUpdate=target.roughnessMap.needsUpdate=true;
  }
  let loaded=false;
  const ready=new Promise(resolve=>{
    if(!window.DUST_TEXTURE_ATLAS){resolve();return;}
    const image=new Image();
    image.onload=()=>{families.forEach((family,i)=>derive(family,image,i));loaded=true;resolve();};
    image.onerror=()=>resolve();image.src=window.DUST_TEXTURE_ATLAS;
  });
  window.DustMaterials={get,ready,surfaces,get loaded(){return loaded;}};
})();
