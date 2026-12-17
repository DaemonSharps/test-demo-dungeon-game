(function(global, make) {
  if(typeof module==='object' && module.exports) make(module, require)
  else {
    const m={exports:{}}
    make(m, key=>global.osobnyak[key.slice(2)])
    ;(global.osobnyak ||= {})['skeleton']=m.exports
  }
})(globalThis, function(module, require) {
'use strict';
const {part,bone}=require('./layers')
// Patch. Coordinates are kept in the original lineup's frame of reference.
const {sin,cos,PI,atan2,hypot,sqrt,min,max}=Math, rad=PI/180
const mix=(a,b,t)=>a+(b-a)*t, ink='#1c1416',seam='#754630',cream='#ffecd6'
const P=(d,c='none',w=0,s=ink,attr='')=>`<path d="${d}" fill="${c}" stroke="${w?s:'none'}" stroke-width="${w}" ${attr}/>`
const L=(d,w=1,s=ink,attr='')=>P(d,'none',w,s,attr)
const E=(x,y,a,b,c,w=0,s=ink)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}" stroke="${w?s:'none'}" stroke-width="${w}"/>`
const G=(t,body,op=1)=>`<g transform="${t}" opacity="${op}">${body}</g>`
const T=(x,y)=>`translate(${x} ${y}) `, R=(a,x=0,y=0)=>`rotate(${a} ${x} ${y}) `, S=(x,y=x)=>`scale(${x} ${y}) `
const grad=(id,colors,x=.2,y=1)=>`<linearGradient id="pr-${id}" x2="${x}" y2="${y}">${colors.split(' ').map((v,i,a)=>`<stop offset="${i/(a.length-1)}" stop-color="#${v}"/>`).join('')}</linearGradient>`
const col=id=>'url(#pr-'+id+')', gold=col('fur'), cloth=col('shirt'), pants=col('pant')
const defs='<defs>'+grad('fur','ffdd94 f6bf6c eeb062 c47c3d')+grad('edge','c47b3f efb665 eaaa5a 9a5d37',.17)+grad('shirt','31272a 493a3b 30272a 221c22',.52)+grad('pant','594135 a08067 886953 705242',.12)+grad('shoe','c3a48d f5e0c7 f5dfc6 d1b69d')+grad('sleeve','67514d 483739 302528',.88,.18)+'</defs>'
const grain=(x,y,a,b,n)=>G('',Array.from({length:n},(_,i)=>{
 const h=i*2.399,s=sqrt((i+.3)/n),u=x+a*s*cos(h),v=y+b*s*sin(h)
 return L('M'+u+' '+v+' l'+(i%2?1:-.7)+' '+(i%5*.43+1.1),i%3*.25+.47,i%4?seam:cream)
}).join(''),.36)
const ear1=P('M958 146 C952 122 911 94 909 66 Q906 44 919 25 Q928 13 936 10 Q976 23 986 71 Q992 95 989 125 Z',col('edge'),3.25)
+P('M929 105 Q909 82 909 59 L922 81 L934 75 L923 86 Q940 105 974 121 L959 139 Z','#ae6e3e')
+P('M921 31 Q926 19 937 13 Q949 16 959 28 Q940 17 921 31 M913 66 Q913 35 929 29 Q919 40 913 66','#ffdc90')
+P('M912 52 L932 40 L914 81 L909 62Z','#a26a43',1.25)
+L('M912 57 L936 37 M911 60 L926 47 M913 62 L920 59 M915 71 L928 48 M917 73 L931 47 M977 53 Q966 72 954 83 T938 112',1,seam,'stroke-dasharray="4.3 3.2"')
+L('M923 20 L928 24 M914 34 L920 36 M906 47 L914 49 M906 63 L912 61 M909 79 L915 77 M918 91 L922 87 M931 105 L935 101 M946 121 L950 117 M948 14 L946 19 M962 22 L958 29 M975 39 L970 43 M983 53 L977 55 M989 76 L983 77 M992 95 L987 94',1.7)
+L('M908 47 L914 42 M909 57 L905 63 M930 15 L924 16 M938 9 L939 13 M947 12 L953 20 M978 42 L984 47 M969 32 L965 38 M992 82 L989 75 M945 114 L938 111',1.1)
+grain(950,62,27,42,60)
const ear2=P('M1013 124 Q1038 77 1056 69 C1078 66 1088 100 1066 118 Q1045 109 1034 131Z',col('edge'),3.2)
+P('M1023 121 L1062 93 L1066 116 Q1053 109 1032 127 Z','#77492f',1.7)
+P('M1031 100 Q1053 63 1062 73 L1060 79 Q1053 74 1031 100','#ffda91')
+L('M1041 82 L1045 85 M1053 69 L1056 74',1.65)
const foldedEar=P('M1056 69 Q1062 67 1081 81 C1102 97 1133 105 1145 130 Q1164 171 1134 194 Q1106 184 1086 148 L1066 118 C1062 102 1042 84 1056 69Z',col('edge'))
+L('M1056 69 Q1062 67 1081 81 C1102 97 1133 105 1145 130 Q1164 171 1134 194 Q1106 184 1086 148 L1066 118',3.2)
+P('M1061 84 Q1074 94 1082 119 L1086 143 L1067 112 Z','#ce8848')
+P('M1104 170 Q1118 185 1133 191 L1138 186 L1134 173 L1141 178 L1146 142 L1129 178Z','#d08a50')
+P('M1056 73 L1062 73 L1096 96 Q1065 82 1058 77Z','#ffda91')
+L('M1057 86 Q1066 90 1078 130 M1056 89 L1062 95 M1089 121 L1086 133 M1092 128 L1090 136 M1097 134 L1093 144 M1099 147 L1096 151 M1122 184 L1120 175 M1129 188 L1127 175 M1134 190 L1131 178 M1139 187 L1136 170 M1142 181 L1139 165 M1148 176 L1141 159',1.25,'#613a2a')
+L('M1074 74 L1071 79 M1092 87 L1089 92 M1114 99 L1111 104 M1132 111 L1128 115 M1147 135 L1143 137 M1153 153 L1148 155 M1150 176 L1146 173 M1120 187 L1123 181 M1107 178 L1111 173 M1094 163 L1098 159 M1084 149 L1089 145 M1079 135 L1084 132',1.65)
+L('M1104 99 L1114 99 M1125 109 L1121 102 M1134 118 L1143 122 M1140 125 L1151 131 M1134 132 L1148 140 M1137 144 L1153 150 M1141 151 L1149 159 M1101 163 L1102 173 M1128 190 L1126 181 M1140 184 L1141 193',1.1)
+grain(1115,136,24,36,45)
const face=P('M944 179 C945 147 971 111 1007 108 C1040 103 1074 120 1079 150 C1085 181 1057 199 1019 204 C987 208 941 200 944 179Z',gold,3.3)
+P('M947 179 Q954 192 971 191 Q993 204 1031 197 Q1065 191 1076 170 Q1068 193 1032 200 Q987 211 954 194 Z','#c37c45')
+P('M960 139 C974 117 1005 100 1042 115 C1022 112 1005 111 989 120 L1001 112 Q975 122 960 139 M948 168 Q952 145 970 138 Q955 151 948 168','#ffdd93')
+grain(1010,158,63,41,95)
+L('M1001 109 Q1011 122 1015 144 M1000 118 L1014 114 M1005 128 L1017 125 M1008 138 L1020 135',2.45)
+L('M997 105 L1000 112 M979 114 L982 119 M964 126 L969 130 M952 145 L958 146 M945 162 L950 163 M944 179 L948 178 M953 194 L956 189 M968 201 L971 196 M990 205 L992 201 M1011 206 L1011 202 M1033 204 L1032 199 M1053 195 L1050 190 M1070 182 L1066 179 M1082 165 L1077 164 M1081 145 L1076 147 M1071 127 L1068 131 M1055 116 L1053 120 M1037 107 L1036 112 M1016 105 L1017 110',1.6)
+L('M964 129 L955 132 M955 141 L951 141 M949 157 L943 162 M945 167 L941 180 M946 174 L944 188 M949 183 L950 194 M953 185 L957 196 M957 187 L964 196 M965 191 L968 199 M974 194 L981 202 M1058 190 L1064 189 M1069 177 L1070 182 M1074 165 L1077 176 M1057 120 L1067 124 M1070 136 L1079 141',1.05,'#59362b')
const cross=L('M966 161 L995 179 M992 153 L971 184',5.3,ink,'stroke-linecap="square"')+L('M969 161 L986 172 M988 156 L977 172',.8,'#47322a')
function grin(k){
 let dy=8*k
 return G(T(1026,181)+R(-17),P(`M-28 -1 Q0 0 29 -2 C18 ${13+dy} -10 ${15+dy} -28 -1Z`,'#361d1e',2.55)
 +P(`M-25 0 L26 -1 Q19 ${8+.5*dy} 7 ${9+.45*dy} L-10 ${8+.45*dy} Q-19 6 -25 0`,cream,1.35)
 +L(`M-15 0 L-15 ${6.6+k} M-4 0 L-4 ${8.7+3.4*k} M7 -1 L7 ${8.2+3.7*k} M18 -1 L18 ${6+2*k}`,1.6)
 +P(`M-27 -3 L-32 1 L-25 1 L-28 -2 M25 -1 L32 -5 L30 -1 L32 1 Z`,ink)
 +G('',P(`M-8 ${9+5*k} Q8 ${8+4*k} 14 ${8+6*k} Q8 ${11+9*k} -8 ${9+5*k}`,'#de876b'),k))
}
function head(l,r,blink,look,happy,twist,run,world){
 const blinkScale=1-.89*blink, eye=G(T(1053+look*2+6*run,149-1.6*run)+R(-20)+S(1,blinkScale),E(0,0,12.5,14.4,'#291e1c',2.7)+P('M-10 -4 Q-7 -16 3 -12 Q-6 -10 -10 -4','#594038')+P('M7 9 Q11 6 10 -2 Q10 8 7 9','#735342'))
 const left=R(l,974,133),right=T(1034-7*run,114+13*run)+R(r)+S(1-.17*run)+T(-1034,-114)
 bone('head',1013,200,1010,126,world,'torso')
 bone('ear-left',974,133,939,23,world+left,'head')
 bone('ear-right',1034,114,1062,88,world+right,'head')
 bone('ear-fold-right',1062,88,1131,178,world+right,'ear-right')
 return part('ear-left',G(left,ear1))+part('ear-right',G(right,ear2))+part('ear-fold-right',G(right,foldedEar))+part('face',face)
 +G(T(look*2+10*run,-2*run),part('eye-left',G(R(-twist*1.1,980,168),cross))+part('grin',grin(happy)))+part('eye-right',eye)
 +part('blush',G('',L('M960 177 l-3 6 M964 179 l-3 6 M1068 162 l-2 6 M1072 160 l-2 5',1.7,'#cd6846'),happy))
}
const shoe=P('M-21 -10 L-19 -34 C-19 -41 -4 -36 2 -38 Q7 -54 19 -48 L27 -32 C41 -30 46 -20 44 -10 Z','#70554c',2.8)
+P('M-17 -33 L-10 -25 L-9 -32 L-2 -31 L-4 -21 L4 -13 L-19 -11 Z','#48383a')
+P('M-10 -36 Q-5 -54 12 -49 L26 -30 L10 -17 Z',col('shoe'),2)
+P('M0 -10 C1 -24 13 -33 28 -31 C42 -29 45 -21 44 -10 Z',col('shoe'),2.3)
+P('M5 -16 Q14 -33 34 -26 Q18 -28 5 -16 M-10 -40 Q-8 -49 5 -48 Q-7 -45 -10 -40','#fff3df')
+L('M-11 -28 l-2 -5 M-12 -22 l-3 -7 M-2 -20 l1 -5 M37 -20 l4 7 M40 -21 L41 -17',1,'#886452')
+P('M-22 -15 L-5 -13 Q2 -10 10 -12 Q35 -18 44 -14 L46 -5 Q43 2 17 0 L0 0 L-8 -4 L-10 -1 L-22 -3Z',col('shoe'),2.8)
+P('M-20 -7 L-10 -7 L-16 -5 L-9 -4 L-10 -2 L-20 -3 M-1 -5 C13 -4 27 -3 42 -7 L42 -4 L29 -1 L8 -1 L3 -1 Z','#44302c')
+L('M-20 -12 L-12 -11 M11 -10 Q24 -13 40 -12',1.4,cream)
+L('M23 -14 l1 3 M32 -15 l1 3 M-16 -14 l0 4',1,'#c7a896')
+['M-5 -37 Q3 -45 15 -41','M-1 -32 Q9 -41 22 -36','M4 -27 Q11 -35 24 -34'].map(d=>L(d,6.1)+L(d,3.35,'#f9dfbe')).join('')
const cuff=P('M-25 -9 Q-5 -21 23 -11 Q30 11 34 39 L32 44 L30 39 L24 44 L20 42 L11 46 L7 43 L0 47 L-3 45 L-23 49 L-28 43 Z',pants,2.7)
+P('M-25 46 Q-10 34 31 39 L22 42 L-21 48Z','#372625')
+P('M-19 6 L-9 19 L-6 35 L-18 17 L-26 16 M12 2 L7 20 L24 4 L25 13 Z','#5d443c')
+P('M-2 15 Q13 9 27 13 L29 23 L22 24 L20 28 L18 25 L3 28 Z','#977762',1.55)
+L('M3 19 L1 16 M24 15 L26 19 M0 20 L3 31 M6 27 L6 30 M22 23 L24 31 M-8 26 L-6 35 M-13 34 L-7 39 M27 31 L33 40 M-28 39 L-22 52 M-16 46 L-17 51 M8 44 L7 49 M28 42 L29 46',1.15)
+L('M-24 41 Q0 32 30 35 M5 25 L28 20',1,'#4a312a','stroke-dasharray="3 2"')
+L('M-19 34 L-6 39 M-4 44 L1 37 M-2 45 L6 38 M19 30 L23 35 M20 29 L23 31',.9,'#694633')+grain(3,26,22,10,14)
function axis(x,y,x2,y2){
 return T(x,y)+R(atan2(x-x2,y2-y)/rad)
}
function leg(side,state){
 const {hipX,hipY,run,hop,dance,roll,step,u,rise,dip,height,air,reach}=state
 // In stance the sole travels backwards along the ground. On the
 // return stroke the heel leads, the knee stays in front of the hip.
 const phase=step*side,swing=max(0,cos(u)*side),kick=max(0,-side*sin(2*u-.5))
 const walk=run*swing*swing, dancing=dance*kick*kick
 const footX=1008+side*(42-37*run+12*reach)+run*51*phase-14*run+side*25*dancing+height*(side*14-17)
 const footAngle=run*swing*(13-26*phase)-side*16*dancing+height*(side*18+9)
 const advance=run ? 1:side
 const footY=387.5-32*walk-23*dancing-height*(side===1?25:19)-Math.abs(footAngle)*.48
 const ax=footX+sin(rad*footAngle)*35, ay=footY-cos(rad*footAngle)*35
 const hx=hipX+side*(26-16*run),hy=hipY+side*roll*.21
 const vx=ax-hx,vy=ay-hy,dist=max(1,hypot(vx,vy))
 const bend=run?sqrt(36+max(0,38**2-(dist*.5)**2)):side*(4+16*dip+14*reach+14*dancing+11*height)
 const kx=hx+vx*.55+bend*vy/dist,ky=hy+vy*.55-bend*vx/dist
 const shin=G(axis(kx,ky,ax,ay)+S(1,max(.75,hypot(ax-kx,ay-ky)/26)),P('M-11 0 Q-10 -19 11 -10 L13 29 Q0 39 -13 31Z',col('edge'),2.35)
 +P('M-12 -4 L11 -4 L11 13 Q-1 6 -12 14Z','#714535')+L('M-11 15 Q-4 10 11 15 M-12 18 Q-7 14 -1 15',1.5,'#4a3228'))
 const len=max(.65,min(1.37,hypot(kx-hx,ky-hy)/41))
 const thigh=L('M'+hx+' '+hy+' L'+kx+' '+ky,21,ink)+L('M'+hx+' '+hy+' L'+kx+' '+ky,17,'#b77940')
 const shorts=G(axis(hx,hy,kx,ky)+S(side,len),cuff)
 const id=side<0?'left':'right',shoeFrame=T(footX,footY)+R(footAngle)+S(advance,1)
 bone('thigh-'+id,hx,hy,kx,ky,'','torso')
 bone('shin-'+id,kx,ky,ax,ay,'','thigh-'+id)
 bone('foot-'+id,0,-35,35,-11,shoeFrame,'shin-'+id)
 return {base:part('thigh-'+id,thigh)+part('shin-'+id,shin),shorts:part('shorts-'+id,shorts),foot:part('shoe-'+id,G(shoeFrame,shoe))}
}
const neck=P('M1001 209 L997 182 Q1016 164 1037 181 L1039 198 Q1014 218 1001 209Z',gold,2.1)
+P('M1000 193 L1038 189 L1039 198 Q1017 211 1001 205Z','#a35f38')
const tee=P('M999 202 Q1019 191 1047 198 Q1061 201 1072 225 C1057 236 1050 260 1070 284 L1071 294 Q1053 268 1023 288 Q987 316 947 299 L950 292 Q941 282 970 259 L971 220Z',cloth,2.9)
+P('M990 212 Q1004 192 1044 197 L1043 204 Q1011 231 990 212Z','#2e2223',2.2)
+P('M959 275 Q968 271 982 277 Q1004 286 1020 266 L1013 271 Q1035 255 1056 260 Q1036 258 1023 278 L990 292 L1005 284 Q976 287 959 275 M1056 254 L1045 233 L1051 247 L1058 246 M972 254 L991 221 L973 241 Z','#241d20')
+L('M964 274 Q987 291 1023 269 Q1044 255 1058 266 M953 289 Q949 283 965 273 M959 292 Q980 311 1013 291 Q1048 266 1062 279 M1054 243 L1048 229',1.3,'#21191a')
+L('M996 217 Q1021 225 1044 205 M968 294 Q996 301 1013 286 M1025 269 Q1038 261 1050 263',1.05,'#725853')
const emblem=P('M993 263 L1032 216 L1023 263 L1002 226 L1022 257 L1027 225 L999 256 L1037 230 L995 240 L1042 227 Z','#f5dac0')
+L('M996 260 L1030 220 L1022 261 L1004 229 M997 239 L1040 228 L995 262',1.04,'#ffe9d0')
+grain(1010,248,32,31,25)
const upper=P('M-19 -7 Q-4 -27 17 -8 Q20 6 24 31 C12 44 -18 42 -23 31 L-20 24 L-22 22 Q-20 9 -19 -7 Z',col('sleeve'),2.65)
+P('M-21 31 Q0 22 22 31 Q7 44 -20 33Z','#201818',1.5)
+P('M16 -1 L22 29 L2 27 L12 25 L4 14 L16 20 M-19 7 L-8 17 L-18 12Z','#302527')
+L('M-18 24 Q-2 19 18 23 M16 12 L13 7 M-14 3 L-8 -4',1,'#79625a')
const paw=P('M-10 -9 C-19 2 -10 16 1 16 Q18 14 12 0 Q20 -7 11 -10 L8 -12Z',gold,2.25)
+P('M-12 4 Q-3 15 11 7 Q2 21 -10 10Z','#bf7f40')
+L('M13 0 Q9 4 5 1 M-3 15 L-4 10 M4 14 L3 10',1.45,'#693e33')
+grain(-1,5,8,7,5)
function arm(s,sx,sy,wx,wy){
 const dx=wx-sx,dy=wy-sy,d=max(.01,hypot(dx,dy)), h=.47*d
 const offset=s*sqrt(max(8,31*31-min(31,h)**2))*.84
 const ex=sx+(dx*h+dy*offset)/d,ey=sy+(dy*h-dx*offset)/d
 const a=hypot(ex-sx,ey-sy),b=hypot(wx-ex,wy-ey)
 const sleeve=G(axis(sx,sy,ex,ey)+S(s,max(.76,a/32)),upper)
 const forearm=G(axis(ex,ey,wx,wy)+S(s,max(.65,b/35)),
 P('M-10 -6 Q-8 -14 10 -5 L12 33 Q-3 44 -11 34 Z',gold,2.3)
 +P('M-11 -6 L10 -5 L11 9 Q0 6 -11 11 Z','#8f542e')+L('M-11 12 L-6 11 M8 19 L12 17 M-11 22 L-6 21',1.05,'#58372c')+grain(0,22,8,9,10))
 const id=s<0?'left':'right',handFrame=T(wx,wy)+R(atan2(ex-wx,wy-ey)/rad)+S(s,1)
 bone('arm-'+id,sx,sy,ex,ey,'','torso')
 bone('forearm-'+id,ex,ey,wx,wy,'','arm-'+id)
 bone('hand-'+id,0,0,0,13,handFrame,'forearm-'+id)
 return {upper:part('sleeve-'+id,sleeve)+part('forearm-'+id,forearm),fist:part('paw-'+id,G(handFrame,paw))}
}
module.exports=function patch(z){
 const {name,u,f,grasp,reach,raised,wow,ix,iy,item,rise,height,dip,air,happy,look,blink,hop,beat,rock}=z
 const run=+(name==='right'),dance=+(name==='dance'),idle=+(name==='idle')
 const step=sin(u),breath=(idle?1:.6)*sin(3*u),bounce=cos(2*u)
 const ease=(a,b)=>{let t=max(0,min(1,(f-a)/(b-a)));return t*t*(3-2*t)}
 const wave=idle*(ease(.192,.34)-ease(.475,.635))
 const hipX=1008+3*breath+run*(-15+5*sin(2*u))+dance*17*rock+height*4+10*reach
 const hipY=291+2*breath+run*(-5*bounce-5)+dance*(4-14*hop)+26*dip+35*reach-5*wow-4*rise
 const roll=idle*(1.9*breath+1.6*look)+run*(18+3*sin(u-.3))+dance*(11*rock+4*beat)+dip*8+height*5+19*reach-wow*3+wave*3
 const sy=1+.016*breath-.19*dip-.27*reach+height*.025
 const pivot=T(hipX,hipY)+R(roll)+S(1,sy)+T(-1008,-291)
 function point(x,y){
   const dx=x-1008,dy=(y-291)*sy,t=roll*rad
   return [hipX+cos(t)*dx-sin(t)*dy,hipY+sin(t)*dx+cos(t)*dy]
 }
 const [hx,hy]=point(1013,200),wind=sin(3*u-.8)
 const tilt=1.5*wind+idle*(7*look+5*wave)+run*(-8+4*sin(2*u-.4))+dance*(4*sin(u-.75)+6*sin(4*u-.54))+dip*4-rise*9+reach*1-wow*4
 const flick=idle*(ease(.61,.65)-ease(.77,.85))
 const left=3*wind+idle*(7*look+flick*18*sin(16*u))+run*(-49+9*cos(u*2-.5))+dance*(11*beat-6*rock)-dip*22+rise*(18-50*air)+reach*14
 const right=4*wind+idle*(-8*look+6*wave*sin(14*u))+run*(-164+10*cos(2*u-1))+dance*(9*cos(u*4-.3)-5*rock)+rise*(-38+75*air)+12*dip-8*reach
 const headFrame=T(hx+4*look,hy+3+2*wind)+R(roll+tilt)+T(-1013,-200)
 bone('torso',hipX,hipY,hx+4*look,hy+3+2*wind)
 const headWorld=G(headFrame,head(left,right,blink,look,happy+.4*wave,tilt,run,headFrame))
 const legs=[-1,1].map(s=>leg(s,{hipX,hipY,run,hop,dance,roll,step,u,rise,dip,height,air,reach}))
 const pelvis=G(T(hipX,hipY)+R(roll*.5)+S(1-.4*run,1-.36*run),P('M-51 -13 Q-70 -8 -57 19 L-34 34 L34 36 L63 22 L57 -9 Z',pants,2.7)+P('M-28 3 L-4 23 L-6 34 L-22 31 M6 28 L18 3 L16 27 L6 36','#593d32')+L('M-6 7 L-4 27 L3 29 M1 5 L2 21',1.45))
 const base=legs[1].base+legs[1].shorts+legs[1].foot
 const near=legs[0].base+legs[0].shorts+legs[0].foot
 const middle=part('waist',pelvis)
 const legsGroup=run?middle+base+near:legs.map(e=>e.base).join('')+middle+legs.map(e=>e.shorts).join('')+legs.map(e=>e.foot).join('')
 function limb(s){
  const [sx,y]=point(s===1?1051:980,s===1?226:231)
  let [wx,wy]=point(s===1?1047:968,s===1?268:279)
  if(name==='pickup'){ wx=sx+s*(22+14*sin(grasp*PI)); wy=y+54 }
  const saluting=s===1?wave:0
  if(saluting>0){
    const angle=mix(atan2(wy-y,wx-sx),rad*(-35-9*sin(9*u)),saluting)
    const length=mix(hypot(wx-sx,wy-y),68+4*sin(9*u-.4),saluting)
    wx=sx+length*cos(angle)
    wy=y+length*sin(angle)
  }
  if(run){
   const lunge=-s*sin(u-.22)
   wx=sx+8+57*lunge
   wy=y+52-31*lunge*lunge-9*lunge
  }
  if(name==='jump'){
   wx=sx+s*(22+34*rise+16*dip+19*sin(PI*rise))
   wy=y+56-114*rise-18*dip
  }
  if(dance){
    const ang=rad*(90+39*s*sin(u-.2)+11*hop+7*beat*s)
    wx=sx+s*82*sin(ang)
    wy=y+82*cos(ang)
  }
  if(grasp){
    wx=mix(wx,ix+s*29,grasp)
    wy=mix(wy,iy+1,grasp)
  }
  return arm(s,sx,y,wx,wy)
 }
 const a=limb(-1),b=limb(1)
 const shirt=G(pivot,part('shirt',tee)+part('neck',neck)+part('shirt-emblem',emblem))
 const rear=name!=='pickup'?b.upper+b.fist:''
 const tucked=idle?a.upper+a.fist:''
 const front=(idle?'':a.upper)+(name==='pickup'?b.upper:'')
 const fists=(idle?'':a.fist)+(name==='pickup'?b.fist:'')
 return defs+legsGroup+rear+tucked+shirt+front+headWorld+fists+item
}
})
