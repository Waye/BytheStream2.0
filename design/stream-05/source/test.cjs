const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {db,widthOf,compose,init4,citations,chapterId,resolveAudio,stagePages,sky,localDay,decodeWeather,reading,tag}=require('./shared.cjs');
const {parseIndex,parseTimes,download,episode}=require('./sync.cjs')
assert.equal(db.feed.length,5)
assert.equal(db.recordings.length,new Set(db.recordings.map(e=>e.id)).size)
assert(db.recordings.length>=254)
assert.equal(db.recordings.filter(e=>e.sunday).length>=119,true)
assert.equal(citations('约翰福音3:16',db)[0].action,'ref:43.3.16.16')
assert.equal(citations('詩篇二十三篇一至三節',db)[0].action,'ref:19.23.1.3')
assert.equal(citations('太 5：1–4',db)[0].action,'ref:40.5.1.4')
assert.equal(citations('太 5：1000',db).length,0)
assert.equal(citations('約翰福音 3:16',db)[0].action,'ref:43.3.16.16')
assert.equal(resolveAudio({mp3:'/test.mp3'}),'https://bible.fhl.net/test.mp3')
assert.throws(()=>resolveAudio({mp3:'https://fakefhl.net/test.mp3'}))
const ex=db.recordings[0],html='<a href="'+ex.url+'">'+ex.label+'</a>'
assert.equal(episode(parseIndex(html+html)[0]).id,ex.id)
assert.throws(()=>parseIndex('<a href="https://bad.invalid/x.mp3">test</a>'))
const slots=parseTimes('<table><tr><td>主日崇拜</td><td>zoom会议号码: 123 234 345 密码: 1234</td><td>每周日上午11:15-12:45</td></tr></table>')
assert(!JSON.stringify(slots).includes("123"));assert(JSON.stringify(slots).includes("11:15-12:45"));assert.equal(citations("约伯记第6–7章",db)[0].action,"ref:18.6.1.1")
const week=init4(new Date('2026-12-23T18:00Z'),'America/Toronto')
// Every slide must show all four edges of the original and leave the magazine in place.
const devices=[[375,712],[712,335],[610,299],[744,1080],[768,1024],[834,1120],[920,560],[980,610],[1024,660],[1194,816],[1280,800],[1464,823],[1640,900]]
for(const [W,H] of devices)for(const showMini of [true,false]){
 let strip
 db.feed.forEach(({art},news)=>{
  const state={...week,page:'home',showMini,news}
  const m=compose(state,db,W,H),a=m.hero
  strip??=m.issueStrip
  assert.equal(m.issueStrip,strip)
  assert(a.y+a.height<=H-m.topH-m.footH+0.01,`banner below fold at ${W}x${H}`)
  const slide=m.main.slice(a.start,a.end)
  assert.equal(slide.filter(e=>e.act?.startsWith('news:')).length,db.feed.length)
  assert(slide.some(e=>e.act==='bulletin:'+news))
  for(const e of slide.filter(e=>e.type==='text')){
   assert(e.x+widthOf(e.t,e.size,e.space)<=a.x+a.w,`caption clipped ${W} ${art}`)
   assert(e.y-e.size>=a.y+a.h||e.x>=a.x+a.iw)
  }
  const detail=compose({...state,page:'meet',service:news},db,W,H)
  for(const parts of [slide,detail.main]){
   const pic=parts.find(e=>e.type==='pic'&&e.key===art)
   assert(pic&&!pic.corner)
   const image=db.images[art]
   assert(Math.abs(pic.iw/pic.ih-image.w/image.h)<1e-6)
   for(const dim of ['x','y','w','h'])assert(Math.abs(pic['i'+dim]-pic[dim])<0.01,`crop ${art} ${W}`)
  }
 })
}
console.log('Full artwork and stable layout:',devices.length*2*db.feed.length,'banner cases')
// Archive selection must not change the current issue, Bible or audio above it.
const titles=['本期阅读','继续读经','有声溪水旁','往期选读']
for(const [w,h] of devices){
 for(const theme of [0,1]){
  const home=vol=>compose({...week,page:'home',vol,theme,fav:[]},db,w,h)
  const m=home(85),archive=home(78)
  const beforeArchive=scene=>scene.main.filter(e=>e.y<scene.issueStrip)
  assert.deepEqual(beforeArchive(m),beforeArchive(archive))
  const headings=titles.map(title=>{
   const items=m.main.filter(e=>e.type==='text'&&e.t===title)
   assert.equal(items.length,1,title)
   return items[0]
  })
  if(w<768)assert(headings.every((e,i)=>!i||e.y>headings[i-1].y))
  else assert(headings[0].x<headings[1].x&&headings[1].y<headings[2].y)
  assert(headings[3].y>Math.max(...headings.slice(0,3).map(e=>e.y)))
  const hits=m.main.filter(e=>e.type==='hit')
  for(const act of ['issue:85','notebook','study','listen','shelf','collect:welcome','play:welcome','download:'+db.recordings[0].id])
   assert(hits.some(e=>e.act===act),act)
  const current=hits.filter(e=>e.act.startsWith('read:')&&e.y<m.issueStrip)
  assert(current.length&&current.every(e=>e.act.startsWith('read:85:')&&!hits.some(t=>t.act==='track:'+e.act.slice(5))))
  const past=hits.filter(e=>e.act.startsWith('read:')&&e.y>m.issueStrip)
  assert(new Set(past.map(e=>e.act.split(':')[1])).size>=3)
  assert(past.every(e=>!e.act.startsWith('read:85:')))
  const chosen=archive.main.filter(e=>e.y>archive.issueStrip&&e.act?.startsWith('read:'))
  assert(chosen.length&&chosen.every(e=>e.act.startsWith('read:78:')))
 }
}
console.log('Home sections, media controls, selected issue and archive:',devices.length*2,'cases')
const webLinks=new Set()
db.scripture[0].forEach((book,i)=>book.forEach((_,j)=>{
 const b=i+1,c=j+1,id=chapterId(b,c,'en')
 assert.equal(chapterId(b,c),'b-'+b+'-'+c)
 assert.equal(db.articles[id].voice,'en')
 const url=db.audio[id].url
 assert(url.startsWith('https://ebible.org/eng-web/audio/'+String(b).padStart(2,'0')+'_'))
 assert(url.endsWith('.mp3')&&!url.includes(' '))
 webLinks.add(url)
}))
assert.equal(webLinks.size,1189)
assert.equal(db.audio['web-43-3'].url,'https://ebible.org/eng-web/audio/43_John/0999%20John-Chapter%20Three.mp3')
for(const [id,name] of [['19-71','Seventy One'],['23-16','Sixteen'],['23-17','Seventeen'],['42-17','Seventeen'],['53-3','Three'],['66-22','Twenty Two']]){
 assert(decodeURIComponent(db.audio['web-'+id].url).endsWith(name+'.mp3'))
}
assert.equal(decodeWeather(75,0),'snow');assert.equal(decodeWeather(61,60),'rain');assert.equal(decodeWeather(95,22),'storm');
for(let v of db.scripture){assert.equal(v.length,66);assert.equal(v.flat().length,1189)}
const pages=stagePages.map(p=>p[0]).concat(['menu','settings','login','register','privacy','legal','favorites','issue','spread','places','search','profile']);
let count=0;
for(let W of [374,390,430,767,768,834,1023,1024,1152,1400,1640]){
 for(const item of [...pages,...[1,2,3].map(audioTab=>({page:"listen",audioTab})),...db.feed.map((_,service)=>({page:"meet",service})),{page:"study",size:3,book:19,chapter:119,version:2},{page:"study",size:3,book:52,chapter:3},{page:"study",size:3,book:9,chapter:31},{page:"player",current:ex.id}]){
  const page=item.page||item;
  let s={...week,page,vol:81,news:3,weather:'snow',degrees:-12,query:'祷告',...(item.page?item:{})};
  let m=compose(s,db,W,W<800?844:980);count++;
  assert(m.h>=0&&m.area>0&&m.footH<180);
  for(let k of ['main','head','foot','sidebar']){
   let L=k==='sidebar'?m.rail:k==='foot'?W:m.area;
   for(let e of m[k]){
    assert(Number.isFinite(e.x)&&Number.isFinite(e.y),page+e.type);
    if(e.type==='text'){
     const w=widthOf(e.t,e.size,e.space),x=e.x-(e.anchor==='end'?w:e.anchor==='middle'?w/2:0);
     assert(x>=-2&&x+w<=L+3,JSON.stringify([W,page,k,e.t,x,x+w,L]))
    }
    if(e.type==='pic')assert(db.images[e.key],e.key)
   }
  }
 }
}
for(const a of Object.values(db.articles).filter(a=>!a.kind&&a.id!=='welcome')){
 let m=compose({...week,page:'reader',id:a.id},db,390,844);
 assert.deepEqual(Array.from(m.legacy.filter(o=>o.type==='pic'),o=>o.key),Array.from(a.content.map(tag).filter(Boolean),p=>a.volume+'-'+p[1]));
}
console.log('Layout OK',count,'viewport/page checks, 97 articles in source order, 3 offline editions.');

// Test the exact packaged script, with a deterministic DOM, audio device, storage and network fixtures.
const code=fs.readFileSync('溪水旁-第五版.html','utf8'),payload=code.match(/id="payload">([\s\S]*?)<\/script>/)[1],script=code.match(/<script>([\s\S]*?)<\/script>/)[1];
const memory={},events={},els={},no=()=>{},cls={toggle:no,remove:no,add:no,contains:()=>false};
const ctx2=new Proxy({},{get:(o,k)=>k in o?o[k]:no});
function el(k){return els[k]??={focus:no,select:no,clientHeight:600,dataset:{},scrollTop:0,innerHTML:'',style:{},textContent:'',classList:cls,addEventListener:(ev,fn)=>{(events[k+ev]??=[]).push(fn)},remove:no,querySelector:()=>null,querySelectorAll:()=>[],getContext:()=>ctx2,contains:()=>false,showModal(){this.open=true},matches:()=>false,close(){this.open=false},getBoundingClientRect:()=>({left:0,x:0,top:0,width:340,height:80})}}
const doc=el('doc');Object.assign(doc,{body:el('body'),documentElement:el('root'),getElementById:el});el('payload').textContent=payload;
for(const [,key,raw] of code.matchAll(/id="(resource-\d+)">([\s\S]*?)<\/script>/g))el(key).textContent=raw;
const audio=el('audio');Object.assign(audio,{currentTime:0,paused:true,pause(){this.paused=true},async play(){this.paused=false}});
const win=el('win');win.matchMedia=()=>({matches:false});const calls=[];win.open=url=>calls.push(url);
let fail=false;
async function fetch(url,opt){
 calls.push(url);if(fail)return {ok:false};
 assert.equal(opt.credentials,'omit');
 let data=url.includes("au.php")?{record:[{mp3:"https://bible.fhl.net/test.mp3"}]}:url.includes('geojs')?{latitude:'43.6567',longitude:'-79.3678',city:'Toronto',timezone:'America/Toronto'}:url.includes('open-meteo')?{timezone:'America/Toronto',current:{temperature_2m:-2.4,weather_code:73,wind_speed_10m:11},daily:{sunrise:['2026-12-23T07:50'],sunset:['2026-12-23T16:40']}}:{verses:[{verse:1,text:'Verse fixture'}]};
 return {ok:true,json:async()=>data}
}
const c=vm.createContext({window:win,navigator:{},document:doc,atob,URL,Blob,AbortController,setTimeout,clearTimeout,setInterval:no,requestAnimationFrame:()=>1,fetch,localStorage:{setItem:(k,v)=>memory[k]=v,getItem:k=>memory[k]??null},innerWidth:1360,innerHeight:950});
vm.runInContext(script+'\n;globalThis.ui={S,act,go,render,lazyStats,save,locationWeather,getVerses,advance,paintEffects,remember,updateAudio,onResize,reading,now:()=>D}',c);
const {S,act,go,render,locationWeather,getVerses,advance,paintEffects,onResize,remember,now}=c.ui;
const wait=()=>new Promise(r=>setTimeout(r,5));

async function validate(){
 assert.equal(S.page,'home');assert(!calls.length)
 console.log('Initial metadata bytes',Buffer.byteLength(payload),'resources decoded',c.ui.lazyStats)
 assert(c.ui.lazyStats.books<=2);assert.equal(c.ui.lazyStats.audio,0)
 assert.equal(Object.keys(JSON.parse(payload).audio).length,2)
 for(let [p] of stagePages){if(p==='reader')go('reader',{id:'85:1_prayer_s'});else act(p);assert.doesNotMatch(el('content').innerHTML,/NaN|undefined/)}
 act('home');act('news:3');act('bulletin:3');assert.equal(S.service,3);act('official:3');assert(calls.pop().endsWith('/cgcte/'))
 act('listen');await act('play:welcome');assert(!audio.paused)
 S.elapsed=16;remember();act('collect:welcome');assert(S.liked.includes('welcome'));act('shuffle');act('shuffle');advance(1);await wait();assert.equal(S.current,'85:11_li_s')
 advance(-1);await wait();assert.equal(S.current,'welcome');assert.equal(S.elapsed,16)
 act('repeat');act('repeat');advance(1,false);await wait();assert.equal(S.current,'welcome');act('pause');assert(audio.paused)
 for(let type of ['snow','rain','storm','wind']){act('weatherDemo:'+type);paintEffects(300)}
 act('read:85:1_prayer_s');assert.match(el('content').innerHTML,/ref:19.89.14/)
 el('content').scrollTop=520;act('ref:43.3.16.18');assert.equal(S.verse,16);assert.equal(S.rangeEnd,18);assert(el('content').scrollTop>0);assert(S.returnFromBible);c.innerWidth=390;onResize();assert.match(el('head').innerHTML,/data-action="back"/)
 act('back');assert.equal(S.page,'reader');assert.equal(el('content').scrollTop,520)
 act('ref:43.3.16.16');act('mark:line');act('mark:highlight')
 for(let n of ['本地测试 <ok>','第二条感悟']){act('write');el('thought').value=n;act('saveNote:')}
 const journal=JSON.parse(memory['stream05-journal'])
 assert.equal(journal.notes.length,2);assert(journal.notes[0].device);assert.equal(journal.notes[0].key,'43.3.16');assert(journal.marks['43.3.16'].line)
 act('notebook');assert.match(el('content').innerHTML,/本地测试 &lt;ok&gt;/)
 const first=S.notes[0].id
 act('edit:'+first);el('thought').value='编辑后';act('saveNote:'+first);assert.equal(S.notes[0].body,'编辑后');assert.equal(S.notes.length,2)
 act('delOK:'+first);assert.equal(S.notes.length,1)
 let share='';c.navigator.share=async ({text})=>{share=text};act('shareNote:'+S.notes[0].id);assert(share.includes('本地测试'));assert(!share.includes(S.deviceLabel))
 act('note:'+S.notes[0].id);act('shareVerse');assert(!share.includes('本地测试'))
 c.innerWidth=834;onResize();assert.equal(S.verse,16);c.innerWidth=390;onResize();assert.equal(S.chapter,3)
 act('setVersion:2');assert.match(el('content').innerHTML,/ASV 1901/)
 assert.equal(calls.length,0);act('setVersion:4');await wait();assert.equal(calls[0],'https://api.getbible.net/v2/web/43/3.json');assert.match(el('content').innerHTML,/Verse fixture/)
 act('setVersion:0');act('collect:'+ex.id);assert(S.liked.includes(ex.id));act('newList:'+ex.id)
 el('newName').value='晨间';act('named:newList|'+ex.id);const list=S.playlists[0]
 act('collect:b-43-3');act('member:'+list.id+'|b-43-3');assert.equal(list.tracks.length,2)
 act('member:liked|b-43-3');assert(!S.liked.includes('b-43-3'));assert(list.tracks.includes('b-43-3'))
 act('openList:'+list.id);act('listDown:b-43-3');assert.equal(list.tracks[0],ex.id);act('playList');await wait();assert.equal(S.current,ex.id)
 assert([ex.local,ex.url].includes(audio.src));act('next');await wait();assert.equal(S.current,'b-43-3');assert.equal(audio.src,'https://bible.fhl.net/test.mp3')
 act('read:b-43-3');assert.equal(S.page,'study')
 S.elapsed=19;act('voice:study:en');await wait()
 act('parallel');assert(S.parallel)
 assert.match(el('content').innerHTML,/data-verse="16"/)
 audio.duration=300;audio.currentTime=78;c.ui.updateAudio()
 const cue=vm.runInContext('cueNumber()',c)
 assert(cue>1&&cue<36)
 vm.runInContext('holdFollow()',c);assert(S.manual);act('catchUp');assert(!S.manual)
 audio.currentTime=250;c.ui.updateAudio();assert(vm.runInContext('cueNumber()',c)>cue)
 act('parallel')
 assert.equal(S.current,'web-43-3');assert.equal(S.version,0);assert.equal(S.positions['b-43-3'],19)
 assert.equal(audio.src,db.audio['web-43-3'].url);assert(!audio.paused)
 assert.match(el('content').innerHTML,/collect:web-43-3/);assert.match(el('content').innerHTML,/English/)
 act('collect:web-43-3');act('member:'+list.id+'|web-43-3')
 assert(S.liked.includes('web-43-3'));assert(!S.liked.includes('b-43-3'))
 assert(list.tracks.includes('web-43-3')&&list.tracks.includes('b-43-3'))
 S.elapsed=34;act('player');act('voice:player:zh');await wait()
 assert.equal(S.elapsed,19);assert.equal(S.positions['web-43-3'],34)
 act('pause');act('voice:player:en');assert(audio.paused);assert.equal(S.elapsed,34)
 await act('play:web-43-3');assert(!audio.paused);assert.equal(audio.currentTime,34)
 assert.equal(JSON.parse(memory['stream05-preferences']).voice,'en')
 act('bibleSource:web-43-3');assert.equal(calls.at(-1),'https://ebible.org/eng-web/audio/43_John/')
 act('read:web-43-3');act('chapter:1');assert.equal(S.chapter,4)
 assert.match(el('content').innerHTML,/play:web-43-4/)
 act('voice:study:zh');assert.equal(S.current,'web-43-3');assert.equal(S.version,0)
 act('listen');act('audioTab:4');assert.match(el('content').innerHTML,/collect:b-43-4/);assert.match(el('content').innerHTML,/collect:web-43-4/)
 act('study');console.log('English WEB: 1189 unique chapter links, bilingual switching, queue, playlists, resume and source fallback OK')
 await locationWeather('network');assert.equal(S.weather,'snow');assert(!JSON.stringify(calls).includes('本地测试'))
 fail=true;await locationWeather('refresh');assert.equal(S.mode,'clock');act('setVersion:3');await wait();assert.equal(S.version,0)
 await act('play:b-1-1');await wait();assert(!S.playing);act('bibleSource:b-1-1');assert(calls.at(-1).includes('bid=1&chap=001'))
 act('search');act('query:祷告');assert.match(el('content').innerHTML,/找到/);act('shelf');act('originals');act('issue:81');act('spread');assert.match(el('content').innerHTML,/读封面故事/)
 const dir=fs.mkdtempSync(require('node:os').tmpdir()+'/bts-test-')
 try{
 const bytes=Buffer.from(db.audio.welcome.url.split(',')[1],'base64')
 const serve=async()=>new Response(bytes)
 assert.equal(await download(ex,dir,serve),'已下载')
 assert.equal(await download(ex,dir,serve),'已存在')
 await assert.rejects(download(db.recordings[1],dir,async()=>new Response('error')))
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
 const cache=new Map(),store=vm.runInContext('OfflineAudio',c)
 c.indexedDB={}
 store.download=async(id,url)=>{assert(url.startsWith('https://'));cache.set(id,new Blob(['fixture']))}
 store.read=async id=>cache.get(id);store.remove=async id=>cache.delete(id);store.keys=async()=>[...cache.keys()]
 for(const id of [ex.id,'b-43-3','web-43-3']){
   act('download:'+id);await wait();assert(S.offline[id],id)
 }
 S.offline={};await vm.runInContext('restoreDownloads()',c);assert.equal(Object.keys(S.offline).length,3)
 act('audioTab:5');assert.match(el('content').innerHTML,/download:web-43-3/)
 const before=calls.length
 for(const id of [ex.id,'b-43-3','web-43-3']){
  await act('play:'+id);assert(audio.src.startsWith('blob:'))
 }
 assert.equal(calls.length,before)
 act('removeFile:web-43-3');await wait();assert(!S.offline['web-43-3']);assert(S.liked.includes('web-43-3'));assert(list.tracks.includes('web-43-3'))
 act('read:b-43-3')
 win.speechSynthesis={speak:u=>{win.last=u;u.onstart()},cancel:no}
 win.SpeechSynthesisUtterance=class {constructor(t){this.text=t}}
 act('speak');const firstSpeech=S.spoken;assert(firstSpeech>0);win.last.onend();assert.equal(S.spoken,firstSpeech+1)
 act('speak');assert(!S.spoken)
 console.log('OK: audio queue & playback fixtures, playlists, scripture links, local notes and marks, sharing, privacy, download, weather, schedule, search and network failure.')
}
validate().catch(e=>{console.error(e);process.exitCode=1})
