// The desktop preview reads a tiny local build marker. No extra server, no LAN access.
// Load only alongside the development app on this Mac, never on a hosted release.
;(()=>{
 if(!globalThis.streamDev||globalThis.StreamHost||typeof location==='undefined')return
 if(location.protocol!=='file:'&&!['localhost','127.0.0.1','[::1]'].includes(location.hostname))return
 const name='stream-desktop-route'
 const label='溪水旁 · 网页预览 · '+globalThis.streamRevision
 document.title=label
 try{
  const prior=JSON.parse(sessionStorage.getItem(name))
  sessionStorage.removeItem(name)
  if(prior&&prior.next===globalThis.streamRevision){
   stack=prior.stack
   go(prior.route.page,prior.route,'replace')
  }
 }catch{}
 let loading=false,refreshing=false
 function busy(){
  return S.immersive||stationAnimation||heldControl||brandTimer||Date.now()<suppressTap||sheet.open||$('modal').open||pendingDownloads.size||dragging||gesture||
   S.loading||connecting||utterance||S.spoken||(!audio.paused&&!audio.ended&&!audio.error)||document.activeElement?.matches?.('input,textarea,select,[contenteditable]')
 }
 function probe(){
  if(refreshing||loading||busy())return
  const tag=document.createElement('script')
  tag.src='revision.js?at='+Date.now()
  loading=true
  tag.onload=()=>{loading=false;tag.remove();if(document.title!==label)document.title=label}
  tag.onerror=()=>{loading=false;tag.remove();document.title=label+' · 等待构建'}
  document.head.appendChild(tag)
 }
 globalThis.streamDesktopBuild=next=>{
  if(refreshing||busy()||next===globalThis.streamRevision||!/^[a-f0-9]{10}$/.test(next))return
  remember();save()
  try{sessionStorage.setItem(name,JSON.stringify({next,route:where(),stack}))}catch{}
  refreshing=true
  location.reload()
 }
 setInterval(probe,1700)
 // A covered Chrome window can suspend timers. Check immediately when it returns.
 window.addEventListener('focus',probe)
 window.addEventListener('pageshow',probe)
 document.addEventListener('visibilitychange',probe)
})()
