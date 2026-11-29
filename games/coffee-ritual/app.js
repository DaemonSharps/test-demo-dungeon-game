import * as T from './assets/three.module.min.js';
import {createModels} from './models.js?v=20261129-room-materials';
import {createCafeRoom} from './cafe-room.js?v=20261129-shifts';
import {createCafeCameraController} from './cafe-camera.js?v=20261129-room-materials';
import {createVisitors} from './visitors.js?v=20261129-patience40';
import {CanvasRenderer} from './canvas-renderer.js?v=20261129-characters';
import {createGameRenderer} from './renderer-setup.js';
import {createSceneAntialiasing} from './antialiasing.js?v=20261128-manual-aa';
import {readQuality,createQualitySettings} from './quality-settings.js?v=20261129-room-materials';
import {CoffeeAudio} from './audio.js';
import {CafeState} from './cafe-state.js?v=20261129-shifts';
import {CafeCareer} from './cafe-shift.js?v=20261129-shop';
import {createShiftUI} from './shift-ui.js?v=20261129-patience40';
import {createShopExperience} from './shop-experience.js?v=20261129-shop';
import {DRINKS} from './recipes.js?v=20261129-shifts';
import {createStreet} from './street.js?v=20261129-room-materials';
import {createCafeAtmosphere} from './atmosphere.js?v=20261128-manual-aa';
import {createCafeLighting} from './lighting.js?v=20261129-room-materials';
import {createCafeSurfaceMaterials} from './surface-materials.js?v=20261129-room-materials';
import {qualityProfile,createRenderBudget,batchStaticMeshes} from './render-quality.js?v=20261128-manual-aa';

const host=document.getElementById('scene'),statusText=document.getElementById('status-text');
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const career=new CafeCareer();
const game=new CafeState({consume:(resource,amount)=>career.consume(resource,amount)}),audio=new CoffeeAudio();
const renderer=createGameRenderer(T,CanvasRenderer);
let profile=qualityProfile({quality:readQuality(),pixelRatio:devicePixelRatio,canvas:!!renderer.isCanvasRenderer});
const renderBudget=createRenderBudget(renderer,profile);
// The store is built on its first visit and shares the existing renderer. A
// location change never creates another WebGL context or resets the career.
let shop=null;
host.appendChild(renderer.domElement);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(43,1,.1,180);
const models=createModels(T);models.root.position.x=-2;scene.add(models.root);
// The simulation has one fixed pool, independent of graphics quality or device.
// Changing quality must never restart a guest, replace a cup, or cancel a gesture.
const worldProfile={compact:true,canvas:profile.canvas};
const street=createStreet(T,worldProfile);scene.add(street.root);
const cafe=createCafeRoom(T,{canvas:profile.canvas});scene.add(cafe.root);
const cameraController=createCafeCameraController(T,camera,cafe.roomBounds);
const boardHome={position:cafe.statusBoard.position.clone(),quaternion:cafe.statusBoard.quaternion.clone()};
cafe.statusBoard.userData.action='board';let boardInspect=false;
const visitors=createVisitors(T,{...worldProfile,open:false,onLeave:visitorLeft});visitors.root.renderOrder=-1500;scene.add(visitors.root);
const lighting=createCafeLighting(T,renderer,scene,profile);
const antialiasing=createSceneAntialiasing(T,renderer,profile);
const atmosphere=createCafeAtmosphere(T,{...worldProfile,reduced});scene.add(atmosphere.root);
const surfaces=createCafeSurfaceMaterials(T,{quality:profile.quality,canvas:profile.canvas});
surfaces.apply(scene);
let savedDraws=0;
// Keep original tool geometry on phones too. Resolution and AA are user choices.
if(!profile.canvas){
  const preserve=new Set(Object.values(models).filter(o=>o?.isObject3D));
  preserve.add(models.powerSwitch.userData.rocker);preserve.add(models.steamKnob.userData.dial);
  for(const root of [models.root,cafe.root,visitors.root])savedDraws+=batchStaticMeshes(T,root,preserve).savedDraws;
}
host.setAttribute('data-renderer',profile.canvas?'canvas':'webgl2');
host.setAttribute('data-quality',profile.quality);
host.setAttribute('data-antialias',String(!!renderer.getContextAttributes?.()?.antialias));
host.setAttribute('data-antialias-mode',antialiasing.mode);
host.setAttribute('data-shadow-size',profile.canvas?'0':String(profile.shadowSize));
host.setAttribute('data-batched-draws',String(savedDraws));
scene.updateMatrixWorld(true);
const v=()=>new T.Vector3(),world=o=>o.getWorldPosition(v());
function setWorld(o,p){o.position.copy(o.parent?o.parent.worldToLocal(p.clone()):p);}
const homes={dose:world(models.doseCup),filter:world(models.portafilter),tamper:world(models.tamper),cup:world(models.cup),pitcher:world(models.milkPitcher),water:world(models.waterKettle)};
const mount=models.groupTarget.clone().add(models.root.position),freshCupSpot=new T.Vector3(2.60,.04,.15);
const steamDock=models.steamDock.clone().add(models.root.position),steamTip=models.steamTip.clone().add(models.root.position);
let activeCup=models.cup,liquid=models.liquid,cupFoam=models.cupFoam,milkPouring=false,waterPouring=false,menuPage=0,lastRejection='';
const cupTemplate=models.cup.clone(true);cupTemplate.userData={};
const cremaMap=liquid.material.map;liquid.material=liquid.material.clone();
models.portafilter.userData.action='filter';models.tamper.userData.action='tamper';models.doseCup.userData.action='dose';activeCup.userData.action='cup';
const movable={dose:models.doseCup,filter:models.portafilter,tamper:models.tamper,pitcher:models.milkPitcher,water:models.waterKettle};
const mountTarget=new T.Mesh(new T.CylinderGeometry(.47,.47,.19,20),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));mountTarget.position.copy(mount);mountTarget.userData.action='group';scene.add(mountTarget);
// Small transparent hit volumes enlarge physical switches without adding screen controls.
for(const [object,radius] of [[models.powerSwitch,.22],[models.grindLever,.24],[models.steamKnob,.23]]){const hit=new T.Mesh(new T.SphereGeometry(radius,8,6),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));object.add(hit);}

let width=1,height=1,elapsed=0,previousTime=performance.now(),hintUntil=0,helpPage=0,drag=null,hover=null,ready=true;
const initialNarrow=host.clientWidth<750;
const orbit={yaw:.10,pitch:.39,zoom:initialNarrow?1.5:1,x:initialNarrow?-.8:0,targetYaw:.10,targetPitch:.39,targetZoom:initialNarrow?1.5:1,targetX:initialNarrow?-.8:0};
function resize(){const rect=host.getBoundingClientRect();width=Math.max(1,rect.width);height=Math.max(1,rect.height);renderBudget.resize(width,height);camera.aspect=width/height;camera.updateProjectionMatrix();shop?.resize(width,height);}
new ResizeObserver(resize).observe(host);resize();
function applyQuality(level){
  profile=qualityProfile({quality:level,pixelRatio:devicePixelRatio,canvas:!!renderer.isCanvasRenderer});
  antialiasing.setQuality(profile.quality);renderBudget.setProfile(profile);lighting.setQuality(profile);
  surfaces.setQuality(profile.quality);
  const anisotropy=Math.min(renderer.capabilities?.getMaxAnisotropy?.()??1,profile.quality==='high'?8:profile.quality==='medium'?4:1);
  const textures=new Set();
  for(const location of shop?[scene,shop.scene]:[scene])location.traverse(object=>{
    for(const material of Array.isArray(object.material)?object.material:[object.material]){
      for(const map of [material?.map,material?.roughnessMap,material?.normalMap]){
        if(map&&!textures.has(map)){textures.add(map);if(map.anisotropy!==anisotropy){map.anisotropy=anisotropy;map.needsUpdate=true;}}
      }
    }
  });
  host.setAttribute('data-quality',profile.quality);
  host.setAttribute('data-antialias-mode',antialiasing.mode);
  host.setAttribute('data-aa-samples',String(antialiasing.samples));
  host.setAttribute('data-shadow-size',profile.canvas?'0':String(profile.shadowSize));
  host.setAttribute('data-surface-resolution',String(surfaces.stats.resolution));
  host.setAttribute('data-render-pixels',`${renderer.domElement.width}x${renderer.domElement.height}`);
  host.setAttribute('data-pixel-ratio',renderBudget.pixelRatio.toFixed(2));
}
applyQuality(profile.quality);
createQualitySettings({level:profile.quality,onChange:applyQuality});
function cameraUpdate(){orbit.yaw=T.MathUtils.lerp(orbit.yaw,orbit.targetYaw,.10);orbit.pitch=T.MathUtils.lerp(orbit.pitch,orbit.targetPitch,.10);orbit.zoom=T.MathUtils.lerp(orbit.zoom,orbit.targetZoom,.12);orbit.x=T.MathUtils.lerp(orbit.x,orbit.targetX,.10);cameraController.update(orbit,width,height);}
cameraUpdate();
function cameraHome(){orbit.targetYaw=.10;orbit.targetPitch=.39;orbit.targetZoom=width<750?1.5:1;orbit.targetX=width<750?-.8:0;}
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
  if(announce){audio.click();if(!result.ok)say(result.message,'Главная ручка: слева пар, по центру нагрев, справа кофе',4);else say(mode==='heat'?'Нагрев · подача остановлена':mode==='brew'?'Пролив эспрессо':'Пар для молока',mode==='heat'?'Вправо — кофе. Влево — капучинатор':'Чтобы остановить подачу, верни ручку в центр',2.5);}
  return result.ok;
}
function cupNextStep(){
  if(game.mode!=='heat')return 'Верни главную ручку в центр, чтобы остановить подачу';
  if(game.needsWater||game.cupRecipe==='espresso'&&visitors.order?.id==='americano')return 'Долей воду из чайника в этот эспрессо';
  if(game.needsMilk||game.cupRecipe==='espresso'&&visitors.order?.id==='cappuccino')return 'Вспень молоко и добавь его в этот эспрессо';
  return 'Эту чашку можно опорожнить в коробочку «Сброс кофе»';
}
function say(main,sub='',seconds=4){hintUntil=elapsed+seconds;lastInstruction='';cafe.updateStatus(main,sub);statusText.textContent=[main,sub].filter(Boolean).join('. ');}
let lastInstruction='',lastMode='',lastOrder='';
function guide(){
  if(!career.active)return;
  if(elapsed<hintUntil)return;
  let main,sub;
  const wantsWater=game.needsWater||game.cupRecipe==='espresso'&&visitors.order?.id==='americano';
  const wantsMilk=game.needsMilk||game.cupRecipe==='espresso'&&visitors.order?.id==='cappuccino';
  if(game.cupClaimed){main='Спасибо. Заходите ещё.';sub='Новая чашка уже ждёт на стойке';}
  else if(milkPouring){main='Молоко соединяется с кофе';sub='Питчер вернётся на место, когда порция будет готова';}
  else if(waterPouring){main='Добавляем воду к эспрессо';sub='Чайник вернётся на место, когда американо будет готов';}
  else if(game.steaming){main='Молоко превращается в пену';sub='Верни главную круглую ручку в центр, чтобы остановить пар';}
  else if(game.brewing){main='Кофемашина наливает эспрессо';sub='Верни главную круглую ручку в центр, чтобы остановить пролив';}
  else if(game.mode!=='heat'&&(game.coffeeReady||game.foamReady)){main='Верни регулятор в центр';sub=game.mode==='steam'?'Молоко можно будет перелить после остановки пара':'После пролива можно отдать эспрессо или добавить воду либо молоко';}
  else if(game.coffeeReady&&wantsWater){main='Для американо нужна вода';sub='Перенеси чайник «ВОДА» над этим эспрессо и отпусти';}
  else if(game.coffeeReady&&wantsMilk&&game.foamReady){main='Добавь вспененное молоко';sub='Перенеси питчер над этим эспрессо и отпусти';}
  else if(game.coffeeReady&&wantsMilk&&game.pitcherMilk<.01){main='Теперь понадобится молоко';sub='Нажми бутылку «МОЛОКО», когда питчер стоит на своём месте';}
  else if(game.coffeeReady&&wantsMilk&&!pitcherDocked()){main='Поднеси питчер к капучинатору';sub='Поставь его под паровую трубку справа от машинки';}
  else if(game.coffeeReady&&wantsMilk){main='Вспень молоко';sub='Поверни главный круглый регулятор влево, к значку пара';}
  else if(game.canServe&&visitors.order&&!game.matchesOrder(visitors.order.id)){main=`Гость ждёт ${visitors.order.label.toLowerCase()}`;sub=`В чашке ${game.recipe.label.toLowerCase()}. ${cupNextStep()}`;}
  else if(game.canServe){main=`${game.recipe.label} готов`;sub=width<750?'Поднос справа. Веди чашку к краю экрана':'Перетяни чашку на поднос «Выдача»';}
  else if(game.spent){main='Освободи рожок';sub=game.mounted?'Потяни ручку влево и сними рожок':'Поднеси рожок к коробочке «Сброс кофе»';}
  else if(!game.power){main='Открой свою кофейню';sub='Нажми выключатель справа внизу машинки';}
  else if(game.heat<1){main='Машинка просыпается';sub='Оставь ручку по центру и займись помолом';}
  else if(game.grinding){main='Помол в твоих руках';sub='Нажми чёрную клавишу ещё раз, когда кофе будет достаточно';}
  else if(game.mounted&&!game.locked){main='Закрепи рожок';sub='Возьми ручку и потяни её вправо';}
  else if(game.mounted&&game.locked&&!cupDocked()){main='Подставь чашку';sub='Перетяни её на поддон под рожок';}
  else if(game.mounted&&game.locked){main=game.cupFill>.005?'Продолжи кофейный пролив':'Можно наливать эспрессо';sub='Поверни главный круглый регулятор вправо, к значку чашки';}
  else if(game.tamped>=.86&&game.basket>=.28){main='Вставь рожок в машинку';sub='Перенеси под головку и поверни ручку вправо';}
  else if(game.basket>=.28){main='Теперь немного аккуратности';sub='Поднеси темпер к рожку и потяни вниз';}
  else if(game.dose>.08){main='Пересыпь помол в рожок';sub='Сними верхнюю прозрачную чашу и задержи её над корзиной';}
  else if(!doseDocked()){main='Верни чашу на кофемолку';sub='Поставь прозрачную чашу сверху на чёрный корпус';}
  else{main='Всё начинается с зерна';sub='Нажми чёрную клавишу на передней стороне кофемолки';}
  const key=main+'|'+sub;if(key!==lastInstruction){lastInstruction=key;cafe.updateStatus(main,sub);statusText.textContent=main+'. '+sub;}
}
function wakeAudio(){if(audio.enabled)audio.unlock();}
function clickAction(kind){
  if(!career.active)return;
  wakeAudio();
  if(kind==='board'){boardInspect=!boardInspect;audio.click();}
  else if(kind==='power'){game.togglePower();audio.power();say(game.power?'Машинка включена':'Машинка отдыхает',game.power?'Нагрев — среднее положение главной ручки':'Нажми выключатель, когда захочется продолжить',2.5);}
  else if(kind==='grind'){const r=game.toggleGrinder(doseDocked());if(!r.ok)say(r.message,'Прозрачная чаша снимается с верхней части кофемолки');else audio.click();}
  else if(kind==='steam')say('Капучинатор справа от машинки','Питчер — под трубку. Главную круглую ручку поверни влево; центр останавливает пар',5);
  else if(kind==='milk'){const r=game.fillPitcher(pitcherAtRefill());if(!r.ok)say(r.message,'Поднеси питчер к бутылке молока');else{audio.click();say('Молоко в питчере','Поставь его под трубку и поверни главную ручку влево',3);}}
  else if(kind==='menu'){const recipe=DRINKS[menuPage++%DRINKS.length];say(`Меню · ${recipe.label}`,recipe.water?'Приготовь эспрессо, затем налей воду из чайника':recipe.milk?'Приготовь эспрессо, вспень молоко и налей его в чашку':'Приготовь эспрессо и отдай гостю',18);boardInspect=true;}
  else if(kind==='sound'){audio.setEnabled(!audio.enabled);cafe.setSound(audio.enabled);if(audio.enabled)audio.unlock().then(()=>audio.click());say(audio.enabled?'Кофейня звучит':'Немного тишины','Радио включает и выключает звуки',2.7);}
  else if(kind==='help'){
    const help=[['Три положения одной ручки','Слева — пар, по центру — нагрев, справа — пролив эспрессо'],['Всё можно взять руками','Чашу с помолом сними с кофемолки и держи над рожком. Темпер прижми вниз'],['Машинка готовит только эспрессо','Ручка вправо запускает пролив. Верни её в центр, чтобы остановить'],['Американо: добавь воду','После эспрессо перенеси чайник «ВОДА» над чашкой и отпусти'],['Капучино: вспень молоко','Питчер с молоком — под трубку. Ручку влево, затем обратно в центр'],['Последний штрих','Перелей вспененное молоко в тот же эспрессо — получится капучино'],['Оглянись вокруг','Двигай пустое место. Колесо или два пальца — приближение']][helpPage++%7];say(...help,15);boardInspect=true;
  }else if(kind==='knock')say('Здесь освобождают рожок','Возьми рожок и поднеси его к резиновой перекладине');
  else if(kind==='serve')say(visitors.order?`Для гостя: ${visitors.order.label.toLowerCase()}`:'Место для твоей чашки',visitors.order?recipeNote(visitors.order):'Гость скоро подойдёт');
  else if(kind==='group')say('Сюда вставляется рожок','Сначала наполни его и утрамбуй кофе');
}

// The only interaction targets are meshes in the room.
function pick(x,y){
  ray(x,y);const hits=raycaster.intersectObjects([models.root,cafe.root,mountTarget],true);
  for(const h of hits){let visible=true;for(let o=h.object;o;o=o.parent){if(!o.visible){visible=false;break;}}if(!visible)continue;if(h.object.material?.opacity===0&&!h.object.parent?.userData.action&&!h.object.userData.action)continue;let o=h.object;while(o){if(o.userData.cafeVisitorOwned)return null;if(o.userData.action)return {kind:o.userData.action,object:o,point:h.point};o=o.parent;}if(h.object.material?.transparent!==true)break;}
  // On small screens the hit tolerance follows the real switches, with no floating buttons.
  if(width<750){let best=null,bestDist=26;const targets=[['power',models.powerSwitch],['mode',models.knob],['grind',models.grindLever],['steam',models.steamKnob],['milk',models.milkBottle],['pitcher',models.milkPitcher],['water',models.waterKettle],['dose',models.doseCup],['filter',models.portafilter],['tamper',models.tamper]];if(activeCup&&!game.cupClaimed)targets.push(['cup',activeCup]);for(const [kind,object] of targets){const point=object.userData.pickPoint?object.localToWorld(object.userData.pickPoint.clone()):world(object);if(kind==='cup'||kind==='pitcher'||kind==='water')point.y+=.38;if(kind==='tamper')point.y+=.30;if(kind==='milk')point.y+=.6;const p=screen(point),d=Math.hypot(p.x-x,p.y-y);if(p.z<1&&d<bestDist){best={kind,object,point};bestDist=d;}}return best;}
  return null;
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
function startGrab(kind,object,x,y){
  if(!career.active)return null;
  if(kind==='cup'&&milkPouring){say('Молоко ещё льётся','Дождись окончания или подними питчер');return null;}
  if(kind==='cup'&&waterPouring){say('Вода ещё льётся','Дождись окончания или подними чайник');return null;}
  if(kind==='cup'&&(game.brewing||game.cupClaimed)){say('Сначала останови пролив','Верни главную круглую ручку в центр');return null;}
  if(kind==='filter'&&game.brewing){say('Сначала останови пролив','Верни главную круглую ручку в центр');return null;}
  const wasAutoPour=kind==='pitcher'&&milkPouring||kind==='water'&&waterPouring;
  if(kind==='dose')game.grinding=false;
  if(kind==='pitcher'){game.steaming=false;milkPouring=false;}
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
    if(models.portafilter.rotation.y>=-.07){if(!game.locked)audio.lock();game.lock();models.portafilter.rotation.y=0;say('Рожок закреплён','Поверни главную круглую ручку вправо, к значку чашки',2);}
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
  if(d.target==='tamp'){d.tampAttached=true;d.pressStart=y;d.startX=x;models.updateGrounds(game.basket,game.tamped,game.spent);const f=world(models.portafilter);setWorld(d.object,new T.Vector3(f.x,f.y+models.grounds.userData.surfaceY+.002,f.z));say('Прижми темпер','Потяни его вниз, не отпуская',5);}
  if(d.target==='mount'){setWorld(models.portafilter,mount);models.portafilter.rotation.set(0,-.65,0);}
}
function endGrab(cancel=false){
  const d=drag;if(!d)return;
  if(d.type==='dial'){if(cancel){models.knob.rotation.z=d.startAngle;drag=null;return;}const mode=d.moved?modeFromAngle(models.knob.rotation.z):d.tapMode;drag=null;selectMachineMode(mode);return;}
  if(d.type==='switch'){if(!cancel&&Math.hypot(d.lastX-d.startX,d.lastY-d.startY)<12)clickAction(d.kind);drag=null;return;}
  if(d.type==='view'){drag=null;return;}
  if(d.type==='twist'){if(game.mounted){setWorld(models.portafilter,mount);models.portafilter.rotation.y=game.locked?0:Math.max(-.90,models.portafilter.rotation.y);}drag=null;return;}
  if(d.type!=='grab'){drag=null;return;}
  if(cancel){setWorld(d.object,d.wasAutoPour?homes[d.kind]:d.startWorld);d.object.rotation.z=0;if(d.kind==='pitcher'||d.kind==='water')d.object.rotation.set(0,0,0);drag=null;return;}
  if(!d.moved&&d.wasAutoPour){setWorld(d.object,homes[d.kind]);d.object.rotation.set(0,0,0);say('Наливание остановлено',game.canServe?'Напиток готов к выдаче':`Поднеси ${d.kind==='water'?'чайник':'питчер'} к чашке ещё раз, чтобы продолжить`,3);drag=null;return;}
  if(!d.moved){say(d.kind==='tamper'?'Возьми темпер и потяни':'Предмет можно перенести',d.kind==='tamper'?'Поднеси к рожку, затем прижми вниз':'Удерживай мышь или палец и двигай');drag=null;return;}
  if(d.kind==='tamper'&&d.tampAttached){if(game.tamped>=.86)setWorld(d.object,homes.tamper);else{const f=world(models.portafilter);setWorld(d.object,new T.Vector3(f.x,f.y+models.grounds.userData.surfaceY+.002,f.z));}d.object.rotation.set(0,0,0);}
  else if(d.target==='mount'&&game.install()){setWorld(models.portafilter,mount);models.portafilter.rotation.set(0,-.65,0);say('Рожок на месте','Возьми ручку и поверни её вправо',4);}
  else if(d.target==='knock'&&game.knock()){audio.tamp();setWorld(d.object,homes.filter);d.object.rotation.set(0,0,0);say('Рожок снова чистый','Можно начинать следующую чашку',3);}
  else if(d.target==='discardDose'){game.emptyDose();setWorld(d.object,homes.dose);d.object.rotation.set(0,0,0);audio.tamp();say('Молотый кофе выброшен','Зёрна уже учтены в расходах смены',3);}
  else if(d.target==='discard'){game.discardCup();setWorld(d.object,homes.cup);d.object.rotation.set(0,0,0);lastRejection='';audio.click();say('Чашка снова пустая','Очисти рожок и приготовь новый эспрессо',4);}
  else if(d.target==='serve'&&game.canServe){setWorld(d.object,cafe.serviceSpot);d.object.rotation.set(0,0,0);say('Чашка для гостя','Гость заберёт её с подноса',3);}
  else if(d.target==='serve'){restObject(d.kind,d.object,d.startWorld);say(game.mode!=='heat'?'Сначала верни ручку в центр':game.needsWater?'Долей воду':game.needsMilk?'Долей вспененное молоко':'Напиток ещё не готов',game.mode!=='heat'||game.coffeeReady?cupNextStep():'Верни чашку под рожок и поверни регулятор вправо');}
  else if(d.target==='cup'){setWorld(d.object,homes.cup);d.object.rotation.set(0,0,0);audio.click();}
  else if(d.target==='dock'){setWorld(d.object,homes.dose);d.object.rotation.set(0,0,0);}
  else if(d.kind==='dose'&&d.target==='dose'){setWorld(d.object,homes.dose);d.object.rotation.set(0,0,0);}
  else if(d.target==='steamDock'){setWorld(d.object,steamDock);d.object.rotation.set(0,0,0);say(game.pitcherMilk>.01?'Питчер под капучинатором':'В питчере пока нет молока',game.pitcherMilk>.01?'Поверни главный круглый регулятор влево, к значку пара':'Поднеси его к бутылке «МОЛОКО»',3);}
  else if(d.target==='milkFill'){const r=game.fillPitcher(true);setWorld(d.object,homes.pitcher);d.object.rotation.set(0,0,0);say(r.ok?'Питчер наполнен':r.message,'Поставь его под паровую трубку',3);}
  else if(d.target==='pitcherHome'){setWorld(d.object,homes.pitcher);d.object.rotation.set(0,0,0);}
  else if(d.target==='milkPour'){if(game.canPourMilk){milkPouring=true;positionMilkPitcher();say('Добавляем вспененное молоко','Эспрессо превращается в капучино',2);}else{setWorld(d.object,homes.pitcher);d.object.rotation.set(0,0,0);}}
  else if(d.target==='waterPour'){if(game.canPourWater){waterPouring=true;positionWaterKettle();say('Добавляем воду к эспрессо','Так получается американо',2);}else{setWorld(d.object,homes.water);d.object.rotation.set(0,0,0);}}
  else if(d.target==='waterHome'||d.target==='waterBlocked'){
    setWorld(d.object,homes.water);d.object.rotation.set(0,0,0);
    if(d.target==='waterBlocked')say(game.mode!=='heat'?'Сначала верни главную ручку в центр':!game.coffeeReady?'Сначала приготовь эспрессо':game.cupMilk+game.cupFoam>0?'В этой чашке уже есть молоко':'Воды уже достаточно',game.mode!=='heat'?'По центру — нагрев, без подачи кофе и пара':'Для американо воду добавляют в эспрессо без молока',3);
  }
  else if(d.target==='milkBlocked'){setWorld(d.object,homes.pitcher);d.object.rotation.set(0,0,0);say(game.mode!=='heat'?'Сначала верни главную ручку в центр':!game.coffeeReady?'Сначала приготовь эспрессо':game.cupWater>0?'В этой чашке уже есть вода':!game.foamReady?'Сначала вспень молоко':'Молока уже достаточно',game.mode!=='heat'?'По центру — нагрев, без подачи кофе и пара':!game.foamReady?'Питчер под трубку; главную ручку влево, затем в центр':'Для капучино молоко добавляют в эспрессо без воды',3);}
  else restObject(d.kind,d.object,world(d.object));
  drag=null;
}

const pointers=new Map();let pinchDistance=0,lastTap=0;
renderer.domElement.addEventListener('pointerdown',e=>{
  if(!career.active)return;
  if(!ready)return;e.preventDefault();host.focus({preventScroll:true});wakeAudio();
  const x=e.clientX,y=e.clientY;pointers.set(e.pointerId,{x,y});renderer.domElement.setPointerCapture(e.pointerId);
  if(pointers.size>1){endGrab(true);const ps=[...pointers.values()];pinchDistance=Math.hypot(ps[0].x-ps[1].x,ps[0].y-ps[1].y);return;}
  const hit=pick(x,y);
  if(boardInspect&&hit?.kind!=='board')boardInspect=false;
  if(hit){const kind=hit.kind;
    if(['dose','filter','tamper','cup','pitcher','water'].includes(kind)){const o=kind==='cup'?activeCup:movable[kind];if(o)drag=startGrab(kind,o,x,y);}
    else if(kind==='mode')drag={type:'dial',kind,startX:x,startY:y,lastX:x,lastY:y,startAngle:models.knob.rotation.z,startMode:game.mode,tapMode:modeAtPointer(x),moved:false};
    else drag={type:'switch',kind,startX:x,startY:y,lastX:x,lastY:y,moved:false};
  }else{drag={type:'view',startX:x,startY:y,lastX:x,lastY:y,moved:false};if(performance.now()-lastTap<300)cameraHome();lastTap=performance.now();}
});
renderer.domElement.addEventListener('pointermove',e=>{
  if(!career.active)return;
  const x=e.clientX,y=e.clientY;
  if(!pointers.has(e.pointerId)){const hit=pick(x,y);hover=hit?.kind;renderer.domElement.style.cursor=hit?(['dose','filter','tamper','cup','pitcher','water'].includes(hit.kind)?'grab':'pointer'):'grab';return;}
  pointers.set(e.pointerId,{x,y});
  if(pointers.size>1){const ps=[...pointers.values()],d=Math.hypot(ps[0].x-ps[1].x,ps[0].y-ps[1].y);if(pinchDistance)orbit.targetZoom=T.MathUtils.clamp(orbit.targetZoom*d/pinchDistance,.7,2.5);pinchDistance=d;return;}
  if(!drag)return;
  if(drag.type==='view'){orbit.targetX=T.MathUtils.clamp(orbit.targetX-(x-drag.lastX)*.018/orbit.zoom,-4,4);orbit.targetPitch=T.MathUtils.clamp(orbit.targetPitch+(y-drag.lastY)*.002,.20,.72);drag.lastX=x;drag.lastY=y;drag.moved=true;}
  else if(drag.type==='dial'){drag.lastX=x;drag.lastY=y;const delta=(x-drag.startX)*.014-(y-drag.startY)*.004;if(Math.abs(delta)>.06)drag.moved=true;models.knob.rotation.z=T.MathUtils.clamp(drag.startAngle-delta,-.92,.92);}
  else if(drag.type==='switch'){drag.lastX=x;drag.lastY=y;}
  else moveGrab(drag,x,y);
});
function release(e){if(!pointers.has(e.pointerId))return;pointers.delete(e.pointerId);if(!pointers.size){endGrab(e.type==='pointercancel');pinchDistance=0;}}
renderer.domElement.addEventListener('pointerup',release);renderer.domElement.addEventListener('pointercancel',release);
renderer.domElement.addEventListener('wheel',e=>{e.preventDefault();if(career.active)orbit.targetZoom=T.MathUtils.clamp(orbit.targetZoom-e.deltaY*.001,.7,2.5);},{passive:false});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());
function pauseMachinery(){endGrab(true);game.grinding=false;selectMachineMode('heat',false);audio.stopAll();}
document.addEventListener('visibilitychange',()=>{if(document.hidden){pauseMachinery();career.save();}previousTime=performance.now();renderBudget.reset();});
window.addEventListener?.('pagehide',()=>{pauseMachinery();career.save();});
host.addEventListener('keydown',e=>{if(!career.active)return;if(e.key==='Escape'){pauseMachinery();boardInspect=false;}else if(e.key.toLowerCase()==='h')clickAction('help');else if(e.key.toLowerCase()==='m')clickAction('menu');else if(e.key==='Home')cameraHome();else if(e.key==='+'||e.key==='=')orbit.targetZoom=Math.min(2.5,orbit.targetZoom+.1);else if(e.key==='-')orbit.targetZoom=Math.max(.7,orbit.targetZoom-.1);});
renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();ready=false;audio.stopAll();const l=document.getElementById('loading');l.hidden=false;l.classList.remove('leaving');l.innerHTML='<span class="cup-mark">☕</span><p>Обнови страницу, чтобы вернуться в кофейню.</p>';});

// Coffee grains, two espresso streams, and steam belong to the scene too.
const grainPositions=new Float32Array(120*3),grainGeometry=new T.BufferGeometry();grainGeometry.setAttribute('position',new T.BufferAttribute(grainPositions,3));
const grains=new T.Points(grainGeometry,new T.PointsMaterial({color:0x5b371f,size:.026}));grains.frustumCulled=false;grains.visible=false;scene.add(grains);
const streams=new T.Group();scene.add(streams);streams.visible=false;
for(const dx of [-.16,.16]){const m=new T.Mesh(new T.CylinderGeometry(.016,.022,1,8),new T.MeshStandardMaterial({color:0x794923,roughness:.27}));m.position.x=mount.x+dx;m.position.z=mount.z+.015;streams.add(m);}
const steamCanvas=document.createElement('canvas');steamCanvas.width=64;steamCanvas.height=64;const st=steamCanvas.getContext('2d'),sg=st.createRadialGradient(32,32,0,32,32,32);sg.addColorStop(0,'rgba(255,248,226,.5)');sg.addColorStop(1,'rgba(255,248,226,0)');st.fillStyle=sg;st.fillRect(0,0,64,64);
const steamPositions=new Float32Array(22*3),steamGeometry=new T.BufferGeometry();steamGeometry.setAttribute('position',new T.BufferAttribute(steamPositions,3));
const steam=new T.Points(steamGeometry,new T.PointsMaterial({map:new T.CanvasTexture(steamCanvas),size:.23,transparent:true,opacity:.25,depthWrite:false}));steam.frustumCulled=false;steam.visible=false;scene.add(steam);
const frotherPositions=new Float32Array(28*3),frotherGeometry=new T.BufferGeometry();frotherGeometry.setAttribute('position',new T.BufferAttribute(frotherPositions,3));
const frotherSteam=new T.Points(frotherGeometry,new T.PointsMaterial({map:new T.CanvasTexture(steamCanvas),size:.31,transparent:true,opacity:.63,depthWrite:false}));frotherSteam.frustumCulled=false;frotherSteam.visible=false;scene.add(frotherSteam);
const milkStream=new T.Mesh(new T.CylinderGeometry(.024,.018,1,10),new T.MeshStandardMaterial({color:0xfff7ed,roughness:.5}));milkStream.visible=false;scene.add(milkStream);
const waterStream=new T.Mesh(new T.CylinderGeometry(.019,.014,1,10),new T.MeshStandardMaterial({color:0xb9dde8,roughness:.16,transparent:true,opacity:.78}));waterStream.visible=false;scene.add(waterStream);
const milkStreamUp=new T.Vector3(0,1,0);
const coffeeColor=new T.Color('#d0a36a'),milkyColor=new T.Color('#ecd3bb'),americanoColor=new T.Color('#8f5c3b');
const targetRing=new T.Mesh(new T.TorusGeometry(.48,.022,8,40),new T.MeshBasicMaterial({color:0xf4d68b,transparent:true,opacity:.72,depthTest:false}));targetRing.rotation.x=-Math.PI/2;targetRing.visible=false;targetRing.renderOrder=200;scene.add(targetRing);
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
function finishMilkPour(){milkPouring=false;setWorld(models.milkPitcher,homes.pitcher);models.milkPitcher.rotation.set(0,0,0);say(game.canServe?`${game.recipe.label} готов`:'Добавь ещё немного молока',game.canServe?'Перенеси чашку на поднос выдачи':'Наполни питчер, вспень молоко и продолжи',3);}
function positionWaterKettle(){if(!activeCup)return;const p=world(activeCup);setWorld(models.waterKettle,new T.Vector3(p.x,p.y+.88,p.z-.90));models.waterKettle.rotation.set(.95,0,0);}
function finishWaterPour(){waterPouring=false;setWorld(models.waterKettle,homes.water);models.waterKettle.rotation.set(0,0,0);say(game.canServe?'Американо готов':'Долей воду к эспрессо',game.canServe?'Перенеси чашку на поднос выдачи':'Поднеси чайник к чашке ещё раз',3);}
function newCup(){const next=cupTemplate.clone(true);next.userData={action:'cup'};models.root.add(next);setWorld(next,freshCupSpot.clone().add(new T.Vector3(0,.12,0)));const nextLiquid=next.getObjectByName('espresso-surface');nextLiquid.material=nextLiquid.material.clone();nextLiquid.visible=false;nextLiquid.position.y=.16;activeCup=next;liquid=nextLiquid;cupFoam=next.getObjectByName('milk-foam');cupFoam.visible=false;game.newCup();lastRejection='';tween(.45,t=>setWorld(next,new T.Vector3(freshCupSpot.x,freshCupSpot.y+.12*(1-t),freshCupSpot.z)));say('Ещё один маленький ритуал',game.spent?'Сними рожок и освободи его в нок-бокс':'Чистая чашка ждёт на стойке',4);}
let shiftUI=null,activeShiftNumber=null,lastCareerView='';
function renderCareer(force=false){
  const key=`${career.phase}|${Math.ceil(career.remaining||0)}`;
  if(!force&&key===lastCareerView)return;
  lastCareerView=key;
  const snapshot=career.snapshot();shiftUI?.render(snapshot);
  cafe.setShift(snapshot.phase==='shift'?snapshot.shift:null);
  host.setAttribute('data-shift-phase',snapshot.phase);
  host.setAttribute('data-shift-remaining',String(Math.ceil(snapshot.shift?.remaining||0)));
  host.setAttribute('data-shift-sold',String(snapshot.shift?.sold||0));
  host.setAttribute('data-shift-revenue',String(snapshot.shift?.revenue||0));
}
function visitorLeft(event){
  if(!career.active)return;
  career.recordLost(event.reason);renderCareer(true);
  if(event.reason==='timeout')say('Гость не дождался и ушёл','Следующий заказ будет случайным. Подготовь рожок заранее',4);
}
function resetWorktop(){
  pauseMachinery();pointers.clear();pinchDistance=0;tweens.length=0;
  visitors.reset({open:false});
  if(activeCup&&!activeCup.userData.cafeVisitorOwned){activeCup.removeFromParent();activeCup.getObjectByName('espresso-surface')?.material.dispose();}
  game.reset();milkPouring=false;waterPouring=false;
  for(const [kind,object] of Object.entries(movable)){setWorld(object,homes[kind]);object.rotation.set(0,0,0);}
  const next=cupTemplate.clone(true);next.userData={action:'cup'};models.root.add(next);setWorld(next,homes.cup);
  activeCup=next;liquid=next.getObjectByName('espresso-surface');liquid.material=liquid.material.clone();liquid.visible=false;liquid.position.y=.16;
  cupFoam=next.getObjectByName('milk-foam');cupFoam.visible=false;
  boardInspect=false;cafe.statusBoard.position.copy(boardHome.position);cafe.statusBoard.quaternion.copy(boardHome.quaternion);
  lastInstruction='';lastMode='';lastOrder='';lastRejection='';hintUntil=0;
  targetRing.visible=false;lastGrind=lastBrew=lastSteam=false;
  scene.updateMatrixWorld(true);drawState(0);
}
function startShift(){
  if(!career.startShift()){renderCareer(true);return false;}
  resetWorktop();activeShiftNumber=career.snapshot().shift.number;
  visitors.setOpen(true);cameraHome();previousTime=performance.now();renderBudget.reset();
  renderCareer(true);guide();host.focus({preventScroll:true});return true;
}
function finishShift(reason='manual'){
  if(activeShiftNumber===null)return career.report;
  pauseMachinery();pointers.clear();pinchDistance=0;tweens.length=0;
  const report=career.endShift(reason);activeShiftNumber=null;
  visitors.reset({open:false});
  // A cup already accepted by a guest was paid at the ownership transfer. Reset
  // must dispose it without firing another pickup callback or creating a sale.
  if(activeCup?.userData.cafeVisitorOwned){activeCup=null;liquid=null;cupFoam=null;}
  game.power=false;game.heat=0;boardInspect=false;targetRing.visible=false;
  drawState(0);syncSounds();renderCareer(true);
  say('Смена завершена','Итоги и расходы — в отчёте смены',4);return report;
}
function returnToMenu(){career.returnToMenu();renderCareer(true);}
function enterShop(){
  if(career.phase!=='menu')return false;
  if(!shop){
    shop=createShopExperience(T,{host,career,canvas:profile.canvas,onExit:leaveShop,onStatus:message=>{statusText.textContent=message;}});
    shop.scene.environment=scene.environment;
    shop.scene.environmentIntensity=.55;
    surfaces.apply(shop.scene);
    if(!profile.canvas){
      const preserve=new Set();
      for(const root of [...shop.world.interactiveRoots,shop.world.basket,shop.world.checkoutPanel,shop.world.exitPanel])root?.traverse(object=>preserve.add(object));
      batchStaticMeshes(T,shop.world.root,preserve);
    }
    shop.resize(width,height);applyQuality(profile.quality);
  }
  if(!career.enterShop())return false;
  pauseMachinery();pointers.clear();pinchDistance=0;
  shop.enter();previousTime=performance.now();renderBudget.reset();
  renderCareer(true);host.setAttribute('data-location','shop');host.focus({preventScroll:true});
  renderer.domElement.setAttribute('aria-label','Продуктовый магазин: интерактивная сцена с корзиной, полками и кассой самообслуживания');
  return true;
}
function leaveShop(){
  if(career.phase!=='shop')return false;
  shop?.leave();career.leaveShop();
  previousTime=performance.now();renderBudget.reset();renderCareer(true);
  host.setAttribute('data-location','cafe');
  renderer.domElement.setAttribute('aria-label','Интерактивная сцена кофейни');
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
  if(accepted){game.claimCup(orderId);career.recordSale(orderToken,orderId);audio.success();say(`Заказ оплачен · ${price} ₽`,'Гость заберёт чашку и устроится за столиком',4);renderCareer(true);}
}
let lastGrind=false,lastBrew=false,lastSteam=false;
function syncSounds(){if(game.grinding!==lastGrind){if(game.grinding)audio.startLoop('grind');else audio.stopLoop('grind');lastGrind=game.grinding;}if(game.brewing!==lastBrew){if(game.brewing)audio.startLoop('pour');else audio.stopLoop('pour');lastBrew=game.brewing;}if(game.steaming!==lastSteam){if(game.steaming)audio.startLoop('steam');else audio.stopLoop('steam');lastSteam=game.steaming;}if(audio.enabled){if(game.grinding)audio.startLoop('grind');if(game.brewing)audio.startLoop('pour');if(game.steaming)audio.startLoop('steam');}}
function drawState(dt){
  models.powerSwitch.userData.rocker.rotation.x=game.power?.14:-.1;
  models.powerLed.material.color.set(game.power?'#7fbcd8':'#27372e');models.powerLed.material.emissiveIntensity=game.power?1:0;
  models.readyLed.material.color.set(game.heat>=1?'#81cf71':'#344831');models.readyLed.material.emissiveIntensity=game.power?(game.heat>=1?1.0:.18+.16*Math.sin(elapsed*5)):0;
  if(drag?.type!=='dial')models.knob.rotation.z=T.MathUtils.lerp(models.knob.rotation.z,machineModes[game.mode].angle,.16);
  models.grindLever.rotation.x=T.MathUtils.lerp(models.grindLever.rotation.x,game.grinding?-.10:0,.15);models.grinderRotor.rotation.y+=game.grinding?dt*20:0;
  models.steamKnob.userData.dial.rotation.z=T.MathUtils.lerp(models.steamKnob.userData.dial.rotation.z,game.steaming?-.75:0,.17);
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
function animateBoard(dt){
  const board=cafe.statusBoard,f=reduced?1:1-Math.exp(-dt*12);let destination=boardHome.position,rotation=boardHome.quaternion;
  if(boardInspect){const desiredWidth=Math.min(width*.86,760),distance=3.65*height/(2*Math.tan(T.MathUtils.degToRad(camera.fov/2))*desiredWidth);destination=camera.position.clone().add(camera.getWorldDirection(v()).multiplyScalar(distance));rotation=camera.quaternion;}
  board.position.lerp(destination,f);board.quaternion.slerp(rotation,f);
  const raised=boardInspect||board.position.distanceTo(boardHome.position)>.025;
  board.getObjectByName('status-board-backing').renderOrder=raised?300:-820;
  board.getObjectByName('status-board-text').renderOrder=raised?301:-819;
}
let lastRenderReport=-1;
function frame(time){
  requestAnimationFrame(frame);
  if(document.hidden||!ready){previousTime=time;renderBudget.reset();return;}
  if(!renderBudget.shouldRender(time))return;
  const frameInterval=time-previousTime;
  const activeSeconds=Math.max(0,frameInterval/1000);
  const dt=Math.min(.1,activeSeconds);previousTime=time;elapsed+=dt;
  if(shop?.active){
    shop.update(dt,elapsed);antialiasing.render(shop.scene,shop.camera);
    if(elapsed-lastRenderReport>1){
      lastRenderReport=elapsed;
      host.setAttribute('data-render-pixels',`${renderer.domElement.width}x${renderer.domElement.height}`);
      host.setAttribute('data-pixel-ratio',renderBudget.pixelRatio.toFixed(2));
      host.setAttribute('data-draw-calls',String(renderer.info.render.calls));
      host.setAttribute('data-triangles',String(renderer.info.render.triangles));
    }
    return;
  }
  const patienceDt=career.active?Math.min(activeSeconds,career.remaining):0;
  let visitorsAdvanced=false;
  if(career.active){
    // A guest whose deadline falls inside the final interval must leave before
    // the report settles. Payment remains below tick(), so closing wins ties.
    if(!career.exhaustedResource){visitors.update(Math.min(dt,patienceDt),elapsed,{patienceDt});visitorsAdvanced=true;}
    career.tick(activeSeconds);if(!career.active)finishShift(career.report?.reason||'time');
  }
  let edgePan=false;
  if(drag?.type==='grab'&&drag.moved&&!drag.target&&!drag.tampAttached&&width<750){const edge=Math.min(42,width*.11);const direction=drag.lastX<edge?-1:drag.lastX>width-edge?1:0;if(direction){orbit.targetX=T.MathUtils.clamp(orbit.targetX+direction*dt*3,-4,4);edgePan=true;}}
  cameraUpdate();animateBoard(dt);if(edgePan)moveGrab(drag,drag.lastX,drag.lastY);
  if(career.active){
    game.update(dt,{doseDocked:doseDocked(),cupDocked:cupDocked(),pitcherDocked:pitcherDocked()});
    if(drag?.kind==='dose'&&drag.target==='dose')game.transfer(dt*.75);
    if(drag?.kind==='pitcher'&&drag.target==='milkPour')game.pourMilk(dt*.30);
    if(drag?.kind==='water'&&drag.target==='waterPour')game.pourWater(dt*.34);
    if(milkPouring){positionMilkPitcher();const added=game.pourMilk(dt*.30);if(!game.needsMilk||!game.foamReady||added===0)finishMilkPour();}
    if(waterPouring){positionWaterKettle();const added=game.pourWater(dt*.34);if(!game.needsWater||added===0)finishWaterPour();}
    if(career.exhaustedResource)finishShift('resources');
  }
  for(let i=tweens.length-1;i>=0;i--){const t=tweens[i],p=Math.min(1,(elapsed-t.start)/t.duration);t.update(p*p*(3-2*p));if(p===1){tweens.splice(i,1);t.done?.();}}
  if(!visitorsAdvanced)visitors.update(dt,elapsed,{patienceDt:0});street.update(dt,elapsed);
  cafe.update(dt,elapsed,{doorOpen:visitors.doorOpen});lighting.update(elapsed);atmosphere.update(dt,elapsed);
  offerCup();drawState(dt);syncSounds();
  const mode=machineModes[game.mode].label;if(mode!==lastMode){cafe.setMode(mode);models.setModeLabel(mode);lastMode=mode;}
  const order=!career.active?'Кофейня закрыта':visitors.phase==='collect'?'Спасибо!':visitors.order?.label||'Гость скоро придёт',orderSub=!career.active?'Начни новую смену в меню':visitors.phase==='collect'?'Заказ оплачен':visitors.order?`${recipeNote(visitors.order)} · ${visitors.order.price} ₽`:'Меню — в книжке на стойке';if(order+'|'+orderSub!==lastOrder){cafe.setOrder(order,orderSub);lastOrder=order+'|'+orderSub;}
  guide();renderCareer();antialiasing.render(scene,camera);
  if(elapsed-lastRenderReport>1){
    lastRenderReport=elapsed;
    host.setAttribute('data-render-pixels',`${renderer.domElement.width}x${renderer.domElement.height}`);
    host.setAttribute('data-pixel-ratio',renderBudget.pixelRatio.toFixed(2));
    host.setAttribute('data-antialias-mode',antialiasing.mode);
    host.setAttribute('data-draw-calls',String(renderer.info.render.calls));
    host.setAttribute('data-triangles',String(renderer.info.render.triangles));
    host.setAttribute('data-door-open',String(visitors.doorOpen));
    host.setAttribute('data-visitor-phase',visitors.phase);
  }
}
shiftUI=createShiftUI({onStart:startShift,onContinue:returnToMenu,onEnd:()=>finishShift('manual'),onShop:enterShop});
host.setAttribute('data-location','cafe');
cafe.setSound(false);say('Кофейня ждёт открытия','Начни четырёхминутную смену в меню');renderCareer(true);requestAnimationFrame(frame);
document.getElementById('loading').classList.add('leaving');setTimeout(()=>document.getElementById('loading').hidden=true,500);
