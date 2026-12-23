// Run in the console of a disposable local test profile. No audio is requested.
// Check that repeated playback state and rate changes keep live picture nodes.
(()=>{
 const saved={...S},position=view.scrollTop
 const results=[]
 if(S.playing||S.online||sheet.open)throw Error('Start on a fresh local page with no audio or dialog')
 try{
  Object.assign(S,{current:'welcome',showMini:true,playing:true,recent:['welcome']})
  for(const p of ['home','player','listen','reader','study','atlas']){
   Object.assign(S,{page:p,id:'85:11_li_s',audioTab:0})
   render(0)
   const root=view.firstElementChild,images=Array.from(view.querySelectorAll('image'))
   const earth=document.querySelector('#earth'),bar=document.querySelector('#foot svg')
   const y=view.scrollTop=Math.min(72,Math.max(0,view.scrollHeight-view.clientHeight))
   for(let i=0;i<12;i++){
    S.playing=!S.playing;S.rate=i%2?1.25:1;render()
    if(root!==view.firstElementChild||images.some(im=>!im.isConnected)||
      (earth&&earth!==document.querySelector('#earth'))||(bar&&bar!==document.querySelector('#foot svg'))||
      Math.abs(y-view.scrollTop)>1)throw Error('Unexpected replacement on '+p)
   }
   results.push({page:p,pictures:images.length,iterations:12})
  }
  return JSON.stringify(results)
 }finally{Object.assign(S,saved);render(position)}
})()
