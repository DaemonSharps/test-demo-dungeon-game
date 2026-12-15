// Procedural soundscape. All envelopes run on the audio clock.
export function sound(){
 let ctx,out,air=[],howl,room,barks=[],nextCall=0,enabled=false
 const r=Math.random
 function gain(to,v){
  const node=ctx.createGain();node.gain.value=v;node.connect(to);return node
 }
 function band(to,type,hz,q=.707){
  const filter=ctx.createBiquadFilter()
  filter.type=type;filter.frequency.value=hz;filter.Q.value=q;filter.connect(to);return filter
 }
 function pan(to,v){
  const node=ctx.createStereoPanner()
  node.pan.value=v;node.connect(to);return node
 }
 function buffer(seconds,sample){
  const b=ctx.createBuffer(1,Math.floor(ctx.sampleRate*seconds),ctx.sampleRate)
  const data=b.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=sample(i/ctx.sampleRate)
  return b
 }
 function play(b,to,at,rate=1,loop=false){
  const src=ctx.createBufferSource()
  src.buffer=b;src.loop=loop;src.playbackRate.value=rate;src.connect(to);src.start(at);return src
 }
 function breeze(base,side,hz,width,vol){
  const amp=gain(pan(out,side),vol)
  const airBand=band(amp,'bandpass',hz,width)
  play(base,airBand,ctx.currentTime,.86+r()*.32,true)
  const control={amp:amp.gain,center:airBand.frequency,hz,vol}
  air.push(control)
  return control
 }
 function bark(variant){
  // Rough glottal pulses, a sharp attack, two resonances and breath at the end.
  let phase=0,jitter=0,breath=0
  return buffer(.48,t=>{
   const attack=Math.min(1,t/.016)
   jitter=jitter*.969+.031*(r()*2-1)
   const f=102+variant*13+176*Math.exp(-((t-.054)**2)/.0038)+57*Math.exp(-t*7)
   phase+=Math.PI*2*f*(1+jitter*.72+.05*Math.sin(123*t))/ctx.sampleRate
   const stable=phase+.21*Math.sin(phase*.51)
   const voice=Math.tanh(2.5*Math.sin(stable)+1.2*Math.sin(2*phase)+.53*Math.sin(3*phase))
   breath=.61*breath+.39*(r()*2-1)
   return (voice*.51+breath*(.8+3*t))*(.91+.09*Math.sin(phase*.5))*attack*Math.exp(-Math.max(t-.054,0)*15)
  })
 }
 function init(){
  ctx=new AudioContext()
  out=gain(ctx.destination,0)
  const base=buffer(7.5,()=>r()*2-1)
  breeze(base,-.58,218,.67,.193)
  breeze(base,.58,163,.58,.188)
  breeze(base,.27,970,.86,.041)
  breeze(base,-.31,2115,1.4,.016)
  howl=breeze(base,-.28,400,21,.11)
  const ir=ctx.createBuffer(2,Math.floor(ctx.sampleRate*2.35),ctx.sampleRate)
  for(let k=0;k<2;k++){
   let x=0
   const wave=ir.getChannelData(k)
   for(let i=0;i<wave.length;i++){
    x=.82*x+.18*(r()*2-1)
    if(i>ctx.sampleRate*.059)wave[i]=x*Math.exp(-3.1*i/ctx.sampleRate)
   }
  }
  room=ctx.createConvolver();room.buffer=ir;room.connect(out)
  barks=[bark(0),bark(1),bark(2)]
  nextCall=ctx.currentTime+5.4
 }
 function call(d,angle){
  const a=Math.atan2(7.5,54-d)+angle
  const p=Math.sin(a)*.69
  const volume=.037+Math.min(.047,d*.00095)
  const direct=gain(pan(out,p),volume)
  direct.connect(room)
  const echoes=gain(pan(out,-p),.25)
  const delay=ctx.createDelay()
  delay.delayTime.value=.293;delay.connect(echoes)
  const send=gain(delay,volume)
  const muffled=band(direct,'lowpass',1170+d*10)
  muffled.connect(send)
  const body=band(muffled,'peaking',548,2.1);body.gain.value=5
  const snout=band(body,'peaking',980,2.4);snout.gain.value=3
  const times=r()<.5?[0,.48]:[0,.43,1.12]
  for(const offset of times)play(barks[Math.floor(r()*3)],snout,ctx.currentTime+.035+offset,.92+r()*.15)
 }
 function enable(on){
  if(!window.AudioContext)return
  if(!ctx)init()
  enabled=on
  if(on)ctx.resume()
  out.gain.setTargetAtTime(on?1.69:0,ctx.currentTime,.17)
 }
 function update(t,wind,d,angle){
  if(!ctx||!enabled)return
  const now=ctx.currentTime
  for(const voice of air){
   const resonant=voice===howl
   voice.amp.setTargetAtTime(voice.vol*(resonant?wind**2*2.3:.39+wind*1.16),now,.29)
   voice.center.setTargetAtTime(voice.hz*(.75+.39*wind+.047*Math.sin(t*.89)),now,.32)
  }
  if(now>nextCall){
   call(d,angle);nextCall=now+14+r()*15
  }
 }
 function step(count){
  if(!ctx||!enabled)return
  let low=0,g=0,grit=0
  const crunch=buffer(.43,t=>{
   const white=r()*2-1
   low=.949*low+.051*white
   if(r()<.004){g=r()*.39;grit=.61+r()*.34}
   g*=grit
   return Math.min(t*65,1)*(low*(2.08*Math.exp(-t*12)+.59*Math.exp(-((t-.128)**2)*137))+
     white*(.042+g)*Math.exp(-t*6))
  })
  const dest=gain(pan(out,count%2?.13:-.13),.26+r()*.06)
  play(crunch,band(dest,'lowpass',2020+r()*1300),ctx.currentTime,.83+r()*.27)
 }
 document.addEventListener('visibilitychange',()=>{
  if(ctx&&enabled){if(document.hidden)ctx.suspend();else ctx.resume()}
 })
 return {enable,update,step}
}
