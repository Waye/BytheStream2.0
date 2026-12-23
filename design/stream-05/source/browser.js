const host=globalThis.StreamHost;
const $=id=>document.getElementById(id),audio=host?.audio||$('audio'),view=$('content');
const payload=JSON.parse($('payload').textContent);$('payload').remove();
const lazyStats={books:0,images:0,audio:0}
function lazyProperty(object,key,load){
 Object.defineProperty(object,key,{configurable:true,enumerable:true,get(){
  const value=load()
  Object.defineProperty(object,key,{configurable:true,enumerable:true,value,writable:true})
  return value
 }})
}
function takeChunk(id){const node=$(id),raw=node.textContent;node.remove();return raw}
for(const v of payload.scripture)v.forEach((id,i)=>lazyProperty(v,i,()=>{
 const value=JSON.parse(takeChunk(id));lazyStats.books++;return value
}))
for(const kind of ['images','audio'])for(const entry of Object.values(payload[kind])){
 const id=entry.chunk
 if(!id)continue
 lazyProperty(entry,'url',()=>{
  const [type,b64]=takeChunk(id).split(','),raw=atob(b64),bytes=new Uint8Array(raw.length)
  for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i)
  lazyStats[kind]++
  return URL.createObjectURL(new Blob([bytes],{type:type.slice(5).split(';')[0]}))
 })
}
const offline=makeDB(payload)
offline.deferImages=true
let pictureObserver
function mountPictures(transition=false){
 if(pictureObserver)pictureObserver.disconnect()
 function show(node){
  const entry=D.images[node.getAttribute('data-pic')]
  if(entry&&!entry.failed&&node.getAttribute('href')!==entry.url)node.setAttribute('href',entry.url)
 }
 if(typeof IntersectionObserver!=='undefined'&&!pictureObserver){
  pictureObserver=new IntersectionObserver(entries=>{
   for(const {target,isIntersecting} of entries)if(isIntersecting&&target.isConnected){
    show(target);pictureObserver.unobserve(target)
   }
  },{root:view,rootMargin:'300px 0px'})
 }
 for(const part of [view,$('side'),$('head'),$('foot')]){
  for(const node of part.querySelectorAll('image[data-pic]')){
   if(node.hasAttribute('href'))continue
   const rect=transition&&part===view&&node.getBoundingClientRect()
   if(rect&&rect.bottom>0&&rect.top<window.innerHeight)show(node)
   else if(part===view&&pictureObserver)pictureObserver.observe(node)
   else show(node)
  }
 }
}
const S=init4();let D=offline,stack=[],timer,findTimer,navVersion=0,searchVersion=0,sound='',measured,ratio=1,filterTheme=null;
if(globalThis.streamApp)Object.assign(S,{fav:[],queue:[]})
const initialPrefs=['weatherSource','preferOffline','haptics','lightTouch','miniFolded','fav','queue','theme','size','trad','rate','prefersStill','liked','positions','current','playlists','recent','book','chapter','verse','deviceLabel','parallel','follow','version','voice','shuffle','repeat'];
try{const prefs=JSON.parse(localStorage.getItem('stream05-preferences')||localStorage.getItem('stream04-preferences'));if(prefs)for(let k of initialPrefs)if(k in prefs)S[k]=prefs[k]}catch{}
function save(){try{localStorage.setItem('stream05-preferences',JSON.stringify(Object.fromEntries(initialPrefs.map(k=>[k,S[k]]))));return true}catch{return false}}
function msg(s){$('notice').textContent=s;$('notice').classList.add('on');clearTimeout(timer);timer=setTimeout(()=>$('notice').classList.remove('on'),2400)}
const where=()=>({collapseEvent:S.collapseEvent,epoch:S.epoch,archiveEra:S.archiveEra,atlasView:S.atlasView,orbit:S.orbit,mapFocus:S.mapFocus,page:S.page,returnFromBible:S.returnFromBible,id:S.id,vol:S.vol,audioTab:S.audioTab,listId:S.listId,service:S.service,place:S.place,news:S.news,filter:S.filter,sort:S.sort,query:S.query,limit:S.limit,scroll:view.scrollTop,focusPhoto:S.focusPhoto});
function go(page,params={},mode='push'){
 cancelBrand();cancelScrub?.();stopBeats()
 if(gesture)gestureEnd(true)
 if(stationAnimation)stopSlide()
 if(S.immersive&&stationIndex(page)<0&&page!==S.page)setImmersive(false,false)
 if(S.page==='study'&&page!=='study')stopSpoken()
 if(page==='study')S.manual=false
 if(page==='home'&&mode==='push'){stack=[];mode='replace'}
 if(mode==='push'&&S.page!==page||mode==='push'&&page==='reader'&&params.id!==S.id){if(S.page!=='menu'||page==='menu'){stack.push(where());if(stack.length>70)stack.shift()}}
 pendingImages.clear();const ver=++navVersion;clearTimeout(findTimer);++searchVersion;
 Object.assign(S,{returnFromBible:page==='study'&&['history','atlas','reader','player','notebook','meet'].includes(stack.at(-1)?.page),page,formError:'',error:'',loading:false,focusPhoto:false},params);
 if(page==='study'&&mode==='back')S.returnFromBible=['history','atlas','reader','player','notebook','meet'].includes(stack.at(-1)?.page)
 if(page==='home'&&mode!=='back'&&!params.vol)S.vol=D.volumes[0].id;
 if(page==='search'&&mode!=='back'&&!params.query){S.query='';S.limit=10;S.results=[]}
 if(S.online&&['issue','reader'].includes(page))S.loading=true
 render(params.focusPhoto?'photo':params.scroll||0,page==='search'&&!S.query);
 if(page==='study'&&S.verse>1)view.scrollTop=Math.max(0,(measured.verseAt||0)-15);
 if(S.online)loadRoute(ver);if(page==='study')getVerses();if(page==='home')lastNotice=Date.now()
}
function back(){const old=stack.pop();if(old)go(old.page,old,'back');else go('home',{},'replace')}
function openImage(key){
 const img=D.images[key];if(!img||img.failed)return msg('原图暂不可用');
 $('preview').src=img.url;$('preview').classList.remove('large');$('zoom').textContent='放大';$('modal').showModal()
}
$('preview').onclick=$('zoom').onclick=()=>{$('zoom').textContent=$('preview').classList.toggle('large')?'适合屏幕':'放大'};
$('dismiss').onclick=()=>$('modal').close();
const activeLoads=new Set(),pendingImages=new Map()
let repaintImage=0
function nextImages(){
 if(!repaintImage)repaintImage=requestAnimationFrame(()=>{repaintImage=0;render()})
 while(activeLoads.size<4&&pendingImages.size){
  const [key,[db,v,f]]=pendingImages.entries().next().value;pendingImages.delete(key)
  if(db===D)fetchImage(v,f)
 }
}
function requestVisibleImages(){
 if(['home','issue','search','favorites'].includes(S.page))for(const e of measured.legacy||measured.main){
  if(e.act?.startsWith('read:')&&e.y>=view.scrollTop-300&&e.y<=view.scrollTop+winH+350){
   const a=D.articles[e.act.slice(5)];if(a?.firstImage)fetchImage(a.volume,a.firstImage)
  }
 }
 if(S.page==='shelf'){
  let items=D.volumes.filter(e=>!S.filter||e.coverImage);if(S.sort)items.reverse();
  const n=winW>=1024?5:winW>=768?4:2, width=(measured.area-(n===2?44:n===4?64:76)-(n===2?19:25)*(n-1))/n;
  let i=Math.max(0,Math.floor((view.scrollTop-151)/(width*1.33+79))-1)*n;
  for(const e of items.slice(i,i+Math.max(14,Math.ceil(winH/(width*1.33+79)+3)*n)))fetchImage(e.id,e.coverImage)
 }else if(S.page==='reader'){
  const a=D.articles[S.id];if(!a?.content)return;
  const tags=a.content.map(tag).filter(Boolean);
  const loaded=tags.findIndex(m=>!D.images[imgKey(a.volume,m[1])]);
  if(loaded<0)return;
  const next=(measured.legacy||measured.main).find(e=>e.act==='retryimg:'+imgKey(a.volume,tags[loaded][1]));
  if(loaded<2||next&&next.y<view.scrollTop+1600)fetchImage(a.volume,tags[loaded][1])
 }
}
function fetchImage(volume,file){
 if(!file)return;
 const key=imgKey(volume,file),url=imageURL(volume,file);
 if(!url||activeLoads.has(key)||D.images[key]||pendingImages.has(key))return;
 if(pendingImages.size>=32)pendingImages.delete(pendingImages.keys().next().value);
 if(activeLoads.size>=4){pendingImages.set(key,[D,volume,file]);return}
 activeLoads.add(key);const im=new Image(),target=D;
 im.onload=()=>{activeLoads.delete(key);target.images[key]={w:im.naturalWidth,h:im.naturalHeight,url};nextImages()};
 im.onerror=()=>{activeLoads.delete(key);target.images[key]={failed:true};nextImages()};
 im.referrerPolicy='no-referrer';im.src=url
}
// Keep metadata for the shelf, release older remote bodies without touching packaged content.
const recentBodies=new Map()
function touchBody(id){
 if(!S.online||!D.articles[id]?.content||id===welcome)return
 recentBodies.delete(id);recentBodies.set(id,true)
 if(recentBodies.size>24){
  const victim=recentBodies.keys().next().value
  recentBodies.delete(victim)
  const a=D.articles[victim]
  if(a&&offline.articles[victim]!==a)delete a.content
  for(const row of D.volumes.find(v=>v.id===a?.volume)?.rows||[])if(row.id===victim&&offline.articles[victim]!==row)delete row.content
 }
}
function cacheArticle(raw,requireBody=false){
 const a=normalize(raw);
 // Some older invitations carry the complete letter in title. Normalize before validating.
 if(requireBody===true&&!a.content?.some(line=>line.trim()))throw Error('missing body')
 if(a.content)a.readAt=Date.now()
 if(!a.content&&D.articles[a.id]?.slug===a.slug&&D.articles[a.id]?.content){a.content=D.articles[a.id].content;a.readAt=D.articles[a.id].readAt}
 D.articles[a.id]=a;if(S.page==='reader'&&S.id===a.id)fetchImage(a.volume,a.firstImage);
 if(S.page==='reader'&&S.id===a.id&&a.content)for(const m of a.content.map(tag).filter(Boolean).slice(0,2))fetchImage(a.volume,m[1])
 return a
}
const character=()=>S.trad?'traditional':'simplified';
// A number of historical issues only have _s records in Atlas. Use the same
// display conversion as the packaged reader, retaining the original source ID.
async function issueForReader(v,c){
 const issue=await gql('volume',{v,c})
 if(c!=='traditional'||issue.articlesByVolume?.length!==0)return issue
 return gql('volume',{v,c:'simplified'})
}
async function articleForReader(v,slug){
 const {article}=await gql('article',{v,slug})
 if(article!==null||!slug.endsWith('_t'))return article
 return (await gql('article',{v,slug:canonical(slug)})).article
}
async function loadIssue(id){
 const db=D,c=character(),v=db.volumes.find(e=>e.id===id);if(!v||(v.loaded===c&&Date.now()-v.loadedAt<graphTTL.audio))return;
 const [issue,audioSet]=await Promise.all([issueForReader(id,c),gql('audio',{v:id}).catch(()=>null)]);
 if(db!==D||c!==character())return;
 if(!issue.volume||!issue.articlesByVolume?.length)throw Error('Empty issue');
 Object.assign(v,issue.volume,{rows:issue.articlesByVolume.map(row=>cacheArticle(row)),loaded:c,loadedAt:Date.now()});
 fetchImage(id,v.coverImage);
 for(const a of audioSet?.audioEpisodes||[]){
  if(!a.streamUrl||typeof a.id!=='string'||!a.id.startsWith(id+':'))continue
  let url
  try{url=new URL(a.streamUrl,graph)}catch{continue}
  if(url.username||url.password||url.protocol!=='https:'||!D.articles[canonical(a.id)])continue
  if(!D.magIds.includes(canonical(a.id)))D.magIds.push(canonical(a.id));
  D.audio[canonical(a.id)]={url:url.href,sec:a.durationSeconds||0}
 }
}
async function loadRoute(ver){
 const {page,id,vol}=S;
 if(page==='search')return find(false);
 if(!['home','reader','shelf','issue','spread','favorites'].includes(page))return;
 S.loading=true;
 try{
  if(page==='reader'&&id!=='welcome'){
   const v=Number(id.split(':')[0]),slug=slugFor(id,S.trad);
   if(!D.articles[id]?.content||D.articles[id].slug!==slug||!(Date.now()-D.articles[id].readAt<graphTTL.article)){
    render();const article=await articleForReader(v,slug);if(ver!==navVersion)return;
    if(!article||canonical(article.id)!==id)throw Error('missing')
    cacheArticle(article,true)
   }
   touchBody(id);await loadIssue(v)
  }else if(['issue','home','spread'].includes(page)){
   await loadIssue(vol);
   // Return the main issue before prefetching older issues. Stop when the user navigates.
   if(page==='home'&&ver===navVersion&&!navigator.connection?.saveData&&!/2g/.test(navigator.connection?.effectiveType||'')){
    const db=D
    setTimeout(async()=>{
     for(const e of db.volumes.filter(e=>e.id!==vol).slice(0,3)){
      if(ver!==navVersion||db!==D||document.hidden)return
      try{await loadIssue(e.id)}catch{}
     }
     if(ver===navVersion&&D===db)render()
    },80)
   }
  }else if(page==='favorites'){
   const missing=[...new Set(S.fav.filter(key=>!D.articles[key]).map(key=>Number(key.split(':')[0])))].filter(Number.isInteger)
   for(const volume of missing){
    if(ver!==navVersion)return
    await loadIssue(volume)
   }
  }else if(page==='shelf')requestVisibleImages()
 }catch{if(ver===navVersion){
  if(page==='reader'&&!D.articles[id]?.content&&offline.articles[id]?.content)D.articles[id]=offline.articles[id]
  msg(page==='reader'&&D.articles[id]?.content?'网络异常，已保留本机原稿':'未能加载原稿，请重试或切换离线版')
 }}
 finally{if(ver===navVersion){S.loading=false;render()}}
}
async function find(focus,more=false){
 const q=S.query.trim(),ver=++searchVersion;
 if(!more){S.results=[];S.limit=10;S.total=0}
 if(!S.online||!q){S.loading=false;render(more?view.scrollTop:0,focus);return}
 S.loading=true;render(more?view.scrollTop:0,focus);
 try{
  const offset=more?S.results.length:0
  let c=more?S.searchCharacter:character(),query=more?S.searchQuery:q
  let {search}=await gql('search',{q:query,c,offset})
  if(ver!==searchVersion)return
  if(!more&&c==='traditional'&&search.total===0){
   const hans=new Map(Object.entries(D.hant).map(([s,t])=>[t,s]))
   c='simplified';query=Array.from(q,ch=>hans.get(ch)||ch).join('')
   search=(await gql('search',{q:query,c,offset})).search
  }
  if(ver!==searchVersion)return;
  S.searchCharacter=c;S.searchQuery=query
  S.results.push(...search.articles.map(row=>cacheArticle(row)));S.total=search.total;S.limit=Math.max(10,S.results.length)
 }catch{if(ver===searchVersion)msg('搜索失败，请稍后重试')}
 finally{if(ver===searchVersion){S.loading=false;render(view.scrollTop,focus)}}
}
let connecting=false
async function connect(automatic=false){
 if(connecting||!graph)return
 if(S.online){
  recentBodies.clear();stationPositions.clear()
  // Don't stop a track already playing when switching catalog sources.
  if(!offline.audio[S.current]&&D.audio[S.current]){
   offline.audio[S.current]=D.audio[S.current]
   offline.articles[S.current]=D.articles[S.current]
  }
  D=offline
  Object.assign(S,{online:false,preferOffline:true,vol:D.volumes[0].id,query:''})
  save();go('home',{},'replace');msg('已回到离线原稿');return
 }
 connecting=true
 const startNav=navVersion,c=character()
 let stage='volumes',started=Date.now()
 if(!automatic)msg('正在连接期刊服务…')
 try{
  const result=await gql('volumes')
  const volumes=readerVolumes(result.volumes)
  if(globalThis.streamDev)console.info('Reader catalog',Date.now()-started,'ms',volumes.length,'issues',result.volumes.length,'records')
  const first=volumes[0]?.id
  if(!first||first!==result.latestVolume)throw Error('empty')
  stage='volume';started=Date.now()
  const issue=await issueForReader(first,c)
  if(!issue.volume||!issue.articlesByVolume?.length)throw Error('empty')
  if(c!==character())return
  const articles={...offline.articles},rows=issue.articlesByVolume.map(raw=>normalize(raw))
  for(const a of rows){
   if(a.volume!==first||!a.slug)throw Error('Invalid issue')
   if(articles[a.id]?.content&&articles[a.id].slug===a.slug)a.content=articles[a.id].content
   articles[a.id]=a
  }
  Object.assign(volumes[0],issue.volume,{rows})
  for(const vol of volumes.slice(1))vol.rows=offline.volumes.find(x=>x.id===vol.id)?.rows||[]
  D={...offline,volumes,articles,magIds:[...offline.magIds],audio:{...offline.audio},images:{...offline.images}}
  stationPositions.clear()
  S.online=true;S.preferOffline=false
  if(S.page==='home'&&(navVersion===startNav||!volumes.some(v=>v.id===S.vol)))S.vol=first
  save();render()
  if(['reader','issue','home','spread','shelf','search','favorites'].includes(S.page))await loadRoute(++navVersion)
  if(!automatic&&S.online)msg('已连接期刊服务 · 第 '+first+' 期')
 }catch(error){
  if(globalThis.streamDev)console.warn('Reader connection',stage,Date.now()-started,error.name,/^HTTP \d+$/.test(error.message)?error.message:'')
  if(!S.online)msg('期刊服务未连接，继续使用离线原稿')
 }
 finally{connecting=false}
}
let playbackToken=0
function selectTrack(id){
 return !!D.audio[id]&&id===sound
}
function audioError(id){
 S.playing=false;render();
 if(!sheet.open&&D.articles[id]?.kind==='bible'){
  const track=D.articles[id]
  dialog('暂时无法在这里播放','<p>'+escapeXML(track.title+' · '+track.author)+'</p>'+btn('bibleSource:'+id,audioSourceLabel(track))+btn('play:'+id,'再试一次'))
 }else if(!sheet.open&&D.articles[id]?.kind==='sermon'){
  dialog('暂时无法播放录音',btn('read:'+id,'查看原始录音和官网链接')+btn('play:'+id,'再试一次'))
 }else msg('未能播放，请检查网络后重试')
}
async function play(id,toggle=false){
 stopSpoken();S.manual=false;
 const item=D.audio[id];if(!item)return msg('这篇暂时没有录音');
 if(id!==S.current){cancelScrub?.();stopBeats();S.rate=1}
 if(host)return host.play(id,toggle)
 const token=++playbackToken;
 if(D.articles[id]?.kind==='bible')S.voice=D.articles[id].voice
 if(toggle&&id===sound&&!audio.paused){audio.pause();S.playing=false;render();return}
 if(!S.queue.includes(id))S.queue.push(id);
 if(id!==sound||audio.error||!!S.offline[id]!==!!localURL||(!localURL&&!item.url)){
  if(sound&&!audio.ended)remember()
  audio.pause();sound='';S.playing=false;S.current=id;S.duration=item.sec;S.elapsed=S.positions[id]||0;S.showMini=true
  if(localURL){URL.revokeObjectURL(localURL);localURL=''}
  if(S.offline[id]){
   try{
    const url=await cachedPlayback(id)
    if(token!==playbackToken||S.current!==id){URL.revokeObjectURL(url);return}
    localURL=url
   }catch{if(token!==playbackToken)return;delete S.offline[id];msg('找不到下载，尝试在线播放')}
  }
  if(!localURL&&item.lookup&&!item.url){
   render();msg('正在连接信望爱有声圣经…')
   try{item.url=resolveAudio(await fetchJSON(item.lookup))}catch{if(token===playbackToken)audioError(id);return}
  }
  if(token!==playbackToken||S.current!==id)return
  sound=id;audio.src=localURL||item.url;audio.playbackRate=S.rate;audio.currentTime=S.elapsed;mediaInfo(id)
 }
 if(audio.ended)audio.currentTime=0;
 try{
  await audio.play()
  if(token!==playbackToken)return
  S.playing=!audio.paused;S.recent=[id,...S.recent.filter(t=>t!==id)].slice(0,80);save();render()
 }catch{if(token===playbackToken&&id===sound)audioError(id)}
}
audio.addEventListener('timeupdate',updateAudio);audio.addEventListener('loadedmetadata',updateAudio);
audio.addEventListener('ended',()=>{S.positions[S.current]=0;save();advance(1,false)});
audio.addEventListener('error',()=>{
 if(!sound||!D.audio[sound])return
 const a=D.audio[sound]
 if(a.remote&&a.url!==a.remote){a.url=a.remote;play(sound);return}
 if(a.lookup)delete a.url
 audioError(sound)
})
// Account access is optional. Never create a local identity or send an
// unverified email to the legacy loginOrRegister mutation.
function signIn(provider='email'){
 const name=({email:S.trad?'郵箱':'邮箱',Google:'Google',Facebook:'Facebook'})[provider]
 if(!name)return
 const title=name+(S.trad?' 登入':' 登录')
 const copy=S.trad?'這項登入方式暫未開放。你可以繼續以訪客身分使用，收藏和筆記會保留在這台裝置。':'这项登录方式暂未开放。你可以继续以访客身份使用，收藏和笔记会保留在这台设备。'
 dialog(title,'<p>'+copy+'</p><button class="primary" data-close>知道了</button>')
}
function act(action,node,ev){
 if(globalThis.streamApp&&action==='connect'&&!globalThis.streamGraph)return
 if(action==='brand')return brandTap(ev)
 if(action!=='immersive')cancelBrand()
 if(action==='immersive')return setImmersive(!S.immersive)
 if(node)pressMotion(node)
 if(action!=='speed')stopBeats()
 if(host&&action==='remove:'+S.current)host.stop()
 if(extended(action,node,ev))return;
 const [k,...parts]=action.split(':'),a=parts.join(':'),v=+a;
 if(['home','search','player','queue','favorites','places','login','register','profile','settings','legal','privacy','menu','shelf','spread'].includes(k)){
  const target=k==='register'?'login':k;
  if(target==='shelf')S.filter=false;

  if(target===S.page&&target!=='home'){view.scrollTop=0;return}
  go(target);return
 }
 switch(k){
  case 'back':return back();
  case 'top':view.scrollTop=0;return;
  case 'vol':{
   if(S.page!=='home')return go('home',{vol:v},'replace')
   const offset=measured.issueStrip-view.scrollTop
   go('home',{vol:v,scroll:view.scrollTop},'replace')
   if(Number.isFinite(offset))view.scrollTop=Math.max(0,measured.issueStrip-offset)
   return
  }
  case 'issue':return go('issue',{vol:v});
  case 'read':return go('reader',{id:a,vol:D.articles[a]?.volume||S.vol});
  case 'news':S.news=v;break;
  case 'place':return go('places',{place:v},S.page==='places'?'replace':'push');
  case 'map':window.open(['','https://maps.google.com/?q=450+Dundas+St+West,+Toronto,+ON','https://maps.google.com/?q=2610+Birchmount+Rd,+Scarborough,+ON'][v],'_blank','noopener,noreferrer');return;
  case 'web':window.open(D.memories[v][5],'_blank','noopener,noreferrer');return;
  case 'all':case 'originals':S.filter=k==='originals';render(0);return;
  case 'sort':S.sort=!S.sort;render(0);return;
  case 'zoom':{let e=D.volumes.find(x=>x.id===S.vol);return openImage(imgKey(S.vol,e.coverImage))}
  case 'image':return openImage(a);
  case 'retryimg':{delete D.images[a];let [i,...f]=a.split('-');fetchImage(+i,f.join('-'));break}
  case 'retry':return loadRoute(navVersion);
  case 'fav':{feedback('tick');let had=S.fav.includes(a);S.fav=had?S.fav.filter(id=>id!==a):[a,...S.fav];msg(had?'已移出收藏':'已收藏');break}
  case 'add':if(S.queue.includes(a))return go('queue');S.queue.push(a);msg(D.audio[a]?'已加入播放队列':'已加入队列，暂无录音');break;
  case 'remove':S.queue=S.queue.filter(x=>x!==a);if(a===S.current){audio.pause();sound='';S.playing=false;S.rate=1;S.showMini=false;S.current=S.queue.find(x=>D.audio[x])||welcome;S.duration=D.audio[S.current].sec;S.elapsed=0}break;
  case 'up':case 'down':{let i=S.queue.indexOf(a),j=i+(k==='up'?-1:1);if(i>=0&&S.queue[j])[S.queue[i],S.queue[j]]=[S.queue[j],S.queue[i]];break}
  case 'play':if(D.audio[a])feedback('tap');return play(a,true);
  case 'pause':feedback('tap');return play(S.current,true);
  case 'prev':case 'next':feedback('tap');return advance(k==='prev'?-1:1);
  case 'speed':{const rates=[.75,1,1.25,1.5,2];S.rate=rates[(rates.indexOf(S.rate)+1)%rates.length];audio.playbackRate=S.rate;save();render();rateBeats();return}
  case 'seek':{
   if(!selectTrack(S.current)||!S.duration)return;const b=node.getBoundingClientRect();let f=ev.clientX?(ev.clientX-b.left)/b.width:.5;
   audio.currentTime=Math.max(0,Math.min(1,f))*S.duration;S.elapsed=audio.currentTime;remember();feedback('tick');break
  }
  case 'listenVol':{
   const e=D.volumes.find(x=>x.id===v);let playable=(e?.rows||[]).filter(x=>D.audio[x.id]).map(x=>x.id);
   if(!playable.length){msg('本期暂时没有录音，试试欢迎辞');return go('player')}
   S.queue=[...new Set([...playable,...S.queue])];play(playable[0]);go('player');return
  }
  case 'size':S.size=v;break;
  case 'theme':filterTheme=null;S.theme=v;break;
  case 'trad':S.trad=!S.trad;save();if(S.online)loadRoute(++navVersion);break;
  case 'cn':case 'en':S.lang=k==='en';break;
  case 'clear':case 'query':S.query=a;return find(true);
  case 'more':if(S.online)return find(false,true);S.limit+=10;break;
  case 'signin':return signIn();
  case 'social':return signIn(a);
  case 'logout':S.user=null;stack=[];go('profile',{},'replace');return;
  case 'connect':return connect()
 }
 save();render()
}
document.addEventListener('click',e=>{let el=e.target.closest('[data-action]');if(el)act(el.dataset.action,el,e)});
document.addEventListener('input',e=>{
 let el=e.target;if(el.tagName!=='INPUT'||sheet.contains(el))return;
 if(el.name==='q'){
  S.query=el.value;clearTimeout(findTimer);++searchVersion;
  if(!e.isComposing)findTimer=setTimeout(()=>find(true),S.online?340:200)
 }else if(el.name==='podFilter'){S.podFilter=el.value;S.podLimit=15;clearTimeout(findTimer);if(!e.isComposing)findTimer=setTimeout(()=>{if(S.page==='listen'&&S.audioTab===1)render(0)},250)}else if(el.name)S[el.name]=el.value
});
document.addEventListener('keydown',e=>{
 if(e.isComposing||$('modal').open||$('sheet').open||e.target.tagName==='TEXTAREA'||e.target.tagName==='SELECT')return;
 if(e.key==='Escape')return S.immersive?setImmersive(false):back();
 if(e.target.tagName==='INPUT'){if(e.key==='Enter'){clearTimeout(findTimer);if(S.page==='search')find(true);else if(e.target.name==='podFilter'){e.target.blur();render(0)}else if(S.page==='login')signIn()}return}
 if(['Enter',' '].includes(e.key)&&e.target.dataset.action){e.preventDefault();act(e.target.dataset.action,e.target,e)}
});
view.addEventListener('scroll',()=>{if(S.online)requestVisibleImages();if(S.page==='search'&&!S.loading&&S.query&&view.scrollHeight-view.scrollTop-view.clientHeight<64){
 const total=S.online?S.total:offline.volumes.reduce((n,e)=>n+e.rows.length,0);
 if(S.limit<total&&(measured.legacy||measured.main).some(x=>x.act==='more'))act('more')
}});
