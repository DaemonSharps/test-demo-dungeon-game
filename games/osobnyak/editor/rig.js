/* Forward kinematics on top of the original procedural rigs.
   All offsets are expressed in the 460 × 460 artboard, in degrees and SVG units. */
(function(){
'use strict'
const getXY=(m,p)=>[m.a*p[0]+m.c*p[1]+m.e,m.b*p[0]+m.d*p[1]+m.f]
const identity=()=>new DOMMatrix()
const root='root'
const names={
 root:'Весь персонаж',torso:'Корпус',head:'Голова',key:'Ключ',ear:'Ухо','ear-fold':'Сгиб уха',
 arm:'Плечо',forearm:'Предплечье',sleeve:'Плечо',hand:'Кисть',shoulder:'Ключица',hip:'Таз',
 leg:'Бедро',thigh:'Бедро',shin:'Голень',foot:'Стопа',shoe:'Кроссовок',boot:'Ботинок',tie:'Галстук',coin:'Монета',
 'hair-front':'Чёлка','hair-back':'Волосы сзади','hair-side':'Боковая прядь',hair:'Волосы',
 'hair-tuft':'Вихор','hair-locks':'Пряди','hair-bangs':'Чёлка',thumb:'Большой палец',drawstring:'Шнурок',
 wing:'Крыло',antenna:'Усик',tip:'Кончик усика',ribbon:'Лента',tail:'Хвост','tail-tip':'Кончик хвоста',
 'ribbon-top':'Верхняя лента','ribbon-bottom':'Нижняя лента',button:'Пуговица',loop:'Петля',
 crown:'Узелок','loop-middle':'Средняя петля',star:'Звезда'
}
function label(key){
  const k=key.replace(/-(left|right)$/,'')
  return (names[key]||names[k]||k)+(key.endsWith('-left')?' · Л':key.endsWith('-right')?' · П':'')
}
function bind(id,name,b){
  const side=name.match(/-(?:left|right)$/)?.[0]||''
  const type=name.slice(0,name.length-side.length)
  if(name==='headphone-star')return ['head']
  if(name==='pickup-star')return ['star']
  if(name==='tail'||name==='tail-flight')return ['tail']
  if(name==='tail-end'||name==='tail-flight-end')return ['tail-tip']
  if(type==='antenna')return [name,'tip'+side]
  if(type==='thumbs-up')return ['hand'+side]
  if(type==='trousers'||type==='pants'||type==='sock')return ['shin'+side]
  if(type==='folded-sleeve')return ['forearm'+side]
  if(b.has(name))return [name]
  if(type==='folded-arm'||type==='sleeve')return ['arm'+side]
  if(type==='shorts'||(type==='pocket'&&side))return ['thigh'+side]
  if(type==='hand'||['fist','palm','paw','pointing-hand','folded-hand','pocket-hand'].includes(type))return [b.has('hand'+side)?'hand'+side:'forearm'+side]
  if(type==='cuff')return ['forearm'+side]
  if(type==='shoe'||type==='slipper')return ['foot'+side]
  if(name==='sleeve-star')return ['forearm-left']
  if(name==='spade')return ['arm-right']
  if(name==='knot')return ['crown']
  if(['face','grin','mouth','eye','ear','brows','brows-and-nose','hairpin','blush','headphone','headband','hair-curl','hair-back','hair-temple','hair-front','hair-bangs','fringe','glasses','stitches','yawn','cheek','teardrop','horn'].includes(type))return ['head']
  return ['torso']
}
function setup(original,pose,proj){
  const {bones,refs}=Points.resolve(original,proj.points,proj.action==='left')
  // Keep the zoom centre fixed when the user edits the root joint.
  const bindRoot=original.find(b=>b.id==='torso').start
  const mat=identity().translate(pose.x+bindRoot[0],pose.y+bindRoot[1]).scale(pose.zoom).translate(-bindRoot[0],-bindRoot[1])
  const index=new Map(bones.map(b=>[b.id,b]))
  const rawIndex=new Map(original.map(b=>[b.id,b]))
  const byID=new Map()
  function place(id){
    if(byID.has(id))return byID.get(id)
    const raw=rawIndex.get(id)
    const parent=raw.parent?place(raw.parent):null
    const b=Binding.fitBone(raw,index.get(id),parent,refs,proj.follow)
    const above=parent?.matrix||mat
    const a=pose.angles[b.id]||0
    const [x,y]=b.start
    const matrix=a?above.translate(x,y).rotate(a).translate(-x,-y):above
    const rec={...b,matrix,above,base:getXY(above,b.start),tip:getXY(matrix,b.end)}
    byID.set(id,rec)
    return rec
  }
  for(const key of index.keys())place(key)
  return {byID,refs,center:byID.get('torso').base,matrix:mat,parts:new Map(),mirror:proj.action==='left'}
}
function svgTransform(node,cache){
  if(cache.has(node))return cache.get(node)
  if(!node||node.localName==='svg')return identity()
  let m=svgTransform(node.parentElement,cache)
  const list=node.transform?.baseVal
  if(list)for(let i=0;i<list.numberOfItems;i++)m=m.multiply(list.getItem(i).matrix)
  cache.set(node,m)
  return m
}
const tidy=n=>Math.abs(n)<1e-8?0:+n.toFixed(7)
const attr=m=>'matrix('+[m.a,m.b,m.c,m.d,m.e,m.f].map(tidy).join(' ')+')'
// Insert the new drawings between old default Z values. A saved Z key
// that placed a wing just behind the face must keep that relationship.
const inserted={
  ace:/^(thigh-|sock-|pocket-hand-)/,anchor:/^(thigh-|neck$|pelvis$)/,noir:/^(thigh-|sock-|folded-arm-right$)/,
  lucky:/^(thigh-|sock-|thumb-|eye-|neck$)/,luna:/^(shin-|forearm-|hand-)/,
  patch:/^(thigh-|ear-fold-|neck$)/,ember:/^tail.*-end$/,lock:/^tail.*-end$/,
  echo:/^(tail.*-end$|hand-|headphone-star$)/
}
function render(scene,proj,frame,pose,side=512,clean=false){
  const t=proj.fixed??(frame/proj.count)
  const raw=scene.frame(proj.action,t,side,{layers:true,clean,expression:pose.expression})
  // Give the collectible a movable pivot, even when it is hidden for part of the loop.
  if(proj.action==='pickup'){
    const z=scene.pose(scene.id,proj.action,t)
    const x=230+(t>=.84?43:z.ix-z.cx),y=422+(t>=.84?-27:z.iy-z.gy)
    raw.bones.push({id:'star',start:[x,y],end:[x,y-24],parent:null})
  }
  const skeleton=setup(raw.bones,pose,proj)
  const el=document.createElement('div')
  el.innerHTML=raw.svg
  const svg=el.firstElementChild
  const cache=new Map()
  for(const group of svg.querySelectorAll('g[data-part]')){
    const name=group.getAttribute('data-part')
    const chain=bind(scene.id,name,skeleton.byID).map(v=>skeleton.byID.get(v)).filter(Boolean)
    if(!chain.length)throw Error('Missing binding for '+name)
    group.setAttribute('data-joint',chain[0].id)
    const parent=svgTransform(group.parentElement,cache)
    if(Math.abs(parent.a*parent.d-parent.b*parent.c)<1e-10){
      skeleton.parts.set(name,{auto:chain[0].id,bone:chain[0].id,frame:identity(),shift:[0,0],hidden:true})
      continue
    }
    if(!proj.bindings?.[name]?.bone){
      const fitted=Binding.skin(scene.id,name,group,parent,chain)
      const m=fitted[0].matrix
      const bending=fitted.length>1&&fitted.slice(1).some(l=>l.matrix!==m)
      if(!(bending&&globalThis.bendLayer(group,parent,fitted))&&!m.isIdentity){
        group.setAttribute('transform',attr(parent.inverse().multiply(m).multiply(parent)))
      }
    }
    Binding.place(scene,proj,skeleton,group,name,chain[0].id,parent)
    skeleton.parts.get(name).chain=chain.map(b=>b.id)
  }
  if(!clean&&proj.bg!=='transparent'){
    const rect=svg.querySelector(':scope > rect')
    if(rect)rect.setAttribute('fill',proj.bg)
    const shadow=svg.querySelector('ellipse[fill="url(#trShadow)"]')
    if(shadow){
      const lift=Math.min(1,Math.max(0,-pose.y/240))
      const width=pose.zoom*(1-.5*lift)
      const slide=proj.action==='left'?-pose.x:pose.x
      const level=shadow.parentElement
      level.setAttribute('transform','translate('+slide+' 0) '+level.getAttribute('transform'))
      shadow.setAttribute('transform','scale('+width+')')
      shadow.setAttribute('opacity',String(1-.8*lift))
    }
  }
  const layers=Depth.apply(svg,Motion.depthAt(proj,frame),inserted[scene.id])
  for(const {node,id} of layers){
    let inside=node
    while(inside.children.length===1&&inside.firstElementChild.localName==='g')inside=inside.firstElementChild
    if(inside.closest('[opacity="0"]'))skeleton.parts.get(id).hidden=true
  }
  return {...skeleton,svg,layers}
}
globalThis.Rig={render,label,bind,getXY,svgTransform,attr}
})()
