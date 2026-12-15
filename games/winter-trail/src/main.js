import * as T from 'three'
import {camera,clamp,time,resolution,wind,gust} from './base.js'
import {night,ground} from './world.js'
import {village} from './village.js'
import {trees} from './trees.js'
import {weather} from './weather.js'
import {film} from './film.js'
import {forester} from './forester.js'
import {follow} from './follow.js'
import {sound} from './audio.js'
const $=id=>document.getElementById(id)
const canvas=document.querySelector('canvas'),loading=$('loading')
const wait=()=>new Promise(resolve=>requestAnimationFrame(resolve))
async function boot(){
 const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'})
 const sky=night()
 await wait()
 const growing=trees()
 village()
 await growing
 await wait()
 ground()
 weather()
 const animate=forester(),track=follow()
 const draw=film(renderer),audio=sound()
 function resize(){
  camera.aspect=innerWidth/innerHeight
  camera.fov=Math.max(57,Math.min(83,60/camera.aspect))
  camera.updateProjectionMatrix()
  const ratio=Math.min(devicePixelRatio,1.8,Math.sqrt(2350000/(innerWidth*innerHeight)))
  renderer.setSize(Math.round(innerWidth*ratio),Math.round(innerHeight*ratio),false)
  renderer.getDrawingBufferSize(resolution.value)
 }
 resize();addEventListener('resize',resize)
 const keys=new Set()
 const start=2.55
 let d=start,speed=0,steps=.16,zoom=3.63,offset=0,yaw=0,pitch=0,lookX=0,lookY=0
 let auto=false,drag=null,hold=0,soundOn=false,chosen=false,hide=0,started=false
 function controls(){
  document.body.classList.remove('gone')
  clearTimeout(hide)
  if(started)hide=setTimeout(()=>document.body.classList.add('gone'),3600)
 }
 function state(id,on,title){
  const el=$(id);el.classList.toggle('active',on);el.setAttribute('aria-pressed',String(on))
  el.title=title;el.setAttribute('aria-label',title)
 }
 function toggle(on){soundOn=on;state('audio',on,on?'Выключить звук (M)':'Включить звук (M)');audio.enable(on)}
 function begin(){
  started=true;controls()
  if(!chosen){chosen=true;toggle(true)}
 }
 function walk(on){
  auto=on;state('walk',on,on?'Остановиться (Пробел)':'Автопрогулка (Пробел)')
  if(on){
   if(d>=48.79){d=start;yaw=lookX=0;pitch=lookY=0;offset=0;zoom=3.63;steps=.16}
   begin()
  }
 }
 $('walk').onclick=()=>walk(!auto)
 $('audio').onclick=()=>{chosen=true;toggle(!soundOn);controls()}
 function fullscreen(){
  if(document.fullscreenElement)document.exitFullscreen()
  else if(document.fullscreenEnabled)document.documentElement.requestFullscreen().catch(()=>{})
 }
 if(!document.fullscreenEnabled)$('full').style.visibility='hidden'
 $('full').onclick=fullscreen
 document.addEventListener('fullscreenchange',()=>state('full',!!document.fullscreenElement,document.fullscreenElement?'Свернуть (F)':'На весь экран (F)'))
 for(const [id,direction] of [['forward',1],['next',1],['back',-1]]){
  const el=$(id)
  el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);hold=direction;walk(false);begin()}
  el.onpointercancel=el.onlostpointercapture=el.onpointerup=()=>{hold=0}
 }
 addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
  if(e.code==='Space'){e.preventDefault();walk(!auto)}
  if(e.code==='KeyF')fullscreen()
  if(e.code==='KeyM')$('audio').click()
  if(['KeyW','KeyS','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code)){
   e.preventDefault();keys.add(e.code);begin()
   if(['KeyW','KeyS','ArrowUp','ArrowDown'].includes(e.code))walk(false)
  }
 })
 addEventListener('keyup',e=>keys.delete(e.code))
 addEventListener('blur',()=>{keys.clear();hold=0;drag=null})
 addEventListener('pointermove',controls)
 addEventListener('pointerdown',controls)
 canvas.onpointerdown=e=>{begin();canvas.setPointerCapture(e.pointerId);drag=e}
 canvas.onpointermove=e=>{
  if(drag&&e.pointerId===drag.pointerId){
   const f=1.36/Math.min(innerHeight,innerWidth)
   yaw-=(e.clientX-drag.clientX)*f
   pitch=clamp(pitch+(e.clientY-drag.clientY)*f,-.209,.936)
   drag=e
  }
 }
 canvas.onlostpointercapture=()=>drag=null
 canvas.ondblclick=()=>{yaw=0;pitch=0;zoom=3.63}
 canvas.onwheel=e=>{
  e.preventDefault()
  zoom=clamp(zoom*Math.exp(clamp(e.deltaY*.0012,-.25,.25)),1.92,4.35)
  controls()
 }
 const key=(a,b)=>Number(keys.has(a)||keys.has(b))
 const gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
 const cpu=info&&/swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
 let last=0,slow=0,quality=cpu?.56:1
 function frame(now){
  const dt=last?Math.min(.39,(now-last)/1000):0;last=now
  if(document.hidden){requestAnimationFrame(frame);return}
  time.value+=dt;gust.value=wind(time.value)
  const mv=hold||key('KeyW','ArrowUp')-key('KeyS','ArrowDown')
  speed+=((auto?clamp((48.8-d)*1.64,.18,1):mv*1.32)-speed)*(1-Math.exp(-dt*5.1))
  const old=d;d=clamp(d+speed*dt,start,48.8)
  if(d>=48.8&&auto){walk(false);controls()}
  const step=Math.floor(steps)
  steps+=Math.abs(d-old)/.58
  if(step!==Math.floor(steps))audio.step(step)
  offset=clamp(offset+(key('KeyD','')-key('KeyA',''))*dt,-.49,.49)
  yaw+=(key('ArrowLeft','')-key('ArrowRight',''))*1.08*dt
  const f=1-Math.exp(-dt*14)
  lookX+=(yaw-lookX)*f;lookY+=(pitch-lookY)*f
  if(Math.abs(speed)<.006||(d===start&&speed<0)||(d===48.8&&speed>0))speed=0
  const walking=Math.min(1,Math.abs(speed))
  animate(d,offset,dt?(d-old)/dt:0,dt,time.value)
  track(d,offset,lookX,lookY,zoom,dt)
  sky.position.copy(camera.position)
  audio.update(time.value,gust.value,d,Math.atan2(camera.matrixWorld.elements[8],camera.matrixWorld.elements[10]))
  const moving=walking>0||drag||Math.abs(lookX-yaw)+Math.abs(lookY-pitch)>.001
  if(moving&&last>0){
   slow+=dt>.055?1:-.2
   slow=clamp(slow,0,7)
   if(slow>=6){quality=Math.max(.56,quality*.8);slow=0}
  }
  draw(moving?quality:1)
  if(!loading.classList.contains('done'))loading.classList.add('done')
  requestAnimationFrame(frame)
 }
 requestAnimationFrame(frame)
}
boot().catch(err=>{console.error(err);loading.textContent='Для прогулки нужен браузер с поддержкой WebGL 2'})
