const FPS_STORAGE_KEY='coffee-ritual:show-fps';
const STORAGE_KEY='coffee-ritual:graphics-quality';
const LABELS={low:'Низкое',medium:'Среднее',high:'Высокое',ultra:'Ультра'};
const valid=level=>Object.hasOwn(LABELS,level);

// Storage can be blocked in a private tab or an embedded browser. The game still
// starts at Medium and the controls continue to work for the current session.
export function readQuality(storage) {
  try {
    const level=(storage??globalThis.localStorage)?.getItem(STORAGE_KEY);
    return valid(level)?level:'medium';
  } catch (_) { return 'medium'; }
}

export function createQualitySettings({level='medium',onChange=()=>{},onFpsChange=()=>{},onOpenChange=()=>{},documentRef=document,storage}={}) {
  const root=documentRef.getElementById('quality-controls');
  if(!root?.querySelector)return {setLevel(){},dispose(){}};
  const toggle=root.querySelector('#quality-toggle'),panel=root.querySelector('#quality-panel');
  const fpsInput=root.querySelector('#show-fps');
  const value=root.querySelector('#quality-value'),inputs=[...root.querySelectorAll('input[name="graphics-quality"]')];
  let current=valid(level)?level:'medium',open=false;
  const listeners=[];
  function listen(target,type,handler){target.addEventListener(type,handler);listeners.push(()=>target.removeEventListener(type,handler));}
  function setLevel(next){
    current=valid(next)?next:'medium';
    value.textContent=LABELS[current];
    toggle.setAttribute('aria-label','Настройки');
    for(const input of inputs)input.checked=input.value===current;
  }
  function setOpen(next,restoreFocus=false){
    open=next;panel.hidden=!open;toggle.setAttribute('aria-expanded',String(open));
    if(open)inputs.find(input=>input.value===current)?.focus({preventScroll:true});
    else if(restoreFocus)toggle.focus({preventScroll:true});
    onOpenChange(open);
  }
  listen(toggle,'click',()=>setOpen(!open));
  listen(root,'pointerdown',event=>event.stopPropagation());
  listen(root,'keydown',event=>{
    event.stopPropagation();
    if(event.key==='Escape'&&open){event.preventDefault();setOpen(false,true);}
  });
  listen(documentRef,'pointerdown',event=>{if(open&&!root.contains(event.target))setOpen(false);});
  listen(documentRef,'keydown',event=>{
    if(event.key==='Escape'&&open){event.preventDefault();setOpen(false,true);}
  });
  listen(root,'focusout',event=>{if(open&&event.relatedTarget&&!root.contains(event.relatedTarget))setOpen(false);});
  for(const input of inputs)listen(input,'change',()=>{
    if(!input.checked||!valid(input.value)||input.value===current)return;
    const next=input.value;
    onChange(next);
    setLevel(next);
    try {(storage??globalThis.localStorage)?.setItem(STORAGE_KEY,next);} catch (_) { /* Session selection still applies. */ }
  });
  if(fpsInput){
    try{fpsInput.checked=(storage??globalThis.localStorage)?.getItem(FPS_STORAGE_KEY)==='1';}
    catch{fpsInput.checked=false;}
    onFpsChange(fpsInput.checked);
    listen(fpsInput,'change',()=>{
      const enabled=fpsInput.checked;
      onFpsChange(enabled);
      try{(storage??globalThis.localStorage)?.setItem(FPS_STORAGE_KEY,enabled?'1':'0');}
      catch{ /* The current session still uses this choice. */ }
    });
  }
  setLevel(current);root.hidden=false;
  return {setLevel,dispose(){for(const remove of listeners)remove();root.hidden=true;}};
}
