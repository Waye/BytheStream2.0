// Run with node tests/playback.cjs. Exercises real store/engine code with isolated OS adapters.
const assert = require('node:assert/strict')
const fs = require('node:fs/promises'), path=require('node:path'), os = require('node:os')
const ts = require('typescript'), {createRequire}=require('node:module')
const delay=()=>new Promise(resolve=>setTimeout(resolve,5))
async function run(){
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'stream-native-'))
 try {
  let bad=false, online=true, downloads=0, response='/audio.mp3'
  let state,playlist,refresh
  const commands=[]
  const native={
   async session(){return state ? JSON.stringify({...state,items:playlist.items}):""},
   async state(){return JSON.stringify(state)||''},
   async send(action,raw){
    commands.push(action)
    if(action==='load'){
     playlist=JSON.parse(raw)
     state={token:playlist.token,id:playlist.items[0].id,playing:true,error:'',loading:false,position:0,duration:75}
    }
    if(action==='queue'){playlist=JSON.parse(raw);assert.equal(playlist.token,state.token)}
    if(action==='play'&&state)state.playing=true
    if(action==='pause'&&state)state.playing=false
    if(action==='seek')state.position=Number(raw)
    if(action==='stop')state=undefined
   }
  }
  const mp3=Buffer.concat([Buffer.from('ID3'),Buffer.alloc(1500)])
  const mp4=Buffer.concat([Buffer.from([0,0,0,32]),Buffer.from('ftyp'),Buffer.alloc(1500)])
  const files={
   documentDirectory:root+'/',EncodingType:{Base64:'base64'},
   makeDirectoryAsync:f=>fs.mkdir(f,{recursive:true}),readDirectoryAsync:f=>fs.readdir(f),
   async downloadAsync(url,f){
    assert(online)
    ++downloads
    await fs.writeFile(f,bad?Buffer.alloc(12000):url.endsWith('.m4a')?mp4:mp3)
    return {status:200}
   },
   async getInfoAsync(f){try{return {exists:true,size:(await fs.stat(f)).size}}catch{return {exists:false}}},
   readAsStringAsync:async(f,o)=>(await fs.readFile(f)).subarray(0,o.length).toString(o.encoding),
   deleteAsync:f=>fs.rm(f,{force:true}),moveAsync:o=>fs.rename(o.from,o.to)
  }
  const mocks={
   'expo':{requireOptionalNativeModule:()=>native},'expo-av':{},
   'react-native':{Platform:{OS:'android'},AppState:{currentState:'active',addEventListener(_,f){refresh=()=>f('active');return {remove(){}}}}},
   '../graphql':{},'@react-native-async-storage/async-storage':{getItem:async()=>null,setItem:async()=>{}},
   'expo-file-system':files
  }
  async function fetch(){ assert(online,'unexpected remote request');return {ok:true,json:async()=>({mp3:response})} }
  function load(name){
   const filename=path.join(__dirname,'../lib/',name+'.ts'),req=createRequire(filename)
   const {outputText}=ts.transpileModule(require('node:fs').readFileSync(filename,'utf8'),{
    compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS,esModuleInterop:true}
   })
   const api={}
   Function('require','exports','fetch',outputText)(id=>mocks[id]??req(id),api,fetch)
   return api
  }
  const catalog=mocks['./catalog']=mocks['../scripture/catalog']=load('scripture/catalog')
  const {sermons,chapter,remote}=catalog
  const tracks=[sermons.find(e=>e.url.endsWith('.mp3')),sermons.find(e=>e.url.endsWith('.m4a')),chapter(19,23,'zh'),chapter(19,23,'en')]
  response='https://fakefhl.net/file.mp3';await assert.rejects(remote(tracks[2].id))
  response='/audio.mp3';assert.equal(await remote(tracks[2].id),'https://bible.fhl.net/audio.mp3')
  assert.equal(await remote('web-43-3'),'https://ebible.org/eng-web/audio/43_John/0999%20John-Chapter%20Three.mp3')
  mocks['./offline']=load('scripture/offline')
  const storage=load('scripture/storage')
  await Promise.all(tracks.flatMap(t=>[storage.changeDownload(t.id),storage.changeDownload(t.id)]))
  assert.equal(downloads,4);assert.equal(storage.useDownloads.getState().ids.length,4)
  bad=true;await storage.changeDownload('b-19-24')
  assert.equal((await files.readDirectoryAsync(root+'/stream-audio')).length,4)
  online=false
  const restored=mocks['../scripture/storage']=load('scripture/storage')
  await restored.restore()
  assert.equal(restored.useDownloads.getState().ids.length,4)
  for(const t of tracks)assert((await restored.playbackURL(t.id)).startsWith(root))
  const store=mocks['../store']=load('store/store'),s=store.useAppStore
  const lists=load('playback/lists')
  await lists.restoreLists()
  lists.collect(tracks[1]);lists.toggleList('周日路上',tracks[1]);lists.toggleList('周日路上',tracks[2])
  assert(s.getState().favAudioIds.has(tracks[1].id))
  assert.equal(lists.useLists.getState().all[0].tracks.length,2)
  const engine=load('playback/engine')
  let stop=engine.connectPlayer()
  try{
   tracks.forEach(t=>s.getState().enqueue(t))
   for(let i=0;i<100;i++)s.getState().playNow(tracks[i%4])
   await delay();await delay()
   assert.equal(commands.filter(x=>x==='load').length,1)
   assert.equal(state.id,tracks[3].id)
   assert(playlist.items.length===4&&playlist.items.every(t=>t.url.startsWith(root)))
   // Native owns the queue. A remote skip followed by a foreground event must not reload the track.
   state.id=tracks[2].id;state.playing=false;state.position=39
   refresh();await delay()
   assert.equal(s.getState().currentIdx,2)
   assert.equal(s.getState().playing,false)
   assert.equal(s.getState().audioPosition,39)
   assert.equal(commands.filter(x=>x==='load').length,1)
   s.getState().togglePlay();assert(state.playing)
   engine.seek(43);assert.equal(state.position,43)
   stop()
   s.setState({queue:[],currentIdx:0,playing:false,audioPosition:0})
   stop=engine.connectPlayer()
   await delay()
   assert.equal(s.getState().currentIdx,2)
   assert.equal(s.getState().queue.length,4)
   assert.equal(s.getState().audioPosition,43)
   assert(s.getState().playing)
   s.getState().togglePlay();assert(!state.playing)
   engine.setOptions({rate:1.5,shuffle:false,repeat:0,sleep:0})
   await delay()
   assert.equal(playlist.rate,1.5)
   s.getState().next()
   await delay();await delay()
   assert.equal(state.id,tracks[3].id)
   assert.equal(playlist.rate,1)
   await s.getState().toggleFavAudio(tracks[0])
   await restored.changeDownload(tracks[0].id,true)
   assert(s.getState().favAudioIds.has(tracks[0].id))
   assert.equal(restored.useDownloads.getState().ids.length,3)
   assert.equal((await files.readDirectoryAsync(root+'/stream-audio')).length,3)
   console.log('PASS: MP3, M4A, Mandarin, English, invalid media, duplicate downloads, offline restart, 100 switches, remote skip, speed reset, pause, resume, seek, favorites retained')
  } finally {stop()}
 } finally { await fs.rm(root,{recursive:true,force:true}) }
}
run().catch(e=>{console.error(e);process.exitCode=1})
