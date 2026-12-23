// In a fresh browser test profile. No audio files, notes or network are needed.
(()=>{
 if(S.online||S.playing||sheet.open||S.immersive)throw Error('Start with a fresh offline session')
 const assert=(ok,info)=>{if(!ok)throw Error(info)}
 const saved={...S},wasSound=sound,route=where(),oldStack=stack.slice(),log=[]
 try{
  Object.assign(S,{page:'shelf',showMini:false,prefersStill:false})
  render(0)
  const x=winW*.86,y=winH*.54,w=measured.area
  window.streamPan(0,x,y,-w*.12,0)
  window.streamPan(1,x,y,-w*.42,0)
  const a=view.getBoundingClientRect(),b=stationSlide.getBoundingClientRect()
  assert(a.left<0&&b.left<winW*ratio&&Math.abs(a.right-b.left)<2,'no live drag')
  log.push(['drag',a.left,b.left])
  window.streamPan(3,x,y,-w*.42,0)
  assert(!stationSlide&&S.page==='shelf'&&!pageBelt.style.transform,'drag cancelled')
  S.prefersStill=true
  window.streamPan(0,x,y,-w*.13,0);window.streamPan(1,x,y,-w*.33,0)
  assert(Math.abs(view.getBoundingClientRect().right-stationSlide.getBoundingClientRect().left)<2&&view.getBoundingClientRect().left<0,'reduced motion tracking')
  window.streamPan(2,x,y,-w*.33,0)
  assert(!stationSlide&&S.page==='shelf'&&!pageBelt.style.transform,'snap back')
  S.prefersStill=false;log.push('reduced mode .33')
  suppressTap=0 // In real use the prior gesture squelches clicks for 340 ms.
  const logo=document.querySelector('[data-action="brand"]')
  logo.dispatchEvent(new MouseEvent('click',{bubbles:true}))
  logo.dispatchEvent(new MouseEvent('click',{bubbles:true}))
  assert(S.page==='shelf'&&S.immersive&&!measured.rail&&!measured.topH&&!measured.footH,'immersive')
  exitButton.click()
  assert(!S.immersive&&measured.topH>0,'exit')
  log.push('immersive')
  S.page='player';sound=S.current='welcome';S.duration=100;S.elapsed=0
  render(0)
  const button=view.querySelector('[data-action^="play:"]')
  const event=(name,clientX)=>new PointerEvent(name,{clientX,clientY:150,isPrimary:true,pointerId:1,pointerType:'touch',bubbles:true})
  button.dispatchEvent(event('pointerdown',125))
  assert(heldControl?.icon.getAnimations().length>0,'no glyph animation')
  button.dispatchEvent(event('pointerup',125))
  log.push('bounce')
  S.prefersStill=true
  button.dispatchEvent(event('pointerdown',120))
  assert(heldControl.still&&heldControl.animation.effect.getKeyframes()[0].opacity,'reduce motion press')
  button.dispatchEvent(event('pointerup',120))
  S.prefersStill=false;log.push('still press')
  const hit=view.querySelector('[data-action="seek"]'),box=hit.getBoundingClientRect()
  hit.setPointerCapture=()=>{}
  const start=audio.currentTime
  hit.dispatchEvent(event('pointerdown',box.x+box.width*.1))
  hit.dispatchEvent(event('pointermove',box.x+box.width*.73))
  assert(document.querySelector('#screen output')&&dragging&&audio.currentTime===start,'seek while moving')
  hit.dispatchEvent(event('pointerup',box.x+box.width*.73))
  assert(!document.querySelector('#screen output')&&!dragging&&Math.abs(S.elapsed-73)<.05,'seek')
  const dot=hit.previousElementSibling
  assert(Math.abs(dot.getAttribute('cx')-Number(hit.getAttribute('x'))-Number(hit.getAttribute('width'))*.73)<1,'thumb mismatch')
  log.push('seek .73')
  return JSON.stringify(log)
 }finally{stopSlide();cancelBrand();cancelScrub?.();Object.assign(S,saved);sound=wasSound;stack=oldStack;render(route.scroll)}
})()
