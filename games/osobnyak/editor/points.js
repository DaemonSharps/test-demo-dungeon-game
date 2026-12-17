/* Coincident endpoints share a joint. Offsets follow the original local axes
   of the bone as the base motion turns, including mirrored movement. */
(function(){
'use strict'
const endpoints=['start','end']
function resolve(bones,offsets={},mirrored=false){
  const original=new Map(bones.map(b=>[b.id,b]))
  const refs=new Map()
  function reference(b,side){
    const key=b.id+'.'+side
    if(refs.has(key))return refs.get(key)
    const o=b[side],parent=original.get(b.parent)
    if(side==='start'&&parent){
      for(const s of endpoints){
        const q=parent[s]
        if(Math.hypot(o[0]-q[0],o[1]-q[1])<=.005){
          const ref=reference(parent,s)
          refs.set(key,ref)
          return ref
        }
      }
    }
    const axis=side==='start'&&parent?parent:b
    const dx=axis.end[0]-axis.start[0],dy=axis.end[1]-axis.start[1]
    const len=Math.hypot(dx,dy)
    const u=len>1e-5?dx/len:1,v=len>1e-5?dy/len:0
    const sign=mirrored?-1:1
    const [a,c]=offsets[key]||[0,0]
    const shift=[a*u-c*v*sign,a*v+c*u*sign]
    const ref={id:b.id,side,key,u,v,sign,shift,origin:o,links:[]}
    refs.set(key,ref)
    return ref
  }
  const edited=bones.map(b=>{
    const row={...b}
    for(const side of endpoints){
      const ref=reference(b,side)
      ref.links.push({id:b.id,side})
      row[side]=b[side].map((n,i)=>n+ref.shift[i])
    }
    return row
  })
  return {bones:edited,refs}
}
function describe(live,id,side){
  const ref=live.refs.get(id+'.'+side)
  const owner=live.byID.get(ref.id)
  const matrix=(ref.side==='start'?owner.above:owner.matrix).multiply(owner.space)
  const b=live.byID.get(id),pos=side==='start'?b.base:b.tip
  const original=Rig.getXY(matrix,ref.origin)
  const inverse=matrix.inverse()
  function move(p,x,y,withArt=true){
    const [X,Y]=Rig.getXY(inverse,[x,y])
    const dx=X-ref.origin[0],dy=Y-ref.origin[1]
    const round=n=>Motion.limit(+n.toFixed(5),-4096,4096)
    const val=[round(dx*ref.u+dy*ref.v),round((dy*ref.u-dx*ref.v)*ref.sign)]
    if(Math.hypot(...val)<.0001)clear(p,ref.key)
    else {
      ;(p.points??={})[ref.key]=val
      follow(p,ref.key,withArt)
    }
  }
  return {...ref,move,pos,original}
}
function clear(p,key){
  if(!p.points)return
  delete p.points[key]
  follow(p,key,false)
  if(!Object.keys(p.points).length)delete p.points
}
function follow(p,key,active){
  if(active&&p.points?.[key])(p.follow??={})[key]=true
  else if(p.follow){
    delete p.follow[key]
    if(!Object.keys(p.follow).length)delete p.follow
  }
}
globalThis.Points={resolve,describe,clear,follow}
})()
