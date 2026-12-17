(function(global, make) {
  if(typeof module==='object' && module.exports) make(module, require)
  else {
    const m={exports:{}}
    make(m, key=>global.osobnyak[key.slice(2)])
    ;(global.osobnyak ||= {})['skeleton']=m.exports
  }
})(globalThis, function(module, require) {
const {bone,part}=require('./layers')
const {ink,P,E,G,R,T,S,U,gradient,shine,mix,ease,band,motion,tail,targets,sleeve}=require('./spirit')
const {sin,cos,PI}=Math
const plum=U('pullover'),dark='#392631',shadow='#50333f',cuff=U('waffle'),rose=U('locks'),candy=U('pink'),milk=U('cream')
const defs='<defs>'+gradient('tailPaint','ac7b95 e0b3c9 f7d8e6',8,102).replace('<linearGradient ','<linearGradient gradientUnits="userSpaceOnUse" y1="-15" ')+gradient('locks','aa738d dcaac0 eec3d4 c998b3',.37,.96)+gradient('pink','ac7b95 e0b3c9 f7d8e6')+gradient('side','a66e88 c991ab e2b7c8',.22,.93)+gradient('shell','a86c89 d496ae f4c7cc',.43,.85)+gradient('cream','c9907c fff3d8 f6d1bc',.48,.63)+gradient('pullover','825760 61414e 4b323e 6c4852',.97,.25)+gradient('waffle','77515a 5f424d 48323b',.85,.54)+'</defs>'
const body=P('M608 988 Q637 982 675 1002 Q721 1047 723 1109 Q715 1137 666 1140 Q614 1168 552 1132 Q512 1102 547 1069 Q565 1032 608 988Z',plum,3.8)
+P('M590 1026 Q551 1086 551 1124 L544 1081 L573 1047 M622 1012 Q667 1072 699 1033 L721 1098 L695 1132 Q674 1136 657 1133 L645 1073 Q638 1101 640 1119 Q614 1121 603 1127Z',dark)
+P('M567 1085 L589 1048 L584 1083 M633 1019 L649 1062 L653 1034',shadow)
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
 let behind='',arms=''
 for(let s of [-1,1]){
  const wave=d*(1+s*sin(u-.25))/2
  let ex=635+s*(69+3*c+24*rise+29*wave)-r*45,ey=1083+2*b-11*lift-43*rise-38*wave-14*d
  let wx=635+s*(58+7*c+74*rise+80*d-33*wave)-r*(s<0?112:81)
  let wy=1146+4*b-175*rise-75*d-89*wave-61*r
  wx+=s*(70*sin(PI*rise)+56*d*sin(PI*wave))
  if(s<0){ex+=44*lift;ey-=4*lift;wx+=87*lift+63*sin(PI*lift);wy-=162*lift}
  else {wx+=16*lift;wy+=3*lift}
  ;[ex,ey,wx,wy]=targets(z,s,ex,ey,wx,wy,63,33+12*reach,1)
  const {arm,fore}=sleeve(s,633+s*37,1043,ex,ey,wx,wy,40,plum,dark,'#89626d',cuff,'#35202c',2,tr)
  const id=s<0?'left':'right'
  const wrist=T(wx,wy)+R(Math.atan2(wy-ey,wx-ex)*180/PI)+S(1,s)
  bone('hand-'+id,0,0,18,0,tr+wrist,'forearm-'+id)
  // Fingers stay tucked under the knitted cuff until the hand reaches out.
  const show=Math.max(grasp,s<0?lift:0)
  const palm=P('M-16 -10 Q-6 -19 6 -13 Q13 -16 17 -8 Q23 -5 19 2 Q20 10 12 11 Q9 17 -2 14 L-16 9Z',candy,2.1)
    +P('M13 -12 Q9 -10 8 -6 M18 -6 Q13 -6 11 -1 M18 3 Q14 1 11 5','none',1.45)
  const hand=part('hand-'+id,G(wrist+T(-17+17*show,0),palm))
  const flash=s<0?G(T(ex*.64+wx*.36,ey*.64+wy*.36)+R(9+15*sin(a-.7)+z.roll),shine(0,0,22+4*cos(a),'#ffd8e4')+shine(-13,15,6,'#fff5ed')):''
  if(r&&s===1)behind+=arm+hand+fore
  else arms+=arm+hand+fore+part('sleeve-star',flash)
 }
 return defs+G(tr,behind+G(ht,hair(z))+tail(z,634,1130,85,U('tailPaint'),1.09)+part('sweater',body)+G(ht,face(z))+part('collar',collar(z)))+z.item+G(tr,arms)
}
})
