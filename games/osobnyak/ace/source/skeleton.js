(function(global, make) {
  if(typeof module==='object' && module.exports) make(module, require)
  else {
    const m={exports:{}}
    make(m, key=>global.osobnyak[key.slice(2)])
    ;(global.osobnyak ||= {})['skeleton']=m.exports
  }
})(globalThis, function(module, require) {
'use strict'
// Ace. Skeleton in the coordinates of the original character sheet.
const {part,bone}=require('./layers')
const side=s=>s<0?'left':'right'
const mirror=run=>run?T(488,0)+S(-1,1):''
const {sin,cos,hypot,atan2,PI,min,max,sqrt}=Math,D=PI/180
const C='#21171b',E='#ffe8ce',B='#41232a',red='#693037'
const G=(t,s)=>'<g transform="'+t+'">'+s+'</g>'
const T=(x,y)=>'translate('+x+' '+y+') ',R=(a,x=0,y=0)=>'rotate('+a+' '+x+' '+y+') ',S=(x,y=x)=>'scale('+x+' '+y+') '
const P=(d,c=C,w=0,l=C)=>'<path d="'+d+'" fill="'+c+'" '+(w?'stroke="'+l+'" stroke-width="'+w+'"':'')+'/>'
const L=(d,w=1.2,c=C)=>P(d,'none',w,c)
const O=(x,y,r,k,c,w=0)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+k+'" fill="'+c+'" '+(w?'stroke="'+C+'" stroke-width="'+w+'"':'')+'/>'
const U=x=>'url(#ace'+x+')'
const grad=(id,a,b,c,x=.27,y=1)=>'<linearGradient id="ace'+id+'" x2="'+x+'" y2="'+y+'"><stop stop-color="#'+a+'"/><stop offset=".52" stop-color="#'+b+'"/><stop offset="1" stop-color="#'+c+'"/></linearGradient>'
const defs='<defs>'+grad('hair','fff3db','f7e1ca','cba78e',.37)+grad('sun','fff7df','feedce','e1bfa5')+grad('skin','ebaa7e','d39366','af684c',.19)+grad('cloth','954c48','75333b','4a232b',.7)+grad('arm','a25652','72333a','53262d',.6)+grad('leg','4e3e3a','392e2d','281e1e',.98,.31)+grad('shoe','ffeece','ecd4ba','c69d86')+'</defs>'
const mix=(x,y,t)=>x+(y-x)*t,cl=x=>max(0,min(1,x))
const ramp=(x,a,b)=>{let q=cl((x-a)/(b-a));return q*q*(3-2*q)}
const spade=P('M0 -15 C-4 -9 -16 -3 -16 4 C-16 12 -5 14 -1 7 Q-2 14 -6 16 L6 16 Q2 14 1 7 C6 14 16 12 16 4 C16 -3 4 -9 0 -15Z',E)
const back=P('M183 467 Q199 443 235 428 Q249 438 251 450 Q256 446 264 452 Q266 442 260 432 Q274 440 280 452 L292 447 Q308 457 312 463 Q298 458 292 468 Q302 467 305 471 L324 465 Q331 475 331 493 Q324 482 312 486 Q321 491 324 508 Q312 498 302 515 L293 521 L306 524 Q284 522 277 536 L258 521 Q227 519 213 531 Q190 529 160 546 Q162 530 173 510 Z',U('hair'),1.85)
 +P('M256 449 L266 452 L261 459 Q279 452 279 442 L280 452 L272 462 L292 448 L282 461 L274 464 Q294 467 306 479 L292 477 Q315 487 324 479 L316 486 Q323 496 324 507 Q313 500 301 514 L270 507 L245 475','#b58f79')
 +P('M179 516 L157 531 L172 501 L228 457 L210 505 Q197 537 161 545 Q181 529 179 516','#a78574')
 +P('M222 458 Q217 477 195 491 L186 530 L220 518 L210 531 L222 529 L218 540 L261 516 L273 540 Q280 522 305 524 L295 520 Q305 516 306 509 L284 487Z','#26191b')
 +L('M280 452 L273 460 M252 449 L248 459 M290 467 Q296 466 300 469 M289 472 Q306 469 321 478')
const jaw=P('M210 492 Q214 476 241 463 L267 463 Q276 472 281 478 L284 500 Q296 490 302 504 Q307 519 284 524 L277 523 Q261 537 237 542 L219 530 L211 516Z',U('skin'),2)
 +P('M215 490 L264 466 L267 476 Q253 471 237 484 L237 478 L219 501 L218 508 L215 512 L229 529 L237 541 L220 530 L211 514Z','#87503e')
 +P('M264 475 Q273 480 279 492 L278 506 L282 502 Q283 490 274 482Z','#864230')
 +P('M285 514 Q283 503 293 503 Q299 502 299 510 Q297 505 293 507 L289 510 Q297 510 290 516Z','#512724')
 +L('M284 510 Q291 498 298 505 M284 520 L279 523 M229 513 L232 514',1)
 +P('M264 502 Q262 507 258 510 C254 515 262 516 264 512 L263 517 L270 515 L266 512 C274 513 272 508 264 502')
 +P('M244 491 Q254 485 263 489 L241 498Z','#ab6146')
 +L('M243 508 L245 505 M248 507 L249 505 M251 507 L253 504 M220 516 L221 513',.82,'#a95542')
const forehead=P('M236 448 Q246 464 226 481 Q211 489 204 504 L210 502 L197 514 L209 510 L198 527 L199 494 Z')
 +P('M231 450 Q245 452 244 473 Q260 463 271 477 L278 490 L277 501 L283 496 L285 500 L289 498 L286 490 Q296 488 305 491 Q290 482 267 471 Q259 464 246 467Z',U('sun'))
 +L('M231 455 Q248 458 244 473 Q261 461 277 488 M277 488 Q279 494 277 501 L283 496 L285 500 M265 476 Q276 467 292 481 M280 485 L298 487',1.45)
const tuft=P('M218 463 Q203 471 195 464 Q176 459 178 455 Q181 436 196 418 Q169 430 141 471 Q148 492 173 499 L150 518 Q179 532 208 501 L218 479 Z',U('hair'),1.9)
 +P('M142 471 Q152 488 172 482 L163 488 L197 462 L179 458 L183 451 L177 454 Q179 463 186 462 L198 463 L168 498 Q149 492 142 471','#b29180')
 +P('M146 470 L171 441 L156 466 L168 458 L151 479Z','#fff2da')
 +L('M177 455 Q186 446 190 430 M162 457 Q171 439 180 434 M159 487 L173 496',.85,'#866252')
const locks=P('M249 463 Q242 453 235 448 Q223 451 204 475 Q172 512 143 511 Q139 502 148 492 Q119 506 125 541 Q143 521 168 523 Q188 523 204 505 L228 477Z',U('hair'),1.82)
 +P('M127 535 Q143 520 161 517 L145 524 L169 517 L160 522 Q211 527 236 466 Q217 493 187 506 Q190 502 195 495 L162 511 L171 504 L145 512 Q144 504 145 499 Q137 504 141 515 Q136 517 127 535','#bb9781')
 +P('M141 501 Q128 512 126 532 L135 515 L132 525 L142 513Z','#fff8e4')
 +L('M143 511 L157 512 M164 513 Q184 502 191 497 M162 523 L179 514',1.05)
const bang=P('M251 448 L235 428 Q214 443 198 453 L180 459 Q202 464 217 454 Q191 493 186 511 Q179 545 202 561 Q196 539 215 525 L205 530 Q209 509 228 474 L235 453 Q245 459 244 472 Q256 460 251 448Z',U('sun'))
 +P('M252 449 Q254 461 244 472 Q245 459 235 453 L228 474 Q209 509 205 530 L215 525 Q196 539 202 561 Q179 545 186 511 Q191 493 217 454','none',1.8)
 +P('M235 453 Q218 473 204 508 L208 496 Q193 522 201 555 Q197 540 215 525 L205 530 Q213 505 228 474Z','#c6a489')
 +P('M197 498 Q212 465 229 450 L210 476 L216 471 L192 518Z','#fff8e7')
 +L('M180 459 Q199 465 217 454 M234 447 Q243 446 249 460 M208 478 L199 495 M193 518 Q189 532 195 546 M209 460 L224 452',.8,'#895f50')
function face(z,swish,wink,brow,crest){
 let smile=z.happy, open=1-max(z.blink,wink,.65*smile),other=1-max(z.blink,.46*smile)
 let look=z.name==='right'?-.92+.14*sin(2*z.u):z.look
 let eyes=part('brows',G(T(0,-brow*3.5)+R(-3*brow,237,490),P('M231 487 L236 490 Q243 486 256 476 Q250 474 231 487 M216 498 L224 499 L229 504 L216 502')))
 +G(T(0,3*z.reach),part('eye-right',G(T(0,498)+S(1,max(.02,open))+T(0,-498),P('M241 501 Q253 501 267 487 Q263 502 241 501Z',E)+O(254+3*look,496-1.6*look,3.4,3.4,C))
 +P('M240 501 Q249 '+(491-3*smile)+' 262 489 L271 485 L265 491 Q251 '+(496-3*smile)+' 240 501')+L('M241 501 Q253 '+(495-6*wink)+' 267 488',1.45+wink))
 +part('eye-left',G(T(0,509)+S(1,max(.02,other))+T(0,-509),P('M215 511 Q221 513 228 505 Q224 513 217 514Z',E)+O(221+1.6*look,509,2.1,2.7,C))
 +P('M215 510 Q219 504 229 505 L227 507 Q220 506 215 513Z')))
 let mouth=G(R(-22,238,518),P('M226 516 Q229 519 236 517 Q246 518 255 515 Q240 '+(525+19*smile)+' 226 516',C,.75)+P('M231 518 L251 517 L247 '+(518+2*smile)+' L245 '+(521+2*smile)+' L243 '+(519+2*smile)+' L234 '+(520+smile)+'Z',E)+ (smile>.15?O(239,520+6*smile,5*smile,2*smile,'#d96965'):'')+L('M226 516 L225 514 M253 514 L255 516',1.2))
 return part('hair-back',G(R(swish*.28,252,472),back))+part('face',jaw)+eyes+part('mouth',mouth)
 +part('hair-temple',forehead)+part('hair-tuft',G(R(crest,214,465),tuft))
 +part('hair-locks',G(R(swish,225,467),locks))+part('hair-bangs',G(R(-.38*swish,232,452),bang))
}
function jacket(){
 return part('neck',P('M247 522 L276 512 L270 559 L238 581Z',U('skin'),2.1)
 +P('M247 528 L276 512 L272 530 L248 549 L258 530','#64362b'))
 +part('collar',P('M247 544 L249 560 L224 601 L223 566 L226 553Z',B,2)
 +P('M225 564 L229 557 L242 553 L230 583 L218 578Z',red,1.3)
 +P('M245 550 L229 556 L230 559 L245 554Z',E))
 +part('shirt',P('M191 629 L218 582 L246 560 L257 568 L246 635 L220 638 L192 634Z',U('shoe'),1.8)
 +P('M198 636 L205 615 L221 620 L240 621 L234 636Z','#efdbc1',1.2)
 +P('M201 611 L231 595 L222 605 L238 598 L224 609 L214 618Z','#fff2dc')
 +P('M230 590 L248 562 L254 567 L247 634 L217 636 L229 620 L203 612 L225 616 L212 613 L227 609Z','#9c7d68')
 +L('M204 616 Q219 622 234 620 M217 623 L216 633 M223 622 L223 630 M231 570 Q238 569 246 572',.95,'#774e41'))
 +part('jacket-left',P('M195 637 L183 629 L215 577 L239 563 L244 555 L232 583 L205 608 L195 637Z',U('cloth'),1.9)
 +P('M230 574 L198 620 L213 608 L205 609 L196 628 L193 625 L207 600 L201 608Z',B))
 +part('jacket-right',P('M230 635 L228 617 L229 597 L251 557 L251 551 Q270 542 288 543 L286 557 L311 578 L305 611 L275 627 L258 634Z',U('cloth'),2.1)
 +P('M251 551 Q268 543 288 543 L286 557 Q263 558 251 565Z',B,1.4)
 +P('M251 556 Q268 549 286 548 L286 552 Q267 553 252 560Z',E)
 +P('M285 557 L296 567 L275 628 L260 633 L258 624 L244 613 L277 622 L261 613 L274 597 L267 567 L266 591 L259 577 L260 591 L245 612 L243 624 L230 619 L230 634 L263 633Z','#40202a')
 +P('M229 620 L239 619 L250 632 L230 635Z',red,1.3)
 +P('M242 620 L258 624 L259 633 L246 632Z',B,1.25)
 +L('M250 566 Q261 559 285 556 M230 600 L235 597 M244 591 L234 608 M263 573 L263 581 M229 618 L244 621 L241 613 L254 620',1.05)
 +P('M276 561 Q262 565 252 574 L267 570 L256 574Z','#bb6960'))
 +part('buttons',[[250,576],[240,597],[235,627]].map(([x,y])=>O(x,y,3.8,4.2,'#d79865',1)+O(x-1,y-.8,2.38,2.55,E)).join(''))
}
// Sneakers point away from the hips. The ankle is their rotation centre.
const boot=P('M-28 1 L-14 -14 L4 -15 Q19 -14 24 -5 L32 -2 Q40 -2 41 18 L14 20 L-11 13 L-14 17 L-28 16Z',U('shoe'),2.25)
 +P('M-29 -3 Q-19 -18 -3 -17 Q13 -18 22 -6 L25 -3 Q7 -3 1 11 L-15 6 L-18 10 L-28 8Z','#322425',1.45)
 +P('M-20 1 L-15 -12 L-5 -14 L-11 -7 L-4 -1 L-8 7 L-15 4Z','#5a4741')
 +P('M6 4 Q16 -5 27 -3 L33 -1 Q38 1 39 12 L21 10Z',E)
 +L('M7 5 Q15 -5 34 -2 M-28 8 L-17 10 L-14 6 L0 11 M-20 11 L-17 13',1.05)
 +P('M-28 14 L-14 13 L-12 10 Q13 20 18 17 L33 13 L41 13 L41 18 L15 21 L-11 14 L-14 18 L-28 17Z')
 +L('M-1 -10 Q6 -13 14 -9 M-3 -5 Q6 -10 14 -6 M0 -2 Q7 -6 15 -4',2.5,E)
const itemHand=P('M-12 -4 Q-16 7 -12 12 L-7 18 Q2 24 11 15 Q14 11 10 5 L13 1 L12 -8Z',U('skin'),1.75)
 +P('M-10 2 L7 3 Q11 9 2 9 L-5 9 M1 9 Q7 16 11 7',U('skin'),1.5)
 +L('M2 19 L-1 15 M7 17 L4 14',1)
const pointHand=P('M-12 -4 L-10 11 Q-9 16 -5 14 L-6 28 C-6 36 2 35 3 28 L5 16 Q15 14 13 9 L11 -4Z',U('skin'),1.75)
 +P('M-10 2 Q-6 4 2 3 Q8 3 6 8 Q3 10 -3 9 L-7 12 M-3 9 Q-2 17 6 15 L10 12',U('skin'),1.35)
 +L('M1 14 L4 11 M8 13 L10 9',1)
const cuff=P('M-23 -20 Q2 -25 22 -18 L16 2 Q4 8 -16 3Z',B,1.6)
 +P('M-19 -10 Q0 -15 20 -9 L18 -5 Q1 -10 -18 -6Z',E)
 +L('M-16 2 Q0 -3 16 2',1.2)
const tuckedHand=P('M-12 -4 Q-4 -21 10 -11 L12 1 Q15 12 2 10 L-10 8Z',U('skin'),1.6)+L('M-6 7 L-6 5 M-1 9 L0 6 M5 9 L6 6',1.05)
function limb(s,shoulder,wrist,open,point,lean,run,gesture){
 let [x,y]=shoulder,[wx,wy]=wrist,dx=wx-x,dy=wy-y,dist=hypot(dx,dy)||.1
 const along=min(.85,.5+490/(dist*dist)),bend=53**2-(dist*along)**2-106
 const offset=(run?1:s)*sqrt(106+.5*(bend+hypot(bend,220)))/dist
 let ex=x+along*dx+offset*dy,ey=y+along*dy-offset*dx
 let a=hypot(ex-x,ey-y),b=hypot(wx-ex,wy-ey),aa=atan2(ey-y,ex-x)/D-90,bb=atan2(wy-ey,wx-ex)/D-90
 const id=side(s),transform=mirror(run)
 bone('arm-'+id,x,y,ex,ey,transform,'shoulder-'+id)
 bone('forearm-'+id,ex,ey,wx,wy,transform,'arm-'+id)
 bone('hand-'+id,0,0,0,max(8,open*(point?32:19)),transform+T(wx,wy)+R(bb+gesture),'forearm-'+id)
 let upper=G(T(x,y)+R(aa)+S(s,Math.max(.84,a/52)),part('sleeve-'+id,P('M-18 3 Q-12 -18 5 -19 L21 -9 L25 7 L26 30 L22 57 L7 71 L-22 60 L-16 38 L-25 16Z',U('arm'),2)
 +P('M-19 6 L-14 30 L-23 23 L-17 37 L-20 48 L-2 45 L10 54 L24 31 L22 57 L7 71 L-22 60 L-16 38 L-25 16Z',B)
 +P('M-12 -9 L5 -17 L19 -8 L21 -1 L8 -11 L-10 -6Z','#b86b5f')
 +P('M-20 20 L-8 34 L-15 32 L-4 49 L-17 42Z')
 +L('M20 5 L24 28 M-22 14 L-14 24 M15 -9 L9 -12',.95))
 +(s>0?part('spade',G(T(3,14)+R(-atan2(x-ex,ey-y)/D*.72+lean*.2)+S(1.02),spade)):''))
 let fore=part('forearm-'+id,G(T(ex,ey)+R(bb)+S(s,b/54),P('M-23 -5 L-3 -19 L23 -12 L26 6 L20 13 L24 23 L19 41 L-17 45 L-23 30 L-19 20 L-27 11Z',U('arm'),1.9)
 +P('M-26 11 L-14 6 L-16 12 L0 19 L-16 16 L-15 21 L8 32 L-8 24 L16 28 L21 15 L24 23 L19 41 L-17 44 L-23 30 L-19 20Z',B)
 +P('M-14 -4 L13 -9 L7 -6 L19 6 L4 0 L-5 5Z','#a14e4d')
 +L('M22 5 L18 16 L6 24 M18 14 L20 20 M-16 26 L-10 32 M-22 -4 L-17 0',1.05)))
 let hand=G(T(wx,wy)+R(bb)+S(s,1),G(R(gesture*s),
   (open>.002?part((point?'pointing-hand-':'hand-')+id,G(S(.82+.18*open,.47+.53*open),point?pointHand:itemHand)):part('pocket-hand-'+id,tuckedHand)))+part('cuff-'+id,cuff))
 return {upper,fore,hand}
}
function leg(s,hip,foot,knee,run){
 const [x,y]=hip,[a,b,ang]=foot,[kx,ky]=knee
 const id=side(s),transform=mirror(run)
 bone('thigh-'+id,x,y,kx,ky,transform,'hip-'+id)
 bone('shin-'+id,kx,ky,a,b,transform,'thigh-'+id)
 bone('boot-'+id,0,0,33,10,transform+T(a,b)+R(ang)+S(run?-1:s,1),'shin-'+id)
 const to=(x,y)=>[x.toFixed(2),y.toFixed(2)].join(' ')+' '
 const H=(dx,dy=0)=>to(x+dx*s,y+dy),K=(dx,dy=0)=>to(kx+dx*s,ky+dy),A=(dx,dy=0)=>to(a+dx*s,b+dy)
 const shoe=G(T(a,b)+R(ang)+S(run?-1:s,1),boot)
 // The knee is covered by both pieces. Only the outside seams are inked.
 const top='M'+K(-21,2)+H(-21,23)+H(-20,-8)+H(17,-10)+K(22,-12)+K(27,2)
 const thigh=P(top+'C'+K(25,33)+K(-18,34)+K(-21,2)+'Z',U('leg'))+L(top,2)
 +P('M'+H(-20,-6)+K(-20,2)+'Q'+K(-18,16)+K(-7,18)+K(-14,8)+H(0,0)+'Z','#231b1c')
 +L('M'+H(-4,1)+'Q'+K(-8,-9)+K(8,3)+'M'+H(9,-3)+H(15,9)+K(21,-11),1.1,'#23191a')
 const hem='M'+K(22,-12)+K(32,7)+K(24,16)+A(32,-37)+A(31,-22)+A(36,-12)+A(24,-1)+'Q'+A(8,-13)+A(-6,-5)+'L'+A(-24,10)+A(-34,4)+A(-33,-9)+K(-18,20)+K(-21,1)
 const shin=P(hem+'C'+K(-20,-26)+K(10,-27)+K(22,-12)+'Z',U('leg'))+L(hem,2)
 +P('M'+K(-20,2)+K(-7,21)+A(-26,-13)+A(-30,-18)+A(-33,-8)+A(-33,4)+A(-24,9)+A(-6,-6)+A(11,-8)+A(-5,-19)+A(-21,-10)+A(-9,-32)+K(-14,8)+'Z','#231b1c')
 +P('M'+K(4,-16)+K(22,-12)+K(32,7)+K(24,16)+A(31,-37)+K(9,12)+K(-5,-17)+K(13,-6)+'Z','#241b1b')
 +P('M'+A(-27,-15)+A(3,-37)+A(28,-29)+A(16,-29)+A(30,-16)+A(3,-24)+'Z M'+K(-6,-17)+K(19,5)+K(18,11)+'Z','#544341')
 +P('M'+A(-31,-8)+A(-9,-18)+A(11,-17)+A(30,-10)+A(24,-1)+'Q'+A(6,-14)+A(-6,-5)+'L'+A(-24,9)+A(-20,1)+A(0,-12)+A(-12,-12)+'Z','#302224')
 +L('M'+A(-29,-4)+A(0,-23)+A(21,-13),1.1,'#23191a')
 const sock=L('M'+K(0,0)+A(0,0),24,'#241a1e')+L('M'+K(0,0)+A(0,0),20,'#412f30')
 return part('sock-'+id,sock)+part('boot-'+id,shoe)+part('thigh-'+id,thigh)+part('pants-'+id,shin)
}
module.exports=function ace(z){
 const {name,f,u,dip,height,rise,air,reach,grasp,raised,wow,hop,rock,look}=z
 const idle=name==='idle',run=name==='right',dance=name==='dance',pick=name==='pickup',jump=name==='jump'
 const band=(a,b,c,d)=>ramp(f,a,b)-ramp(f,c,d)
 // The chin leads the flick. The lock over his forehead settles last.
 const nod=idle?band(.107,.181,.212,.308):0,flick=idle?band(.43,.553,.665,.8):0
 const wind=idle?band(.341,.426,.442,.523):0
 const punch=idle?band(.507,.565,.584,.656):0
 const wink=idle?band(.54,.569,.609,.657):dance?band(.674,.704,.742,.783):0
 const tip=idle?band(.222,.303,.32,.38)+.58*band(.776,.823,.835,.907):0
 const tick=dance?band(.056,.16,.209,.355)-band(.54,.639,.715,.86):0
 const peer=pick?band(.481,.557,.595,.69):0,notice=pick?band(.008,.1,.132,.229):0
 const recover=jump?band(.762,.854,.881,.976):0
 const sw=sin(3*u),sweep=sin(u),step=sin(2*u),beat=sin(4*u),squash=dip+reach
 const stride=2*u-.05*sin(4*u),spring=cos(2*stride)
 let x=220,y=635,lean=0,nodHead=0,hair=-3*sw,torsoScale=1
 if(idle){
   x+=8*sweep+13*flick-8*wind
   y+=3.6*sw+7*nod+8*wind-5*punch+3.5*tip
   lean=3*step-9*flick+6*wind+2*nod
   nodHead=3*sin(3*u-.53)-15*nod+5*look+14*flick-8*wind+5*punch
   hair=5*cos(3*u-.74)-10*nod+6*wind-13*punch+6*band(.611,.664,.674,.744)
   torsoScale=1+.016*cos(2*u)-.036*wind
 }else if(run){
   x=254+3*sin(2*stride)+3*sin(stride)
   y+=7-8*spring+2*sin(2*stride-.34)
   lean=-32+4*sin(2*stride-.33)+3*step
   nodHead=31-3*sin(2*stride-1.08)+2.2*step
   hair=8+6*cos(2*stride-1)-3*step
   torsoScale=1+.025*cos(2*stride-.75)
 }else if(jump){
   x+=12*dip+16*height-7*recover
   y+=43*dip+2*step-8*recover
   lean=10*dip-19*height+height*8*sin(2*air*PI)-5*recover
   nodHead=-17*dip+19*rise+3*sw+9*recover
   hair=8*dip-13*sin(2*air*PI)-9*recover
   torsoScale=1-.076*dip+.03*height
 }else if(pick){
   x+=16*reach+14*raised-11*notice+9*peer
   y+=65*reach+3.5*step-6*peer+6*notice
   lean=13*reach-5*raised-5*notice+6*peer
   nodHead=-19*grasp-15*reach+14*wow-10*notice-7*peer
   hair=11*reach-8*raised+5*sw+11*peer
   torsoScale=1-.16*reach
 }else if(dance){
   x+=18+30*sweep-5*step
   y+=16-23*hop+6*beat-5*tick
   lean=-12-9*sweep+6*sin(4*u-.3)+11*tick
   nodHead=10+12*sin(u-.58)-8*sin(4*u-.51)-12*tick
   hair=9*cos(4*u-.94)+7*sin(u-.5)+5*tick
   torsoScale=1-.04*cos(4*u-.63)
 }
 const crest=hair*.5+3*sin((run||dance?4:3)*u-1.68)-6*punch+5*recover
 const q=lean*D
 const joint=(a,b)=>[x+(a-220)*cos(q)-(b-635)*torsoScale*sin(q),y+(a-220)*sin(q)+(b-635)*torsoScale*cos(q)]
 const torso=G(T(x,y)+R(lean)+S(1,torsoScale)+T(-220,-635),jacket())
 const [nx,ny]=joint(256,531),headTransform=T(nx,ny)+R(lean+nodHead)+T(-256,-531)
 const grin=idle?.46*nod+.72*punch+.26*flick:run?.28+.12*step:0
 const expression={...z,happy:1-(1-z.happy)*(1-grin),look:look-.62*nod+.46*peer}
 const head=G(headTransform,face(expression,hair,wink,nod+flick+rise+wow+notice,crest))
 const transform=mirror(run),crown=transform+headTransform
 bone('torso',x,y,nx,ny,transform,'')
 bone('head',256,531,245,457,crown,'torso')
 bone('hair-back',252,472,318,482,crown+R(hair*.28,252,472),'head')
 bone('hair-tuft',214,465,154,471,crown+R(crest,214,465),'head')
 bone('hair-locks',225,467,137,522,crown+R(hair,225,467),'head')
 bone('hair-bangs',232,452,193,538,crown+R(-.38*hair,232,452),'head')
 function pants(s){
   const stance=pick?band(.025,.205,.795,.975):0
   let hip=[x+s*(run?10:17),y],fx=s<0?185:303+40*stance,fy=778,ang=0,kick=0
   if(s>0){fy-=11*sin(PI*stance)+8*tip;ang-=17*tip}
   if(run){
     const phase=stride+(s===1?PI:0),foot=max(0,-sin(phase))
     fx=261-60*cos(phase)+17*foot**2;fy-=45*foot**2;ang=foot*(-19+18*cos(phase))
   }else if(jump){
     fx+=height*(s*26-14*sin(2*PI*air));fy-=height*(37+s*(13+10*sin(air*2*PI)));ang=s*height*(18-10*sin(air*2*PI))
   }else if(dance){
     kick=max(0,-s*sin(u-.14))**2*(.68+.32*hop)
     fx+=s*29*kick;fy-=49*kick;ang=-s*21*kick
   }
   let knee=[mix(hip[0],fx,.57)+s*(8+20*dip+12*reach+7*height+kick*8),mix(y,fy,.53)-7*squash]
   bone('hip-'+side(s),x,y,hip[0],hip[1],transform,'torso')
   if(run)knee=[mix(hip[0],fx,.5)-15-20*max(0,s*sin(stride)),mix(y,fy,.50)-5]
   return leg(s,hip,[fx,fy,ang],knee,run)
 }
 const body=P('M'+[x-(run?22:30),y-8]+(run?' q20 -5 43 0 l0 12 -16 19 -20 -6 Z':' q25 -7 61 -2 l4 19 -21 20 -29 -3 -12 -15 Z'),'#302525',1.8)
 const legs=part('pelvis',body)+pants(-1)+pants(1)
 function sleeve(s){
   const shoulder=s<0?joint(225,581):joint(287,581)
   bone('shoulder-'+side(s),nx,ny,shoulder[0],shoulder[1],transform,'torso')
   let wrist=s<0?joint(190,646):joint(258,648),open=0,point=false,gesture=0
   if(idle&&s>0){
     // Lift the wrist on an arc so the elbow never crosses the shoulder.
     const [sx,sy]=shoulder
     const start=atan2(wrist[1]-sy,wrist[0]-sx)
     const angle=mix(start,(-31+6*sin(6*u)+lean-12*punch)*D,flick)
     const radius=mix(hypot(wrist[0]-sx,wrist[1]-sy),85+3*sw+6*punch,flick)
     wrist=[sx+radius*cos(angle),sy+radius*sin(angle)]
     gesture=12*flick-23*punch+8*wind
     open=flick;point=true
   }else if(run){
     let a=-s*cos(stride-.19)
     gesture=9*sin(stride-.71)*s
     wrist=[shoulder[0]+(s<0?57:71)*a-16,shoulder[1]+53+15*a-22*a*a]
     open=1
   }else if(jump){
     const w=band(.02,.17,.725,.949),lift=band(.182-.028*s,.383-.046*s,.49+.046*s,.724+.023*s)
     const angle=(37-(s>0?87:61)*lift-16*dip+8*recover)*D
     const span=82+9*lift
     wrist=[mix(wrist[0],shoulder[0]+s*span*cos(angle),w),mix(wrist[1],shoulder[1]+span*sin(angle),w)]
     gesture=s*(12*lift-8*dip)
     open=w
   }else if(pick){
     if(s>0){
       wrist=[mix(wrist[0],z.ix+32,grasp),mix(wrist[1],z.iy-7,grasp)];open=grasp
     }else{
       wrist=[mix(wrist[0],z.ix-32,grasp),mix(wrist[1],z.iy-7,grasp)];open=grasp
     }
   }else if(dance){
     const accent=s*tick
     const angle=(5-(s>0?61:42)*accent+10*s*sin(2*u-.94)+10*beat)*D
     const radius=83+6*hop+3*accent
     wrist=[shoulder[0]+s*radius*cos(angle),shoulder[1]+radius*sin(angle)]
     gesture=11*s*cos(4*u-.65)-15*tick
     open=1;point=true
   }
   return limb(s,shoulder,wrist,open,point,lean,run,gesture)
 }
 const a=sleeve(-1),b=sleeve(1)
 // The far arm only comes across the jacket to hold the star.
 const back=a.upper+(pick?'':a.fore+a.hand)
 const front=(pick?a.fore+a.hand:'')+b.upper+b.fore+b.hand
 const layers=back+legs+torso+front+head+z.item
 return defs+(run?G(transform,layers):layers)
}
})
