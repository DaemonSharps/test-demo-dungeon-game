// Bundle all nine local rigs. No network, bundler or runtime library required.
'use strict'
const fs=require('node:fs'),path=require('node:path')
const root=__dirname,base=process.argv[2]?path.resolve(process.argv[2]):path.dirname(root)
const out=process.argv[3]?path.resolve(process.argv[3]):base
const read=(f,dir=root)=>fs.readFileSync(path.join(dir,f),'utf8')
const write=(f,str)=>{fs.mkdirSync(path.dirname(f),{recursive:true});fs.writeFileSync(f,str)}
const ids=['ember','noir','patch','ace','luna','lock','anchor','echo','lucky']
const script=s=>'<script>\n'+s.replace(/<\/script/gi,'<\\/script')+'\n</script>'
const characters=ids.map(id=>{
 const dir=path.join(base,id,'source')
 const files=['layers',...(fs.existsSync(path.join(dir,'spirit.js'))?['spirit']:[]),'skeleton','scene']
 let src=files.map(file=>read(file+'.js',dir)).join('\n;\n')
 if(id==='lucky')src=src.replace('function head(z,q,tuft,shout){',
    'function head(z,q,tuft,shout){\n shout+= (z.extraSmile||0)*(1-shout)')
 if(!src.includes("z.item=part("))throw Error('Missing layer hook in '+id)
 src=src.replace("z.item=part(",`if(options.expression){
   const {blink,happy,look}=options.expression
   z.blink+=blink*(1-z.blink)
   z.extraSmile=happy
   z.happy+=happy*(1-z.happy)
   z.look=z.look*(1-Math.abs(look))+look
 }
 z.item=part(`)
 return script("globalThis.osobnyak={}\n;"+src+"\n;globalThis.castScenes['"+id+"']=globalThis.osobnyak.scene")
}).join('\n')
const js=['icons.js','rig.js','motion.js','warp.js','gif.js','export.js','app.js'].map(x=>script(read(x))).join('\n')
const html=read('shell.html').replace('/*STYLE*/',()=>read('style.css')).replace('<!--JAVASCRIPT-->',()=>script('globalThis.castScenes={};globalThis.initialHero="__HERO__";')+'\n'+characters+'\n'+js)
for(let id of ids)write(path.join(out,id,'editor.html'),html.replace('__HERO__',id))
write(path.join(out,'editor','index.html'),html.replace('__HERO__','ember'))
