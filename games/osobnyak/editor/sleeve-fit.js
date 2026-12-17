/* Redraw the three spirits' procedural sleeves in the original cloth space.
   Only the straight span changes length. The rounded caps, cuff, ribbing,
   gradients and outline widths retain the scale of the source drawing. */
;(function(){
'use strict'
const heroes=new Set(['ember','echo','lock'])
const xy=(m,[x,y])=>[m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f]
const translate=([x,y])=>'translate('+x+' '+y+') '

// Same length-dependent curves as spirit.js, with paint inherited from the
// existing paths so edits to each hero's palette remain intact.
function upper(L){
  return [
    `M0 -30 Q${.53*L} -35 ${L} -30 C${L+36} -30 ${L+39} 31 ${L} 31 Q${L*.47} 33 0 30 C-39 27 -39 -23 0 -30Z`,
    `M-20 8 Q${.47*L} 28 ${L} 9 L${L} 30 Q${.48*L} 32 -1 28 Q-16 25 -20 8Z`,
    `M${L*.49} -17 Q${L*.5} 2 ${L*.79} 16 Q${L*.4} 4 ${L*.49} -17 M-11 -24 Q${.37*L} -19 ${.52*L} -7 Q${.32*L} -23 -11 -24`
  ]
}
function lower(H){
  return [
    `M${H} -24 Q${H*.55} -35 2 -32 C-22 -32 -32 -24 -33 -5 Q-32 31 -6 33 Q${H*.37} 42 ${H+2} 26 L${H+6} 0Z`,
    `M-29 -12 Q-24 23 ${H*.73} 19 L${H-1} 25 Q${H*.35} 39 -7 31 Q-37 25 -29 -12`,
    `M-18 -23 Q${H*.12} -34 ${H-2} -21 Q${H*.11} -28 -18 -23`,
    `M${H+1} 5 Q${H*.37} 24 -7 15 Q${H*.43} 30 ${H+1} 5 M${H} -18 Q${H*.46} -8 ${H*.26} -1 Q${H*.55} -14 ${H} -18`
  ]
}
function wrap(group,transform){
  const inner=group.ownerDocument.createElementNS(group.namespaceURI,'g')
  inner.setAttribute('transform',transform)
  while(group.firstChild)inner.appendChild(group.firstChild)
  group.appendChild(inner)
}

globalThis.fitSleeve=function(group,heroId,partName,parentWorld,rawBone,fittedBone){
  if(!heroes.has(heroId)||!rawBone||!fittedBone)return false
  const star=heroId==='echo'&&partName==='sleeve-star'
  const type=star?'star':/^(arm|forearm|cuff)-(left|right)$/.exec(partName)?.[1]
  if(!type)return false
  const top=type==='arm',g=top?group.firstElementChild:group
  if(!g||g.localName!=='g')return false
  let world=parentWorld
  // Upper arm contains the cloth transform. Lower sleeve and cuff share
  // that transform in their parent, so leave it intact and work inside it.
  if(top){
    const tr=g.transform.baseVal
    for(let i=0;i<tr.numberOfItems;i++)world=world.multiply(tr.getItem(i).matrix)
  }
  const inv=world.inverse()
  const a=xy(inv,fittedBone.start),b=xy(inv,fittedBone.end)
  const s=xy(inv,rawBone.start),t=xy(inv,rawBone.end)
  if(![...a,...b,...s,...t].every(Number.isFinite))return false
  if(star){
    // Echo's embroidery sits 36% of the way from elbow to wrist.
    wrap(g,translate(a.map((x,i)=>.64*(x-s[i])+.36*(b[i]-t[i]))))
    return true
  }
  const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy)
  const angle=length>1e-6?Math.atan2(dy,dx)*180/Math.PI:0
  const transform=translate(a)+'rotate('+angle+') '
  if(type==='cuff'){
    // Anchor the existing cuff and its decorative paths at the new wrist.
    wrap(g,transform+translate([length-t[0],-t[1]]))
    return true
  }
  const paths=top?upper(length):lower(length-(heroId==='echo'?21:15))
  if(g.children.length!==paths.length||[...g.children].some(el=>el.localName!=='path'))return false
  paths.forEach((d,i)=>g.children[i].setAttribute('d',d))
  wrap(g,transform)
  return true
}
})()
