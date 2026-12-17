'use strict'
// Export animated joint positions, a layered reference, and independent transparent SVGs.
const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp')
const {frame,id,counts}=require('./scene')
const {overlay}=require('./layers')
const groups=/<g data-part="([a-z0-9-]+)">([\s\S]*?)<\/g><!--end-part-->/g
const mark=svg=>svg.replace(groups,(_,name,fragment)=>'<g id="layer-'+name+'" data-part="'+name+'">'+fragment+'</g>')
const write=(name,body)=>fs.writeFileSync(path.join(__dirname,name),body+'\n')
const options={clean:true,layers:true}
function isolate(svg,key){
  const one=svg.replace(groups,(txt,name)=>name===key?txt:'')
  return mark(one.replace(/<g[^>]*>\s*<\/g>/g,''))
}
async function coverage(svg){
 const data=await sharp(Buffer.from(svg)).resize(256).ensureAlpha().extractChannel('alpha').raw().toBuffer()
 let sum=0
 for(let value of data)sum+=value
 return sum/255
}
async function main(){
 const rest=frame('idle',0,512,options)
 const reference=mark(rest.svg)
 write('model.svg',reference)
 write('skeleton.svg',reference.replace('</svg>','<g id="skeleton">'+overlay(rest.bones)+'</g></svg>'))
 const pieces=new Map(),clips={}
 // Store full world-coordinate motion in SVG user units, with one coordinate tuple per bone.
 for(const [name,n] of Object.entries(counts)){
   let samples=[],names=[],parents=[]
   for(let i=0;i<n;i++){
     const {bones,svg}=frame(name,i/n,512,options)
     const byID=new Map(bones.map(b=>[b.id,b]))
     if(byID.size!==bones.length)throw Error('Repeated bone '+name+' '+i)
     for(const b of bones){
       if(!names.includes(b.id)){names.push(b.id);parents.push(b.parent)}
       if(parents[names.indexOf(b.id)]!==b.parent)throw Error('Bone parent changed: '+b.id)
       if(b.parent&&!byID.has(b.parent))throw Error('Missing parent '+b.parent)
     }
     samples.push(byID)
     const labels=[...svg.matchAll(groups)].map(m=>m[1])
     if(labels.length!==new Set(labels).size)throw Error('Repeated layer '+name+' '+i)
     for(const key of labels){
       if(!pieces.has(key))pieces.set(key,[])
       const list=pieces.get(key)
       if(!list.length||i%Math.max(1,Math.floor(n/10))===0||list.at(-1)[0]!==name)list.push([name,i])
     }
   }
   const frames=samples.map(byID=>names.map(key=>{
      const b=byID.get(key)
      return b?[...b.start,...b.end].map(x=>+x.toFixed(2)):null
   }))
   clips[name]={names,parents,frames}
 }
 fs.mkdirSync(path.join(__dirname,'parts'),{recursive:true})
 const parts=[]
 for(const [key,candidates] of pieces){
   const image=(name,i)=>isolate(frame(name,i/counts[name],512,options).svg,key)
   let [action,index]=candidates[0],file=image(action,index),score=await coverage(file)
   // Hidden hands and transient gestures need a frame where they are actually visible.
   if(score<5||key==='pickup-star'||key.includes('yawn')){
     for(const [name,num] of candidates.slice(1)){
       const alt=image(name,num),s=await coverage(alt)
       if(s>score){file=alt;score=s;action=name;index=num}
     }
   }
   if(score<.02)throw Error('Invisible layer '+key)
   write('parts/'+key+'.svg',file)
   parts.push({id:key,file:'parts/'+key+'.svg',action,index})
 }
 const data={id,fps:50,viewBox:[0,0,460,460],reference:{action:'idle',index:0,bones:rest.bones},parts,clips}
 write('skeleton.json',JSON.stringify(data).replace(/"frames":\[/g,'"frames":[\n').replaceAll(']],[[',']],\n[['))
 console.log(id,parts.length+' layers',rest.bones.length+' bones at rest')
}
main().catch(e=>{console.error(e);process.exitCode=1})
