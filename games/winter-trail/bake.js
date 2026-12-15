// Optional offline production of transparent, monochrome pine textures.
import {chromium} from 'playwright-core'
import fs from 'node:fs'
import {build} from 'esbuild'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'})
try{
 const page=await browser.newPage()
 const code=await build({stdin:{contents:"import {pineMap} from './src/trees.js'; window.bake=i=>pineMap(i).image.toDataURL('image/webp',.87)",resolveDir:process.cwd()},bundle:true,format:'iife',write:false,define:{PINES:'[]'}})
 await page.addScriptTag({content:code.outputFiles[0].text})
 fs.mkdirSync('pines',{recursive:true})
 for(let i=0;i<6;i++){
  const data=await page.evaluate(i=>window.bake(i),i)
  fs.writeFileSync('pines/'+i+'.webp',Buffer.from(data.split(',')[1],'base64'))
 }
}finally{await browser.close()}
