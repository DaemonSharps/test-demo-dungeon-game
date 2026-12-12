// Keep the viewpoint inside the actual room, even on a tall phone display.
// Widening the lens preserves useful framing when a wall limits dolly distance.
const ROOM_BOUNDS={minX:-14.99,maxX:14.99,minY:-6.5,maxY:9,minZ:-20.04,maxZ:10.54};
const finite=(value,fallback)=>Number.isFinite(value)?value:fallback;

export function createCafeCameraController(T,camera,roomBounds=ROOM_BOUNDS,menu,orderBoard) {
  const bounds={...ROOM_BOUNDS,...roomBounds};
  const interior={minX:bounds.minX+.55,maxX:bounds.maxX-.55,
    minY:Math.max(2,bounds.minY+.75),maxY:bounds.maxY-.75,
    minZ:bounds.minZ+.64,maxZ:bounds.maxZ-.64};
  const baseFov=43,maxFov=80,baseTangent=Math.tan(T.MathUtils.degToRad(baseFov/2));
  const clamp=T.MathUtils.clamp;
  const menuBounds=menu?new T.Box3().setFromObject(menu):null;
  const menuCenter=menuBounds?.getCenter(new T.Vector3());
  const menuHalfSize=menuBounds?.getSize(new T.Vector3()).multiplyScalar(.5);
  const menuRotation=menu?.getWorldQuaternion(new T.Quaternion());
  const menuEye=new T.Vector3();
  const orderCenter=orderBoard?.getWorldPosition(new T.Vector3());
  const orderRotation=orderBoard?.getWorldQuaternion(new T.Quaternion());
  const orderEye=new T.Vector3();
  return {
    bounds:interior,
    update(orbit,width,height,menuFocus=0,orderFocus=0){
      const aspect=Math.max(.05,finite(width,1)/Math.max(1,finite(height,1)));
      const x=clamp(finite(orbit.x,0),-4,4),y=clamp(finite(orbit.focusY,.75),.75,1.23),z=-.7;
      const yaw=clamp(finite(orbit.yaw,.1),-.65,.65);
      const pitch=clamp(finite(orbit.pitch,.39),.20,.72);
      const zoom=clamp(finite(orbit.zoom,1),.7,2.5);
      const dx=Math.sin(yaw)*Math.cos(pitch),dy=Math.sin(pitch),dz=Math.cos(yaw)*Math.cos(pitch);
      const desiredDistance=Math.max(16,13.3/(2*baseTangent*aspect))/zoom;
      let distance=desiredDistance;
      for(const [origin,direction,min,max] of [[x,dx,interior.minX,interior.maxX],[y,dy,bounds.minY+.75,interior.maxY],[z,dz,interior.minZ,interior.maxZ]]){
        if(direction>1e-9)distance=Math.min(distance,(max-origin)/direction);
        else if(direction< -1e-9)distance=Math.min(distance,(min-origin)/direction);
      }
      distance=Math.max(.1,distance);
      let fov=clamp(T.MathUtils.radToDeg(2*Math.atan(baseTangent*desiredDistance/distance)),baseFov,maxFov);
      camera.position.set(clamp(x+dx*distance,interior.minX,interior.maxX),
        clamp(y+dy*distance,interior.minY,interior.maxY),clamp(z+dz*distance,interior.minZ,interior.maxZ));
      camera.lookAt(x,y,z);
      if(menuCenter&&menuFocus>0){
        // Fit the entire original frame. Widen the lens on tall screens to stay close to the wall.
        const halfView=Math.max(menuHalfSize.y,menuHalfSize.x/aspect)/.88;
        const menuDistance=Math.min(11,halfView/baseTangent+menuHalfSize.z);
        menuEye.set(0,0,menuDistance).applyQuaternion(menuRotation).add(menuCenter);
        const menuFov=T.MathUtils.radToDeg(2*Math.atan(halfView/(menuDistance-menuHalfSize.z)));
        camera.position.lerp(menuEye,menuFocus);
        camera.quaternion.slerp(menuRotation,menuFocus);
        fov=T.MathUtils.lerp(fov,menuFov,menuFocus);
      }
      if(orderCenter&&orderFocus>0){
        const {width:boardWidth,height:boardHeight}=orderBoard.geometry.parameters;
        const halfView=Math.max(boardHeight/1.26,boardWidth/(1.82*aspect));
        const boardDistance=4.5;
        orderEye.set(0,0,boardDistance).applyQuaternion(orderRotation).add(orderCenter);
        const orderFov=T.MathUtils.radToDeg(2*Math.atan(halfView/boardDistance));
        camera.position.lerp(orderEye,orderFocus);
        camera.quaternion.slerp(orderRotation,orderFocus);
        fov=T.MathUtils.lerp(fov,orderFov,orderFocus);
      }
      if(camera.aspect!==aspect||Math.abs(camera.fov-fov)>.00001){
        camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld(true);
    }
  };
}
// Extend each real opening from the eye into the street. A box is hidden
// only if every opening rejects it, so cars and guests can cross a pane edge.
export function createFacadeVisibility(T,wallZ,openings){
  const eye=new T.Vector3(Infinity,Infinity,Infinity);
  const views=openings.map(([left,right,bottom,top])=>({
    corners:[[left,bottom],[right,bottom],[right,top],[left,top]].map(([x,y])=>new T.Vector3(x,y,wallZ)),
    middle:new T.Vector3((left+right)/2,(bottom+top)/2,wallZ),
    planes:Array.from({length:4},()=>new T.Plane())
  }));
  function setEye(position){
    if(eye.equals(position))return;
    eye.copy(position);
    for(const {corners,middle,planes} of views)for(let i=0;i<4;i++){
      const plane=planes[i].setFromCoplanarPoints(eye,corners[i],corners[(i+1)%4]);
      if(plane.distanceToPoint(middle)<0)plane.negate();
    }
  }
  function intersects(center,halfSize){
    if(center.z+halfSize.z>=wallZ||eye.z<=wallZ+.05||!Number.isFinite(eye.z))return true;
    return views.some(({planes})=>planes.every(plane=>{
      const n=plane.normal;
      const extent=Math.abs(n.x)*halfSize.x+Math.abs(n.y)*halfSize.y+Math.abs(n.z)*halfSize.z;
      return plane.distanceToPoint(center)+extent>=0;
    }));
  }
  return {setEye,intersects};
}
