import {CafeCareer} from './cafe-shift.js?v=20261129-shop';
import {createQualitySettings,readQuality} from './quality-settings.js?v=20261130-session';
import {createShiftUI} from './shift-ui.js?v=20261130-shift-timer';

const career=new CafeCareer();
const host=document.getElementById('scene');
const loading=document.getElementById('loading');
const loadingText=loading.querySelector('p');
const menu=document.getElementById('career-overlay');
const settings=document.getElementById('quality-controls');
const launchError=document.getElementById('launch-error');
const fpsCounter=document.getElementById('fps-counter');
let graphics=readQuality(),showFps=false,fps=null;
let runtime=null,cafeFactory=null,shopFactory=null,busy=false;

const ui=createShiftUI({
  onStart:()=>openScene('cafe'),
  onShop:()=>openScene('shop'),
  onContinue(){career.returnToMenu();renderCareer(career.snapshot());},
  onEnd:()=>runtime?.finishShift()
});

function updateFps(){
  fpsCounter.hidden=!showFps||fps===null||!(career.active||career.phase==='shop');
  if(!fpsCounter.hidden)fpsCounter.textContent=`${Math.round(fps)} FPS`;
}
function renderCareer(snapshot){
  ui.render(snapshot);
  host.setAttribute('data-shift-phase',snapshot.phase);
  updateFps();
}

function setupFullscreen(){
  const screen=document.getElementById('game-screen');
  const button=document.getElementById('fullscreen-toggle');
  if(!document.fullscreenEnabled||!screen.requestFullscreen||!document.exitFullscreen)return;
  let switching=false;
  const isFullscreen=()=>document.fullscreenElement===screen;
  function syncButton(){
    const active=isFullscreen();
    button.setAttribute('aria-pressed',String(active));
    button.title=active?'Выйти из полноэкранного режима':'На весь экран';
  }
  document.addEventListener('fullscreenchange',syncButton);
  button.addEventListener('click',async()=>{
    if(switching)return;
    switching=true;
    try{
      if(isFullscreen())await document.exitFullscreen();
      else await screen.requestFullscreen({navigationUI:'hide'});
    }catch{
      document.getElementById('status-text').textContent='Не удалось переключить полноэкранный режим.';
    }finally{
      switching=false;
      syncButton();
    }
  });
  syncButton();
  button.hidden=false;
}

setupFullscreen();
createQualitySettings({
  level:graphics,
  onChange(level){
    graphics=level;
    if(career.active||career.phase==='shop')runtime.applyQuality(graphics);
  },
  onFpsChange(value){showFps=value;updateFps();},
  onOpenChange(open){runtime?.setSettingsOpen(open);}
});
renderCareer(career.snapshot());

async function openScene(location){
  if(busy||career.phase!=='menu'||(location==='cafe'&&!career.canStart))return;
  const cafe=location==='cafe';
  const level=graphics;
  const needsLoading=!runtime||(cafe?!cafeFactory:!shopFactory);
  const showLoading=needsLoading||level==='ultra';
  busy=true;launchError.hidden=true;
  loadingText.textContent=cafe?'Открываем кофейню…':'Открываем магазин…';
  try{
    if(showLoading){
      menu.inert=settings.inert=true;
      loading.hidden=false;
      // Leave a paint between showing the loader and creating the scene.
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    }
    if(needsLoading){
      const [app,sceneModule]=await Promise.all([
        runtime??import('./app.js?v=20261130-wall-menu'),
        cafe?(cafeFactory?null:import('./cafe-location.js?v=20261130-wall-menu')):
          (shopFactory?null:import('./shop-experience.js?v=20261130-warmup'))
      ]);
      if(!runtime){
        app.connectMenu({career,onCareerChange:renderCareer,onFpsChange(value){fps=value;updateFps();}});
        runtime=app;
      }
      if(cafe&&sceneModule)cafeFactory=sceneModule.createCafeLocation;
      if(!cafe&&sceneModule)shopFactory=sceneModule.createShopExperience;
    }
    const opened=await runtime.openLocation(location,cafe?cafeFactory:shopFactory,level,
      message=>{loadingText.textContent=message;});
    if(!opened)throw new Error(`Could not activate ${location}`);
  }catch(error){
    console.error(error);
    launchError.textContent='Не удалось открыть сцену. Попробуйте ещё раз или обновите страницу.';
    launchError.hidden=false;
  }finally{
    loading.hidden=true;
    menu.inert=settings.inert=false;
    busy=false;
  }
  if(!launchError.hidden)document.getElementById(cafe?'start-shift':'shop-button').focus({preventScroll:true});
}
