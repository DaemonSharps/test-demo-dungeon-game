import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {createCustomerLibrary,CUSTOMER_PROFILES} from '../games/coffee-ritual/customer-model.js';

const walkingPose=(phase=0)=>({bodyY:Math.abs(Math.sin(phase))*.055,headTilt:.015,headYaw:.03,angry:false,
  arms:[-1,1].map(side=>({side,elbow:new T.Vector3(side*1.30,4.95,.12+side*Math.sin(phase)*.23),wrist:new T.Vector3(side*1.18,3.62,.25+side*Math.sin(phase)*.46)})),
  legs:[-1,1].map(side=>({side,hip:new T.Vector3(side*.49,4.05,0),knee:new T.Vector3(side*.51,2.15,.08+Math.sin(phase+side*Math.PI*.5)*.34),ankle:new T.Vector3(side*.51,.30,.17+Math.sin(phase+side*Math.PI*.5)*.76)}))});

test('all eleven character bodies are a single closed connected surface within the geometry budget',()=>{
  const library=createCustomerLibrary(T),ids=new Set();
  for(let i=0;i<CUSTOMER_PROFILES.length;i++){
    const actor=library.create(i),g=actor.mesh.geometry,p=g.attributes.position,n=g.attributes.normal;
    assert.ok(actor.mesh.isSkinnedMesh);assert.equal(actor.mesh.userData.customerBody,true);assert.equal(actor.mesh.userData.noBatch,true);
    assert.equal(actor.mesh.skeleton.bones.length,17);assert.ok(g.index.count/3<=7000);ids.add(actor.profile.id);
    // Positions at fabric seams can be shared by vertices with different colors.
    const positionIds=new Map();
    const welded=Array.from({length:p.count},(_,v)=>{
      const key=`${p.getX(v)},${p.getY(v)},${p.getZ(v)}`;
      if(!positionIds.has(key))positionIds.set(key,positionIds.size);
      return positionIds.get(key);
    });
    const edges=new Map(),adj=Array.from({length:positionIds.size},()=>[]);
    for(let t=0;t<g.index.count;t+=3){
      const tri=[welded[g.index.getX(t)],welded[g.index.getX(t+1)],welded[g.index.getX(t+2)]];
      for(let j=0;j<3;j++){const a=tri[j],b=tri[(j+1)%3],key=Math.min(a,b)*p.count+Math.max(a,b);edges.set(key,(edges.get(key)||0)+1);adj[a].push(b);adj[b].push(a);}
    }
    assert.ok([...edges.values()].every(count=>count===2),'every edge belongs to two faces, including shoulders/crotch');
    const seen=new Set([0]),stack=[0];while(stack.length){const v=stack.pop();for(const neighbor of adj[v])if(!seen.has(neighbor)){seen.add(neighbor);stack.push(neighbor);}}
    assert.equal(seen.size,positionIds.size,'head, neck, torso, hands and legs form one component');
    for(let v=0;v<p.count;v++){
      assert.ok(Number.isFinite(p.getX(v)+p.getY(v)+p.getZ(v)));
      assert.ok(Math.abs(Math.hypot(n.getX(v),n.getY(v),n.getZ(v))-1)<1e-5);
      let sum=0;for(let j=0;j<4;j++){const weight=g.attributes.skinWeight.array[v*4+j],bone=g.attributes.skinIndex.array[v*4+j];assert.ok(weight>=0&&bone<17);sum+=weight;}
      assert.ok(Math.abs(sum-1)<1e-5);
    }
  }
  assert.equal(ids.size,11);assert.equal(CUSTOMER_PROFILES.filter(p=>p.ageGroup==='child').length,1);
  library.dispose();
});

test('skeletal gait and reach deform shared geometry independently without replacing buffers',()=>{
  const library=createCustomerLibrary(T),a=library.create(0),b=library.create(CUSTOMER_PROFILES.length),g=a.mesh.geometry,p=g.attributes.position;
  assert.equal(a.mesh.geometry,b.mesh.geometry);assert.notEqual(a.mesh.skeleton,b.mesh.skeleton);
  const positions=p.array,original=positions.slice(),skinWeights=g.attributes.skinWeight.array;
  a.setPose(walkingPose(0));b.setPose(walkingPose(Math.PI/2));
  assert.notDeepEqual(Array.from(a.mesh.skeleton.boneMatrices),Array.from(b.mesh.skeleton.boneMatrices));
  const vertex=new T.Vector3();let moved=0;
  for(let i=0;i<p.count;i++){a.mesh.getVertexPosition(i,vertex);assert.ok(Number.isFinite(vertex.x+vertex.y+vertex.z));if(vertex.distanceTo(new T.Vector3().fromBufferAttribute(p,i))>.05)moved++;}
  assert.ok(moved>p.count*.25);
  for(let i=0;i<120;i++)a.setPose(walkingPose(i*.1));
  assert.equal(g.attributes.position.array,positions);assert.equal(g.attributes.skinWeight.array,skinWeights);assert.deepEqual(positions,original);
  library.dispose();
});

test('child hand anchors include body motion and stature and match the posed skeleton',()=>{
  const library=createCustomerLibrary(T),actor=library.create(3),parent=new T.Group();parent.add(actor.root);parent.position.set(5,-6.5,-3.1);parent.rotation.y=.3;
  const pose=walkingPose(.5);pose.bodyY=-.4;pose.arms[0].wrist.set(0,7.8,3.2);actor.setPose(pose);parent.updateMatrixWorld(true);
  const point=actor.getHandPoint(-1,new T.Vector3()),bonePoint=actor.bones.handL.getWorldPosition(new T.Vector3());parent.worldToLocal(bonePoint);
  assert.ok(point.distanceTo(bonePoint)<1e-6);assert.ok(Math.abs(point.y-(7.8-.4)*actor.profile.heightScale)<1e-6);
  const headBefore=actor.head.quaternion.clone();pose.headYaw=.5;pose.angry=true;actor.setPose(pose);assert.ok(actor.head.quaternion.angleTo(headBefore)>.2);
  const expressions=[];actor.root.traverse(o=>{if(o.userData.cafeExpression)expressions.push(o);});
  assert.equal(expressions.length,3);assert.equal(expressions.find(o=>o.userData.cafeExpression==='mouth').rotation.z,Math.PI);
  library.dispose();
});

test('variants reuse library geometry/materials and release each resource once',()=>{
  const library=createCustomerLibrary(T),a=library.create(1),b=library.create(1-CUSTOMER_PROFILES.length);assert.equal(a.mesh.geometry,b.mesh.geometry);assert.equal(a.mesh.material,b.mesh.material);
  const geometrySet=new Set(),materialSet=new Set();for(const actor of[a,b])actor.root.traverse(o=>{if(o.isMesh){geometrySet.add(o.geometry);materialSet.add(o.material);assert.equal(o.userData.noBatch,true);}});
  const disposedGeometry=new Map(),disposedMaterial=new Map();for(const g of geometrySet)g.addEventListener('dispose',()=>disposedGeometry.set(g,(disposedGeometry.get(g)||0)+1));for(const m of materialSet)m.addEventListener('dispose',()=>disposedMaterial.set(m,(disposedMaterial.get(m)||0)+1));
  library.dispose();library.dispose();assert.equal(disposedGeometry.size,geometrySet.size);assert.equal(disposedMaterial.size,materialSet.size);assert.ok([...disposedGeometry.values(),...disposedMaterial.values()].every(n=>n===1));
});

test('counter and street guests swap their visual detail without changing the posed rig or hand anchor',()=>{
  const library=createCustomerLibrary(T),actor=library.create(0),other=library.create(CUSTOMER_PROFILES.length);
  actor.setPose(walkingPose(.5));
  const {mesh,head}=actor,original=mesh.geometry,hand=actor.getHandPoint(-1,new T.Vector3());
  library.setQuality('ultra');
  const detailed=mesh.geometry,face=head.getObjectByName('customer-detailed-face');
  assert.notEqual(detailed,original);assert.ok(face);
  assert.ok(face.geometry.getAttribute('normal').array.every(Number.isFinite));
  assert.equal(detailed,other.mesh.geometry);
  assert.equal(detailed.groups.length,2);
  assert.equal(mesh.material[0].userData.surface,'fabric');
  assert.equal(mesh.material[1].userData.surface,'skin');
  assert.ok(detailed.index.count<45000);
  assert.deepEqual(actor.getHandPoint(-1,new T.Vector3()),hand);
  library.setQuality('medium');
  const counterMesh=mesh.geometry;
  assert.notEqual(counterMesh,original);assert.notEqual(counterMesh,detailed);
  assert.equal(face.parent.visible,true);
  assert.ok(head.getObjectByName('customer-sculpted-locks'));
  const upset=head.getObjectByName('customer-expression-upset'),calm=head.getObjectByName('customer-expression-calm');
  assert.equal(calm.visible,true);assert.equal(upset.visible,false);
  actor.setPose({...walkingPose(.5),angry:true});
  assert.equal(calm.visible,false);assert.equal(upset.visible,true);
  actor.setDistant(true);
  assert.equal(face.parent.visible,false);assert.ok(mesh.geometry.index.count<counterMesh.index.count);
  actor.setDistant(false);
  assert.equal(face.parent.visible,true);assert.equal(mesh.geometry,counterMesh);
  library.setQuality('ultra');
  assert.equal(mesh.geometry,detailed);assert.equal(face.parent.visible,true);
  library.dispose();
});

test('all counter heads have a narrow silhouette and a rounded nose tip built into the mesh',()=>{
  const library=createCustomerLibrary(T);
  const actors=CUSTOMER_PROFILES.map((_,index)=>library.create(index));
  library.setQuality('low');
  for(const actor of actors){
    const {id}=actor.profile;
    const geometry=actor.head.getObjectByName('customer-detailed-face').geometry;
    const positions=geometry.getAttribute('position');
    assert.ok(positions.count/3<=1300,id);
    geometry.computeBoundingBox();
    const {x:width,y:height}=geometry.boundingBox.getSize(new T.Vector3());
    assert.ok(width/height<.74,id);
    const depthNear=(minX,maxX,minY,maxY)=>{
      let depth=-Infinity;
      for(let i=0;i<positions.count;i++){
        const x=Math.abs(positions.getX(i)),y=positions.getY(i);
        if(x>=minX&&x<maxX&&y>minY&&y<maxY)depth=Math.max(depth,positions.getZ(i));
      }
      assert.ok(Number.isFinite(depth),id);
      return depth;
    };
    const tip=depthNear(0,.004,-.17,-.063);
    const nearTip=depthNear(.025,.045,-.17,-.063);
    const upperBridge=depthNear(0,.004,.071,.143);
    assert.ok(tip-upperBridge>.08,id);
    assert.ok(tip-nearTip<.035,id);
  }
  library.dispose();
});

test('the two-metre guest clears the cafe lintel at the highest point of a step',()=>{
  const library=createCustomerLibrary(T);
  const actor=library.create(CUSTOMER_PROFILES.findIndex(profile=>profile.id==='author'));
  library.setQuality('low');
  actor.setPose();
  const skull=actor.head.getObjectByName('customer-detailed-face');
  const bounds=new T.Box3();
  assert.equal(actor.profile.statureMeters,2);
  assert.ok(Math.abs(bounds.setFromObject(skull,true).max.y-9.90)<.001);
  assert.ok(Math.abs(bounds.setFromObject(skull.parent,true).max.y-actor.profile.height)<.02);
  actor.setPose({...walkingPose(Math.PI/2),headTilt:0});
  assert.ok(bounds.setFromObject(skull.parent,true).max.y<10.35);
  library.dispose();
});

test('the shirt hem has separate fabric colors and shared deformation at every detail level',()=>{
  const library=createCustomerLibrary(T);
  const actor=library.create(CUSTOMER_PROFILES.findIndex(profile=>profile.id==='author'));
  const hem=4.43,epsilon=1e-5;
  for(const quality of ['low','high','ultra'])for(const distant of [false,true]){
    library.setQuality(quality);actor.setDistant(distant);
    const {index,attributes:{position,color,skinIndex,skinWeight}}=actor.mesh.geometry;
    const waist=new Map(),edges=new Set();
    for(let i=0;i<index.count;i+=3){
      const vertices=[index.getX(i),index.getX(i+1),index.getX(i+2)];
      const seam=vertices.filter(v=>Math.abs(position.getY(v)-hem)<epsilon&&Math.abs(position.getX(v))<.97);
      if(!seam.length)continue;
      const y=vertices.map(v=>position.getY(v));
      const above=Math.max(...y)>hem+epsilon;
      if(above)assert.ok(Math.min(...y)>=hem-epsilon,'no triangle crosses the edge');
      for(const v of seam){
        const key=`${position.getX(v)}:${position.getZ(v)}`;
        const weights=Array.from(skinWeight.array.slice(v*4,v*4+4));
        const bones=Array.from(skinIndex.array.slice(v*4,v*4+4));
        if(waist.has(key))assert.deepEqual(waist.get(key),{bones,weights});
        else waist.set(key,{bones,weights});
        assert.ok(above?color.getX(v)>.65:color.getX(v)<.12,'the edge matches its fabric');
        edges.add(above);
      }
    }
    assert.ok(waist.size>12&&edges.size===2);
  }
  library.dispose();
});
