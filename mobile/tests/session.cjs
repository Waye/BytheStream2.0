const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const site=__dirname+(process.env.STREAM_RELEASE==='1'?'/../build/release/Site/':'/../Site/')
const html=fs.readFileSync(site+'index.html','utf8'),app=fs.readFileSync(site+'app.js','utf8')
const noop=()=>{},style=new Proxy({},{get:()=>noop})
async function scenario(platform,width,height,preview,viewport){
 const saved=preview?.saved??{},elements={},calls=[],timers=[]
 function el(id){
  return elements[id]??={clientHeight:height,scrollTop:0,textContent:'',innerHTML:'',style:{},classList:style,
   dataset:{},getContext:()=>style,querySelector:()=>null,querySelectorAll:()=>[],addEventListener:noop,
   contains:()=>false,remove:noop,matches:()=>false,showModal(){this.open=true},close(){this.open=false}}
 }
 for(const [,id,data] of html.matchAll(/<script [^>]*id="(payload|book-\d+)"[^>]*>([\s\S]*?)<\/script>/g))el(id).textContent=data
 let state=preview?.state??null
 const send=async({op,data})=>{
  calls.push({op,data})
  if(op==='preview')return !data.ip?'reload':preview?.reply||''
  if(op==='hasHaptics')return '3'
  if(op==='state')return state?JSON.stringify(state):''
  if(op==='list')return '["web-19-23"]'
  if(op==='lookup')return '{"mp3":"https://bible.fhl.net/audio.mp3"}'
  if(op==='load')state={token:data.token,id:data.items[data.index].id,playing:true,duration:100,position:0}
  if(op==='pause'&&state)state.playing=false
  if(op==='stop')state=null
  return ''
 }
 const document=Object.assign(el('document'),{body:el('body'),documentElement:el('root'),getElementById:el})
 const ctx=vm.createContext({document,navigator:{userAgent:platform},Blob,URL,AbortController,atob,innerWidth:width,innerHeight:height,
  localStorage:{getItem:k=>saved[k]??null,setItem:(k,v)=>saved[k]=v},matchMedia:()=>({matches:false}),addEventListener:noop,
  setInterval:(fn,ms)=>timers[ms]=fn,setTimeout:noop,clearTimeout:noop,requestAnimationFrame:()=>1})
 ctx.window=ctx
 if(viewport){
  Object.assign(ctx,viewport.api)
  Object.assign(el('mount'),{clientWidth:width,clientHeight:height})
  el('root').clientWidth=width
 }
 if(preview){
  const config=JSON.parse(el('payload').textContent)
  config.preview={host:'192.168.1.2',id:'a'.repeat(64)}
  el('payload').textContent=JSON.stringify(config)
  ctx.sessionStorage={getItem:k=>preview[k]??null,setItem:(k,v)=>preview[k]=v,removeItem:k=>delete preview[k]}
  ctx.location={origin:preview.origin,reload(){preview.refreshes++}}
 }
 if(preview?.fetch)ctx.fetch=preview.fetch
 if(platform==='Mac'){
  ctx.location.protocol='file:'
  el('audio').paused=true
  document.createElement=()=>({remove:noop})
  document.head={appendChild:script=>{preview.probe=script}}
 }else if(platform==='iPhone')ctx.webkit={messageHandlers:{stream:{postMessage:send}}}
 else ctx.StreamAndroid={send:(id,body)=>send(JSON.parse(body)).then(value=>ctx.streamReply(id,true,value))}
 vm.runInContext(app+'\n;globalThis.ui={S,act,go,render,play,fetchDownload,lazyStats}',ctx)
 const {S,act,go,render,play,fetchDownload,lazyStats}=ctx.ui
 if(preview){
  await new Promise(r=>setImmediate(r))
  return {ctx,go,S,play,el,check:timers[1700],calls,state:()=>state}
 }
 vm.runInContext(`S.prefersStill=true
 document.elementFromPoint=()=>({closest:()=>null})
 $('screen').getBoundingClientRect=()=>({top:0,left:0})
 const dragTest=(x,y,d)=>{window.streamPan(0,x,y,d/2,0);window.streamPan(2,x,y,d,0)}
 dragTest(304,164,-140)`,ctx)
 assert.equal(S.news,1)
 vm.runInContext('dragTest(263,164,133)',ctx);assert.equal(S.news,0)
 // A touch can leave a synthetic mouse hover behind in WKWebView.
 const banner=el('banner'),view=el('content')
 view.querySelector=selector=>selector.startsWith('[data-bulletin]')?banner:null
 ctx.matchMedia=()=>({matches:true})
 const due=()=>{vm.runInContext('lastNotice=Date.now()-11000',ctx);timers[1000]()}
 vm.runInContext('lastPointer="mouse"',ctx);due();assert.equal(S.news,0)
 vm.runInContext('lastPointer="touch"',ctx);due();assert.equal(S.news,1)
 assert.match(banner.innerHTML,/data-action="bulletin:1"/)
 assert.match(banner.innerHTML,/xlink:href="media\//)
 timers[1000]();assert.equal(S.news,1)
 el('sheet').open=true;due();assert.equal(S.news,1);el('sheet').open=false
 view.scrollTop=340;due();assert.equal(S.news,1)
 act('vol:78');assert.equal(S.vol,78);assert.ok(view.scrollTop>300)
 view.scrollTop=0;act('vol:85')
 S.news=vm.runInContext('D.feed.length-1',ctx);due();assert.equal(S.news,0)
 view.querySelector=()=>null;ctx.matchMedia=()=>({matches:false})
 go('listen');vm.runInContext('dragTest(12,164,135)',ctx);assert.equal(S.page,'home')
 timers[1000]();assert.equal(S.news,0);due();assert.equal(S.news,1)
 // Deliberate swipes move exactly one tab. Short, vertical and cancelled swipes stay put.
 const across=dx=>vm.runInContext('dragTest(winW*.64,winH-measured.footH-52,'+dx+')',ctx)
 across(-vm.runInContext('measured.area',ctx)*.49);assert.equal(S.page,'home')
 const roots=['home','shelf','listen','study','profile']
 for(let i=1;i<roots.length;i++){across(-width*.62);assert.equal(S.page,roots[i])}
 across(-width*.62);assert.equal(S.page,'profile')
 for(let i=3;i>=0;i--){across(width*.62);assert.equal(S.page,roots[i])}
 across(width*.62);across(-18);assert.equal(S.page,'home')
 vm.runInContext(`
  const x0=winW*.65,y0=winH-measured.footH-44
  window.streamPan(0,x0,y0,-22,100);window.streamPan(2,x0,y0,-90,180)
  window.streamPan(0,x0,y0,-180,0);window.streamPan(3,x0,y0,-290,0)
  gestureStart({target:{closest:()=>true}},{clientX:x0,clientY:y0})
  if(gesture)throw Error('Reserved gesture')`,ctx)
 assert.equal(S.page,'home')
 console.log(platform,width,height,'PASS · five-tab swipes, edges, vertical scroll and cancellation')
 S.prefersStill=false
 const tick=()=>new Promise(r=>setImmediate(r))
 await tick()
 assert.equal(S.page,'home');assert.equal(S.fav.length,0);assert.ok(lazyStats.books<=2)
 assert.ok(S.offline['web-19-23'])
 act('study');act('history');act('era:5');act('event:36');act('atlas:36')
 assert.equal(S.page,'atlas')
 act('mapFocus:罗马');assert.equal(S.mapFocus,'罗马')
 act('ref:44.28.11.16')
 assert.deepEqual([S.page,S.book,S.chapter,S.verse,S.rangeEnd],['study',44,28,11,16])
 act('back');assert.deepEqual([S.page,S.epoch,S.mapFocus],['atlas',36,'罗马'])
 act('back');assert.deepEqual([S.page,S.epoch,S.archiveEra],['history',36,5])
 go('home');act('ref:19.23.1.1')
 for(const page of ['listen','study','profile','shelf','home']){
   go(page);assert.doesNotMatch(el('content').innerHTML,/NaN|undefined|reader@example.org/)
 }
 act('profile');assert.equal(S.page,'profile')
 assert.match(el('content').innerHTML,/data-action="deviceName"/)
 assert.match(el('content').innerHTML,/data-action="login"/)
 act('login');assert.equal(S.page,'login')
 const account=el('content').innerHTML
 assert.match(account,/账号服务暂未开放/)
 assert.doesNotMatch(account,/type="email"|演示账号/)
 const beforeAuth=calls.filter(c=>c.op!=='theme').length
 for(const method of ['social:Google','social:Facebook','signin']){
  assert.ok(account.includes('data-action="'+method+'"'))
  act(method);assert.match(el('sheet').innerHTML,/暂未开放/);el('sheet').close()
  assert.equal(S.user,null)
 }
 assert.equal(calls.filter(c=>c.op!=='theme').length,beforeAuth)
 act('back');assert.equal(S.page,'profile')
 act('login');act('home');assert.equal(S.page,'home')
 go('listen');await tick()
 assert.equal(calls.filter(c=>c.op==='theme').at(-1).data.color,0x0c2f42)
 S.theme=1;go('reader',{id:'85:1_prayer_s'});await tick()
 assert.equal(calls.filter(c=>c.op==='theme').at(-1).data.color,0x102f42)
 S.theme=0;go('home')
 await play('welcome')
 assert.equal(calls.find(c=>c.op==='load').data.items[0].url,'media/welcome.mp3')
 // Folding changes only the available reading height, never the media session.
 const mediaOps=()=>calls.filter(c=>['stop','pause','load','play','seek'].includes(c.op)).length
 const hapticCount=()=>calls.filter(c=>c.op==='haptic').length
 assert(S.hasHaptics&&S.variableTouch&&S.heavyTouch)
 const beforeDrag=hapticCount()
 vm.runInContext("lastFeedback=-Infinity;sampleDrag({time:0},-126,118)",ctx)
 assert.equal(hapticCount(),beforeDrag+1)
 assert.equal(calls.at(-1).data.kind,'drag')
 assert(calls.at(-1).data.level>.5)
 vm.runInContext('setImmersive(true);if(measured.rail||measured.footH||measured.topH)throw Error("bars");setImmersive(false)',ctx)
 assert.equal(mediaOps(),1)
 go('profile');assert(el('content').innerHTML.includes('haptics'))
 assert(el('content').innerHTML.includes('touchLevel'))
 vm.runInContext('lastFeedback=-Infinity',ctx);act('touchLevel');assert(calls.at(-1).data.level<.58)
 vm.runInContext('lastFeedback=-Infinity',ctx);act('touchLevel');assert.equal(calls.at(-1).data.level,1)
 const priorCount=hapticCount()
 S.hasHaptics=false;S.heavyTouch=false;S.touchStatus='无马达';render()
 assert(!el('content').innerHTML.includes('data-action="haptics"'))
 assert(el('content').innerHTML.includes('feedbackTest'))
 vm.runInContext("lastFeedback=-Infinity;feedback('tap');feedback('drag')",ctx)
 assert.equal(hapticCount(),priorCount)
 S.hasHaptics=true;S.heavyTouch=true;S.touchStatus='可用';render()
 act('haptics');act('fav:85:1_prayer_s')
 assert.equal(JSON.parse(saved['stream05-preferences']).haptics,false)
 assert.equal(hapticCount(),priorCount)
 vm.runInContext('lastFeedback=-Infinity',ctx)
 act('haptics');assert.equal(hapticCount(),priorCount+1)
 act('fav:85:1_prayer_s');go('home')
 vm.runInContext('lastFeedback=-Infinity',ctx)
 const count=mediaOps(),initial=vm.runInContext('measured.footH',ctx)
 assert.ok(el('foot').innerHTML.includes('foldMini'))
 act('foldMini')
 assert.equal(hapticCount(),priorCount+2)
 assert.equal(S.miniFolded,true)
 assert.equal(vm.runInContext('measured.footH',ctx),initial-(width<768?59:84))
 assert.equal(JSON.parse(saved['stream05-preferences']).miniFolded,true)
 state.position=34;await timers[400]()
 assert.equal(S.playing,true);assert.equal(S.elapsed,34)
 for(const p of ['history','atlas','home','reader','study','shelf','queue','profile']){
  go(p,p==='reader'?{id:'85:1_prayer_s'}:{})
  assert.equal(el('foot').innerHTML.includes('foldMini'),false)
  assert.ok(['side','foot','head'].some(id=>el(id).innerHTML.includes('restoreMini')),p)
 }
 go('home')
 act('restoreMini')
 assert.equal(S.page,'home');assert.equal(S.elapsed,34)
 assert.ok(el('foot').innerHTML.includes('foldMini'))
 S.prefersStill=true
 vm.runInContext(`gestureStart({target:{closest:s=>s==='[data-action="player"]'}},{clientX:150,clientY:winH-measured.footH+22})
 gestureMove({cancelable:false},{clientX:150,clientY:winH-measured.footH+78});gestureEnd(false)`,ctx)
 assert.ok(S.miniFolded)
 S.prefersStill=false
 act('enqueue:85:11_li_s');await tick()
 assert.equal(calls.filter(c=>c.op==='queue').at(-1).data.items.length,2)
 state.id='85:11_li_s';state.position=32;state.playing=false
 await timers[400]();assert.equal(S.current,state.id);assert.equal(S.elapsed,32);assert.equal(S.playing,false)
 assert.equal(S.miniFolded,true)
 assert.equal(mediaOps(),count)
 act('restoreMini');assert.ok(el('foot').innerHTML.includes('foldMini'))
 assert.equal(S.playing,false);assert.equal(mediaOps(),count)
 state.position=0
 await timers[400]();assert.equal(JSON.parse(saved['stream05-preferences']).positions[state.id],0)
 await play('web-19-23');assert.equal(calls.filter(c=>c.op==='load').at(-1).data.items.find(i=>i.id==='web-19-23').url,'offline')
 await play('b-19-23');assert.equal(S.voice,'zh')
 await fetchDownload('b-19-23');assert.ok(S.offline['b-19-23'])
 const pod=JSON.parse(el('payload').textContent).recordings[0].id
 await play(pod);assert.equal(S.current,pod);act('collect:'+pod);assert(S.liked.includes(pod))
 act('speed');act('repeat');act('timer:10');render()
 const q=calls.filter(c=>c.op==='queue').at(-1).data
 assert.equal(q.rate,S.rate);assert.equal(q.repeat,S.repeat);assert(q.sleep>0)
 assert.equal(S.rate,1.25)
 await play(pod,true);assert.equal(S.rate,1.25)
 await play(pod,true);assert.equal(S.rate,1.25)
 await play('welcome');assert.equal(S.rate,1)
 assert.equal(calls.filter(c=>c.op==='load').at(-1).data.rate,1)
 act('speed');assert.equal(S.rate,1.25)
 state.id=pod;state.rate=1;await timers[400]()
 assert.equal(S.current,pod);assert.equal(S.rate,1)
 for(let n=0;n<100;n++)await play(n%2?'welcome':pod)
 assert.equal(S.current,'welcome');assert.equal(state.id,'welcome')
 act('queueDelete:welcome');await tick();assert.equal(state,null)
 console.log(platform,width,height,'PASS · packaged UI, local files, queue changes, remote state, offline, timer, 100 switches')
}
async function rotate(platform,w,h,landW,landH){
 const handlers={},frames=[],timers=new Map()
 const viewport={width:w,height:h,scale:1,addEventListener:(name,fn)=>handlers['visual'+name]=fn}
 const api={
  visualViewport:viewport,
  addEventListener:(name,fn)=>handlers[name]=fn,
  ResizeObserver:class{constructor(fn){handlers.observed=fn}observe(node){assert.ok(node)}},
  requestAnimationFrame:fn=>frames.push(fn),
  setTimeout:(fn,ms)=>{timers.set(ms,fn);return ms},clearTimeout:id=>timers.delete(id)
 }
 const {ctx,go,el,S}=await scenario(platform,w,h,{saved:{},refreshes:0},{api})
 const flush=()=>frames.splice(0).forEach(fn=>fn(0))
 const size=(width,height)=>{
  ctx.innerWidth=el('root').clientWidth=el('mount').clientWidth=viewport.width=width
  ctx.innerHeight=el('mount').clientHeight=viewport.height=height
  viewport.scale=1
 }
 const fits=(width,height)=>{
  const box=el('box').style
  assert.ok(Math.abs(parseFloat(box.width)-width)<1)
  assert.ok(Math.abs(parseFloat(box.height)-height)<1)
  assert.doesNotMatch(el('content').innerHTML,/NaN|undefined/)
 }
 for(const page of ['home','shelf','reader','study','listen']){
  go(page,page==='reader'?{id:'85:1_prayer_s'}:{})
  for(let i=0;i<4;i++){
   handlers.orientationchange();flush()
   size(landW,landH);handlers.observed();handlers.resize();flush();fits(landW,landH)
   // iOS can fire resize before the final safe area arrives.
   handlers.resize();flush()
   viewport.width=w;handlers.visualresize();flush()
   assert.ok(Math.abs(parseFloat(el('box').style.width)-w)<1)
   size(w,h)
   if(i%2)handlers.observed();else timers.get(450)()
   flush();fits(w,h)
   assert.equal(S.page,page)
   if(w<768)for(const id of ['home','shelf','listen','study','profile'])
    assert.ok(el('foot').innerHTML.includes('data-action="'+id+'"'))
  }
 }
 // Pinch and software keyboard change visible bounds without a rotation.
 viewport.width=w/2;viewport.height=h/3;viewport.scale=2;handlers.visualresize();flush();fits(w,h)
 size(landW,landH);handlers.resize();size(w,h);handlers.resize();flush();fits(w,h)
 console.log(platform,w,h,'PASS · delayed and rapid rotations across five pages, visual zoom and keyboard')
}
async function live(platform,width,height){
 const test={refreshes:0,saved:{}}
 const boot=()=>scenario(platform,width,height,test)
 const a=await boot()
 const latest=run=>run.calls.filter(c=>c.op==='preview').at(-1)?.data
 assert.equal(latest(a).id,'a'.repeat(64))
 assert.equal(latest(a).ip,'192.168.1.2')
 a.go('shelf');a.go('reader',{id:'85:1_prayer_s'})
 await a.play('welcome')
 test.state=a.state();test.state.position=23
 test.reply='b'.repeat(64)
 await a.check();assert.equal(test.refreshes,0)
 a.S.playing=false
 for(const [begin,end] of [
  ['sheet.open=true','sheet.open=false'],
  ['document.hidden=true','document.hidden=false'],
  ['document.activeElement={matches:()=>true}','document.activeElement=null'],
  ['pendingDownloads.set("busy",true)','pendingDownloads.delete("busy")']
 ]){
  vm.runInContext(begin,a.ctx);await a.check();assert.equal(test.refreshes,0);vm.runInContext(end,a.ctx)
 }
 await a.check();assert.equal(test.refreshes,1)
 test.reply=''
 const b=await boot()
 assert.equal(latest(b).id,'b'.repeat(64))
 assert.equal(b.S.page,'reader')
 assert.equal(b.S.id,'85:1_prayer_s')
 assert.equal(b.S.current,'welcome')
 assert.equal(b.S.elapsed,23)
 assert.ok(b.S.playing)
 assert.equal(b.calls.some(c=>c.op==='load'||c.op==='stop'),false)
 assert.ok(b.calls.some(c=>c.op==='debug'&&c.data.message.startsWith('Preview applied ')))
 b.ctx.streamBack();assert.equal(b.S.page,'shelf')
 await b.check();assert.equal(test.refreshes,1)
 b.ctx.StreamHost.connect('')
 await new Promise(r=>setImmediate(r))
 assert.equal(test.refreshes,2)
 const c=await boot();await c.check()
 assert.equal(latest(c),undefined)
 assert.equal(test.saved['stream-preview-host'],'')
 console.log(platform,'PASS · signed preview bridge simulation, route, audio, edit protection, opt-out')
}
async function desktop(){
 const test={refreshes:0,saved:{}}
 const boot=()=>scenario('Mac',1440,900,test)
 const a=await boot()
 assert.equal(a.ctx.StreamHost,undefined)
 a.go('shelf');a.go('reader',{id:'85:1_prayer_s'})
 a.el('content').scrollTop=230
 const current=a.ctx.streamRevision
 assert.match(a.ctx.document.title,new RegExp(current))
 for(const [obj,field,value] of [[a.el('sheet'),'open',true],[a.el('audio'),'paused',false],
   [a.S,'spoken',1],[a.ctx.document,'activeElement',{matches:()=>true}]]){
  const prev=obj[field];obj[field]=value
  a.check();assert.equal(test.probe,undefined);obj[field]=prev
 }
 a.ctx.document.hidden=true
 a.check();assert.match(test.probe.src,/^revision\.js\?at=/)
 vm.runInContext(fs.readFileSync(site+'revision.js','utf8'),a.ctx)
 test.probe.onload();assert.equal(test.refreshes,0)
 // Simulate a build while the previous page is open.
 a.ctx.streamRevision='old';a.check()
 a.ctx.streamDesktopBuild(current);a.ctx.streamDesktopBuild(current)
 assert.equal(test.refreshes,1)
 const b=await boot()
 assert.equal(b.S.page,'reader');assert.equal(b.S.id,'85:1_prayer_s')
 assert.equal(b.el('content').scrollTop,230)
 vm.runInContext('back()',b.ctx);assert.equal(b.S.page,'shelf')
 console.log('Mac PASS · desktop reload, navigation and scroll, audio and editing guards')
}
async function services(){
 const requests=[],prefs={}
 const fetch=async(url,opts)=>{
  if(url.startsWith('https://api.open-meteo.com/')){
   requests.push('weather')
   return {ok:true,json:async()=>({timezone:'America/Toronto',current:{temperature_2m:-4,weather_code:73}})}
  }
  assert.equal(url,'http://127.0.0.1:4000/graphql')
  const {query}=JSON.parse(opts.body),op=query.split(/[ (]/)[1]
  requests.push(op)
  const v={id:86,subtitle:'测试期',count:1}
  const doc={volume:86,id:'86:1_demo_s',slug:'1_demo_s',title:'接口验证',author:'编辑部',category:'刊首语'}
  const data={Issues:{latestVolume:86,volumes:[v]},Issue:{volume:v,articlesByVolume:[doc]},
   Read:{article:{...doc,content:['线上正文']}},Recordings:{audioEpisodes:[{...doc,streamUrl:null}]},
   Find:{search:{total:1,articles:[doc]}}}[op]
  assert(data)
  return {ok:true,json:async()=>({data})}
 }
 const wait=()=>new Promise(r=>setImmediate(r))
 for(const platform of ['iPhone','Android','Mac']){
  requests.length=0
  const test={origin:'http://127.0.0.1:4000',fetch,saved:{...prefs}}
  const {S,ctx,go,el}=await scenario(platform,platform==='iPhone'?375:834,844,test)
  const run=code=>vm.runInContext(code,ctx)
  await wait()
  assert(S.online);assert.equal(S.vol,86)
  assert.equal(S.weather,'snow');assert.equal(S.placeName,'多伦多')
  assert.match(el('content').innerHTML,/data-weather="snow"/)
  for(const kind of ['clear','cloud','rain','snow','storm','wind']){
   run("act('weatherDemo:"+kind+"')")
   assert(el('content').innerHTML.includes('data-weather="'+kind+'"'))
  }
  run("act('weatherDemo:cloud');act('still')")
  assert(!el('content').innerHTML.includes('<animateTransform'))
  assert(!run("D.audio['86:1_demo_s']"))
  run("act('fav:86:1_demo_s');act('geo:reset')")
  go('reader',{id:'86:1_demo_s',vol:86});await wait()
  assert.match(el('content').innerHTML,/线上正文/)
  go('search',{query:'祷告'});await wait();assert.equal(S.results.length,1)
  assert.deepEqual(requests.slice().sort(),['Find','Issue','Issues','Read','Recordings','weather'].sort())
  await run('connect()');assert(!S.online);assert(S.fav.includes('86:1_demo_s'))
  requests.length=0
  const other=await scenario(platform,375,712,test);await wait()
  assert(!other.S.online);assert.equal(other.S.mode,'clock');assert.equal(requests.length,0)
  assert(other.S.fav.includes('86:1_demo_s'))
 }
 // Older volumes sometimes lack a traditional TOC and body. Keep the same
 // canonical ID, and don't flash a retry action while awaiting the network.
 for(const [platform,w] of [['iPhone',375],['Android',834],['Mac',1440]]){
  const seen=[]
  const archive=async(url,opts)=>{
   const {query,variables:args}=JSON.parse(opts.body),op=query.split(/[ (]/)[1]
   const v={id:args.v||86,subtitle:'溪水旁',count:1}
   const doc={volume:v.id,id:v.id+':1_read_s',slug:'1_read_s',title:'正确解读',category:'刊首语',author:'编辑部'}
   const missing=args.c==='traditional'
   if(op==='Find')seen.push([args.c,args.q,args.offset])
   const data={Issues:{latestVolume:86,volumes:[v,{...v,id:1}]},
    Issue:{volume:v,articlesByVolume:missing?[]:[doc]},Recordings:{audioEpisodes:[]},
    Read:{article:args.slug?.endsWith('_t')?null:{...doc,content:['我们祷告']}},
    Find:{search:missing?{total:0,articles:[]}:{total:2,articles:[doc]}}}[op]
   assert(data);return {ok:true,json:async()=>({data})}
  }
  const test={origin:'http://127.0.0.1:4000',fetch:archive,saved:{'stream05-preferences':JSON.stringify({trad:true,weatherSource:'clock'})}}
  const {ctx,S,go,el}=await scenario(platform,w,844,test)
  await wait();assert(S.online&&S.trad);assert.equal(S.vol,86)
  go('issue',{vol:1});assert.doesNotMatch(el('content').innerHTML,/data-action="retry"/)
  await wait();assert.match(el('content').innerHTML,/正確解讀/)
  go('reader',{vol:1,id:'1:1_read_s'});await wait()
  assert.match(el('content').innerHTML,/我們禱告/)
  assert.equal(vm.runInContext('D.articles[S.id].slug',ctx),'1_read_s')
  go('search',{query:'禱告'});await wait()
  await vm.runInContext('find(false,true)',ctx)
  assert.deepEqual(seen,[['traditional','禱告',0],['simplified','祷告',0],['simplified','祷告',1]])
  assert.equal(S.query,'禱告');assert.equal(S.results.length,2)
  console.log('PASS',platform,'traditional fallback · startup, missing issue, body, search, pagination')
 }
 const failed=await scenario('iPhone',375,712,{origin:'http://127.0.0.1:4000',fetch:async()=>{throw Error('offline')}})
 await wait()
 assert.equal(failed.S.online,false);assert.equal(failed.S.vol,85);assert.equal(failed.S.mode,'clock')
 console.log('PASS simulated GraphQL and weather · auto, reading, search, null audio, opt-out, reduced motion, offline')
}
module.exports={scenario}
if(require.main===module)(async()=>{
 await scenario('iPhone',375,712);await scenario('Android',834,1120);await scenario('Android',1194,816)
 await rotate('iPhone',320,616,610,299);await rotate('iPhone',375,712,712,354);await rotate('Android',834,1120,1194,816)
 if(app.includes('globalThis.streamDev=true;')){await live('iPhone',375,712);await live('Android',1194,816);await desktop();await services()}
})().catch(e=>{console.error(e);process.exitCode=1})
