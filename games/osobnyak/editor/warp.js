// SVG skinning for drawings which span multiple joints. Input coordinates are
// in the 460-unit scene. No layout or external resources required.
;(function (api) {
  'use strict'
  const xy = (m, [x, y]) => [m.a*x + m.c*y + m.e, m.b*x + m.d*y + m.f]
  const lerp = (a,b,t) => [a[0]+t*(b[0]-a[0]), a[1]+t*(b[1]-a[1])]
  const norm = (x,y) => {const s=Math.hypot(x,y)||1;return [x/s,y/s]}
  const near = (a,b) => ['a','b','c','d','e','f'].every(k=>Math.abs(a[k]-b[k])<1e-8)
  const finite = m => [m.a,m.b,m.c,m.d,m.e,m.f].every(Number.isFinite)
  const matrix = m => 'matrix('+[m.a,m.b,m.c,m.d,m.e,m.f].join(' ')+')'
  const point = p => (+p[0].toFixed(4))+' '+(+p[1].toFixed(4))

  // Transition along the bisector of the two rest axes. It stays responsive
  // on knees which are already bent in the source clip.
  function zone(prev,next,a,b) {
    const [x,y]=next.start
    const px=x-prev.start[0], py=y-prev.start[1]
    const qx=next.end[0]-x, qy=next.end[1]-y
    const [u,v]=norm(px,py), [w,h]=norm(qx,qy)
    const [nx,ny]=Math.hypot(u+w,v+h)>.01 ? norm(u+w,v+h) : [w,h]
    const radius=Math.max(3,Math.min(40,Math.min(Math.hypot(px,py),Math.hypot(qx,qy))*.5))
    const project=p=>((p[0]-x)*nx+(p[1]-y)*ny)/radius
    const angle=m=>Math.atan2(m.b-m.c,m.a+m.d)
    const delta=angle(b)-angle(a), turn=Math.atan2(Math.sin(delta),Math.cos(delta))
    const start=xy(a,next.start),end=xy(b,next.start)
    // Remove relative rotation, blend scale and shear, then reapply a
    // fraction of the rotation. This preserves the thickness of the joint.
    const C=Math.cos(turn),S=Math.sin(turn)
    const ba=b.a*C+b.b*S, bb=b.b*C-b.a*S, bc=b.c*C+b.d*S, bd=b.d*C-b.c*S
    function blend(p,t) {
      const o=lerp(start,end,t),dx=p[0]-x,dy=p[1]-y
      const U=(a.a+(ba-a.a)*t)*dx+(a.c+(bc-a.c)*t)*dy
      const V=(a.b+(bb-a.b)*t)*dx+(a.d+(bd-a.d)*t)*dy
      const co=Math.cos(turn*t),si=Math.sin(turn*t)
      return [o[0]+U*co-V*si,o[1]+U*si+V*co]
    }
    return {project,blend,b}
  }

  // Split Béziers only where skin weights vary, using de Casteljau
  // subdivision. Long straight segments across a knee need splitting too.
  function mapPath(data,world,local,joints,skin) {
    const tokens=data.match(/[a-z]|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi)||[]
    const code = s=>/^[a-z]$/i.test(s)
    let ix=0,cmd='',cur=[0,0],first=cur,control=null,was=''
    const out=[]
    function number(){
      const x=Number(tokens[ix++])
      if(!Number.isFinite(x))throw Error('Unexpected SVG coordinate')
      return x
    }
    function coord(relative){
      return [number()+(relative?cur[0]:0),number()+(relative?cur[1]:0)]
    }
    const convert=p=>point(xy(local,skin(p)))
    function segment(pts,depth=0){
      if(depth<7 && joints.some(({project})=>{
        let lo=Infinity,hi=-Infinity
        for(const p of pts){const s=project(p);lo=Math.min(lo,s);hi=Math.max(hi,s)}
        return lo<1 && hi> -1 && hi-lo>(pts.length===2?.24:.4)
      })){
        let q=pts.slice(),left=[q[0]],right=[q.at(-1)]
        for(let l=q.length-1;l>0;l--){
          for(let k=0;k<l;k++)q[k]=lerp(q[k],q[k+1],.5)
          left.push(q[0]);right.unshift(q[l-1])
        }
        segment(left,depth+1);segment(right,depth+1)
        return
      }
      out.push(['','','L','Q','C'][pts.length])
      for(let k=1;k<pts.length;k++)out.push(convert(pts[k]))
    }
    while(ix<tokens.length){
      if(code(tokens[ix]))cmd=tokens[ix++]
      const op=cmd.toUpperCase(),rel=op!==cmd
      if(op==='M'){
        cur=coord(rel);first=cur
        out.push('M',convert(xy(world,cur)))
        cmd=rel?'l':'L'
      }else{
        let q=[cur],mirror=[2*cur[0]-(control||cur)[0],2*cur[1]-(control||cur)[1]]
        switch(op){
          case 'Z': q.push(first);cmd='';break
          case 'H': q.push([number()+(rel?cur[0]:0),cur[1]]);break
          case 'V': q.push([cur[0],number()+(rel?cur[1]:0)]);break
          case 'L': q.push(coord(rel));break
          case 'C': q.push(coord(rel),coord(rel),coord(rel));break
          case 'Q': q.push(coord(rel),coord(rel));break
          case 'S': q.push(was==='C'||was==='S'?mirror:cur,coord(rel),coord(rel));break
          case 'T': q.push(was==='Q'||was==='T'?mirror:cur,coord(rel));break
          default: throw Error('Unsupported path command')
        }
        segment(q.map(p=>xy(world,p)))
        if(op==='Z')out.push('Z')
        cur=q.at(-1);control=q.at(-2)
      }
      was=op
    }
    return out.join(' ')
  }

  // Returns false without modifying the DOM if rigid fallback is needed.
  api.bendLayer=function(group,parentWorld,chain) {
    if(!group||!parentWorld||!chain||chain.length<2||chain.some(b=>!b?.matrix))return false
    try {
      const base=chain[0].matrix,inv=parentWorld.inverse(),unpose=base.inverse()
      if(!finite(inv)||!finite(unpose))return false
      const relative=chain.map(b=>unpose.multiply(b.matrix))
      const transform=inv.multiply(base).multiply(parentWorld)
      if(!finite(transform)||!relative.every(finite))return false
      const staged=[]
      if(!chain.every(b=>near(b.matrix,base))){
        const joints=chain.slice(1).map((b,j)=>zone(chain[j],b,relative[j],relative[j+1]))
        function skin(p){
          let result=p
          for(const j of joints){
            const s=j.project(p)
            if(s<=-1)break
            if(s>=1){result=xy(j.b,p);continue}
            const a=(s+1)*.5
            result=j.blend(p,a*a*(3-2*a))
            break
          }
          return result
        }
        function visit(node,parent){
          let w=parent
          if(node.hasAttribute('transform')){
            const list=node.transform.baseVal
            for(let k=0;k<list.numberOfItems;k++){
              const m=list.getItem(k).matrix
              w=w.multiply(new DOMMatrix([m.a,m.b,m.c,m.d,m.e,m.f]))
            }
          }
          if(node.localName==='path'){
            const l=w.inverse()
            if(!finite(l))throw Error('Collapsed pose')
            const d=mapPath(node.getAttribute('d')||'',w,l,joints,skin)
            if(/NaN|Infinity/.test(d))throw Error('Invalid pose')
            staged.push([node,d])
          }else if(['g','clipPath','defs','mask'].includes(node.localName)){
            for(const child of node.children)visit(child,w)
          }else if(!['linearGradient','radialGradient','title','desc'].includes(node.localName)){
            throw Error('Unsupported layer geometry')
          }
        }
        for(const child of group.children)visit(child,parentWorld)
      }
      for(const [path,d] of staged)path.setAttribute('d',d)
      if(!near(base,new DOMMatrix()))group.setAttribute('transform',matrix(transform))
      return true
    }catch{ return false }
  }
})(globalThis)
