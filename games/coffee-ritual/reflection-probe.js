// Capture a small room proxy for rays outside the frame. The lit gameplay
// geometry is resolved by screen-space reflections, without rendering it six
// more times when the player switches quality or enters the shop.
export function captureRoomProbe(T,renderer,origin,{room,floor,lights}){
  const scene=new T.Scene(),anchor=new T.Vector3(...origin);
  function add(geometry,position,color,gain,side){
    const material=new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(gain),side});
    const mesh=new T.Mesh(geometry,material);
    mesh.position.fromArray(position).sub(anchor);
    scene.add(mesh);
    return mesh;
  }
  add(new T.BoxGeometry(...room.size),room.position,room.color,1,T.BackSide);
  const ground=add(new T.PlaneGeometry(...floor.size),floor.position,floor.color,1,T.DoubleSide);
  ground.rotation.x=-Math.PI/2;
  for(const {size,position,gain,color} of lights){
    add(new T.PlaneGeometry(...size),position,color,gain,T.DoubleSide).lookAt(0,0,0);
  }
  const pmrem=new T.PMREMGenerator(renderer);
  try{
    return pmrem.fromScene(scene,.038,.04,85);
  }finally{
    for(const mesh of scene.children){mesh.geometry.dispose();mesh.material.dispose();}
    pmrem.dispose();
  }
}
