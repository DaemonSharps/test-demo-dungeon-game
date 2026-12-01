import {CafeCareer} from './cafe-shift.js?v=20261129-shop';
import {createQualitySettings,readQuality} from './quality-settings.js?v=20261201-ui-copy';
import {createShiftUI} from './shift-ui.js?v=20261201-barista-notebook';
import {setupFullscreen} from './fullscreen.js?v=20261201-mobile-fullscreen';

const career=new CafeCareer();
const host=document.getElementById('scene');
const loading=document.getElementById('loading');
const loadingText=loading.querySelector('p');
const menu=document.getElementById('career-overlay');
const notebook=document.getElementById('career-menu');
const stage=document.getElementById('menu-stage');
const settings=document.getElementById('quality-controls');
const menuTitle=document.getElementById('career-title');
const launchError=document.getElementById('launch-error');
const fpsCounter=document.getElementById('fps-counter');
const controlsGuide=document.getElementById('controls-guide');
let graphics=readQuality(),showFps=false,fps=null;
let runtime=null,cafeFactory=null,shopFactory=null,demoScene=null,busy=false;
const afterPaint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
const reportProgress=message=>{loadingText.textContent=message;};

function setLoading(message){
  if(message)reportProgress(message);
  menu.inert=settings.inert=!!message;
  loading.hidden=!message;
}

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
  const inMenu=snapshot.phase==='menu';
  if(inMenu)setLoading('Готовим главное меню…');
  stage.hidden=!inMenu;
  ui.render(snapshot);
  host.setAttribute('data-shift-phase',snapshot.phase);
  updateFps();
  if(inMenu)showMenu();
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
const savedCareer=career.snapshot();
if(savedCareer.phase!=='menu')setLoading();
renderCareer(savedCareer);

async function loadLocation(cafe){
  const [app,sceneModule]=await Promise.all([
    runtime??import('./app.js?v=20261201-guest-portraits'),
    cafe?(cafeFactory?null:import('./cafe-location.js?v=20261201-guest-portraits')):
      (shopFactory?null:import('./shop-experience.js?v=20261201-controls-guide'))
  ]);
  if(!runtime){
    app.connectMenu({career,onCareerChange:renderCareer,onFpsChange(value){fps=value;updateFps();}});
    runtime=app;
  }
  if(cafe&&sceneModule)cafeFactory=sceneModule.createCafeLocation;
  if(!cafe&&sceneModule)shopFactory=sceneModule.createShopExperience;
}

async function showMenu(){
  try{
    await afterPaint();
    const {createMenuScene}=await import('./menu-scene.js?v=20261201-menu-scene');
    demoScene=createMenuScene(stage,notebook,settings);
    await demoScene.show();
  }catch(error){
    demoScene?.dispose();demoScene=null;
    console.warn('Could not render the menu scene',error);
  }finally{
    setLoading();
    menuTitle.focus({preventScroll:true});
  }
}

async function openScene(location){
  if(busy||career.phase!=='menu'||(location==='cafe'&&!career.canStart))return;
  const cafe=location==='cafe';
  const level=graphics;
  const needsLoading=!runtime||(cafe?!cafeFactory:!shopFactory);
  const showLoading=needsLoading||level==='ultra';
  busy=true;launchError.hidden=true;
  if(showLoading)setLoading(cafe?'Открываем кофейню…':'Открываем магазин…');
  demoScene?.dispose();demoScene=null;
  try{
    if(showLoading)await afterPaint();
    if(needsLoading)await loadLocation(cafe);
    const opened=await runtime.openLocation(location,cafe?cafeFactory:shopFactory,level,reportProgress);
    if(!opened)throw new Error(`Could not activate ${location}`);
  }catch(error){
    console.error(error);
    launchError.textContent='Не удалось открыть сцену. Попробуйте ещё раз или обновите страницу.';
    launchError.hidden=false;
    await showMenu();
  }finally{
    setLoading();
    busy=false;
  }
  if(!launchError.hidden)document.getElementById(cafe?'start-shift':'shop-button').focus({preventScroll:true});
}
