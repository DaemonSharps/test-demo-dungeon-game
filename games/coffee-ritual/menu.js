import {CafeCareer} from './cafe-shift.js?v=20261129-shop';
import {createQualitySettings,readQuality} from './quality-settings.js?v=20261201-ui-copy';
import {createShiftUI} from './shift-ui.js?v=20261201-controls-guide';
import {setupFullscreen} from './fullscreen.js?v=20261201-mobile-fullscreen';

const career=new CafeCareer();
const host=document.getElementById('scene');
const loading=document.getElementById('loading');
const loadingText=loading.querySelector('p');
const menu=document.getElementById('career-overlay');
const settings=document.getElementById('quality-controls');
const launchError=document.getElementById('launch-error');
const fpsCounter=document.getElementById('fps-counter');
const controlsGuide=document.getElementById('controls-guide');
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

createQualitySettings({
  level:graphics,
  onChange(level){
    graphics=level;
    if(career.active||career.phase==='shop')runtime.applyQuality(graphics);
  },
  onFpsChange(value){showFps=value;updateFps();},
  onOpenChange(open){runtime?.setSettingsOpen(open);}
});
setupFullscreen();
for(const id of ['menu-controls-guide','settings-controls-guide']){
  document.getElementById(id).addEventListener('click',()=>{
    controlsGuide.showModal();
    controlsGuide.querySelector('.controls-content').scrollTop=0;
  });
}
// Let the native dialog consume Escape without closing settings underneath.
controlsGuide.addEventListener('keydown',event=>event.stopPropagation());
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
        runtime??import('./app.js?v=20261201-controls-guide'),
        cafe?(cafeFactory?null:import('./cafe-location.js?v=20261201-controls-guide')):
          (shopFactory?null:import('./shop-experience.js?v=20261201-controls-guide'))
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
