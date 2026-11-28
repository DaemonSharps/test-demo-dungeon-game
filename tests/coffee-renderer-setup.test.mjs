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

test('WebGL starts with antialiasing, uses the obtained context, and avoids an unnecessary fallback',()=>{
  const context={id:'antialiased'},e=environment({contexts:[context]});
  const renderer=createGameRenderer(e.T,e.CanvasRenderer,e.documentRef);
  assert.equal(renderer.isWebGLRenderer,true);assert.equal(e.fallbackCount,0);
  assert.equal(e.canvases.length,1);assert.equal(e.contextRequests.length,1);
  assert.equal(e.contextRequests[0].type,'webgl2');assert.equal(e.contextRequests[0].options.antialias,true);
  assert.equal(e.contextRequests[0].options.alpha,false);
  assert.equal(renderer.options.antialias,true);assert.equal(renderer.options.context,context);
  assert.equal(renderer.options.canvas,e.canvases[0]);
});

test('an unavailable antialiased context retries plain WebGL on a fresh canvas before Canvas',()=>{
  const context={id:'plain'},e=environment({contexts:[null,context]});
  const renderer=createGameRenderer(e.T,e.CanvasRenderer,e.documentRef);
  assert.equal(renderer.isWebGLRenderer,true);assert.equal(e.fallbackCount,0);
  assert.equal(e.canvases.length,2);assert.notEqual(e.canvases[0],e.canvases[1]);
  assert.deepEqual(e.contextRequests.map(r=>r.options.antialias),[true,false]);
  assert.equal(renderer.options.antialias,false);assert.equal(renderer.options.context,context);
  assert.equal(renderer.options.canvas,e.canvases[1]);
});

test('context acquisition and WebGL constructor exceptions do not prevent the next viable renderer',()=>{
  for(const settings of [
    {contexts:[new Error('context rejected'),{id:'plain'}]},
    {contexts:[{id:'aa'},{id:'plain'}],constructorErrors:[new Error('renderer init failed')]}
  ]){
    const e=environment(settings),renderer=createGameRenderer(e.T,e.CanvasRenderer,e.documentRef);
    assert.equal(renderer.isWebGLRenderer,true);assert.equal(renderer.domElement,e.canvases[1]);
    assert.equal(renderer.options.antialias,false);assert.equal(e.fallbackCount,0);
  }
});

test('Canvas is used once after both WebGL attempts fail, including constructor failures',()=>{
  for(const settings of [
    {contexts:[null,null]},
    {contexts:[new Error('first rejected'),new Error('second rejected')]},
    {contexts:[{id:'aa'},{id:'plain'}],constructorErrors:[new Error('aa failed'),new Error('plain failed')]}
  ]){
    const e=environment(settings),renderer=createGameRenderer(e.T,e.CanvasRenderer,e.documentRef);
    assert.equal(renderer.isCanvasRenderer,true);assert.equal(e.fallbackCount,1);
    assert.equal(e.canvases.length,2);assert.equal(e.contextRequests.length,2);
    assert.deepEqual(e.contextRequests.map(r=>r.options.antialias),[true,false]);
  }
});
