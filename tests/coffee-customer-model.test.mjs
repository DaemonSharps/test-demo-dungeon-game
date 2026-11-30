import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../games/coffee-ritual/assets/three.module.min.js';
import {createCustomerLibrary,CUSTOMER_PROFILES} from '../games/coffee-ritual/customer-model.js';

const walkingPose=(phase=0)=>({bodyY:Math.abs(Math.sin(phase))*.055,headTilt:.015,headYaw:.03,angry:false,
  arms:[-1,1].map(side=>({side,elbow:new T.Vector3(side*1.30,4.95,.12+side*Math.sin(phase)*.23),wrist:new T.Vector3(side*1.18,3.62,.25+side*Math.sin(phase)*.46)})),
  legs:[-1,1].map(side=>({side,hip:new T.Vector3(side*.49,4.05,0),knee:new T.Vector3(side*.51,2.15,.08+Math.sin(phase+side*Math.PI*.5)*.34),ankle:new T.Vector3(side*.51,.30,.17+Math.sin(phase+side*Math.PI*.5)*.76)}))});

test('all four character bodies are a single closed connected welded surface within the geometry budget',()=>{
  const library=createCustomerLibrary(T),ids=new Set();
  for(let i=0;i<4;i++){
    const actor=library.create(i),g=actor.mesh.geometry,p=g.attributes.position,n=g.attributes.normal;
    assert.ok(actor.mesh.isSkinnedMesh);assert.equal(actor.mesh.userData.customerBody,true);assert.equal(actor.mesh.userData.noBatch,true);
    assert.equal(actor.mesh.skeleton.bones.length,17);assert.ok(g.index.count/3<=7000);ids.add(actor.profile.id);
    const edges=new Map(),adj=Array.from({length:p.count},()=>[]);
    for(let t=0;t<g.index.count;t+=3){
      const tri=[g.index.getX(t),g.index.getX(t+1),g.index.getX(t+2)];
      for(let j=0;j<3;j++){const a=tri[j],b=tri[(j+1)%3],key=Math.min(a,b)*p.count+Math.max(a,b);edges.set(key,(edges.get(key)||0)+1);adj[a].push(b);adj[b].push(a);}
    }
    assert.ok([...edges.values()].every(count=>count===2),'every edge belongs to two faces, including shoulders/crotch');
    const seen=new Set([0]),stack=[0];while(stack.length){const v=stack.pop();for(const neighbor of adj[v])if(!seen.has(neighbor)){seen.add(neighbor);stack.push(neighbor);}}
    assert.equal(seen.size,p.count,'head, neck, torso, hands and legs form one component');
    for(let v=0;v<p.count;v++){
      assert.ok(Number.isFinite(p.getX(v)+p.getY(v)+p.getZ(v)));
      assert.ok(Math.abs(Math.hypot(n.getX(v),n.getY(v),n.getZ(v))-1)<1e-5);
      let sum=0;for(let j=0;j<4;j++){const weight=g.attributes.skinWeight.array[v*4+j],bone=g.attributes.skinIndex.array[v*4+j];assert.ok(weight>=0&&bone<17);sum+=weight;}
      assert.ok(Math.abs(sum-1)<1e-5);
    }
  }
  assert.equal(ids.size,4);assert.equal(CUSTOMER_PROFILES.filter(p=>p.ageGroup==='child').length,1);
  library.dispose();
});

test('skeletal gait and reach deform shared geometry independently without replacing buffers',()=>{
  const library=createCustomerLibrary(T),a=library.create(0),b=library.create(4),g=a.mesh.geometry,p=g.attributes.position;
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
  const library=createCustomerLibrary(T),a=library.create(1),b=library.create(5);assert.equal(a.mesh.geometry,b.mesh.geometry);assert.equal(a.mesh.material,b.mesh.material);
  const geometrySet=new Set(),materialSet=new Set();for(const actor of[a,b])actor.root.traverse(o=>{if(o.isMesh){geometrySet.add(o.geometry);materialSet.add(o.material);assert.equal(o.userData.noBatch,true);}});
  const disposedGeometry=new Map(),disposedMaterial=new Map();for(const g of geometrySet)g.addEventListener('dispose',()=>disposedGeometry.set(g,(disposedGeometry.get(g)||0)+1));for(const m of materialSet)m.addEventListener('dispose',()=>disposedMaterial.set(m,(disposedMaterial.get(m)||0)+1));
  library.dispose();library.dispose();assert.equal(disposedGeometry.size,geometrySet.size);assert.equal(disposedMaterial.size,materialSet.size);assert.ok([...disposedGeometry.values(),...disposedMaterial.values()].every(n=>n===1));
});

test('Ultra swaps the guest mesh and cloth without changing the posed rig or the hand anchor',()=>{
  const library=createCustomerLibrary(T),actor=library.create(0),other=library.create(4);
  actor.setPose(walkingPose(.5));
  const {mesh,head}=actor,original=mesh.geometry,hand=actor.getHandPoint(-1,new T.Vector3());
  library.setQuality('ultra');
  const detailed=mesh.geometry,face=head.getObjectByName('customer-detailed-face');
  assert.notEqual(detailed,original);assert.ok(face);
  assert.equal(detailed,other.mesh.geometry);
  assert.equal(detailed.groups.length,2);
  assert.equal(mesh.material[0].userData.surface,'fabric');
  assert.equal(mesh.material[1].userData.surface,'skin');
  assert.ok(detailed.index.count<45000);
  assert.deepEqual(actor.getHandPoint(-1,new T.Vector3()),hand);
  library.setQuality('medium');
  assert.equal(mesh.geometry,original);assert.equal(face.parent.visible,false);
  library.setQuality('ultra');
  assert.equal(mesh.geometry,detailed);assert.equal(face.parent.visible,true);
  library.dispose();
});
