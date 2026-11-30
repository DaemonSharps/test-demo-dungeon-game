import {createCafePlantGeometry} from './cafe-plants.js';

/* Static botanical prints, pottery, bouquets and greenery. */
export function createCafeDecor(T) {
  const root=new T.Group();root.name='cafe-botanical-decor';
  const geometries=new Set(),materials=new Set(),textures=new Set();
  const geometry=g=>(geometries.add(g),g);
  function material(name,color,roughness,surface,extra={}){
    const m=new T.MeshStandardMaterial({color,roughness,...extra});m.name=name;m.userData.surface=surface;materials.add(m);return m;
  }
  const oak=material('decor-natural-oak','#9e8168',.67,'wood');
  const pottery=material('decor-matte-pottery','#b89d91',.83,'ceramic');
  const sagePot=material('decor-sage-glaze','#8e9a89',.42,'ceramic');
  const creamPot=material('decor-ivory-glaze','#ded6c7',.38,'ceramic');
  const soil=material('decor-potting-soil','#443a2d',.98,'soil');
  const foliage=material('decor-plant-foliage','#ffffff',.68,'leaf',{side:T.DoubleSide,vertexColors:true});
  foliage.userData.preserveAlbedo=true;
  const leaf=material('decor-bouquet-leaves','#596f50',.65,'leaf',{side:T.DoubleSide});
  const stem=material('decor-stems','#69734e',.85,'leaf');
  const cord=material('decor-hanging-cord','#918272',.93,'fabric');
  const ivoryPetal=material('decor-ivory-petals','#e5dece',.78,'leaf',{side:T.DoubleSide});
  const rosePetal=material('decor-dusty-rose-petals','#bfa0a2',.79,'leaf',{side:T.DoubleSide});
  const flowerHeart=material('decor-flower-centres','#a49661',.86,'soil');
  const brass=material('decor-clock-brass','#ad9878',.35,'brass',{metalness:.72});
  const unitBox=geometry(new T.BoxGeometry(1,1,1));
  const unitCylinder=geometry(new T.CylinderGeometry(1,1,1,6));
  const sphere=geometry(new T.SphereGeometry(1,8,6));
  const potGeometry=geometry(new T.LatheGeometry([
    new T.Vector2(0,0),new T.Vector2(.31,0),new T.Vector2(.36,.06),
    new T.Vector2(.42,.62),new T.Vector2(.44,.66),new T.Vector2(.44,.71),
    new T.Vector2(.37,.71),new T.Vector2(.36,.65),new T.Vector2(.30,.11),new T.Vector2(0,.11)
  ],16));
  const soilGeometry=geometry(new T.CircleGeometry(.355,16));
  const leafGeometry=new T.BufferGeometry(),positions=[],uvs=[],indices=[];
  for(let row=0;row<=6;row++){
    const t=row/6,w=Math.pow(Math.sin(Math.PI*t),.82)*.29;
    for(let side=-1;side<=1;side++){
      positions.push(side*w,t,.065*Math.sin(Math.PI*t)-Math.abs(side)*.043*Math.sin(Math.PI*t));
      uvs.push((side+1)/2,t);
    }
  }
  for(let row=0;row<6;row++)for(let side=0;side<2;side++){
    const a=row*3+side,b=a+1,c=a+3,d=c+1;indices.push(a,b,c,b,d,c);
  }
  leafGeometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  leafGeometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));leafGeometry.setIndex(indices);leafGeometry.computeVertexNormals();geometry(leafGeometry);
  const plantings=[],bouquetLeaves=[],stemEntries=[],cordEntries=[],petalEntries=[[],[]],centreEntries=[];
  const dummy=new T.Object3D(),up=new T.Vector3(0,1,0),normal=new T.Vector3(0,.78,.63).normalize();
  const flowerQuaternion=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1),normal);
  function matrix(position,scale,rotation=new T.Euler()){
    dummy.position.copy(position);dummy.scale.copy(scale);dummy.rotation.copy(rotation);dummy.updateMatrix();return dummy.matrix.clone();
  }
  function segment(entries,a,b,radius){
    dummy.position.copy(a).add(b).multiplyScalar(.5);dummy.scale.set(radius,a.distanceTo(b),radius);
    dummy.quaternion.setFromUnitVectors(up,new T.Vector3().subVectors(b,a).normalize());dummy.updateMatrix();entries.push(dummy.matrix.clone());
  }
  function mesh(g,m,parent,x,y,z,sx=1,sy=1,sz=1){
    const o=new T.Mesh(g,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
  }
  function texture(width,height,paint){
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;paint(canvas.getContext('2d'),width,height);
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;textures.add(map);return map;
  }
  function artTexture(variant){
    return texture(384,512,(c,w,h)=>{
      c.fillStyle='#e9e3d7';c.fillRect(0,0,w,h);c.strokeStyle='#d1c7b6';c.lineWidth=1;c.strokeRect(22,22,w-44,h-44);
      c.lineCap='round';c.strokeStyle=variant?'#7e876d':'#6d7b62';c.lineWidth=3;
      const stems=variant?3:1;
      for(let s=0;s<stems;s++){
        const baseX=w*.5+(s-(stems-1)/2)*35,topX=baseX+(s-1)*29;
        c.beginPath();c.moveTo(baseX,h*.82);c.bezierCurveTo(baseX-17,h*.56,topX+26,h*.35,topX,h*.20);c.stroke();
        for(let i=0;i<7;i++){
          const t=i/7,y=h*(.74-t*.5),x=baseX+(topX-baseX)*t;
          for(const sign of [-1,1]){
            const length=(variant?30:51)*(1-.47*t),dy=variant?18:24;
            c.fillStyle=(i+s)%2?'#8c967b':'#a6aa8f';c.beginPath();c.moveTo(x,y);
            c.bezierCurveTo(x+sign*length*.2,y-dy,x+sign*length,y-dy*1.65,x+sign*length,y-dy);
            c.bezierCurveTo(x+sign*length,y+dy*.2,x+sign*length*.24,y+dy*.28,x,y);c.fill();
            c.strokeStyle='#78836b';c.lineWidth=1;c.beginPath();c.moveTo(x,y);c.lineTo(x+sign*length*.83,y-dy*.8);c.stroke();
          }
        }
      }
      c.textAlign='center';c.fillStyle='#847e70';c.font='14px Georgia';c.fillText(variant?'HERBARIUM · 02':'BOTANICAL STUDY · 01',w/2,h-42);
    });
  }
  const artMaps=[artTexture(0),artTexture(1)];
  // Printed faces need their own painter layer: a box's triangle centroids can
  // otherwise sort in front of the thin paper plane in Canvas. Both layers stay
  // behind plants, furniture and tools; WebGL retains ordinary depth testing.
  const frameOrder=-2680,printOrder=-2679;
  function frame(name,x,y,z,width,height,rotationY,variant){
    const group=new T.Group();group.name=name;group.position.set(x,y,z);group.rotation.y=rotationY;group.renderOrder=frameOrder;root.add(group);
    mesh(unitBox,oak,group,0,0,0,width,height,.12);
    const paper=material(name+'-paper','#ffffff',.97,'paper',{map:artMaps[variant]});
    const face=mesh(geometry(new T.PlaneGeometry(width-.14,height-.14)),paper,group,0,0,.066);
    face.castShadow=false;face.renderOrder=printOrder;
    return group;
  }
  frame('botanical-frame-beside-menu',6.45,1.85,-19.82,1.80,2.55,0,0);
  frame('botanical-frame-beside-door',13.35,2.3,-19.82,1.72,2.35,0,1);
  frame('botanical-frame-left-wall',-14.94,1.1,-10.7,3.0,4.0,Math.PI/2,0);
  frame('botanical-frame-right-wall',14.94,1.65,-11.2,2.7,3.6,-Math.PI/2,1);

  const clock=new T.Group();clock.name='cafe-wall-clock';clock.position.set(6.45,5.35,-19.76);clock.renderOrder=frameOrder;root.add(clock);
  const clockCase=mesh(geometry(new T.CylinderGeometry(.86,.86,.13,32)),brass,clock,0,0,0);clockCase.rotation.x=Math.PI/2;
  const clockMap=texture(256,256,(c,w,h)=>{
    c.clearRect(0,0,w,h);c.fillStyle='#e9e2d4';c.beginPath();c.arc(w/2,h/2,w/2,0,Math.PI*2);c.fill();c.strokeStyle='#766855';c.lineCap='round';
    for(let i=0;i<12;i++){const a=i*Math.PI/6;c.lineWidth=i%3?2:4;c.beginPath();c.moveTo(w/2+Math.sin(a)*96,h/2-Math.cos(a)*96);c.lineTo(w/2+Math.sin(a)*(i%3?87:82),h/2-Math.cos(a)*(i%3?87:82));c.stroke();}
    c.lineWidth=7;c.beginPath();c.moveTo(w/2,h/2);c.lineTo(92,106);c.stroke();c.lineWidth=4;c.beginPath();c.moveTo(w/2,h/2);c.lineTo(176,98);c.stroke();c.fillStyle='#766855';c.beginPath();c.arc(w/2,h/2,5,0,Math.PI*2);c.fill();
  });
  const clockFace=mesh(geometry(new T.PlaneGeometry(1.56,1.56)),material('clock-face','#ffffff',.9,'paper',{map:clockMap,transparent:true,alphaTest:.02}),clock,0,0,.072);clockFace.castShadow=false;clockFace.renderOrder=printOrder;

  function pottedPlant(name,x,y,z,size,kind,pot=pottery,{foliageSize=size,depth=1}={}){
    const group=new T.Group();group.name=name;group.position.set(x,y,z);root.add(group);
    mesh(potGeometry,pot,group,0,0,0,size,size,size);
    const dirt=mesh(soilGeometry,soil,group,0,.655*size,0,size,size,size);dirt.rotation.x=-Math.PI/2;dirt.castShadow=false;
    plantings.push({base:[x,y+.655*size,z],size:foliageSize,depth,kind,seed:1979+plantings.length*743});
    if(kind==='pothos'){
      for(let strand=0;strand<3;strand++){
        const a=strand*Math.PI*2/3,anchor=new T.Vector3(x+Math.cos(a)*.32*size,8.87,z+Math.sin(a)*.32*size);
        segment(cordEntries,new T.Vector3(x+Math.cos(a)*.38*size,y+.68*size,z+Math.sin(a)*.38*size),anchor,.017);
      }
    }
    return group;
  }
  pottedPlant('floor-fiddle-leaf-fig',-12.9,-6.5,-16.65,1.94,'fiddle',pottery,{foliageSize:1.31});
  pottedPlant('floor-weeping-fig',13,-6.5,-15.8,1.77,'ficus',sagePot,{foliageSize:1.29});
  pottedPlant('window-herb-rosemary',-11.1,-3.63,-19.52,.78,'rosemary',creamPot,{depth:.65});
  pottedPlant('window-herb-fern',-7.8,-3.63,-19.48,.9,'fern',sagePot,{depth:.34});
  pottedPlant('window-herb-basil',-4.5,-3.63,-19.52,.68,'basil',pottery,{depth:.65});
  pottedPlant('hanging-pothos-left',-13.1,6.1,-18.4,1.05,'pothos',creamPot);
  pottedPlant('hanging-pothos-right',13.5,5.75,-17.5,.95,'pothos',sagePot);
  // Side-wall shelves sit outside the seating/door route and clear of the bar tools.
  const shelf=mesh(unitBox,oak,root,-14.45,-1.4,-7.2,1.12,.15,3.5);shelf.name='plant-shelf-left';
  pottedPlant('shelf-potted-fern',-14.0,-1.32,-8.2,.80,'fern',sagePot,{foliageSize:.73});
  pottedPlant('shelf-potted-herbs',-14.1,-1.32,-6.25,.68,'basil',creamPot);
  const greenery=mesh(geometry(createCafePlantGeometry(T,plantings)),foliage,root,0,0,0);
  greenery.name='cafe-plant-foliage';greenery.castShadow=false;

  function bouquet(name,x,y,z,size=1){
    const group=new T.Group();group.name=name;group.position.set(x,y,z);root.add(group);
    const vase=mesh(potGeometry,creamPot,group,0,0,0,.55*size,.9*size,.55*size);
    for(let i=0;i<5;i++){
      const a=i*2.399963,head=new T.Vector3(x+Math.cos(a)*.26*size,y+(1.15+(i%3)*.17)*size,z+Math.sin(a)*.26*size);
      segment(stemEntries,new T.Vector3(x,y+.5*size,z),head,.014*size);
      centreEntries.push(matrix(head,new T.Vector3(.065*size,.065*size,.065*size)));
      for(let p=0;p<6;p++){
        const turn=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),p*Math.PI/3);
        dummy.position.copy(head);dummy.quaternion.copy(flowerQuaternion).multiply(turn);dummy.scale.set(.5*size,.30*size,.55*size);dummy.updateMatrix();petalEntries[i%3===0?1:0].push(dummy.matrix.clone());
      }
      if(i<3)bouquetLeaves.push(matrix(head.clone().add(new T.Vector3(-.07,-.39,0)),new T.Vector3(.36*size,.41*size,.5*size),new T.Euler(.4,a,.75)));
    }
    return {group,vase};
  }
  bouquet('flowers-left-table',-9,-2.38,-10.8,.8);
  bouquet('flowers-rear-table',-3,-2.38,-15.3,.75);
  bouquet('flowers-right-table',9,-2.38,-11.2,.8);

  function instances(name,g,m,entries){
    const o=new T.InstancedMesh(g,m,entries.length);o.name=name;o.castShadow=false;o.receiveShadow=true;
    entries.forEach((transform,index)=>o.setMatrixAt(index,transform));o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();root.add(o);return o;
  }
  const pools=[instances('decor-bouquet-leaf-pool',leafGeometry,leaf,bouquetLeaves),
    instances('decor-stem-pool',unitCylinder,stem,stemEntries),instances('decor-cord-pool',unitCylinder,cord,cordEntries),
    instances('decor-ivory-flower-pool',leafGeometry,ivoryPetal,petalEntries[0]),instances('decor-rose-flower-pool',leafGeometry,rosePetal,petalEntries[1]),
    instances('decor-flower-centre-pool',sphere,flowerHeart,centreEntries)];
  const stats={plants:plantings.length,bouquets:3,frames:4,instancePools:pools.length,leafInstances:bouquetLeaves.length,petalInstances:petalEntries[0].length+petalEntries[1].length};
  return {root,stats,dispose(){for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();root.removeFromParent();}};
}
