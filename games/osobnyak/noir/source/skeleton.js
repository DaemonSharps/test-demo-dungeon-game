(function(global, make) {
  if(typeof module==='object' && module.exports) make(module, require)
  else {
    const m={exports:{}}
    make(m, key=>global.osobnyak[key.slice(2)])
    ;(global.osobnyak ||= {})['skeleton']=m.exports
  }
})(globalThis, function(module, require) {
'use strict'
// Noir. Local bind pose is the standing figure on the reference sheet.
const {part,bone}=require('./layers')
const sideId=s=>s<0?'left':'right'
const {sin,cos,hypot,sqrt,min,max,atan2,PI}=Math, rad=PI/180
const ink='#20171b',jet='#171216',cream='#fff0d9',silk='#f4cba9',deep='#392e30'
const g=(tr,s,o=1)=>'<g transform="'+tr+'" opacity="'+o+'">'+s+'</g>'
const T=(x,y)=>' translate('+x+' '+y+') ', S=(x,y=x)=>' scale('+x+' '+y+') ', R=(a,x=0,y=0)=>' rotate('+a+' '+x+' '+y+') '
const P=(d,c='none',w=1.8,s=ink)=>'<path d="'+d+'" fill="'+c+'" stroke="'+(w?s:'none')+'" stroke-width="'+w+'"/>'
const F=(d,c)=>P(d,c,0), L=(d,w=1.1,s=ink)=>P(d,'none',w,s)
const E=(x,y,a,b,c,w=0,s=ink)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'" fill="'+c+'" stroke="'+(w?s:'none')+'" stroke-width="'+w+'"/>'
const u=i=>'url(#noir'+i+')'
const defs='<defs>'+[
 ['2a252b','483f48','292328'],['403439','635355','413537'],['292429','433a41','252025'],
 ['423e4b','696573','514e5e'],['f3b893','ffe0c4','f1bd9e'],['7f4338','bf6762','843e42'],
 ['c8884a','fcd695','b8743b'],['5a4949','3b3134','271e23']
].map((c,i)=>'<linearGradient id="noir'+i+'" x2=".24" y2="1">'+c.map((h,j)=>'<stop offset="'+j/2+'" stop-color="#'+h+'"/>').join('')+'</linearGradient>').join('')+'</defs>'
const mix=(x,y,v)=>x+(y-x)*v
const clamp=x=>max(0,min(1,x))
const ramp=(x,a,b)=>{let y=clamp((x-a)/(b-a));return y*y*(3-2*y)}
const gold=(x,y,k=4)=>E(x,y,k,k*1.1,u(6),1.25)+E(x-1,y-1.6,k*.44,k*.31,'#ffecba')
function eye(x,y,s,open,look,down,happy){
 const a=4-8*open-6*happy*(1-open),b=a+25*open
 const lid='M-12 0 Q-3 '+a+' 13 -1'
 return g(T(x,y)+S(s,.74+.21*down+.18*happy),
   P(lid+' Q0 '+b+' -12 0Z',cream,.9)
   +g(T(1+look*s*3,(b+a)*.25-.15+1*down)+S(1,open),E(0,0,6.6,6.1,'#573d35',1.2)+E(.3,-1,5.5,4.7,jet)+E(1.7,-2.1,1.55,1.24,cream)+E(-2.2,3.8,1.8,.72,'#e6a46c'))
   +F(lid+' C11 -1 9 '+(a*.54-4)+' 3 '+(a*.54-4)+' Q-5 '+(a*.54-4.1)+' -15 -3 L-12 0Z',jet)
   +L(lid,1.8,jet)+F('M-8 -1 L-16 -5 L-12 0 L-17 -2 Q-15 2 -10 3Z',jet)
   +L('M-11 -7 Q-4 '+(-13+2*happy)+' 10 -7',1.25,'#713c37')
   +L('M-7 11 l-2 2 m6 -2 l-2 2 m6 -2 l-2 2',.85,'#d58b7d'))
}
function hairBack(flow,wave,run){
 return part('hair-back',P('M545 148 Q571 59 593 38 Q633 7 675 24 L700 88 L738 104 L694 130 L691 116 L672 140 L656 140 L625 128 L610 149 L606 131 L603 142 L573 149 L571 125 L567 160Z',u(0),2.2)
 +F('M546 148 L570 123 L571 141 L574 129 L588 125 L609 132 L605 142 L574 148 L570 128 L567 158 Z M645 117 L699 71 L720 111 L696 129 L692 114 L670 138 L653 138Z',jet))
 +(run?part('ribbon-top',g(R(wave*1.6,660,30),P('M654 22 Q709 32 779 21 L781 39 Q705 35 665 34Z',u(0))+L('M700 30 L771 26',.9,'#5e5256')))
 +part('ribbon-bottom',g(R(wave,665,40),P('M666 26 Q713 45 776 57 L769 71 L719 55 L767 76 L761 89 L674 53Z',u(0))+L('M695 44 L763 62',.9,'#5e5256'))):part('ribbon-top',g(R(flow*.5+wave,597,41),
    P('M603 37 Q552 48 515 85 L525 99 Q547 59 603 37Z',u(0))
   +F('M518 86 L535 71 L524 95Z','#52454e')))
 +part('ribbon-bottom',g(R(flow*.7+wave,598,39),P('M599 38 Q551 68 524 132 L536 141 Q562 72 599 38Z',u(0))+L('M529 132 L568 64',.8,'#60545c'))))
 +part('hair-side',g(R(flow*.4+wave*.6,592,44),P('M598 37 Q559 75 543 148 L568 160 Q570 81 598 37Z',u(0))
 +F('M548 147 L563 91 L570 84 L565 100 L566 115 L561 111 L562 133 L560 124Z','#4a4048')
 +L('M565 152 Q568 80 590 48 M546 146 L551 128',.8,'#54454d')))
}
function head(z,flow,wave,happy,surprise){
 const run=z.name==='right', look=run?-.72+.18*sin(2*z.u-.5):z.look
 const open=(1-z.blink)*(1-.18*z.sigh)
 const smirk=happy*.86+surprise*.38+.37*z.sigh
 const farEye=open*(1-.68*happy)*(1-z.wink),nearEye=open*(1-.5*happy)
 return hairBack(flow,wave,run)
 +part('face',P('M586 81 Q610 37 649 45 L671 73 L668 101 Q655 119 632 127 Q614 126 601 118 Q594 111 591 101 L585 96 L586 89Z',u(4),2)
 +F('M587 89 L587 80 L608 50 L650 48 L662 87 L651 115 L631 126 L646 111 L655 96 L654 68 L627 76 L624 65 L605 83 L599 83Z','#dc987e'))
 +g(R(-19,622,84),
   part('eye-left',eye(603,86-1.6*surprise,1,farEye,look,z.reach,happy))+part('eye-right',eye(644,84+.8*z.sigh,-1,nearEye,look,z.reach,happy))
   +part('brows-and-nose',L('M617 91 Q614 92 617 94',1.05,'#8e5148')
   +F('M605 69 L617 '+(74-6*surprise)+' L609 66Z M628 68 L646 61 L649 63 L631 '+(70+3*surprise)+'Z',deep))
   +part('mouth',P('M610 109 Q617 '+(106+7*smirk)+' 625 '+(110-3*smirk)+' Q617 '+(106+19*smirk)+' 610 109Z',smirk>.23?'#943e45':'#6d403c',1.25,'#542d2b')))
 +part('ear',P('M655 92 Q673 71 681 84 Q689 96 672 104 L665 105',silk)
 +L('M667 95 Q677 83 677 92 Q674 90 672 98',1.2,'#ac6557'))
 +g(R(.3*wave,644,37),
   part('hair-bangs',P('M576 94 Q578 54 593 37 Q630 8 675 24 Q706 49 737 103 L723 110 L718 100 L721 111 L694 128 Q692 101 684 86 Q678 75 671 87 L674 132 L653 146 Q663 107 656 62 L637 65 L626 39 L630 66 L607 75 L602 55 L602 78 L585 87 L583 76Z',u(0),2)
  +F('M580 83 Q583 54 605 30 Q628 19 643 20 Q610 30 608 45 L604 37 L594 59 L593 48 L589 64 L589 56Z','#413842')
  +F('M606 71 L622 67 L614 70 L623 70 L611 73Z M603 54 L608 65 L607 48 L610 54 L611 37 L624 24 Q601 35 603 54Z M645 21 Q667 31 678 48 L683 46 L694 61 L692 52 L704 65 L690 43 L673 25Z','#4c4149')
  +F('M694 116 L709 105 L713 106 L710 98 L720 111 L695 126Z M658 136 L668 119 L670 92 L672 131 L655 143Z',jet)
  +L('M590 84 Q586 61 600 38 M601 57 L602 42 M619 33 L624 61 M640 24 Q678 42 691 96 M647 32 L659 73 M687 68 L701 109 M699 58 L725 101 M661 121 L664 90',1.15,'#20171b')
  +L('M607 51 L609 45 M649 53 L645 45 M677 36 L670 31 M597 56 L599 48',1.1,'#65555b'))
  +part('hairpin',P('M661 44 L665 40 L682 55 L693 42 L697 46 L686 59 L702 76 L698 81 L681 64 L669 79 L664 75 L677 59Z',u(5),1.4)
  +L('M665 42 L679 55 M683 61 L699 77 M686 53 L693 44',.8,'#e59382')))
}
function jacket(flap){
 return part('neck',P('M624 115 L650 105 L646 133 L621 155 L615 151 L628 136Z',u(4)))
 +part('jacket',P('M626 139 L641 136 L652 133 L652 145 L685 155 L649 206 L681 244 L665 257 L627 265 L612 218 L583 262 L551 248 L575 217 L580 184 L579 162 L591 162 L597 147 L620 144Z',u(1),2.25)
 +F('M580 188 L622 197 L652 175 L646 201 L677 243 L669 247 L646 215 L637 216 L648 236 L619 216 L612 213 L599 225 L603 216 L568 240 L577 221Z','#34292d'))
 +part('shirt',P('M598 162 L622 141 L647 130 L644 150 L610 187 L596 190Z',cream,1.25))
 +part('tie',g(R(flap,625,150),P('M621 143 L630 141 L633 152 L627 157 L624 187 L608 199 L613 169 L621 155 L619 151Z','#64343b',1.35)+F('M621 146 L625 144 L630 151 L623 152Z','#8f5053')))
 +part('collar',P('M614 145 L624 134 L626 141 L618 156Z M629 141 L651 131 L649 149 L633 155Z','#fff2dd',1.35))
 +part('lapels',P('M652 134 L609 181 L656 156 L644 152 L659 144 L656 132Z M624 136 L604 171 L599 152 L600 160 L595 159 L596 149 L613 144Z',u(1),1.6)
 +L('M611 216 L619 245 M564 239 L582 216 L594 217 M648 222 L664 219 L666 223 L650 226Z M588 216 L576 214 L574 218 L585 221 M636 237 L644 253',1.1)
 +L('M668 232 L676 243 L632 257 M555 244 L579 258 M649 156 L626 169',.9,'#806766'))
 +part('buttons',gold(617,207,3.6)+gold(626,228,4.4))
}
function folded(tap){
 return part('folded-arm-right',P('M661 152 Q673 146 685 155 L666 200 Q655 218 643 199 Q641 192 647 182Z',u(1),2.2)
 +F('M682 158 L662 186 L683 159 L662 167 L646 186 L657 190 L653 197 L663 196Z','#33282c')
 +L('M670 177 L656 179 L648 184 M654 169 L675 161')+L('M661 194 L678 160',1,'#886e68'))
 +part('folded-arm-left',P('M579 163 Q585 153 598 158 Q604 164 602 173 L592 198 Q583 209 573 202 Q566 196 572 184Z',u(1),2.1)
 +F('M580 166 L589 171 L599 168 L584 180 L575 183Z',deep))
 +part('folded-sleeve-right',P('M603 186 L611 163 Q639 175 659 187 Q671 193 664 205 L654 214 L609 203Z',u(1),2.2)
 +F('M611 187 L633 187 L650 194 L653 197 L643 185 L662 196 L660 204 L650 212 L611 202Z','#33282c')
 +L('M647 188 L658 201 M645 189 L639 183 L631 191 M616 167 L607 187'))
 +part('folded-hand-right',g(R(tap,608,174),P('M586 170 Q591 162 595 164 Q595 161 599 162 Q601 158 606 161 Q613 165 612 175 L604 181 L594 176Z',u(4),1.65)
 +L('M589 167 Q596 165 600 174 M595 164 Q601 164 605 173 M599 162 Q605 162 609 173')))
 +part('folded-hand-left',P('M625 175 L637 171 Q642 169 644 173 Q651 174 648 179 L635 187 L625 185Z',u(4),1.7)+L('M638 176 L644 173 M640 179 L647 176',1.1))
 +part('folded-sleeve-left',P('M580 174 L636 173 L635 187 L604 202 L579 207 L567 196 L575 172Z',u(1),2.25)
 +F('M571 195 L579 201 L602 199 L621 187 L634 181 L633 187 L605 201 L579 206Z M581 177 L575 187 L587 181 L614 175Z','#382d31')
 +L('M577 185 L583 178 L591 178 M622 174 L624 191 M627 175 L628 182')
 +L('M571 193 L578 178 L582 176 M580 202 L594 200',1,'#886e68'))
}
function boot(x,y,side,angle){
 return g(T(x,y)+R(angle)+S(side,1),
   P('M-16 -57 L12 -56 L10 -40 L18 -38 L23 -25 Q36 -25 36 -11 L36 -4 L-22 -4 L-20 -21 L-15 -28Z',u(7),2)
   +F('M-16 -55 L12 -55 L10 -40 L18 -38 L11 -33 L3 -35 L-1 -14 L-9 -12 L-3 -19 L-12 -17 L-19 -22 L-14 -29Z','#211a1b')
   +P('M-22 -14 L-13 -16 L-4 -9 L36 -12 L39 -1 L-3 0 L-8 -7 L-9 -3 L-23 -4Z',u(7))
   +P('M2 -37 L9 -41 L22 -27 L19 -17 L6 -27Z',u(1),1.25)
   +L('M-18 -14 L-6 -15 L-3 -10 M-5 -3 L37 -5 M12 -13 Q13 -20 26 -20 M7 -33 L12 -34 M10 -30 L16 -31 M14 -27 L19 -28 M3 -35 Q-3 -45 1 -44 Q4 -43 5 -36 Q15 -45 19 -40 Q18 -36 5 -36 M5 -36 L0 -31',1.45)
   +L('M26 -22 L32 -21 M-2 -8 L32 -10 M6 -32 L10 -33 M9 -29 L13 -30 M13 -26 L18 -27',1,'#968078'))
}
// Panelled culottes follow hip, knee and shoe independently.
function leg(x,y,hx,hy,s,knee,flare,turn,side){
 const dx=x-hx,dy=y-48-hy, w=41+flare*5, q=dy*.5
 const a=n=>n*s
 const slope=max(-.67,min(.48,(knee*1.1-dx*.72)/max(75,dy)*s))
 const hem=(v,h)=>[dx+a(w*v*(1-.37*slope*slope)),dy+h+w*v*slope].join(' ')
 // Divide the pleats at the same parameter as the leg joint. The two
 // rounded returns tuck under each other even when the shin turns.
 const mid=(p,q)=>p.map((n,i)=>(n+q[i])*.5)
 function split(x0,y0,control,v,h){
   const start=[a(x0),y0],end=hem(v,h).split(' ').map(Number)
   const ctrl=[control,q],m=mid(start,ctrl),n=mid(ctrl,end)
   return [start,m,mid(m,n),n,end]
 }
 const [l0,l1,l2,l3,l4]=split(-27,-3,dx*.4+knee-a(27),-1,9)
 const [r0,r1,r2,r3,r4]=split(14,0,dx*.45+knee+a(40),1,-8)
 const top=`M${r2} Q${r1} ${r0} L${l0} Q${l1} ${l2}`
 const bottom=`M${l2} Q${l3} ${l4} L${hem(-.59,7)} L${hem(-.59,4)} L${hem(.39,1)} L${hem(.46,-4)} L${hem(.52,-1)} L${r4} Q${r3} ${r2}`
 const shift=(v,delta)=>[v[0],v[1]+delta*min(1,q/47)]
 let thigh=F(top+` C${shift(l2,36)} ${shift(r2,36)} ${r2}Z`,u(3))
  +F('M'+a(-26)+' -3 L'+a(13)+' 0 L'+(dx*.22+knee*.4+a(22))+' '+q*.54+' L'+(dx*.25+knee*.43-a(16))+' '+q*.77+'Z','#393541')
 let shin=F(bottom+` C${shift(r2,-32)} ${shift(l2,-32)} ${l2}Z`,u(3))
 for(const [i,v,h] of [[-11,-.59,4],[-1,-.28,3],[7,.08,2],[13,.46,-4],[20,.73,-5]]){
   const [start,m,j,n,end]=split(i,12,dx*.4+knee+a(i),v,h)
   const seam=d=>L(d,1.05,'#2d2932')+g(T(1.7*s,0),L(d,.68,'#827784'))
   thigh+=seam(`M${start} Q${m} ${j}`)
   const ext=j.map((x,k)=>x+.17*(x-n[k]))
   shin+=seam(`M${ext} L${j} Q${n} ${end}`)
 }
 thigh+=L(top,2.1)
 shin+=L(bottom,2.1)
 const sideName=sideId(s), t=turn*rad
 // The pose of the skirt panel is driven by a quadratic curve.
 const kx=hx+dx*.4625+knee*.5,ky=hy+q
 const ax=x+31*sin(t),ay=y-31*cos(t)
 bone('thigh-'+sideName,hx,hy,kx,ky,'','hip-'+sideName)
 bone('shin-'+sideName,kx,ky,ax,ay,'','thigh-'+sideName)
 bone('boot-'+sideName,0,-31,30,-12,T(x,y)+R(turn)+S(side,1),'shin-'+sideName)
 const sock=L('M'+kx+' '+ky+' L'+ax+' '+ay,24,'#211b20')+L('M'+kx+' '+ky+' L'+ax+' '+ay,20,'#40343a')
 return part('sock-'+sideName,sock)+part('boot-'+sideName,boot(x,y,side,turn))+g(T(hx,hy),part('thigh-'+sideName,thigh)+part('trousers-'+sideName,shin))
}
function fist(s){
 return g(S(1,s),
 P('M-4 -7 L6 -8 Q11 -8 12 -5 Q16 -5 16 -1 Q17 1 16 3 Q16 6 13 7 Q12 11 8 10 L-3 7Z',u(4),1.75)
 +P('M2 5 Q6 3 6 -1 Q8 -4 11 -2 Q13 -1 11 2 L9 6 L3 8Z',silk,1.1)
 +L('M12 -5 L8 -5 M12 2 L16 2 M12 6 L15 5 M-2 2 L-2 -4',.89,'#8f5043'))
}
function arm(x,y,ex,ey,wx,wy,s){
 let A=hypot(ex-x,ey-y),B=hypot(wx-ex,wy-ey),a=atan2(ey-y,ex-x)/rad,b=atan2(wy-ey,wx-ex)/rad
 const id=sideId(s)
 bone('arm-'+id,x,y,ex,ey,'','shoulder-'+id)
 bone('forearm-'+id,ex,ey,wx,wy,'','arm-'+id)
 bone('hand-'+id,0,0,13,0,T(wx,wy)+R(b),'forearm-'+id)
 let upper=g(T(x,y)+R(a)+S(1,s),
   P('M7 -14 Q0 -17 -7 -8 Q-9 5 -3 13 L'+A+' 14 Q'+(A+16)+' 2 '+A+' -14Z',u(1),2)
   +F('M0 10 Q22 7 28 2 L21 10 L'+A+' 0 L'+A+' 13Z','#362a2f')
   +L('M1 -10 L11 4 L8 -7 L19 -4 M'+(A-15)+' -11 L'+(A-6)+' -6 L'+(A-12)+' -4',1.1))
 let lower=g(T(ex,ey)+R(b),part('hand-'+id,g(T(B,0),fist(s)))+
   part('forearm-'+id,g(S(1,s),P('M-5 -13 L'+(B-4)+' -12 Q'+(B+6)+' -1 '+B+' 10 L6 14 Q-11 13 -11 2Z',u(1),2)
   +F('M-10 4 L12 7 L8 0 L17 8 L'+(B-2)+' 4 L'+(B-1)+' 10 L6 13 Q-7 12 -10 4Z','#34272c')
   +L('M'+(B-11)+' -11 L'+(B-9)+' 10 M-4 -6 L6 -9 L1 -4 L16 -7',1)
   +L('M5 -10 L'+(B-13)+' -9',.91,'#837272')
   +gold(B-7,4,1.7))))
 return part('arm-'+id,upper)+lower
}
function poseArm(x,y,s,a,b){
 const ex=x+sin(a*rad)*49*s,ey=y+cos(a*rad)*49
 return arm(x,y,ex,ey,ex+s*sin(b*rad)*48,ey+cos(b*rad)*48,s)
}
function grab(x,y,s,tx,ty){
 const dx=tx-x,dy=ty-y,d=max(1,hypot(dx,dy))
 const bend=53*53-d*d*.25
 const v=min(47,sqrt(32+.5*(bend+hypot(bend,280))))
 return arm(x,y,x+dx*.5+s*dy*v/d,y+dy*.5-s*dx*v/d,tx,ty,s)
}
module.exports=function(z){
 const {u:p,name,f,look,rise,dip,reach,grasp,raised,wow,hop,happy,height:H,air}=z
 const run=+(name==='right'),dance=+(name==='dance'),idle=+(name==='idle'),jump=+(name==='jump'),pick=+(name==='pickup')
 const band=(a,b,c,d)=>ramp(f,a,b)-ramp(f,c,d)
 // A glance leads the weight shift. The fingers and foot answer it,
 // then the shoulders come down on a long exhale.
 const inspect=idle*(band(.127,.206,.325,.425)-.8*band(.46,.547,.687,.817))
 const inhale=idle*band(.546,.667,.681,.795),sigh=idle*band(.666,.721,.759,.845)
 const shift=idle*(band(.082,.25,.378,.548)-band(.404,.59,.78,.967))
 const fingers=idle*(band(.291,.323,.326,.348)+.78*band(.36,.388,.39,.414)+band(.427,.468,.471,.494))
 const drum=idle*(band(.28,.335,.339,.369)+.91*band(.381,.437,.441,.467)+.53*band(.476,.515,.518,.544))
 const startle=pick*band(.03,.113,.148,.269),peek=pick*band(.545,.65,.716,.847)
 const snap=dance*(band(.04,.135,.21,.312)-band(.526,.608,.702,.8))
 const rebound=jump*band(.763,.859,.867,.974)
 const beat=sin(4*p),sway=sin(p),pace=2*p+.06*sin(4*p),stride=sin(pace),move=cos(pace),swing=cos(2*pace)
 const breath=sin(2*p-.48)
 const px=615+idle*(3*sway+12*shift)+run*(2.5*move+3*stride)+dance*(-27*sway+4*sin(2*p))+reach*10-5*dip+6*H-6*startle+7*peek
 const py=215+idle*(3*breath+4*drum-5*inhale+5*sigh)+run*(3+7*swing)+dance*(10-17*hop+3*beat)+43*dip-7*H-6*rebound+77*reach-5*wow+4*peek
 const lean=idle*(2*breath-4*shift+3*inspect+5*sigh)+run*(11+3*sin(2*pace-.44)+1.4*move)+dance*(12*sin(p-.41)+6*snap-3*beat)+9*dip+H*(-7+6*sin(air*PI*2))+19*reach-6*wow+4*peek
 const scale=1+idle*(.023*inhale-.021*sigh-.012*breath)-.062*dip-.052*reach+run*.02*sin(2*pace-.9)-.022*dance*cos(4*p-.4)
 const point=(x,y)=>[px+(x-615)*cos(lean*rad)-(y-215)*scale*sin(lean*rad),py+(x-615)*sin(lean*rad)+(y-215)*scale*cos(lean*rad)]
 const torso=T(px,py)+R(lean)+S(1,scale)+T(-615,-215)
 const nx=run*(-8)+4*look+4*dance*sin(p-.8)+2*inspect+3*peek
 const nod=idle*(-12*inspect+2.6*sin(2*p-.98)-7*inhale+8*sigh-2*drum)+dance*(8*sin(p-.89)-6*snap+3*beat)+run*(-12+3*sin(2*pace-1.54))+6*dip-H*7+9*reach-5*wow+8*peek+8*startle-4*rebound
 const anchorX=628+nx,anchorY=131+2*sin(2*p-.99)*idle+2.6*beat*dance+3*sigh+run*2.7*sin(2*pace-1)
 const necklace=T(anchorX,anchorY)+R(nod)+S(1-2*run,1/scale)+T(-628,-131)
 const flow=idle*(4*cos(2*p)+7*look-6*inspect+5*sigh)+run*(11+7*cos(2*pace-.48))+dance*(-8*beat+10*cos(p))+jump*(12*sin(2*PI*air)-6*dip+6*rebound)-10*reach+6*peek
 const wave=idle*(3*cos(3*p-.61)+3*shift+5*inhale-6*sigh)+run*(4.4*sin(2*pace-1.18)+1.4*stride)+dance*(7*cos(4*p-.7)+3*snap)+jump*8*sin(2*PI*air)-5*reach+wow*4
 bone('torso',615,215,anchorX,anchorY,torso)
 bone('head',628,131,636,34,torso+necklace,'torso')
 bone('hair-side',592,44,556,149,torso+necklace+R(flow*.4+wave*.6,592,44),'head')
 if(run){
   bone('ribbon-top',660,30,779,30,torso+necklace+R(wave*1.6,660,30),'head')
   bone('ribbon-bottom',665,40,764,73,torso+necklace+R(wave,665,40),'head')
 }else{
   bone('ribbon-top',597,41,521,89,torso+necklace+R(flow*.5+wave,597,41),'head')
   bone('ribbon-bottom',598,39,531,135,torso+necklace+R(flow*.7+wave,598,39),'head')
 }
 const tieAngle=dance*beat*11-run*(24+11*move)+6*wow-14*reach+14*H*sin(air*2*PI)+4*shift
 bone('tie',625,150,615,188,torso+R(tieAngle,625,150),'torso')
 const coat=g(torso,jacket(tieAngle))
 const expression={...z,sigh,wink:dance*band(.115,.171,.217,.254),
   blink:max(z.blink,idle*band(.659,.685,.744,.779)),
   look:look+idle*.3*fingers-.52*peek+.39*startle}
 const face=g(torso+necklace,head(expression,flow,wave,happy,.79*inspect+.42*rise+.9*startle+.62*peek))
 const legs=[],arms=[]
 for(let s of [-1,1]){
  const tap=s===1?drum:0
  const bounce=max(0,move*s),kick=max(0,s*sin(p-.13))**2*(.64+.36*hop)
  const side=run?1:s
  const turn=-16*s*tap+run*bounce*(17-25*stride*s)+s*H*(13+5*s+9*sin(air*2*PI))+dance*s*(-27*kick)
  const stance=pick&&s>0?band(.03,.192,.81,.97):0
  const ankle=run?625+63*stride*s-14*bounce*bounce: s<0?574:675
  const x=ankle+dance*s*44*kick+H*(s*22+12*sin(2*PI*air))+33*stance
  const y=393-11*sin(PI*stance)-run*(42*bounce*bounce)-4*tap-H*(35+s*(15+10*sin(air*2*PI)))-dance*(56*kick)-max(0,sin(turn*rad)*38*side,-sin(turn*rad)*20*side-3)
  const knee=(18*dip+21*reach)*s+run*(49*bounce+12)+H*(s*24+16+10*sin(air*2*PI))+dance*(22*s*kick+6*sway)+idle*4*shift
  const hx=px+(26-12*run)*s,hy=py-4
  bone('hip-'+sideId(s),px,py,hx,hy,'','torso')
  legs.push(leg(x,y,hx,hy,s,knee,H+reach+dance*hop,turn,side))
  const [sx,sy]=point(s===1?667:593,162)
  if(!idle)bone('shoulder-'+sideId(s),...point(anchorX,anchorY),sx,sy,'','torso')
  let a=15,b=-5
  if(jump){
    const lift=band(.196+.025*s,.384+.024*s,.468+.03*s,.716+.025*s)
    a=16+92*lift+26*dip+s*13*H-8*rebound
    b=-5+124*band(.227+.013*s,.399+.021*s,.526+.02*s,.749)+22*dip+s*11*H-12*rebound
  }
  if(run){a=-9*s-53*sin(pace-.09);b=64*s-47*sin(pace-.37)}
  if(dance){
    const high=.5+.5*s*sin(p-.36)
    a=26+64*high+16*hop+13*s*sin(2*p)-9*s*snap
    b=-21+151*high+17*hop+24*s*sin(2*p-.64)-14*s*snap
  }
  if(!idle)arms.push(pick?grab(sx,sy,s,mix(sx+s*3,z.ix+26*s,grasp),mix(sy+98,z.iy-4,grasp)):poseArm(sx,sy,s,a,b))
 }
 const layer=run?legs[1]+legs[0]:legs[0]+legs[1]
 const lift=1.8*sin(2*p-.54)+6*inhale-5*sigh+1.6*fingers
 const angle=-2.3*look+2.7*inspect+.9*fingers-2*sigh
 const crossing=torso+T(0,-lift)+R(angle,627,171),tapAngle=23*fingers
 if(idle){
   const a=-angle*rad,bx=anchorX-627,by=anchorY-171+lift
   const neck=[627+bx*cos(a)-by*sin(a),171+bx*sin(a)+by*cos(a)]
   bone('shoulder-left',...neck,590,166,crossing,'torso')
   bone('shoulder-right',...neck,674,159,crossing,'torso')
   bone('arm-left',590,166,580,195,crossing,'shoulder-left')
   bone('forearm-left',580,195,631,180,crossing,'arm-left')
   bone('hand-left',631,180,642,178,crossing,'forearm-left')
   bone('arm-right',674,159,656,200,crossing,'shoulder-right')
   bone('forearm-right',656,200,608,174,crossing,'arm-right')
   bone('hand-right',608,174,592,167,crossing+R(tapAngle,608,174),'forearm-right')
 }
 const far=run?arms[1]:jump||dance?arms[0]:''
 const hands=idle?g(crossing,folded(tapAngle)):run?arms[0]:pick?arms.join(''):arms[1]
 const bridge=g(T(px,py)+S(1,1-reach*.40-H*.54-dip*.23-dance*.36),P('M-28 0 L-15 33 Q0 55 15 33 L30 0Z','#29232a',1.5))
 return defs+part('waist',bridge)+far+layer+coat+(idle?face+hands:hands+face)+z.item
}
})
