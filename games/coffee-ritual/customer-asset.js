// The supplied character pack is a self-contained glTF 2.0 binary.
const COMPONENTS = {SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const TYPES = {5123:Uint16Array,5126:Float32Array};

export function readCustomerAsset(buffer) {
  const data = new DataView(buffer);
  if (data.getUint32(0,true)!==0x46546c67 || data.getUint32(4,true)!==2 || data.getUint32(8,true)!==buffer.byteLength) {
    throw new Error('Invalid character GLB header');
  }
  const jsonLength = data.getUint32(12,true);
  const binStart = 28+jsonLength;
  const binLength = data.getUint32(binStart-8,true);
  if (data.getUint32(16,true)!==0x4e4f534a || data.getUint32(binStart-4,true)!==0x004e4942 ||
    binStart+binLength!==buffer.byteLength) {
    throw new Error('Invalid character GLB chunks');
  }
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,jsonLength)));
  if (gltf.buffers.length!==1 || gltf.buffers[0].uri || gltf.extensionsRequired?.length) {
    throw new Error('Character GLB must use one embedded buffer');
  }
  function bufferView(index) {
    const view = gltf.bufferViews[index];
    const offset = view.byteOffset ?? 0;
    if (view.buffer!==0 || offset<0 || view.byteLength<0 || offset+view.byteLength>binLength) {
      throw new Error('Invalid character GLB buffer view');
    }
    return {start:binStart+offset,length:view.byteLength,stride:view.byteStride};
  }
  function readAccessor(index,format,type) {
    const accessor = gltf.accessors[index];
    if (accessor.type!==format || accessor.componentType!==type || accessor.sparse || accessor.normalized ||
      !Number.isInteger(accessor.count) || accessor.count<=0) {
      throw new Error('Unsupported character GLB accessor');
    }
    const {start,length,stride} = bufferView(accessor.bufferView);
    const ArrayType = TYPES[type], size = COMPONENTS[format];
    const width = size*ArrayType.BYTES_PER_ELEMENT, step = stride ?? width, offset = accessor.byteOffset ?? 0;
    if (offset<0 || step<width || offset+(accessor.count-1)*step+width>length) {
      throw new Error('Character GLB accessor exceeds its buffer view');
    }
    const values = new ArrayType(accessor.count*size);
    for (let i=0;i<accessor.count;i++) {
      values.set(new ArrayType(buffer,start+offset+i*step,size),i*size);
    }
    return values;
  }
  const parents = new Map();
  for (const [index,node] of gltf.nodes.entries()) {
    for (const child of node.children ?? []) parents.set(child,index);
  }
  const models = gltf.nodes.filter(node=>node.mesh!==undefined).map(node=>{
    const skin = gltf.skins[node.skin];
    const {primitives} = gltf.meshes[node.mesh];
    const [primitive] = primitives;
    if (primitives.length!==1 || primitive.mode!==5) throw new Error('Expected one triangle strip per character');
    const {attributes} = primitive;
    const strip = readAccessor(primitive.indices,'SCALAR',5123);
    const triangles = [];
    for (let i=2;i<strip.length;i++) {
      const a = strip[i-2], b = strip[i-1], c = strip[i];
      if (a===b || b===c || a===c) continue;
      if (i%2===0) triangles.push(a,b,c);
      else triangles.push(b,a,c);
    }
    const joints = skin.joints.map(index=>({
      name:gltf.nodes[index].name.replace(/_\d+$/,''),
      parent:skin.joints.indexOf(parents.get(index))
    }));
    return {
      positions:readAccessor(attributes.POSITION,'VEC3',5126),
      normals:readAccessor(attributes.NORMAL,'VEC3',5126),
      uv:readAccessor(attributes.TEXCOORD_0,'VEC2',5126),
      skinIndex:readAccessor(attributes.JOINTS_0,'VEC4',5123),
      skinWeight:readAccessor(attributes.WEIGHTS_0,'VEC4',5126),
      inverses:readAccessor(skin.inverseBindMatrices,'MAT4',5126),
      indices:new Uint16Array(triangles),joints,
      image:gltf.textures[gltf.materials[primitive.material].pbrMetallicRoughness.baseColorTexture.index].source
    };
  });
  const images = gltf.images.map(image=>{
    if (image.mimeType!=='image/webp') throw new Error('Expected an embedded WebP character texture');
    const {start,length} = bufferView(image.bufferView);
    return new Blob([new Uint8Array(buffer,start,length)],{type:image.mimeType});
  });
  return {models,images};
}

export async function loadCustomerAsset() {
  const response = await fetch(new URL('./assets/characters.glb',import.meta.url));
  if (!response.ok) throw new Error(`Could not load characters.glb (HTTP ${response.status})`);
  const {models,images} = readCustomerAsset(await response.arrayBuffer());
  const decoded = await Promise.all(images.map(async blob=>{
    const url = URL.createObjectURL(blob);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      return image;
    } finally {
      URL.revokeObjectURL(url);
    }
  }));
  return {models,images:decoded};
}
