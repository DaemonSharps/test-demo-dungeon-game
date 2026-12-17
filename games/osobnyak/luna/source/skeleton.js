(function(global, make) {
  if(typeof module==='object' && module.exports) make(module, require)
  else {
    const m={exports:{}}
    make(m, key=>global.osobnyak[key.slice(2)])
    ;(global.osobnyak ||= {})['skeleton']=m.exports
  }
})(globalThis, function(module, require) {
'use strict'
// Velvet moth. All anchors are measured on the character sheet.
const {part,bone}=require('./layers')
const {sin,cos,PI,atan2,hypot,min,max}=Math
const rad=PI/180, ink='#251918', fur='#e9cfb8', cream='#ffead3'
const p=(d,c,w=0,s=ink,opacity=1)=>'<path d="'+d+'" fill="'+(c||'none')+'"'+(w?' stroke="'+s+'" stroke-width="'+w+'"':'')+(opacity!==1?' opacity="'+opacity+'"':'')+'/>'
const l=(d,w=1.3,s=ink,a)=>p(d,null,w,s,a)
const g=(x,s,o=1)=>'<g transform="'+x+'" opacity="'+o+'">'+s+'</g>'
const tr=(x,y)=>' translate('+x+' '+y+') '
const rot=(a,x=0,y=0)=>' rotate('+a+' '+x+' '+y+') '
const sc=(x,y=x)=>' scale('+x+' '+y+') '
const around=(x,y,z)=>tr(x,y)+z+tr(-x,-y)
const oval=(x,y,r,s,c,w=0,k=ink)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+r+'" ry="'+s+'" fill="'+c+'" stroke="'+k+'" stroke-width="'+w+'"/>'
const mix=(x,y,k)=>x+(y-x)*k
function ease(t,a,b){let w=max(0,min(1,(t-a)/(b-a)));return w*w*(3-2*w)}
function gradient(id,col,h=.25){
 const v=col.split(' ')
 return '<linearGradient id="luna'+id+'" x2="'+h+'" y2="1">'+v.map((c,i)=>'<stop offset="'+i/(v.length-1)+'" stop-color="#'+c+'"/>').join('')+'</linearGradient>'
}
const color=x=>'url(#luna'+x+')'
const defs='<defs>'+
 gradient('head','f7e0ca e8cdb5 edd5bd d8b398',.5)+gradient('wings','ceb29b f3d9c0 e6c7ad f2d5b9',.39)+gradient('body','a58976 f0d5b9 e5c6a9',.2)+
 gradient('eye','493430 61433a 402e2c',.4)+gradient('bow','973d46 74323a 54232a')+gradient('shadow','2c201f 523c32 624b43')+
 gradient('skirt','43322f 74584c 9c7d6a')+gradient('plume','21191b 4e3b35 342423',.1)+gradient('paws','976d59 ddbb9e f3d7bd ddbca2')+'</defs>'
// Both feathery feelers share the same branching anatomy.
function plume(){
 const vanes=[
 [520,441,480,446,12],[537,441,500,435,11],[557,446,529,426,12],[573,455,558,429,11],[589,468,585,441,10],[600,481,603,454,9],[609,498,613,474,7],
 [510,442,476,465,-10],[524,440,487,463,-11],[542,441,506,466,-12],[561,448,523,472,-13],[575,457,539,476,-13],[587,467,559,483,-12],[598,480,580,492,-10],[609,498,596,502,-7]
 ]
 let q=p('M491 449 Q562 408 612 499 Q545 428 491 449Z',color('plume'),1.1)
  +p('M469 465 C474 448 501 439 521 438 Q494 448 469 465Z',color('plume'),1.4)
 for(let [x,y,a,b,w] of vanes){
   let d=hypot(a-x,b-y),angle=atan2(b-y,a-x)/rad
   q+=g(tr(x,y)+rot(angle),p('M-3 -1 Q'+(.4*d)+' '+(w*1.56)+' '+d+' 0 Q'+(.52*d)+' '+(-.69*w)+' -3 1Z',color('plume'),1.25)
      +p('M1 0 Q'+(.52*d)+' '+(.68*w)+' '+(.88*d)+' 0 Q'+(.5*d)+' '+(.31*w)+' 1 0','#907266',0,ink,.5))
 }
 return q+p('M614 520 C603 452 522 413 469 465 C513 427 599 445 618 520 Q617 524 614 520Z',ink,1)
  +l('M487 451 C540 419 604 468 611 500',.9,'#836454',.8)
}
const feather=plume()
const mask=p('M527 576 Q528 564 540 551 Q570 513 609 514 Q659 513 680 571 L677 559 Q692 587 687 605 L684 597 Q684 617 674 622 L677 612 Q670 626 655 627 L657 625 Q621 626 583 615 Q544 604 537 592 L536 596 Q527 585 533 570 L529 580 L531 569Z',color('head'),2.45)
 +p('M533 568 Q553 524 602 516 Q565 527 550 552 L553 543 L539 564 L546 549Z','#fff2dd')
 +p('M537 582 Q548 601 585 610 Q635 621 661 620 Q675 617 679 605 Q676 632 638 625 Q587 621 551 604 Q538 598 537 582','#b8917a',0,ink,.72)
 +l('M535 576 Q532 589 550 599 M541 588 L546 595 M550 597 Q563 608 593 614 M676 575 L680 586 M678 602 L675 611 M685 588 L689 599 M670 619 L664 625 M531 566 L524 576 M553 539 L562 533 M626 517 L638 519',1.06,'#5d4035')
 +l('M534 572 L539 561 M538 571 L541 564 M676 612 L674 616 M550 599 L554 602 M549 594 L553 598 M579 606 L582 608 M676 589 L677 592 M663 544 L665 549',.74,'#985f4d')
function eye(x,y,r,flip,open,look,happy){
 // Pale, sewn eyelash loops in each of the dark markings.
 const k=open, s=1.6
 let pupil=g(tr(2.4*look,-happy),l('M-13 0 Q0 '+(9-22*k-17*happy)+' 13 0 Q0 '+(9+15*k-17*happy)+' -13 0',s,cream))
 let lashes=''
 for(let i=-2;i<=2;i++){
   let f=i/2,xx=f*11.6,w=1-(f*.89)**2,yy=w*(4.5-11*k-8.5*happy)
   let h=1-2*max(k,happy)
   lashes+=l('M'+(xx+look*2.4)+' '+(yy-happy)+' l'+(f*3.1)+' '+(h*(i%2?5:6.5)),1.28,cream)
 }
 return g(tr(x,y)+rot(r)+sc(flip,1),p('M-18 2 C-19 -14 -6 -21 0 -43 C8 -19 20 -13 20 3 C20 15 13 21 3 21 C-13 21 -19 14 -18 2Z',color('eye'),.9,'#49302a')
 +l('M-14 3 Q-15 13 -6 16 M4 -29 L11 -17 M-12 -7 L-8 -15',.65,'#8e695b',.7)
 +pupil+lashes+
 g(tr(look*2.4,0),oval(2,-2,2.1,2.7,'#ffefd8'),k*.85))
}
function head(z,m){
 const {f,name,blink,look,happy}=z
 const wink=name==='idle'?ease(f,.19,.28)-ease(f,.71,.83):name==='right'?1:.27+z.reach*.73
 const awake=(1-blink)*(1-happy),twist=m.yaw
 const width=1-(name==='right' ? .144 : 0)-z.reach*.14
 const face=g(tr(twist,0),part('eye-left',eye(580,574,42,1,awake*(1-wink*.87),look,happy))+part('eye-right',eye(650,597,5,1,awake*wink,look,happy))
   +part('stitches',l('M636 519 Q631 534 627 549 M630 522 L640 525 M628 528 L637 531 M627 535 L635 538 M624 542 L633 545',1.46)
   +l('M599 601 L595 605 M605 601 L602 606 M611 602 L609 606',1,'#ae7167',.56)))
 const blush=g(tr(twist,0),oval(574,599,8,2.4,'#ce705c')+oval(636,616,7.5,2.4,'#ce705c'),.08+.39*happy)
 const left=around(616,520,rot(m.al)+sc(1,m.ps))
 const right=tr(638,525)+rot(6+m.ar)+sc(-width,m.ps)+tr(-616,-520)
 const headTransform=tr(m.hx,m.hy)+rot(m.head,603,613)
 const world=m.body+headTransform
 bone('head',603,613,620,520,world,'torso')
 // Each antenna bends along a single arc. The two guide segments follow the
 // same rotation, foreshortening and mirror transform as the feather.
 for(const [side,t] of [['left',left],['right',right]]){
    bone('antenna-'+side,616,520,560,450,world+t,'head')
    bone('tip-'+side,560,450,471,462,world+t,'antenna-'+side)
 }
 return g(headTransform,part('face',mask)+part('blush',blush)+face+
   part('antenna-left',g(left,feather))+part('antenna-right',g(right,feather)))
}
const spot=(x,y,j,k=1)=>g(tr(x,y)+rot(j)+sc(k),p('M-8 -3 Q-7 -24 2 -19 Q13 -16 8 6 Q4 25 -4 19 Q-11 13 -8 -3Z','#8a6c5e')
  +l('M-5 -3 L-5 -9 M-2 14 L-2 8 M5 1 L6 -6',.72,'#59423c',.75))
// The upper wings are pinned below the collar. The darker hindwing
// fringe opens a little later and peeks through from under the skirt.
const wing=p('M575 640 Q560 646 536 665 Q478 705 473 728 Q470 746 490 740 Q484 752 497 759 Q515 770 546 733 Q582 695 594 659Z',color('wings'),2.3)
 +p('M578 647 Q566 653 548 669 Q540 677 529 681 Q496 702 481 716 Q505 685 564 650Z','#ffeed7',0,ink,.43)
 +p('M577 645 Q581 679 558 700 L562 699 Q550 717 539 720 L545 720 Q532 738 523 741 L529 741 L509 756 Q553 738 586 672Z','#cfae92')
 +p('M473 728 L476 732 L481 728 L479 734 L484 730 L483 734 L490 728 L488 733 L495 727 L489 741 Q467 749 473 728 M489 744 L493 750 L495 745 L495 753 L501 750 L499 755 L506 752 L506 755 L513 748 L512 752 L521 745 L518 750 L533 739 L531 743 L545 729 L542 737 Q515 769 497 760 Q487 755 489 744',ink)
 +l('M478 716 L474 725 M479 724 L483 718 M482 728 L484 725 M492 741 L498 733 M496 743 L499 739 M514 744 L518 739 M527 735 L531 730 M502 750 L505 745 M521 742 L524 738 M534 735 L538 729 M529 685 L532 681 M503 702 L507 697',.9,'#946d56')
 +l('M475 733 L477 728 M481 736 L484 730 M493 753 L497 745 M501 756 L505 751 M507 756 L513 750 M519 750 L524 745 M486 708 L493 700 M528 691 L533 685',1,'#402724')
 +spot(526,702,38)
function wings(m){
 const left=around(572,652,rot(m.wl)+sc(m.wls,1))
 const right=tr(648,652)+rot(m.wr)+sc(-m.wrs,1)+tr(-572,-652)
 bone('wing-left',572,652,491,740,m.body+left,'torso')
 bone('wing-right',572,652,491,740,m.body+right,'torso')
 return part('wing-left',g(left,wing))+part('wing-right',g(right,wing+spot(501,709,37,.79)))
}
let underskirt=p('M516 738 Q528 726 596 718 Q657 709 690 733 Q683 769 667 770 Q657 772 653 761 Q651 773 634 771 Q622 774 610 766 Q600 773 577 768 Q555 784 549 759 Q533 778 516 738Z',color('shadow'),2.1)
for(let x=534;x<674;x+=4)underskirt+=l('M'+x+' '+(742+(x%5))+' l'+(-1+.086*(x-595))+' '+(14+x%6),.82,'#a28770',.63)
const skirt=p('M553 678 L650 677 Q654 711 678 741 L654 745 L651 742 L651 747 L614 751 L611 744 L575 752 L554 748 L553 745 L543 747 L529 742 Q546 711 553 678Z',color('skirt'),2)
 +p('M556 692 Q546 732 536 742 Q547 728 562 727 Q576 729 586 721 Q596 730 609 727 Q618 726 626 722 Q630 726 644 722 L671 737 Q640 711 640 677 L561 683','#3f2a28')
 +l('M555 748 L569 718 M578 752 L583 717 M611 744 L605 713 M619 750 L616 719 M638 746 L627 713 M651 742 L638 716 M664 743 L645 715',1.25)
 +l('M559 745 L566 731 M581 748 L585 735 M624 744 L621 732 M642 741 L638 731 M651 736 L649 728',1.15,'#c7a991')
 +l('M580 745 L583 732 M541 739 L548 730 M618 746 L617 738 M635 741 L630 729 M659 738 L651 727',.84,'#352424')
// Rounded ends under the pleats and inside the slippers.
function segment(x,y,xx,yy,w,paint){
 const h=hypot(xx-x,yy-y),axis=tr(x,y)+rot(atan2(x-xx,yy-y)/rad)
 return g(axis,p(`M${-w} 0 C${-w} -19 ${w} -19 ${w} 0 L${w} ${h} C${w} ${h+17} ${-w} ${h+17} ${-w} ${h}Z`,paint,2)
  +p(`M${1-w} 0 Q0 6 ${w-1} 0 L${w-1} ${h*.45} Q-3 ${h*.25} ${1-w} ${h*.49}Z`,'#45332d',0,ink,.38))
}
const slipper=p('M15 5 L15 21 Q10 26 6 22 Q-7 25 -32 23 Q-42 21 -34 9 Q-25 -5 -11 -4 Q-4 -5 1 -2 Q14 -8 15 5Z',color('paws'),2.2)
 +p('M-36 18 Q-16 25 0 19 L-3 21 Q9 21 15 15 L15 21 Q-3 26 -35 22Z','#a67f66')
 +l('M-34 20 L-31 16 M-30 21 L-27 18 M9 22 L12 18 M3 22 L6 18 M-30 5 Q-22 -2 -14 -1',.88)
function feet(z,m){
 let a=''
 for(let side of [-1,1]){
    let tilt=m.ft+side*m.fs,step=m.step*side
    let x=(side<0?593:645)+m.lx+m.kick*side
    let y=772+m.ly-max(0,step)
    const ankleY=y-Math.max(0,-tilt*.56,tilt*.2)
    let upper=tr(x,ankleY)+rot(tilt)
    if(z.name==='right') upper+=sc(-1,1)
    const id=side<0?'left':'right'
    const dx=side*20,dy=28,b=m.roll*rad
    // Feet stay independent of body roll. Connect the rotated hip to
    // the ankle in sheet coordinates, then rotate the slipper around it.
    const hipX=609+m.dx+dx*cos(b)-dy*sin(b)
    const hipY=676+m.dy+dx*sin(b)+dy*cos(b)
    bone('hip-'+id,609,704,609+dx,676+dy,m.body,'torso')
    const kx=mix(hipX,x,.47)-side*(3+11*z.height+6*z.dip+max(0,step)*.34),ky=mix(hipY,ankleY,.47)
    bone('leg-'+id,hipX,hipY,kx,ky,'','hip-'+id)
    bone('shin-'+id,kx,ky,x,ankleY,'','leg-'+id)
    bone('foot-'+id,0,0,-31,15,upper,'shin-'+id)
    a+=part('leg-'+id,segment(hipX,hipY,kx,ky,17,color('body')))
      +part('shin-'+id,segment(kx,ky,x,ankleY,15,color('paws')))
      +part('slipper-'+id,g(upper,slipper))
 }
 return a
}
const torso=p('M553 649 Q557 598 606 600 Q661 610 656 681 Q658 714 607 722 Q549 720 553 649Z',color('body'),2)
 +p('M568 644 Q565 667 557 704 Q556 718 565 710 Q567 719 576 706 Q579 728 591 716 Q605 730 608 714 Q618 724 623 710 Q656 716 652 690 L632 630Z',fur,2)
 +l('M575 708 L578 699 M593 717 L591 710 M602 716 L599 709 M607 714 L601 695 M621 702 L623 712 M578 682 Q587 677 589 664 M614 676 L620 685 M609 711 L608 706 M598 687 L600 697',1,'#946a54')
const collar=p('M584 617 Q555 625 520 672 L533 669 L530 672 L547 666 L544 671 Q563 668 579 641 Q575 659 582 672 Q591 667 590 653 Q597 665 611 677 L609 659 L619 672 L616 661 Q627 659 645 659 L651 656 L665 662 L662 657 L682 664 L680 661 L696 663 Q642 614 603 616Z',color('head'),2)
 +p('M581 630 Q554 655 533 666 L543 661 L542 665 Q566 654 581 630 M603 635 Q631 646 651 655 L646 650 L660 655 Q631 639 603 635','#c8a287')
 +l('M529 667 L539 659 M541 666 L547 660 M550 661 L555 656 M604 650 L611 657 M635 653 L639 658 M648 653 L654 658 M665 654 L672 659 M678 657 L682 660',.88,'#986850')
const bowTie=p('M581 620 Q574 608 540 620 Q532 621 537 631 L547 649 Q552 654 577 628 Q599 645 607 646 Q612 648 616 633 L619 619 Q617 609 593 613 Q586 613 581 620Z',color('bow'),2.1)
 +p('M577 619 L557 619 L572 624 L544 634 L569 629 L554 642 L579 628 L592 635 L585 626 L611 635 L589 622 L604 619Z','#4a2024')
 +l('M537 627 Q543 618 568 617 M590 616 Q601 612 612 616 M550 646 L563 633',1.25,'#b96360')
 +p('M574 615 Q579 612 584 617 L586 626 Q580 634 574 628 L572 622Z',color('bow'),1.64)
 +l('M578 617 Q575 620 577 624',1.25,'#b76462')
const ribbon=p('M578 621 Q556 648 549 680 L562 674 L570 679 Q571 643 581 627Z',color('bow'),1.8)
 +p('M578 624 Q556 650 558 666 Q564 647 574 642 L573 651Z','#401c20')
 +l('M565 674 Q565 660 568 652',1,'#a55350')
function arms(z,m){
 let shoulders='',paws=''
 for(let side of [-1,1]){
    const ax=mix(side<0?577:597,607+side*39,z.grasp),ay=637-4*z.grasp
    const theta=(side<0?17:-30)+(side<0?m.la:m.ra)
    const len=side<0?71:78
    const x=ax-sin(theta*rad)*len,y=ay+cos(theta*rad)*len
    const a=cos(m.roll*rad),b=sin(m.roll*rad)
    const dx=z.ix+side*29-m.dx-609,dy=z.iy+5-m.dy-676
    const wx=mix(x,609+dx*a+dy*b,z.grasp),wy=mix(y,676+dy*a-dx*b,z.grasp)
    // Bend two overlapping pieces away from the torso as the paws meet.
    const vx=wx-ax,vy=wy-ay,dist=max(1,hypot(vx,vy))
    const fold=side*(8+z.grasp*24*(1-ease(dist,30,96)))
    const ex=ax+vx*.49+fold*vy/dist,ey=ay+vy*.49-fold*vx/dist
    const id=side<0?'left':'right',flip=sc(side<0?.85:-1,1)
    const top=tr(ax,ay)+rot(atan2(ax-ex,ey-ay)/rad)+flip
    const elbow=hypot(ex-ax,ey-ay),h=elbow+hypot(wx-ex,wy-ey),wrist=h-10
    const axis=tr(ex,ey)+rot(atan2(ex-wx,wy-ey)/rad)+flip+tr(0,-elbow)
    bone('arm-'+id,0,0,0,elbow,m.body+top,'torso')
    bone('forearm-'+id,0,elbow,0,wrist,m.body+axis,'arm-'+id)
    bone('hand-'+id,0,wrist,0,h+10,m.body+axis,'forearm-'+id)
    const upper=p(`M-12 -3 Q-19 10 -16 ${elbow} C-15 ${elbow+20} 16 ${elbow+20} 16 ${elbow} Q16 10 9 -3 Q-3 -14 -12 -3Z`,color('head'),1.85)
      +p(`M-11 0 Q-18 17 -13 ${elbow} L-6 ${elbow+3} Q-9 12 -3 -5Z`,'#cfae92')
    const outline=`M-16 ${elbow-3} L-19 ${elbow-6} Q-21 ${h*.72} -16 ${wrist} Q1 ${wrist+12} 16 ${wrist} L19 ${wrist+3} Q21 ${h*.59} 13 ${elbow-2} L16 ${elbow}`
    const fore=p(outline+` C15 ${elbow-21} -14 ${elbow-23} -16 ${elbow-3}Z`,color('head'))+l(outline,1.8)
      +p(`M-13 ${elbow-8} L-15 ${elbow} L-12 ${wrist} L-2 ${wrist+3} L-9 ${h*.67} L-6 ${h*.7}Z`,'#cfae92')
      +l(`M-15 ${h*.78} l-1 -4 M12 ${h*.50} l-3 -6`,.82,'#a4755c')
    const paw=g(tr(0,h),p('M-16 -12 C-17 -32 14 -33 16 -12 Q16 10 6 8 Q0 17 -6 8 Q-16 13 -20 -13Z',color('head'),1.85)
      +p('M-17 -10 Q-10 4 -4 5 L-6 7 Q-14 11 -17 -10','#cfae92')
      +l('M-9 7 l1 -5 M-1 10 l-1 -6 M4 9 l0 -4 M11 -5 l0 4',.86,'#a4755c'))
    shoulders+=g(top,part('arm-'+id,upper))
    paws+=g(axis,part('forearm-'+id,fore)+part('hand-'+id,paw))
 }
 return {shoulders,paws}
}
function pose(z){
 const {name,u,f,dip,height,rise,air,hop,rock,look,reach,grasp,raised,wow}=z
 let s=sin(2*u),c=cos(2*u),bob=sin(3*u),swing=sin(4*u-.55),a=sin(3*u-.84)
 let m={dx:0,dy:2*bob-2,roll:0,head:0,yaw:0,hx:0,hy:0,al:0,ar:0,ps:1,
   wl:0,wr:0,wls:1,wrs:1,la:0,ra:0,skirt:0,bow:0,stream:0,lx:0,ly:0,step:0,kick:0,ft:0,fs:0}
 if(name==='idle'){
   let curious=ease(f,.34,.43)-ease(f,.49,.59)
   let ruffle=(ease(f,.74,.80)-ease(f,.88,.95))*(.5+.5*cos(14*u))
   Object.assign(m,{dx:3*rock+4*look,roll:1.55*sin(u-.3)+2*look,head:3*a-7*look+9*curious,
     hx:4*look,hy:1.5*a-4*curious,yaw:5*look,al:-4*a+5*s+9*curious,ar:4*a+5*s-12*curious,
     wl:4*(1-a)+14*ruffle-2*look,wr:-3*(1-sin(3*u-.5))-20*ruffle+2*look,la:4*a+15*look-12*ruffle,
     ra:-6*a+8*look+15*ruffle,skirt:2*s,bow:2*a,stream:5*sin(3*u-.92)})
 }
 if(name==='right'){
   let beat=sin(3*u+.2),flap=sin(3*u-.54)
   Object.assign(m,{dx:-7+10*rock,dy:-38+10*rock+6*beat,roll:22+4*a,
      head:-15-4*beat,hx:9,hy:4*a,yaw:10,al:-12-7*a,ar:-13+6*beat,ps:.72,
      wl:33+37*flap,wr:-26-33*sin(3*u-.76),wls:1.12,wrs:.68+.10*beat,la:10+9*flap,ra:5+8*flap,
      skirt:8+6*flap,bow:-8+9*flap,stream:22+8*sin(3*u-1.6),lx:-77+10*rock,ly:-48+8*rock+7*flap,step:12*flap,kick:-3,ft:38+11*flap,fs:3*a})
 }
 if(name==='jump'){
   let flutter=sin(6*u)*height,settle=(ease(f,.728,.82)-ease(f,.833,.97)),idle=1-height
   Object.assign(m,{dy:27*dip+4*bob*height-7*settle,roll:2*dip-5*sin(air*PI*2)-2*settle,head:-5*rise+7*dip-5*settle+1.6*s*idle,hy:7*dip-4*rise-3*settle,
      al:-15*dip+10*rise-7*flutter+5*swing*idle,ar:13*dip-10*rise+8*flutter-5*swing*idle,ps:1-.24*dip,
      wl:9*dip+70*rise+19*flutter+15*settle,wr:-12*dip-65*rise-19*flutter-16*settle,
      la:72*rise-14*dip+9*settle,ra:-65*rise+18*dip-7*settle,skirt:3*flutter,bow:6*rise+3*flutter,stream:23*rise+7*flutter+6*swing*idle,
      lx:11*sin(air*PI*2),ly:-5*height,step:10*height,kick:17*height,ft:-21*height,fs:-8*height})
 }
 if(name==='pickup'){
    let focus=ease(f,.032,.18)-ease(f,.39,.61)
    Object.assign(m,{dx:32*reach+15*raised,dy:27*reach-5*wow+1.5*s,roll:4*focus-4*wow,
       hx:5*focus,hy:12*focus-6*wow,head:7*focus-9*wow+1.6*s,yaw:3*focus,
       al:-18*reach+8*wow+3*c,ar:18*reach-6*wow-4*c,ps:1-.27*reach,
       wl:32*reach+20*raised+14*wow*swing,wr:-31*reach-28*raised-20*wow*swing,
       la:3*s,ra:-3*s,skirt:3*reach-4*raised,bow:4*reach-9*raised,stream:16*reach+9*wow*swing})
 }
 if(name==='dance'){
   let twirl=sin(u-.42),shimmy=sin(2*u+.28)
   Object.assign(m,{dx:25*rock,dy:9-28*hop,roll:10*twirl+3*swing,
      head:6*shimmy-13*rock,hx:3*shimmy,hy:3*cos(4*u),yaw:6*rock,
      al:3*shimmy-8*swing,ar:-3*shimmy+8*swing,ps:.98+.057*swing,
      wl:35+24*shimmy+25*hop,wr:-35+24*shimmy-25*hop,
      la:31+29*rock+15*hop,ra:-31+29*rock-13*hop,
      skirt:7*shimmy,bow:5*shimmy,stream:10*swing-6*rock,
      lx:14*rock,ly:-9*hop,step:24*shimmy,kick:10*hop,ft:-7*shimmy,fs:-7*hop})
 }
 return m
}
module.exports=function luna(z){
 const m=pose(z)
 const body=tr(m.dx,m.dy)+rot(m.roll,609,676)
 m.body=body
 bone('torso',609,704,603+m.hx,613+m.hy,body,'')
 const crouch=max(z.reach,z.dip)
 const fringe=g(rot(m.skirt,606,707)+around(608,696,sc(1,1-.28*crouch)),underskirt)
 const layer=g(rot(m.skirt*.68,606,707),skirt)
 const bow=tr(-3*z.grasp,0)+rot(m.bow,581,623)
 const stream=rot(m.stream,579,623)
 bone('ribbon',579,623,560,675,body+bow+stream,'torso')
 const tails=g(bow,g(stream,ribbon))
 const {shoulders,paws}=arms(z,m)
 const back=wings(m)+part('underskirt',fringe)
 const front=part('skirt',layer)+part('torso',torso)+shoulders+part('collar',collar)
 const trim=part('bow',g(bow,bowTie))
 return defs+g(body,back)+feet(z,m)+g(body,front+part('ribbon',tails)+paws+head(z,m)+trim)+z.item
}
})
