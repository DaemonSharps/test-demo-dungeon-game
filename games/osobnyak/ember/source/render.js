'use strict'
process.chdir(require('node:path').resolve(__dirname))

const fs=require('node:fs'),sharp=require('sharp'),{execFileSync}=require('node:child_process'),path=require('node:path')
const {id,counts,svg}=require('./scene.js')
sharp.concurrency(1)
sharp.cache(false)
const mkdir=dir=>fs.mkdirSync(dir,{recursive:true})
const root=process.env.OUT||'build/gifs',prefix=process.env.FRAMES||'build/frames'
const ff=(args)=>execFileSync('ffmpeg',['-v','error','-y','-threads','3',...args],{stdio:['ignore','inherit','inherit']})
async function make(id,name){
 let start=Date.now(), n=counts[name],dir=path.join(prefix,id,name),dest=path.join(root,id)
 mkdir(dir);mkdir(dest)
 const pal=dir+'/pal.png',rgb=dir+'/%03d.png'
 let edges=new Set()
 await Promise.all([0,1,2,3].map(async k=>{
  for(let i=k;i<n;i+=4){
    let frame=await sharp(Buffer.from(svg(name,i/n))).resize(512).removeAlpha().raw().toBuffer()
    for(let j=0;j<512;j++){
      if(frame[j*3]<173||frame[(511*512+j)*3]<173||frame[j*512*3]<173||frame[(j*512+511)*3]<173)edges.add(i)
    }
    await sharp(frame,{raw:{width:512,height:512,channels:3}}).png({compressionLevel:1}).toFile(dir+'/'+String(i).padStart(3,'0')+'.png')
  }
 }))
 const input=['-framerate','50','-i',rgb]
 ff([...input,'-vf','palettegen=stats_mode=full','-frames:v','1',pal])
 for(const key of (name==='right'?['right','left']:[name])) {
   const filter=key==='right'||name!=='right'?'[0:v][1:v]paletteuse=dither=none':'[0:v]hflip[src];[src][1:v]paletteuse=dither=none'
   ff([...input,'-i',pal,'-filter_complex',filter,'-loop','0','-frames:v',String(n),path.join(dest,key+'.gif')])
 }
 console.log(id,name,Math.round((Date.now()-start)/100)/10,'s',edges.size?'check clipping '+[...edges].slice(0,5):'ok')
}
;(async()=>{
let names=process.argv.slice(2)
if(!names.length)names=['idle','right','jump','pickup','dance']
for(const name of new Set(names.map(n=>n==='left'?'right':n))){
 if(!Object.hasOwn(counts,name))throw Error('Unsupported action '+name)
 await make(id,name)
}
})()
