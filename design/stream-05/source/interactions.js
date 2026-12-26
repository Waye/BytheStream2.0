const sheet=$('sheet'),reduced=window.matchMedia('(prefers-reduced-motion: reduce)'),mount=$('mount'),canvas=$('fx');
let device='auto',winW=0,winH=0,oldPage='',lastNotice=Date.now(),clockRequest=0,bibleRequest=0,writeOK=true,lastSavedSec=-1,scrolledTimer,dragging=false;
const notesKey='stream05-journal'
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2)
const model=/iPad/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1)?'iPad':/iPhone/.test(navigator.userAgent)?'iPhone':/Android/.test(navigator.userAgent)?'Android':/Mac/.test(navigator.userAgent)?'Mac':/Windows/.test(navigator.userAgent)?'Windows':'浏览器'
if(S.deviceLabel==='此设备')S.deviceLabel=model+' · '+uid().slice(-5).toUpperCase()
let journalRaw=null
try{
 journalRaw=localStorage.getItem(notesKey)
 if(journalRaw){
  const data=JSON.parse(journalRaw);if(!Array.isArray(data.notes)||!data.marks)throw Error()
  S.notes=data.notes;S.marks=data.marks
 }else{
  const old=JSON.parse(localStorage.getItem('stream04-journal')||'{}')
  S.notes=Object.values(old).filter(n=>n.body?.trim()).map(n=>({...n,id:uid(),device:S.deviceLabel,quote:D.scripture[0][n.b-1]?.[n.c-1]?.[n.v-1]||''}))
 }
}catch{writeOK=false}
function storeNotes(){
 try{
  if(!writeOK||journalRaw!==localStorage.getItem(notesKey))throw Error()
  const raw=JSON.stringify({notes:S.notes,marks:S.marks});localStorage.setItem(notesKey,raw);journalRaw=raw;return true
 }catch{writeOK=false;msg('本机存储不可用或有其他窗口改动，请导出备份');return false}
}
let brandTimer=0,exitButton,barClones=[]
function cancelBrand(){clearTimeout(brandTimer);brandTimer=0}
function brandTap(e){
 if(e?.type==='keydown'){cancelBrand();return act('home')}
 if(brandTimer){cancelBrand();return setImmersive(true)}
 brandTimer=setTimeout(()=>{brandTimer=0;act('home')},295)
}
function setImmersive(on,redraw=true){
 if(!!S.immersive===on)return
 cancelBrand()
 if(gesture)gestureEnd(true)
 stopSlide()
 const y=view.scrollTop,root=$('screen')
 barClones.forEach(b=>b.remove());barClones=[]
 const bars=[[$('head'),'translateY(-105%)'],[$('foot'),'translateY(105%)'],[$('side'),'translateX(-105%)']]
 function retract(node,away){
  if(!node.firstElementChild||!node.animate)return
  let bar=node
  if(on){
   bar=node.cloneNode(true)
   bar.removeAttribute('id')
   bar.inert=true;bar.setAttribute('aria-hidden','true')
   Object.assign(bar.style,{position:'absolute',top:node.offsetTop+'px',left:node.offsetLeft+'px',background:measured.paper,zIndex:6,pointerEvents:'none'})
   root.appendChild(bar);barClones.push(bar)
   setTimeout(()=>bar.remove(),290)
  }
  const frames=[{transform:'translate(0,0)'},{transform:away}]
  bar.animate(on?frames:frames.reverse(),{duration:238,easing:easeOut})
 }
 if(on&&!motionOff())for(const b of bars)retract(...b)
 S.immersive=on
 exitButton?.remove();exitButton=null
 if(on&&document.createElement){
  exitButton=document.createElement('button')
  exitButton.type='button'
  exitButton.setAttribute('aria-label','退出全屏')
  exitButton.dataset.action='immersive'
  exitButton.style.cssText='position:absolute;right:6px;bottom:8px;z-index:7;width:44px;height:44px;padding:6px;border:0;border-radius:50%;color:#fff6e9;background:transparent;touch-action:manipulation'
  exitButton.innerHTML='<svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true"><circle r="16" cx="16" cy="16" fill="#103144" opacity=".82"/><path d="M7 13h6V7m6 0v6h6M7 19h6v6m6 0v-6h6" stroke="currentColor" fill="none" stroke-width="1.7"/></svg>'
  root.appendChild(exitButton)
 }
 host?.immersive(on)
 if(!host&&on&&document.fullscreenEnabled&&!document.fullscreenElement){
  document.documentElement.requestFullscreen?.().catch(()=>{})
 }else if(!host&&!on&&document.fullscreenElement===document.documentElement)document.exitFullscreen?.().catch(()=>{})
 if(!redraw)return
 render(y)
 if(!on&&!motionOff())for(const b of bars)retract(...b)
 feedback('tap')
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&S.immersive)setImmersive(false)})
// In a WebView the app owns the system bars. Drop this temporary state on reload.
window.addEventListener('pagehide',()=>{if(S.immersive)host?.immersive(false)})
let lastFeedback=-Infinity
function feedback(kind,level=.5){
 if(kind!=='drag')stopBeats()
 if(!host||!S.hasHaptics||S.haptics===false||document.hidden)return
 const now=Date.now()
 if(now-lastFeedback<(kind==='drag'?58:47))return
 lastFeedback=now
 const force=kind==='drag'?Math.min(1,.56+.63*level):kind==='tick'?.78:1
 return host.haptic(kind==='drag'&&!S.variableTouch?'tick':kind,S.lightTouch?force*.44:force)
}
let beatTimers=[]
function stopBeats(){
 for(const timer of beatTimers)clearTimeout(timer)
 beatTimers=[]
}
function rateBeats(){
 stopBeats()
 const speed=S.rate,id=S.current
 const pulse=()=>{
  if(document.hidden||S.current!==id||speed!==S.rate)return
  feedback('drag',Math.min(.82,.28*speed+.24))
  const number=(S.page==='player'?view:$('foot')).querySelector('[data-action="speed"]')?.previousElementSibling
  if(motionOff()||!S.hasHaptics){
   if(number?.animate)number.animate([{opacity:.55},{opacity:1}],{duration:130/speed})
  }
  if(!motionOff()&&number?.animate)number.animate([{transform:'scale(1)'},{transform:'scale(1.21)',offset:.38},{transform:'scale(1)'}],{duration:142/speed,easing:'ease-out'})
 }
 pulse()
 beatTimers=[1,2].map(i=>setTimeout(pulse,Math.round(i*172/speed)))
}
function checkFeedback(){
 const version=globalThis.streamRevision?' · '+escapeXML(globalThis.streamRevision):''
 const touch=S.hasHaptics?(S.haptics===false?'已关闭，请先开启触感反馈':S.heavyTouch?(S.lightTouch?'轻柔触感':'加强触感'):S.variableTouch?'标准触感，更新安装包可使用加强档':'仅支持按键触感，更新安装包可体验拖动反馈'):S.touchStatus==='无马达'?'设备未报告振动马达，按键和进度条使用视觉反馈':'当前安装包缺少触感接口，请更新安装包'
 dialog('交互自检','<p>动画 · '+(reduced.matches?'系统已减少动态效果':S.prefersStill?'天光与天气中已减少动态效果':'已开启')+version+'</p><p>'+touch+'</p>'+(S.hasHaptics&&S.haptics!==false?btn('sampleTouch','试一下播放键触感'):'')+'<button data-close>完成</button>')
}

function saveLists(){if(save())return true;msg('当前仅在本页保留，浏览器存储不可用');return false}
function chooser(id,first=false){
 if(!D.audio[id])return
 if(first&&!S.liked.includes(id)){S.liked.unshift(id);if(saveLists())feedback('saved');render()}
 const lists=[playlistFor(S,'liked'),...S.playlists]
 dialog('加入歌单','<p>'+escapeXML(D.articles[id].title)+'</p>'+lists.map(l=>btn('member:'+l.id+'|'+id,(l.tracks.includes(id)?'✓　':'＋　')+l.name)).join('')+btn('newList:'+id,'＋　新建歌单')+btn('enqueue:'+id,S.queue.includes(id)?'查看播放队列':'加入播放队列')+'<button class="primary" data-close>完成</button>')
}
function nameForm(mode,id='',warn=''){
 const edit=mode==='renameList',deviceName=mode==='deviceName',value=edit?playlistFor(S)?.name:deviceName?S.deviceLabel:''
 dialog(deviceName?'本机名称':edit?'修改歌单名':'新建歌单','<p>'+(deviceName?'每则感悟会记下撰写时的设备名称。':id?'创建后将加入这段音频。':'可在音频旁点 ＋ 添加内容。')+'</p><input id="newName" autocomplete="off" maxlength="32" placeholder="'+(deviceName?'例如 我的 iPad':'输入歌单名称')+'" value="'+escapeXML(value)+'"><p>'+warn+'</p>'+btn('named:'+mode+'|'+id,'保存'))
 $('newName').focus()
}
function openNotes(){
 const notes=noteList(S).filter(n=>n.key===readingsKey(S))
 dialog(verseLabel(S.book,S.chapter,S.verse),'<p>'+escapeXML(verseNow(S,D))+'</p><button class="primary" data-action="write">＋　写一则感悟</button>'+notes.map(n=>btn('inspect:'+n.id,new Date(n.ts).toLocaleString('zh-CN')+' · '+n.device+'\n'+n.body)).join(''))
}
function editor(id=''){
 const n=S.notes.find(n=>n.id===id),ref=n?verseLabel(n.b,n.c,n.v):verseLabel(S.book,S.chapter,S.verse)
 dialog(n?'编辑感悟':'写感悟','<p>'+escapeXML(ref+'　'+(n?n.quote:verseNow(S,D)))+'</p><textarea id="thought" maxlength="16000" placeholder="写下此刻的感悟…" aria-label="感悟">'+escapeXML(n?.body||'')+'</textarea><p>仅保存在本机 · '+escapeXML(S.deviceLabel)+'</p>'+btn('saveNote:'+id,'保存感悟'))
 $('thought').focus()
}
function noteText(n){
 return verseLabel(n.b,n.c,n.v)+' · '+n.version+'\n'+(n.quote||'')+'\n\n'+n.body
}
function inspectNote(n){
 if(!n)return
 dialog('我的感悟','<p>'+escapeXML(noteText(n))+'</p><small>'+escapeXML(new Date(n.ts).toLocaleString('zh-CN')+' · '+n.device)+'</small>'+btn('note:'+n.id,'回到经文')+btn('edit:'+n.id,'编辑')+btn('shareNote:'+n.id,'分享这则感悟与经文')+btn('delnote:'+n.id,'删除'))
}
async function shareText(text){
 if(host)return host.share(text)
 if(navigator.share)try{await navigator.share({title:'溪水旁',text});return}catch(e){if(e.name==='AbortError')return}
 try{await navigator.clipboard.writeText(text);msg('已复制，可粘贴到其他平台')}
 catch{dialog('复制分享','<textarea readonly id="copyText">'+escapeXML(text)+'</textarea>');$('copyText').select()}
}
function exportNotes(){
 const notes=noteList(S).map(n=>'## '+new Date(n.ts).toLocaleString('zh-CN')+' · '+n.device+'\n\n'+noteText(n)).join('\n\n')
 const marks=Object.entries(S.marks).map(([k,m])=>{const [b,c,v]=k.split('.').map(Number);return verseLabel(b,c,v)+'　'+(m.line?'划线 ':'')+(m.highlight?'高亮':'')}).join('\n')
 if(!notes&&!marks)return msg('还没有笔记或标记')
 if(host)return shareText('# 溪水旁 · 读经笔记\n\n'+notes+'\n\n## 标记\n\n'+marks)
 const link=document.createElement('a');link.download='溪水旁-读经笔记-'+S.today+'.md';link.href=URL.createObjectURL(new Blob(['# 溪水旁 · 读经笔记\n\n'+notes+'\n\n## 标记\n\n'+marks],{type:'text/markdown;charset=utf-8'}));link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}

if(!D.audio[S.current]){S.current=welcome;S.rate=1}
S.showMini=!!S.recent.length;
S.duration=D.audio[S.current].sec;S.elapsed=S.positions[S.current]||0;
function setToday(){
 const d=localDay(new Date(),S.zone);S.wall=d.time;S.minute=d.minutes;S.today=d.iso;

}
setToday();save()
const motionOff=()=>S.prefersStill||reduced.matches;
let viewportFrame=0,settleTimer,layoutWidth=0,layoutHeight=0,layoutDevice=''
// WKWebView can report the previous orientation's layout width for a frame.
// Its visual viewport also shrinks for pinch zoom and the keyboard. Neither
// should replace the layout height or scale the reader's controls.
function viewportSize(){
 let width=mount.clientWidth||innerWidth
 const height=mount.clientHeight||innerHeight
 if(host){
  const visible=window.visualViewport
  const bounds=[document.documentElement.clientWidth,innerWidth]
  if(visible?.width>0)bounds.push(Math.round(visible.width*(visible.scale||1)))
  for(const w of bounds)if(w>0)width=Math.min(width,w)
 }
 return [width,height]
}
function setupSize(){
 const [vw,vh]=viewportSize()
 if(!(vw>0&&vh>0)||vw===layoutWidth&&vh===layoutHeight&&device===layoutDevice)return false
 layoutWidth=vw;layoutHeight=vh;layoutDevice=device
 const auto=device==='auto'||vw<768;
 const target=auto?[Math.min(1640,Math.max(374,vw)),vh]:({desk:[1400,1010],pad:[834,1106],phone:[390,844]})[device];
 ratio=auto?Math.min(1,vw/target[0]):Math.min(1,(vw-28)/target[0],(vh-30)/target[1]);
 winW=target[0];winH=auto?Math.round(vh/ratio):target[1];
 const box=$('box'),screen=$('screen');
 box.style.width=winW*ratio+'px';box.style.height=winH*ratio+'px';screen.style.width=winW+'px';screen.style.height=winH+'px';
 screen.style.transform='scale('+ratio+')';screen.classList.toggle('frame',!auto);
 canvas.width=winW;canvas.height=winH;canvas.style.width=winW+'px';canvas.style.height=winH+'px';
 for(const b of document.querySelectorAll('[data-device]'))b.classList.toggle('on',device===b.dataset.device)
 return true
}
function inputTag(f){
 const tag=f.type==='textarea'?'textarea':'input',attrs=' name="'+f.id+'" autocomplete="off" placeholder="'+escapeXML(f.placeholder)+'" aria-label="'+escapeXML(f.placeholder)+'" style="top:'+f.y+'px;left:'+f.x+'px;width:'+f.w+'px;height:'+f.h+'px;font-size:'+(16*(f.sc||1))+'px"';
 return tag==='textarea'?'<textarea maxlength="16000"'+attrs+'>'+escapeXML(f.val)+'</textarea>':'<input type="'+f.type+'" maxlength="160"'+attrs+' value="'+escapeXML(f.val)+'">'
}
// Fonts can load after the first frame. Measure by exact text and font attributes.
const measuredText=new Map()
document.fonts?.addEventListener?.('loadingdone',()=>{measuredText.clear();fitTypography($('screen'))})
function fitTypography(root){
 // Use the active browser font to constrain only runs wider than their measured allocation.
 const overflow=[]
 for(const node of root.querySelectorAll('svg text')){
  if(!node.getComputedTextLength||!node.textContent)continue
  const size=+node.getAttribute('font-size'),space=+node.getAttribute('letter-spacing')||0
  const width=widthOf(node.textContent,size,space)
  const key=[size,space,node.getAttribute('font-family'),node.getAttribute('font-weight'),node.getAttribute('font-style'),node.textContent].join('|')
  let length=measuredText.get(key)
  if(length===undefined){
   length=node.getComputedTextLength()
   if(length>0&&key.length<400){
    measuredText.set(key,length)
    if(measuredText.size>768)measuredText.delete(measuredText.keys().next().value)
   }
  }
  if(width>0&&length>width+1.5)overflow.push([node,width])
 }
 for(const [node,w] of overflow){node.setAttribute('textLength',w);node.setAttribute('lengthAdjust','spacingAndGlyphs')}
}
// Preserve the live SVG and its decoded images during same-page playback updates.
// The template is inert: images do not start a second request while comparing.
const layerMarkup=new WeakMap()
function patchNode(node,next){
 if(node.nodeType!==next.nodeType||node.nodeName!==next.nodeName){
  node.replaceWith(next);return
 }
 if(node.nodeType===3){
  if(node.data!==next.data)node.data=next.data
  return
 }
 if(node.nodeType!==1)return
 const picture=next.hasAttribute('data-pic')
 const keepImage=picture&&node.getAttribute('data-pic')===next.getAttribute('data-pic')
 const label=node.localName==='text'
 const keepFit=label&&node.textContent===next.textContent&&['font-size','letter-spacing','font-family','font-weight'].every(k=>node.getAttribute(k)===next.getAttribute(k))
 for(const name of node.getAttributeNames()){
  if(next.hasAttribute(name)||keepImage&&name==='href'||keepFit&&(name==='textLength'||name==='lengthAdjust'))continue
  node.removeAttribute(name)
 }
 for(const attr of next.attributes)if(node.getAttribute(attr.name)!==attr.value){
  if(attr.namespaceURI)node.setAttributeNS(attr.namespaceURI,attr.name,attr.value)
  else node.setAttribute(attr.name,attr.value)
 }
 if(node.localName==='input'&&node!==document.activeElement&&node.value!==next.value)node.value=next.value
 patchChildren(node,next)
}
function patchChildren(root,next){
 const old=Array.from(root.childNodes).filter(n=>n.id!=='earth')
 const fresh=Array.from(next.childNodes)
 for(let i=0;i<fresh.length;i++){
  if(!old[i])root.appendChild(fresh[i])
  else patchNode(old[i],fresh[i])
 }
 for(let i=fresh.length;i<old.length;i++)old[i].remove()
}
function paintLayer(root,html,replace){
 if(!replace&&layerMarkup.get(root)===html)return false
 if(replace||!root.firstChild||!document.createElement||!root.childNodes)root.innerHTML=html
 else{
  const tpl=document.createElement('template')
  tpl.innerHTML=html
  patchChildren(root,tpl.content)
 }
 layerMarkup.set(root,html)
 return true
}
let mapSignature=''

function render(scroll=view.scrollTop,focus=false){
 const old=document.activeElement,active=old?.name,cursor=active?old.selectionStart:0;
 S.systemStill=reduced.matches
 const m=measured=compose(S,D,winW,winH),changed=oldPage!==S.page;
 const root=$('screen');root.style.background=m.paper;root.style.color=m.ink;
 if(globalThis.streamApp){
  document.body.style.backgroundColor=m.paper
  document.documentElement.style.backgroundColor=m.paper
  host?.theme(m.paper)
 }
 document.body.classList.toggle('still',motionOff());root.classList.toggle('playing',S.playing);
 const height=winH-m.topH-m.footH
 $('head').style.left=m.rail+'px'
 if(pageClip)Object.assign(pageClip.style,{left:m.rail+'px',top:m.topH+'px',height:height+'px',width:m.area+'px'})
 view.style.left=(pageClip?0:m.rail)+'px';view.style.top=(pageClip?0:m.topH)+'px'
 view.style.height=height+'px';view.style.width=m.area+'px'
 // Assign disjoint, stable clip IDs so only a changed picture needs a new source.
 serial=0
 const headDirty=paintLayer($('head'),m.topH?layer4(m.head,D,m.area,m.topH):'',changed)
 serial=100000
 const sideDirty=paintLayer($('side'),m.rail?layer4(m.sidebar,D,m.rail,winH):'',changed)
 serial=200000
 const footDirty=paintLayer($('foot'),m.footH?layer4(m.foot,D,winW,m.footH):'',changed)
 serial=300000
 const mainDirty=paintLayer(view,layer4(m.main,D,m.area,m.h,m.hero,m.fixedDetail)+m.fields.map(inputTag).join(''),changed)
 if(mainDirty)fitTypography(view)
 if(headDirty)fitTypography($('head'))
 if(sideDirty)fitTypography($('side'))
 if(footDirty)fitTypography($('foot'))
 view.scrollTop=scroll==='photo'?Math.max(0,m.photoAt-188):scroll;
 if(visibleInput(focus,active)){
  const input=view.querySelector('[name="'+(focus?'q':active)+'"]');
  if(input){input.focus({preventScroll:true});if(input.type!=='email'){const at=focus?input.value.length:Math.min(cursor??0,input.value.length);input.setSelectionRange(at,at)}}
 }
 if(changed){
  view.classList.remove('enter')
  if(oldPage&&!slideEntering&&!motionOff()&&view.animate){
   const before=stationIndex(oldPage),after=stationIndex(S.page)
   const from=S.page==='player'?'translateY(12%)':before>=0&&after>=0?'translateX('+Math.sign(after-before)*32+'px)':'translateY(14px)'
   view.animate([{transform:from},{transform:'translate(0,0)'}],{duration:S.page==='player'?310:220,easing:easeOut})
  }
  oldPage=S.page
 }
 document.documentElement.lang=S.trad?'zh-Hant':'zh-Hans';$('pages').value=S.page;
 const mapKey=m.earth||m.fixedDetail?JSON.stringify([m.earth,m.fixedDetail,S.atlasView,S.mapFocus,S.trad,winW,winH]):''
 if(changed||mapKey!==mapSignature||mapKey&&mainDirty){AtlasUI.mount(m);mapSignature=mapKey}
 if(headDirty||sideDirty||footDirty||mainDirty)mountPictures(slideEntering)
 syncRead(mainDirty||footDirty);if(S.online)requestVisibleImages();wakeFx()
 host?.sync()
}
function visibleInput(focus,active){return focus||['q','name','mail','podFilter'].includes(active)}
function remember(){if(sound){delete S.positions[sound];S.positions[sound]=Math.max(0,Math.floor(S.elapsed))}}
function updateAudio(){
 if(dragging||!sound||sound!==S.current||!D.audio[sound])return;
 const sec=audio.currentTime||0;S.elapsed=sec;
 if(Number.isFinite(audio.duration)&&audio.duration>0)S.duration=audio.duration;
 if(S.playing&&lastSavedSec!==Math.floor(sec)){remember();lastSavedSec=Math.floor(sec);if(lastSavedSec%5===0)save()}
 if(navigator.mediaSession&&S.duration>0)try{
  navigator.mediaSession.playbackState=audio.paused?'paused':'playing'
  navigator.mediaSession.setPositionState({duration:S.duration,playbackRate:S.rate,position:Math.max(0,Math.min(sec,S.duration))})
 }catch{}
 syncRead(false);if(dragging||!measured)return;
 // Refresh only changing time/seek controls. Leave the reading surface and text fields alone.
 if(S.page==='player'||S.page==='listen'||measured.footH){

  for(const block of [S.page==='player'?view:$('foot')]){
   const area=block.querySelector('[data-action="seek"]');if(!area)continue;
   paintProgress(area,Math.min(1,sec/(S.duration||1)),sec)
  }
  if(S.page==='listen'){
   const time=[...view.querySelectorAll('text')].find(e=>/^\d+:\d\d \/ /.test(e.textContent));if(time)time.textContent=clock(sec)+' / '+clock(S.duration)
  }
 }
}
function advance(dir,manual=true){
 let ids=S.queue.filter(k=>D.audio[k]);if(!ids.length)ids=[S.current];let idx=ids.indexOf(S.current);
 let next=ids[idx+dir];
 if(S.shuffle&&ids.length>1)next=ids.filter(id=>id!==S.current)[Math.floor(Math.random()*(ids.length-1))];
 if(!manual&&S.repeat===2)next=S.current;
 if(!next&&(manual||S.repeat===1))next=dir>0?ids[0]:ids.at(-1);
 if(!next){audio.pause();S.playing=false;S.elapsed=0;audio.currentTime=0;render();return}
 if(next===S.current){audio.currentTime=0;S.elapsed=0}
 play(next)
}
function mediaInfo(id){
 if(!navigator.mediaSession||typeof MediaMetadata==='undefined')return;
 try{
  const a=D.articles[id];navigator.mediaSession.metadata=new MediaMetadata({title:a.title,artist:a.author||'溪水旁编辑部',album:a.kind?a.category:'溪水旁 · 第 '+a.volume+' 期',artwork:[{src:D.images[a.art||'lyre'].url,type:'image/jpeg'}]});
  const handlers={play:()=>play(S.current),pause:()=>{audio.pause();S.playing=false;render()},previoustrack:()=>advance(-1),nexttrack:()=>advance(1),seekto:e=>{audio.currentTime=e.seekTime}};
  for(const [k,h] of Object.entries(handlers))try{navigator.mediaSession.setActionHandler(k,h)}catch{}
 }catch{}
}

function dialog(t,body){
 sheet.innerHTML='<button class="close" data-close aria-label="关闭">×</button><h2>'+t+'</h2>'+body;
 if(!sheet.open){
  sheet.showModal()
  if(!motionOff())sheet.animate?.([{transform:'translateY(32px)',opacity:.35},{transform:'translateY(0)',opacity:1}],{duration:220,easing:easeOut})
 }
}
function options(a,k){return a.map((t,i)=>'<option value="'+i+'" '+(i===k?'selected':'')+'>'+escapeXML(t)+'</option>').join('')}
function btn(a,t){return '<button data-action="'+a+'">'+escapeXML(t)+'</button>'}
function picker(){
 dialog('选择经文','<select aria-label="书卷" id="book">'+options(names,S.book-1)+'</select><select aria-label="章" id="chapter"></select><button class="primary" data-action="pickOK">阅读本章</button>');
 const fill=n=>{$('chapter').innerHTML=options(D.scripture[0][+$('book').value].map((_,i)=>'第 '+(i+1)+' 章'),n)};
 $('book').onchange=()=>fill(0);fill(S.chapter-1)
}
function gotoChapter(b,c,v=1,end=v){
 stopSpoken();S.manual=false
 if(b<1||b>66)return msg('已经到达边界');
 if(c<=0){if(b===1)return msg('这是第一章');b--;c=D.scripture[0][b-1].length}
 if(c>D.scripture[0][b-1].length){if(b===66)return msg('这是最后一章');b++;c=1}
 Object.assign(S,{book:b,chapter:c,verse:v,rangeEnd:end,remoteLoading:false,remoteMsg:''});
 save();if(S.page==='study'){render(0);if(v>1)view.scrollTop=Math.max(0,measured.verseAt-15);getVerses()}else go('study',{book:b,chapter:c,verse:v,rangeEnd:end})
}
async function fetchJSON(url){
 const ctrl=new AbortController(),t=setTimeout(()=>ctrl.abort(),8500);
 try{const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal});if(!r.ok)throw Error('HTTP '+r.status);return await r.json()}finally{clearTimeout(t)}
}
async function getVerses(){
 const ver=++bibleRequest;S.remoteLoading=false;S.remoteMsg='';
 const key=[S.version,S.book,S.chapter].join('.');
 if(S.parallel||S.version<3||D.remote[key]){render();return}
 const code=S.version===3?'chiunl':'web';S.remoteLoading=true;render();
 try{
  const chapter=await fetchJSON('https://api.getbible.net/v2/'+code+'/'+S.book+'/'+S.chapter+'.json');
  if(ver!==bibleRequest)return;
  const rows=chapter.verses.map(e=>({v:Number(e.verse),t:e.text})).filter(e=>Number.isInteger(e.v)&&typeof e.t==='string');if(!rows.length)throw Error();
  D.remote[key]=rows
  const keys=Object.keys(D.remote)
  if(keys.length>32)delete D.remote[keys[0]]
 }catch{if(ver===bibleRequest){S.version=0;S.remoteMsg='在线译本暂不可用，已切回离线和合本。';save()}}
 finally{if(ver===bibleRequest){S.remoteLoading=false;if(S.page==='study')render()}}
}
const systemZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
function useDeviceClock(){
 ++clockRequest;
 Object.assign(S,{zone:systemZone,placeName:'设备时区',lat:null,lon:null,noon:null,weather:'clear',degrees:null,mode:'clock',lightMode:'auto'});setToday()
}
let lastWeatherTry=0
function autoWeather(){
 if((S.weatherSource==='clock'&&S.mode!=='live')||!globalThis.streamApp||typeof fetch!=='function')return
 if(!document.hidden&&S.mode!=='demo'&&Date.now()-lastWeatherTry>=1800000)
  locationWeather(S.mode==='live'?'refresh':'toronto',true)
}
async function locationWeather(which,quiet=false){
 if(which==='reset'){S.weatherSource='clock';save();useDeviceClock();render();msg('已恢复设备时间');return}
 lastWeatherTry=Date.now()
 const stale=++clockRequest;
 let lat,lon,name,zone;
 try{
  if(which==='network'){
   msg('正在查询网络所在城市…');const d=await fetchJSON('https://get.geojs.io/v1/ip/geo.json');lat=Number(d.latitude);lon=Number(d.longitude);name=d.city||'网络估位';zone=d.timezone
  }else if(which==='gps'){
   if(!navigator.geolocation)throw Error('no geolocation');
   const pos=await new Promise((ok,no)=>navigator.geolocation.getCurrentPosition(ok,no,{enableHighAccuracy:false,timeout:10000,maximumAge:180000}));
   lat=pos.coords.latitude;lon=pos.coords.longitude;name='当前位置'
  }else if(which==='toronto'){lat=43.65;lon=-79.4;name='多伦多';zone='America/Toronto'}
  else if(which==='refresh'&&S.lat!=null){lat=S.lat;lon=S.lon;name=S.placeName;zone=S.zone}
  else return;
  if(stale!==clockRequest)return;
  if(!Number.isFinite(lat+lon)||Math.abs(lat)>90||Math.abs(lon)>180)throw Error('位置不可用');
  lat=Math.round(lat*10)/10;lon=Math.round(lon*10)/10;
  let data=await fetchJSON('https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&current=temperature_2m,weather_code,wind_speed_10m&daily=sunrise,sunset&timezone=auto&forecast_days=1');
  if(stale!==clockRequest)return;
  const c=data.current,tm=v=>{let [h,m]=v.split('T')[1].split(':');return +h+m/60};
  zone=data.timezone||zone||systemZone;localDay(new Date(),zone);
  if(!Number.isFinite(c.temperature_2m)||!Number.isFinite(c.weather_code))throw Error();
  const noon=data.daily?.sunrise?.[0]&&data.daily?.sunset?.[0]?(tm(data.daily.sunrise[0])+tm(data.daily.sunset[0]))/2:12;
  Object.assign(S,{mode:'live',lat,lon,zone,noon,placeName:name,degrees:c.temperature_2m,lightMode:'auto',weather:decodeWeather(c.weather_code,c.wind_speed_10m)});
  if(which!=='refresh'){S.weatherSource=which==='toronto'?'toronto':'clock';save()}
  setToday();render();if(!quiet&&which!=='refresh')msg('已更新当地时间与天气')
 }catch{if(stale===clockRequest){useDeviceClock();render();if(!quiet)msg('天气暂时不可用，已切回设备时间')}}
}
let shownFoldHint=false
function extended(action,node,ev){
 const [k,...rest]=action.split(':'),a=rest.join(':'),v=Number(a);
 if(node&&sheet.contains(node)&&sheet.open)sheet.close();
 if(AtlasUI.handle(k,a))return true
 if(['repeat','shuffle','voice','sleep','timer','download','playList','listenVol','track','queue'].includes(k))feedback(['track','playList','listenVol'].includes(k)?'tap':'tick')
 if(downloadAction(k,a))return true
 if(['listen','notebook','weather','study'].includes(k)){go(k,k==='listen'?{audioTab:1,listId:''}:{});return true}
 switch(k){
  case 'foldMini':case 'restoreMini':{
   if(S.miniFolded!==(k==='foldMini'))feedback('tap')
   S.miniFolded=k==='foldMini'
   save();render()
   if(!motionOff())$('foot').animate?.([{transform:'translateY('+(S.miniFolded?'-':'')+'20px)'},{transform:'translateY(0)'}],{duration:205,easing:easeOut})
   if(S.miniFolded&&!shownFoldHint){
    shownFoldHint=true
    msg(S.trad?'點「聆聽」的橙色圖示可展開播放器':'点「聆听」的橙色图标可展开播放器')
   }
   if(!S.miniFolded&&!measured.foot.some(o=>o.act==='foldMini'))go('player')
   return true
  }
  case 'sources':dialog('内容与服务','<p>本地快照收录第 78–85 期和两段录音。主日信息来自多伦多市中心国语堂。国语和合本由信望爱站提供，英文 World English Bible 由 Winfred W. Henson 朗读，来自 eBible.org。个人笔记和标记仅保存在此浏览器。和合本简体由繁体字形转换。</p><a href="https://chinesegospelchurch.net/" target="_blank" rel="noopener noreferrer">华人福音堂官网</a><a href="https://github.com/CGCToronto/ByTheStreamWebsite" target="_blank" rel="noopener noreferrer">《溪水旁》原刊与文章</a><a href="https://github.com/scrollmapper/bible_databases" target="_blank" rel="noopener noreferrer">离线和合本与 ASV · Scrollmapper</a><a href="https://ebible.org/eng-web/audio/" target="_blank" rel="noopener noreferrer">英文有声圣经 · WEB</a><a href="https://bible.fhl.net/" target="_blank" rel="noopener noreferrer">有声圣经 · 信望爱</a><a href="https://getbible.net/api/bible/v2/" target="_blank" rel="noopener noreferrer">在线译本 · GetBible</a><a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">天气 · Open-Meteo</a><a href="https://www.geojs.io/" target="_blank" rel="noopener noreferrer">网络估位 · GeoJS</a>');return true;
  // @preview-only-start
  case 'previewDev':host?.preview();return true
  case 'devStart':host?.connect($('devAddress').value.trim());return true
  case 'devStop':host?.connect('');return true
  // @preview-only-end
  case 'about':dialog('关于溪水旁','<p>'+(S.online?'GraphQL · 已连接':connecting?'GraphQL · 连接中':'随包原稿')+' · '+D.volumes.length+' 期</p>'+[['sources','内容来源'],['toExpo','导出到新版溪水旁'],
  // @preview-only-start
  ...(host&&globalThis.streamDev?[['previewDev','开发预览']]:[]),
  // @preview-only-end
  ...(!globalThis.streamApp||globalThis.streamGraph?[['connect',S.online?'返回离线原稿':'连接期刊服务']]:[]),['legal','法律声明'],['privacy','隐私政策']].map(x=>btn(...x)).join(''));return true
  case 'meet':case 'bulletin':lastNotice=Date.now();go('meet',{service:a===''?S.news:v});return true
  case 'chooseService':dialog('聚会安排',D.feed.map((f,i)=>btn('meet:'+i,f.title+'　'+f.info)).join(''));return true
  case 'voice':{
   stopSpoken()
   const [scope,lang]=rest
   const current=D.articles[S.current]
   const {b,c}=scope==='player'?current:{b:S.book,c:S.chapter}
   if(!b||!c||!['zh','en'].includes(lang))return true
   const id=chapterId(b,c,lang)
   S.voice=lang
   if(current?.kind==='bible'&&current.b===b&&current.c===c&&id!==S.current){
    if(S.playing||(sound&&!audio.paused)){play(id);save();render();return true}
    ++playbackToken
    if(sound)remember()
    host?.stop();sound='';if(S.current!==id)S.rate=1;S.current=id;S.elapsed=S.positions[id]||0;S.duration=D.audio[id].sec;mediaInfo(id)
   }
   save();render();return true
  }
  case 'bibleSource':{
   const chapter=D.articles[a]
   if(chapter?.kind==='bible')window.open(chapter.source||'https://bible.fhl.net/new/listenhb.php?bid='+chapter.b+'&chap='+String(chapter.c).padStart(3,'0')+'&version=0','_blank','noopener,noreferrer')
   return true
  }
  case 'official':case 'podSite':window.open(k==='official'?D.feed[v].href:D.sermonURL,'_blank','noopener,noreferrer');return true
  case 'news':changeBulletin(v);return true
  case 'podcasts':case 'lists':case 'openList':case 'audioTab':go('listen',{audioTab:k==='podcasts'?1:k==='audioTab'?v:2,listId:k==='openList'?a:''});return true
  case 'sunday':S.onlySunday=!!v;S.podLimit=15;render(0);return true
  case 'morePods':S.podLimit+=15;render();return true
  case 'read':{
   const t=D.articles[a]
   if(t?.kind==='bible'){S.voice=t.voice;gotoChapter(t.b,t.c);return true}
   if(t?.kind!=='sermon')return false
   const refs=citations(t.ref,D)
   dialog('主日信息','<p>'+escapeXML(t.label)+'</p>'+refs.map(ref=>btn(ref.action,'阅读 '+ref.label)).join('')+btn('collect:'+a,'＋　加入歌单')+'<a rel="noopener noreferrer" target="_blank" href="'+escapeXML(t.url)+'">打开原始录音</a>'+btn('podSite','官网录音目录'));return true
  }
  case 'enqueue':if(!S.queue.includes(a)){S.queue.push(a);saveLists();msg('已加入播放队列');render()}else go('queue');return true
  case 'collect':case 'add':chooser(a,true);return true
  case 'member':{
   const [listId,id]=a.split('|'),l=playlistFor(S,listId);if(!l||!D.audio[id])return true;
   const i=l.tracks.indexOf(id);if(i<0)l.tracks.unshift(id);else l.tracks.splice(i,1)
   if(saveLists())feedback('tick');render();chooser(id);return true
  }
  case 'newList':case 'renameList':case 'deviceName':nameForm(k,a);return true
  case 'named':{
   const [mode,track]=a.split('|'),name=$('newName').value.trim()
   if(!name)return nameForm(mode,track,'请输入名称。'),true
   if(mode==='deviceName'){S.deviceLabel=name;saveLists();render();return true}
   if(name==='喜欢'||S.playlists.some(l=>l.name===name&&(mode!=='renameList'||l.id!==S.listId))){nameForm(mode,track,'歌单名称已存在。');return true}
   if(mode==='renameList')playlistFor(S).name=name
   else{
    const list={id:uid(),name,tracks:track?[track]:[]};S.playlists.push(list)
    if(!track){S.audioTab=2;S.listId=list.id}
   }
   if(saveLists())feedback('saved');render();if(track)chooser(track);return true
  }
  case 'delList':dialog('删除这个歌单？','<p>保留喜欢、其他歌单与原始音频。</p>'+btn('confirmList','确认删除'));return true
  case 'confirmList':S.playlists=S.playlists.filter(l=>l.id!==S.listId);S.listId='';saveLists();render(0);return true
  case 'playList':{const ids=playlistFor(S).tracks.filter(id=>D.audio[id]);if(ids.length){S.queue=[...ids];S.shuffle=false;S.repeat=0;save();play(ids[0]);go('player')}return true}
  case 'listUp':case 'listDown':case 'listDelete':case 'queueUp':case 'queueDown':case 'queueDelete':{
   const tracks=k.startsWith('list')?playlistFor(S).tracks:S.queue,i=tracks.indexOf(a)
   if(i<0)return true
   if(k.endsWith('Delete')){
    if(k==='queueDelete'){++playbackToken;act('remove:'+a);return true}
    tracks.splice(i,1)
   }else{const j=i+(k.endsWith('Up')?-1:1);if(tracks[j])[tracks[i],tracks[j]]=[tracks[j],tracks[i]]}
   saveLists();render();return true
  }
  case 'ref':gotoChapter(...a.split('.').map(Number));return true
  case 'verse':if(followingChapter())S.manual=true;S.verse=v;S.rangeEnd=v;save();render();if(measured.verseAt+140>view.scrollTop+view.clientHeight||measured.verseAt<view.scrollTop)view.scrollTop=Math.max(0,measured.verseAt-60);return true
  case 'mark':{
   const key=readingsKey(S),mark=S.marks[key]||{}
   mark[a]=!mark[a];if(mark.line||mark.highlight)S.marks[key]=mark;else delete S.marks[key]
   if(storeNotes())feedback('tick');render();return true
  }
  case 'annotations':openNotes();return true
  case 'edit':case 'write':editor(a);return true
  case 'saveNote':{
   const body=$('thought').value.trim();if(!body){editor(a);return true}
   const n=S.notes.find(n=>n.id===a)
   if(n){n.body=body;n.updated=Date.now()}
   else S.notes.unshift({key:readingsKey(S),b:S.book,c:S.chapter,v:S.verse,device:S.deviceLabel,quote:verseNow(S,D),version:(S.parallel?'和合本 / ASV':versions[S.remoteLoading?0:S.version]),ts:Date.now(),id:uid(),body})
   if(storeNotes()){feedback('saved');msg('感悟已保存到本机')}render();return true
  }
  case 'inspect':inspectNote(S.notes.find(n=>n.id===a));return true
  case 'note':{const n=S.notes.find(n=>n.id===a);if(n)gotoChapter(n.b,n.c,n.v);return true}
  case 'delnote':dialog('删除这则感悟？',btn('delOK:'+a,'确认删除'));return true
  case 'delOK':S.notes=S.notes.filter(n=>n.id!==a);storeNotes();render();return true
  case 'shareVerse':shareText(verseLabel(S.book,S.chapter,S.verse)+' · '+(S.parallel?'和合本 / ASV':versions[S.remoteLoading?0:S.version])+'\n'+verseNow(S,D));return true
  case 'shareNote':shareText(noteText(S.notes.find(n=>n.id===a)));return true
  case 'toExpo':{
   if(!writeOK){msg('原笔记未成功读取，请检查存储后重试');return true}
   const data=Object.fromEntries(initialPrefs.map(k=>[k,S[k]]))
   const raw=JSON.stringify({format:'stream-reader',schema:1,data:{...data,notes:S.notes,marks:S.marks}})
   dialog('导出到新版溪水旁','<p>包含私人笔记、歌单、收藏和设置。请全选并复制，仅粘贴到新版「我的 → 迁移资料」。音频文件需重新下载。</p><textarea readonly id="copyText">'+escapeXML(raw)+'</textarea>')
   $('copyText').select();return true
  }
  case 'export':exportNotes();return true

  case 'track':if(a!==S.current||!S.playing)play(a);go('player');return true;
  case 'repeat':S.repeat=(S.repeat+1)%3;msg(['顺序播放','列表循环','单曲循环'][S.repeat]);break;
  case 'shuffle':S.shuffle=!S.shuffle;msg(S.shuffle?'随机播放':'顺序播放');break;
  case 'sleep':dialog('睡眠定时',([0,10,20,30,45,60].map(n=>btn('timer:'+n,n?n+' 分钟后暂停':'取消定时')).join('')));return true;
  case 'timer':S.sleep=v?Date.now()+v*60000:0;msg(v?v+' 分钟后暂停':'定时已关闭');break;

  case 'pick':picker();return true;
  case 'pickOK':gotoChapter(+$('book').value+1,+$('chapter').value+1);return true;
  case 'chapter':gotoChapter(S.book,S.chapter+v);return true;
  case 'version':dialog('选择文字译本',btn('parallel',S.parallel?'关闭中英文对照':'中英文对照 · 和合本 / ASV')+versions.map((t,i)=>btn('setVersion:'+i,(i===S.version?'✓　':'')+t)).join('')+'<p>在线译本向 GetBible 请求选中的书卷与章节。笔记留在本机。</p>');return true;
  case 'parallel':stopSpoken();S.parallel=!S.parallel;S.manual=false;save();getVerses();return true
  case 'follow':S.follow=!S.follow;S.manual=false;save();render();return true
  case 'catchUp':S.manual=false;S.follow=true;save();render();syncRead(false,true);return true
  case 'speak':if(S.spoken){stopSpoken();render()}else startSpoken();return true
  case 'setVersion':stopSpoken();S.parallel=false;S.version=v;save();getVerses();return true;

  case 'weatherDemo':++clockRequest;S.mode='demo';S.degrees=null;S.weather=a;S.placeName='天气预览';break;
  case 'light':if(a==='auto'){useDeviceClock();lastWeatherTry=0;autoWeather()}else{S.lightMode=a;S.mode='demo';S.degrees=null;S.weather='clear';S.placeName='天光预览';++clockRequest}break;
  case 'feedbackTest':checkFeedback();return true
  case 'sampleTouch':Promise.resolve(feedback('tap')).then(ok=>{if(ok==='0'||ok===false)msg('未触发，请检查系统触感设置')});return true
  case 'touchLevel':S.lightTouch=!S.lightTouch;feedback('tap');break;
  case 'haptics':if(!S.hasHaptics)return true;S.haptics=S.haptics===false;if(S.haptics)feedback('tick');break;
  case 'still':S.prefersStill=!S.prefersStill;break;
  case 'geo':locationWeather(a);return true;
  case 'meteo':window.open('https://open-meteo.com/','_blank','noopener,noreferrer');return true;
  default:return false
 }
 save();render();return true
}


// Small moving accents stay near the page perimeter. Reading, writing and reduced-motion mode stay still.
let raf=0,frame=0,seeded=0,petals=[],particles=[],suppressTap=0;
const ctx=canvas.getContext('2d');
function burst(node){
 if(motionOff()||!node)return;
 const b=node.getBoundingClientRect(),c=canvas.getBoundingClientRect();
 for(let i=0;i<26;i++){let t=Math.random()*Math.PI*2,d=1+Math.random()*3;
  petals.push({x:(b.left+b.width*.5-c.left)/ratio,y:(b.top+b.height*.5-c.top)/ratio,vx:d*Math.cos(t),vy:d*Math.sin(t)-3,life:1,angle:t})}
 wakeFx()
}
function wakeFx(){
 if(!ctx)return;
 if(motionOff()){ctx.clearRect(0,0,winW,winH);petals=[];return}
 if(!raf&&!document.hidden)raf=requestAnimationFrame(paintEffects)
}
function paintEffects(ms){
 raf=0;const dt=Math.min(2.5,(ms-frame)/16.67||1);frame=ms;
 ctx.clearRect(0,0,winW,winH);if(motionOff()||document.hidden)return;
 const enabled=['home','weather','shelf','listen','meet','player'].includes(S.page),type=S.weather,snow=type==='snow',rain=type==='storm'||type==='rain',wind=type==='wind';
 const box=measured.hero,stageY=measured.topH-view.scrollTop;
 const edge=winW<768?18:32;
 if(enabled&&(snow||wind||rain)){
  if(seeded!==winW){seeded=winW;particles=Array.from({length:Math.floor(138+winW*.068)},()=>({x:Math.random()*winW,y:Math.random()*winH,depth:.4+Math.random(),phase:Math.random()*6.28}))}
  ctx.save();ctx.beginPath();ctx.rect(0,0,winW,winH-measured.footH);ctx.clip();
  for(let [i,k] of particles.entries()){
   let dx=wind?7:rain?2:.4+Math.sin(ms*.001+k.phase)*.42,dy=wind?Math.sin(ms*.003+k.phase)*.9:rain?7:1;
   k.x=(k.x+dx*k.depth*dt+winW)%winW;k.y=(k.y+dy*k.depth*dt+winH)%winH;
   let x=k.x,y=k.y;
   const inPoster=box&&x>box.x+measured.rail&&x<box.x+box.iw+measured.rail&&y>box.y+stageY&&y<box.y+stageY+box.h&&y>measured.topH;
   if(!(inPoster||x<edge||x>winW-edge||y<8||y>winH-measured.footH-14))continue;
   ctx.globalAlpha=inPoster?.84:.65;ctx.lineWidth=k.depth;
   if(snow){ctx.fillStyle=inPoster||measured.night?'#fffdf2':'#91b6c7';ctx.beginPath();ctx.arc(x,y,k.depth*1.95,0,Math.PI*2);ctx.fill()}
   else if(wind&&i%2===0){
    ctx.strokeStyle=measured.night||inPoster?'#d0e4e9':'#5992a8';ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x+30,y+9,x+58,y-18,x+80,y-10);ctx.stroke();
    if(i%4===0){ctx.fillStyle='#f26038';ctx.beginPath();ctx.ellipse(x+30,y-4,5,1.9,k.phase+ms*.002,0,2*Math.PI);ctx.fill()}
   }else if(rain){ctx.strokeStyle=inPoster||measured.night?'#d0e5ed':'#6793aa';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-3*k.depth,y-14*k.depth);ctx.stroke()}
  }
  if(snow){
   let banks=[[0,winH-measured.footH,winW]];
   if(box&&stageY>0)banks.push([box.x+measured.rail,box.y+stageY+box.h,box.iw]);
   for(let [x,y,w] of banks){
    ctx.fillStyle='#fffdf6';ctx.globalAlpha=.88;ctx.beginPath();ctx.moveTo(x,y);
    for(let j=0;j<=w;j+=2){
     const height=(.65+.35*Math.min(1,ms/6200))*(2.5+Math.sin(j/25)*1.15+Math.cos(j/13)*.8+Math.exp(-Math.min(j,w-j)/38)*9);
     ctx.lineTo(x+j,y-height)
    }ctx.lineTo(x+w,y);ctx.closePath();ctx.fill()
   }
  }
  ctx.restore()
 }
 for(let o of petals){
  o.life-=dt*.021;o.x+=o.vx*dt;o.y+=o.vy*dt;o.vy+=.115*dt;o.angle+=.1*dt;
  ctx.globalAlpha=Math.max(0,o.life);ctx.beginPath();ctx.fillStyle=o.vx>0?'#fa6235':'#418098';ctx.ellipse(o.x,o.y,6,2.5,o.angle,0,Math.PI*2);ctx.fill()
 }ctx.globalAlpha=1;petals=petals.filter(o=>o.life>0);
 if(petals.length||enabled&&(snow||rain||wind))wakeFx()
}
function onResize(){
 cancelScrub?.()
 const y=view.scrollTop,frac=Math.min(1,Math.max(0,y/Math.max(1,view.scrollHeight-view.clientHeight)))
 if(!setupSize())return
 if(gesture)gestureEnd(true)
 if(stationAnimation)stopSlide()
 render(y)
 if(y>0)view.scrollTop=frac*Math.max(0,view.scrollHeight-view.clientHeight)
}
function queueResize(){
 if(!viewportFrame)viewportFrame=requestAnimationFrame(()=>{viewportFrame=0;onResize()})
}
function settleViewport(){
 queueResize()
 clearTimeout(settleTimer)
 settleTimer=setTimeout(queueResize,450)
}
// Keep the grid's intrinsic content width out of the WebView's viewport calculation.
if(host){
 mount.style.gridTemplateColumns='minmax(0,1fr)'
 mount.style.gridTemplateRows='minmax(0,1fr)'
 mount.style.contain='strict'
 document.documentElement.style.webkitTextSizeAdjust='100%'
}
if(window.ResizeObserver)new window.ResizeObserver(queueResize).observe(mount)
window.addEventListener('resize',settleViewport)
window.addEventListener('orientationchange',settleViewport)
window.screen?.orientation?.addEventListener?.('change',settleViewport)
window.visualViewport?.addEventListener('resize',queueResize)
window.addEventListener('pageshow',settleViewport)
window.addEventListener('pagehide',()=>{remember();save()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){cancelScrub?.();if(gesture)gestureEnd(true);stopSlide();remember();save();cancelAnimationFrame(raf);raf=0}else{setToday();autoWeather();wakeFx();settleViewport()}});

document.addEventListener('click',e=>{
 if(Date.now()<suppressTap){e.stopImmediatePropagation();e.preventDefault();return}
 const target=e.target.closest('[data-device]');if(target){device=target.dataset.device;onResize()}
 if(e.target.closest('[data-close]'))sheet.close();
},true);
// Preview a seek locally. Keep the audio engine and the layout out of pointermove.
function paintProgress(area,f,sec){
 const dot=area.previousElementSibling,bar=dot?.previousElementSibling
 if(dot?.localName!=='circle'||!bar)return
 const x=+area.getAttribute('x')+f*Number(area.getAttribute('width'))
 dot.setAttribute('cx',x);bar.setAttribute('x2',x)
 const label=area.nextElementSibling
 if(label?.localName==='text'){
  const now=clock(sec),end=clock(S.duration)
  if(label.textContent!==now)label.textContent=now
  if(label.nextElementSibling?.localName==='text'&&label.nextElementSibling.textContent!==end)label.nextElementSibling.textContent=end
 }else{
  const clockNode=[...$('foot').querySelectorAll('text')].find(n=>/^\d+:\d\d +\/ /.test(n.textContent))
  const t=clock(sec)+'  /  '+clock(S.duration)
  if(clockNode&&clockNode.textContent!==t)clockNode.textContent=t
 }
}
let cancelScrub
document.addEventListener('pointerdown',e=>{
 const area=e.target.closest('[data-action="seek"]')
 if(!area||dragging||!selectTrack(S.current)||!S.duration||e.isPrimary===false||e.button>0)return
 const bounds=area.getBoundingClientRect(),id=e.pointerId,track=sound,duration=S.duration
 if(!bounds.width)return
 dragging=true
 const dot=area.previousElementSibling,bar=dot.previousElementSibling
 const oldRadius=dot.getAttribute('r'),oldWidth=bar.getAttribute('stroke-width')
 dot.style.transformBox='fill-box';dot.style.transformOrigin='center'
 const sample={time:Date.now(),lastX:0}
 feedback('tick')
 let frame=0,sec,first=e.clientX
 area.setPointerCapture?.(id)
 dot.setAttribute('r',9)
 bar.setAttribute('stroke-width',5)
 const frameBox=$('screen').getBoundingClientRect()
 const tip=document.createElement('output')
 tip.setAttribute('aria-hidden','true')
 const top=(bounds.top-frameBox.top)/ratio
 tip.style.cssText='position:absolute;pointer-events:none;z-index:7;top:'+(top>62?top-50:top+34)+'px;left:0;width:88px;padding:4px;text-align:center;border-radius:8px;background:#112f42;border:1px solid #fef1d9a0;color:#fff0d9;font:600 16px/24px ui-monospace,monospace'
 $('screen').appendChild(tip)
 function draw(){
  frame=0
  const f=sec/duration
  paintProgress(area,f,sec)
  if(!tip.isConnected)return
  tip.textContent=clock(sec)
  const x=Math.max(6,Math.min(winW-94,(bounds.x-frameBox.x+bounds.width*f)/ratio-44))
  tip.style.transform='translate3d('+x+'px,0,0)'
 }
 function preview(p){
  if(p.pointerId!==id)return
  const raw=Math.max(0,Math.min(1,(p.clientX-bounds.left)/bounds.width))
  // Fine adjustment by moving away from the track vertically, without edge jumps.
  const slow=Math.min(1,Math.max(0,(Math.abs(p.clientY-e.clientY)-36)/82))
  const f=sec==null||!slow||raw===0||raw===1?raw:sec/duration+(raw-sec/duration)*(1-.72*slow)
  sec=f*duration
  sampleDrag(sample,p.clientX-first,Date.now())
  if(!frame)frame=requestAnimationFrame(draw)
 }
 function finish(p){
  if(!dragging||p?.pointerId!=null&&p.pointerId!==id)return
  const commit=p?.type==='pointerup'&&track===sound&&area.isConnected
  if(commit)preview(p)
  dragging=false;cancelScrub=null;tip.remove()
  cancelAnimationFrame(frame)
  for(const event of ['pointerup','pointercancel','blur'])window.removeEventListener(event,finish)
  window.removeEventListener('pointermove',preview)
  area.removeEventListener('lostpointercapture',finish)
  if(area.hasPointerCapture?.(id))area.releasePointerCapture(id)
  dot.setAttribute('r',oldRadius);bar.setAttribute('stroke-width',oldWidth)
  if(commit){
   S.elapsed=audio.currentTime=sec;remember();draw();save();feedback('tick')
   if(!motionOff())dot.animate?.([{transform:'scale(1.8)'},{transform:'scale(1)'}],{duration:210,easing:easeOut})
  }else if(track===sound)paintProgress(area,Math.min(1,audio.currentTime/duration),audio.currentTime)
  suppressTap=Date.now()+165
 }
 cancelScrub=finish
 for(const event of ['pointerup','pointercancel','blur'])window.addEventListener(event,finish)
 area.addEventListener('lostpointercapture',finish)
 window.addEventListener('pointermove',preview)
 preview(e)
},true)


// A single, clipped preview for the adjacent tab. The player and navigation stay mounted.
const stationIndex=page=>stationTabs.findIndex(([key])=>key===page)
const stationPositions=new Map()
// WebKit and Android can composite the scrolling element separately. Put the
// scroller and its neighbour on one belt; only the non-scrolling parent moves.
const pageClip=view.parentNode&&document.createElement('div')
const pageBelt=pageClip?document.createElement('div'):view
if(pageClip){
 pageClip.style.cssText='position:absolute;overflow:hidden;contain:layout paint;isolation:isolate'
 pageBelt.style.cssText='position:absolute;inset:0;touch-action:pan-y pinch-zoom;transition:none'
 view.parentNode.insertBefore(pageClip,view)
 pageClip.appendChild(pageBelt)
 pageBelt.appendChild(view)
}
let stationSlide=null,stationAnimation=null,slideEntering=false
const easeOut='cubic-bezier(.2,.82,.25,1)'
function stopSlide(){
 stationAnimation?.cancel();stationAnimation=null
 stationSlide?.remove();stationSlide=null
 pageBelt.style.transform='';pageBelt.style.willChange='';view.style.backgroundColor=''
}
function stationTarget(page){
 const target=stationPositions.get(page)||{}
 const args={scroll:target.scroll||0}
 if(page==='listen')Object.assign(args,{audioTab:target.audioTab??1,listId:target.listId||''})
 if(page==='shelf')Object.assign(args,{sort:target.sort??S.sort,filter:target.filter??S.filter})
 if(page==='home')args.vol=target.vol||D.volumes[0].id
 return args
}
function navigateStation(dest){
 const old=stationIndex(S.page),to=stationIndex(dest)
 if(old<0||to<0||old===to)return false
 stationPositions.set(S.page,where())
 const args=stationTarget(dest)
 stack=[]
 slideEntering=true
 try{go(dest,args,'replace')}finally{slideEntering=false}
 feedback('tick')
 return true
}
// Measured in screen points per millisecond, with recent samples only. Holding
// the finger still or dragging back must not leave an old fling velocity.
function sampleDrag(g,x,now){
 const prev=g.lastX||0,elapsed=now-(g.lastTime??g.time)
 if(elapsed>104)g.velocity=0
 if(x!==prev){
  const instant=(x-prev)/Math.max(8,elapsed)
  g.velocity=g.velocity*instant>0?.44*g.velocity+.56*instant:instant
  g.lastTime=now;g.lastX=x
 }
 const speed=Math.min(1,Math.abs(g.velocity||0)/1.55)
 const gap=146-83*speed
 if(Math.abs(x-(g.tickX||0))>=18&&now-(g.tickTime??g.time)>=(!g.tickTime?Math.min(48,gap):gap)){
  g.tickTime=now;g.tickX=x
  feedback('drag',.23+speed*.53)
 }
}
function moveStation(g){
 const w=measured.area,dir=g.dx<0?1:-1
 const target=stationTabs[stationIndex(g.page)+dir]?.[0]
 if(g.dir!==dir){
  stationSlide?.remove();stationSlide=null
  g.dir=dir;g.dest=target
  if(target&&pageClip){
   const args=stationTarget(target)
   const m=compose({...S,...args,page:target,returnFromBible:false,loading:false},D,winW,winH)
   const panel=document.createElement('div')
   panel.setAttribute('aria-hidden','true');panel.inert=true
   panel.style.cssText='position:absolute;pointer-events:none;overflow:hidden;top:0;left:'+(dir*w)+'px;width:'+w+'px;height:100%;background:'+m.paper
   const y=Math.min(args.scroll,Math.max(0,m.h-(winH-m.topH-m.footH)))
   serial=500000
   const items=m.main.filter(el=>el.type!=='hit'&&(!Number.isFinite(el.y)||el.type==='group'||el.y<y+winH+100))
   panel.innerHTML='<svg width="'+w+'" height="'+winH+'" viewBox="0 '+y+' '+w+' '+winH+'">'+items.map(el=>node4(el,D,false)).join('')+'</svg>'
   pageBelt.appendChild(panel)
   stationSlide=panel
  }
 }
 const d=Math.abs(g.dx)
 // Direct tracking through halfway, then slightly compress the final stretch.
 const shift=target?Math.min(w,Math.min(w*1.1,d)-w*.25*Math.max(0,Math.min(1.1,d/w)-.5)**2):Math.min(64,w*.14)*(1-Math.exp(-d/98))
 g.offset=-dir*shift
 pageBelt.style.willChange='transform'
 pageBelt.style.transform='translate3d('+g.offset+'px,0,0)'
 view.style.backgroundColor=measured.paper
 // @preview-only-start
 if(host&&globalThis.streamDev&&pageClip&&d>48&&!g.traced){
  g.traced=true
  requestAnimationFrame(()=>{
   if(gesture!==g)return
   const a=view.getBoundingClientRect(),b=stationSlide?.getBoundingClientRect()
   host.traceDrag?.([g.page,g.dest||'edge',Math.round(g.dx),Math.round(a.left-pageClip.getBoundingClientRect().left),b?Math.round(b.left):'-',motionOff()?'reduced':'normal'].join(' '))
  })
 }
 // @preview-only-end
}
function settleStation(g,cancel){
 const w=measured.area,d=Math.abs(g.dx),dir=g.dx<0?1:-1
 const dest=stationTabs[stationIndex(g.page)+dir]?.[0]
 const forward=Date.now()-(g.lastTime??g.time)>96?0:-(g.velocity||0)*dir
 const pass=dest&&!cancel&&g.nav===navVersion&&g.page===S.page&&
  d>=w*.5&&forward>=-.16&&(d>=w*.6||forward>=.13)
 if(motionOff()||!pageBelt.animate||cancel){stopSlide();if(pass)navigateStation(dest);return}
 const from=g.offset||0
 const duration=pass?Math.round(282-93*Math.min(1,forward/1.45)):305
 const smooth=(el,x,to)=>{
  const at=u=>({transform:'translate3d('+(x+(to-x)*u)+'px,0,0)'})
  return el.animate([at(0),{...at(.87),offset:.55},{...at(.984),offset:.78},at(1)],{duration,easing:'cubic-bezier(.25,.55,.35,1)',fill:'both'})
 }
 const anim=stationAnimation=smooth(pageBelt,from,pass?-dir*w:0)
 const finish=()=>{
  if(stationAnimation!==anim)return
  stopSlide()
  if(pass&&g.nav===navVersion&&g.page===S.page)navigateStation(dest)
 }
 anim.onfinish=finish
 // Suspended or dropped animation frames must never leave the view off screen.
 setTimeout(finish,duration+64)
}
// Move the real glyph, not just its transparent SVG hit area. Keep hit bounds fixed.
const pressKeys=new Set(['play','pause','prev','next','fav','collect','speed','repeat','shuffle','foldMini','restoreMini','mark','download','listenVol','playList','track','voice','queue','sleep','timer'])
let heldControl
function releasePress(fired=false){
 const held=heldControl;heldControl=null
 if(!held)return
 held.animation.cancel()
 if(held.still){if(held.icon.isConnected)held.icon.animate([{opacity:.55},{opacity:1}],{duration:160});return}
 if(held.icon.isConnected)held.icon.animate([{transform:'scale(.75)'},{transform:'scale(1.22)',offset:.44},{transform:'scale(.96)',offset:.77},{transform:'scale(1)'}],{duration:fired?345:185,easing:'ease-out'})
}
function pressStart(el){
 releasePress()
 if(!el||!pressKeys.has(el.dataset.action.split(':')[0]))return
 let icon=el.previousElementSibling
 if(icon?.localName==='text'&&el.dataset.action!=='speed')icon=icon.previousElementSibling
 if(!icon?.animate||!icon.hasAttribute('data-control')&&el.dataset.action!=='speed')return
 const still=motionOff()
 const animation=icon.animate(still?[{opacity:.6},{opacity:.55}]:[{transform:'scale(1)'},{transform:'scale(.73)'}],{duration:88,easing:'ease-out',fill:'forwards'})
 heldControl={icon,animation,still}
}
function pressMotion(target){
 if(!target||!target.getBoundingClientRect||!document.createElement)return
 const action=target.dataset.action.split(':')[0]
 if(!pressKeys.has(action))return
 const box=target.getBoundingClientRect(),origin=$('screen').getBoundingClientRect()
 if(!box.width||box.width/ratio>168)return
 const dot=document.createElement('span')
 if(!dot.animate)return
 const size=Math.max(32,Math.min(66,box.height/ratio*1.13))
 const cx=action==='play'&&box.width/ratio>100?23:box.width/ratio*.5
 dot.setAttribute('aria-hidden','true')
 dot.style.cssText='pointer-events:none;position:absolute;z-index:5;border-radius:50%;border:2.5px solid #ff7445;background:#ff794d44;width:'+size+'px;height:'+size+'px;left:'+((box.left-origin.left)/ratio+cx-size*.5)+'px;top:'+((box.top+box.height*.5-origin.top)/ratio-size*.5)+'px'
 $('screen').appendChild(dot)
 const motion=motionOff()?dot.animate([{opacity:.9},{opacity:.6,offset:.52},{opacity:0}],{duration:270}):dot.animate([{transform:'scale(.54)',opacity:.95},{transform:'scale(1.1)',opacity:.77,offset:.46},{transform:'scale(1.48)',opacity:0}],{duration:415,easing:'ease-out'})
 motion.onfinish=motion.oncancel=()=>dot.remove()
 setTimeout(()=>dot.remove(),510)
}
document.addEventListener('pointerdown',e=>pressStart(e.target.closest('[data-action]')),true)
document.addEventListener('pointerup',()=>releasePress(true),true)
document.addEventListener('pointercancel',()=>releasePress(),true)
window.addEventListener('blur',()=>{releasePress();if(gesture)gestureEnd(true);cancelBrand()})


// iOS cancels a pointer sequence as soon as scrolling begins. Listen for real touch
// events, claim just the intended axis, and leave normal reading and pinch zoom alone.
let gesture=null
function gestureStart(e,p){
 if(stationAnimation)stopSlide()
 if(gesture||sheet.open||$('modal').open||dragging||e.target.closest('input,select,textarea,button,#earth,[data-action="seek"]'))return
 const bounds=$('screen').getBoundingClientRect(),x=(p.clientX-bounds.left)/ratio,y=(p.clientY-bounds.top)/ratio
 const a=measured.hero,hx=x-measured.rail,hy=y-measured.topH+view.scrollTop
 let kind=''
 if(S.page==='home'&&a&&y>measured.topH&&y<winH-measured.footH&&hx>=a.x&&hx<a.x+a.w&&hy>=a.y&&hy<a.y+a.height)kind='banner'
 else if(S.showMini&&!S.miniFolded&&S.page!=='player'&&e.target.closest('[data-action="player"]')&&y>=winH-measured.footH)kind='mini'
 else if(S.page!=='home'&&x<28&&(stack.length||stationIndex(S.page)<0))kind='back'
 else if(stationIndex(S.page)>=0&&hx>=0&&y>=measured.topH&&y<winH-measured.footH)kind='station'
 else if(S.page==='player'&&view.scrollTop<2&&y<winH*.63)kind='down'

 if(!kind)return
 lastNotice=Date.now()
 gesture={kind,x:p.clientX,y:p.clientY,dx:0,dy:0,time:Date.now(),page:S.page,nav:navVersion}
}
function gestureMove(e,p){
 const g=gesture
 if(!g)return
 if(!p||S.page!==g.page||navVersion!==g.nav)return gestureEnd(true)
 const dx=g.dx=(p.clientX-g.x)/ratio,dy=g.dy=(p.clientY-g.y)/ratio
 const vertical=g.kind==='down'||g.kind==='up'||g.kind==='mini'||g.kind==='fold'
 if(!g.active){
  if(Math.max(Math.abs(dx),Math.abs(dy))<7)return
  if(vertical?Math.abs(dy)<1.2*Math.abs(dx):Math.abs(dx)<1.2*Math.abs(dy))return gestureEnd(true)
  if(g.kind==='mini')g.kind=dy>0?'fold':'up'
  if(g.kind==='back'&&dx<0||g.kind==='down'&&dy<0||g.kind==='up'&&dy>0)return gestureEnd(true)
  g.active=true
  releasePress()
  if(g.kind==='station')for(const a of view.getAnimations?.()||[])a.cancel()
 }
 if(e.cancelable)e.preventDefault()
 // Following a finger is direct manipulation. Reduced motion only skips the
 // automatic transition on release, never the movement under the finger.
 if(g.kind==='station'){
  moveStation(g)
  sampleDrag(g,dx,Date.now())
  return
 }
 if(motionOff()&&g.kind!=='banner')return
 if(g.kind==='banner'&&document.createElement&&view.appendChild){
  const a=measured.hero
  if(!g.track){
   const outer=document.createElement('div')
   outer.style.cssText='position:absolute;overflow:hidden;pointer-events:none;background:#102f42;left:'+a.x+'px;top:'+a.y+'px;width:'+a.w+'px;height:'+a.height+'px'
   g.overlay=outer
   const strip=document.createElement('div')
   strip.style.cssText='display:flex;position:absolute;left:0;top:0;width:300%;height:100%;will-change:transform'
   for(const offset of [-1,0,1]){
    const page=offset===0?measured:compose({...S,news:(S.news+offset+D.feed.length)%D.feed.length},D,winW,winH)
    const shape=page.main.slice(page.hero.start,page.hero.end).filter(v=>v.type!=='hit'&&v.type!=='shade')
    strip.insertAdjacentHTML('beforeend','<svg width="'+a.w+'" height="'+a.height+'" viewBox="'+[a.x,a.y,a.w,a.height].join(' ')+'">'+shape.map(o=>node4(o,D,false)).join('')+'</svg>')
   }
   outer.appendChild(strip);view.appendChild(outer);g.track=strip
  }
  g.track.style.transform='translate3d('+(-a.w+Math.max(-a.w,Math.min(dx,a.w)))+'px,0,0)'
 }else if(!motionOff()){
  g.track=['up','fold'].includes(g.kind)?$('foot'):$('box')
  g.track.style.transform=vertical?'translateY('+Math.min(58,Math.max(-60,dy*.67))+'px)':'translateX('+Math.max(0,dx*.8)+'px)'
 }
}
function gestureEnd(cancel){
 const g=gesture;gesture=null
 if(!g?.active)return
 suppressTap=Date.now()+340;lastNotice=Date.now()
 if(g.kind==='station')return settleStation(g,cancel)
 const vertical=g.kind==='up'||g.kind==='down'||g.kind==='fold',distance=vertical?g.dy:g.dx
 const pass=!cancel&&g.nav===navVersion&&g.page===S.page&&
  (Math.abs(distance)>Math.min(80,winW*.15)||Math.abs(distance)>23&&Date.now()-g.time<300)&&
  (g.kind==='banner'||(g.kind==='up'?distance<0:distance>0))
 if(g.overlay){
  const width=measured.hero.w
  const target=pass?(distance<0?-2*width:0):-width
  g.track.style.transition=motionOff()?'none':'transform 155ms ease-out'
  g.track.style.transform='translate3d('+target+'px,0,0)'
  setTimeout(()=>g.overlay.remove(),165)
 }else if(g.track){
  g.track.style.transition='transform 150ms ease-out';g.track.style.transform=''
  setTimeout(()=>g.track.style.transition='',165)
 }
 if(!pass)return
 if(g.kind==='banner'){
  const i=(S.news+(distance<0?1:-1)+D.feed.length)%D.feed.length
  const done=()=>{if(g.nav===navVersion&&S.page==='home')act('news:'+i)}
  if(g.overlay)setTimeout(done,155);else done()
 }else if(g.kind==='fold')act('foldMini')
 else if(g.kind==='up')go('player')
 else back()
}
// UIKit supplies horizontal pans even when WKWebView cancels its own touch sequence.
window.streamPan=(state,x,y,dx,dy)=>{
 if(state===0){
  const target=document.elementFromPoint(x,y)
  if(!target)return
  if(!gesture)gestureStart({target},{clientX:x,clientY:y})
  if(gesture){gesture.native=true;if(!gesture.touchTime){gesture.x=x;gesture.y=y}}
 }
 if(!gesture?.native)return
 if(state===3)return gestureEnd(true)
 if(state===1&&gesture.touchTime&&Date.now()-gesture.touchTime<35)return
 gestureMove({cancelable:false},{clientX:x+dx,clientY:y+dy})
 if(state===2)gestureEnd(false)
}
document.addEventListener('touchstart',e=>e.touches.length===1?gestureStart(e,e.touches[0]):gestureEnd(true),{passive:true,capture:true})
document.addEventListener('touchmove',e=>{
 if(e.touches.length!==1)return gestureEnd(true)
 if(gesture){gesture.touchTime=Date.now();gestureMove(e,e.touches[0])}
},{passive:false,capture:true})
document.addEventListener('touchend',e=>{if(!gesture?.native){if(gesture?.active&&e.changedTouches?.length)gestureMove(e,e.changedTouches[0]);gestureEnd(false)}},true)
document.addEventListener('touchcancel',()=>{if(!gesture?.native)gestureEnd(true)},true)
document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button===0)gestureStart(e,e)})
document.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')gestureMove(e,e)})
document.addEventListener('pointerup',e=>{if(e.pointerType==='mouse'){if(gesture?.active)gestureMove(e,e);gestureEnd(false)}})
document.addEventListener('pointercancel',e=>{if(e.pointerType==='mouse')gestureEnd(true)})


$('pages').innerHTML='<option value="">页面预览</option>'+stagePages.map(([a,b])=>'<option value="'+a+'">'+b+'</option>').join('');
$('pages').onchange=e=>{const p=e.target.value;if(!p)return;if(p==='reader')go('reader',{id:!S.online?featured:S.id});else act(p)};
$('climate').onchange=e=>{const k=e.target.value;if(!k)return;act((weatherLabel[k]?'weatherDemo:':'light:')+k);e.target.value=''};
// Only replace the notice artwork and caption, leaving reading position and playback alone.
function changeBulletin(index,automatic=false){
 if(!D.feed[index])return
 S.news=index;lastNotice=Date.now()
 const layer=view.querySelector('[data-bulletin]')
 if(!layer||S.page!=='home'){render();return}
 const next=compose(S,D,winW,winH),a=next.hero
 layerMarkup.delete(view);serial=400000
 // Keep hit targets in their original order and load the visible image immediately.
 layer.innerHTML=next.main.slice(a.start,a.end).map(e=>node4(e,D,e.type!=='pic')).join('')
 fitTypography(layer)
 measured=next
 if(automatic&&!motionOff())layer.animate?.([{opacity:.52},{opacity:1}],{duration:265,easing:'ease-out'})
}
let lastPointer='',keyboardFocus=false
document.addEventListener('pointerdown',e=>{lastPointer=e.pointerType;keyboardFocus=false},true)
document.addEventListener('keydown',()=>{keyboardFocus=true},true)
document.addEventListener('visibilitychange',()=>{
 lastNotice=Date.now()
 if(document.hidden&&gesture)gestureEnd(true)
})
function rotateBulletin(){
 if(S.page!=='home'||!measured.hero||D.feed.length<2)return
 // Touch devices can keep :hover or :focus-within long after a tap.
 const focused=keyboardFocus&&view.contains(document.activeElement)
 const hover=lastPointer!=='touch'&&window.matchMedia('(hover:hover) and (pointer:fine)').matches&&view.querySelector('[data-bulletin]:hover')
 if(document.hidden||gesture||dragging||sheet.open||$('modal').open||focused||hover||view.scrollTop>measured.hero.h*.55){
  lastNotice=Date.now();return
 }
 if(Date.now()-lastNotice>=10000)changeBulletin((S.news+1)%D.feed.length,true)
}
setInterval(()=>{
 if(S.sleep&&Date.now()>=S.sleep){audio.pause();S.playing=false;S.sleep=0;render();msg('睡眠定时已暂停播放')}
 rotateBulletin()
},1000)
setInterval(()=>{
 setToday()
 if(['weather','home','meet'].includes(S.page)&&!document.hidden)render()
},60000);
setInterval(autoWeather,60000*5);
reduced.addEventListener?.('change',()=>render());
setupSize();render(0);restoreDownloads()
host?.start()

if(globalThis.streamGraph&&!S.preferOffline)connect(true)
autoWeather()
