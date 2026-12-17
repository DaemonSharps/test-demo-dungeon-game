(function(global, make) {
  if(typeof module==='object' && module.exports) make(module, require)
  else {
    const m={exports:{}}
    make(m, key=>global.osobnyak[key.slice(2)])
    ;(global.osobnyak ||= {})['skeleton']=m.exports
  }
})(globalThis, function(module, require) {
'use strict'
// Anchor, a stitched canvas doll. Coordinate system follows the lineup.
const {part,bone}=require('./layers')
const {sin,cos,PI,max,min,hypot,atan2}=Math, rad=PI/180
const ink='#241918',shade='#3c2b26'
const g=(x,s,o=1)=>'<g transform="'+x+'" opacity="'+o+'">'+s+'</g>'
const T=(x,y)=>'translate('+x+' '+y+') ',R=(a,x=0,y=0)=>'rotate('+a+' '+x+' '+y+') ',S=(x,y=x)=>'scale('+x+' '+y+') '
const P=(d,f='',w=0,c=ink,extra='')=>'<path d="'+d+'" stroke-width="'+w+'" stroke="'+(w?c:'none')+'" fill="'+(f||'none')+'" '+extra+'/>'
const L=(d,w=1.5,c=ink,dash='')=>P(d,'',w,c,dash?'stroke-dasharray="'+dash+'"':'')
const O=(x,y,a,b,f,w=0,c=ink)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'" fill="'+f+'" stroke-width="'+w+'" stroke="'+(w?c:'none')+'"/>'
const C=(x,y,r,f,w,c)=>O(x,y,r,r,f,w,c)
const url=id=>'url(#an'+id+')',grad=(id,a,b,c,x=.23,y=.99)=>'<linearGradient id="an'+id+'" x2="'+x+'" y2="'+y+'"><stop stop-color="#'+a+'"/><stop offset=".54" stop-color="#'+b+'"/><stop offset="1" stop-color="#'+c+'"/></linearGradient>'
const defs='<defs>'+grad('bag','847b7f','968f91','72696b')+grad('skin','978d8d','847c80','62585b',.87,.6)+grad('canvas','d0ae95','ffe3c8','dfb99b',.58,.85)+grad('pants','7d6250','674e3d','43332c',.85,.56)+grad('leather','493832','362823','281e1a')+grad('toe','5c4840','463632','362824',.93,.48)+grad('wood','fff1d2','ecc097','c0895e')+'</defs>'
const mix=(a,b,t)=>a+(b-a)*t
const clamp=x=>min(1,max(0,x))
function smooth(t,a,b){let w=clamp((t-a)/(b-a));return w*w*(3-2*w)}
const band=(f,a,b,c,d)=>smooth(f,a,b)-smooth(f,c,d)
// Four runs of uneven saddle stitches and flecks of worn canvas
const [bag,stitches]=(()=>{
 let border=''
 for(let i=-6;i<=6;i++){
   let x=i*12+sin(i*1.7)
   border+=L('M'+x+' -64 l'+(1+2*cos(i*3))+' 8 M'+(x+2)+' 56 l'+(-1+1.6*sin(i))+' 8',2.55)
 }
 for(let i=-4;i<=4;i++)border+=L('M-97 '+(11*i+1)+' l9 '+(1.7*cos(i*3))+' M89 '+(i*11+1)+' l8 '+(1.7*sin(i*1.4)),2.55)
 for(let i=0;i<6;i++)border+=L('M-5 '+(-51+i*10)+' l10 '+(1.4*cos(i*3)),1.9)
 let nap=''
 for(let i=1;i<72;i++){
   let x=(i*83%173)-86,y=(i*39%107)-54
   nap+=((i%3===0)?'M'+x+' '+y+'l1.5 -1.7 ':'M'+x+' '+y+'l.9 .1 ')
 }
 return [P('M-71 -60 Q-91 -60 -93 -38 Q-96 -3 -94 39 Q-93 57 -75 59 Q-5 61 74 60 Q94 60 93 38 Q95 2 94 -41 Q93 -60 73 -60 Q3 -62 -71 -60Z',url('bag'),3)
 +P('M-92 -8 Q-88 38 -83 44 Q-80 54 -63 54 Q21 60 75 54 Q86 54 91 30 L91 45 Q89 58 73 58 H-74 Q-90 55 -92 38Z','#685d60')
 +L('M-81 -50 Q-77 -56 -64 -55 L-8 -56 M4 -56 L52 -56 M82 -51 l4 4',1.2,'#b4a39c')
 +g('',L(nap,1,'#42383c'),.33),
 L('M0 -61 Q-1 -32 0 8',1.8)+border
 +L('M-87 -51 l-4 -5 M84 -52 l5 -5 M-87 53 l-4 4 M86 54 l4 3',2.4)]
})()
const button=C(-1,4,34,'#40302a',1.7)+C(0,0,33,url('wood'),2.3)+C(0,0,26,'#d59d72',1.1,'#804e3e')+C(0,1.3,23.1,'#e4b892',1.6,'#fde1b9')
 +L('M-27 -7 Q-20 -30 5 -28 M12 -26 l3 1',2.7,'#fff2d6')
 +L('M-28 11 Q-19 31 5 30',1.35,'#986340')
 +[-1,1].map(s=>C(9*s,-9,3.8,ink)+C(9*s,9,3.8,ink)).join('')
 +L('M-9 -9 Q0 0 9 9 M9 -9 Q-2 -1 -9 9',5.2)+L('M8 -10 L-9 7',1,'#604339')
const rope='M0 0 C-12 -14 -17 -61 -3 -59 C15 -59 7 -24 0 0'
const loop=L(rope,8)+L(rope,4.7,'#c29469')+L(rope,4.8,'#6c4938','1.2 4.8')+L(rope,1.8,'#e7c595','2.1 3.9')
function face(z,dx,dy,angle,twist,wrinkle,blink,joy,look,focus,run){
 const bob=sin(3*z.u)
 const ht=T(247+dx,945+dy)+R(angle)
 bone('crown',0,0,2,-60,ht,'head')
 let loops=[-1,0,1].map(s=>{
   const id='loop-'+['left','middle','right'][s+1]
   const transform=T(2,-60)+R(-11+s*46+twist*(1+s*.17))+S(1,(1-.1*(s*s))*wrinkle)
   bone(id,0,0,-3,-59,ht+transform,'crown')
   return part(id,g(transform,loop))
 }).join('')
 const closure=clamp(max(blink,joy)),k=1-closure,dyL=6*blink-7*joy
 const lid='M-76 '+(1+dyL)+' Q-40 '+(1+dyL-19*joy)+' 2 '+(1+dyL)
 const white='M-69 1 Q-65 27 -40 27 Q-18 25 -11 1 Z'
 let eye=g(T(0,dyL+closure*1.2)+' scale(1 '+max(.001,k)+')',
  '<clipPath id="anEye">'+P(white,'white')+'</clipPath>'+P(white,url('canvas'))+
  '<g clip-path="url(#anEye)">'+C(-40+15*look,2+6*focus,11.3,ink)+'</g>'+L('M-69 1 Q-65 27 -40 27 Q-18 25 -11 1',1.8),min(1,k*9)*clamp(1.35-2.7*joy))
 +L(lid,3.6)+L('M-68 '+(5+dyL)+' l5 .2 M-4 '+(5+dyL)+'l4 -.5',1,'#504247')
 const turn=T(45+run*4,-5)+R(2+joy*62+look*6+bob*2)
 const shift=T(11*run,0)
 bone('button',0,0,12,-12,ht+shift+turn,'head')
 eye=part('eye',eye)+part('button',g(turn,button))
 if(joy>0)eye+=part('blush',g('',L('M-54 15l-4 8 M-46 15l-4 8 M-38 15l-4 8',2.5,'#ffc3a0'),joy))
 return g(ht,loops+part('head',bag)+part('stitches',stitches)+g(shift,eye)+part('knot',L('M-6 -57l12 .5',2.4)))
}
// Sneakers, each drawn around its ankle, at 60 px above the ground.
const boot= P('M-37 45 Q-41 24 -34 12 L-35 -1 L22 -7 L29 17 Q56 18 58 42 L61 52 Q28 60 -37 55Z',url('leather'),2.8)
 +P('M-31 16 Q-30 30 -28 44 L-11 45 Q-13 25 6 19 Q-11 17 -16 3Z','#59443a',1.1)
 +P('M-5 44 Q-6 28 11 22 Q28 15 43 23 Q57 27 57 43Z',url('toe'),2)
 +L('M-1 35 Q2 26 15 24 M20 23 L24 23 M47 27 L50 29',1.35,'#82675a')
 +P('M-37 44 L-20 45 Q21 40 60 43 L62 55 L52 57 L50 54 L48 57 L40 58 L38 55 L36 58 L28 59 L26 56 L23 59 L15 59 L14 56 L12 59 L-14 57 L-16 54 L-18 57 L-36 56Z','#624a3d',2.7)
 +L('M-31 47 l70 -2 M43 45 l10 -1',1,'#92755f')
 +L('M-28 50l-1 5 M-23 51l-1 4 M55 49 l1 5',1.6)
 +L('M-27 21 Q-34 34 -30 41',1.5,'#87705f')
 +[1,.76].map((s,i)=>g(T(10,13+i*8)+S(s,1),C(-12,0,3.9,ink)+C(12,0,3.9,ink)+L('M-12 0 Q1 -6 12 0',4,ink)+L('M-12 0 Q1 -6 12 0',2.4,'#c89a6f'))).join('')
 +g(T(0,8),L('M8 5 C-8 -14 -18 13 8 5 C26 -13 38 14 8 5 Q15 9 15 18 M8 5 L-3 15',4.4)
 +L('M8 5 C-8 -14 -18 13 8 5 C26 -13 38 14 8 5 Q15 9 15 18 M8 5 L-3 15',2.1,'#c79570'))
function leg(s,hx,hy,kx,ky,ax,ay,roll,run){
 // Baggy trouser silhouettes are anchored to the hip, knee and cuff.
 let xb=s*(kx-hx),yb=ky-hy,x=s*(ax-hx),y=ay-hy
 const upper='M-8 -1 L'+xb+' '+yb,lower='M'+xb+' '+yb+' L'+x+' '+(y-14)
 let cuff='M-42 -23 Q-49 -12 -41 -4 L-44 1 Q-42 12 -27 10 Q0 5 34 8 Q45 6 39 -5 L43 -13 Q36 -32 23 -34 Q-29 -42 -42 -23Z'
 let knee='M-37 -2 Q-34 -21 -16 -22 Q17 -32 31 -20 L36 -11 L33 -5 L39 3 L29 17 Q0 32 -33 15Z'
 const thigh=L(upper,65)+L(upper,60,'#5f483b')
 const cloth=L(lower,65)+g(T(x,y),P(cuff,ink,2.7))+g(T(xb,yb),P(knee,ink,2.7))+
 L(lower,60,'#5f483b')+
 g(T(xb,yb),P(knee,url('pants'))+
 P('M-29 1 Q-8 -12 23 0 Q-3 -5 -29 1 M-2 -18 Q10 -9 29 -12 Q9 -6 -2 -18 M-8 -5 Q17 -3 25 13 Q13 1 -8 -5',ink)+
 L('M24 -15l3 5 M29 0 l3 6 M-23 -11 l2 6',1,shade))+
 g(T(x,y),P(cuff,url('pants'))+
 P('M-42 -6 Q-25 -22 5 -19 Q12 -18 36 -29 Q33 -25 24 -21 Q8 -15 2 -16 Q-26 -21 -42 -6',ink)+
 P('M-42 -3 Q-40 -9 -18 -14 L-29 -10 Q4 -8 34 -12 L42 -13 L37 -8 L39 -1 Q36 4 -29 10 Q-39 9 -42 -3Z','#48362d')+
 P('M-39 7 Q-18 -14 34 3 Q0 -3 -28 9Z',ink)+
 L('M-36 0l4 4 M-29 -2 l3 5 M30 -4 l-4 6 M33 -5l-3 7',1.1))
 const side=s<0?'left':'right',shoe=T(ax,ay)+R(roll)+S(run?1:s,1)
 bone('thigh-'+side,hx,hy,kx,ky,'','hip-'+side)
 bone('shin-'+side,kx,ky,ax,ay,'','thigh-'+side)
 bone('boot-'+side,0,0,48,40,shoe,'shin-'+side)
 return part('boot-'+side,g(shoe,boot))+g(T(hx,hy)+S(s,1),part('thigh-'+side,thigh)+part('trousers-'+side,cloth))
}
const neck=P('M207 991 L218 965 Q244 951 269 967 L264 1001 Q263 1018 259 1020 Q233 1034 207 991Z',url('skin'),1.8)
 +P('M210 991 L257 1017 L264 983 L222 972Z','#52433f')
const pelvis=P('M185 1069 Q233 1049 293 1072 L298 1114 Q246 1157 186 1112Z',url('pants'),2.45)
 +P('M208 1097 L248 1117 L276 1087 L269 1111 L243 1132Z','#45342e')
const tank=P('M176 1008 Q184 990 207 990 L268 1000 Q286 1005 293 1055 L305 1082 Q278 1120 231 1115 Q211 1110 194 1086 L171 1056Z',url('canvas'),2.8)

 +P('M179 1001 C217 980 214 1061 178 1050Z','#3c302e',2.1)
 +P('M276 1014 Q276 1047 289 1057 L287 1043Z',shade,1.6)
 +P('M179 1051 Q195 1047 220 1070 Q209 1059 190 1061 Q219 1103 250 1102 Q282 1101 301 1080 Q281 1118 231 1113 Q214 1110 191 1077Z','#bf997d')
 +P('M184 1059 Q207 1057 214 1074 Q207 1065 184 1059 M269 1088 Q282 1074 299 1071 Q279 1079 269 1088',shade)
 +L('M199 997 C215 1013 213 1052 190 1054 M211 1002 Q236 1035 262 1021 M191 1066 Q226 1114 262 1104 Q283 1100 301 1081',.95,'#897161','2 2')
const emblem=P('M246 1041 L248 1079 Q239 1083 231 1070 L236 1069 L225 1060 L222 1076 L227 1073 Q235 1087 254 1097 Q270 1090 278 1074 L282 1079 L277 1062 L266 1070 L271 1071 Q263 1083 255 1079 L252 1041Z','#35272a')
 +L('M237 1048l25 1',4.5,'#35272a')+C(249,1037,5.1,'none',3.9,'#35272a')
 +L('M223 1040l-3 2 M221 1044l-2 2 M266 1054l3 -4 M267 1089l2 -3 M228 1029l2 -3',1,'#daac8e')
const punch=P('M-16 8 Q-22 1 -19 -12 Q-17 -23 -3 -22 L12 -20 Q23 -17 22 -5 Q24 12 12 18 L-7 18 Q-16 17 -16 8Z',url('skin'),2.6)
 +P('M-18 8 Q-16 -5 -8 -2 L-2 3 Q5 14 -3 16 L-12 16 Q-21 17 -18 8Z','#897e81',1.6)
 +P('M0 13 Q13 14 20 -4 Q20 9 13 15 L0 16Z','#52464b')
 +L('M-13 3l2 3 M-9 2l2 3 M8 -17l-2 7 M16 -14l-2 5',1.35,'#483839')
function sleeve(x,y,x1,y1,w,v,stitched){
 let d=hypot(x1-x,y1-y),theta=atan2(y1-y,x1-x)/rad
 let shape=P('M0 -'+w+' Q'+(.48*d)+' -'+(v+4)+' '+d+' -'+v+' A'+v+' '+v+' 0 0 1 '+d+' '+v+' Q'+(.3*d)+' '+(w+4)+' 0 '+w+' A'+w+' '+w+' 0 0 1 0 -'+w+'Z',url('skin'),2.6)
 +P('M-8 '+(w-7)+' Q'+(.4*d)+' '+(v-7)+' '+d+' '+(v-4)+' L'+(d-4)+' '+(v-1)+' Q10 '+(w+2)+' -8 '+(w-7),'#66575b')
 +L('M-8 -'+(w-7)+' Q0 -'+(w-5)+' '+(d*.6)+' -'+(v-4),1.3,'#b4a8a0')
 if(stitched)shape+=g(T(d-4,0),L('M0 -17 Q-9 0 0 17 M-6 -13 L1 -15 M-9 -8 L-1 -9 M-8 -1 L0 -2 M-7 6 L-1 6 M-6 12 L0 11',1.4))
 else shape+=L('M-9 -9 Q-6 -16 5 -17 M0 -13l1 -7 M-6 -11l-2 -7 M-11 1l-5 -3',1.25,shade)
 return g(T(x,y)+R(theta),shape)
}
module.exports=function anchor(z){
 const {name,u,f,dip,height,rise,air,reach,grasp,raised,wow,ix,iy,item,look,blink,hop,rock,beat,happy}=z
 const run=+(name==='right'),dance=+(name==='dance'),idle=+(name==='idle')
 const salute=idle*band(f,.442,.552,.658,.79),rub=idle*band(f,.52,.564,.664,.729)
 const side=sin(u-.2),stride=sin(u),step=cos(u),stride2=cos(u*2)
 const breath=(idle+.6*(name==='pickup'))*sin(3*u)
 let hipsX=4.5*idle*rock+19*dance*rock+10*run+4*height+17*reach
 let hipsY=3*breath+22*dip+40*reach-5*wow+run*(4-7*stride2)+dance*(10-17*hop)
 let roll=2*idle*sin(2*u)+8.7*run+3*run*sin(2*u)-dance*(11*side+5*beat)+7*dip-5*height+11*reach-5*wow-4*salute
 let sy=1-(2.4*breath+8*dip+26*reach+4*dance*(1-hop))/90
 let trs=T(242+hipsX,1090+hipsY)+R(roll)+S(1,sy)+T(-242,-1090)
 function anchorAt(x,y){
   const ax=x-242,ay=(y-1090)*sy,d=roll*rad
   return [242+hipsX+ax*cos(d)-ay*sin(d),1090+hipsY+ax*sin(d)+ay*cos(d)]
 }
 let [neckX,neckY]=anchorAt(247,1008)
 let yaw=idle*(4.7*sin(u*2)+3*look)-5*salute
 let headAngle=11.6+roll*.71+yaw+4*run*sin(2*u-1)+3*dip-10*rise+7*reach-6*wow+dance*(-7*rock+5*cos(4*u))
 let dx=neckX-247+3*look+run*6+5*reach-8*salute+3*dance*beat
 let dy=neckY-1008+3*breath+4*rub+run*(3+3*cos(2*u-.4))+4*dip-3*rise+8*reach-3*wow+dance*(2-4*hop)
 let swing=3.5*sin(3*u-.45)+12*run*(1+.5*sin(u*2-.55))+dance*(15*sin(u-.91)+7*cos(4*u)) +11*dip+7*sin(2*PI*air)-8*salute
 let wrinkle=1-.19*run-.23*dance-.15*height-.13*wow-.035*(1-cos(u*3))
 const cx=242+hipsX,cy=1090+hipsY
 bone('torso',cx,cy,neckX,neckY,'','')
 bone('head',neckX,neckY,247+dx,945+dy,'','torso')
 let head=face(z,dx,dy,headAngle,swing,wrinkle,max(blink,rub,1.3*dip),happy,look,reach-rise,run)
 let pants='',shoulders='',forearms='',hands='',front='',pockets='',tucked=''
 for(let s of [1,-1]){
   const near=s===-1
   const limb=near?'left':'right'
   const [hx,hy]=anchorAt(near?209+17*run:274-17*run,1094)
   bone('hip-'+limb,cx,cy,hx,hy,'','torso')
   let ax=near?177:294,ay=1162,rollBoot=0
   let kx=ax+3+s*(6+14*dip+11*reach),ky=(hy+ay)/2-3*reach
   if(run){
      let stepPhase=(f+(near?0:.5))%1
      let stance=stepPhase<.5
      let ang=PI*2*stepPhase
      let kick=stance?0:sin(ang)**2
      let toe=stance?0:sin(ang)
      ax=249+7*s+53*cos(ang)
      ay=1162-29*kick-5*toe*toe
      rollBoot=toe*(-6+22*cos(ang))
      const x=ax-hx,y=ay-hy,len=max(1,hypot(x,y))
      const offset=Math.sqrt(49+max(0,40*40-len*len/4))
      kx=(ax+hx)/2+offset*y/len
      ky=(ay+hy)/2-offset*x/len
   }else if(dance){
     let kick=max(0,-rock*s)**2
     ax+=s*25*kick
     ay-=36*kick
     rollBoot=-s*17*kick
     kx+=24*rock+s*16*kick
     ky-=17*kick
   }else{
     let tuck=height*(1+.28*s*sin(air*PI*2))
     ax+=s*(tuck*23+reach*15)
     ay-=31*tuck
     rollBoot=s*18*tuck
     kx+=s*(27*tuck+6*reach)
     ky-=25*tuck
   }
   pants+=leg(s,hx,hy,kx,ky,ax,ay,rollBoot,run)
   let [sx,sy]=anchorAt(near?181:274,near?1017:1025)
   let [ex,ey]=anchorAt(near?153:298,near?1054:1058)
   let [wx,wy]=anchorAt(near?181:314,near?1094:1095)
   let cover=1,dir=0
   if(idle){
     ex+=s*3*sin(3*u-.67)
     if(near){
       const a=headAngle*rad,fx=247+dx-47*cos(a)-11*sin(a),fy=945+dy-47*sin(a)+11*cos(a)
       // The hand rubs the eye. Swing the elbow clear of the pocket first.
       ex=mix(ex,145+dx,salute)-15*sin(PI*salute)
       ey=mix(ey,1002+dy-3*cos(12*u),salute)
       wx=mix(wx,fx+4*sin(19*u),salute)-16*sin(PI*salute)
       wy=mix(wy,fy+2*sin(23*u),salute)
       dir=68*salute
       cover=1-smooth(salute,0,.18)
     }
   }
   if(run){
     let swing=s*cos(u-.16)
     ex=sx+10+43*swing-18
     ey=sy+48-15*swing*swing
     wx=ex+40+13*swing
     wy=ey-5-17*swing
     dir=52-40*swing
     cover=0
   }
   if(dance){
     let fist=.5+.5*s*sin(u-.6)
     let alpha=rad*(31-48*fist+11*beat)
     let beta=rad*(41-107*fist-14*hop)
     ex=sx+s*55*cos(alpha)
     ey=sy+55*sin(alpha)
     wx=ex+s*54*cos(beta)
     wy=ey+54*sin(beta)
     dir=s*(90+beta/rad)
     cover=0
   }
   if(name==='jump'){
     let free=band(f,.035,.179,.78,.96)
     let fling=smooth(f,.18,.34)-smooth(f,.59,.78)
     ex+=s*(20*dip+34*fling+8*rise)
     ey+=11*dip-39*fling
     wx+=s*(35*dip+(near?105:82)*fling+2*rise+(near?16:0)*sin(PI*rise))
     wy+=7*dip-131*rise
     dir=s*(170*free-140*rise)
     cover=1-free
   }
   if(name==='pickup'){
     let alpha=grasp
     let xx=ix+s*39,yy=iy+2
     wx=mix(wx,xx,alpha)
     wy=mix(wy,yy,alpha)
     ex=mix(ex,(wx+sx)*.5+s*(near?18+12*raised:18+28*raised),alpha)
     ey=mix(ey,(wy+sy)*.5+(near?18:2)*raised,alpha)
     dir=s*(180-49*raised)
     cover=1-smooth(grasp,.05,.6)
   }
   const grip=T(wx,wy)+R(dir)+S(s*(1-.5*cover),.96*(1-.45*cover))
   bone('shoulder-'+limb,neckX,neckY,sx,sy,'','torso')
   bone('arm-'+limb,sx,sy,ex,ey,'','shoulder-'+limb)
   bone('forearm-'+limb,ex,ey,wx,wy,'','arm-'+limb)
   bone('hand-'+limb,0,0,0,-18,grip,'forearm-'+limb)
   const upper=part('arm-'+limb,sleeve(sx,sy,ex,ey,21,19,false))
   const lower=part('forearm-'+limb,sleeve(ex,ey,wx,wy,19,16,true))
   const hand=g(grip,punch)
   let back=near?0:1
   if(back)shoulders+=upper+(name==='pickup'?'':lower)
   else front+=upper
   if(near || name==='pickup')forearms+=lower
   if(cover===1)tucked+=part('hand-'+limb,hand)
   else if(back && name!=='pickup')shoulders+=part('hand-'+limb,hand)
   else hands+=part('hand-'+limb,g('',hand,clamp((1-cover)*1.6)))
   if(cover>0) pockets+=part('pocket-'+limb,g(trs,
    near?(P('M151 1106 Q173 1081 202 1068 Q215 1085 204 1101 L183 1118 Q164 1125 145 1122Z',url('pants'))+
      L('M145 1122 Q147 1104 181 1081 L202 1068 Q211 1084 216 1104',2.45)
      +L('M154 1116 Q159 1098 201 1072',1,shade,'3 2')):
      P('M291 1096 L304 1079 Q325 1092 327 1112 L312 1117Z',url('pants'))+L('M292 1095 L304 1079 Q325 1092 327 1113',2.35)
   ,cover))
 }
 return defs+tucked+shoulders+part('pelvis',g(trs,pelvis))+pants+g(trs,part('shirt',tank)+part('neck',neck)+part('anchor',emblem))+front+head+forearms+item+hands+pockets
}
})
