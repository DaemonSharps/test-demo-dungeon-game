import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
const pines=Array.from({length:6},(_,i)=>'data:image/webp;base64,'+readFileSync('pines/'+i+'.webp').toString('base64'))
const js=(await build({define:{PINES:JSON.stringify(pines)},entryPoints:['src/main.js'],bundle:true,format:'iife',minify:true,write:false,target:'es2020'})).outputFiles[0].text
const license=readFileSync('node_modules/three/LICENSE','utf8')
writeFileSync('index.html',readFileSync('src/index.html','utf8').replace('/*SCENE*/',()=>js.replace(/<\/script/gi,'<\\/script'))+'\n<!--\n'+license+'\n-->')
