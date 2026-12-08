// PROTOTYPE - NOT FOR PRODUCTION
// Desktop WebGL2: physical sky, textured terrain, emissive reactor, atmospheric dust,
// contact AO, restrained bloom and depth-masked heat shimmer. Balanced skips postprocessing.
(function () {
  'use strict';
  const T=window.THREE;
  const hash=(x,z)=>{const a=Math.sin(x*127.1+z*311.7)*43758.5453;return a-Math.floor(a);};
  const smooth=x=>x*x*(3-2*x);
  function noise(x,z){const ix=Math.floor(x),iz=Math.floor(z),fx=smooth(x-ix),fz=smooth(z-iz);return T.MathUtils.lerp(T.MathUtils.lerp(hash(ix,iz),hash(ix+1,iz),fx),T.MathUtils.lerp(hash(ix,iz+1),hash(ix+1,iz+1),fx),fz);}
  function fbm(x,z){return noise(x,z)*.56+noise(x*2.03,z*2.03)*.27+noise(x*4.11,z*4.11)*.12+noise(x*8.15,z*8.15)*.05;}
  function repeatMaterial(name,x,y){const m=DustMaterials.get(name).clone();for(const key of ['map','normalMap','roughnessMap'])if(m[key]){m[key]=m[key].clone();m[key].repeat.set(x,y);m[key].needsUpdate=true;}return m;}
  /** Build a consistent sunlight direction and original textured terrain around the arena. */
  function environment(scene,renderer,cheap){
    const sunDirection=new T.Vector3(-.6,.68,.42).normalize();
    const sky=new T.Sky();sky.scale.setScalar(400);sky.userData.animated=true;
    // The physical solar disc exceeds 60,000 HDR units. Bound its radiance before
    // bloom/IBL so a tiny sun cannot wash out the whole combat view.
    sky.material.fragmentShader=sky.material.fragmentShader.replace('gl_FragColor = vec4( texColor, 1.0 );','gl_FragColor = vec4( min(texColor, vec3(3.0)), 1.0 );');
    const uniforms=sky.material.uniforms;
    uniforms.turbidity.value=4.5;uniforms.rayleigh.value=1.35;uniforms.mieCoefficient.value=.004;uniforms.mieDirectionalG.value=.8;uniforms.sunPosition.value.copy(sunDirection);
    scene.add(sky);scene.background=null;scene.fog=new T.FogExp2(0xc5c5b6,.0075);
    const envScene=new T.Scene();envScene.add(sky.clone());
    const pmrem=new T.PMREMGenerator(renderer),target=pmrem.fromScene(envScene,.06,.1,400);
    scene.environment=target.texture;scene.environmentIntensity=.6;pmrem.dispose();
    const hemisphere=new T.HemisphereLight(0xc4e4f0,0x927451,.8);scene.add(hemisphere);
    const sun=new T.DirectionalLight(0xffe6bc,4.1);sun.position.copy(sunDirection).multiplyScalar(55);sun.castShadow=!cheap;
    Object.assign(sun.shadow.camera,{left:-31,right:31,top:29,bottom:-29,near:1,far:110});
    sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.018;sun.shadow.bias=-.00008;sun.shadow.radius=2;scene.add(sun);
    const fill=new T.DirectionalLight(0xb7dfe9,.35);fill.position.set(18,10,-20);scene.add(fill);
    const ground=new T.Mesh(new T.PlaneGeometry(340,340),repeatMaterial('sand',95,95));ground.rotation.x=-Math.PI/2;ground.position.y=-.28;ground.receiveShadow=true;scene.add(ground);
    // One continuous eroded height field, with a flat exclusion zone around the
    // playable platform. Domain-warped ridges avoid repeated cone silhouettes.
    const rockMaterial=repeatMaterial('rock',60,60);rockMaterial.vertexColors=true;
    const terrainGeometry=new T.PlaneGeometry(330,330,240,240);terrainGeometry.rotateX(-Math.PI/2);
    const position=terrainGeometry.attributes.position,colors=[];
    for(let j=0;j<position.count;j++){
      const x=position.getX(j),z=position.getZ(j),distance=Math.hypot(x,z);
      const rise=T.MathUtils.smoothstep(distance,40,100),warp=fbm(x*.018+31,z*.018-17);
      const n=fbm(x*.038+warp*3,z*.035-warp*2);
      const ridges=Math.pow(1-Math.abs(2*fbm(x*.024+7,z*.029+17)-1),3);
      const massif=Math.pow(fbm(x*.013+7,z*.015-8),2.4);
      const detail=fbm(x*.25,z*.25)*1.8+noise(x*.65,z*.65)*.32;
      const y=-.34+rise*(1+massif*34+ridges*7+n*4+detail*.6);
      position.setY(j,y);
      const band=.72+.12*Math.sin(y*.85+n*1.4)+n*.2;
      colors.push(band,band*.97,band*.92);
    }
    terrainGeometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrainGeometry.computeVertexNormals();
    const terrain=new T.Mesh(terrainGeometry,rockMaterial);terrain.receiveShadow=true;scene.add(terrain);
    const planet=new T.Mesh(new T.SphereGeometry(17,64,40),new T.ShaderMaterial({
      uniforms:{sunDirection:{value:sunDirection},lightColor:{value:new T.Color(0xe4cbb1)},darkColor:{value:new T.Color(0x677c86)}},
      vertexShader:'varying vec3 vSurfaceNormal; varying vec3 vSurface; void main(){vSurfaceNormal=normalize(normalMatrix*normal);vSurface=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:`uniform vec3 sunDirection;uniform vec3 lightColor;uniform vec3 darkColor;varying vec3 vSurfaceNormal;varying vec3 vSurface;
      float hash(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
      void main(){float bands=sin(vSurface.y*1.4+sin(vSurface.x*.4)*1.6)*.035+hash(floor(vSurface*18.))*.015;float lambert=clamp(dot(normalize(vSurfaceNormal),normalize(vec3(-.6,.7,1.))),0.,1.);vec3 color=mix(darkColor,lightColor,pow(lambert,.6))*(.92+bands);gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,depthWrite:false
    }));planet.position.set(75,65,-165);scene.add(planet);
    const ring=new T.Mesh(new T.RingGeometry(22,27,128),new T.ShaderMaterial({
      uniforms:{ringColor:{value:new T.Color(0xc6b49b)}},vertexShader:'varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'uniform vec3 ringColor;varying vec2 vUV;void main(){float radius=length(vUV-.5);float bands=.42+.18*sin(radius*620.);gl_FragColor=vec4(ringColor,bands);}',transparent:true,side:T.DoubleSide,depthWrite:false
    }));ring.position.copy(planet.position);ring.rotation.set(1.13,.14,.25);scene.add(ring);
    const dustPositions=[];for(let i=0;i<160;i++)dustPositions.push((hash(i,1)-.5)*47,.3+hash(i,2)*5,(hash(i,3)-.5)*39);
    const dustGeo=new T.BufferGeometry();dustGeo.setAttribute('position',new T.Float32BufferAttribute(dustPositions,3));
    const dustMaterial=new T.ShaderMaterial({uniforms:{timeSeconds:{value:0}},transparent:true,depthWrite:false,
      vertexShader:'uniform float timeSeconds;void main(){vec3 p=position;p.x+=sin(timeSeconds*.17+position.z)*.65;p.y+=sin(timeSeconds*.24+position.x)*.18;vec4 view=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*view;gl_PointSize=clamp(16./max(1.,-view.z),1.,3.);}',
      fragmentShader:'void main(){float edge=1.-smoothstep(.1,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(.91,.83,.66,edge*.18);}'
    });const dust=new T.Points(dustGeo,dustMaterial);dust.frustumCulled=false;scene.add(dust);
    return {sun,target,update(time){dustMaterial.uniforms.timeSeconds.value=time;}};
  }
  /** Animated energy surface in linear HDR, bounded to actual reactor geometry. */
  function energyMaterial(){return new T.ShaderMaterial({
    uniforms:{timeSeconds:{value:0},energyColor:{value:new T.Color(0x43cbb7)}},
    vertexShader:'varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float timeSeconds;uniform vec3 energyColor;varying vec2 vUV;
      void main(){vec2 p=vUV-.5;float r=length(p);float ring=pow(.5+.5*sin(r*85.-timeSeconds*2.),5.);float scan=.5+.5*sin(vUV.y*100.-timeSeconds*.8);float glow=exp(-r*r*7.);vec3 color=energyColor*(.38+ring*1.5+glow*3.5+scan*.08);gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
  });}
  /** High: normal/depth SSAO + depth-aware heat shimmer + bloom + FXAA; balanced: direct PBR. */
  function pipeline(renderer,scene,camera,viewScene,viewCamera,{cheap,tune}){
    let composer,ao,atmosphere,weaponPass,bloom,fxaa,quality=null;
    function build(){
      composer=new T.EffectComposer(renderer);
      const worldPass=new T.RenderPass(scene,camera);composer.addPass(worldPass);
      ao=new T.SSAOPass(scene,camera,innerWidth,innerHeight,12);ao.kernelRadius=.75;ao.minDistance=.002;ao.maxDistance=.075;composer.addPass(ao);
      atmosphere=new T.ShaderPass({
        uniforms:{tDiffuse:{value:null},depthTexture:{value:ao.normalRenderTarget.depthTexture},timeSeconds:{value:0},cameraNear:{value:camera.near},cameraFar:{value:camera.far},heatStrength:{value:.00045}},
        vertexShader:'varying vec2 vUV;void main(){vUV=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`uniform sampler2D tDiffuse;uniform sampler2D depthTexture;uniform float timeSeconds;uniform float cameraNear;uniform float cameraFar;uniform float heatStrength;varying vec2 vUV;
        void main(){float z=texture2D(depthTexture,vUV).x;float distance=(2.*cameraNear)/(cameraFar+cameraNear-(z*2.-1.)*(cameraFar-cameraNear));float distant=smoothstep(.12,.45,distance);vec2 uv=vUV;uv.x+=sin(vUV.y*180.+timeSeconds*.7)*cos(vUV.y*41.-timeSeconds*.31)*heatStrength*distant;vec3 color=texture2D(tDiffuse,uv).rgb;gl_FragColor=vec4(color,1.);}`
      });composer.addPass(atmosphere);
      weaponPass=new T.RenderPass(viewScene,viewCamera);weaponPass.clear=false;weaponPass.clearDepth=true;composer.addPass(weaponPass);
      bloom=new T.UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.12,.3,1.8);composer.addPass(bloom);
      const output=new T.OutputPass();composer.addPass(output);
      fxaa=new T.ShaderPass(T.FXAAShader);composer.addPass(fxaa);
      resize();
    }
    function dispose(){
      if(!composer)return;
      for(const pass of composer.passes)pass.dispose?.();
      composer.dispose();composer=ao=atmosphere=weaponPass=bloom=fxaa=null;
    }
    function resize(){
      if(!composer)return;
      composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(innerWidth,innerHeight);
      const ratio=renderer.getPixelRatio();ao.setSize(Math.max(1,Math.round(innerWidth*ratio*.65)),Math.max(1,Math.round(innerHeight*ratio*.65)));
      fxaa.material.uniforms.resolution.value.set(1/(innerWidth*ratio),1/(innerHeight*ratio));
    }
    return {
      get quality(){return quality;},
      setQuality(value){
        const next=cheap||value!=='high'?'balanced':'high';
        if(next===quality)return;
        quality=next;
        if(quality==='balanced')dispose();
        // A selected lower quality actually releases postprocess GPU buffers and
        // uses a quarter-size shadow map. Materials/geometry stay identical.
        const size=quality==='high'?2048:1024;
        scene.traverse(object=>{if(object.isDirectionalLight&&object.castShadow){
          if(object.shadow.mapSize.x!==size){object.shadow.map?.dispose();object.shadow.map=null;object.shadow.mapSize.set(size,size);object.shadow.needsUpdate=true;}
        }});
      },resize,
      render({time,weapon}){
        renderer.info.reset();
        if(quality==='high'){
          if(!composer)build();
          atmosphere.uniforms.timeSeconds.value=time;
          atmosphere.uniforms.heatStrength.value=tune.heat_shimmer??.00045;
          bloom.strength=tune.bloom_strength??.12;
          ao.ssaoMaterial.uniforms.cameraProjectionMatrix.value.copy(camera.projectionMatrix);
          ao.ssaoMaterial.uniforms.cameraInverseProjectionMatrix.value.copy(camera.projectionMatrixInverse);
          weaponPass.enabled=weapon;composer.render(1/60);
        }else{
          renderer.setRenderTarget(null);renderer.clear();renderer.render(scene,camera);
          if(weapon){renderer.clearDepth();renderer.render(viewScene,viewCamera);}
        }
      },dispose
    };
  }
  window.DustVisuals={environment,pipeline,energyMaterial};
})();
