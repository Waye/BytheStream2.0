// Simulator diagnostics only. No production sources or credentials are changed.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process')
const root=path.join(__dirname,'../xishuipang-flat'),stage=path.join(root,'.expo/ios-stage')
const website=path.join(__dirname,'Site')
function copy(from,to) {fs.cpSync(from,to,{recursive:true,force:true,verbatimSymlinks:true})}
fs.mkdirSync(stage,{recursive:true})
for (const name of ['app','lib','assets','modules','package.json','app.json','tsconfig.json','metro.config.js','babel.config.js']) copy(path.join(root,name),path.join(stage,name))
if(!fs.existsSync(path.join(stage,'node_modules/.bin/expo')))copy(path.join(root,'node_modules'),path.join(stage,'node_modules'))
function edit(file,fn){
 const target=path.join(stage,file),original=fs.readFileSync(target,'utf8'),after=fn(original)
 if(after===original)throw Error('Cannot locate preview adapter in '+file)
 fs.writeFileSync(target,after)
}
edit('lib/playback/engine.ts',s=>s.replace(/^const native = .+$/m,'const native: Session | null = (window as any).streamPreview')+`
;(window as any).streamTestPlayback=()=>{
  if(get().queue.length&&get().queue[get().currentIdx])get().togglePlay()
  else store.setState({queue:(window as any).streamArchive.episodes.map((e:any)=>({...e,mins:Math.ceil(e.durationSeconds/60)})),currentIdx:0,playing:true})
  return true
}
`)
edit('lib/graphql/client.ts',s=>s.replace('new HttpLink({ uri: API_URL })','new HttpLink({ uri: API_URL,fetch:(window as any).magazinePreview })'))
// WebKit's fetch cannot read stream-preview URLs. Load just the requested bundle resource.
edit('lib/scripture/text.ts',s=>s.replace('const asset=Asset.fromModule(books[id-1])',
  "if (Platform.OS==='web') return JSON.parse(await (window as any).streamPreview.send('book',String(id)))\n  const asset=Asset.fromModule(books[id-1])"))
for(const f of ['lib/ui/VolumeCard.tsx','lib/ui/ArticleCard.tsx','app/article/[id].tsx','app/volume/[id].tsx']){
 edit(f,s=>s.replace('https://cdn.jsdelivr.net/gh/CGCToronto/ByTheStreamWebsite@master/public/content','stream-preview://app/magazine'))
}
const env={...process.env,EXPO_OFFLINE:'1',EXPO_NO_TELEMETRY:'1'}
cp.execFileSync('node_modules/.bin/expo',['export','--platform','web','--max-workers','1','--output-dir','./site'],{cwd:stage,stdio:'inherit',env})
if(fs.existsSync(website))fs.rmSync(website,{recursive:true})
copy(path.join(stage,'site'),website)
process.chdir(path.join(__dirname,'../design/stream-05'))
const {db}=require('../design/stream-05/source/shared.cjs')
const {volumes,articles}=db
const episodes=db.magIds.map((id,i)=>({id,title:articles[id].title,author:articles[id].author||'编辑部',volume:articles[id].volume,durationSeconds:db.audio[id].sec,coverImage:null,streamUrl:'preview-audio:'+i,streamExpiresAt:null}))
fs.writeFileSync(path.join(website,'magazine.js'),'window.streamArchive='+JSON.stringify({volumes,episodes})+'\n')
for(const [key,im] of Object.entries(db.images)){
 const match=/^(\d+)-([^/]+)$/.exec(key)
 if(!match)continue
 const dir=path.join(website,'magazine','volume_'+match[1],'images')
 fs.mkdirSync(dir,{recursive:true})
 fs.writeFileSync(path.join(dir,match[2]),Buffer.from(im.url.split(',')[1],'base64'))
}
copy(path.join(__dirname,'bridge.js'),path.join(website,'bridge.js'))
const index=path.join(website,'index.html')
fs.writeFileSync(index,fs.readFileSync(index,'utf8').replace('<head>','<head><script src="/magazine.js"></script><script src="/bridge.js"></script>'))
console.log('Expo preview ready',episodes)
