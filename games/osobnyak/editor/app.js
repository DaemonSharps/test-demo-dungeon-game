(function(){
'use strict'
const $=id=>document.getElementById(id)
const {moves,clean,plain,limit,speed,palette,create,sample,put,resize,parse}=Motion
const names={ember:'Огонёк',noir:'Девочка с заколкой',patch:'Заяц',ace:'Пиковый туз',luna:'Мотылёк',lock:'Хранитель ключа',anchor:'Кукла с якорем',echo:'Девочка в наушниках',lucky:'Счастливчик'}
const portraits=[[230,131,254],[223,144,238],[232,151,284],[222,134,242],[226,161,296],[238,136,260],[240,158,248],[225,143,302],[232,126,259]]
const tints=['#f1d5c5','#e2dce8','#f4e3bf','#e9d7c7','#e8d9cb','#d6e0d5','#e5dcce','#f1d9e3','#e0dddf']
const scenes=globalThis.castScenes,sceneFor=id=>scenes[id]
const records=new Map(),storage=id=>'osobnyak-anim-v1-'+id
let p,at=0,mode='pose',selected='head',playing=false,began=0,startFrame=0,live,gesture,editBegin,copyBuffer,toastTimer,skin=false
let history=[],future=[],raf
const toast=msg=>{
  clearTimeout(toastTimer)
  $('toast').textContent=msg;$('toast').hidden=false
  toastTimer=setTimeout(()=>$('toast').hidden=true,2800)
}
const listen=(id,event,handler)=>$(id).addEventListener(event,handler)
const click=(id,fn)=>listen(id,'click',fn)
const pressed=(el,state)=>el.setAttribute('aria-pressed',String(state))
const fmt=n=>Number(n.toFixed(2))
const val=(id,v)=>{if($(id).value!==String(v))$(id).value=v}
const modes=['pose','rig','parts','layers','move','view']
const editing=installEditing({state:()=>({p,live,selected,at,mode}),select:id=>selected=id,adjust,refresh,stop,toast})
function slider(id,v){
 const el=$(id);val(id,v)
 el.style.setProperty('--p',100*(Number(el.value)-Number(el.min))/(Number(el.max||100)-Number(el.min))+'%')
}
const snap=()=>({project:plain(p),at})
function persist(){
 records.set(p.id,{p,at,history,future})
 try{localStorage.setItem(storage(p.id),JSON.stringify(p))}catch{}
}
function commit(before){
 if(JSON.stringify(before.project)===JSON.stringify(p))return
 history.push(before);if(history.length>80)history.shift()
 future.length=0
 persist()
}
function adjust(fn){
 stop();const before=snap()
 fn()
 commit(before);refresh()
}
function undo(redo=false){
 stop()
 const stack=redo?future:history
 if(!stack.length)return
 ;(redo?history:future).push(snap())
 const old=stack.pop()
 p=old.project;at=old.at
 persist();refresh()
}
function choose(id){
 stop()
 if(p)persist()
 const old=records.get(id)
 if(old){({p,at,history,future}=old)}
 else{
  p=create(id,names[id],scenes[id])
  try{const saved=localStorage.getItem(storage(id));if(saved){const loaded=parse(saved,scenes);if(loaded.id===id)p=loaded}}catch{}
  at=0;history=[];future=[]
 }
 selected='head';copyBuffer=null;editing.reset();refresh()
}
function stop(){
 if(!playing)return
 playing=false
 cancelAnimationFrame(raf)
 $('play').innerHTML=icon('play');$('play').setAttribute('aria-label','Пуск')
 refresh()
}
function toggle(){
 if(playing)return stop()
 if(!p.loop&&at===p.count-1)at=0
 playing=true;began=performance.now();startFrame=at
 $('play').innerHTML=icon('pause');$('play').setAttribute('aria-label','Пауза')
 draw();tick()
}
function tick(){
 if(!playing)return
 const i=startFrame+Math.floor((performance.now()-began)*p.fps/1000)
 if(!p.loop&&i>=p.count){at=p.count-1;stop();return}
 if(i%p.count!==at){at=i%p.count;draw()}
 raf=requestAnimationFrame(tick)
}
const keyAt=()=>p.keys.find(k=>k.at===at)
const poses=()=>p.keys.filter(k=>!k.depthOnly)
const prevKey=()=>poses().filter(k=>k.at<=at).at(-1)||(p.loop?poses().at(-1):poses()[0])
const deletable=()=>keyAt()&&(keyAt().depthOnly||poses().length>1||keyAt().depth)
const setAt=i=>{stop();at=limit(Math.round(i),0,p.count-1);draw();controls()}
function step(dir,key){
 if(!key)return setAt((at+dir+p.count)%p.count)
 const k=dir>0?p.keys.find(k=>k.at>at)||p.keys[0]:p.keys.filter(k=>k.at<at).at(-1)||p.keys.at(-1)
 setAt(k.at)
}
function poseEdit(fn){adjust(()=>{let temp=sample(p,at);fn(temp);put(p,at,temp)})}
function paintHandles(){
 const el=$('handles')
 el.replaceChildren()
 el.style.cursor=mode==='view'||playing?'default':mode==='rig'?'crosshair':'grab'
 if(playing||mode==='view'||mode==='layers')return
 if(mode==='parts')return editing.partHandles(el)
 if(mode==='rig')return editing.drawPoints(el)
 let lines='',dots='',chosen=''
 const [x,y]=live.center
 if(mode==='pose')for(const [id,b] of live.byID){
    const active=selected===id,color=active?'#ff7b32':'#50e0c3'
    const d='M'+b.base+' L'+b.tip
    lines+='<path stroke="#302335" stroke-width="4.3" d="'+d+'"/><path stroke="'+color+'" stroke-width="'+(active?3.5:2.1)+'" d="'+d+'"/><path data-id="'+id+'" stroke="transparent" stroke-width="10" d="'+d+'"/>'
    const circle='<g data-id="'+id+'" transform="translate('+b.tip+')"><title>'+Rig.label(id)+'</title><circle r="10" fill="transparent"/><circle r="'+(active?6.6:4.7)+'" stroke="#382435" stroke-width="1.7" fill="'+(active?'#ff9159':'#ffeba0')+'"/>'+(active?'<circle r="2" fill="#382435"/>':'')+'</g>'
    if(active)chosen=circle;else dots+=circle
 }
 el.innerHTML='<g stroke-linecap="round" fill="none">'+lines+'</g>'+dots+chosen+'<g transform="translate('+x+' '+y+')" data-id="root"><title>Переместить персонажа</title><circle r="12" fill="transparent"/><path d="M0 -8 8 0 0 8 -8 0Z" fill="#fff5df" stroke="#39212a" stroke-width="2"/><circle r="3" fill="#d05839"/></g>'
}
function draw(){
 const scene=scenes[p.id],pose=sample(p,at),transparent=p.bg==='transparent'
 live=Rig.render(scene,p,at,pose,512,transparent)
 if(!live.byID.has(selected))selected='head'
 $('art').replaceChildren(live.svg)
 $('board').classList.toggle('check',transparent)
 $('ghosts').replaceChildren()
 if(skin&&!playing&&poses().length>1){
   const prev=poses().filter(k=>k.at<at).at(-1)||(p.loop?poses().at(-1):null)
   const next=poses().find(k=>k.at>at)||(p.loop?poses()[0]:null)
   for(const k of new Set([prev,next])){
     if(!k||k.at===at)continue
     const g=Rig.render(scene,p,k.at,k.pose,512,true).svg
     const prefix='prev'+k.at+'-'
     g.querySelectorAll('[id]').forEach(n=>n.id=prefix+n.id)
     g.querySelectorAll('*').forEach(n=>{for(let a of n.attributes)if(a.value.includes('url(#'))a.value=a.value.replaceAll('url(#','url(#'+prefix)})
     g.style.opacity='.22';$('ghosts').append(g)
   }
 }
 paintHandles()
 $('needle').style.left=100*at/(p.count-1)+'%'
 val('frame',at+1)
 for(const node of $('keys').children)node.classList.toggle('active',Number(node.dataset.at)===at)
 $('tip').textContent=playing?'Просмотр · '+(at/p.fps).toLocaleString('ru',{maximumFractionDigits:2})+' с':
 mode==='rig'?'Перетащите точку или откройте «Детали» для привязки':
 mode==='parts'?'Тяните за рисунок или оранжевую метку детали':
 mode==='layers'?'Тяните деталь на сцене или слой в списке':
 mode==='pose'?'Тяните за суставы для поворота, за ромб — для переноса':mode==='move'?'Перетащите героя по сцене':'Просмотр без скелета'
}
function controls(){
 let p0=sample(p,at)
 const ids=[...live.byID.keys()]
 if(!ids.includes(selected))selected='head'
 const menu=$('joint')
 if(menu.dataset.list!==ids.join(',')){
   menu.replaceChildren(...ids.map(k=>new Option(Rig.label(k),k)))
   menu.dataset.list=ids.join(',')
 }
 val('joint',selected)
 const angle=p0.angles[selected]||0
 slider('rotation',angle);val('angle',fmt(angle))
 for(const k of ['x','y'])val(k,fmt(p0[k]))
 slider('zoom',Math.round(p0.zoom*100));$('zoomVal').value=Math.round(p0.zoom*100)+'%'
 for(const k of ['blink','happy','look'])slider(k,Math.round(p0.expression[k]*100))
 val('curve',prevKey().curve)
 $('del').disabled=!deletable()
 $('paste').disabled=!copyBuffer
 $('add').title=keyAt()&&!keyAt().depthOnly?'В этом кадре уже есть ключ позы':'Запомнить позу · K'
 $('keyCount').textContent='Ключей: '+p.keys.length+'  ·  '+(keyAt()?.depthOnly?'Ключ Z':keyAt()?.depth?'Поза и Z':keyAt()?'Ключевой кадр':'Между ключами')
 $('note').textContent=mode==='rig'?'Правки скелета действуют на весь клип':mode==='parts'?'Привязка и смещение действуют на весь клип':mode==='layers'?'Зелёная метка под ключом показывает смену Z':'Правки позы создают ключ автоматически'
 $('undo').disabled=!history.length;$('redo').disabled=!future.length
 editing.controls()
}
function lane(){
 const span=p.count/p.fps
 const amount=Math.max(2,Math.min(10,Math.floor($('track').clientWidth/70)))
 $('marks').innerHTML=Array.from({length:amount+1},(_,i)=>'<span style="left:'+100*i/amount+'%">'+Number((i*span/amount).toFixed(2)).toLocaleString('ru')+' с</span>').join('')
 $('lane').style.backgroundImage='repeating-linear-gradient(90deg,transparent 0 calc('+100/amount+'% - 1px),#dacbc4 calc('+100/amount+'% - 1px) '+100/amount+'%)'
 diamonds()
}
function diamonds(){
 $('keys').innerHTML=p.keys.map(k=>'<b data-at="'+k.at+'" class="'+(k.at===at?'active':'')+(k.depth?' hasDepth':'')+'" style="left:'+100*k.at/(p.count-1)+'%" title="Кадр '+(k.at+1)+(k.depth?' · Слои Z':'')+'"></b>').join('')
}
function refresh(){
 val('title',p.title);$('who').textContent=names[p.id]
 for(const b of $('cast').children)pressed(b,b.dataset.hero===p.id)
 for(const b of $('moves').children)pressed(b,b.dataset.action===p.action)
 pressed($('loop'),p.loop);pressed($('onion'),skin)
 for(const m of modes)pressed($(m+'Mode'),m===mode)
 editing.view()
 const fixed=p.fixed!==null
 $('baseMode').textContent=fixed?'Поза':'Движение'
 pressed($('freeze'),fixed)
 $('freeze').querySelector('span').textContent=fixed?'Оживить основу':'Закрепить позу'
 $('freeze').title=fixed?'Продолжить движение основы':'Оставить позу основы этого кадра, сохранив свои ключи'
 val('fps',p.fps);val('seconds',fmt(p.count/p.fps))
 $('frame').max=p.count;$('total').textContent='/ '+p.count
 for(const btn of document.querySelectorAll('[data-bg]'))pressed(btn,p.bg===btn.dataset.bg)
 if(p.bg!=='transparent')val('color',p.bg)
 lane();draw();controls()
}
for(const [i,id] of Object.keys(scenes).entries()){
 const b=document.createElement('button'),img=new Image()
 b.className='portrait';b.dataset.hero=id;b.title=names[id];b.setAttribute('aria-label',names[id])
 const [x,y,w]=portraits[i]
 const svg=scenes[id].svg('idle',0,240,{clean:true}).replace('0 0 460 460',[x-w/2,y-w/2,w,w].join(' '))
 img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);img.alt='';b.append(img)
 b.style.setProperty('--tint',tints[i])
 b.onclick=()=>choose(id)
 $('cast').append(b)
}
for(const [key,name] of Object.entries(moves)){
 const b=document.createElement('button')
 b.textContent=name;b.dataset.action=key
 b.onclick=()=>adjust(()=>{
   p.action=key;p.fixed=null;at=0
   resize(p,Math.round(scenes[p.id].counts[key]/50*p.fps))
 })
 $('moves').append(b)
}
for(let n of speed)$('fps').add(new Option(n+' к/с',n))
for(const b of document.querySelectorAll('[data-bg]')){
 if(b.dataset.bg!=='transparent')b.style.backgroundColor=b.dataset.bg
 b.onclick=()=>adjust(()=>p.bg=b.dataset.bg)
}
for(let m of modes)click(m+'Mode',()=>{stop();mode=m;refresh()})
click('onion',()=>{skin=!skin;refresh()})
click('full',()=>{document.body.classList.toggle('expanded');fit()})
click('help',()=>{stop();$('manual').showModal()})
for(const el of document.querySelectorAll('[data-close]'))el.onclick=()=>el.closest('dialog').close()
click('undo',()=>undo());click('redo',()=>undo(true))
click('freeze',()=>adjust(()=>{p.fixed=p.fixed===null?at/p.count:null}))
click('center',()=>poseEdit(temp=>{temp.x=0;temp.y=0;temp.zoom=1}))
click('zero',()=>poseEdit(temp=>delete temp.angles[selected]))
click('clearPose',()=>adjust(()=>put(p,at,clean())))
click('add',()=>{adjust(()=>put(p,at,sample(p,at)));toast('Ключ · кадр '+(at+1))})
click('copy',()=>{stop();copyBuffer=plain({pose:sample(p,at),curve:prevKey().curve,depth:keyAt()?.depth});controls();toast(copyBuffer.depth?'Поза и ключи Z скопированы':'Правки позы скопированы')})
click('paste',()=>{if(copyBuffer)adjust(()=>{
 const key=put(p,at,copyBuffer.pose,copyBuffer.curve)
 if(copyBuffer.depth)key.depth=plain(copyBuffer.depth)
})})
click('del',()=>{if(deletable())adjust(()=>{
 if(!keyAt().depthOnly&&poses().length===1)delete keyAt().depth
 else p.keys=p.keys.filter(k=>k.at!==at)
})})
click('prev',()=>step(-1));click('next',()=>step(1));click('play',toggle)
click('loop',()=>adjust(()=>p.loop=!p.loop))
listen('joint','change',e=>{stop();selected=e.target.value;mode='pose';refresh()})
listen('curve','change',e=>{
 const c=e.target.value
 adjust(()=>{prevKey().curve=c})
})
listen('frame','change',e=>setAt(Number(e.target.value)-1))
listen('seconds','change',e=>{
 const v=Number(e.target.value)
 adjust(()=>{resize(p,v*p.fps);at=Math.min(at,p.count-1)})
})
listen('fps','change',e=>{
 const n=Number(e.target.value)
 adjust(()=>{const ratio=n/p.fps;p.fps=n;resize(p,p.count*ratio);at=Math.min(p.count-1,Math.round(at*ratio))})
})
listen('title','change',e=>{const title=e.target.value.trim();adjust(()=>p.title=title||names[p.id])})
document.querySelector('.project i').onclick=()=>$('title').focus()
for(const k of ['angle','x','y']){
 listen(k,'change',e=>{
   const n=Number(e.target.value)
   poseEdit(temp=>{if(k==='angle')temp.angles[selected]=limit(n,-720,720);else temp[k]=limit(n,-640,640)})
 })
}
for(const k of ['color','rotation','zoom','blink','happy','look']){
 listen(k,'input',e=>{
   stop();editBegin??=snap()
   const value=Number(e.target.value)
   if(k==='color')p.bg=e.target.value
   else{
     const temp=sample(p,at)
     if(k==='rotation')temp.angles[selected]=value
     else if(k==='zoom')temp.zoom=value/100
     else temp.expression[k]=value/100
     put(p,at,temp)
   }
   diamonds();draw();controls()
 })
 listen(k,'change',()=>{if(editBegin){commit(editBegin);editBegin=null;refresh()}})
}
function coords(e){
 const r=$('handles').getBoundingClientRect()
 return [(e.clientX-r.left)*460/r.width,(e.clientY-r.top)*460/r.height]
}
const angleAt=(pt,pivot)=>Math.atan2(pt[1]-pivot[1],pt[0]-pivot[0])*180/Math.PI
listen('board','pointerdown',e=>{
 if((mode!=='parts'&&mode!=='layers')||e.button!==0||gesture)return
 const id=e.target.closest('[data-grab]')?editing.choosePart():e.target.closest('g[data-part]')?.dataset.part
 if(!id)return
 $('board').focus({preventScroll:true})
 stop()
 const info=live.parts.get(id)
 if(!info||info.hidden)return
 e.preventDefault()
 editing.pick(id)
 gesture={pointer:e.pointerId,part:id,start:coords(e),from:snap(),info}
 $('board').setPointerCapture(e.pointerId)
 paintHandles();controls()
})
listen('board','pointermove',e=>{
 const g=gesture
 if(!g?.part||e.pointerId!==g.pointer)return
 const pt=coords(e),dx=pt[0]-g.start[0],dy=pt[1]-g.start[1]
 if(!g.moved&&Math.hypot(dx,dy)<.6)return
 g.moved=true
 let x=g.info.shift[0]+dx,y=g.info.shift[1]+dy
 if(e.shiftKey){x=Math.round(x/5)*5;y=Math.round(y/5)*5}
 Binding.move(p,g.part,g.info,x,y)
 draw();controls()
})
listen('handles','pointerdown',e=>{
 if(e.button!==0||gesture||mode==='view'||mode==='layers'||mode==='parts')return
 const target=e.target.closest('[data-id]')
 const id=mode==='move'?'root':target?.dataset.id||'root'
 if(mode==='rig'&&!target)return
 $('board').focus({preventScroll:true})
 stop();e.preventDefault()
 const node=live.byID.get(id)
 if(node)selected=id
 const start=coords(e),temp=sample(p,at)
 if(mode==='rig'){
   editing.activeSide(target.dataset.end||'start')
   if(target.dataset.end){
     gesture={pointer:e.pointerId,start,from:snap(),point:editing.point(),follow:editing.withArt()}
     $('handles').setPointerCapture(e.pointerId)
   }
   paintHandles();controls()
   return
 }
 gesture={pointer:e.pointerId,start,from:snap(),id,node,pose:temp,last:node?angleAt(start,node.base):0,spin:0}
 $('handles').setPointerCapture(e.pointerId)
 paintHandles();controls()
})
listen('handles','pointermove',e=>{
 const g=gesture
 if(!g||g.pointer!==e.pointerId||g.track||g.part)return
 const now=coords(e),dx=now[0]-g.start[0],dy=now[1]-g.start[1]
 if(!g.moved&&Math.hypot(dx,dy)<.6)return
 g.moved=true
 if(g.point){
   let x=g.point.pos[0]+dx,y=g.point.pos[1]+dy
   if(e.shiftKey){x=Math.round(x/5)*5;y=Math.round(y/5)*5}
   g.point.move(p,x,y,g.follow)
   draw();controls()
   return
 }
 const temp=plain(g.pose)
 if(!g.node){
   temp.x=limit(fmt(g.pose.x+dx),-640,640);temp.y=limit(fmt(g.pose.y+dy),-640,640)
 }else{
   const a=angleAt(now,g.node.base)
   g.spin+=(a-g.last+540)%360-180;g.last=a
   const target=(g.pose.angles[g.id]||0)+g.spin
   temp.angles[g.id]=limit(e.shiftKey?Math.round(target/15)*15:fmt(target),-720,720)
 }
 put(p,at,temp);diamonds();draw();controls()
})
function stopDrag(e){
 const g=gesture
 if(!g||g.pointer!==e.pointerId)return
 gesture=null
 if(g.moved)commit(g.from)
 refresh()
}
for(const id of ['board','track']){
 for(const ev of ['pointerup','lostpointercapture','pointercancel'])listen(id,ev,stopDrag)
}
function hitTime(e){
 const box=$('track').getBoundingClientRect()
 return limit(Math.round((e.clientX-box.left)/box.width*(p.count-1)),0,p.count-1)
}
listen('track','pointerdown',e=>{
 if(e.button!==0||gesture)return
 $('track').focus({preventScroll:true})
 stop();e.preventDefault()
 const target=e.target.closest('b[data-at]'),key=target?p.keys.find(k=>k.at===+target.dataset.at):null
 setAt(key?key.at:hitTime(e))
 gesture={pointer:e.pointerId,track:true,key,from:snap()}
 $('track').setPointerCapture(e.pointerId)
})
listen('track','pointermove',e=>{
 const g=gesture
 if(!g||!g.track||g.pointer!==e.pointerId)return
 let v=hitTime(e)
 if(g.key){
   if(p.keys.some(k=>k!==g.key&&k.at===v))return
   g.key.at=v;g.moved=true
   p.keys.sort((a,b)=>a.at-b.at);diamonds()
 }
 setAt(v)
})
listen('track','dblclick',e=>{setAt(hitTime(e));$('add').click()})
click('new',()=>{stop();$('newDialog').showModal()})
for(const kind of ['snapshot','blank'])click(kind,()=>{
 const capture=kind==='snapshot'
 $('newDialog').close()
 adjust(()=>{
   const prev=p,pos=at
   p=create(prev.id,'Моя анимация',scenes[prev.id],capture?prev.action:'idle')
   p.fixed=capture?(prev.fixed??pos/prev.count):0
   p.fps=prev.fps;p.count=p.fps*2
   p.bg=prev.bg
   if(prev.points)p.points=plain(prev.points)
   if(prev.follow)p.follow=plain(prev.follow)
   if(prev.bindings)p.bindings=plain(prev.bindings)
   const z=capture?Motion.depthAt(prev,pos):prev.depth
   if(z&&Object.keys(z).length)p.depth=plain(z)
   if(capture)p.keys[0].pose=sample(prev,pos)
   mode='pose';selected='head';at=0;editing.reset()
 })
 toast('Перейдите на другой кадр и измените позу')
})
click('save',()=>{
 stop();persist()
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(p,null,2)],{type:'application/json'}))
 link.download=(p.title.replace(/[^\p{L}\p{N} _.-]/gu,'').trim()||p.id)+'.osobnyak.json'
 document.body.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(link.href),30000)
})
click('open',()=>{stop();$('file').click()})
listen('file','change',async e=>{
 const file=e.target.files[0];e.target.value=''
 if(!file)return
 try{
   if(file.size>15e6)throw Error('Файл проекта слишком большой')
   const loaded=parse(await file.text(),scenes)
   mode='pose';choose(loaded.id)
   adjust(()=>{p=loaded;at=0})
   toast('Проект открыт')
 }catch(err){toast(err.message)}
})
document.addEventListener('keydown',e=>{
 if(document.querySelector('dialog[open]')||gesture)return
 const mod=e.ctrlKey||e.metaKey
 if(e.code==='Enter'&&e.target.matches('input[type=number]')){e.target.blur();e.preventDefault();return}
 if(e.code==='Escape'){document.body.classList.remove('expanded');fit();return}
 if(mod&&e.code==='KeyS'){e.preventDefault();document.activeElement?.blur();$('save').click();return}
 if(e.target.matches('input,select,textarea'))return
 if(e.code==='Space'){toggle()}
 else if(mod&&e.code==='KeyZ')undo(e.shiftKey)
 else if(mod&&e.code==='KeyY')undo(true)
 else if(mod&&e.code==='KeyC')$('copy').click()
 else if(mod&&e.code==='KeyV')$('paste').click()
 else if(e.code==='ArrowRight')step(1,e.shiftKey)
 else if(e.code==='ArrowLeft')step(-1,e.shiftKey)
 else if(e.code==='Delete'||e.code==='Backspace')$('del').click()
 else if(e.code==='KeyK')$('add').click()
 else return
 e.preventDefault()
})
function fit(){
 $('board').style.setProperty('--w',Math.max(1,$('well').clientHeight-15)+'px')
 if(p)lane()
}
new ResizeObserver(fit).observe($('well'))
fit()
choose(globalThis.initialHero)
installExport({getProject:()=>p,sceneFor,stopPlayback:stop,getFrame:()=>at})
})()
