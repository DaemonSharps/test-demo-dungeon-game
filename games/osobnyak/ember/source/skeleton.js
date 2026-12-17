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
const {sin,cos}=Math
const color=U('sweat'),ash=U('bone'),dark='#662d32',lit='#d57662',milk='#ffead8'
const defs='<defs>'+gradient('tailPaint','fff6e8 f8e1d3 e6c6b7',8,102).replace('<linearGradient ','<linearGradient gradientUnits="userSpaceOnUse" y1="-15" ')+gradient('sweat','a54944 b55b4b 8b3c39',.51,.74)+gradient('rib','803632 a54b43 883634',.91,.36)+gradient('bone','fff6e8 f8e1d3 e6c6b7')+gradient('flame','fff7e8 f7e4d7 eed1c1',.46,.92)+'</defs>'
const hoodie=part('hoodie',P('M210 178 Q262 159 307 185 Q327 218 336 291 Q332 303 308 311 L309 327 Q270 342 199 319 L202 304 Q187 297 186 288 Q198 267 198 220Z',color,3.3)
+P('M201 304 Q229 306 247 289 Q215 301 196 292 L214 275 Q231 256 229 223 L199 221 L187 288 Q192 298 201 304 M289 202 Q322 228 318 264 Q330 301 302 318 L311 309 Q325 306 334 292 L322 222Z',dark))
+part('waistband',P('M198 318 L202 300 Q252 291 310 312 L309 327 Q267 343 198 318Z',U('rib'),2.1)
+P('M201 318 Q246 305 308 325 Q288 341 201 318'))
+part('pocket',P('M206 295 Q228 286 248 262 Q273 273 302 276 Q311 288 305 308 Q265 297 206 295Z','#9b4540',1.45)
+P('M201 284 Q216 297 231 291 Q222 291 208 298 L214 294 M314 268 Q326 288 309 314 Q321 289 314 268 M248 262 Q238 293 215 295 Q239 287 248 262')
+P('M213 304 L210 313 M220 302 L218 312 M247 301 L246 311 M282 306 L280 315 M290 309 L288 318 M303 313 L301 322','none',.85,dark))
+part('crown',P('M279 262 L267 239 L283 250 L287 227 L296 245 L306 227 L302 268 M277 265 Q289 261 305 260','none',3.3,'#ffdbc0'))
+part('hood',P('M282 204 Q261 182 192 188 Q181 170 187 154 Q223 136 291 150 Q314 158 330 174 L321 196 Q303 199 284 213 L250 195 L197 203 L193 180 Q235 164 282 204Z',color,3.2)
+P('M193 185 Q216 178 234 179 Q258 181 284 202 Q292 188 319 177 L296 156 L214 151 Q205 177 193 185')
+P('M198 157 L205 155 L198 171 L195 166 M311 184 L326 175 L323 183 L306 188',lit))
function cords(z){
 return [[265,193,-12],[300,196,8]].map(([x,y,a],j)=>part(j?'drawcord-right':'drawcord-left',G(T(x,y)+R(-a+8*sin(z.a-1.6)+z.r*25-z.roll*.6+z.d*7*z.rock),P('M-3 0 Q-1 16 -3 50 L3 50 Q5 29 2 0Z',milk,1.8)+P('M-2 50 L-2 59 L2 59 L2 51Z','#edb693',1.8)))).join('')
}
function head(z,laugh){
 const {a,look,blink,happy,reach,r,head,raised}=z
 let curl=6*sin(a-1.4)-10*r-4*z.beat*z.d
 const flame=P(`M218 68 C${202+curl} 58 ${264+curl} 27 ${184+curl} 48 C${218+curl} 18 ${262+curl} 12 256 39 Q252 51 270 51 C318 53 356 112 326 147 C309 168 273 164 278 190 C250 164 229 165 205 151 Q183 135 191 106 C194 82 ${137+curl} 113 ${150+curl} ${60+curl} C${156+curl} ${93+curl} 194 51 218 68Z`,U('flame'),3)
 +P('M201 62 Q213 62 219 67 Q229 72 247 61 Q228 81 215 68 Q207 63 201 62Z')
 +P('M160 89 Q201 84 196 108 Q188 141 227 154 Q249 161 275 181 Q264 162 300 160 L281 170 L278 187 Q251 165 216 155 Q181 138 192 104 Q191 92 160 89','#dbb8ac')
 +P('M197 45 Q222 26 244 28 Q228 30 215 41 M271 57 Q304 56 319 85 Q294 62 271 57 M203 109 Q211 84 236 84 Q203 71 203 109','#fffcef')
 let grin=.68*happy+.76*laugh+.11*sin(a),eye=Math.max(blink,.92*laugh,happy*.87)
 let face=''
 for(let [x,y,w,ang] of [[239,111,30,-13],[301,88,20,-28]]){
  face+=part(x<260?'eye-left':'eye-right',G(T(x,y)+R(ang),G(S(1,1-eye*.98),P(`M${-7+look*4} 0 q2 19 14 17 Q${18+look*4} 17 ${20+look*4} 0Z`))
    +P(`M${-w} 0 Q-2 ${-eye*26} ${w} -1 L${w-.4} 2 Q-6 ${4-26*eye} ${-w} 3Z`)))
 }
 const mouth=P(`M217 120 C237 ${142-6*grin} 312 ${132-6*grin} 326 99 C318 ${143+17*grin} 248 ${193+14*grin} 217 120Z`)
 +P(`M248 ${134-6*grin} Q256 ${135-5*grin} 265 ${133-6*grin} L259 ${151-6*grin}Z`,milk)
 +G('',P(`M251 ${151+10*grin} Q278 ${135+5*grin} 290 ${148+8*grin} Q268 ${163+14*grin} 251 ${151+10*grin}`,'#da746d'),Math.max(0,grin)*.72)
 bone('head',259,155,251,73,z.tr+T(look*4,-3+3*sin(a-.5)-5*laugh)+R(head-7*laugh+3*raised,259,155),'torso')
 return G(T(look*4,-3+3*sin(a-.5)-5*laugh)+R(head-7*laugh+3*raised,259,155),part('head',flame)+G(T(look*3-3*r-3,5*reach-2*happy),face+part('grin',mouth)))
}
const palm=P('M-12 5 Q-16 -5 -11 -12 Q-8 -19 -4 -21 C1 -24 7 -33 12 -28 C18 -22 8 -19 6 -13 Q26 -16 39 -8 C47 -3 46 7 39 4 C42 11 35 14 31 11 C32 16 26 17 20 12 Q6 4 -3 14Z',ash,2.4)+P('M6 -13 Q-1 -12 0 -7 Q3 -10 9 -10 M39 4 Q30 -10 12 -5 Q30 -7 39 7 M32 12 Q25 -1 9 2 Q24 3 30 13 M-10 -5 Q-8 7 1 10 L-3 14 L-11 5Z',ink)
const fist=P('M-11 8 Q-22 -8 -9 -19 Q5 -26 15 -14 Q20 -7 16 5 Q12 16 -11 8Z',ash,2.5)+P('M-8 -18 Q-16 -3 -5 -2 Q0 -3 1 -12 M7 -17 Q1 -6 6 -5 Q11 -4 13 -11','none',1.5)
module.exports=z=>{
 z=motion(z,.13)
 const {u,a,b,c,r,d,i,f,rock,rise,dip,reach,grasp,tr}=z
 const laugh=i*band(f,.51,.63,.717,.8),shrug=i*band(f,.13,.215,.32,.443)
 bone('torso',254,305,259,155,tr)
 let arms='',front=''
 for(let s of [-1,1]){
  const k=Math.PI/180, wave=d*(1+s*sin(u-.32))/2
  // Rotate around the elbows, including the sweep down to the prize.
  const sx=260+s*45, sy=213
  const lift=36+4*b-9*shrug-48*rise-53*wave+12*dip+3*d-28*r
  const sx2=sx+s*56*cos(k*lift), sy2=sy+56*sin(k*lift)
  const reachY=z.iy+7,reachX=z.ix+s*29
  const ex=mix(sx2,sx+s*(7+30*z.raised)+(reachX-sx)*.31,grasp)
  const ey=mix(sy2,sy+(reachY-sy)*.51+23*z.raised,grasp)
  const dx=s*(reachX-ex),dy=reachY-ey
  const arc=Math.atan2(dy,dx)
  const bend=mix(k*(-78+9*sin(a-.56)-20*laugh+87*dip+63*r+96*d-89*wave-3*rise),arc<0?arc+2*Math.PI:arc,grasp)
  const span=mix(52+4*shrug,Math.hypot(dx,dy),grasp)
  const wx=ex+s*span*cos(bend),wy=ey+span*sin(bend)
  const {arm,fore}=sleeve(s,sx,sy,ex,ey,wx,wy,29,color,dark,lit,U('rib'),'#512329',0,tr)
  const wrist=T(wx,wy)+R(s*(9*sin(a-1)-11*shrug-23*rise+31*d-59*wave)+r*9+grasp*s*61)+S(s,1)
  const id=s<0?'left':'right'
  bone('hand-'+id,0,0,30-18*grasp,-5,tr+wrist,'forearm-'+id)
  const digits=G(wrist,G(S(1-.7*grasp,1-.38*grasp),part(s<0?'palm-left':'palm-right',palm),1-band(grasp,.64,.78,1.1,1.2))+G('',part(s<0?'fist-left':'fist-right',fist),band(grasp,.5,.68,1.1,1.2)))
  if(s===1){
    arms+=arm
    if(z.p)front+=fore+digits
    else arms+=fore+digits
  }else front+=arm+fore+digits
 }
 return defs+G(tr,arms+tail(z,254,305,78,U('tailPaint'))+hoodie+cords(z)+head(z,laugh))+z.item+G(tr,front)
}
})
