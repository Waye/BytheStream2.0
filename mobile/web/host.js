// All foreground views observe a single native session. No audio or queue timers live in the page.
;(()=>{
 const apple=window.webkit?.messageHandlers?.stream
 const android=window.StreamAndroid
 if(!apple&&!android)return
 document.documentElement.classList.add('native')
 const pending=new Map()
 let n=0,token='',revision=0,previous='',loading=false,polling=false
 let position=0,duration=0,paused=true,seekUntil=0
 window.streamReply=(id,ok,value)=>{
  const callback=pending.get(id)
  if(callback){pending.delete(id);callback[ok?'resolve':'reject'](value)}
 }
 function send(op,data={}){
  if(apple)return apple.postMessage({op,data})
  return new Promise((resolve,reject)=>{
   pending.set(++n,{resolve,reject})
   try{android.send(n,JSON.stringify({op,data}))}catch(e){pending.delete(n);reject(e)}
  })
 }
 const quiet=(op,data)=>send(op,data).catch(()=>msg('操作未完成，请重试'))
 const audio={
  get currentTime(){return position},get duration(){return duration},get paused(){return paused},
  set currentTime(s){
   position=+s||0;seekUntil=0
   if(token){seekUntil=Date.now()+350;quiet('seek',{value:position})}
  },
  set playbackRate(rate){sync()},
  pause(){paused=true;quiet('pause')},addEventListener(){}
 }
 const lookups=new Map()
 async function url(id){
  const a=D.audio[id]
  if(S.offline[id])return 'offline'
  if(a.remote)return a.remote
  if(a.url)return a.url
  if(!lookups.has(id))lookups.set(id,send('lookup',{url:a.lookup})
   .then(raw=>a.url=resolveAudio(JSON.parse(raw))).finally(()=>lookups.delete(id)))
  return lookups.get(id)
 }
 function queue(){
  const ids=S.queue.filter(id=>D.audio[id])
  if(!ids.includes(sound))ids.unshift(sound)
  const index=ids.indexOf(sound)
  const items=ids.map(id=>{
   const d=D.articles[id],a=D.audio[id]
   return {id,title:d.title,author:d.author||'溪水旁',art:d.art||'lyre',url:S.offline[id]?'offline':a.remote||a.url||''}
  })
  return {items,index,token,rate:S.rate,repeat:S.repeat,shuffle:S.shuffle,sleep:S.sleep}
 }
 function sync(){
  if(!token||!sound||loading)return
  const key=JSON.stringify([token,S.queue,offlineRevision,S.rate,S.repeat,S.shuffle,S.sleep])
  if(previous===key)return
  previous=key
  const rev=++revision, q=queue()
  quiet('queue',q)
  // Resolve only queued chapters, starting at the one adjacent to the current track.
  const unresolved=[...q.items.slice(q.index+1),...q.items.slice(0,q.index).reverse()].filter(a=>!a.url)
  ;(async()=>{
   for(const track of unresolved){
    if(rev!==revision)return
    try{await url(track.id)}catch{continue}
    if(rev===revision)await quiet('queue',queue())
   }
  })()
 }
 function stop(){
  token='';revision++;seekUntil=0;paused=true;loading=false;quiet('stop')
 }
 function historyEntry(id){S.recent=[id,...S.recent.filter(t=>t!==id)].slice(0,80);save()}
 async function play(id,toggle){
  const seq=++playbackToken
  if(D.articles[id]?.kind==='bible')S.voice=D.articles[id].voice
  if(sound===id&&token&&!loading){
   paused=toggle&&!paused;S.playing=!paused
   await quiet(paused?'pause':'play')
   render();return
  }
  if(sound)remember()
  if(token){token='';revision++;seekUntil=0;audio.pause()}
  if(!S.queue.includes(id))S.queue.push(id)
  paused=true;loading=true;S.current=id;sound='';S.playing=false;S.showMini=true
  S.elapsed=position=S.positions[id]||0;S.duration=duration=D.audio[id].sec
  // Fast local starts need only one frame. Show pending UI for slower network lookups.
  const pendingUI=setTimeout(()=>{if(seq===playbackToken&&loading)render()},160)
  try{
   await url(id)
   if(seq!==playbackToken)return
   sound=id;token=uid()
   await send('load',{...queue(),position})
   if(seq!==playbackToken)return
   loading=false;paused=false;S.playing=true;historyEntry(id);render()
  }catch{
   if(seq===playbackToken){stop();sound='';audioError(id)}
  }finally{clearTimeout(pendingUI)}
 }
 async function poll(initial=false){
  if(polling||document.hidden||loading||dragging||(!initial&&!token))return
  polling=true
  const ver=playbackToken,session=token
  try{
   const raw=await send('state')
   if(ver!==playbackToken||session!==token||loading||dragging)return
   if(!raw){
    if(session&&!android){token='';sound='';S.playing=false;paused=true;render()}
    if(session&&android&&++emptyCount>=4){token='';sound='';S.playing=false;paused=true;render()}
    return
   }
   emptyCount=0
   const s=JSON.parse(raw)
   if(!D.audio[s.id]||(!initial&&s.token!==token))return
   token=s.token
   if(s.error){stop();sound='';audioError(s.id);return}
   if(s.id===sound&&Date.now()<seekUntil)return
   const change=s.id!==sound||S.playing!==s.playing||(!duration&&s.duration>0)
   if(sound!==s.id){
    if(sound)S.positions[sound]=0
    if(S.current!==s.id)S.rate=1
    if(initial&&[.75,1,1.25,1.5,2].includes(s.rate))S.rate=s.rate
    S.current=sound=s.id
    const d=D.articles[s.id]
    if(d.kind==='bible')S.voice=d.voice
    historyEntry(sound)
   }
   S.showMini=true;S.playing=s.playing;paused=!s.playing
   if(!s.loading)position=!s.playing&&s.duration>0&&s.duration-s.position<1?0:s.position
   duration=s.duration||D.audio[sound].sec
   S.elapsed=position;S.duration=duration
   if(!s.playing && Math.floor(position)!==S.positions[sound]){remember();save()}
   if(change)render()
   updateAudio()
   if(s.playing&&duration>0&&duration-position<=2&&S.positions[sound]>0){S.positions[sound]=0;save()}
  }catch{}finally{polling=false}
 }
 let emptyCount=0,paper=""
 window.streamBack=()=>{
  if(sheet.open)sheet.close()
  else if($('modal').open)$('modal').close()
  else if(S.immersive)setImmersive(false)
  else if(S.page!=='home'||stack.length)back()
  else return false
  return true
 }
 // @preview-only-start
 let devIP='',revisionID='',checking=false,status='',request=0,nextTry=0,failures=0
 const addressKey='stream-preview-host'
 function report(phase){
  if(status===phase)return
  status=phase
  const version=globalThis.streamRevision||'legacy'
  send('debug',{message:'Preview '+phase+' '+version}).catch(()=>{})
  if(phase==='applied'||phase==='connected')msg((phase==='applied'?'界面已更新':'开发预览已连接')+' · '+version)
 }
 function returnAfterUpdate(){
  devIP=payload.preview?.host||''
  revisionID=payload.preview?.id||''
  try{devIP=localStorage.getItem(addressKey)??devIP}catch{}
  try{
   const state=JSON.parse(sessionStorage.getItem('stream-route'))
   sessionStorage.removeItem('stream-route')
   if(!state)return
   stack=state.stack
   go(state.route.page,state.route,'replace')
   devIP=state.ip
   if(devIP){
    revisionID=state.revision
    report('applied')
   }
  }catch{}
 }
 function busy(){
  return document.hidden||S.playing||S.immersive||loading||dragging||gesture||stationAnimation||heldControl||brandTimer||Date.now()<suppressTap||sheet.open||$('modal').open||document.activeElement?.matches?.('input,textarea,select')||S.loading||connecting||pendingDownloads.size
 }
 async function check(force=false){
  if(!globalThis.streamDev||checking||(!devIP&&!force)||(!force&&(Date.now()<nextTry||busy())))return
  checking=true
  const ip=devIP,seq=request
  try{
   const result=await send('preview',{ip,id:revisionID})
   if(seq!==request)return
   if(result==='unavailable')throw Error('offline')
   failures=nextTry=0
   if(!result){if(status!=='applied')report('connected');return}
   if(ip&&busy()){revisionID='';return}
   remember();save()
   sessionStorage.setItem('stream-route',JSON.stringify({ip,revision:result,route:where(),stack}))
   location.reload()
  }catch{
   if(seq!==request)return
   report('offline')
   nextTry=Date.now()+Math.min(30000,1500*2**Math.min(5,failures++))
   if(force)msg('未连接，请检查 Mac 预览服务和 Wi-Fi')
  }finally{
   checking=false
   if(seq!==request)check(true)
  }
 }
 // @preview-only-end
 window.StreamHost={audio,play,sync,stop,
  haptic(kind,level){return send('haptic',{kind,level}).catch(()=>false)},
  immersive(value){send('immersive',{value}).catch(()=>{})},
  // @preview-only-start
  traceDrag(message){send('debug',{message:'Drag '+message}).catch(()=>{})},
  preview(){
   const label=!devIP?'已关闭':status==='offline'?'未连接，正在重试':status==='connected'||status==='applied'?'已连接':'等待连接'
   dialog('开发预览','<p>'+label+' · '+escapeXML(globalThis.streamRevision||'')+'</p><p>同一 Wi-Fi 下自动重连，只接受这台 Mac 签名的界面。可随时恢复内置版本并关闭自动连接。</p><input id="devAddress" inputmode="decimal" placeholder="Mac 的局域网 IPv4 地址" value="'+escapeXML(devIP||payload.preview?.host||'')+'">'+btn('devStart','连接并自动刷新')+(devIP?btn('devStop','恢复内置界面'):''))
  },
  connect(ip){
   if(ip&&!/^(?:10\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)[\d.]+$/.test(ip))return msg('请输入局域网 IPv4 地址')
   if(!globalThis.streamDev)return
   try{localStorage.setItem(addressKey,ip)}catch{}
   devIP=ip;status='';request++;nextTry=failures=0;check(true)
  },
  // @preview-only-end
  theme(value){
   if(value!==paper&&/^#[\da-f]{6}$/i.test(value)){
    paper=value
    quiet('theme',{color:parseInt(value.slice(1),16)})
   }
  },
  start(){
   // @preview-only-start
   if(globalThis.streamDev){returnAfterUpdate();if(!status)report('bundled');check();setInterval(()=>check(),1700)}
   // @preview-only-end
   // Older native shells safely ignore this capability query after a JS reload.
   send('hasHaptics').then(flag=>{
    S.heavyTouch=flag==='3'
    S.variableTouch=flag==='2'||S.heavyTouch
    S.hasHaptics=flag==='1'||S.variableTouch
    S.touchStatus=S.hasHaptics?'可用':flag==='0'?'无马达':'需更新'
   }).catch(()=>{S.touchStatus='需更新'}).finally(()=>{if(S.page==='profile')render()})
   save();poll(true);setInterval(()=>poll(),400)
   document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll(!token)})
  },
  share:text=>quiet('share',{text}),
  keys:async()=>JSON.parse(await send('list')),
  remove:id=>send('remove',{id}),
  async download(id,signal){
   const source=await url(id)
   if(signal.aborted)throw Error('cancelled')
   signal.addEventListener('abort',()=>quiet('cancel',{id}),{once:true})
   return send('download',{id,url:source})
  }
 }
})()
