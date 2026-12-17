(function(global, make) {
  if(typeof module==='object' && module.exports) make(module, require)
  else {
    const m={exports:{}}
    make(m, key=>global.osobnyak[key.slice(2)])
    ;(global.osobnyak ||= {})['scene']=m.exports
  }
})(globalThis, function(module, require) {
'use strict'
const id="ace",actors={ [id]: [244,798] }
const counts={idle:300,left:70,right:70,jump:110,pickup:180,dance:128}
const {sin,cos,PI,max,min}=Math,tau=2*PI
const clip=t=>Math.max(0,Math.min(t,1)),ease=(t,a,b)=>{let r=clip((t-a)/(b-a));return r*r*(3-2*r)}
const G=(x,y,s,k=1,opacity=1,angle=0)=>`<g transform="translate(${x} ${y}) rotate(${angle}) scale(${k})" opacity="${opacity}">${s}</g>`
const glint=(x,y,r,c='#fff9dc')=>G(x,y,`<path fill="${c}" d="M0 -1Q.056 -.091 .78 0Q.06 .09 0 1Q-.054 .09 -.78 0Q-.06 -.096 0 -1"/>`,r)
const def=`<defs><radialGradient id="trShadow"><stop stop-color="#6e4043" stop-opacity=".5"/><stop offset=".76" stop-color="#774849" stop-opacity=".32"/><stop offset="1" stop-color="#92565d" stop-opacity="0"/></radialGradient>
<linearGradient id="trGem" x2=".24" y2="1"><stop stop-color="#fff5a4"/><stop offset=".42" stop-color="#ffcf55"/><stop offset="1" stop-color="#e37c30"/></linearGradient></defs>`
const token=`<path d="M0 -24 C3 -24 7 -12 10 -10 S24 -6 24 -3 S15 6 14 9 S16 24 13 24 S4 18 0 18 S-11 25 -14 24 S-13 12 -14 9 S-25 0 -24 -3 S-11 -8 -9 -10 S-3 -24 0 -24Z" fill="#b56130" stroke-width="2.2" stroke="#432531"/><path d="M0 -23 L9 -9 L22 -4 L12 6 L12 20 L0 14 L-13 20 L-12 6 L-22 -4 L-8 -9Z" fill="url(#trGem)"/><path d="M-19 -3 L-7 -7 L0 -20 L-4 -5Z M-11 7 L-10 15 L-4 14 L-11 18Z" fill="#fffadf"/><path d="M0 -10 L3 -2 L10 0 L3 3 L0 10 L-3 3 L-10 0 L-3 -2Z" fill="#ffe193" stroke="#a25127" stroke-width="1.45"/><path d="M-1 -6 L2 0 L-1 6 L-2 0Z" fill="#fff9dc"/>`
function pose(id,name,f){
 const [cx,gy]=actors[id],u=tau*f,t=counts[name]*f/50
 const j=+(name==='jump'),p=+(name==='pickup'),i=+(name==='idle'),d=+(name==='dance'),r=+(name==='right')
 const band=(a,b,c,d)=>ease(f,a,b)-ease(f,c,d)
 const dip=j*(band(.022,.174,.193,.281)+.88*band(.666,.754,.77,.886))
 const air=j*clip((f-.218)/.485),height=4*air*(1-air),rise=j*band(.18,.37,.53,.748)
 const reach=p*band(.067,.309,.371,.594),grasp=p*band(.077,.306,.733,.959),raised=p*band(.357,.595,.776,.956),wow=p*band(.47,.601,.735,.827)
 const blinkAt=v=>band(v-.071*50/counts[name],v,v+.035*50/counts[name],v+.14*50/counts[name])
 const blink=i*(blinkAt(.128)+blinkAt(.438)+blinkAt(.807))+d*(blinkAt(.27)+blinkAt(.78))+r*blinkAt(.71)+j*(blinkAt(.164)+blinkAt(.732))+p*(blinkAt(.262)+blinkAt(.835))
 const look=i*(band(.11,.164,.419,.474)-band(.419,.494,.745,.818))+r*.96+d*.73*sin(u)+p*.59*reach+j*.23
 // Once the star leaves the ground, follow its arc with both the
 // contact targets and the sparkle. Let the wrists settle after the lift.
 const present=p*band(.452,.556,.568,.661),study=p*band(.59,.673,.711,.803)
 const ix=cx+43-35*raised+14*present-13*study,iy=gy-27-130*raised-8*present+4*study
 const happy=d*(.43+.5*band(.14,.226,.32,.45)+.55*band(.63,.718,.765,.884))+wow*.78+j*band(.233,.377,.51,.685)

 const scale=1-ease(f,.713,.788)+ease(f,.902,.98)
 const item=p&&scale>.00001?G(f<.84?ix:cx+43,f<.84?iy:gy-27,token+glint(10,-10,5+4*sin(3*u)),scale*.925,1,7*sin(u*2)):''
 return {name,cx,gy,f,u,t,dip,air,height,rise,reach,grasp,raised,wow,ix,iy,item,blink,look,beat:sin(4*u),rock:sin(u),hop:(1-cos(4*u))/2,happy}
}
const rig=require('./skeleton')
const {trace,project,plain,part,overlay}=require('./layers')
function frame(action,f,size=512,options={}){
 if(!Object.hasOwn(counts,action))throw Error('Unknown action '+action)
 const name=action==='left'?'right':action,z=pose(id,name,f),{cx,gy,u,height,dip,hop}=z
 z.item=part('pickup-star',z.item)
 const data=trace(()=>rig(z))
 const body=options.layers?data.body:plain(data.body)
 let bg='',fx='',shadow=1,op=1
 const ghost=['lock','ember','echo','luna'].includes(id)
 if(name==='right'){
   for(let i=0;i<15;i++){
     let t=(f*(i%2+1)+i*.61803398875)%1, x=514-605*t, y=54+i*27+6*sin(u+i)
     bg+=G(x,y,i%4===0?glint(0,0,7):'<path d="M-10 0 Q21 -2 58 0 Q15 2 -10 0Z" fill="#fffae9"/>',1,.84*sin(t*PI))
   }
 }else{
   for(let i=0;i<8;i++){
    const a=sin(u*(i%2+1)+i*4.2),x=225+((i%2)*2-1)*(137+53*Math.abs(cos(i*2)))+8*cos(u+i),y=66+((i*102)%311)+9*sin(u+i)
    bg+=glint(x,y,(i%3?4.1:7.6)*(.58+.42*a))
   }
 }
 shadow=ghost?.91+.08*sin(u*(name==='idle'?2:1)):1
 if(name==='jump'){
   shadow-=.41*height-.13*dip;op-=.59*height
   for(let a of [.223,.705]){
    let m=(f-a)/.15
    if(m>0&&m<1)for(let k=0;k<8;k++)fx+=glint(230+(k%2?1:-1)*(47+k*6+54*m),419-(24+k*5)*sin(m*PI*.72),7*sin(m*PI))
   }
 }
 if(name==='pickup'){
   for(let a of [.685,.9]){
     let m=(f-a)/(a<.8?.16:.099)
     if(m>0&&m<1)for(let k=0;k<9;k++){
       let d=(a<.8?46:32)*(1+.54*m),v=k*tau/9+.45*m
       fx+=glint((a<.8?238:273)+d*cos(v),(a<.8?266:395)+d*sin(v),sin(PI*m)*(6+3*cos(k*4)),k%2?'#fffbdd':'#e89840')
     }
   }
 }
 if(name==='dance'){
   shadow*=1-.15*hop
   for(let k=0;k<2;k++){
     let m=(f*4+.42*k)%1,s=k?1:-1
     fx+=glint(230+s*(156+45*m),182-96*m+k*38,16*sin(PI*m),'#fff7c0')+glint(230+s*(170+45*m),199-96*m+k*38,7*sin(PI*m),'#da8855')
   }
 }
 const camera=(name==='jump'?.79:1)*(id==='echo'&&['jump','dance'].includes(name)?.963:1)
 let stage=G(230,422,G(-cx,-gy-114*height,body),camera)
 if(!options.clean)stage=bg+G(230,422,`<ellipse rx="${(ghost?95:115)*shadow}" ry="8" fill="url(#trShadow)"/>`,camera,op)+stage+fx
 const world=(action==='left'?'translate(460 0) scale(-1 1) ':'')+
    'translate(230 422) scale('+camera+') translate('+(-cx)+' '+(-gy-114*height)+')'
 const bones=project(data.bones,world)
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 460 460" stroke-linecap="round" stroke-linejoin="round">${def}`+(options.clean?'':'<rect width="460" height="460" fill="#ecdfd7"/>')+(action==='left'?'<g transform="translate(460 0) scale(-1 1)">'+stage+'</g>':stage)+(options.skeleton?overlay(bones):'')+'</svg>'
 return {id,action,f,bones,svg}
}
function svg(action,f,size=1024,options={}){return frame(action,f,size,options).svg}
module.exports={id,counts,pose,frame,svg}
})
