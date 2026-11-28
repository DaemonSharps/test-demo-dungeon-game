// Keep the viewpoint inside the actual room, even on a tall phone display.
// Widening the lens preserves useful framing when a wall limits dolly distance.
const ROOM_BOUNDS={minX:-14.99,maxX:14.99,minY:-6.5,maxY:9,minZ:-20.04,maxZ:10.54};
const finite=(value,fallback)=>Number.isFinite(value)?value:fallback;

export function createCafeCameraController(T,camera,roomBounds=ROOM_BOUNDS) {
  const bounds={...ROOM_BOUNDS,...roomBounds};
  const interior={minX:bounds.minX+.55,maxX:bounds.maxX-.55,
    minY:Math.max(2,bounds.minY+.75),maxY:bounds.maxY-.75,
    minZ:bounds.minZ+.64,maxZ:bounds.maxZ-.64};
  const baseFov=43,maxFov=80,baseTangent=Math.tan(T.MathUtils.degToRad(baseFov/2));
  const clamp=T.MathUtils.clamp;
  return {
    bounds:interior,
    update(orbit,width,height){
      const aspect=Math.max(.05,finite(width,1)/Math.max(1,finite(height,1)));
      const x=clamp(finite(orbit.x,0),-4,4),y=.75,z=-.7;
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
      const fov=clamp(T.MathUtils.radToDeg(2*Math.atan(baseTangent*desiredDistance/distance)),baseFov,maxFov);
      if(camera.aspect!==aspect||Math.abs(camera.fov-fov)>.00001){
        camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix();
      }
      camera.position.set(clamp(x+dx*distance,interior.minX,interior.maxX),
        clamp(y+dy*distance,interior.minY,interior.maxY),clamp(z+dz*distance,interior.minZ,interior.maxZ));
      camera.lookAt(x,y,z);camera.updateMatrixWorld(true);
    }
  };
}
