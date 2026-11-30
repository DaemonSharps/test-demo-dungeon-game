// In Ultra, estimate how far blockers sit from their receiver. A narrow
// contact shadow stretches into a penumbra on a distant wall or floor.
export function softShadowChunk(chunk){
  const definitions = `
    const mat2 cafeGoldenRotation = mat2(-0.737369,0.675491,-0.675491,-0.737369);

    float cafeSoftShadow(sampler2D depths, vec2 texels, vec3 coord, float sourceSize) {
      vec2 uv = coord.xy;
      vec2 texelSize = 1.0 / texels;
      float rotation = 6.283185 * fract(52.9829189 * fract(dot(floor(uv * texels),
        vec2(0.06711056,0.00583715))));
      vec2 direction = vec2(cos(rotation),sin(rotation)), sampleDir = direction;
      // Blocker depths and receiver depth in the same shadow projection.
      float blocker = 0.0;
      float count = 0.0;
      for (int i = 0; i < 7; i++) {
        vec2 offset = sampleDir * (sqrt((float(i) + 0.5) / 7.0) * sourceSize) * texelSize;
        sampleDir = cafeGoldenRotation * sampleDir;
        float depth = unpackRGBAToDepth(textureLod(depths,uv + offset,0.0));
        if (depth < coord.z) { blocker += depth; count += 1.0; }
      }
      float center = texture2DCompare(depths,uv,coord.z);
      if (count == 0.0 && center == 1.0) return 1.0;
      if (count == 7.0 && center == 0.0) return 0.0;
      float separation = max(0.0,coord.z - blocker / max(count,1.0));
      float radius = clamp(sourceSize * separation * 30.0,1.6,sourceSize);
      float visible = 0.0;
      sampleDir = direction;
      for (int i = 0; i < 15; i++) {
        vec2 offset = sampleDir * (sqrt((float(i) + 0.5) / 15.0) * radius) * texelSize;
        sampleDir = cafeGoldenRotation * sampleDir;
        visible += step(coord.z,unpackRGBAToDepth(textureLod(depths,uv + offset,0.0)));
      }
      return (visible + center) / 16.0;
    }
  `;
  return chunk.replace('float getShadow(',definitions + '\nfloat getShadow(')
    .replace('#if defined( SHADOWMAP_TYPE_PCF )',`#if defined( SHADOWMAP_TYPE_PCF_SOFT )
      shadow = cafeSoftShadow(shadowMap,shadowMapSize,shadowCoord.xyz,shadowRadius);
    #elif defined( SHADOWMAP_TYPE_PCF )`);
}
