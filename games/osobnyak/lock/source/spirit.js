(function(global, make) {
  if(typeof module==='object' && module.exports) make(module, require)
  else {
    const m={exports:{}}
    make(m, key=>global.osobnyak[key.slice(2)])
    ;(global.osobnyak ||= {})['spirit']=m.exports
  }
})(globalThis, function(module, require) {
const {bone,part}=require('./layers')
'use strict'
const {sin,cos,PI,atan2,hypot}=Math,rad=PI/180,ink='#261b21'
const P=(d,fill=ink,w=0,s=ink,attr='')=>`<path d="${d}" fill="${fill}" stroke="${w?s:'none'}" stroke-width="${w}" ${attr}/>`
const E=(x,y,a,b,c,w=0,s=ink)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}" stroke="${w?s:'none'}" stroke-width="${w}"/>`
const G=(t,s,opacity=1)=>`<g transform="${t}" opacity="${opacity}">${s}</g>`
const R=(a,x=0,y=0)=>`rotate(${a} ${x} ${y}) `,T=(x,y)=>`translate(${x} ${y}) `,S=(x,y=x)=>`scale(${x} ${y}) `,U=id=>'url(#'+id+')'
const gradient=(id,pal,x=.24,y=1)=>`<linearGradient id="${id}" x2="${x}" y2="${y}">`+pal.split(' ').map((s,i,a)=>`<stop offset="${i/(a.length-1)}" stop-color="#${s}"/>`).join('')+'</linearGradient>'
const shine=(x,y,k,c)=>G(T(x,y)+S(k),P('M0 -1Q.05 -.08 .85 0Q.06 .055 0 1Q-.04 .07 -.87 0Q-.065 -.064 0 -1',c))
const mix=(a,b,t)=>a+(b-a)*t,ease=(t,a,b)=>{const u=Math.max(0,Math.min(1,(t-a)/(b-a)));return u*u*(3-2*u)}
const band=(f,a,b,c,d)=>ease(f,a,b)-ease(f,c,d)
function motion(z,phase=0){
 const {name,f,u,dip,height,reach,grasp,raised,rise}=z
 const i=+(name==='idle'),r=+(name==='right'),j=+(name==='jump'),d=+(name==='dance'),p=+(name==='pickup')
 const a=u*(1+i+j+p+3*d)+phase,b=sin(a),c=cos(a-.56),rock=sin(u),sweep=cos(u-.5)
 let x=(5+6*r)*sin(u-.5)+r*24+d*22*rock+12*reach
 let y=-16+(9+i*2+5*r)*b+16*dip-5*height+24*reach-5*raised+d*(6*sin(a)-6)
 let roll=2.3*sin(2*u-.4)+r*(12+2*sweep)+3*reach-5*raised+10*d*rock-5*height*sin(z.air*PI*2)
 let head=3.3*sin(a-.8)+i*4.3*z.look-r*(7+2*c)+6*dip-5*rise+7*reach-2*raised+7*d*sin(u-.67)
 const bx=z.cx,by=z.gy-148
 const tr=T(x,y)+R(roll,bx,by)
 const theta=roll*rad, dx=z.ix-x-bx,dy=z.iy-y-by
 const ix=bx+dx*cos(theta)+dy*sin(theta),iy=by+dy*cos(theta)-dx*sin(theta)
 return {...z,x,y,roll,head,a,b,c,rock,sweep,i,r,j,d,p,tr,ix,iy}
}
function tail(z,x,y,h,c,width=1){
 const {a,r,rise,dip,rock,d,reach}=z
 const scale=h/80,base=T(x,y)+R(-2+6*sin(a-1)+d*9*rock,0,0)+S(width*(1-.11*r),scale*(1-.18*dip-.33*reach+.03*rise))
 let q=sin(a-.9),b=sin(a-1.6),f=sin(a-2.28),h1=cos(a-2)
 // The inner and outer edges meet tangentially. Each piece continues
 // under the next with a rounded cap, without an ink line through the bend.
 const jx=r?-91:-15+12*b,jy=r?45+12*q:47+3*h1
 const top=r?27+10*q:40+3*h1,low=r?66+14*q:56+3*h1
 const upper=r?
   `M${jx} ${low} C-24 ${73+9*q} 35 64 35 -7 L20 -23 L-28 -18 Q-40 23 ${jx} ${top}`:
   `M${jx} ${low} C${18+14*b} ${55+3*h1} ${57+7*q} 37 34 -14 L-32 -19 Q-36 14 ${-20+7*q} 23 C${-1+7*q} 30 ${-4+11*b} ${38+3*h1} ${jx} ${top}`
 const curl=r?
   `M${jx} ${top} C-135 ${29+9*q} -151 ${-6+25*b} -185 ${16+24*b}
   C-211 ${35+24*b} -191 ${59+23*b+6*f} -170 ${50+23*b+6*f} C-202 ${45+23*b+7*f} -181 ${12+24*b} -155 ${33+24*b}
   Q-128 ${57+18*q} ${jx} ${low}`:
   `M${jx} ${top} C${-60+14*b} ${46+2*h1} ${-62+24*f} ${79+3*h1} ${-19+24*f} ${81+3*h1}
   C${-44+24*f} ${71+3*h1} ${-34+14*b} ${low} ${jx} ${low}`
 const end=r?[-170,50+23*b+6*f]:[-19+24*f,81+3*h1]
 bone('tail',0,0,jx,jy,z.tr+base,'torso')
 bone('tail-tip',jx,jy,...end,z.tr+base,'tail')
 const cap=(path,dir)=>{
   const x=jx+dir*(low-top)*.68,y=dir>0?low:top,z=dir>0?top:low
   return P(path+` C${x} ${y} ${x} ${z} ${jx} ${z}Z`,c)+P(path,'none',2.7)
 }
 const id=r?'tail-flight':'tail'
 return G(base,part(id,cap(upper,-1))+part(id+'-end',cap(curl,1)))
}
function targets(z,side,ex,ey,wx,wy,length=58,dist=20,offset=0){
 let q=z.grasp
 if(q<.0001)return [ex,ey,wx,wy]
 const tx=z.ix+side*dist,ty=z.iy+offset
 const a=side*(.31+.64*z.raised)-.19*z.reach
 return [mix(ex,tx+a*length,q),mix(ey,ty-length*(.94-.94*z.raised),q),mix(wx,tx,q),mix(wy,ty,q)]
}
function sleeve(side,sx,sy,ex,ey,wx,wy,w,c,shade,light,cuff,trim,mode=0,tr=''){
 const sideName=side<0?'left':'right'
 const top=sy===213?[259,155]:sy===613?[1020,557]:[625,988]
 bone('shoulder-'+sideName,...top,sx,sy,tr,'torso')
 bone('arm-'+sideName,sx,sy,ex,ey,tr,'shoulder-'+sideName)
 bone('forearm-'+sideName,ex,ey,wx,wy,tr,'arm-'+sideName)
 const a=atan2(ey-sy,ex-sx)/rad,b=atan2(wy-ey,wx-ex)/rad
 const k=w/31,L=hypot(ex-sx,ey-sy)/k,F=hypot(wx-ex,wy-ey)/k,H=F-(mode===2?21:15)
 let arm=G(T(sx,sy)+R(a)+S(k,side*k),
 P(`M0 -30 Q${.53*L} -35 ${L} -30 C${L+36} -30 ${L+39} 31 ${L} 31 Q${L*.47} 33 0 30 C-39 27 -39 -23 0 -30Z`,c,2.55/k)
 +P(`M-20 8 Q${.47*L} 28 ${L} 9 L${L} 30 Q${.48*L} 32 -1 28 Q-16 25 -20 8Z`,shade)
 +P(`M${L*.49} -17 Q${L*.5} 2 ${L*.79} 16 Q${L*.4} 4 ${L*.49} -17 M-11 -24 Q${.37*L} -19 ${.52*L} -7 Q${.32*L} -23 -11 -24`))
 let low=P(`M${H} -24 Q${H*.55} -35 2 -32 C-22 -32 -32 -24 -33 -5 Q-32 31 -6 33 Q${H*.37} 42 ${H+2} 26 L${H+6} 0Z`,c,2.6/k)
 +P(`M-29 -12 Q-24 23 ${H*.73} 19 L${H-1} 25 Q${H*.35} 39 -7 31 Q-37 25 -29 -12`,shade)
 +P(`M-18 -23 Q${H*.12} -34 ${H-2} -21 Q${H*.11} -28 -18 -23`,light)
 +P(`M${H+1} 5 Q${H*.37} 24 -7 15 Q${H*.43} 30 ${H+1} 5 M${H} -18 Q${H*.46} -8 ${H*.26} -1 Q${H*.55} -14 ${H} -18`,shade)
 let edge=P(`M${H-1} -26 Q${H+6} -32 ${F} -24 Q${F+10} -8 ${F+3} 23 Q${H+7} 30 ${H-1} 27 Q${H-10} -2 ${H-1} -26Z`,cuff,2.3/k)
 if(mode!==1)for(let y=-19;y<=20;y+=8)edge+=P(`M${H-5+.009*y*y} ${y} Q${H+3} ${y+2} ${F+3-.005*y*y} ${y-1}`,'none',1,trim)
 if(mode===2)edge+=E(F+1,0,5,21,ink,1.3)
 const fore=G(T(ex,ey)+R(b)+S(k,side*k),part('forearm-'+sideName,low)+part('cuff-'+sideName,edge))
 return {arm:part('arm-'+sideName,arm),fore}
}
module.exports={ink,P,E,G,R,T,S,U,gradient,shine,mix,ease,band,motion,tail,targets,sleeve}
})
