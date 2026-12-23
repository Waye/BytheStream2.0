// Internal distribution only. Package the enumerated inputs, never a checkout.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),child=require('node:child_process')
const root=path.resolve(__dirname,'../..')
process.chdir(root)
const folder=path.join(root,'handoff'),design='design/stream-05/',release='mobile/build/release/',old='xishuipang-flat/'
const product='StreamReader-test.apk',movie='media/ByTheStream.mp4',art=fs.readdirSync(design).filter(n=>n.endsWith('.png'))
const script=old+'tts/scripts/',player=old+'modules/stream-playback/'
fs.mkdirSync(folder,{recursive:true})
const stage=fs.mkdtempSync(folder+'/.handoff-'),sums=[]
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
const bad=/(^|\/)(\.env[^/]*|\.git|build\/reload[^/]*|node_modules|project\.xcworkspace|xcuserdata|__pycache__|\.DS_Store)(\/|$)|\.(pem|key|p8|p12|mobileprovision|jks|keystore|idsig|bak|pyc|der|log)$|debug\.apk$/i
let dir
function write(dest,body,mode=0o644){
 if(bad.test(dest)||dest.split('/').includes('..')||path.isAbsolute(dest))throw Error('Unsafe path '+dest)
 const file=path.join(dir,dest)
 if(!Buffer.isBuffer(body))body=Buffer.from(body)
 if(!/\.(gif|png|jpg|mp3|ogg|mp4|gz|apk)$/i.test(dest)){
  const content=body.toString()
  if(/-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|mongodb(?:\+srv)?:\/\/[^/\s@]+@|\/Users\/weiyihu\/|AKIA[A-Z0-9]{16}|^\s*DEVELOPMENT_TEAM\s*=\s*[A-Z0-9]{10};/m.test(content))throw Error('Review before transfer '+dest)
 }
 fs.mkdirSync(path.dirname(file),{recursive:true})
 fs.writeFileSync(file,body,{flag:'wx',mode})
}
function include(src,dest=src){
 const stat=fs.lstatSync(src)
 if(stat.isSymbolicLink())throw Error('No symbolic links '+src)
 if(stat.isDirectory()){
  for(const n of fs.readdirSync(src).sort())if(!bad.test(dest+'/'+n))include(src+'/'+n,dest+'/'+n)
  return
 }
 if(!stat.isFile()||bad.test(src))throw Error('Invalid input '+src)
 if(!/\.(txt|bts|html|js|mjs|cjs|ts|md|json|gz|png|jpg|gif|mp4|mp3|ogg|apk|java|sh|swift|py|xml|plist|xcprivacy|xcscheme|pbxproj|rb|cpp|svg|command|gitignore)$/i.test(src))throw Error('Unexpected file '+src)
 let body=fs.readFileSync(src)
 if(src.endsWith('/project.pbxproj'))body=body.toString().replace(/^\s*DEVELOPMENT_TEAM = .*;\n/gm,'')
 write(dest,body,stat.mode&0o111?0o755:0o644)
}
function make(name,build){
 const base='StreamReader-'+name+'.zip'
 dir=path.join(stage,name);fs.mkdirSync(dir);build()
 // Store normalized UTF-8 filenames and Unix execute bits for .command files.
 const file=path.join(stage,base)
 child.execFileSync('python3',['-c',`import sys,pathlib,unicodedata,zipfile
with zipfile.ZipFile(sys.argv[1],"x",zipfile.ZIP_DEFLATED,compresslevel=5) as z:
 for p in sorted(pathlib.Path(".").rglob("*")):
  if p.is_file():
   name=unicodedata.normalize("NFC",p.as_posix())
   z.write(p,name)
with zipfile.ZipFile(sys.argv[1]) as z:
 assert z.testzip() is None`,file],{cwd:dir})
 sums.push(hash(file)+'  '+base)
 console.log(base,Math.round(fs.statSync(file).size/104857.6)/10,'MiB')
}
function voice(dest){
 for(const n of ['stream_index.py','r2.py'])include(script+n,dest+n)
}
try{
 const docs=JSON.parse(fs.readFileSync('handoff/articles.json','utf8'))
 if(!docs.length||docs.length!==new Set(docs.map(x=>x.id)).size)throw Error('Export articles before packaging')
 if(!/globalThis.streamDev=false;/.test(fs.readFileSync(release+'public/app.js','utf8')))throw Error('A release build is required')
 if(hash(release+'public/app.js')!==hash(release+'Site/app.js'))throw Error('Mismatched static builds')
 make('Demo',()=>{
  include(release+'public','web');include(release+product,product)
  include('mobile/store/play-icon.png','images/play-icon.png')
  include('docs/'+movie,movie)
  for(const f of art)include(design+f,'images/'+f)
  for(const file of ['demo.html','PRODUCT.md','TESTING.md']){
   const content=fs.readFileSync('docs/'+file,'utf8').replaceAll('../design/stream-05/','images/')
    .replaceAll('../mobile/store/','images/').replaceAll('../'+release+'public/','web/')
    .replaceAll('../'+release+product,product).replaceAll('](demo.html)','](START.html)')
   write(file==='demo.html'?'START.html':file,content)
  }
  write('SHA256SUMS.txt',hash(release+product)+'  '+product+'\n'+hash('docs/'+movie)+'  '+movie+'\n')
 })
 make('Voice',()=>{
  voice('');include('handoff/articles.json','articles.json');include('docs/TTS.md','TTS.md')
 })
 make('Technical',()=>{
  for(const n of ['README.md','.gitignore','docs'])include(n)
  for(const n of ['.gitignore','build.cjs','dev.cjs','README.md','Install-OPPO.command','Live-Preview.command','Check-GraphQL.command','web','android','ios','tests','store','tools'])include('mobile/'+n)
  for(const n of ['Site','public',product])include(release+n)
  for(const n of ['source','art','ATLAS.md','stress-results.json','catalog/recordings.json','catalog/english-web.json','catalog/services.json',...art])include(design+n)
  if(fs.existsSync(design+'catalog/live.json'))include(design+'catalog/live.json')
  const base=design+'catalog/base.json.gz'
  if(fs.existsSync(base))include(base)
  else{
   const html=fs.readFileSync('design/stream-04/溪水旁-三端交互.html','utf8')
   const source=JSON.parse(html.match(/id="payload">([\s\S]*?)<\/script>/)[1])
   source.remote={};source.feed=[];source.privacy=require('../store/privacy.cjs')
   write(base,require('node:zlib').gzipSync(JSON.stringify(source)))
  }
  for(const n of ['StreamPlayer.swift','Streamlyre.jpg','Streamsheep.jpg','Streampulpit.jpg'])include(player+'ios/'+n)
  for(const n of ['res','java/org/stream/audio/PlaybackService.java'])include(player+'android/src/main/'+n)
  include(old+'lib/scripture')
  for(const n of ['src','package.json','package-lock.json','tsconfig.json','seed-review.mjs','test-cache.mjs','test-reader.mjs','verify-reader.mjs'])include(old+'server/'+n)
  voice(script)
 })
 for(const line of sums){const file=line.slice(66);fs.renameSync(path.join(stage,file),path.join(folder,file))}
 fs.writeFileSync(path.join(folder,'SHA256SUMS.txt'),sums.join('\n')+'\n')
}finally{fs.rmSync(stage,{recursive:true,force:true})}
