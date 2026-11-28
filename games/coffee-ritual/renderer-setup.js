// Prefer a sharp hardware-rendered scene, including on touch screens. Some
// devices reject multisampled contexts, so retry WebGL before using Canvas.
export function createGameRenderer(T,CanvasRenderer,documentRef=document) {
  for(const antialias of [true,false]){
    const canvas=documentRef.createElement('canvas');
    try {
      const context=canvas.getContext('webgl2',{antialias,alpha:false,powerPreference:'high-performance'});
      if(context)return new T.WebGLRenderer({canvas,context,antialias});
    } catch (_) {
      // A renderer-construction failure also gets the simpler-context retry.
    }
  }
  return new CanvasRenderer(T);
}
