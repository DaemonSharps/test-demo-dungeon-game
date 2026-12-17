// Build the rigging sheets and cropped sprites from the exported vector drawings.
// Usage: node editor/sheets.cjs [characters directory] [optional PNG destination]
'use strict'
const fs=require('node:fs'),path=require('node:path')
const {createRequire}=require('node:module')
require('./rig.js')
require('./part-names.js')
const base=path.resolve(process.argv[2]||path.dirname(__dirname))
const titles={ember:'Огонёк',noir:'Девочка с заколкой',patch:'Заяц',ace:'Пиковый туз',luna:'Мотылёк',lock:'Хранитель ключа',anchor:'Кукла с якорем',echo:'Девочка в наушниках',lucky:'Счастливчик'}
const sharp=createRequire(path.join(base,'ember/source/package.json'))('sharp')
const precision=n=>+n.toFixed(3)
const caption=(x,y,label,size=16,weight=500,anchor='start',color='#382b32')=>
 '<text x="'+x+'" y="'+y+'" font-size="'+size+'" text-anchor="'+anchor+'" font-weight="'+weight+'" fill="'+color+'">'+label+'</text>'
const box=(x,y,w,h,fill,r=14)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"/>'
const pin=(x,y)=>'<circle cx="'+x+'" cy="'+y+'" r="5" fill="#d73636" stroke="#fffdf7" stroke-width="2"/>'
const group=(transform,s)=>'<g transform="'+transform+'">'+s+'</g>'
const place=(x,y,z,s)=>group('translate('+x+' '+y+') scale('+z+')',s)
const strip=svg=>svg.replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g,'')
function art(svg,i){
  // Prefix resources in the combined document. Keep only the paint servers
  // used by this drawing, and discard empty wrappers from the original scene.
  const key='s'+i+'-'
  let s=strip(svg).replace(/<(linearGradient|radialGradient) id="([^"]+)"[^>]*>[\s\S]*?<\/\1>/g,
    (match,type,id)=>svg.includes('url(#'+id+')')?match:'')
  let old
  do{old=s;s=s.replace(/<g\b[^>]*>\s*<\/g>/g,'')}while(old!==s)
  return s.replace(/(\bid="|url\(#)/g,'$1'+key)
}
async function measure(svg){
  const n=920
  const pixels=await sharp(Buffer.from(svg)).resize(n,n).ensureAlpha().extractChannel(3).raw().toBuffer()
  let x=n,y=n,X=0,Y=0
  for(let i=0;i<pixels.length;i++)if(pixels[i]){
    const a=i%n,b=Math.floor(i/n)
    x=Math.min(x,a);y=Math.min(y,b);X=Math.max(X,a);Y=Math.max(Y,b)
  }
  if(X<x||Y<y)throw Error('Empty image')
  const u=Math.floor(x/2)-2,v=Math.floor(y/2)-2
  return [u,v,Math.ceil((X+1)/2)+2-u,Math.ceil((Y+1)/2)+2-v]
}
function link(scene,data,part){
  const {action,index,id}=part,clip=data.clips[action],at=clip.frames[index]
  const bones=new Map(clip.names.map((name,i)=>[name,at[i]]).filter(([,b])=>b))
  if(id==='pickup-star'){
    const f=index/scene.counts[action],z=scene.pose(scene.id,action,f)
    const x=230+(f>=.84?43:z.ix-z.cx),y=422+(f>=.84?-27:z.iy-z.gy)
    bones.set('star',[x,y,x,y-24])
  }
  const chain=Rig.bind(data.id,id,bones)
  if(chain.some(k=>!bones.has(k)))throw Error('Missing pivot '+data.id+' '+id)
  const tip=/^cuff-/.test(id)&&chain[0].startsWith('forearm-')
  const pivot=bones.get(chain[0]).slice(tip?2:0,tip?4:2).map(precision)
  return {chain,anchor:tip?'end':'start',pivot}
}
const groups=['head face','hair-back hair-tuft hair-locks hair-bangs hair-front hair-side hair-curl hair fringe','ear ear-fold horn antenna headband headphone headphone-star hairpin ribbon-top ribbon-bottom loop knot','eye button brows brows-and-nose grin mouth yawn cheek blush teardrop stitches','neck torso shirt body sweater jacket jacket-front jacket-back sweatshirt vest hoodie hood waist pelvis','collar lapels tie drawstring drawcord buttons waistband zipper patch anchor crown shirt-emblem pocket bow ribbon','arm folded-arm sleeve spade forearm folded-sleeve cuff sleeve-star hand folded-hand palm paw fist pocket-hand pointing-hand thumbs-up thumb','wing skirt underskirt thigh leg shorts pants trousers shin sock boot shoe slipper','tail tail-end tail-flight tail-flight-end key coin pickup-star'].join(' ').split(' ')
const rank=s=>groups.indexOf(s.replace(/-(left|right|middle)$/,''))
function diagram(bones){
  const dots=new Map(),lines=[]
  for(const {start:a,end:b} of bones){
    dots.set(a.join(' '),a);dots.set(b.join(' '),b)
    lines.push('M'+a+'L'+b)
  }
  return '<path d="'+lines.join('')+'" stroke="#2b7873" stroke-width="4" fill="none"/>'+[...dots.values()].map(([x,y])=>pin(x,y)).join('')
}
async function build(id,index){
  const dir=path.join(base,id,'source'),read=file=>fs.readFileSync(path.join(dir,file),'utf8')
  const scene=require(path.join(dir,'scene.js')),data=JSON.parse(read('skeleton.json'))
  const dest=process.argv[3]&&path.resolve(process.argv[3],id)
  if(dest)fs.mkdirSync(dest,{recursive:true})
  const cells=[],manifest={id,viewBox:data.viewBox,pixelsPerUnit:2,parts:[]}
  const cols=6,step=177,left=487,width=1800,height=Math.max(1070,155+step*Math.ceil(data.parts.length/cols))
  const model=art(read('model.svg'),'ref')
  const rest=data.reference.bones
  const items=data.parts.slice().sort((a,b)=>rank(a.id)-rank(b.id)||a.id.localeCompare(b.id,'en'))
  for(const [i,p] of items.entries()){
    const source=read(p.file),bounds=await measure(source),[x,y,w,h]=bounds
    const ref=link(scene,data,p),[px,py]=ref.pivot,local=[px-x,py-y].map(precision)
    const label=partName(id,p.id)
    manifest.parts.push({...p,label,...ref,bounds,pivotPx:local.map(v=>precision(v*2))})
    if(dest){
      const cropped=source.replace('width="512" height="512" viewBox="0 0 460 460"',
        'width="'+w*2+'" height="'+h*2+'" viewBox="'+bounds.join(' ')+'"')
      await sharp(Buffer.from(cropped)).png().toFile(path.join(dest,p.id+'.png'))
    }
    const scale=Math.min(182/w,109/h,3.8)
    const X=left+106+(i%cols)*214,Y=125+step*Math.floor(i/cols)
    const visible=local[0]>=-2&&local[0]<=w+2&&local[1]>=-2&&local[1]<=h+2
    cells.push(box(X-102,Y,204,167,'#fffdf9',13)
      +place(X-(x+w/2)*scale,Y+63-(y+h/2)*scale,scale,art(source,i))
      +(visible?pin(X+(px-x-w/2)*scale,Y+63+(py-y-h/2)*scale):'')
      +caption(X,Y+134,label,label.length>19?13:15,700,'middle')
      +caption(X,Y+153,p.id,12,400,'middle','#836c65'))
  }
  const serial=String(index+1).padStart(2,'0')
  const h=height-155
  const body=box(0,0,width,height,'#f3ede5',0)
    +caption(38,43,'О С О Б Н Я К     /     '+serial+'     ·     '+id.toUpperCase(),15,700,'start','#a64532')
    +caption(36,90,titles[id],34,700)
    +caption(left+4,85,'Раскладка деталей',29,700)
    +pin(1114,78)+caption(1129,84,'Центр поворота в пределах детали',17)
    +caption(1765,84,items.length+' SVG',18,700,'end','#a64532')
    +box(30,125,430,h,'#e9ddd3',23)
    +place(15,131,1,model)
    +caption(245,585,'Исходная поза',19,700,'middle')
    +box(57,615,376,1.5,'#c7aea2',0)
    +place(68,630+(h-915)*.45,.77,'<g opacity=".15">'+art(read('model.svg'),'guide')+'</g>'+diagram(rest))
    +caption(245,height-70,'Скелет в покое',19,700,'middle')
    +cells.join('')
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'" viewBox="0 0 '+width+' '+height+'" stroke-linecap="round" stroke-linejoin="round" font-family="DejaVu Sans, sans-serif">'+body+'</svg>\n'
  const json=JSON.stringify(manifest,null,2)+'\n'
  fs.writeFileSync(path.join(dir,'parts-sheet.svg'),svg)
  fs.writeFileSync(path.join(dir,'parts-map.json'),json)
  if(dest)fs.writeFileSync(path.join(dest,'parts-map.json'),json)
  console.log(id,items.length)
}
;(async()=>{for(const [i,id] of Object.keys(titles).entries())await build(id,i)})().catch(err=>{console.error(err);process.exitCode=1})
