(function(global, make) {
  if(typeof module==='object' && module.exports) make(module, require)
  else {
    const m={exports:{}}
    make(m, key=>global.osobnyak[key.slice(2)])
    ;(global.osobnyak ||= {})['skeleton']=m.exports
  }
})(globalThis, function(module, require) {
'use strict'
// Lucky — layered SVG puppet. Coordinates follow the character sheet.
const {part,bone}=require('./layers')
const {sin,cos,PI,hypot,atan2,min,max}=Math,d=PI/180
const ink='#241a1c', cream='#f5dfc8',  gold='#dcaa65', shade='#523135'
const p=(a,c='none',w=1.6,s=ink)=>'<path d="'+a+'" fill="'+c+'" stroke="'+(w?s:'none')+'" stroke-width="'+w+'"/>'
const line=(a,w=1.3,s=ink)=>p(a,'none',w,s),f=(a,c)=>p(a,c,0)
const e=(x,y,w,h,c,b=0,s=ink)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="'+c+'" stroke="'+(b?s:'none')+'" stroke-width="'+b+'"/>'
const g=(t,body,k=1)=>'<g opacity="'+k+'" transform="'+t+'">'+body+'</g>'
const T=(x,y)=>' translate('+x+' '+y+')', R=(a,x=0,y=0)=>' rotate('+a+' '+x+' '+y+')',S=(x,y=x)=>' scale('+x+' '+y+')',A=(x)=>'url(#lc'+x+')'
const gradient=(id,a,b,c)=>'<linearGradient id="lc'+id+'" x1="20%" x2="70%" y1="0%" y2="100%"><stop stop-color="#'+a+'"/><stop offset=".58" stop-color="#'+b+'"/><stop offset="1" stop-color="#'+c+'"/></linearGradient>'
const defs='<defs>'+gradient('skin','fed5ad','f0bb98','dc9074')+gradient('distant','65677c','46485c','302f40')+gradient('jean','747588','505266','37374a')+gradient('leg','68504c','4f4040','342828')+gradient('hood','fff2e3','efd4b8','bc957a')+gradient('hair','bd6a42','94482f','52291f')+gradient('glass','91808c','736070','4d404e')+gradient('coin','ffe49f','f5b64e','b06a32')+'</defs>'
const skin=A('skin'),denim=A('jean'),hood=A('hood'),hair=A('hair')
function head(z,q,tuft,shout){
 const blink=z.blink,gleam=max(z.flash,max(0,cos(z.u*3-.4))**16)
 const curls=p('M940 962 Q917 973 913 957 Q888 978 891 929 L885 939 Q882 915 899 903 Q892 920 912 920 Q892 903 917 881 Q912 911 945 888 Q925 891 962 857 C976 824 1005 824 1024 840 L1020 854 C1058 855 1064 866 1080 871 Q1102 875 1087 903 Q1088 891 1076 891 Q1083 901 1071 905 Q1084 916 1064 923 L946 968Z',hair,2.1)
 +f('M891 938 Q907 953 915 935 Q909 951 939 936 Q930 955 961 942 L996 919 L988 945 L943 961 Q918 975 913 956 Q890 974 891 938M1062 881 Q1080 890 1095 884 Q1091 889 1076 891 Q1081 903 1071 905 Q1081 916 1063 922Z','#532920')
 +line('M894 954 Q903 956 920 931 Q907 950 927 947 M914 956 Q916 947 923 946 M897 921 Q911 931 924 915 M917 916 Q919 928 934 918 M968 947 Q942 963 945 933 M1076 891 Q1071 882 1065 883')
 +g(R(.79*q,963,910),p('M951 907 C919 905 938 876 957 875 Q946 872 932 884 Q937 861 963 849 Q952 861 967 864 Q975 846 999 853 L985 889Z',hair)+line('M955 877 Q951 886 946 890 M948 862 Q959 868 964 864'))
 const face=p('M1013 866 Q1040 868 1056 904 Q1084 932 1041 952 Q1014 960 983 948 Q966 958 959 944 Q950 927 970 925 L984 900Z',skin,2.25)
 +f('M961 937 Q961 931 974 933 Q967 943 977 948 Q964 948 961 937','#ac6854')
 +line('M965 939 Q966 933 973 939 M1001 946 L1009 949 M1028 896 Q1032 892 1037 900')
 const bangs=g(R(tuft,1010,864),p('M935 916 C934 931 908 935 919 909 C921 932 944 909 950 891 Q959 873 975 868 C964 848 1001 819 1023 842 C1005 835 1002 846 1000 850 C1014 835 1045 848 1022 826 Q1048 826 1036 853 Q1047 855 1053 846 L1047 857 Q1078 855 1059 833 Q1092 851 1071 875 C1086 894 1057 909 1051 884 Q1047 893 1032 885 L1020 883 Q1038 870 1016 860 Q1032 882 1006 883 Q1012 875 997 867 Q1006 884 984 890 Q974 893 969 886 Q966 916 954 910 Q953 924 936 927Z',hair,1.65)
 +f('M957 887 Q958 902 979 889 L970 886 Q967 908 955 911 L951 909 Q946 930 936 926 L937 918 Q923 937 919 916 Q926 934 950 893Z','#713320')
 +line('M974 868 Q983 842 1004 859 M1000 850 Q985 856 994 864 M1016 860 Q1028 870 1037 868 Q1055 868 1052 886 M1069 875 Q1077 877 1080 879 M1046 858 Q1031 857 1026 851 M969 886 Q965 881 974 878 M951 910 Q948 906 955 898 M1053 880 Q1053 894 1066 889',1.25,'#4c241c')
 +f('M971 863 Q983 837 1003 841 Q983 841 971 863 M1034 844 Q1040 833 1024 828 Q1037 835 1034 844 M962 886 Q968 870 981 869 Q968 873 962 886','#da8151'))
 +p('M979 888 Q953 909 933 925 Q922 944 944 941 Q935 949 950 951 Q947 963 931 966 Q955 968 963 948 Q950 931 973 932 Q981 941 992 912 L987 881Z',hair,1.55)
 +f('M946 943 Q947 951 957 940 Q965 954 978 941 Q967 943 972 930 L990 921 L991 901 Q971 918 966 904 Q963 923 948 919 Q944 927 962 924 Q956 939 946 943',ink)
 +line('M966 903 Q970 899 970 894 M953 917 Q934 937 946 941 M971 921 Q949 933 959 940')
 const glass=(x,y,k)=>g(T(x,y)+R(-24)+S(k,1),e(0,0,18,16.9,A('glass'),2)+f('M-16 -5 Q-11 -20 9 -14 L-9 13 Q-17 8 -16 -5','#a28d97')+g('',f('M-13 9 L5 -15 L13 -10 L-4 15Z','#ffe8d9'),gleam*.58)+line('M-15 -6 Q-9 -16 -2 -15',1.2,'#dac7ba'))
 const eye=(x,y,k)=>{
   const peek=z.watch*(1-blink)
   return g(T(x,y)+R(-24)+S(k,1),g(T(z.look*2,1)+R(18),
    g(T(1+2*z.watch,-2*z.watch)+S(1,peek),e(0,0,6,6.6,ink)+e(1.7,-2.5,1.9,1.8,cream))+
    line('M-11 5 Q-4 '+(-9+8*blink-7*peek)+' 8 -1',2)))
 }
 const eyes=glass(1002,899,1.04)+glass(1042,893,.69)+line('M1018 896 Q1023 891 1029 895 M984 903 L973 922 M1030 908 l2 1 M1057 898 l2 0',2.2)
 const ear=p('M979 935 Q960 923 961 939 Q964 953 982 947',skin,1.9)+line('M966 938 Q969 932 975 940 Q965 938 973 945',1.45)
 const jaw=g(T(1031,920)+R(-9-4*shout)+S(1+.11*shout,1+shout*.97),
 p('M-22 -4 Q-5 0 18 -5 C13 9 -9 12 -22 -4Z',ink,2)
 +p('M-20 -3 Q-4 .2 16 -4 L10 3 Q-2 8 -16 1 Z',cream,1)
 +line('M-12 -2 l.5 5 M-2 -2 L-2 5 M9 -3 L9 3',1.4)
 +g('',f('M-5 6 Q1 3 6 5 Q2 7 -5 6','#ff846e'),shout))
 return part('hair-back',curls)+part('face',face)+part('hair-front',bangs)
 +part('ear',ear)+part('glasses',g(T(0,z.slip)+R(z.slip*.72,1020,896),eyes))+part('eye-left',eye(1002,899,1.04))+part('eye-right',eye(1042,893,.69))+part('mouth',jaw)
 +part('blush',line('M997 923 l2 -4 M1002 923 l2 -4 M1055 907 l2 -3',1.2,'#c6755d'))
}
const coat=p('M951 1004 L938 1116 L1040 1122 L1049 1103 L1110 1096 L1115 1108 L1147 1087 L1108 1013 Q1096 986 1060 972 L987 967Z','#271f25',2.4)
const sweatshirt=p('M974 953 L1057 966 Q1095 994 1110 1071 L1041 1084 L998 989Z',hood,2.15)
 +f('M1031 1044 L1071 1032 L1057 1043 L1103 1049 L1107 1070 L1094 1074 L1089 1063 L1037 1067Z','#cfae93')
 +line('M1041 1065 L1097 1057 M1080 1061 l-4 15 M1091 1061 l6 13 M1052 1065 l-1 15')
const panels=p('M932 993 Q989 967 1013 970 Q1064 1030 1041 1115 L944 1108 Q979 1042 932 993 Z',denim,2.65)
 +p('M1068 969 Q1096 974 1101 1008 L1146 1079 L1114 1086 Q1089 1015 1068 1008Z',denim,2.2)
 +f('M1085 986 L1106 1006 L1098 1005 L1123 1038 L1105 1023 L1100 1042Z M951 989 Q984 1017 979 1061 L1017 1088 L978 1082 L1006 1098 L953 1093Z','#33303d')
 +p('M1081 1004 L1105 1017 L1113 1028 L1088 1019Z','#5e5e70')
 +p('M980 1022 L1027 1021 L1033 1077 L1007 1080 L984 1074Z','#505264',1.35)
 +line('M990 1032 L992 1073 M1013 1034 L1015 1077 M1025 1030 L1028 1075 M973 1096 Q999 1100 1045 1097 M1108 1072 L1138 1065 M928 1009 Q972 974 991 1013 M1012 978 Q1047 1020 1034 1083',1.1,'#302733')
 +p('M978 1019 L1026 1012 L1033 1028 L1009 1038 L980 1033Z','#636375')
 +e(1008,1028,4.6,4.5,gold,1.2)+e(1035,1105,3.8,3.8,ink)+e(1118,1075,3.5,3.5,ink)+e(1040,1031,2.8,4,'#4d4a57',.9)+e(1043,1068,3.5,4.5,'#4d4a57',.9)
const collar=p('M962 969 L1000 1001 L1017 990 L1038 1001 L1023 975Z','#393643',2.2)
 +p('M967 971 L996 995 L1013 982 L1035 996 L1015 969 Z','#616275')
 +p('M1061 969 L1087 976 L1080 986 L1097 1006 L1060 987Z','#4d4c5d',2.1)
const hoodPart=p('M927 985 Q932 949 975 950 Q1016 949 1043 979 Q1040 957 1058 948 Q1078 944 1076 966 L1060 991 L1039 983 Q992 955 927 985Z',hood,2.3)
 +f('M936 974 Q946 951 974 958 Q950 962 991 967 Q963 974 943 970Z M1048 978 Q1046 964 1060 956 L1053 976 L1075 956 L1060 985Z','#b48b72')
 +line('M947 960 Q979 955 1014 971 M1009 969 L1022 978 M1044 978 L1049 981 M1055 976 Q1057 967 1064 967')
const tie=(x,y,l,a)=>g(T(x,y)+R(a),p('M-2 0 Q1 -6 3 0 Q8 '+l/2+' 4 '+l+' L-1 '+l+'Z',cream,1.65)+p('M-2 '+(l-5)+'h7v8h-7Z',cream,1.8))
const add=([x,y],dx,dy)=>[x+dx,y+dy],blend=([x,y],[a,b],h)=>[x+(a-x)*h,y+(b-y)*h]
const angle=([x,y],[a,b])=>atan2(b-y,a-x)/d
const measure=([x,y],[a,b])=>hypot(a-x,b-y)
const point=([x,y],r,l)=>[x+l*cos(r*d),y+l*sin(r*d)]
const local=(a,b)=>{let l=max(.1,measure(a,b)),u=(b[0]-a[0])/l,v=(b[1]-a[1])/l;return (t,w=0)=>[a[0]+u*l*t-v*w,a[1]+v*l*t+u*w]}
const shoe=p('M-42 14 Q-39 1 -18 -3 L-12 -20 L24 -21 L39 3 L37 21 L20 21 L15 25 L-47 21Z','#32292b',2.4)
 +p('M-46 17 Q-46 -7 -12 3 L10 8 L19 2 L32 7 L37 20 L24 20 L15 24Z',hood,2.4)
 +p('M-31 6 Q-9 -1 9 10 L21 6 L30 7 L36 18 L21 15 L14 19 L-45 16Z',cream,.9)
 +p('M-25 -5 Q-16 -21 19 -8 Q7 -3 13 8 Q-1 -3 -25 -5Z','#433331',1.9)
 +line('M-25 1 Q-12 -4 5 5 M-20 -5 Q-4 -9 8 0 M-12 -11 Q1 -14 13 -6',3.3,cream)
 +line('M-45 16 L14 19 L24 15 M19 15 L23 14 M-34 7 Q-27 4 -20 6',1)
function leg(h,k,a,foot,front,run){
 const t=local(h,k),base=local(k,a)
 const b=(m,w=0)=>blend(base(m,w),[a[0]-w,a[1]+(m-1)*49],.85*ease(m,.39,1))
 const axis=angle(h,k)-90
 const upper=`M${t(1,-39)} Q${t(.31,-43)} ${t(-.2,-31)} L${t(-.18,30)} Q${t(.13,36)} ${t(.55,39)} L${t(.77,34)} L${t(1,36)}`
 const thigh=f(upper+` C${t(1.75,35)} ${t(1.72,-38)} ${t(1,-39)}Z`,A('leg'))+line(upper,2.35)
 +f(`M${t(-.07,29)} L${t(.66,9)} L${t(.52,22)} L${t(1.14,31)} L${t(.65,13)} L${t(.53,36)}Z`,'#2e2425')
 +line(`M${t(.12,-18)} Q${t(.58,-36)} ${t(.77,-16)}`,1.45)
 const hem=`M${b(0,-39)} L${b(.24,-37)} L${b(.68,-48)} L${b(.78,-45)} L${b(.96,-48)} L${b(1.09,-32)} Q${b(.65,-6)} ${b(1.09,36)} L${b(.94,47)} L${b(.71,39)} L${b(.44,47)} L${b(.12,36)} L${b(0,36)}`
 const pants=f(hem+` C${b(-.63,36)} ${b(-.64,-39)} ${b(0,-39)}Z`,A('leg'))+line(hem,2.35)
 +f(`M${b(-.28,12)} L${b(.24,28)} L${b(.44,44)} L${b(.71,36)} L${b(.94,44)} L${b(1.05,35)} Q${b(.65,-6)} ${b(1.07,-31)} L${b(.96,-45)} L${b(.88,-23)} L${b(.62,-37)} L${b(.83,-9)} L${b(.61,10)} L${b(.69,-16)} L${b(.34,24)}Z`,'#2e2425')
 +f(`M${b(.29,-31)} L${b(.03,-33)} L${b(.63,10)} L${b(.49,-18)} L${b(.59,-13)}Z M${b(.62,32)} L${b(.49,23)} L${b(.15,26)} L${b(.46,41)}Z`,'#62504c')
 +line(`M${b(.65,31)} L${b(.91,21)} M${b(.26,20)} L${b(.6,-14)}`,1.45)
 const pocket=front?g(T(...t(.78,18))+R(axis-14),p('M-30 -25 H32 L28 28 L-29 29Z','#594746',2.2)+f('M-26 27 H26 L32 -19 H-25 L-30 -15 L21 -9 L22 24Z','#3c3133')+line('M-13 -21 L-16 21 M10 -21 L6 24 M-4 23 l2 -12')+p('M-34 -32 L34 -36 L29 -12 H-36Z','#705955',2.2)+line('M-31 -28 L26 -30 M-19 -15 L25 -15',1,'#523d38')):g(T(...t(.68,-30))+R(axis-6),p('M-13 -23 L16 -21 L21 27 L6 34 L-15 33Z','#5d4c47',2)+line('M3 -12 L7 30 M-9 25 L-8 -15')+p('M-17 -32 L13 -35 L23 -16 L-14 -13Z','#68514b',1.8))
 const footShape=g(T(...a)+R(foot)+S(front&&!run?1:-1,1),shoe)
 const side=front?'left':'right'
 const sock=line('M'+k+' L'+a,28,'#261e20')+line('M'+k+' L'+a,24,'#463635')
 return part('sock-'+side,sock)+part('shoe-'+side,footShape)+part('thigh-'+side,thigh)+part('pants-'+side,pants)+part('pocket-'+side,pocket)
}
const fist=p('M-12 2 Q-19 -2 -17 -14 Q-21 -23 -12 -32 C-9 -39 -2 -42 6 -42 Q16 -43 21 -36 L24 -23 Q25 -6 15 1 L8 8Z',skin,2.1)
 +f('M20 -34 Q19 -8 12 -9 L1 -15 L5 -6 Q-7 -4 -16 -12 Q-12 7 11 5 Q23 -5 22 -21Z','#ba765a')
 +line('M-16 -18 Q-7 -26 11 -22 M-14 -11 Q-9 -18 7 -14 M-13 -27 Q-8 -34 12 -31 M-9 -3 L-4 -4',1.55)
const thumb=p('M-6 -10 Q-14 -11 -17 -27 Q-14 -32 -19 -44 Q-25 -60 -14 -61 Q-2 -63 -2 -43 Q-6 -38 3 -32Z',skin,2.05)
// The closed hand has a full palm and wrist. Its base overlaps the
// dark cuff even when the grip turns inside the opening.
const clenched=p('M-13 4 Q-14 -2 -17 -7 Q-22 -13 -18 -21 Q-24 -30 -17 -37 Q-11 -44 -4 -42 Q2 -46 8 -42 Q17 -43 19 -35 Q25 -32 21 -22 Q24 -12 15 -6 L12 4 Q0 11 -13 4Z',skin,2.2)
 +f('M-18 -14 Q-11 -8 -4 -11 L8 -16 Q18 -23 20 -29 Q21 -18 18 -13 Q16 -9 12 -6 L11 2 Q-1 8 -12 3 L-12 -3Z','#c48263')
 +p('M-16 -23 Q-5 -33 5 -25 Q11 -20 2 -18 L-5 -17 Q-4 -9 -12 -9',skin,1.65)
 +line('M-5 -41 L-6 -33 M8 -40 L6 -32 M18 -34 L16 -28 M-16 -28 Q-12 -33 -7 -31 M-2 -16 Q7 -11 13 -19 M8 -6 Q4 -3 -5 -5',1.25,'#613832')
 +line('M-14 -35 L-11 -37 M0 -38 L3 -38 M10 -36 L13 -35',1.65,'#ffe4be')
const coin=g('',e(1.5,2,11,15,shade,1.6)+e(0,0,10.5,15,A('coin'),1.8)+e(0,.1,7.8,11.8,'none',1.25,'#af5a2a')+e(-1,-1,6.6,10.3,'none',1.1,'#ffe39a')+p('M-1 -7 L.5 -2 L4 -.5 L1 2 L0 7 L-2 2 L-5 0 L-2 -2Z','#a15a2c',1,'#ad612e')+line('M-8 -4 Q-7 -12 -1 -13',1.7,'#fffada'))
function sleeve(h,k,a,side){
 const t=local(h,k),b=local(k,a),w=angle(k,a)
 const fabric=side==='right'?A('distant'):denim
 const upper=p(`M${t(0,-29)} Q${t(-.49,-19)} ${t(-.41,12)} Q${t(-.26,36)} ${t(.21,37)} L${t(.76,41)} L${t(1.15,31)} Q${t(1.59,14)} ${t(1.32,-14)} L${t(.87,-34)} Q${t(.14,-32)} ${t(0,-29)}Z`,fabric,2.25)
 +f(`M${t(.21,-30)} L${t(.59,-33)} L${t(.31,-15)} L${t(.74,-32)} L${t(.57,11)} L${t(.76,23)} L${t(.9,37)} L${t(1.09,29)} L${t(1.32,-13)} L${t(.86,-32)}Z`,'#33313e')
 +line(`M${t(-.13,27)} Q${t(.23,43)} ${t(.64,29)} M${t(.07,-28)} L${t(.34,-25)}`,1.3)
 const lower=p(`M${b(.07,34)} L${b(.34,38)} L${b(.83,28)} L${b(1.01,24)} L${b(1.05,-22)} L${b(.88,-25)} L${b(.68,-31)} Q${b(-.28,-47)} ${b(-.38,1)} Q${b(-.45,25)} ${b(.07,34)}Z`,fabric,2.1)
 +f(`M${b(-.23,-15)} Q${b(.15,-42)} ${b(.71,-28)} L${b(.06,-20)} L${b(.32,-27)}Z M${b(.09,28)} L${b(.21,8)} L${b(.24,19)} L${b(.54,6)} L${b(.49,21)} L${b(.87,-13)} L${b(.91,24)} L${b(.36,36)}Z`,'#302d39')
 +line(`M${b(.14,28)} L${b(.27,24)} M${b(.24,-29)} L${b(.57,-25)} M${b(.59,20)} Q${b(.39,-4)} ${b(.68,-25)}`,1.3)
 +g(T(...a)+R(w),p('M-14 -25 L4 -24 Q14 0 3 26 L-15 25 Q-25 2 -14 -25Z','#4d4d60',2)+e(1,0,10,23,'#2d2429',1.65)+line('M-14 -21 Q-22 0 -14 21',.95))
 return part('sleeve-'+side,upper)+part('forearm-'+side,lower)
}
const clamp=x=>max(0,min(1,x)),ease=(x,a,b)=>{let r=clamp((x-a)/(b-a));return r*r*(3-2*r)}
const smooth=(x,a,b,c,d)=>ease(x,a,b)-ease(x,c,d)
// The thumb bends before release and cushions each catch. This pure
// pose also gives the two endpoints of a toss in sheet coordinates.
const throws=[[.176,.331,57,2],[.61,.812,78,3]]
function coinHand(time){
 const t=time*2*PI
 let prep=0,flick=0,land=0,settle=0,watch=0,drift=0
 for(const [a,b] of throws){
   prep+=smooth(time,a-.091,a-.04,a-.033,a+.009)
   flick+=smooth(time,a-.031,a+.016,a+.033,a+.101)
   land+=smooth(time,b-.017,b+.024,b+.034,b+.103)
   settle+=smooth(time,b+.031,b+.082,b+.089,b+.157)
   watch+=smooth(time,a-.065,a+.026,b-.014,b+.048)
   drift+=smooth(time,a-.115,a-.025,b+.023,b+.137)
 }
 const tilt=5*sin(2*t)-12*prep+16*flick-9*land
 const thumb=25*prep-15*flick+12*land
 const wrist=[1142+6*sin(2*t)+7*watch-8*prep,984+4*sin(3*t)+17*prep-15*flick+18*land-4*settle]
 const pivot=point(wrist,tilt-90,32)
 const center=point(pivot,tilt+thumb-115,46)
 return {prep,flick,land,settle,watch,drift,tilt,thumb,wrist,center}
}
module.exports=function lucky(z){
 const {name,u,f:time,look,height,dip,rise,air,reach,grasp,raised,wow,ix,iy,item,hop,rock,beat}=z
 const run=+(name==='right'),dance=+(name==='dance'),idle=+(name==='idle'),jump=+(name==='jump'),pick=+(name==='pickup')
 const two=sin(2*u),step=cos(2*u),airSwing=sin(air*PI*2)
 const pulse=coinHand(time)
 const {prep,flick,land,settle,watch,drift}=pulse
 const spring=jump*smooth(time,.755,.848,.863,.978)
 const study=pick*smooth(time,.505,.59,.63,.733),spot=pick*smooth(time,.016,.105,.134,.236)
 const bounce=dance*(smooth(time,.12,.199,.23,.337)+smooth(time,.59,.717,.756,.858))
 const bop=sin(u*2-.45)
 const x=idle*(7*rock+6*drift-5*land)+run*(-13+4*bop)+dance*(27*rock+5*beat)-18*reach-5*dip-10*airSwing-7*study+6*spot
 const y=idle*(4*sin(u*3)+8*prep+10*land-4*settle)+run*(2-8*cos(4*u-.35))+dance*(16-18*hop+6*beat)+40*dip+64*reach+10*height-5*wow+pick*3*two-7*spring+6*study
 const lean=idle*(3*sin(u-.9)+1.4*look+5*prep-4*watch+6*land)+run*(15+4*sin(4*u-.52)+2*step)+dance*(10*rock+5*beat-6*bounce)+12*dip+18*reach-4*wow-10*airSwing-5*spring+6*spot
 const headTilt=idle*(-10*watch+7*prep+6*land-4*settle+3*look+2*sin(3*u-.64))+run*(-9+4*sin(4*u-1.42))+dance*(-10*bop+6*cos(4*u-.65)+7*bounce)+9*dip-6*rise+13*reach-4*wow+10*study+9*spot-4*spring
 const squash=1-.069*dip-.052*reach+.027*height-idle*(.032*land+.025*prep)+run*.022*cos(4*u-.99)-dance*.04*cos(4*u-.48)
 const loc=(px,py)=>{let v=px-1026,w=(py-1083)*squash;return [1026+x+v*cos(lean*d)-w*sin(lean*d),1083+y+v*sin(lean*d)+w*cos(lean*d)]}
 const root=T(x,y)+R(lean,1026,1083)+T(1026,1083)+S(1,squash)+T(-1026,-1083)
 const sway=3.4*sin(3*u-.4)+run*(14-9*beat)+dance*(7*cos(u)-9*beat)+14*airSwing-8*dip+11*reach+idle*(9*flick-10*land+6*settle)
 const shirt=part('jacket-back',coat)+part('sweatshirt',sweatshirt)+part('jacket-front',panels)
 +part('collar',collar)+part('hood',hoodPart)+part('drawstring-left',tie(1032,981,56,-17+sway))
 +part('drawstring-right',tie(1052,983,54,-25+sway*.81+2.7*sin(3*u-1.16)))
 const laugh=min(1,dance*(.18+.32*hop+.58*bounce)+wow+rise+idle*(.67*settle+.34*watch)+run*(.24+.16*bop))
 const dx=4*look,dy=2.4*sin(u*(run||dance?4:3)-1)+6*dip+5*reach-2*rise
 const nod=R(headTilt,1014,959)+T(1014,959)+S(1,1/squash)+T(dx-1014,dy-959)
 const tuft=3*cos(u*3-.54)+run*7*cos(4*u-1.13)+dance*5*beat+8*dip-9*rise+idle*(7*land-6*settle-5*flick)+6*study
 const neck=p('M982 960 L985 928 Q1014 915 1042 932 L1040 973Z',skin,2.05)+f('M983 944 L1041 950 L1040 968 Q1013 953 982 956Z','#ac6854')
 const expression={...z,watch:idle*watch+pick*.6*reach,
    flash:idle*settle,slip:idle*(3*land-1.7*settle)+run*1.6*beat+2*dip+dance*2*bounce+2*reach}
 const crown=g(root,part('neck',neck)+g(nod,head(expression,sway,tuft,laugh)))
 bone('torso',1026,1083,1014,959,root,'')
 bone('head',1014-dx,959-dy,1010,864,root+nod,'torso')
 bone('hair-front',1010,864,945,913,root+nod+R(tuft,1010,864),'head')
 bone('hair-back',963,910,951,865,root+nod+R(.79*sway,963,910),'head')
 bone('drawstring-left',0,0,2,56,root+T(1032,981)+R(-17+sway),'torso')
 bone('drawstring-right',0,0,2,54,root+T(1052,983)+R(-25+sway*.81+2.7*sin(3*u-1.16)),'torso')
 // Drive each trouser leg through its hip, knee and shoe contact.
 function lower(near){
  const s=near?-1:1,hip=loc(1028+s*(26-7*run),1091),swing=step*s,bend=two*s,back=max(0,-bend)
  let a=[near?947:1082,1202],k=near?[974,1144]:[1075,1143],tilt=0
  if(run){
   const carry=back**1.8
   a=[1013+72*swing-23*carry+s*7,1202-56*carry]
   tilt=back*(16-24*swing)
   // Round the transition into a nearly straight leg, without a knee snap.
   const remaining=65**2-(measure(hip,a)*.5)**2
   const bend=Math.sqrt(80+.5*(remaining+hypot(remaining,1030)))
   k=local(hip,a)(.51,-bend)
  }else if(dance){
   const lift=max(0,-sin(u-.16)*s)**2
   a=add(a,31*s*lift,-43*lift)
   k=add(blend(hip,a,.5),16*s+7*rock+8*beat,-11*lift-6*bounce)
   tilt=-s*21*lift
  }else if(jump){
   const lift=height*(near?45+12*airSwing:29-8*airSwing)
   a=add(a,(near?-15:36)*height,-lift)
   k=add(blend(hip,a,.5),s*(12+24*dip+20*height),-7*height)
   tilt=height*(near?-20:14)+11*airSwing
  }else{
   k=add(blend(hip,a,.5),s*(10+20*reach)+10*reach,-6*reach)
   if(idle){
     const heel=near?settle:prep*.75
     a=add(a,0,-10*heel)
     tilt=-s*12*heel
     k=add(k,8*s*heel,-6*heel)
   }
  }
  const side=near?'left':'right'
  bone('hip-'+side,...loc(1026,1083),...hip,'','torso')
  bone('thigh-'+side,...hip,...k,'','hip-'+side)
  bone('shin-'+side,...k,...a,'','thigh-'+side)
  bone('shoe-'+side,0,0,-38,12,T(...a)+R(tilt)+S(near&&!run?1:-1,1),'shin-'+side)
  return leg(hip,k,a,tilt,near,run)
 }
 let pelvis=g(root,p('M968 1083 L1091 1066 L1100 1116 L1048 1140 L1014 1137 L970 1124Z','#382e2d',2.2)+line('M1068 1080 Q1065 1102 1052 1115 M1059 1080 L1044 1108',2))
 const legs=lower(false)+part('pelvis',pelvis)+lower(true)
 function arm(near){
  const s=near?-1:1,h=loc(near?954:1082,near?1007:1002)
  let k=near?loc(921,1066):loc(1139,1034),a=near?loc(972,1077):loc(1140,983)
  let hand=near?30:0,thumbUp=idle&&!near,hide=near&&idle
  if(idle&&!near){
   k=add(blend(h,pulse.wrist,.5),24,37+4*prep+4*land)
   a=pulse.wrist
   hand=pulse.tilt
  }
  if(idle&&near)k=add(k,-6*watch,4*land-3*flick)
  if(run){
   const alpha=91+52*step*s,beta=alpha-83+15*sin(2*u-.53)*s
   k=point(h,alpha,65)
   a=point(k,beta,50)
   hand=beta+90-8*sin(2*u-.81)*s
  }
  // Sweep the forearm about the elbow. Linear wrist interpolation used
  // to collapse the sleeve to a point midway through the jump.
  const link=(origin,degrees,n)=>add(origin,s*cos(degrees*d)*n,sin(degrees*d)*n)
  if(jump){
   const drive=smooth(time,.178+s*.019,.38+s*.018,.486+s*.038,.707+s*.024)
   const follow=smooth(time,.203+s*.019,.411+s*.028,.529+s*.043,.744+s*.02)
   const upper=near?52-77*drive+4*dip:49-82*drive-12*dip
   const fore=near?124-194*follow-28*dip:60-140*follow-19*dip
   k=link(h,upper,67)
   a=link(k,fore,52)
   hand=s*(fore+90-10*spring)
  }
  if(dance){
   const high=.5+.5*s*sin(u-.28)
   const upper=54-69*high+8*beat+9*bounce
   const fore=9-94*high-12*bounce+14*sin(4*u-.68)
   k=link(h,upper,64)
   a=link(k,fore,48)
   hand=s*(35-41*high)+11*beat-9*s*bounce
   thumbUp=true
  }
  if(pick){
   if(near){
    hand=132*(1-grasp)+(149-91*raised-12*study)*grasp
    const target=point([ix,iy],hand+90,55)
    a=blend(loc(953,1093),target,grasp)
    const mid=blend(h,a,.5),l=measure(h,a)
    k=add(mid,-max(13,min(42,84-l*.49)),16*grasp+12*raised)
   }else{
    // Counterbalance the reach with the far arm, clear of the jacket.
    k=link(h,45-21*reach+6*study,67)
    a=link(k,67-40*reach-43*raised+14*study,50)
    hand=139-52*reach-33*raised
   }
  }
  const cover=g(T(...a)+R(hand)+(near?S(-1,1):''),thumbUp?fist:clenched)
  const tucked=g(T(...a)+R(27),p('M-3 -13 Q8 -17 22 -6 L28 8 Q15 17 2 14Z',skin,1.8)+p('M15 -22 L32 -16 L31 20 L14 23Z',denim,1.9)+line('M20 -17 l-1 35',.9))
  const side=near?'left':'right'
  bone('shoulder-'+side,...loc(1014,959),...h,'','torso')
  bone('sleeve-'+side,...h,...k,'','shoulder-'+side)
  bone('forearm-'+side,...k,...a,'','sleeve-'+side)
  const glove=T(...a)+R(hide?27:hand)+(near&&!hide?S(-1,1):'')
  bone('hand-'+side,0,0,hide?23:0,hide?0:-34,glove,'forearm-'+side)
  const tip=glove+R(idle*pulse.thumb,0,-32)
  if(thumbUp)bone('thumb-'+side,0,-32,-14,-56,tip,'hand-'+side)
  const gesture=hide?'pocket-hand-':thumbUp?'thumbs-up-':'fist-'
  return {sleeve:sleeve(h,k,a,side),hand:(thumbUp&&!hide?part('thumb-'+side,g(tip,thumb)):'')+part(gesture+side,hide?tucked:cover)}
 }
 let front=arm(1),back=arm(0)
 const body=g(root,shirt)
 let money=''
 if(idle){
  let [x,y]=pulse.center,spin=0,flash=0
  for(const [a,b,height,turns] of throws){
    const t=clamp((time-a)/(b-a))
    spin+=turns*t
    if(t>0&&t<1){
      // In flight the coin is independent of the moving wrist.
      const pt=blend(coinHand(a).center,coinHand(b).center,t)
      x=pt[0]
      y=pt[1]-4*height*t*(1-t)
      flash=sin(PI*t)**8
    }
  }
  const coinMatrix=T(x,y)+R(41+8*sin(u*3)+360*spin)+S(.19+.71*Math.abs(cos(spin*PI*2)),1)
  bone('coin',0,0,0,-13,coinMatrix,'thumb-right')
  money=part('coin',g(coinMatrix,coin)
    +g(T(x+6,y-11)+S(flash),f('M0 -12 Q1 0 9 0 Q1 1 0 12 Q-1 1 -9 0 Q-1 -1 0 -12','#fff8d5')))
 }
 // Keep the entire far arm on one side of the jacket in every action.
 // The coin has a free trajectory independent of the sleeve's depth.
 return defs+back.sleeve+back.hand+legs+body+crown+front.sleeve+item+front.hand+money
}
})
