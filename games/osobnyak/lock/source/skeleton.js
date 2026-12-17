(function(global, make) {
  if(typeof module==='object' && module.exports) make(module, require)
  else {
    const m={exports:{}}
    make(m, key=>global.osobnyak[key.slice(2)])
    ;(global.osobnyak ||= {})['skeleton']=m.exports
  }
})(globalThis, function(module, require) {
const {bone,part}=require('./layers')
const {ink,P,E,G,R,T,S,U,gradient,shine,mix,ease,band,motion,tail,sleeve}=require('./spirit')
const {sin,cos,PI}=Math
const black=U('shade'),cream=U('trWool'),white='#ffead8',sage=U('sage'),oil='#635949',gold=U('brass')
const defs='<defs>'+gradient('tailPaint','524041 3b3033 30252a',8,102).replace('<linearGradient ','<linearGradient gradientUnits="userSpaceOnUse" y1="-15" ')+gradient('sage','8c8067 b1a286 8a7f68 786d5a',.58,.85)+gradient('shade','524041 3b3033 30252a',.42,.96)+gradient('trWool','ffeeda e9ceb9 e2c2a9',.18,.85)+gradient('brass','f6b65b fbe5a0 e9a44f',.73,.69)+'</defs>'
const base=part('body',P('M922 526 Q1017 484 1135 525 L1148 571 L896 565Z','#342726',3)
+P('M934 554 Q1083 514 1118 585 L1093 698 Q1073 754 1010 745 Q944 739 934 686Z',black,3.2))
const coat=part('vest',P('M921 549 Q892 558 879 599 L883 615 Q867 639 879 662 Q864 714 903 714 L907 724 Q953 719 1012 724 Q1020 701 1014 575Z',sage,3)
+P('M880 601 Q903 624 914 610 L911 678 L997 636 L1013 707 Q989 694 921 704 L912 697 L918 709 Q885 708 886 691 Q895 663 890 655 L885 645 L907 630 Q883 628 880 601',oil)
+P('M1094 551 Q1148 545 1168 587 L1157 611 Q1186 656 1166 672 Q1177 715 1146 714 L1137 725 L1079 720Z',sage,3)
+P('M1155 626 Q1175 669 1161 669 Q1152 715 1140 709 L1126 697 L1129 707 L1083 706 L1086 635Z',oil)
+P('M891 602 Q941 555 1012 584 M880 619 Q925 621 928 606 M878 664 L958 657 M1100 576 Q1147 565 1164 586 M1157 666 Q1169 675 1167 674 M907 659 Q883 684 910 706 M953 683 Q947 693 964 707','none',1.65)
+P('M903 709 Q965 696 1015 703 L1013 723 Q968 718 909 726Z M1082 701 Q1112 699 1148 710 L1145 728 Q1118 723 1083 722Z',sage,2.4)
+P('M917 714 Q989 703 1007 708 Q971 707 917 714 M1087 708 Q1112 705 1141 714 Q1109 702 1087 708','#cbc09d'))
+part('patch',P('M1110 584 L1139 586 L1138 600 L1109 598Z',cream,1.7)
+P('M1113 586 L1134 588 M1114 590 L1123 591','none',1.1,'#ffefe0'))
+part('zipper',P('M1013 579 L1025 579 L1029 665 L1023 709 L1013 710 Q1022 634 1013 579Z M1084 575 L1096 575 L1085 710 L1072 710Z',sage,2.2)
+Array.from({length:8},(_,k)=>P(`M${1018+4*sin(PI*k/8)} ${593+15*k} h8 v5 h-8Z M${1083-1.3*k} ${590+15*k} h6 v5 h-6Z`)).join(''))
const collar=P('M916 515 Q962 499 1004 531 L1016 557 L1014 589 Q956 548 915 560 L902 550Z M1096 553 Q1124 534 1136 532 L1125 515 Q1144 521 1149 530 L1147 565 Q1110 572 1095 585Z',sage,2.8)
+P('M919 519 Q978 537 1014 557 L1004 530 L934 514Z M1114 543 L1136 535 L1124 519Z','#504339')
+P('M980 535 Q947 542 961 567 M1131 537 Q1142 561 1129 570 M918 554 L951 562 M1099 575 L1133 568','none',1.65)
function head(z,scared){
 const {a,head,look,blink,happy,reach,r,raised}=z
 let face=''
 for(let s of [-1,1]){
  const shut=Math.max(blink,happy*.999)
  const eye=G(T(1047+s*19,502)+R(s*-22)+S(s,1+scared*.16),
   G(S(1,1-.999*shut),P('M-13 3 C-12 -13 -3 -12 -3 -22 C-1 -14 14 -14 14 2 C14 24 -13 22 -13 3Z',cream,1.8)+E(look*s*6+2-r*1.1*s,6+reach*3,2.85,3.45,ink))
   +G('',P('M-10 5 Q-2 -8 12 3','none',3.3,white),shut))
  face+=part(s<0?'eye-left':'eye-right',eye)+part(s<0?'cheek-left':'cheek-right',G(T(1046+s*55,518)+S(s,1),P('M-4 3 L0 -5 M3 3 L7 -5','none',1.9,white)))
 }
 let m=G(T(1050,529),G('',P('M-15 2 L-8 -3 L-1 1 L7 -4 L15 2','none',2.55,white),1-happy)+G('',P('M-12 -2 Q-1 4 12 -3 Q-1 19 -12 -2Z',white,1.6)+P('M-6 4 Q0 0 7 4 Q2 10 -6 4','#ec9e89'),happy))
 let horns=part('horn-left',G(R(-3*sin(a-.55),990,464),P('M978 464 Q977 445 998 431 Q999 449 1009 460 C1012 473 978 481 978 464Z',cream,2.6)+P('M997 434 Q988 443 986 457 Q989 450 997 434','#fff9ec')))
 +part('horn-right',G(R(2*sin(a-1),1083,460),P('M1066 460 Q1075 449 1073 432 Q1096 445 1091 468 Q1085 477 1066 460Z',cream,2.6)+P('M1088 463 Q1089 451 1076 438 Q1086 454 1088 463','#fff9ec')))
 bone('head',1020,557,1030,465,z.tr+T(2.2*look,2*sin(a-.4)+3*scared)+R(head*.72,1020,557),'torso')
 return G(T(2.2*look,2*sin(a-.4)+3*scared)+R(head*.72,1020,557),
 part('head',P('M930 553 Q938 443 1033 449 Q1108 444 1117 530 Q1139 599 1094 622 L983 648Z',black,3)
 +P('M938 526 C956 464 996 455 1036 455 C992 454 945 478 938 526','#6d5352')
 +P('M1108 504 Q1139 568 1070 591 L1088 625 L1118 568Z','#302325'))
 +horns+G(T(look*8-4*r,5*reach-5*raised),face+part('mouth',m))
 +part('teardrop',G(T(950,508)+S(Math.max(.001,scared)),P('M0 -20 Q3 -10 8 -5 C19 11 -7 18 -5 1Z','#bbdfda',2)+E(1,3,2,2,'#fff5dc'))))
}
function key(x,y,angle,u){
 let loops=''
 for(let [i,j] of [[-8,-29],[8,-29],[0,-39]])loops+=E(i,j,7,7,'none',6.9)+E(i,j,7,7,'none',3.6,'#efb76e')
 return G(T(x,y)+R(angle),P('M-3 -27 L-3 15 L8 15 L8 10 L3 10 L3 5 L11 5 L11 0 L3 0 L3 -27Z',gold,2.2)+loops+shine(4,-41,4+4*cos(2*u),'#fffae5'))
}
const fist=P('M-23 0 Q-21 -23 -1 -26 C9 -28 25 -17 22 -10 L18 -6 Q27 0 18 7 Q24 17 10 20 C3 29 -21 29 -23 0Z',black,2.7)+P('M18 -6 Q15 -12 4 -11 Q12 -13 19 -9 M18 7 Q14 3 4 3 Q11 0 19 4 M-18 -9 Q-13 -21 1 -21 Q-10 -23 -18 -9','#22191e')+P('M-4 -21 Q3 -27 13 -17 Q5 -21 -4 -21 M-17 -10 Q-20 1 -14 11 Q-19 6 -17 -10','#6f5554')
module.exports=z=>{
 z=motion(z,-.3)
 const {u,a,b,c,r,d,i,f,rock,rise,dip,reach,grasp,tr}=z
 const scared=i*band(f,.24,.31,.52,.62),tremble=2.3*scared*sin(34*u)
 bone('torso',1024,710,1020,557,tr)
 let shoulders='',jacket='',mitts='',charm=''
 for(let s of [-1,1]){
   const k=PI/180, wave=d*(1+s*sin(u+.45))/2
   const sx=1033+s*84,sy=613
   const lift=70+3*b-8*scared-45*rise-(s<0?19:12)*d-26*wave+7*dip-(s<0?33:8)*r+(s<0?12*i:0)
   let ex=sx+s*64*cos(lift*k),ey=sy+64*sin(lift*k)
   // Keep the key in one fist. Only the free hand follows the star.
   let x=1055+s*40+tremble,y=645+4*sin(a-.88)-22*scared+7*dip
   const sweep=(s<0?19:-119)*r+d*(-199+102*wave)
   if(r||d){
     const length=s<0?78-11*r:60
     x=ex+s*length*cos(k*sweep)
     y=ey+length*sin(k*sweep)
   }else if(s<0){
     ex=mix(ex,967-37*z.raised,grasp)
     ey=mix(ey,sy+(z.iy-sy)*.56+39*z.raised,grasp)
     x=mix(x,z.ix-52,grasp)
     y=mix(y,z.iy+4,grasp)
   }else{
     x+=38*grasp
     y-=31*grasp
   }
   x=mix(x,ex+s*16,rise)
   y=mix(y,ey-63,rise)
   const theta=Math.atan2(y-ey,x-ex)
   const wx=x+17*cos(theta),wy=y+17*sin(theta)
   const hand=G(T(wx,wy)+R(s*(-8+22*rise-16*wave))+S(-s,1),fist)
   const ang=15+5*c-18*wave+9*rise+grasp*5+2*tremble
   const {arm,fore}=sleeve(s,sx,sy,ex,ey,x,y,34,cream,'#b89582','#fff2dd',cream,'',1,tr)
   const id=s<0?'left':'right'
   bone('hand-'+id,x,y,wx+15*cos(theta),wy+15*sin(theta),tr,'forearm-'+id)
   shoulders+=arm
   jacket+=fore
   const wrist='M'+x+' '+y+' L'+wx+' '+wy
   mitts+=part('hand-'+id,P(wrist,'none',24)+P(wrist,'none',20,'#3b3033')+hand)
   if(s===1)charm=key(wx-10,wy-10,ang,u)
   if(s===1)bone('key',0,0,0,-39,tr+T(wx-10,wy-10)+R(ang),'hand-right')
 }
 return defs+G(tr,base+tail(z,1024,710,77,U('tailPaint'),1.16)+head(z,scared)+coat+shoulders+part('collar',collar)+jacket+part('key',charm))+z.item+G(tr,mitts)
}
})
