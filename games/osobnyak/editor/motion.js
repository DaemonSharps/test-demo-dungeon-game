/* Frame-based, deterministic sampling shared by the preview and GIF renderer. */
(function(){
'use strict'
const moves={idle:'Покой',left:'Влево',right:'Вправо',jump:'Прыжок',pickup:'Подбор',dance:'Танец'}
const clean=()=>({x:0,y:0,zoom:1,angles:{},expression:{blink:0,happy:0,look:0}})
const plain=o=>JSON.parse(JSON.stringify(o))
const limit=(n,min,max)=>Math.min(max,Math.max(min,n))
const number=(n,min,max)=>{if(!Number.isFinite(n)||n<min||n>max)throw Error('Недопустимое значение в проекте');return n}
const curves=['ease','linear','hold']
const speed=[10,12,15,20,24,25,30,50]
const palette='#ecdfd7'
const signature='osobnyak-animation'
function create(id,title,scene,action='idle'){
  return {format:signature,version:1,id,title,action,count:scene.counts[action],fps:50,loop:true,bg:palette,
    fixed:null,keys:[{at:0,curve:'ease',pose:clean()}]}
}
function sample(project,at){
  const {count,loop}=project
  // A Z event between two pose keys must not restart their easing curve.
  const keys=project.keys.filter(k=>!k.depthOnly)
  const exact=keys.find(k=>k.at===at)
  if(exact)return plain(exact.pose)
  let after=keys.findIndex(k=>k.at>at)
  if(keys.length===1)return plain(keys[0].pose)
  if(!loop&&after===0)return plain(keys[0].pose)
  if(!loop&&after===-1)return plain(keys.at(-1).pose)
  const a=after<=0?keys.at(-1):keys[after-1],b=after<0?keys[0]:keys[after]
  let t=(at-a.at+(after===0?count:0))/(b.at-a.at+(after<=0?count:0))
  if(a.curve==='ease')t=t*t*(3-2*t)
  if(a.curve==='hold')t=0
  const mix=(x=0,y=0)=>x+(y-x)*t
  const from=a.pose,to=b.pose,current=clean()
  for(let key of ['x','y','zoom'])current[key]=mix(from[key],to[key])
  for(let name of ['angles','expression']){
    for(let k of new Set([...Object.keys(from[name]),...Object.keys(to[name])])){
      current[name][k]=mix(from[name][k],to[name][k])
    }
  }
  return current
}
function put(project,at,pose,curve){
  const keys=project.keys
  let key=keys.find(k=>k.at===at)
  if(!key){
    key={at,curve:curve||[...keys].reverse().find(k=>!k.depthOnly&&k.at<at)?.curve||'ease'}
    keys.push(key)
    keys.sort((a,b)=>a.at-b.at)
  }
  if(curve)key.curve=curve
  delete key.depthOnly
  key.pose=plain(pose)
  return key
}
function resize(p,n){
  n=limit(Math.round(n),Math.max(2,p.keys.length),60*p.fps)
  let start=0
  p.keys.forEach((key,i)=>{
    key.at=limit(Math.round(key.at*n/p.count),start,n-p.keys.length+i)
    start=key.at+1
  })
  p.count=n
}
// Draw order changes are discrete. A null event releases this part back to
// the clip's default depth, independent of the other animated layers.
function depthAt(p,at){
  const result={...p.depth}
  for(const key of p.keys){
    if(key.at>at)break
    if(!key.depth)continue
    for(const [id,z] of Object.entries(key.depth)){
      if(z!==null)result[id]=z
      else if(p.depth?.[id]!==undefined)result[id]=p.depth[id]
      else delete result[id]
    }
  }
  return result
}
function setDepth(p,at,id,value,keyed){
  const clear=owner=>{
    if(!owner.depth)return
    delete owner.depth[id]
    if(!Object.keys(owner.depth).length)delete owner.depth
  }
  if(!keyed){
    for(const k of p.keys)clear(k)
    p.keys=p.keys.filter(k=>!k.depthOnly||k.depth)
    if(value===null)clear(p)
    else (p.depth??={})[id]=value
    return
  }
  let k=p.keys.find(k=>k.at===at)
  if(!k){
    k=put(p,at,sample(p,at))
    k.depthOnly=true
  }
  ;(k.depth??={})[id]=value
}
function readMap(input,kind){
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length>128)throw Error('Неверные настройки скелета или слоёв')
  const result={}
  for(const [k,v] of Object.entries(input)){
    if(kind==='points'){
      if(!/^[a-z][a-z-]{0,40}\.(start|end)$/.test(k)||!Array.isArray(v)||v.length!==2)throw Error('Неверная точка скелета')
      result[k]=v.map(x=>number(x,-4096,4096))
    }else{
      if(!/^[a-z][a-z-]{0,40}$/.test(k)||['constructor','prototype'].includes(k))throw Error('Неверное имя слоя')
      result[k]=v===null&&kind==='event'?null:number(v,-99999,99999)
    }
  }
  return result
}
function readPose(s){
    const pose=clean()
    for(const key of ['x','y'])pose[key]=number(s[key],-640,640)
    pose.zoom=number(s.zoom,.15,3)
    for(const [name,value] of Object.entries(s.angles)){
      if(!/^[a-z][a-z-]{0,40}$/.test(name)||['constructor','prototype'].includes(name))throw Error('Неверный сустав')
      pose.angles[name]=number(value,-720,720)
    }
    for(const key of ['blink','happy','look'])pose.expression[key]=number(s.expression[key],key==='look'?-1:0,1)
    return pose
}
function readPoints(src,out){
  if(src.points!==undefined)out.points=readMap(src.points,'points')
  if(src.follow!==undefined){
    if(!src.follow||typeof src.follow!=='object'||Array.isArray(src.follow))throw Error('Неверные настройки точек')
    out.follow={}
    for(const [key,flag] of Object.entries(src.follow)){
      if(!Object.hasOwn(out.points||{},key)||flag!==true)throw Error('Неверная связь с точкой')
      out.follow[key]=true
    }
  }
}
function readBindings(input){
  const valid=k=>typeof k==='string'&&/^[a-z][a-z-]{0,40}$/.test(k)&&!['constructor','prototype'].includes(k)
  const delta=v=>({x:number(v.x,-8192,8192),y:number(v.y,-8192,8192)})
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).length>128)throw Error('Неверный список привязок')
  const result={}
  for(const [name,v] of Object.entries(input)){
    if(!valid(name))throw Error('Неизвестная деталь')
    const item=delta(v)
    if(v.bone!==undefined){
      const s=v.source
      if(!valid(v.bone)||!s||typeof s.action!=='string'||!Object.hasOwn(moves,s.action)||
         !Array.isArray(v.rest)||v.rest.length!==6)throw Error('Неверная привязка детали')
      item.bone=v.bone
      if(v.tip===true)item.tip=true
      item.rest=v.rest.map((n,j)=>number(n,j<4?-64:-1e7,j<4?64:1e7))
      item.source={action:s.action,t:number(s.t,0,1),pose:readPose(s.pose)}
      readPoints(s,item.source)
      if(v.prior)item.prior=delta(v.prior)
    }
    result[name]=item
  }
  return result
}
function parse(raw,actors){
  let x
  try{x=JSON.parse(raw)}catch{throw Error('Файл не содержит проект JSON')}
  if(!x||x.format!==signature||x.version!==1)throw Error('Выберите файл проекта .osobnyak.json')
  if(typeof x.id!=='string'||!Object.hasOwn(actors,x.id))throw Error('Откройте проект в редакторе его героя или в общей версии')
  if(typeof x.action!=='string'||!Object.hasOwn(moves,x.action)||!speed.includes(x.fps))throw Error('Неизвестный цикл или частота')
  if(!Number.isInteger(x.count)||x.count<2||x.count>60*x.fps)throw Error('Некорректная длина')
  if(!Array.isArray(x.keys)||!x.keys.length||x.keys.length>x.count)throw Error('Неверные ключевые кадры')
  let last=-1
  const keys=x.keys.map(k=>{
    if(!Number.isInteger(k.at)||k.at<=last||k.at>=x.count||!curves.includes(k.curve))throw Error('Неверный порядок ключей')
    last=k.at
    const pose=readPose(k.pose)
    const key={at:k.at,curve:k.curve,pose}
    if(k.depth!==undefined)key.depth=readMap(k.depth,'event')
    if(k.depthOnly===true&&key.depth)key.depthOnly=true
    return key
  })
  if(keys.every(k=>k.depthOnly))throw Error('Нужен хотя бы один ключ позы')
  if(typeof x.bg!=='string'||!/^([#][0-9a-f]{6}|transparent)$/i.test(x.bg))throw Error('Неизвестный фон')
  const project={format:signature,version:1,id:x.id,title:String(x.title||'Моя анимация').slice(0,64),action:x.action,
    count:x.count,fps:x.fps,loop:Boolean(x.loop),bg:x.bg.toLowerCase(),fixed:x.fixed===null?null:number(x.fixed,0,1),keys}
  readPoints(x,project)
  if(x.bindings!==undefined)project.bindings=readBindings(x.bindings)
  if(x.depth!==undefined)project.depth=readMap(x.depth,'depth')
  return project
}
globalThis.Motion={moves,clean,plain,limit,speed,palette,curves,create,sample,put,resize,parse,depthAt,setDepth}
})()
