import * as T from './assets/three.module.min.js';
import {CanvasRenderer} from './canvas-renderer.js?v=20261201-frame-budget';
import {createGameRenderer} from './renderer-setup.js?v=20261130-perf';
import {createSceneAntialiasing} from './antialiasing.js?v=20261202-ultra-aa';
import {readQuality} from './quality-settings.js?v=20261214-cache-fix';
import {CoffeeAudio} from './audio.js?v=20261130-recipes-hud';
import {CafeState} from './cafe-state.js?v=20261212-drink-prices';
import {DRINKS} from './recipes.js?v=20261212-drink-prices';
import {createCafeSurfaceMaterials} from './surface-materials.js?v=20261202-ultra-aa';
import {qualityProfile,createRenderBudget,batchStaticMeshes,sortOpaqueInteriorFirst} from './render-quality.js?v=20261202-ultra-aa';


const host=document.getElementById('scene'),statusText=document.getElementById('status-text');
const taskHud=document.getElementById('cafe-task'),taskTitle=document.getElementById('cafe-task-title'),taskDetail=document.getElementById('cafe-task-detail');
const focusOutline=document.getElementById('cafe-focus');
const menuBack=document.getElementById('cafe-menu-back'),menuDescription=document.getElementById('cafe-menu-description');
const pauseToggle=document.getElementById('pause-toggle'),pausePanel=document.getElementById('shift-pause'),resumeButton=document.getElementById('resume-shift');
const controlsGuide=document.getElementById('controls-guide');
const orderExerciseStatus=document.getElementById('order-exercise-status');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let menuInspecting=false,menuBlend=0,shiftPaused=false;
let exerciseFocused=false,exerciseBlend=0,firstPatienceAt=null;
let career,onCareerChange=()=>{},onFpsChange=()=>{};
export function connectMenu({career:currentCareer,onCareerChange:render=()=>{},onFpsChange:fps=()=>{}}){
  career=currentCareer;onCareerChange=render;onFpsChange=fps;
}
export function setSettingsOpen(open){if(open)setCafeFocus(null);shop?.setSettingsOpen(open);}
const game=new CafeState({consume:(resource,amount)=>career.consume(resource,amount)}),audio=new CoffeeAudio();
const renderer=createGameRenderer(T,CanvasRenderer);
renderer.setOpaqueSort?.(sortOpaqueInteriorFirst);
const canvas=!!renderer.isCanvasRenderer;
renderer.shadowMap.enabled=!canvas;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
const hdr=!canvas&&(renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float'));
let profile=qualityProfile({quality:readQuality(),pixelRatio:devicePixelRatio,canvas});
const renderBudget=createRenderBudget(renderer,profile);
const antialiasing=createSceneAntialiasing(T,renderer,profile);
const loadingManager=new T.LoadingManager();
let texturesReady=Promise.resolve(),finishTextures;
loadingManager.onStart=()=>{texturesReady=new Promise(resolve=>{finishTextures=resolve;});};
loadingManager.onLoad=()=>finishTextures();
const surfaces=createCafeSurfaceMaterials(T,{quality:profile.quality,canvas,loadingManager});

let shop=null,scene=null,camera,models,cafe,cameraController,facadeView,visitors,street,lighting,atmosphere,savedDraws;
let homes,mount,mountTarget,freshCupSpot,steamDock,steamTip,activeCup,liquid,cupFoam,cupTemplate,cremaMap,movable;
let grainPositions,grainGeometry,grains,streams,steamPositions,steamGeometry,steam;
let frotherPositions,frotherGeometry,frotherSteam,milkStream,waterStream,targetRing;
let milkPouring=false,waterPouring=false,lastRejection='';
const v=()=>new T.Vector3(),world=o=>o.getWorldPosition(v());
function setWorld(o,p){o.position.copy(o.parent?o.parent.worldToLocal(p.clone()):p);}

async function prepareCafe(createCafeLocation){
  if(scene)return;
  ({scene,camera,models,cafe,cameraController,facadeView,visitors,street,lighting,atmosphere,savedDraws,
    homes,mount,mountTarget,freshCupSpot,steamDock,steamTip,activeCup,liquid,cupFoam,cupTemplate,cremaMap,movable,
    grainPositions,grainGeometry,grains,streams,steamPositions,steamGeometry,steam,
    frotherPositions,frotherGeometry,frotherSteam,milkStream,waterStream}=await createCafeLocation(T,{
      renderer,profile,onLeave:visitorLeft,reduced,loadingManager
    }));
  targetRing=new T.Mesh(new T.TorusGeometry(.48,.022,8,40),new T.MeshBasicMaterial({color:0xffe6bc,transparent:true,opacity:.72,depthTest:false}));
  targetRing.rotation.x=-Math.PI/2;targetRing.visible=false;targetRing.renderOrder=200;scene.add(targetRing);
  if(menuDescription)menuDescription.textContent=cafe.menuText;
  cameraUpdate();
}

let width=1,height=1,elapsed=0,previousTime=performance.now(),hintUntil=0,drag=null,ready=true;
const initialNarrow=host.clientWidth<750;
const orbit={yaw:.10,pitch:.39,zoom:initialNarrow?1.5:1,x:initialNarrow?-.8:0,targetYaw:.10,targetPitch:.39,targetZoom:initialNarrow?1.5:1,targetX:initialNarrow?-.8:0};
function resize(){
  const rect=host.getBoundingClientRect();width=Math.max(1,rect.width);height=Math.max(1,rect.height);
  setCafeFocus(null);
  if(career?.active||shop?.active)renderBudget.resize(width,height);
  if(camera){camera.aspect=width/height;camera.updateProjectionMatrix();}
  shop?.resize(width,height);
  if(shiftPaused)scheduleFrame();
}

export function applyQuality(level,location=shop?.active?'shop':'cafe'){
  profile=qualityProfile({quality:level,pixelRatio:devicePixelRatio,canvas});
  antialiasing.setQuality(profile.quality);renderBudget.setProfile(profile);
  const inShop=location==='shop';
  renderer.shadowMap.enabled=!canvas&&(inShop?profile.quality==='ultra':profile.shadowSize>0);
  const worldScene=inShop?shop.scene:scene;
  surfaces.setQuality(profile.quality);
  if(inShop){
    shop.setQuality(profile.quality,renderer,hdr);
    renderer.toneMappingExposure=1.05;
  }else{
    street.setQuality(profile.quality);cafe.setQuality(profile.quality);
    lighting.setQuality(profile);
    atmosphere.root.visible=profile.quality!=='low';
  }
  surfaces.apply(worldScene);
  const maxAnisotropy=renderer.capabilities?.getMaxAnisotropy?.()??1;
  const anisotropy=(profile.quality==='ultra'||profile.quality==='high')?8:profile.quality==='medium'?4:1;
  const textures=new Set();
  worldScene.traverse(object=>{
    for(const material of Array.isArray(object.material)?object.material:[object.material]){
      for(const map of [material?.map,material?.roughnessMap,material?.normalMap,material?.bumpMap]){
        if(!map?.image||textures.has(map))continue;
        textures.add(map);
        const samples=Math.min(maxAnisotropy,Math.max(anisotropy,map.userData.minimumAnisotropy??1));
        if(map.anisotropy!==samples){map.anisotropy=samples;map.needsUpdate=true;}
      }
    }
  });
  host.setAttribute('data-renderer',canvas?'canvas':'webgl2');
  host.setAttribute('data-quality',profile.quality);
  host.setAttribute('data-antialias',String(!!renderer.getContextAttributes?.()?.antialias));
  host.setAttribute('data-antialias-mode',antialiasing.mode);
  host.setAttribute('data-reflections',antialiasing.reflections?'screen-space':canvas?'canvas':'environment');
  host.setAttribute('data-aa-samples',String(antialiasing.samples));
  host.setAttribute('data-shadow-size',canvas?'0':String(inShop?(profile.quality==='ultra'?1024:0):profile.shadowSize));
  host.setAttribute('data-batched-draws',String(inShop?shop.savedDraws??0:savedDraws));
  host.setAttribute('data-surface-resolution',String(surfaces.stats.resolution));
  host.setAttribute('data-render-pixels',`${renderer.domElement.width}x${renderer.domElement.height}`);
  host.setAttribute('data-pixel-ratio',renderBudget.pixelRatio.toFixed(2));
  const description=document.getElementById('ultra-description');
  if(canvas&&description)description.textContent='Детальные поверхности · отражения требуют WebGL';
  resetRenderReport(performance.now());
  if(shiftPaused)scheduleFrame();
}
function cameraUpdate(){
  if(!shiftPaused&&!menuInspecting&&menuBlend===0){
    orbit.yaw=T.MathUtils.lerp(orbit.yaw,orbit.targetYaw,.10);orbit.pitch=T.MathUtils.lerp(orbit.pitch,orbit.targetPitch,.10);
    orbit.zoom=T.MathUtils.lerp(orbit.zoom,orbit.targetZoom,.12);orbit.x=T.MathUtils.lerp(orbit.x,orbit.targetX,.10);
  }
  cameraController.update(orbit,width,height,menuBlend*menuBlend*(3-2*menuBlend),
    exerciseBlend*exerciseBlend*(3-2*exerciseBlend));
}
function cameraHome(){const wideUltra=profile.quality==='ultra'&&width/height>1.55;
  orbit.focusY=wideUltra?1.16:.75;
  orbit.targetYaw=wideUltra?.035:.10;orbit.targetPitch=wideUltra?.34:.39;orbit.targetZoom=width<750?1.5:wideUltra?1.22:1;orbit.targetX=width<750?-.8:0;}
const raycaster=new T.Raycaster(),pointer=new T.Vector2(),dragPlane=new T.Plane(),cameraDirection=v();
function ray(x,y){pointer.set(x/width*2-1,-y/height*2+1);raycaster.setFromCamera(pointer,camera);return raycaster.ray;}
function screen(p){const a=p.clone().project(camera);return {x:(a.x*.5+.5)*width,y:(-.5*a.y+.5)*height,z:a.z};}
function nearPointer(x,y,p,pixels=48){const q=screen(p);return q.z<1&&q.x>=0&&q.x<=width&&q.y>=0&&q.y<=height&&Math.hypot(q.x-x,q.y-y)<pixels;}
function distanceXZ(a,b){return Math.hypot(a.x-b.x,a.z-b.z);}
function doseDocked(){return distanceXZ(world(models.doseCup),homes.dose)<.50&&Math.abs(world(models.doseCup).y-homes.dose.y)<.24&&drag?.kind!=='dose';}
function cupDocked(){return !!activeCup&&!game.cupClaimed&&distanceXZ(world(activeCup),homes.cup)<.42&&Math.abs(world(activeCup).y-homes.cup.y)<.25&&drag?.kind!=='cup';}
function pitcherDocked(){const p=world(models.milkPitcher);return distanceXZ(p,steamDock)<.28&&Math.abs(p.y-steamDock.y)<.18&&drag?.kind!=='pitcher'&&!milkPouring;}
function pitcherAtRefill(){const p=world(models.milkPitcher);return !milkPouring&&drag?.kind!=='pitcher'&&(distanceXZ(p,homes.pitcher)<.55||distanceXZ(p,world(models.milkBottle))<.75);}
const machineModes={steam:{angle:.9,label:'Пар'},heat:{angle:0,label:'Нагрев'},brew:{angle:-.9,label:'Пролив кофе'}};
function modeFromAngle(angle){return angle>.45?'steam':angle<-.45?'brew':'heat';}
function modeAtPointer(x){const center=screen(world(models.knob)),edge=screen(models.knob.localToWorld(new T.Vector3(.34,0,0)));const threshold=Math.max(5,Math.abs(edge.x-center.x)*.27);return x<center.x-threshold?'steam':x>center.x+threshold?'brew':'heat';}
function recipeNote(recipe){return recipe?.id==='cappuccino'?'Эспрессо + вспененное молоко':recipe?.id==='americano'?'Эспрессо + вода из чайника':'Эспрессо из кофемашины';}
function selectMachineMode(mode,announce=true){
  if(!machineModes[mode])return false;
  if(milkPouring){milkPouring=false;setWorld(models.milkPitcher,homes.pitcher);models.milkPitcher.rotation.set(0,0,0);}
  if(waterPouring){waterPouring=false;setWorld(models.waterKettle,homes.water);models.waterKettle.rotation.set(0,0,0);}
  const result=game.setMode(mode,{cupDocked:cupDocked(),pitcherDocked:pitcherDocked()});
  if(announce){audio.click();if(!result.ok)say(result.message);else say(mode==='heat'?'Подача остановлена':mode==='brew'?'Пролив эспрессо':'Пар для молока','',2.5);}
  return result.ok;
}
function cupNextStep(){
  if(game.needsWater||game.cupRecipe==='espresso'&&visitors.order?.id==='americano')return 'Долей воду из чайника в этот эспрессо';
  if(game.needsMilk||game.cupRecipe==='espresso'&&visitors.order?.id==='cappuccino')return 'Вспень молоко и добавь его в этот эспрессо';
  return 'Эту чашку можно опорожнить в коробочку «Сброс кофе»';
}
function updateTask(main,sub=''){
  if(taskTitle)taskTitle.textContent=main;
  if(taskDetail){taskDetail.textContent=sub;taskDetail.hidden=!sub;}
  if(!menuInspecting)statusText.textContent=sub?main+'. '+sub:main;
}
function say(main,sub='',seconds=4){hintUntil=elapsed+seconds;lastInstruction='';updateTask(main,sub);}
let lastInstruction='',lastMode='',lastOrder='';
function guide(){
  if(!career.active||exerciseFocused)return;
  if(elapsed<hintUntil)return;
  let main,sub='';
  const wantsWater=game.needsWater||game.cupRecipe==='espresso'&&visitors.order?.id==='americano';
  const wantsMilk=game.needsMilk||game.cupRecipe==='espresso'&&visitors.order?.id==='cappuccino';
  if(game.cupClaimed){main='Заказ оплачен';sub='Новая чашка уже ждёт на стойке';}
  else if(milkPouring){main='Молоко соединяется с кофе';sub='Питчер вернётся на место, когда порция будет готова';}
  else if(waterPouring){main='Добавляем воду к эспрессо';sub='Чайник вернётся на место, когда американо будет готов';}
  else if(game.steaming)main='Молоко превращается в пену';
  else if(game.brewing)main='Кофемашина наливает эспрессо';
  else if(game.coffeeReady&&wantsWater)main='Долей воду для американо';
  else if(game.coffeeReady&&wantsMilk&&game.foamReady)main='Добавь вспененное молоко';
  else if(game.coffeeReady&&wantsMilk&&game.pitcherMilk<.01)main='Наполни питчер молоком';
  else if(game.coffeeReady&&wantsMilk&&!pitcherDocked())main='Поставь питчер под паровую трубку';
  else if(game.coffeeReady&&wantsMilk)main='Вспень молоко';
  else if(game.canServe&&visitors.order&&!game.matchesOrder(visitors.order.id)){main=`Гость ждёт ${visitors.order.label.toLowerCase()}`;sub=`В чашке ${game.recipe.label.toLowerCase()}. ${cupNextStep()}`;}
  else if(game.canServe){main=`${game.recipe.label} готов`;sub='Поднос «Выдача» справа';}
  else if(game.spent){main=game.mounted?'Сними рожок':'Освободи рожок';sub=game.mounted?'':'Ёмкость «Сброс кофе»';}
  else if(!game.power)main='Включи кофемашину';
  else if(game.heat<1){main='Кофемашина нагревается';sub='Можно смолоть зёрна';}
  else if(game.grinding)main='Кофемолка работает';
  else if(game.mounted&&!game.locked)main='Закрепи рожок';
  else if(game.mounted&&game.locked&&!cupDocked())main='Поставь чашку под рожок';
  else if(game.mounted&&game.locked)main=game.cupFill>.005?'Продолжи кофейный пролив':'Налей эспрессо';
  else if(game.tamped>=.86&&game.basket>=.28)main='Вставь рожок в кофемашину';
  else if(game.basket>=.28)main='Утрамбуй кофе';
  else if(game.dose>.08)main='Пересыпь помол в рожок';
  else if(!doseDocked())main='Верни чашу на кофемолку';
  else main='Включи кофемолку';
  const key=main+'|'+sub;if(key!==lastInstruction){lastInstruction=key;updateTask(main,sub);}
}
function wakeAudio(){if(audio.enabled)audio.unlock();}
let soundRequest=0;
async function toggleSound(){
  const request=++soundRequest;
  if(audio.enabled){
    audio.setEnabled(false);cafe.setSound(false);
    say('Звук выключен','',3);
    return;
  }
  audio.setEnabled(true);
  const enabled=await audio.unlock();
  if(request!==soundRequest)return;
  audio.setEnabled(enabled);cafe.setSound(enabled);
  if(!career.active||document.hidden||shiftPaused)return;
  if(enabled){
    audio.radioOn();
    say('Звук включён','Будут слышны кофемашина, кофемолка и действия с предметами',3);
  }else say('Звук не включился','',3);
}
function setMenuInspection(open,reset=false){
  if(menuInspecting===open&&!reset)return;
  menuInspecting=open;
  setCafeFocus(null);
  if(reset||reduced)menuBlend=open?1:0;
  host.setAttribute('data-menu-inspecting',String(open));
  if(menuDescription)menuDescription.hidden=!open;
  if(menuBack)menuBack.hidden=!open;
  if(taskHud)taskHud.hidden=open||!career?.active;
  if(open){renderer.domElement.style.cursor='';menuBack?.focus({preventScroll:true});}
  else if(!reset&&career?.active){host.focus({preventScroll:true});updateTask(taskTitle?.textContent||'',taskDetail?.textContent||'');}
}
menuBack?.addEventListener('click',()=>{if(!shiftPaused)setMenuInspection(false);});
function clickAction(kind){
  if(!career.active||shiftPaused||menuInspecting||menuBlend>0)return;
  if(kind==='sound')return toggleSound();
  wakeAudio();
  if(kind==='power'){game.togglePower();audio.power();say(game.power?'Кофемашина включена':'Кофемашина выключена','',2.5);}
  else if(kind==='grind'){const r=game.toggleGrinder(doseDocked());if(!r.ok)say(r.message);else audio.click();}
  else if(kind==='steam')say('Капучинатор','Питчер ставится под паровую трубку',5);
  else if(kind==='milk'){const r=game.fillPitcher(pitcherAtRefill());if(!r.ok)say(r.message);else{audio.click();say('Молоко в питчере','',3);}}
  else if(kind==='menu')setMenuInspection(true);
  else if(kind==='knock')say('Сброс использованного кофе');
  else if(kind==='serve')say(visitors.order?`Для гостя: ${visitors.order.label.toLowerCase()}`:'Место для твоей чашки',visitors.order?recipeNote(visitors.order):'Гость скоро подойдёт');
  else if(kind==='group')say('Сюда вставляется рожок','Сначала наполни его и утрамбуй кофе');
}

// The only interaction targets are meshes in the room.
function pick(x,y){
  ray(x,y);const hits=raycaster.intersectObjects([models.root,cafe.root,mountTarget],true);
  for(const h of hits){let visible=true;for(let o=h.object;o;o=o.parent){if(!o.visible){visible=false;break;}}if(!visible)continue;if(h.object.material?.opacity===0&&!h.object.parent?.userData.action&&!h.object.userData.action)continue;let o=h.object;while(o){if(o.userData.cafeVisitorOwned)return null;if(o.userData.action)return {kind:o.userData.action,object:o,point:h.point};o=o.parent;}if(h.object.material?.transparent!==true)break;}
  // On small screens the hit tolerance follows the real switches, with no floating buttons.
  if(width<750){let best=null,bestDist=26;const targets=[['power',models.powerSwitch],['mode',models.knob],['grind',models.grindLever],['steam',models.steamWand],['milk',models.milkBottle],['pitcher',models.milkPitcher],['water',models.waterKettle],['dose',models.doseCup],['filter',models.portafilter],['tamper',models.tamper]];if(activeCup&&!game.cupClaimed)targets.push(['cup',activeCup]);for(const [kind,object] of targets){const point=object.userData.pickPoint?object.localToWorld(object.userData.pickPoint.clone()):world(object);if(kind==='cup'||kind==='pitcher'||kind==='water')point.y+=.38;if(kind==='tamper')point.y+=.30;if(kind==='milk')point.y+=.6;const p=screen(point),d=Math.hypot(p.x-x,p.y-y);if(p.z<1&&d<bestDist){best={kind,object,point};bestDist=d;}}return best;}
  return null;
}
const draggableKinds=new Set(['dose','filter','tamper','cup','pitcher','water']);
const focusBounds=new T.Box3(),focusCorner=v();
const focusCorners=Array.from({length:8},v);
let focusHit=null,lastFocusRect='';
function setCafeFocus(hit){
  if(hit?.object!==focusHit?.object&&hit){
    focusBounds.setFromObject(hit.object);
    let index=0;
    for(const x of [focusBounds.min.x,focusBounds.max.x]){
      for(const y of [focusBounds.min.y,focusBounds.max.y]){
        for(const z of [focusBounds.min.z,focusBounds.max.z])focusCorners[index++].set(x,y,z);
      }
    }
  }
  if(!hit&&!focusHit)return;
  focusHit=hit;
  drawCafeFocus();
}
function drawCafeFocus(){
  if(!focusOutline)return;
  if(!focusHit||focusBounds.isEmpty()||grabBlockReason(focusHit.kind)){
    focusOutline.hidden=true;
    return;
  }
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const corner of focusCorners){
    focusCorner.copy(corner).project(camera);
    if(focusCorner.z<=-1||focusCorner.z>=1){focusOutline.hidden=true;return;}
    const px=(focusCorner.x*.5+.5)*width,py=(.5-focusCorner.y*.5)*height;
    left=Math.min(left,px);right=Math.max(right,px);top=Math.min(top,py);bottom=Math.max(bottom,py);
  }
  left=Math.max(2,Math.floor(left-5));right=Math.min(width-2,Math.ceil(right+5));
  top=Math.max(2,Math.floor(top-5));bottom=Math.min(height-2,Math.ceil(bottom+5));
  focusOutline.hidden=right-left<12||bottom-top<12;
  if(focusOutline.hidden)return;
  const rect=`${left},${top},${right},${bottom}`;
  if(rect===lastFocusRect)return;
  lastFocusRect=rect;
  focusOutline.style.transform=`translate(${left}px, ${top}px)`;
  focusOutline.style.width=`${right-left}px`;
  focusOutline.style.height=`${bottom-top}px`;
}
function restObject(kind,o,p){
  const result=p.clone();result.x=T.MathUtils.clamp(result.x,-5.7,6.15);result.z=T.MathUtils.clamp(result.z,-1.15,2.25);
  if(kind==='dose'&&distanceXZ(result,homes.dose)<.9){setWorld(o,homes.dose);o.rotation.z=0;return;}
  if(kind==='cup'&&distanceXZ(result,homes.cup)<.85){setWorld(o,homes.cup);o.rotation.set(0,0,0);return;}
  if(kind==='filter'&&distanceXZ(result,homes.filter)<.9){setWorld(o,homes.filter);o.rotation.set(0,0,0);return;}
  if(kind==='pitcher'&&distanceXZ(result,homes.pitcher)<.75){setWorld(o,homes.pitcher);o.rotation.set(0,0,0);return;}
  if(kind==='water'&&distanceXZ(result,homes.water)<.75){setWorld(o,homes.water);o.rotation.set(0,0,0);return;}
  const insideMachine=result.x>-2.60&&result.x<.22&&result.z<1.38;
  const insideGrinder=result.x>-4.68&&result.x<-3.35&&result.z<.43;
  if(insideMachine||insideGrinder){setWorld(o,drag?.startWorld??(homes[kind]||p));o.rotation.z=0;return;}
  result.y=kind==='filter'?.38:kind==='tamper'?.06:.04;setWorld(o,result);o.rotation.z=0;if(kind==='pitcher'||kind==='water')o.rotation.set(0,0,0);
}
function grabBlockReason(kind){
  if(kind==='cup'&&milkPouring)return 'Молоко ещё льётся';
  if(kind==='cup'&&waterPouring)return 'Вода ещё льётся';
  if(kind==='cup'&&game.cupClaimed)return 'Чашка уже для гостя';
  if((kind==='cup'||kind==='filter')&&game.brewing)return 'Сначала заверши пролив';
}
function startGrab(kind,object,x,y){
  if(!career.active)return null;
  const blocked=grabBlockReason(kind);
  if(blocked){say(blocked);return null;}
  const wasAutoPour=kind==='pitcher'&&milkPouring||kind==='water'&&waterPouring;
  if(kind==='dose')game.grinding=false;
  if(kind==='pitcher'){if(game.steaming)game.setMode('heat');milkPouring=false;}
  if(kind==='water')waterPouring=false;
  if(kind==='cup')object.userData.rejected=false;
  const p=world(object);camera.getWorldDirection(cameraDirection);dragPlane.setFromNormalAndCoplanarPoint(cameraDirection,p);
  const intersection=ray(x,y).intersectPlane(dragPlane,v())||p;
  const alignedTamper=kind==='tamper'&&distanceXZ(p,world(models.portafilter))<.32&&p.y>world(models.portafilter).y-.1;
  return {type:kind==='filter'&&game.mounted?'twist':'grab',kind,object,startX:x,startY:y,lastX:x,lastY:y,startWorld:p.clone(),offset:p.clone().sub(intersection),moved:false,target:null,tampAttached:alignedTamper,pressStart:y,pressDepth:game.tamped,twistFrom:models.portafilter.rotation.y,wasAutoPour};
}
function hoverTarget(d,x,y){
  if(d.kind==='dose'&&game.dose>.001&&nearPointer(x,y,cafe.anchors.knock,48))return 'discardDose';
  if(d.kind==='dose'&&!game.mounted&&!game.spent&&game.basket<.99&&game.dose>.001&&nearPointer(x,y,world(models.portafilter).add(new T.Vector3(0,.13,0)),55))return 'dose';
  if(d.kind==='tamper'&&!game.mounted&&!game.spent&&game.basket>=.28&&nearPointer(x,y,world(models.portafilter).add(new T.Vector3(0,.23,0)),52))return 'tamp';
  if(d.kind==='filter'&&!game.spent&&game.tamped>=.86&&nearPointer(x,y,mount,55))return 'mount';
  if(d.kind==='filter'&&(game.basket>0||game.spent)&&nearPointer(x,y,cafe.anchors.knock,50))return 'knock';
  if(d.kind==='cup'&&game.cupFill>0&&nearPointer(x,y,cafe.anchors.knock,44))return 'discard';
  if(d.kind==='cup'&&nearPointer(x,y,cafe.serviceSpot.clone().add(new T.Vector3(0,.35,0)),62))return 'serve';
  if(d.kind==='cup'&&nearPointer(x,y,homes.cup.clone().add(new T.Vector3(0,.4,0)),55))return 'cup';
  if(d.kind==='dose'&&nearPointer(x,y,homes.dose.clone().add(new T.Vector3(0,.18,0)),48))return 'dock';
  if(d.kind==='water'){
    if(activeCup&&nearPointer(x,y,world(activeCup).add(new T.Vector3(0,.65,0)),52))return game.canPourWater?'waterPour':'waterBlocked';
    if(nearPointer(x,y,homes.water.clone().add(new T.Vector3(0,.38,0)),38))return 'waterHome';
  }
  if(d.kind==='pitcher'){
    if(activeCup&&nearPointer(x,y,world(activeCup).add(new T.Vector3(0,.65,0)),52))return game.canPourMilk?'milkPour':'milkBlocked';
    if(nearPointer(x,y,world(models.milkBottle).add(new T.Vector3(0,.55,0)),44))return 'milkFill';
    const destinations=[
      {id:'steamDock',point:steamDock.clone().add(new T.Vector3(0,.45,0)),radius:44},
      {id:'pitcherHome',point:homes.pitcher.clone().add(new T.Vector3(0,.38,0)),radius:38}
    ].filter(t=>nearPointer(x,y,t.point,t.radius));
    destinations.sort((a,b)=>{const pa=screen(a.point),pb=screen(b.point);return Math.hypot(pa.x-x,pa.y-y)-Math.hypot(pb.x-x,pb.y-y);});
    if(destinations.length)return destinations[0].id;
  }
  return null;
}
function moveGrab(d,x,y){
  d.lastX=x;d.lastY=y;if(Math.hypot(x-d.startX,y-d.startY)>5)d.moved=true;
  if(!d.moved)return;
  if(d.type==='twist'){
    const delta=(x-d.startX)*.015;models.portafilter.rotation.y=T.MathUtils.clamp(d.twistFrom+delta,-1.2,.10);
    if(models.portafilter.rotation.y>=-.07){if(!game.locked)audio.lock();game.lock();models.portafilter.rotation.y=0;say('Рожок закреплён','',2);}
    else game.locked=false;
    if(models.portafilter.rotation.y<-.95||y-d.startY>65){if(game.remove()){d.type='grab';d.startX=x;d.startY=y;const p=world(d.object);camera.getWorldDirection(cameraDirection);dragPlane.setFromNormalAndCoplanarPoint(cameraDirection,p);d.offset.set(0,0,0);say(game.spent?'Пора освободить рожок':'Рожок в твоих руках',game.spent?'Поднеси его к коробочке «Сброс кофе»':'Его можно поставить на коврик',3);}}
    return;
  }
  if(d.kind==='tamper'&&d.tampAttached){
    const p=world(models.portafilter),depth=T.MathUtils.clamp((y-d.pressStart)/60,0,1);
    if(Math.abs(x-d.startX)>115){d.tampAttached=false;d.offset.set(0,0,0);return;}
    const packedBefore=game.tamped>=.86;game.press(depth);models.updateGrounds(game.basket,game.tamped,game.spent);
    setWorld(d.object,new T.Vector3(p.x,p.y+models.grounds.userData.surfaceY+.002,p.z));
    if(!packedBefore&&game.tamped>=.86){audio.tamp();say('Ровно и плотно','Теперь вставь рожок в машинку',3);}
    d.target='tamp';return;
  }
  const p=ray(x,y).intersectPlane(dragPlane,v());if(!p)return;p.add(d.offset);p.x=T.MathUtils.clamp(p.x,-6.2,6.4);p.y=T.MathUtils.clamp(p.y,.08,4.5);p.z=T.MathUtils.clamp(p.z,-1.9,3.3);
  setWorld(d.object,p);d.target=hoverTarget(d,x,y);
  if(d.target==='dose'){positionDoseBowl();}
  else if(d.kind==='dose')d.object.rotation.z=0;
  if(d.kind==='pitcher'){
    d.object.rotation.set(0,0,0);
    if(d.target==='milkPour'){positionMilkPitcher();}
    else if(d.target==='steamDock')setWorld(d.object,steamDock);
  }
  if(d.kind==='water'){d.object.rotation.set(0,0,0);if(d.target==='waterPour')positionWaterKettle();}
  if(d.target==='tamp'){d.tampAttached=true;d.pressStart=y;d.startX=x;models.updateGrounds(game.basket,game.tamped,game.spent);const f=world(models.portafilter);setWorld(d.object,new T.Vector3(f.x,f.y+models.grounds.userData.surfaceY+.002,f.z));}
  if(d.target==='mount'){setWorld(models.portafilter,mount);models.portafilter.rotation.set(0,-.65,0);}
}
function endGrab(cancel=false){
  const d=drag;if(!d)return;
  if(d.type==='exercise'){
    drag=null;
    if(!cancel&&orderExerciseActionAt(d.lastX,d.lastY)===d.action)interactWithOrderExercise(d.action);
    return;
  }
  if(d.type==='dial'){if(cancel){models.knob.rotation.z=d.startAngle;drag=null;return;}const mode=d.moved?modeFromAngle(models.knob.rotation.z):d.tapMode;drag=null;selectMachineMode(mode);return;}
  if(d.type==='switch'){if(!cancel&&Math.hypot(d.lastX-d.startX,d.lastY-d.startY)<12)clickAction(d.kind);drag=null;return;}
  if(d.type==='view'){drag=null;return;}
  if(d.type==='twist'){if(game.mounted){setWorld(models.portafilter,mount);models.portafilter.rotation.y=game.locked?0:Math.max(-.90,models.portafilter.rotation.y);}drag=null;return;}
  if(d.type!=='grab'){drag=null;return;}
  if(cancel){setWorld(d.object,d.wasAutoPour?homes[d.kind]:d.startWorld);d.object.rotation.z=0;if(d.kind==='pitcher'||d.kind==='water')d.object.rotation.set(0,0,0);drag=null;return;}
  if(!d.moved&&d.wasAutoPour){setWorld(d.object,homes[d.kind]);d.object.rotation.set(0,0,0);say('Наливание остановлено',game.canServe?'Напиток готов к выдаче':'',3);drag=null;return;}
  if(!d.moved){drag=null;return;}
  if(d.kind==='tamper'&&d.tampAttached){if(game.tamped>=.86)setWorld(d.object,homes.tamper);else{const f=world(models.portafilter);setWorld(d.object,new T.Vector3(f.x,f.y+models.grounds.userData.surfaceY+.002,f.z));}d.object.rotation.set(0,0,0);}
  else if(d.target==='mount'&&game.install()){setWorld(models.portafilter,mount);models.portafilter.rotation.set(0,-.65,0);say('Закрепи рожок');}
  else if(d.target==='knock'&&game.knock()){audio.tamp();setWorld(d.object,homes.filter);d.object.rotation.set(0,0,0);say('Рожок снова чистый','Можно начинать следующую чашку',3);}
  else if(d.target==='discardDose'){game.emptyDose();setWorld(d.object,homes.dose);d.object.rotation.set(0,0,0);audio.tamp();say('Молотый кофе выброшен','Зёрна уже учтены в расходах смены',3);}
  else if(d.target==='discard'){game.discardCup();setWorld(d.object,homes.cup);d.object.rotation.set(0,0,0);lastRejection='';audio.click();say('Чашка снова пустая','Очисти рожок и приготовь новый эспрессо',4);}
  else if(d.target==='serve'&&game.canServe){setWorld(d.object,cafe.serviceSpot);d.object.rotation.set(0,0,0);say('Чашка для гостя','Гость заберёт её с подноса',3);}
  else if(d.target==='serve'){restObject(d.kind,d.object,d.startWorld);say(game.mode!=='heat'?'Сначала заверши подачу':game.needsWater?'Долей воду':game.needsMilk?'Долей вспененное молоко':'Напиток ещё не готов',game.mode==='heat'&&game.coffeeReady?cupNextStep():'');}
  else if(d.target==='cup'){setWorld(d.object,homes.cup);d.object.rotation.set(0,0,0);audio.click();}
  else if(d.target==='dock'){setWorld(d.object,homes.dose);d.object.rotation.set(0,0,0);}
  else if(d.kind==='dose'&&d.target==='dose'){setWorld(d.object,homes.dose);d.object.rotation.set(0,0,0);}
  else if(d.target==='steamDock'){setWorld(d.object,steamDock);d.object.rotation.set(0,0,0);say(game.pitcherMilk>.01?'Питчер под капучинатором':'В питчере пока нет молока','',3);}
  else if(d.target==='milkFill'){const r=game.fillPitcher(true);setWorld(d.object,homes.pitcher);d.object.rotation.set(0,0,0);say(r.ok?'Питчер наполнен':r.message,'Поставь его под паровую трубку',3);}
  else if(d.target==='pitcherHome'){setWorld(d.object,homes.pitcher);d.object.rotation.set(0,0,0);}
  else if(d.target==='milkPour'){if(game.canPourMilk){milkPouring=true;positionMilkPitcher();say('Добавляем вспененное молоко','Эспрессо превращается в капучино',2);}else{setWorld(d.object,homes.pitcher);d.object.rotation.set(0,0,0);}}
  else if(d.target==='waterPour'){if(game.canPourWater){waterPouring=true;positionWaterKettle();say('Добавляем воду к эспрессо','Так получается американо',2);}else{setWorld(d.object,homes.water);d.object.rotation.set(0,0,0);}}
  else if(d.target==='waterHome'||d.target==='waterBlocked'){
    setWorld(d.object,homes.water);d.object.rotation.set(0,0,0);
    if(d.target==='waterBlocked')say(game.mode!=='heat'?'Сначала заверши подачу':!game.coffeeReady?'Сначала приготовь эспрессо':game.cupMilk+game.cupFoam>0?'В этой чашке уже есть молоко':'Воды уже достаточно','',3);
  }
  else if(d.target==='milkBlocked'){setWorld(d.object,homes.pitcher);d.object.rotation.set(0,0,0);say(game.mode!=='heat'?'Сначала заверши подачу':!game.coffeeReady?'Сначала приготовь эспрессо':game.cupWater>0?'В этой чашке уже есть вода':!game.foamReady?'Сначала вспень молоко':'Молока уже достаточно','',3);}
  else restObject(d.kind,d.object,world(d.object));
  drag=null;
}

const pointers=new Map();let pinchDistance=0,lastTap=0;
function orderExerciseActionAt(x,y){
  if(!visitors.exercise)return null;
  ray(x,y);
  return cafe.orderExerciseAction(raycaster.intersectObject(cafe.orderBoard,false)[0]?.uv);
}
function announceOrderExercise(exercise){
  if(!orderExerciseStatus)return;
  if(!exercise){orderExerciseStatus.textContent='';return;}
  const prompt=exercise.multiple?'Выберите все правильные варианты.':'Выберите один правильный вариант.';
  const selected=exercise.selected.map(index=>index+1).join(', ');
  const feedback=exercise.incorrect?'Неверно. Попробуйте ещё.':'';
  orderExerciseStatus.textContent=`${feedback} ${prompt} ${exercise.options.join('. ')}. ${selected?`Выбрано: ${selected}.`:''} Нажмите 1, 2 или 3 для выбора, Enter для ответа.`;
}
function interactWithOrderExercise(action){
  const exercise=visitors.exercise;
  if(!career.active||shiftPaused||document.hidden||!exercise)return;
  const now=performance.now();
  if((now-previousTime)/1000>=Math.min(exercise.remaining,career.remaining))return;
  if(action==='submit'){
    const result=visitors.submitExercise();
    if(result==='correct'){
      firstPatienceAt=now;
      updateOrderExerciseFocus(0);
      cameraUpdate();
      refreshOrderBoard();
      return;
    }
  }else visitors.selectExerciseOption(action);
  announceOrderExercise(visitors.exercise);
  if(visitors.exercise)cafe.setOrderExercise(visitors.exercise);
}
function updateOrderExerciseFocus(dt){
  const exercise=visitors.exercise;
  if(!!exercise!==exerciseFocused){
    if(exercise){
      endGrab(true);pointers.clear();pinchDistance=0;
      if(menuInspecting||menuBlend>0){setMenuInspection(false,true);host.focus({preventScroll:true});}
      setCafeFocus(null);
      lastOrder='';
    }else if(drag?.type==='exercise'){
      endGrab(true);pointers.clear();
    }
    exerciseFocused=!!exercise;
    if(taskHud)taskHud.hidden=exerciseFocused||menuInspecting;
    if(exerciseFocused)statusText.textContent='';
    else lastInstruction='';
    announceOrderExercise(exercise);
  }
  exerciseBlend=!exerciseFocused?0:reduced?1:Math.min(1,exerciseBlend+dt/.30);
}
renderer.domElement.addEventListener('pointerdown',e=>{
  if(!career.active||shiftPaused)return;
  if(menuInspecting){e.preventDefault();setMenuInspection(false);return;}
  if(menuBlend>0)return;
  setCafeFocus(null);
  if(!ready)return;e.preventDefault();host.focus({preventScroll:true});wakeAudio();
  const x=e.clientX,y=e.clientY;pointers.set(e.pointerId,{x,y});renderer.domElement.setPointerCapture(e.pointerId);
  if(pointers.size>1){endGrab(true);const ps=[...pointers.values()];pinchDistance=Math.hypot(ps[0].x-ps[1].x,ps[0].y-ps[1].y);return;}
  if(visitors.exercise){
    const action=orderExerciseActionAt(x,y);
    if(action!==null)drag={type:'exercise',action,lastX:x,lastY:y};
    return;
  }
  const hit=pick(x,y);
  if(hit){const kind=hit.kind;
    if(draggableKinds.has(kind)){const o=kind==='cup'?activeCup:movable[kind];if(o)drag=startGrab(kind,o,x,y);}
    else if(kind==='mode')drag={type:'dial',kind,startX:x,startY:y,lastX:x,lastY:y,startAngle:models.knob.rotation.z,startMode:game.mode,tapMode:modeAtPointer(x),moved:false};
    else drag={type:'switch',kind,startX:x,startY:y,lastX:x,lastY:y,moved:false};
  }else{drag={type:'view',startX:x,startY:y,lastX:x,lastY:y,moved:false};if(performance.now()-lastTap<300)cameraHome();lastTap=performance.now();}
});
renderer.domElement.addEventListener('pointermove',e=>{
  if(!career.active||shiftPaused||menuInspecting||menuBlend>0)return;
  const x=e.clientX,y=e.clientY;
  if(visitors.exercise){
    renderer.domElement.style.cursor=orderExerciseActionAt(x,y)===null?'default':'pointer';
    return;
  }
  if(!pointers.has(e.pointerId)){
    const hit=pick(x,y);
    setCafeFocus(e.pointerType==='touch'?null:hit);
    renderer.domElement.style.cursor=hit&&!draggableKinds.has(hit.kind)?'pointer':'grab';
    return;
  }
  pointers.set(e.pointerId,{x,y});
  if(pointers.size>1){const ps=[...pointers.values()],d=Math.hypot(ps[0].x-ps[1].x,ps[0].y-ps[1].y);if(pinchDistance)orbit.targetZoom=T.MathUtils.clamp(orbit.targetZoom*d/pinchDistance,.7,2.5);pinchDistance=d;return;}
  if(!drag)return;
  if(drag.type==='view'){orbit.targetX=T.MathUtils.clamp(orbit.targetX-(x-drag.lastX)*.018/orbit.zoom,-4,4);orbit.targetPitch=T.MathUtils.clamp(orbit.targetPitch+(y-drag.lastY)*.002,.20,.72);drag.lastX=x;drag.lastY=y;drag.moved=true;}
  else if(drag.type==='dial'){drag.lastX=x;drag.lastY=y;const delta=(x-drag.startX)*.014-(y-drag.startY)*.004;if(Math.abs(delta)>.06)drag.moved=true;models.knob.rotation.z=T.MathUtils.clamp(drag.startAngle-delta,-.92,.92);}
  else if(drag.type==='switch'){drag.lastX=x;drag.lastY=y;}
  else moveGrab(drag,x,y);
});
function release(e){
  if(!pointers.has(e.pointerId))return;
  pointers.delete(e.pointerId);
  if(!pointers.size){
    if(drag?.type==='exercise'){drag.lastX=e.clientX;drag.lastY=e.clientY;}
    endGrab(e.type==='pointercancel');pinchDistance=0;
  }
}
renderer.domElement.addEventListener('pointerup',release);renderer.domElement.addEventListener('pointercancel',release);
renderer.domElement.addEventListener('pointerleave',()=>setCafeFocus(null));
renderer.domElement.addEventListener('wheel',e=>{if(!career.active||shiftPaused||menuInspecting||menuBlend>0)return;e.preventDefault();if(visitors.exercise)return;setCafeFocus(null);orbit.targetZoom=T.MathUtils.clamp(orbit.targetZoom-e.deltaY*.001,.7,2.5);},{passive:false});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
function pauseMachinery(){endGrab(true);game.grinding=false;selectMachineMode('heat',false);audio.stopAll();}
function setShiftPaused(paused,reset=false){
  if(paused===shiftPaused||(!reset&&(!career?.active||!ready)))return;
  shiftPaused=paused;
  setCafeFocus(null);
  host.inert=paused;
  if(menuBack)menuBack.inert=paused;
  if(pausePanel)pausePanel.hidden=!paused;
  if(pauseToggle){pauseToggle.setAttribute('aria-pressed',String(paused));pauseToggle.title=paused?'Продолжить смену':'Пауза смены';}
  if(reset)return;
  if(paused){
    endGrab(true);pointers.clear();pinchDistance=0;targetRing.visible=false;
    audio.stopAll();stopFrames();career.save();
    resumeButton?.focus({preventScroll:true});
  }else{
    resetFrameClock();
    (menuInspecting&&menuBack?menuBack:host).focus({preventScroll:true});
  }
  scheduleFrame();
}
pauseToggle?.addEventListener('click',()=>setShiftPaused(!shiftPaused));
resumeButton?.addEventListener('click',()=>setShiftPaused(false));
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape'||!career?.active||!ready||controlsGuide?.open)return;
  e.preventDefault();e.stopPropagation();
  if(!e.repeat)setShiftPaused(!shiftPaused);
},true);
function cafeKeydown(e){
  if(!career.active||shiftPaused)return;
  const key=e.key.toLowerCase();
  if(visitors.exercise){
    if(key==='enter'||['1','2','3'].includes(key)){
      e.preventDefault();
      if(!e.repeat)interactWithOrderExercise(key==='enter'?'submit':Number(key)-1);
    }
    return;
  }
  if(menuInspecting){if(key==='m'){e.preventDefault();setMenuInspection(false);}return;}
  if(menuBlend>0)return;
  setCafeFocus(null);
  if(key==='m'){e.preventDefault();endGrab(true);pointers.clear();pinchDistance=0;clickAction('menu');}
  else if(key==='home')cameraHome();
  else if(key==='+'||key==='=')orbit.targetZoom=Math.min(2.5,orbit.targetZoom+.1);
  else if(key==='-')orbit.targetZoom=Math.max(.7,orbit.targetZoom-.1);
}
host.addEventListener('keydown',cafeKeydown);
menuBack?.addEventListener('keydown',cafeKeydown);
renderer.domElement.addEventListener('webglcontextlost',event=>{
  event.preventDefault();ready=false;
  setShiftPaused(false,true);
  setMenuInspection(false,true);
  suspendScene();
  const loading=document.getElementById('loading');
  loading.querySelector('p').textContent='Обновите страницу, чтобы вернуться в игру.';
  loading.hidden=false;
});

const milkStreamUp=new T.Vector3(0,1,0);
const coffeeColor=new T.Color('#d0a36a'),milkyColor=new T.Color('#ecd3bb'),americanoColor=new T.Color('#8f5c3b');
const tweens=[];
function tween(duration,update,done){tweens.push({start:elapsed,duration,update,done});}
function positionDoseBowl(){
  models.doseCup.rotation.set(0,0,-1.45);
  const lipOffset=models.doseCup.userData.pourLip.clone().applyQuaternion(models.doseCup.quaternion);
  setWorld(models.doseCup,world(models.portafilter).add(new T.Vector3(0,.55,0)).sub(lipOffset));
}
function positionMilkPitcher(){
  if(!activeCup)return;
  const direction=models.milkPitcher.userData.pourDirection;
  const tiltAxis=new T.Vector3(direction.z,0,-direction.x).normalize();
  models.milkPitcher.quaternion.setFromAxisAngle(tiltAxis,.95);
  const spoutOffset=models.milkPitcher.userData.spout.clone().applyQuaternion(models.milkPitcher.quaternion);
  const lipTarget=world(activeCup).add(new T.Vector3(0,1.02,0));
  setWorld(models.milkPitcher,lipTarget.sub(spoutOffset));
}
function finishMilkPour(){milkPouring=false;setWorld(models.milkPitcher,homes.pitcher);models.milkPitcher.rotation.set(0,0,0);say(game.canServe?`${game.recipe.label} готов`:'Добавь ещё немного молока',game.canServe?'Поднос «Выдача» справа':'',3);}
function positionWaterKettle(){
  if(!activeCup)return;
  const kettle=models.waterKettle;
  kettle.rotation.set(.95,-Math.PI/2,0);
  const spoutOffset=kettle.userData.spout.clone().applyQuaternion(kettle.quaternion);
  setWorld(kettle,world(activeCup).add(new T.Vector3(0,.97,0)).sub(spoutOffset));
}
function finishWaterPour(){waterPouring=false;setWorld(models.waterKettle,homes.water);models.waterKettle.rotation.set(0,0,0);say(game.canServe?'Американо готов':'Долей воду к эспрессо',game.canServe?'Поднос «Выдача» справа':'',3);}
function newCup(){const next=cupTemplate.clone(true);next.userData={action:'cup'};models.root.add(next);setWorld(next,freshCupSpot.clone().add(new T.Vector3(0,.12,0)));const nextLiquid=next.getObjectByName('espresso-surface');nextLiquid.material=nextLiquid.material.clone();nextLiquid.visible=false;nextLiquid.position.y=.16;activeCup=next;liquid=nextLiquid;cupFoam=next.getObjectByName('milk-foam');cupFoam.visible=false;game.newCup();lastRejection='';tween(.45,t=>setWorld(next,new T.Vector3(freshCupSpot.x,freshCupSpot.y+.12*(1-t),freshCupSpot.z)));say('Ещё один маленький ритуал',game.spent?'Сними рожок и освободи его в нок-бокс':'Чистая чашка ждёт на стойке',4);}
let activeShiftNumber=null,lastCareerView='';
function renderCareer(force=false){
  const key=`${career.phase}|${Math.ceil(career.remaining||0)}`;
  if(!force&&key===lastCareerView)return;
  lastCareerView=key;
  const snapshot=career.snapshot();
  onCareerChange(snapshot);
  host.setAttribute('data-shift-phase',snapshot.phase);
  host.setAttribute('data-shift-remaining',String(Math.ceil(snapshot.shift?.remaining||0)));
  host.setAttribute('data-shift-sold',String(snapshot.shift?.sold||0));
  host.setAttribute('data-shift-revenue',String(snapshot.shift?.revenue||0));
}
function visitorLeft(event){
  if(!career.active)return;
  career.recordLost(event.reason);renderCareer(true);
  if(event.reason==='timeout')say('Гость не дождался и ушёл',
    event.orderId===null?'Время на ответ вышло':'Подготовь рожок для следующего гостя',4);
}
function resetWorktop(){
  pauseMachinery();pointers.clear();pinchDistance=0;tweens.length=0;
  visitors.reset({open:false,completedShifts:career.snapshot().totals.shifts});
  if(activeCup&&!activeCup.userData.cafeVisitorOwned){activeCup.removeFromParent();activeCup.getObjectByName('espresso-surface')?.material.dispose();}
  game.reset();milkPouring=false;waterPouring=false;
  for(const [kind,object] of Object.entries(movable)){setWorld(object,homes[kind]);object.rotation.set(0,0,0);}
  const next=cupTemplate.clone(true);next.userData={action:'cup'};models.root.add(next);setWorld(next,homes.cup);
  activeCup=next;liquid=next.getObjectByName('espresso-surface');liquid.material=liquid.material.clone();liquid.visible=false;liquid.position.y=.16;
  cupFoam=next.getObjectByName('milk-foam');cupFoam.visible=false;
  cafe.setOrder('Гость скоро придёт');
  lastInstruction='';lastMode='';lastOrder='';lastRejection='';hintUntil=0;
  targetRing.visible=false;lastGrind=lastBrew=lastSteam=false;
  scene.updateMatrixWorld(true);drawState(0);
}
const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
async function finishGpuWork(){
  const gl=renderer.getContext(),fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(!fence)throw new Error('Could not wait for the scene to render');
  try{
    gl.flush();
    let status;
    do{
      await nextFrame();
      status=gl.clientWaitSync(fence,0,0);
    }while(ready&&status===gl.TIMEOUT_EXPIRED);
    if(status!==gl.ALREADY_SIGNALED&&status!==gl.CONDITION_SATISFIED)throw new Error('Scene rendering was interrupted');
  }finally{
    gl.deleteSync(fence);
  }
}
async function warmScene(worldScene,view,prepareView,onProgress){
  onProgress('Загружаем текстуры…');
  await texturesReady;
  if(!ready)return false;
  if(antialiasing.compile){
    onProgress('Компилируем шейдеры…');
    await nextFrame();
    if(!ready)return false;
    prepareView();
    await antialiasing.compile(worldScene,view);
  }
  if(!ready)return false;
  onProgress('Готовим первый кадр…');
  await nextFrame();
  if(!ready)return false;
  prepareView();
  antialiasing.render(worldScene,view);
  if(antialiasing.reflections){
    // The second frame samples the history created by the first.
    await nextFrame();
    antialiasing.render(worldScene,view);
  }
  if(!canvas)await finishGpuWork();
  return ready;
}
function prepareLocationView(inCafe){
  renderBudget.resize(width,height);
  if(!inCafe){shop.resetView();return;}
  cameraHome();
  orbit.yaw=orbit.targetYaw;orbit.pitch=orbit.targetPitch;orbit.zoom=orbit.targetZoom;orbit.x=orbit.targetX;
  cameraUpdate();
}
export async function openLocation(location,factory,level=profile.quality,onProgress=()=>{}){
  const inCafe=location==='cafe';
  if(!ready||(inCafe?!career.canStart:career.phase!=='menu'))return false;
  const firstVisit=inCafe?!scene:!shop;
  if(inCafe){
    if(firstVisit)onProgress('Загружаем персонажей…');
    await prepareCafe(factory);
  }else prepareShop(factory);
  if(!ready)return false;
  if(inCafe)resetWorktop();
  applyQuality(level,location);
  if(firstVisit||profile.quality==='ultra'){
    const warmed=await warmScene(inCafe?scene:shop.scene,inCafe?camera:shop.camera,()=>prepareLocationView(inCafe),onProgress);
    if(!warmed)return false;
  }
  return inCafe?startShift():enterShop();
}
function startShift(){
  if(!career.startShift())return false;
  activeShiftNumber=career.snapshot().shift.number;
  visitors.setOpen(true);cameraHome();
  renderCareer(true);guide();showScene('cafe','Интерактивная сцена кофейни');
  return true;
}
export function finishShift(reason='manual'){
  if(activeShiftNumber===null)return career.report;
  pauseMachinery();pointers.clear();pinchDistance=0;tweens.length=0;
  const report=career.endShift(reason);activeShiftNumber=null;
  visitors.reset({open:false});
  // A cup accepted by a guest was paid at ownership transfer.
  if(activeCup?.userData.cafeVisitorOwned){activeCup=null;liquid=null;cupFoam=null;}
  game.power=false;game.heat=0;targetRing.visible=false;
  drawState(0);syncSounds();hideScene();renderCareer(true);
  statusText.textContent='Смена завершена. Итоги и расходы — в отчёте смены.';
  return report;
}
function prepareShop(createShopExperience){
  if(shop)return;
  shop=createShopExperience(T,{host,career,canvas,loadingManager,onExit:leaveShop,onStatus:message=>{statusText.textContent=message;}});
  if(!canvas){
    const preserve=new Set();
    for(const root of [...shop.world.interactiveRoots,shop.world.basket,shop.world.checkoutPanel,shop.world.exitPanel])root?.traverse(object=>preserve.add(object));
    shop.savedDraws=batchStaticMeshes(T,shop.world.root,preserve).savedDraws;
  }
}
function enterShop(){
  if(!career.enterShop())return false;
  renderCareer(true);
  shop.enter();
  showScene('shop','Продуктовый магазин: интерактивная сцена с корзиной, полками и кассой самообслуживания');
  shop.resumeMouseLook();
  return true;
}
function leaveShop(){
  if(career.phase!=='shop')return false;
  shop?.leave();career.leaveShop();
  hideScene();renderCareer(true);
  statusText.textContent='Вы вернулись в кофейню. Оплаченные продукты уже на складе.';
  return true;
}
function offerCup(){
  if(!career.active||!activeCup||activeCup.userData.rejected||!game.canServe||drag?.kind==='cup'||distanceXZ(world(activeCup),cafe.serviceSpot)>.6||!visitors.canReceive())return;
  if(!game.matchesOrder(visitors.order?.id)){
    const requested=visitors.order.label.toLowerCase();activeCup.userData.rejected=true;visitors.reject('wrong');
    say(`Гость просил ${requested} и ушёл без оплаты`,'Забери чашку с подноса: её можно дополнить или опорожнить',6);renderCareer(true);return;
  }
  const orderId=visitors.order.id,orderToken=visitors.orderToken,price=visitors.order.price;
  const outgoing=activeCup;
  outgoing.userData.drinkId=game.cupRecipe;outgoing.userData.drinkReady=game.canServe;
  const accepted=visitors.offer(outgoing,()=>{if(activeCup===outgoing){activeCup=null;liquid=null;cupFoam=null;newCup();}},()=>{outgoing.getObjectByName('espresso-surface')?.material.dispose();});
  if(accepted){game.claimCup(orderId);career.recordSale(orderToken,orderId);audio.success();say(`Гость заплатил ${price} ₽`,'Гость заберёт чашку с подноса',4);renderCareer(true);}
}
let lastGrind=false,lastBrew=false,lastSteam=false;
function syncSounds(){if(game.grinding!==lastGrind){if(game.grinding)audio.startLoop('grind');else audio.stopLoop('grind');lastGrind=game.grinding;}if(game.brewing!==lastBrew){if(game.brewing)audio.startLoop('pour');else audio.stopLoop('pour');lastBrew=game.brewing;}if(game.steaming!==lastSteam){if(game.steaming)audio.startLoop('steam');else audio.stopLoop('steam');lastSteam=game.steaming;}if(audio.enabled){if(game.grinding)audio.startLoop('grind');if(game.brewing)audio.startLoop('pour');if(game.steaming)audio.startLoop('steam');}}
function drawState(dt){
  models.powerSwitch.userData.rocker.rotation.x=game.power?.14:-.1;
  models.powerLed.material.color.set(game.power?'#7fbcd8':'#27372e');models.powerLed.material.emissiveIntensity=game.power?1:0;
  models.readyLed.material.color.set(game.heat>=1?'#81cf71':'#344831');models.readyLed.material.emissiveIntensity=game.power?(game.heat>=1?1.0:.18+.16*Math.sin(elapsed*5)):0;
  if(drag?.type!=='dial')models.knob.rotation.z=game.mode==='heat'?0:T.MathUtils.lerp(models.knob.rotation.z,machineModes[game.mode].angle,.16);
  models.grindLever.rotation.x=T.MathUtils.lerp(models.grindLever.rotation.x,game.grinding?-.10:0,.15);models.grinderRotor.rotation.y+=game.grinding?dt*20:0;
  models.pitcherMilk.visible=game.pitcherMilk>.005;models.pitcherMilk.position.y=T.MathUtils.lerp(models.pitcherMilk.userData.emptyY,models.pitcherMilk.userData.fullY,game.pitcherMilk);
  models.pitcherFoam.visible=game.pitcherMilk>.005&&game.froth>.10;models.pitcherFoam.position.y=models.pitcherMilk.position.y+.025+.065*game.froth;
  models.pitcherFoam.scale.y=game.steaming?1+.16*Math.sin(elapsed*14):1;models.pitcherFoam.rotation.y+=game.steaming?dt*.65:0;
  models.doseGrounds.visible=game.dose>.005;
  const groundBase=models.doseGrounds.userData.emptyY-.0125,groundTop=T.MathUtils.lerp(models.doseGrounds.userData.emptyY,models.doseGrounds.userData.fullY,game.dose),groundHeight=Math.max(.01,groundTop-groundBase);
  models.doseGrounds.position.y=groundBase+groundHeight/2;models.doseGrounds.scale.y=groundHeight/.025;
  const grinderLid=models.doseCup.getObjectByName('grinder-lid');if(grinderLid)grinderLid.visible=doseDocked();
  models.beans.visible=doseDocked();models.beans.count=Math.max(0,Math.round(models.beans.instanceMatrix.count*(1-game.dose)));
  models.updateGrounds(game.basket,game.tamped,game.spent);
  if(liquid){liquid.visible=game.cupFill>.005;liquid.position.y=.16+game.cupFill*.58;const nextMap=game.cupMilk+game.cupWater>.001?null:cremaMap;if(liquid.material.map!==nextMap){liquid.material.map=nextMap;liquid.material.needsUpdate=true;}liquid.material.color.copy(coffeeColor).lerp(milkyColor,game.cupMilk/Math.max(.01,game.cupCoffee+game.cupMilk));if(game.cupWater>0)liquid.material.color.lerp(americanoColor,Math.min(1,game.cupWater/DRINKS.find(r=>r.id==='americano').water));}
  if(cupFoam){cupFoam.visible=game.cupFoam>.005;cupFoam.position.y=.174+game.cupFill*.58;cupFoam.scale.set(1,1+game.cupFoam,1);}
  streams.visible=game.brewing;for(let i=0;i<streams.children.length;i++){const s=streams.children[i],bottom=homes.cup.y+.16+game.cupFill*.58+.01,top=mount.y-.30;s.position.y=(top+bottom)/2;s.scale.set(1+Math.sin(elapsed*24+i)*.08,Math.max(.1,top-bottom),1);}
  const pouring=drag?.kind==='dose'&&drag.target==='dose'&&game.dose>.001&&!game.spent;
  grains.visible=game.grinding||pouring;if(grains.visible){const center=pouring?models.doseCup.localToWorld(models.doseCup.userData.pourLip.clone()):world(models.doseCup);for(let i=0;i<120;i++){const f=(elapsed*(pouring?1.6:1.2)+i*.073)%1,a=i*2.39996+(pouring?0:elapsed*13),r=pouring?.015+(i%19)/19*.095:.06+(i%19)/19*.23;grainPositions[i*3]=center.x+Math.cos(a)*r;grainPositions[i*3+1]=pouring?center.y-f*.55:center.y+groundTop+.045+Math.sin(elapsed*17+i)*.025;grainPositions[i*3+2]=center.z+Math.sin(a)*r;}grainGeometry.attributes.position.needsUpdate=true;}
  steam.visible=!!activeCup&&game.cupFill>.15&&!game.cupClaimed;if(steam.visible){const p=world(activeCup);for(let i=0;i<22;i++){const f=(elapsed*.15+i/22)%1;steamPositions[i*3]=p.x+Math.sin(i*2.4+f*5)*(.05+f*.10);steamPositions[i*3+1]=p.y+.7+f*.7;steamPositions[i*3+2]=p.z+Math.cos(i*3.7+f*4)*.12;}steamGeometry.attributes.position.needsUpdate=true;}
  frotherSteam.visible=game.steaming;if(frotherSteam.visible){for(let i=0;i<28;i++){const f=(elapsed*.9+i/28)%1;frotherPositions[i*3]=steamTip.x+Math.sin(i*2.4+f*4)*(.05+f*.19);frotherPositions[i*3+1]=steamTip.y+.04+f*1.05;frotherPositions[i*3+2]=steamTip.z+Math.cos(i*3.7+f*5)*(.03+f*.15);}frotherGeometry.attributes.position.needsUpdate=true;}
  milkStream.visible=!!activeCup&&(milkPouring||drag?.target==='milkPour')&&game.canPourMilk;
  if(milkStream.visible){const from=models.milkPitcher.localToWorld(models.milkPitcher.userData.spout.clone()),to=world(activeCup).add(new T.Vector3(0,.18+game.cupFill*.58,0)),delta=from.clone().sub(to);milkStream.position.copy(from).add(to).multiplyScalar(.5);milkStream.scale.y=delta.length();milkStream.quaternion.setFromUnitVectors(milkStreamUp,delta.normalize());}
  waterStream.visible=!!activeCup&&(waterPouring||drag?.target==='waterPour')&&game.canPourWater;
  if(waterStream.visible){const from=models.waterKettle.localToWorld(models.waterKettle.userData.spout.clone()),to=world(activeCup).add(new T.Vector3(0,.18+game.cupFill*.58,0)),delta=from.clone().sub(to);waterStream.position.copy(from).add(to).multiplyScalar(.5);waterStream.scale.y=delta.length();waterStream.quaternion.setFromUnitVectors(milkStreamUp,delta.normalize());}
  targetRing.visible=!!drag?.target;if(targetRing.visible){let p;if(drag.target==='dose'||drag.target==='tamp')p=world(models.portafilter);else if(drag.target==='mount')p=mount;else if(drag.target==='knock'||drag.target==='discard'||drag.target==='discardDose')p=cafe.anchors.knock;else if(drag.target==='serve')p=cafe.serviceSpot;else if(drag.target==='cup')p=homes.cup;else if(drag.target==='steamDock')p=steamDock;else if(['milkPour','milkBlocked','waterPour','waterBlocked'].includes(drag.target))p=world(activeCup).add(new T.Vector3(0,.7,0));else if(drag.target==='milkFill')p=world(models.milkBottle);else if(drag.target==='pitcherHome')p=homes.pitcher;else if(drag.target==='waterHome')p=homes.water;else p=homes.dose;targetRing.position.copy(p).y+=.025;targetRing.material.opacity=.46+Math.sin(elapsed*4)*.13;}
}
let animationFrame=null,lastRenderReport=0,reportFrames=0,reportCalls=0,reportTriangles=0;
function resetRenderReport(time){
  lastRenderReport=time;
  reportFrames=0;reportCalls=0;reportTriangles=0;
  onFpsChange(null);
}
function resetFrameClock(){
  previousTime=performance.now();resetRenderReport(previousTime);
  renderBudget.reset();
}
function scheduleFrame(){
  if(animationFrame==null&&ready&&!document.hidden&&(career?.active||shop?.active)){
    animationFrame=requestAnimationFrame(frame);
  }
}
function stopFrames(){
  if(animationFrame!=null)cancelAnimationFrame(animationFrame);
  animationFrame=null;onFpsChange(null);
}
function showScene(location,label){
  host.setAttribute('data-location',location);
  if(taskHud)taskHud.hidden=location!=='cafe';
  renderer.domElement.setAttribute('aria-label',label);
  host.appendChild(renderer.domElement);
  resize();resetFrameClock();scheduleFrame();
  host.focus({preventScroll:true});
}
function hideScene(){
  stopFrames();
  exerciseFocused=false;exerciseBlend=0;firstPatienceAt=null;
  announceOrderExercise(null);
  setShiftPaused(false,true);
  setMenuInspection(false,true);
  if(taskHud)taskHud.hidden=true;
  setCafeFocus(null);
  renderer.domElement.remove?.();
  host.setAttribute('data-location','menu');
}
function suspendScene(){
  setCafeFocus(null);
  if(career?.active&&!shiftPaused)pauseMachinery();
  if(shop?.active)shop.suspendInput();
  stopFrames();
  career?.save();
}
function resumeScene(){resetFrameClock();scheduleFrame();}
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendScene();else resumeScene();});
window.addEventListener?.('pagehide',suspendScene);
window.addEventListener?.('pageshow',resumeScene);
function reportRendering(time){
  reportFrames++;
  reportCalls+=renderer.info.render.calls;
  reportTriangles+=renderer.info.render.triangles;
  const interval=time-lastRenderReport;
  if(interval<1000)return;
  host.setAttribute('data-render-pixels',`${renderer.domElement.width}x${renderer.domElement.height}`);
  host.setAttribute('data-pixel-ratio',renderBudget.pixelRatio.toFixed(2));
  host.setAttribute('data-antialias-mode',antialiasing.mode);
  host.setAttribute('data-draw-calls',String(Math.round(reportCalls/reportFrames)));
  host.setAttribute('data-triangles',String(Math.round(reportTriangles/reportFrames)));
  if(!shop?.active){
    host.setAttribute('data-door-open',String(visitors.doorOpen));
    host.setAttribute('data-visitor-phase',visitors.phase);
  }
  const fps=1000*reportFrames/interval;
  host.setAttribute('data-render-fps',fps.toFixed(1));
  onFpsChange(fps);
  lastRenderReport=time;reportFrames=0;reportCalls=0;reportTriangles=0;
}
function refreshOrderBoard(){
  const exercise=visitors.exercise;
  if(exercise){cafe.setOrderExercise(exercise);return;}
  const order=!career.active?'Кофейня закрыта':visitors.phase==='collect'?'Спасибо!':visitors.order?.label||'Гость скоро придёт';
  const detail=!career.active?'Начни новую смену в меню':visitors.phase==='collect'?'Заказ оплачен':
    visitors.order?`${recipeNote(visitors.order)} · ${visitors.order.price} ₽`:'Меню — в книжке на стойке';
  const key=`${order}|${detail}`;
  if(key!==lastOrder){cafe.setOrder(order,detail);lastOrder=key;}
}
function frame(time){
  animationFrame=null;
  if(document.hidden||!ready||(!career.active&&!shop?.active))return;
  // Draw the frozen scene on pause and on resize without advancing the simulation.
  if(shiftPaused){cameraUpdate();antialiasing.render(scene,camera);return;}
  scheduleFrame();
  if(!renderBudget.shouldRender(time))return;
  const activeSeconds=Math.max(0,(time-previousTime)/1000);
  const dt=Math.min(.1,activeSeconds);previousTime=time;elapsed+=dt;
  if(shop?.active){
    shop.update(activeSeconds,elapsed);antialiasing.render(shop.scene,shop.camera);reportRendering(time);
    return;
  }
  const patienceDt=career.active?Math.min(activeSeconds,career.remaining):0;
  const visitorDt=firstPatienceAt===null?patienceDt:Math.max(0,Math.min(patienceDt,(time-firstPatienceAt)/1000));
  firstPatienceAt=null;
  let visitorsAdvanced=false;
  if(career.active){
    // A guest whose deadline falls inside the final interval must leave before
    // the report settles. Payment remains below tick(), so closing wins ties.
    if(!career.exhaustedResource){visitors.update(Math.min(dt,patienceDt),elapsed,{patienceDt:visitorDt});visitorsAdvanced=true;}
    career.tick(activeSeconds);if(!career.active){finishShift(career.report?.reason||'time');return;}
  }
  let edgePan=false;
  if(drag?.type==='grab'&&drag.moved&&!drag.target&&!drag.tampAttached&&width<750){const edge=Math.min(42,width*.11);const direction=drag.lastX<edge?-1:drag.lastX>width-edge?1:0;if(direction){orbit.targetX=T.MathUtils.clamp(orbit.targetX+direction*dt*3,-4,4);edgePan=true;}}
  menuBlend=T.MathUtils.clamp(menuBlend+(menuInspecting?1:-1)*activeSeconds/.5,0,1);
  updateOrderExerciseFocus(activeSeconds);
  cameraUpdate();if(edgePan)moveGrab(drag,drag.lastX,drag.lastY);
  if(career.active){
    const previousMachineMode=game.mode;
    game.update(dt,{doseDocked:doseDocked(),cupDocked:cupDocked(),pitcherDocked:pitcherDocked()});
    if(previousMachineMode!=='heat'&&game.mode==='heat'){hintUntil=0;lastInstruction='';}
    if(drag?.kind==='dose'&&drag.target==='dose')game.transfer(dt*.75);
    if(drag?.kind==='pitcher'&&drag.target==='milkPour')game.pourMilk(dt*.30);
    if(drag?.kind==='water'&&drag.target==='waterPour')game.pourWater(dt*.34);
    if(milkPouring){positionMilkPitcher();const added=game.pourMilk(dt*.30);if(!game.needsMilk||!game.foamReady||added===0)finishMilkPour();}
    if(waterPouring){positionWaterKettle();const added=game.pourWater(dt*.34);if(!game.needsWater||added===0)finishWaterPour();}
    if(career.exhaustedResource){finishShift('resources');return;}
  }
  for(let i=tweens.length-1;i>=0;i--){const t=tweens[i],p=Math.min(1,(elapsed-t.start)/t.duration);t.update(p*p*(3-2*p));if(p===1){tweens.splice(i,1);t.done?.();}}
  if(!visitorsAdvanced)visitors.update(dt,elapsed,{patienceDt:0});
  facadeView?.setEye(camera.position);
  if(facadeView)visitors.cullPassers(facadeView.intersects);
  street.update(dt,facadeView?.intersects);
  const doorBefore=cafe.door.hinge.rotation.y;
  cafe.update(dt,elapsed,{doorOpen:visitors.doorOpen});
  const movingShadow=!!drag||tweens.length>0||visitors.hasMovingShadow||
    Math.abs(cafe.door.hinge.rotation.y-doorBefore)>.0001;
  lighting.update(elapsed,movingShadow);
  if(atmosphere.root.visible)atmosphere.update(dt,elapsed);
  offerCup();drawState(dt);syncSounds();
  const mode=machineModes[game.mode].label;if(mode!==lastMode){models.setModeLabel(mode);lastMode=mode;}
  refreshOrderBoard();
  guide();renderCareer();if(focusHit)drawCafeFocus();antialiasing.render(scene,camera);
  reportRendering(time);
}
new ResizeObserver(resize).observe(host);
resize();
