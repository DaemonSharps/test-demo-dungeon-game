import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameRenderer} from '../games/coffee-ritual/renderer-setup.js';

function environment({contexts=[{}],constructorErrors=[]}={}) {
  const canvases=[],contextRequests=[],constructed=[];
  let fallbackCount=0;
  const documentRef={createElement(tag){
    assert.equal(tag,'canvas');
    const index=canvases.length,canvas={index,getContext(type,options){
      contextRequests.push({canvas,type,options});
      const result=contexts[index];
      if(result instanceof Error)throw result;
      return result??null;
    }};
    canvases.push(canvas);return canvas;
  }};
  class WebGLRenderer {
    constructor(options){
      constructed.push(options);
      const error=constructorErrors[constructed.length-1];if(error)throw error;
      this.domElement=options.canvas;this.options=options;this.isWebGLRenderer=true;
    }
  }
  const T={WebGLRenderer};
  class CanvasRenderer {
    constructor(three){assert.equal(three,T);fallbackCount++;this.isCanvasRenderer=true;}
  }
  return {T,CanvasRenderer,documentRef,canvases,contextRequests,constructed,get fallbackCount(){return fallbackCount;}};
}

test('HDR WebGL uses a plain context because the scene supplies antialiasing',()=>{
  const context={getExtension:name=>name==='EXT_color_buffer_float'?{}:null};
  const e=environment({contexts:[context]});
  const renderer=createGameRenderer(e.T,e.CanvasRenderer,e.documentRef);
  assert.equal(renderer.isWebGLRenderer,true);
  assert.equal(e.fallbackCount,0);
  assert.equal(e.canvases.length,1);
  assert.equal(e.contextRequests[0].type,'webgl2');
  assert.deepEqual(e.contextRequests[0].options,{antialias:false,alpha:false,powerPreference:'high-performance'});
  assert.equal(renderer.options.context,context);
  assert.equal(renderer.options.canvas,e.canvases[0]);
});

test('without HDR, direct rendering prefers antialiasing and releases the unused context',()=>{
  let releases=0;
  const plain={getExtension:name=>name==='WEBGL_lose_context'?{loseContext(){releases++;}}:null};
  const smooth={id:'smooth'},e=environment({contexts:[plain,smooth]});
  const renderer=createGameRenderer(e.T,e.CanvasRenderer,e.documentRef);
  assert.equal(renderer.isWebGLRenderer,true);
  assert.deepEqual(e.contextRequests.map(request=>request.options.antialias),[false,true]);
  assert.notEqual(e.canvases[0],e.canvases[1]);
  assert.equal(renderer.options.context,smooth);
  assert.equal(renderer.options.antialias,true);
  assert.equal(releases,1);
});

test('context and renderer failures do not prevent the other viable WebGL configuration',()=>{
  for(const settings of [
    {contexts:[new Error('plain rejected'),{id:'smooth'}],index:1},
    {contexts:[{id:'plain'},new Error('smooth rejected')],index:0},
    {contexts:[{id:'plain'},{id:'smooth'}],constructorErrors:[new Error('renderer init failed')],index:0},
    {contexts:[{getExtension:()=>({})},{id:'smooth'}],constructorErrors:[new Error('HDR renderer failed')],index:1}
  ]){
    const e=environment(settings),renderer=createGameRenderer(e.T,e.CanvasRenderer,e.documentRef);
    assert.equal(renderer.isWebGLRenderer,true);
    assert.equal(renderer.domElement,e.canvases[settings.index]);
    assert.equal(renderer.options.antialias,settings.index===1);
    assert.equal(e.fallbackCount,0);
  }
});

test('Canvas is used once only after neither WebGL configuration works',()=>{
  for(const settings of [
    {contexts:[null,null]},
    {contexts:[new Error('plain rejected'),new Error('smooth rejected')]},
    {contexts:[{id:'plain'},{id:'smooth'}],constructorErrors:[new Error('failed'),new Error('failed')]}
  ]){
    const e=environment(settings),renderer=createGameRenderer(e.T,e.CanvasRenderer,e.documentRef);
    assert.equal(renderer.isCanvasRenderer,true);
    assert.equal(e.fallbackCount,1);
    assert.equal(e.canvases.length,2);
    assert.deepEqual(e.contextRequests.map(request=>request.options.antialias),[false,true]);
  }
});
