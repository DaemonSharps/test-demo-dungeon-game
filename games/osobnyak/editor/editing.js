/* Editor-only controls. Only the model in the project is used for GIF output. */
;(function(){
'use strict'
const $=id=>document.getElementById(id)
const on=(id,ev,fn)=>$(id).addEventListener(ev,fn)
const click=(id,fn)=>on(id,'click',fn)
const press=(b,active)=>b.setAttribute('aria-pressed',String(active))
const set=(id,x)=>{if($(id).value!==String(x))$(id).value=x}
const show=n=>+n.toFixed(2)
const ends={start:'Начало',end:'Конец'}
globalThis.installEditing=function({state,select,adjust,refresh,stop,toast}){
  let side='start',part=null,keyed=false,drag=null,makeVisible=false
  let followDefault=true,pointChoice=null
  const point=()=>{
    const {live,selected}=state()
    return Points.describe(live,selected,side)
  }
  function activeSide(which){side=which}
  function withArt(){
    const {p}=state(),key=point().key
    if(p.points?.[key])return !!p.follow?.[key]
    return pointChoice===key?followDefault:true
  }
  for(const [id,value] of [['withArt',true],['axisOnly',false]])click(id,()=>{
    stop()
    const key=point().key
    followDefault=value
    pointChoice=key
    adjust(()=>Points.follow(state().p,key,value))
  })
  function selectPoint(id,which){
    stop();select(id);side=which;refresh()
  }
  function drawPoints(el){
    const {live,selected,p}=state()
    const active=point()
    let edges='',guide='',pins=''
    const nodes=new Map()
    for(const [id,b] of live.byID){
      const on=id===selected
      const d='M'+b.base+' L'+b.tip
      edges+='<path d="'+d+'" stroke="#332436" stroke-width="'+(on?7:4.7)+'"/><path d="'+d+'" stroke="'+(on?'#ff8b4e':'#87ead1')+'" stroke-width="'+(on?4:2.5)+'"/><path d="'+d+'" stroke="transparent" stroke-width="12" data-id="'+id+'"/>'
      for(const s of ['start','end']){
        const k=live.refs.get(id+'.'+s).key
        if(!nodes.has(k)||on)nodes.set(k,{id,s,pos:s==='start'?b.base:b.tip})
      }
    }
    if(p.points?.[active.key]&&!p.follow?.[active.key]){
      guide='<path d="M'+active.original+' L'+active.pos+'" stroke="#803931" stroke-width="1.7" stroke-dasharray="3 4"/><circle cx="'+active.original[0]+'" cy="'+active.original[1]+'" r="4" fill="none" stroke="#803931" stroke-width="1.6"/>'
    }
    let chosen=''
    for(const [k,{id,s,pos}] of nodes){
      const isActive=k===active.key
      const fill=isActive?'#fa7738':p.points?.[k]?'#ffca60':id===selected?'#ffe09a':'#fffaf0'
      const mark='<g data-id="'+id+'" data-end="'+s+'" transform="translate('+pos+')"><title>'+Rig.label(id)+' · '+ends[s]+'</title><circle r="10" fill="transparent"/>'+
        (isActive?'<circle r="10" stroke="#fff9ee" stroke-width="2"/><circle r="7.5" stroke="#442637" stroke-width="2" fill="'+fill+'"/><path d="M-3 0H3M0 -3V3" stroke="#412638" stroke-width="1.7"/>':
        '<circle r="'+(id===selected?6.3:5.3)+'" stroke="#372339" stroke-width="2" fill="'+fill+'"/>')+'</g>'
      if(isActive)chosen=mark
      else pins+=mark
    }
    el.innerHTML='<g stroke-linecap="round" fill="none">'+edges+guide+pins+chosen+'</g>'
  }
  function rigPanel(){
    const {p,live,selected}=state()
    const list=$('boneSelect'),ids=[...live.byID.keys()]
    if(list.dataset.list!==ids.join(',')){
      list.replaceChildren(...ids.map(id=>new Option(Rig.label(id),id)))
      list.dataset.list=ids.join(',')
    }
    set('boneSelect',selected)
    const handle=point()
    press($('withArt'),withArt());press($('axisOnly'),!withArt())
    for(const k in ends)press($(k+'Point'),side===k)
    set('pointX',show(handle.pos[0]));set('pointY',show(handle.pos[1]))
    $('resetPoint').disabled=!p.points?.[handle.key]
    $('clearRig').disabled=!p.points
    $('linkedCount').textContent=handle.links.length
    const box=$('linkedBones'),tag=p.id+'-'+handle.key+'-'+side+'-'+selected+'-'+ids.join(',')
    if(box.dataset.key!==tag){
      box.dataset.key=tag
      box.replaceChildren(...handle.links.map(({id,side:s})=>{
        const b=document.createElement('button'),small=document.createElement('span')
        b.textContent=Rig.label(id);small.textContent=ends[s];b.append(small)
        press(b,id===selected&&side===s)
        b.onclick=()=>selectPoint(id,s)
        return b
      }))
    }
    $('pointInfo').textContent=withArt()?'Рисунок следует за точкой. Для смены привязки откройте «Детали».':'Меняется ось вращения. Нажмите «С рисунком», чтобы подогнать детали.'
  }
  on('boneSelect','change',e=>selectPoint(e.target.value,'start'))
  for(const s in ends)click(s+'Point',()=>selectPoint(state().selected,s))
  for(const [i,id] of ['pointX','pointY'].entries())on(id,'change',e=>{
    const v=e.target.valueAsNumber
    if(!Number.isFinite(v))return refresh()
    adjust(()=>{
      const h=point(),xy=h.pos.slice()
      xy[i]=Motion.limit(v,-2048,2048)
      h.move(state().p,...xy,withArt())
    })
  })
  click('resetPoint',()=>adjust(()=>Points.clear(state().p,point().key)))
  click('clearRig',()=>adjust(()=>{delete state().p.points;delete state().p.follow;pointChoice=null}))
  click('tryPose',()=>{
    if(side==='end'){
      const child=point().links.find(x=>x.side==='start')
      if(child){select(child.id);side='start'}
    }
    $('poseMode').click()
  })

  function markedLayer(){
    const {live}=state()
    return live.layers.find(x=>x.id===part)
  }
  function pick(id){
    const {live}=state()
    if(!live.parts.has(id))return
    part=id;makeVisible=true
  }
  function choosePart(){
    const {live,selected}=state()
    if(live.parts.has(part)&&!live.parts.get(part).hidden)return part
    const rows=live.layers.filter(r=>!live.parts.get(r.id).hidden)
    const layer=rows.find(r=>r.id===selected)||rows.find(r=>live.parts.get(r.id).bone===selected)||rows[0]
    if(layer)pick(layer.id)
    return part
  }
  click('showParts',()=>{
    stop()
    const {live,selected}=state()
    const links=point().links.map(x=>x.id)
    const rows=live.layers.filter(r=>!live.parts.get(r.id).hidden)
    const row=rows.find(r=>live.parts.get(r.id).bone===selected)||
      rows.find(r=>links.includes(live.parts.get(r.id).bone))||
      rows.find(r=>live.parts.get(r.id).chain?.includes(selected))
    if(row)pick(row.id)
    else toast('Выберите деталь и назначьте ей кость')
    $('partsMode').click()
  })
  click('showBone',()=>{
    const {live}=state()
    const id=live.parts.get(part)?.bone
    if(!live.byID.has(id))return
    select(id);side=live.parts.get(part).tip?'end':'start';$('rigMode').click()
  })
  function center(el){
    const node=markedLayer()?.node
    if(!node)return
    const box=node.getBBox(),view=el.getScreenCTM(),ctm=node.getScreenCTM()
    if(!view||!ctm)return
    return Rig.getXY(view.inverse().multiply(ctm),[box.x+box.width/2,box.y+box.height/2])
  }
  function partHandles(el){
    const {live}=state()
    const info=live.parts.get(choosePart())
    const xy=center(el)
    if(!info||info.hidden||!xy)return
    const b=live.byID.get(info.bone)
    const pin=b&&(info.tip?b.tip:b.base)
    let line=''
    if(b)line='<g fill="none" stroke-linecap="round"><path d="M'+xy+' L'+pin+'" stroke="#43333c" stroke-dasharray="3 5" stroke-width="1.7"/><path d="M'+b.base+' L'+b.tip+'" stroke="#3a2a3a" stroke-width="5"/><path d="M'+b.base+' L'+b.tip+'" stroke="#64e3c9" stroke-width="2.8"/><circle cx="'+pin[0]+'" cy="'+pin[1]+'" r="5" stroke="#382435" stroke-width="2" fill="#ffefb0"/></g>'
    el.innerHTML=line+'<g data-grab="part" transform="translate('+xy+')"><title>Переместить выбранную деталь</title><circle r="12" fill="transparent"/><circle r="8" fill="#f57b3d" stroke="#fff9ee" stroke-width="2"/><path d="M-4 0H4M0 -4V4" stroke="#3d2430" stroke-width="2" stroke-linecap="round"/></g>'
  }
  // Render each drawing in its current pose. An image document isolates the
  // SVG paint IDs from the stage and the other tiles, including clip paths.
  function preview(row,live){
    const original=row.node
    const box=original.getBBox(),matrix=Rig.svgTransform(original,new Map())
    const pts=[0,1,2,3].map(n=>Rig.getXY(matrix,[box.x+(n%2)*box.width,box.y+(n>>1)*box.height]))
    const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
    const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y
    const span=Math.max(16,w,h),pad=span*.1+2
    const svg=live.svg.cloneNode(false)
    svg.removeAttribute('style')
    svg.setAttribute('xmlns','http://www.w3.org/2000/svg')
    svg.setAttribute('viewBox',[x-pad,y-pad,w+2*pad,h+2*pad].join(' '))
    for(const def of live.svg.querySelectorAll('defs'))svg.append(def.cloneNode(true))
    const layer=original.cloneNode(true)
    layer.setAttribute('transform',Rig.attr(matrix))
    svg.append(layer)
    const info=live.parts.get(row.id),bone=live.byID.get(info.bone)
    if(bone){
      const [cx,cy]=info.tip?bone.tip:bone.base
      if(cx>=x-pad/2&&cy>=y-pad/2&&cx<=x+w+pad/2&&cy<=y+h+pad/2){
        const pin=document.createElementNS(svg.namespaceURI,'circle')
        for(const [k,v] of Object.entries({cx,cy,r:span*.046,fill:'#de392b',stroke:'#fff','stroke-width':span*.019}))pin.setAttribute(k,v)
        svg.append(pin)
      }
    }
    const image=new Image()
    image.alt=''
    image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg.outerHTML)
    return image
  }
  click('showSheet',()=>{
    stop()
    const {p,live}=state(),dialog=$('sheetDialog'),grid=$('sheetGrid')
    const rows=live.layers.filter(r=>!live.parts.get(r.id).hidden)
    grid.replaceChildren(...rows.map(row=>{
      const btn=document.createElement('button'),title=document.createElement('span'),label=document.createElement('small')
      title.textContent=partName(p.id,row.id)
      const binding=live.parts.get(row.id).bone
      label.textContent=binding==='root'?'Без кости':Rig.label(binding)
      btn.title=row.id
      btn.dataset.part=row.id
      press(btn,row.id===part)
      btn.append(preview(row,live),title,label)
      btn.onclick=()=>{dialog.close();pick(row.id);refresh()}
      return btn
    }))
    dialog.showModal()
    grid.scrollTop=0
  })
  on('sheetDialog','close',()=>$('sheetGrid').replaceChildren())
  function partsPanel(){
    const {p,live}=state()
    const info=live.parts.get(choosePart())
    if(!info)return
    const rows=live.layers.filter(r=>!live.parts.get(r.id).hidden).reverse()
    const list=$('partsList'),signature=p.id+'-'+rows.map(x=>x.id).join(',')
    if(list.dataset.list!==signature){
      list.dataset.list=signature
      list.replaceChildren(...rows.map(r=>{
        const btn=document.createElement('button')
        btn.dataset.part=r.id
        const title=document.createElement('span')
        title.textContent=partName(p.id,r.id)
        btn.append(title,document.createElement('small'))
        btn.onclick=()=>{stop();pick(r.id);refresh()}
        return btn
      }))
      makeVisible=true
    }
    rows.forEach((r,j)=>{
      const b=list.children[j],item=live.parts.get(r.id)
      press(b,r.id===part)
      b.lastChild.textContent=item.bone==='root'?'Без кости':Rig.label(item.bone)
      b.title=partName(p.id,r.id)+' · '+b.lastChild.textContent
      b.classList.toggle('changed',!!p.bindings?.[r.id])
      r.node.classList.toggle('picked',r.id===part)
      if(r.id===part&&makeVisible){
        if(b.offsetTop<list.scrollTop)list.scrollTop=b.offsetTop
        if(b.offsetTop+b.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=b.offsetTop+b.offsetHeight-list.clientHeight
      }
    })
    makeVisible=false
    const menu=$('bindBone'),ids=[...live.byID.keys()]
    if(!ids.includes(info.bone)&&info.bone!=='root')ids.push(info.bone)
    const tag=info.auto+':'+ids.join(',')
    if(menu.dataset.list!==tag){
      menu.dataset.list=tag
      menu.replaceChildren(new Option('Авто · '+Rig.label(info.auto),'auto'),new Option('Без кости','root'),...ids.map(id=>new Option(Rig.label(id),id)))
    }
    $('partCount').textContent=rows.length
    $('partTitle').textContent=partName(p.id,part)
    const custom=p.bindings?.[part]
    $('anchorEnds').hidden=!custom?.bone||!live.byID.has(info.bone)
    press($('bindStart'),!info.tip);press($('bindEnd'),info.tip)
    set('bindBone',custom?.bone||'auto')
    set('partX',show(info.shift[0]));set('partY',show(info.shift[1]))
    $('zeroPart').disabled=!custom?.x&&!custom?.y
    $('resetPart').disabled=!custom
    $('resetParts').disabled=!p.bindings
    $('showBone').disabled=!live.byID.has(info.bone)
    $('bindInfo').textContent=!custom?.bone?'Авто сохраняет исходное движение детали.':info.bone==='root'?'Деталь следует за всем героем.':live.byID.has(info.bone)?'Кость ведёт деталь в форме выбранного кадра.':'В этой позе кость отсутствует.'
  }
  on('bindBone','change',e=>{
    const id=e.target.value
    adjust(()=>{const {p,live,at}=state();Binding.attach(p,live,at,part,id)})
  })
  for(const [id,tip] of [['bindStart',false],['bindEnd',true]])click(id,()=>adjust(()=>{
    const {p,live,at}=state()
    Binding.attach(p,live,at,part,live.parts.get(part).bone,tip)
  }))
  click('snapPart',()=>adjust(()=>{
    const {p,live}=state(),info=live.parts.get(part),b=live.byID.get(info.bone)
    const pos=center($('handles')),pin=info.tip?b.tip:b.base
    Binding.move(p,part,info,...info.shift.map((n,i)=>n+pin[i]-pos[i]))
  }))
  for(const [i,id] of ['partX','partY'].entries())on(id,'change',e=>{
    const v=e.target.valueAsNumber
    if(!Number.isFinite(v))return refresh()
    adjust(()=>{
      const {p,live}=state(),info=live.parts.get(part)
      const pos=info.shift.slice();pos[i]=Motion.limit(v,-2048,2048)
      Binding.move(p,part,info,...pos)
    })
  })
  click('resetPart',()=>adjust(()=>Binding.reset(state().p,part)))
  click('resetParts',()=>adjust(()=>{delete state().p.bindings}))
  click('zeroPart',()=>adjust(()=>Binding.move(state().p,part,state().live.parts.get(part),0,0)))
  function selectLayer(id,scroll=true){
    stop()
    if(!state().live.layers.some(x=>x.id===id))return
    part=id;makeVisible=scroll;layerPanel()
  }
  function layerPanel(){
    const {live,p,at,selected}=state()
    const rows=[...live.layers].reverse()
    if(!rows.length)return
    if(!markedLayer()){
      const choice=rows.find(x=>x.id===selected)||rows.find(x=>x.node.dataset.joint===selected)||rows[0]
      part=choice.id;makeVisible=true
    }
    const current=markedLayer(),i=rows.indexOf(current)
    const visibleZ=Motion.depthAt(p,at)
    const allEvents=p.keys.filter(k=>Object.hasOwn(k.depth||{},part))
    const event=allEvents.filter(k=>k.at<=at).at(-1)
    const key=p.keys.find(k=>k.at===at)
    const list=$('layerList')
    const signature=p.id+'-'+rows.map(x=>x.id).join(',')
    if(list.dataset.list!==signature){
      makeVisible=true
      const y=list.scrollTop
      list.dataset.list=signature
      list.replaceChildren(...rows.map(r=>{
        const b=document.createElement('button'),grip=document.createElement('i'),label=document.createElement('span'),val=document.createElement('small')
        b.dataset.part=r.id
        grip.innerHTML=icon('grip');grip.className='grip';grip.title='Перетащите для изменения порядка'
        label.textContent=partName(p.id,r.id)
        b.title=label.textContent
        b.append(grip,label,val)
        return b
      }))
      list.scrollTop=y
    }
    rows.forEach((r,j)=>{
      const b=list.children[j]
      press(b,r===current)
      b.classList.toggle('custom',Object.hasOwn(visibleZ,r.id))
      b.classList.toggle('keyed',Object.hasOwn(key?.depth||{},r.id))
      b.lastChild.textContent=show(r.z)
      r.node.classList.toggle('picked',r===current)
    })
    if(makeVisible){
      const row=list.children[i]
      if(row.offsetTop<list.scrollTop)list.scrollTop=row.offsetTop
      else if(row.offsetTop+row.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=row.offsetTop+row.offsetHeight-list.clientHeight
      makeVisible=false
    }
    $('layerCount').textContent=rows.length
    $('layerTitle').textContent=partName(p.id,part)
    set('depthValue',show(current.z))
    press($('frameDepth'),keyed);press($('clipDepth'),!keyed)
    $('frameDepth').textContent='С кадра '+(at+1)
    $('upLayer').disabled=$('front').disabled=i===0
    $('downLayer').disabled=$('back').disabled=i===rows.length-1
    $('clearLayers').disabled=!p.depth&&!p.keys.some(k=>k.depth)
    $('resetLayer').disabled=keyed?!event:!allEvents.length&&p.depth?.[part]===undefined
    $('resetLayer').title=keyed?'Вернуть Z клипа с этого кадра':'Вернуть исходный Z на всём клипе'
    $('depthInfo').textContent=!keyed&&allEvents.length?'Правка заменит ключи Z этого слоя.':
      event&&event.depth[part]!==null?'Z с кадра '+(event.at+1)+' · исходный '+current.auto:
      'Исходный Z '+current.auto+' · выше значит ближе'
  }
  function setOrder(id,z){
    makeVisible=true
    adjust(()=>{const {p,at}=state();Motion.setDepth(p,at,id,z,keyed)})
  }
  function reorder(index){
    const {live}=state()
    const rows=[...live.layers].reverse()
    const from=rows.findIndex(x=>x.id===part)
    if(from<0||index<0||index>=rows.length||index===from)return
    const item=rows.splice(from,1)[0]
    const before=rows[index-1],after=rows[index]
    let z=!before?Math.max(after.z+10,1000):!after?Math.min(before.z-10,-1000):Math.round((before.z+after.z)*500)/1000
    if((!before||z<before.z)&&(!after||z>after.z)&&Math.abs(z)<=99999)return setOrder(part,z)
    // Equal manual levels leave no gap. Allocate space just for the tied run.
    rows.splice(index,0,item)
    let lo=index,hi=index
    while(lo>0&&rows[lo-1].z===before?.z)lo--
    while(hi<rows.length-1&&rows[hi+1].z===after?.z)hi++
    const top=rows[lo-1]?.z??99999,bottom=rows[hi+1]?.z??-99999
    const step=Math.min(10,(top-bottom)/(hi-lo+2))
    const first=Motion.limit((before?.z??after.z)+step*(index-lo),bottom+step*(hi-lo+1),top-step)
    makeVisible=true
    adjust(()=>{
      const {p,at}=state()
      for(let j=lo;j<=hi;j++)Motion.setDepth(p,at,rows[j].id,first-step*(j-lo),keyed)
    })
  }
  click('clipDepth',()=>{stop();keyed=false;layerPanel()})
  click('frameDepth',()=>{stop();keyed=true;layerPanel()})
  click('clearLayers',()=>adjust(()=>{
    const {p}=state()
    delete p.depth
    p.keys=p.keys.filter(k=>!k.depthOnly)
    for(const k of p.keys)delete k.depth
  }))
  click('resetLayer',()=>setOrder(part,null))
  on('depthValue','change',e=>{
    const v=e.target.valueAsNumber
    if(!Number.isFinite(v))return refresh()
    setOrder(part,Motion.limit(v,-99999,99999))
  })
  for(const action of ['front','upLayer','downLayer','back'])click(action,()=>{
    const rows=[...state().live.layers].reverse()
    const i=rows.findIndex(x=>x.id===part)
    reorder({front:0,back:rows.length-1,upLayer:i-1,downLayer:i+1}[action])
  })
  on('art','click',e=>{
    if(state().mode!=='layers')return
    const id=e.target.closest('g[data-part]')?.dataset.part
    if(id)selectLayer(id)
  })
  const list=$('layerList')
  on('layerList','click',e=>{
    if(e.target.closest('.grip'))return
    const row=e.target.closest('button[data-part]')
    if(row)selectLayer(row.dataset.part,false)
  })
  on('layerList','pointerdown',e=>{
    if(!e.target.closest('.grip')||drag||e.button!==0)return
    e.preventDefault()
    selectLayer(e.target.closest('button').dataset.part,false)
    drag={pointer:e.pointerId,index:null}
    list.setPointerCapture(e.pointerId)
  })
  on('layerList','pointermove',e=>{
    if(!drag||e.pointerId!==drag.pointer)return
    const r=list.getBoundingClientRect(),h=list.firstChild.offsetHeight
    if(e.clientY<r.top+12)list.scrollTop-=h*.45
    if(e.clientY>r.bottom-12)list.scrollTop+=h*.45
    drag.index=Motion.limit(Math.floor((list.scrollTop+e.clientY-r.top)/h),0,list.children.length-1)
    for(const [i,b] of [...list.children].entries())b.classList.toggle('drop',i===drag.index)
  })
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])on('layerList',ev,e=>{
    if(!drag||e.pointerId!==drag.pointer)return
    const {index}=drag;drag=null
    for(const b of list.children)b.classList.remove('drop')
    if(ev==='pointerup'&&index!==null)reorder(index)
  })
  function view(){
    const {mode}=state()
    $('posePanel').hidden=mode==='rig'||mode==='layers'||mode==='parts'
    $('rigPanel').hidden=mode!=='rig'
    $('partsPanel').hidden=mode!=='parts'
    $('layersPanel').hidden=mode!=='layers'
    $('board').dataset.mode=mode
  }
  function controls(){
    const {mode}=state()
    if(mode==='rig')rigPanel()
    if(mode==='parts')partsPanel()
    if(mode==='layers')layerPanel()
  }
  function reset(){
    side='start';part=null;keyed=false;makeVisible=true;pointChoice=null
  }
  return {view,controls,drawPoints,activeSide,point,reset,withArt,partHandles,pick,choosePart}
}
})()
