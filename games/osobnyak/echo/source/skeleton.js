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
const plum=U('pullover'),dark='#392631',shadow='#50333f',cuff=U('waffle'),rose=U('locks'),candy=U('pink'),milk=U('cream')
const defs='<defs>'+gradient('tailPaint','ac7b95 e0b3c9 f7d8e6',8,102).replace('<linearGradient ','<linearGradient gradientUnits="userSpaceOnUse" y1="-15" ')+gradient('locks','aa738d dcaac0 eec3d4 c998b3',.37,.96)+gradient('pink','ac7b95 e0b3c9 f7d8e6')+gradient('side','a66e88 c991ab e2b7c8',.22,.93)+gradient('shell','a86c89 d496ae f4c7cc',.43,.85)+gradient('cream','c9907c fff3d8 f6d1bc',.48,.63)+gradient('farSleeve','715361 533a48 402a38 604656',.97,.25)+gradient('pullover','825760 61414e 4b323e 6c4852',.97,.25)+gradient('waffle','77515a 5f424d 48323b',.85,.54)+'</defs>'
// Leave a full sweater underneath both sleeves, including a continuous
// ribbed hem. Shadows follow the fall of the fabric from the collar.
const body=P('M577 1027 Q591 988 624 988 Q673 982 693 1015 C711 1043 722 1083 720 1107 Q712 1138 671 1143 Q612 1167 557 1134 Q523 1114 544 1076Z',plum,3.4)
 +P('M576 1030 Q598 1012 607 1009 Q633 1024 682 1011 Q684 1024 663 1031 Q622 1044 603 1032 Q624 1065 605 1123 Q584 1137 555 1129 Q534 1109 547 1075Z',dark)
 +P('M685 1020 Q713 1056 719 1107 L705 1121 Q693 1101 675 1071 Q693 1084 701 1095 Q690 1045 685 1020 M609 1037 Q644 1071 645 1119 Q630 1080 609 1037',shadow)
 +P('M656 1036 Q680 1047 688 1077 Q674 1050 656 1036 M627 1116 Q662 1117 690 1107 Q671 1119 627 1116','#895d6c')
 +P('M552 1111 Q613 1143 710 1109 L708 1125 Q696 1146 641 1152 Q574 1159 553 1131Z',cuff,2.4)
 +Array.from({length:14},(_,i)=>P(`M${563+i*10.4} ${1117+Math.sin((i+1)*PI/15)*10-i*.3} l${2-i*.31} ${13+7*Math.sin((i+1)*PI/15)}`,'none',1.25,'#392734')).join('')
function hair(z){
 const {a,r,roll,d}=z
 return part('hair-back',P('M528 902 Q570 840 661 863 C744 865 794 983 724 1005 Q710 1068 634 1034 L574 1039 Q506 1042 528 902Z',U('side'),3))
 +part('hair-left',G(R(4*sin(a-.67)+r*15+d*5*cos(a),547,930),
 P('M594 857 Q541 855 522 935 Q478 947 498 911 Q466 941 511 954 C463 960 454 1005 500 1021 C490 1001 493 990 512 981 C483 1013 522 1045 544 1039 Q534 1031 538 1016 Q547 1049 587 1035 Q632 1042 643 997 L606 917Z',rose,3.1)
 +P('M503 952 Q522 954 532 941 Q528 953 503 956 M503 990 Q510 980 523 976 Q506 986 501 996 M539 1019 L540 1003 L535 1027Z')
 +P('M520 980 Q541 956 586 931 L613 1004 L607 1021 Q573 1034 572 999 Q546 1025 541 1002 Q530 1003 521 1017 Q515 995 520 980','#a37089')
 +P('M476 995 Q476 968 503 962 Q478 971 476 995 M518 1006 Q520 1028 538 1034 Q514 1027 518 1006 M516 936 Q544 927 558 905 Q542 928 516 936','#f7d3dd')))
 +part('hair-right',G(R(3*sin(a-.22),704,960), P('M685 922 Q793 962 728 1021 Q709 1042 680 1027 Q692 1017 680 1001Z',U('side'),2.6)))
}
function eye(z,shut){
 const {look,reach,happy,yawn,raised}=z
 const y=-1-6*reach-5*yawn+2*raised
 const lid=`M-26 ${mix(y,8,shut)} Q0 ${mix(y,15-29*happy,shut)} 26 ${mix(y,8,shut)}`
 const arc=lid+` C22 ${25-13*shut} -18 ${30-17*shut} -26 ${mix(y,8,shut)}Z`
 let x=look*10-5
 return G(T(625,948)+R(-6),
 P('M-16 -23 Q0 -32 18 -25 Q0 -28 -16 -23')
 +G('','<clipPath id="hole">'+P(arc,'#fff')+'</clipPath>'+P(arc,'#f8dbea',1.8)+'<g clip-path="url(#hole)">'+E(x,-2-yawn*7+6*reach,14,14,ink)+E(x+5,3-yawn*7+6*reach,2,2,'#ffecdb')+'</g>',1-shut)
 +P(lid,'none',3.3)+P(`M-26 ${mix(y,8,shut)-2} l-5 -2 l5 5 l-2 2 l6 -2Z`))
}
function headphone(z){
 const {a}=z
 return part('headband',P('M546 928 Q558 848 640 845 Q670 845 696 867 Q615 856 592 935Z',U('side'),3.6)
 +P('M552 917 Q564 869 600 854 Q568 873 563 921Z',milk,1.9))
 +part('headphone',P('M566 918 L569 907 Q574 904 585 908 L583 921 C604 934 599 979 569 986 Q536 985 536 953 Q537 924 566 918Z',milk,2.7)
 +E(557,952,23,34,'#ab7286',2.4)+E(553,952,19,30,U('shell'),1.8)
 +P('M541 940 Q544 929 554 926 Q544 931 541 940','#ffe9dc'))+part('headphone-star',shine(553,950,15+2*cos(2*a),'#fff1d9'))
}
function face(z){
 const {look,blink,yawn,reach,happy,a,r,raised,i}=z
 const shut=Math.max(blink,happy*.99,i*band(z.f,.62,.667,.731,.787))
 const smile=P(`M${659-6*happy} ${981-4*happy} Q666 ${978+7*happy} ${672+6*happy} ${982-5*happy} Q667 ${979+24*happy} ${659-6*happy} ${981-4*happy}`,ink,1.4)
 const lips=G(T(666,978-5*yawn)+R(24)+S(.48+.52*yawn,Math.max(.03,yawn)),E(0,0,12,15,ink)+P('M-10 4 Q0 -3 8 8 Q-1 20 -10 4','#ec8c95'))
 return G(T(look*5,-3*yawn),part('face',P('M555 930 Q580 848 665 897 Q729 926 684 985 Q673 1009 609 998 Q562 995 555 930Z',candy,3.7)
 +P('M592 925 Q619 919 632 888 Q641 891 658 937 Q670 961 690 963 L687 975 Q652 967 641 926 Q632 886 627 906 Q615 925 590 936Z','#b581a0'))
 +G(T(look*4,reach*3-2*raised),part('eye',eye(z,shut))+part('blush',P('M609 973 l-2 4 M615 974 l-2 4 M621 974 l-2 3 M682 973 l-2 3','none',1.6,'#ad6381'))+part(yawn>.05?'yawn':'mouth',yawn>.05?lips:smile))
 +part('hair-curl',G(R(2*sin(a-1)+2*r,576,956),P('M570 975 Q587 1002 566 1003 Q581 1024 602 996 Q608 973 590 953Z',U('side'),2.5)+P('M571 1005 Q596 1011 593 978 Q591 1002 571 1005',ink)))
 +part('fringe',G(R(1.7*sin(a-.75)+2*look,637,871),
 P('M583 921 Q603 850 663 854 Q731 857 718 906 C780 928 781 986 747 996 Q755 981 747 966 Q742 1010 704 997 Q717 982 711 978 C644 980 656 901 631 890 Q621 920 592 940Z',rose,3.2)
 +P('M596 930 Q606 919 612 900 Q608 920 596 930 M626 902 Q629 877 636 895 Q629 889 626 902 M682 935 Q707 975 731 946 Q717 978 682 935 M695 977 Q724 983 739 961 Q730 979 704 978 M745 970 L743 952 L749 967 M648 873 Q679 868 701 896 Q675 873 648 873')
 +P('M608 889 Q622 858 660 861 Q627 865 608 889 M704 903 Q715 881 683 865 Q714 873 704 903 M722 918 Q768 940 762 969 Q760 936 722 918','#f2cfdb')))
 +headphone(z))
}
function collar(z){
 const shift=6*z.b-7*z.dip+7*z.happy+13*z.yawn
 const rim=P('M586 996 Q622 976 688 988 Q697 995 678 1025 Q624 1044 593 1016Z',cuff,3.3)
 +Array.from({length:10},(_,k)=>P(`M${591+k*10.36} ${985+(k-6)**2*.36} L${602+k*8.15} ${1029-(k-5)**2*.47}`,'none',1.6)).join('')
 return G(T(0,shift*.72),rim)
}
module.exports=z=>{
 z=motion(z,-.62)
 const {u,a,b,c,r,d,i,f,rock,rise,dip,reach,grasp,tr}=z
 const yawn=z.yawn=i*band(f,.532,.626,.727,.838),lift=i*band(f,.472,.592,.741,.865)
 const ht=T(3*z.look,3*b+6*dip-5*yawn)+R(z.head-6*yawn+2*r,625,988)
 bone('torso',634,1130,625,988,tr)
 bone('head',625,988,630,868,tr+ht,'torso')
 bone('hair-left',547,930,504,1004,tr+ht+R(4*sin(a-.67)+r*15+d*5*cos(a),547,930),'head')
 bone('hair-right',704,960,711,1021,tr+ht+R(3*sin(a-.22),704,960),'head')
 // The sleeve on the right is on the far side of the torso. Pose it
 // outwards so the cuff reads in silhouette without crossing the sweater.
 let far='',nearShoulder='',nearFore=''
 for(let s of [-1,1]){
  const near=s<0,wave=d*(1+s*sin(u-.25))/2
  const sx=near?579:684,sy=1047
  let upper=(near?24:29)+4*c+s*3*b,lower=(near?-24:9)+5*sin(a-.8)
  let length=53,span=near?65:60
  if(r){
    upper=near?68+4*c:-28+5*c
    lower=near?91+8*b:-36+6*b
    length=near?68:50
    span=near?62:51
  }else if(d){
    upper=62+38*wave+5*cos(2*u)
    lower=79+62*wave+7*sin(2*u-.4)
    length=61
    span=67
  }else{
    upper+=rise*(near?79:68)+9*dip
    lower+=rise*(near?172:136)+16*dip
    if(near){
      upper=mix(upper,-67,lift)
      lower=mix(lower,-166,lift)
      length+=5*lift
      span+=20*lift
    }else{
      upper+=10*lift+26*reach+7*z.raised
      lower+=7*lift+39*reach+9*z.raised
    }
  }
  const along=(x,y,n,degrees)=>[x+s*n*sin(degrees*PI/180),y+n*cos(degrees*PI/180)]
  let [ex,ey]=along(sx,sy,length,upper),[wx,wy]=along(ex,ey,span,lower)
  // Place the left palm against the star. Move the elbow on a separate
  // arc so it stays bent as the star travels up to the chest.
  if(near&&grasp){
    const aim=(-36-72*z.raised)*PI/180
    const tx=z.ix+35*sin(aim),ty=z.iy-35*cos(aim)
    ex=mix(ex,tx+(62+6*reach)*sin(aim),grasp)
    ey=mix(ey,ty-(62+6*reach)*cos(aim),grasp)
    wx=mix(wx,tx,grasp);wy=mix(wy,ty,grasp)
  }
  const {arm,fore}=sleeve(s,sx,sy,ex,ey,wx,wy,near?38:34,near?plum:U('farSleeve'),dark,near?'#89626d':'#765462',cuff,'#35202c',2,tr)
  const id=s<0?'left':'right'
  const wrist=T(wx,wy)+R(Math.atan2(wy-ey,wx-ex)*180/PI)+S(1,s)
  bone('hand-'+id,0,0,18,0,tr+wrist,'forearm-'+id)
  // Fingers stay tucked under the knitted cuff until the hand reaches out.
  const show=near?Math.max(grasp,lift):0
  const palm=P('M-16 -10 Q-6 -19 6 -13 Q13 -16 17 -8 Q23 -5 19 2 Q20 10 12 11 Q9 17 -2 14 L-16 9Z',candy,2.1)
    +P('M13 -12 Q9 -10 8 -6 M18 -6 Q13 -6 11 -1 M18 3 Q14 1 11 5','none',1.45)
  const hand=part('hand-'+id,G(wrist+T(-17+17*show,0),palm))
  const flash=s<0?G(T(ex*.64+wx*.36,ey*.64+wy*.36)+R(9+15*sin(a-.7)+z.roll),shine(0,0,22+4*cos(a),'#ffd8e4')+shine(-13,15,6,'#fff5ed')):''
  if(near){
    nearShoulder=arm
    nearFore=hand+fore+part('sleeve-star',flash)
  }else far=arm+hand+fore
 }
 return defs+G(tr,far+G(ht,hair(z))+tail(z,634,1130,85,U('tailPaint'),1.09)
   +part('sweater',body)+nearShoulder+G(ht,face(z))+part('collar',collar(z)))+z.item+G(tr,nearFore)
}
})
