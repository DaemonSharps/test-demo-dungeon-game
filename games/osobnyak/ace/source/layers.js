(function(global, make) {
  if(typeof module==='object' && module.exports) make(module, require)
  else {
    const m={exports:{}}
    make(m, key=>global.osobnyak[key.slice(2)])
    ;(global.osobnyak ||= {})['layers']=m.exports
  }
})(globalThis, function(module, require) {
'use strict'
// Mark drawings without changing their order. The regular render removes the wrappers.
function part(id,fragment){
  if (!fragment) return ''
  return '<g data-part="'+id+'">'+fragment+'</g><!--end-part-->'
}
const plain=svg=>svg.replace(/<g data-part="[^"]+">|<\/g><!--end-part-->/g,'')
function apply(x,y,transform=''){
  // SVG transforms are applied right to left to a column vector.
  for(const [,op,args] of [...transform.matchAll(/([A-Za-z]+)\(([^)]*)\)/g)].reverse()){
    const [a,b,c,d,e,f]=(args.match(/-?(?:\d*\.)?\d+(?:e[+-]?\d+)?/gi)||[]).map(Number)
    if(op==='translate'){x+=a;y+=b||0}
    else if(op==='scale'){x*=a;y*=b??a}
    else if(op==='rotate'){
      let t=a*Math.PI/180,u=b||0,v=c||0,X=x-u,Y=y-v
      x=u+X*Math.cos(t)-Y*Math.sin(t)
      y=v+X*Math.sin(t)+Y*Math.cos(t)
    }else if(op==='matrix') [x,y]=[a*x+c*y+e,b*x+d*y+f]
    else if(op==='skewX')x+=Math.tan(a*Math.PI/180)*y
    else if(op==='skewY')y+=Math.tan(a*Math.PI/180)*x
    else throw new Error('Unsupported transform '+op)
  }
  return [x,y]
}
let recording
function bone(id,x,y,xx,yy,transform='',parent=''){
  if (recording) recording.push({id,parent:parent||null,start:apply(x,y,transform),end:apply(xx,yy,transform)})
}
function trace(draw){
  const before=recording,bones=[]
  recording=bones
  try {return {body:draw(),bones}} finally {recording=before}
}
function project(bones,tr){
  const point=xy=>apply(...xy,tr).map(v=>+v.toFixed(3))
  return bones.map(({id,parent,start,end})=>({id,parent,start:point(start),end:point(end)}))
}
function overlay(bones){
  const dots=new Map()
  const lines=bones.map(({id,start,end})=>{
    dots.set(start.join(','),start);dots.set(end.join(','),end)
    return '<path d="M'+start+'L'+end+'"><title>'+id+'</title></path>'
  }).join('')
  return '<g stroke-linecap="round" fill="none"><g stroke="#2b1833" stroke-width="5.6">'+lines+'</g><g stroke="#5bf2da" stroke-width="2.9">'+lines+'</g><g stroke="#231831" fill="#ffdf68" stroke-width="1.7">'+[...dots.values()].map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="4.3"/>').join('')+'</g></g>'
}
module.exports={part,bone,trace,plain,project,overlay}
})
