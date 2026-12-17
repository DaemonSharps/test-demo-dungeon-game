/* Rest-shape adaptation and per-part attachment in scene coordinates.
   Projects store only validated numeric properties and a frame reference.
   No SVG markup is read from a project. */
;(function(){
'use strict'
const cache=new WeakMap()
const identity=()=>new DOMMatrix()
const xy=(m,p)=>[m.a*p[0]+m.c*p[1]+m.e,m.b*p[0]+m.d*p[1]+m.f]
const differs=(a,b)=>a[0]!==b[0]||a[1]!==b[1]
const angle=b=>Math.atan2(b.end[1]-b.start[1],b.end[0]-b.start[0])*180/Math.PI
const length=b=>Math.hypot(b.end[1]-b.start[1],b.end[0]-b.start[0])
const array=m=>[m.a,m.b,m.c,m.d,m.e,m.f]
function align(raw,fit,stretch=true,tip=false){
  const from=tip?raw.end:raw.start,to=tip?fit.end:fit.start
  const factor=stretch&&length(raw)>.5?Math.max(.02,length(fit)/length(raw)):1
  const turn=length(fit)<.01?angle(raw):angle(fit)
  return identity().translate(...to).rotate(turn).scale(factor,1).rotate(-angle(raw)).translate(-from[0],-from[1])
}
function fitBone(raw,edited,parent,refs,follow){
  // Free branches such as hair follow their supporting bone. A chain with
  // a shared joint keeps its other endpoint in place (elbow between two pins).
  const linked=refs.get(raw.id+'.start').id!==raw.id
  const space=parent?(linked?parent.space:parent.fitMatrix):identity()
  const bone={...edited},fit={}
  for(const s of ['start','end']){
    const ref=refs.get(raw.id+'.'+s)
    bone[s]=xy(space,edited[s])
    fit[s]=follow?.[ref.key]?bone[s]:xy(space,raw[s])
  }
  // Moving a wrist with its artwork carries the grip by the same amount.
  // Leave the fingertip free to be positioned explicitly in the rig editor.
  if(linked&&/^hand-/.test(raw.id)&&differs(fit.start,raw.start)&&!differs(bone.end,xy(space,raw.end))){
    bone.end=fit.end=raw.end.map((n,i)=>n+fit.start[i]-raw.start[i])
  }
  const fitted=differs(fit.start,raw.start)||differs(fit.end,raw.end)
  const fitMatrix=fitted?align(raw,fit,!/^hand-/.test(raw.id)):identity()
  return {...bone,raw,space,fit,fitMatrix,fitted}
}
function skin(id,name,node,parent,chain){
  const main=chain[0]
  if(main.fitted&&fitSleeve(node,id,name,parent,main.raw,main.fit))return [main]
  if(!chain.some(b=>b.fitted))return chain
  return chain.map(b=>{
    // Hands that end a single-piece sleeve rotate at the wrist but keep
    // their size when the sleeve changes length.
    const tip=/^(palm|fist|hand|cuff)-/.test(name)&&b.id.startsWith('forearm-')
    const fitting=tip?align(b.raw,b.fit,false,true):b.fitMatrix
    return {...b,start:b.raw.start,end:b.raw.end,matrix:b.fitted?b.matrix.multiply(fitting):b.matrix}
  })
}
function basis(live,id,tip=false){
  const b=live.byID.get(id),mirror=live.mirror?-1:1
  if(!b)return live.matrix.translate(230,230).scale(mirror,1)
  const start=xy(b.matrix,b.fit.start),end=xy(b.matrix,b.fit.end)
  const x=end[0]-start[0],y=end[1]-start[1]
  const rot=Math.hypot(x,y)<.001?Math.atan2(b.matrix.b,b.matrix.a):Math.atan2(y,x)
  const z=Math.hypot(live.matrix.a,live.matrix.b)
  return identity().translate(...(tip?end:start)).rotate(rot*180/Math.PI).scale(z,z*mirror)
}
function offset(frame,setting){
  const x=setting?.x||0,y=setting?.y||0
  return [frame.a*x+frame.c*y,frame.b*x+frame.d*y]
}
function capture(scene,source,id){
  if(cache.has(source))return cache.get(source)
  const clip={id:scene.id,action:source.action,fixed:source.t,keys:[],count:1,bg:'transparent',points:source.points,follow:source.follow}
  const live=Rig.render(scene,clip,0,source.pose,512,true)
  const row=live.layers.find(r=>r.id===id)
  if(!row)return null
  const group=row.node.cloneNode(true)
  group.removeAttribute('data-part');group.removeAttribute('data-joint')
  group.setAttribute('transform',Rig.attr(Rig.svgTransform(row.node,new Map())))
  cache.set(source,group)
  return group
}
function place(scene,p,live,node,name,auto,parent){
  const opt=p.bindings?.[name]
  const bone=opt?.bone||auto
  const tip=opt?.bone?!!opt.tip:/^(palm|fist|hand|cuff)-/.test(name)&&bone.startsWith('forearm-')
  const frame=basis(live,bone,tip)
  const shift=offset(frame,opt)
  const info={auto,bone,frame,shift,tip}
  live.parts.set(name,info)
  if(!opt)return
  const back=parent.inverse()
  if(opt.bone){
    const ref=capture(scene,opt.source,name)
    if(ref){
      const tr=frame.translate(opt.x,opt.y).multiply(new DOMMatrix(opt.rest))
      node.replaceChildren(ref.cloneNode(true))
      node.setAttribute('transform',Rig.attr(back.multiply(tr)))
      node.setAttribute('data-joint',bone)
      return
    }
  }
  if(shift[0]||shift[1]){
    const delta=back.multiply(identity().translate(...shift)).multiply(parent)
    node.setAttribute('transform',Rig.attr(delta)+' '+(node.getAttribute('transform')||''))
  }
}
function reset(p,id){
  if(!p.bindings)return
  delete p.bindings[id]
  if(!Object.keys(p.bindings).length)delete p.bindings
}
function move(p,id,info,x,y){
  const inv=info.frame.inverse()
  const round=v=>Motion.limit(+v.toFixed(5),-8192,8192)
  const u=round(inv.a*x+inv.c*y),v=round(inv.b*x+inv.d*y)
  const previous=p.bindings?.[id]
  if(!u&&!v&&!previous?.bone)return reset(p,id)
  ;(p.bindings??={})[id]={...previous,x:u,y:v}
}
function attach(p,live,at,id,bone,tip=false){
  const prev=p.bindings?.[id],info=live.parts.get(id)
  if(bone==='auto'){
    if(!prev?.bone)return
    reset(p,id)
    if(prev.prior)(p.bindings??={})[id]={...prev.prior}
    return
  }
  if(prev?.bone===bone&&!!prev.tip===tip)return
  const source=prev?.source||Motion.plain({action:p.action,t:p.fixed??at/p.count,pose:Motion.sample(p,at),points:p.points,follow:p.follow})
  const current=prev?.bone?info.frame.translate(prev.x,prev.y).multiply(new DOMMatrix(prev.rest)):identity().translate(...info.shift)
  const rest=array(basis(live,bone,tip).inverse().multiply(current))
  const prior=prev?.bone?prev.prior:prev
  const entry={bone,x:0,y:0,rest,source}
  if(tip)entry.tip=true
  if(prior)entry.prior={x:prior.x,y:prior.y}
  ;(p.bindings??={})[id]=entry
}
globalThis.Binding={fitBone,skin,place,move,attach,reset}
})()
