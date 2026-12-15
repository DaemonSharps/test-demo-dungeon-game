import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {networkInterfaces} from 'node:os'
const ip=Object.values(networkInterfaces()).flat().find(i=>!i.internal&&i.family==='IPv4')?.address
const origin='http://'+(ip||'127.0.0.1')+':3000/'
const response=await fetch(origin)
assert.equal(response.status,200)
assert((await response.text()).includes('Зимняя тропа'))
console.log(origin,'OK')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']})
const page=await browser.newPage({viewport:{width:1280,height:800}})
const errors=[]
page.on('console',m=>{if(m.type()==='error')errors.push(m.text());console.log(m.text().slice(0,750))})
page.on('pageerror',m=>{errors.push(m.message);console.error(m)})
await page.addInitScript(()=>{
 window.audioStats={starts:0,levels:0}
 const start=AudioBufferSourceNode.prototype.start
 AudioBufferSourceNode.prototype.start=function(...args){
  window.audioStats.starts++
  return start.apply(this,args)
 }
 const connect=AudioNode.prototype.connect
 AudioNode.prototype.connect=function(node,...args){
  if(node===this.context.destination){
   const meter=this.context.createAnalyser()
   connect.call(this,meter)
   setInterval(()=>{
    let samples=new Float32Array(2048)
    meter.getFloatTimeDomainData(samples)
    window.audioStats.levels=Math.max(window.audioStats.levels,...samples)
   },120)
  }
  return connect.call(this,node,...args)
 }
})
try{
 const started=Date.now()
 await page.goto('http://127.0.0.1:3000/')
 await page.waitForSelector('#loading.done',{timeout:75000})
 console.log('ready ms',Date.now()-started)
 await page.waitForTimeout(1400)
 await page.screenshot({path:'/tmp/night.png',timeout:45000})
 console.log('screenshot ms',Date.now()-started)
 await page.keyboard.press('Space')
 await page.waitForSelector('#walk.active')
 await page.waitForSelector('#audio.active')
 await page.waitForTimeout(6500)
 await page.keyboard.down('w')
 await page.waitForTimeout(650)
 await page.keyboard.up('w')
 await page.waitForSelector('#walk:not(.active)')
 await page.keyboard.press('m')
 await page.waitForSelector('#audio:not(.active)')
 const audio=await page.evaluate(()=>window.audioStats)
 console.log('sound',audio)
 assert(audio.levels>.0005&&audio.levels<1&&audio.starts>=8)
 await page.setViewportSize({width:390,height:844})
 await page.waitForTimeout(1200)
 await page.screenshot({path:'/tmp/mobile.png',timeout:45000})
 assert.deepEqual(errors,[])
 console.log('pass',Date.now()-started)
}finally{await browser.close()}
