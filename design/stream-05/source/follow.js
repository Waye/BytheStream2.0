// Playback highlighting is transient. Selection, notebook keys and permanent marks stay untouched.
let utteranceEpoch=0, utterance=null, lastCue=0, cueKey='', cueSheet=[], cueNodes=new Map()
function followingChapter(){
 const t=D.articles[S.current]
 return S.page==='study'&&(!!S.spoken||(t?.kind==='bible'&&t.b===S.book&&t.c===S.chapter&&t.voice===S.voice&&(S.playing||S.elapsed>0)))
}
function cueNumber(){
 if(S.spoken)return S.spoken
 if(!followingChapter())return 0
 if(cueKey!==S.current){
  cueKey=S.current
  cueSheet=ScriptureSync.cues(ScriptureSync.pair(D.scripture[0][S.book-1][S.chapter-1],D.scripture[2][S.book-1][S.chapter-1],S.book,S.chapter),S.voice)
 }
 return ScriptureSync.at(cueSheet,S.elapsed,S.duration)
}
function syncRead(mounted=false,force=false){
 const button=$('catchUp')
 if(mounted){
  cueNodes.clear()
  if(S.page==='study')for(const el of view.querySelectorAll('[data-verse]'))cueNodes.set(Number(el.getAttribute('data-verse')),el)
  lastCue=0
  button.style.bottom=(measured.footH+12)+'px'
  const cx=measured.rail+measured.area/2,stop=$('stopVoice')
  button.style.left=(cx+(S.spoken?54:0))+'px'
  stop.hidden=!S.spoken;stop.style.bottom=button.style.bottom;stop.style.left=(cx-73)+'px'
 }
 const next=cueNumber()
 button.hidden=!(next&&S.follow&&S.manual)
 if(!next&&!lastCue)return
 if(next===lastCue&&!force)return
 cueNodes.get(lastCue)?.setAttribute('opacity','0')
 cueNodes.get(next)?.setAttribute('opacity','1')
 lastCue=next
 const row=measured.verseRows?.[next]
 if(!row||!S.follow||S.manual||sheet.open||document.hidden)return
 const height=view.clientHeight,origin=view.scrollTop
 const top=Math.max(0,row.top-Math.max(16,(height-row.height)*.37))
 if(force||row.top<origin+15||row.top+row.height>origin+height*.76){
  if(typeof view.scrollTo==='function')view.scrollTo({top,behavior:motionOff()||mounted||dragging?'instant':'smooth'})
  else view.scrollTop=top
 }
}
function holdFollow(){
 if(!S.follow||!followingChapter())return
 S.manual=true
 $('catchUp').hidden=false
}
for(const event of ['wheel','touchmove'])view.addEventListener(event,holdFollow,{passive:true})
document.addEventListener('keydown',e=>{
 if(['ArrowUp','ArrowDown','PageUp','PageDown','Home','End'].includes(e.key))holdFollow()
})
function stopSpoken(){
 if(!utterance&&!S.spoken)return
 ++utteranceEpoch;utterance=null;S.spoken=0;window.speechSynthesis?.cancel()
}
function startSpoken(){
 const engine=window.speechSynthesis
 if(!engine||typeof window.SpeechSynthesisUtterance!=='function'){msg('此浏览器不支持逐节朗读，可用上方的整章录音');return}
 const lang=S.voice,locale=lang==='en'?'en-US':'zh-CN'
 const rows=ScriptureSync.pair(D.scripture[0][S.book-1][S.chapter-1],D.scripture[2][S.book-1][S.chapter-1],S.book,S.chapter)
 const list=rows.filter(r=>r.v>=S.verse&&r[lang]&&!r[lang].startsWith('〔'))
 if(!list.length){msg('本节没有独立译文');return}
 const voices=engine.getVoices?.()||[]
 const voice=voices.find(v=>v.localService&&v.lang===locale)||voices.find(v=>v.lang===locale)||voices.find(v=>v.lang.startsWith(lang))
 ++playbackToken;remember();audio.pause();S.playing=false;S.manual=false
 const epoch=++utteranceEpoch
 function next(i){
  if(epoch!==utteranceEpoch)return
  if(!list[i]){stopSpoken();render();return}
  const u=utterance=new window.SpeechSynthesisUtterance(list[i][lang])
  u.lang=locale;u.rate=S.rate;if(voice)u.voice=voice
  u.onstart=()=>{
   if(epoch!==utteranceEpoch)return
   const first=!S.spoken
   S.spoken=list[i].v
   if(first)render();else syncRead()
  }
  u.onend=()=>next(i+1)
  u.onerror=()=>{if(epoch===utteranceEpoch){stopSpoken();render();msg('朗读不可用，请检查设备上的语音包')}}
  engine.speak(u)
 }
 next(0)
}
window.addEventListener('pagehide',stopSpoken)
