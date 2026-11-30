// HDR scenes already apply FXAA after lighting. A multisampled default
// framebuffer would resolve the same fullscreen triangle several times.
export function createGameRenderer(T,CanvasRenderer,documentRef=document) {
  function acquire(antialias){
    const canvas=documentRef.createElement('canvas');
    try {
      const context=canvas.getContext('webgl2',{antialias,alpha:false,powerPreference:'high-performance'});
      if(context)return {canvas,context,antialias};
    } catch (_) { /* Try the other WebGL configuration. */ }
    return null;
  }
  function construct(options){
    if(!options)return null;
    try{return new T.WebGLRenderer(options);}
    catch(_){return null;}
  }
  const plain=acquire(false);
  function extension(name){
    try{return plain?.context.getExtension?.(name);}
    catch(_){return null;}
  }
  if(extension('EXT_color_buffer_float')||extension('EXT_color_buffer_half_float')){
    return construct(plain)??construct(acquire(true))??new CanvasRenderer(T);
  }
  const smooth=construct(acquire(true));
  if(smooth){
    extension('WEBGL_lose_context')?.loseContext?.();
    return smooth;
  }
  return construct(plain)??new CanvasRenderer(T);
}
