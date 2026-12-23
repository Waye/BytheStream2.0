// One UI and catalog for the packaged apps and static web build.
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm')
const origin=process.env.STREAM_AUDIO_BASE_URL?.replace(/\/$/,'')||''
const statePath=process.env.STREAM_AUDIO_STATE&&path.resolve(process.env.STREAM_AUDIO_STATE)
const dev=process.env.STREAM_RELEASE!=='1'
const out=path.join(__dirname,dev?'Site':'build/release/Site')
if(!dev)fs.rmSync(out,{recursive:true,force:true})
process.chdir(path.resolve(__dirname,'../design/stream-05'))
const {pack,src,load}=require(path.resolve('source/shared.cjs'))
fs.mkdirSync(path.join(out,'media'),{recursive:true})
if(dev)require('./dev.cjs').keys()
const write=(name,body)=>fs.writeFileSync(path.join(out,name),body)
const data={...pack,recordings:pack.recordings.map(t=>({...t,downloaded:false})),
 privacy:require('./store/privacy.cjs')}
const books=[]
data.scripture=pack.scripture.map(v=>v.map(book=>{
 const key='book-'+books.length
 books.push('<script id="'+key+'" type="application/json">'+JSON.stringify(book).replaceAll('<','\\u003c')+'</script>')
 return key
}))
for(const kind of ['images','audio']){
 data[kind]={}
 let n=0
 for(const [id,{url,...rest}] of Object.entries(pack[kind])){
  const file=kind==='images'?'image-'+(n++)+'.jpg':({'welcome':'welcome.mp3','85:11_li_s':'travel.mp3'})[id]
  if(!file||!url.startsWith('data:'))throw Error(id)
  write('media/'+file,Buffer.from(url.split(',')[1],'base64'))
  data[kind][id]={...rest,url:'media/'+file}
 }
}
if(origin){
 require('./tools/audio.cjs').attach(origin,statePath,data.audio,require(path.resolve('source/shared.cjs')).db)
 write('audio-origin.txt',origin)
}else{
 if(statePath)throw Error('STREAM_AUDIO_BASE_URL required with audio state')
 fs.rmSync(path.join(out,'audio-origin.txt'),{force:true})
}
write('LICENSE.txt',fs.readFileSync(path.resolve('../../xishuipang-flat/lib/scripture/LICENSE.txt')))
const endpoint=process.env.STREAM_GRAPHQL_URL
if(endpoint){
 const u=new URL(endpoint)
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash)throw Error('Use a public HTTPS GraphQL address without credentials or query string')
}
const body=[`globalThis.streamDev=${dev};`,'globalThis.streamApp=true; globalThis.streamGraph='+JSON.stringify(endpoint||'')+';',
 dev?"if(!globalThis.streamGraph&&globalThis.location?.origin==='http://127.0.0.1:4000')globalThis.streamGraph=location.origin+'/graphql';":'',src,
 fs.readFileSync(path.join(__dirname,'web/host.js'),'utf8'),
 ...['browser','downloads','follow','interactions'].map(s=>load(s+'.js')),
 ...(dev?[fs.readFileSync(path.join(__dirname,'web/desktop.js'),'utf8')]:[])].join('\n')
const packaged=dev?body:body.replace(/^[ \t]*\/\/ @preview-only-start[\s\S]*?\/\/ @preview-only-end/gm,'')
 .replace("'http://localhost:4000/graphql'","''")
if(!dev&&/4317|开发预览|stream-preview-host|reader@example|localhost:4000|devAddress/.test(packaged))throw Error('Unexpected development code in release')
const hash=text=>require('node:crypto').createHash('sha256').update(text).digest('hex')
const revision=hash(body).slice(0,10)
const js=dev?'globalThis.streamRevision="'+revision+'";\n'+body:packaged
if(dev){
 const auto=process.env.STREAM_AUTO_PREVIEW??(fs.existsSync(path.join(__dirname,'build/auto-preview'))?'1':'0')
 const addr=process.env.STREAM_LAN||require('node:os').networkInterfaces().en0?.find(x=>x.family==='IPv4')?.address
 const host=auto==='1'&&require('node:net').isIPv4(addr)&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(addr)?addr:''
 data.preview={host,id:hash(js)}
}
new vm.Script(js)
write('app.js',js)
const csp="default-src 'none'; script-src 'self' stream-app:; style-src 'unsafe-inline'; img-src 'self' stream-app: https: blob: data:; media-src 'self' blob: https:; connect-src 'self' https:; base-uri 'none'; form-action 'none'; frame-src 'none'"
write('index.html',load('index.html')
 .replace('<title>',()=>'<meta http-equiv="Content-Security-Policy" content="'+csp+'"><title>')
 .replace('</style>','#bar{display:none}#mount{inset:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)}body{background:#f8ead7}html.native #mount{inset:0}#screen{transition:none}#sheet{max-height:calc(100dvh - env(safe-area-inset-top,0px))}#modal header{padding-top:calc(10px + env(safe-area-inset-top,0px))} @media(hover:none){.hit:hover{fill:transparent}}</style>')
 .replace('__PACK__',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
 .replace('<script>__CODE__</script>',()=>books.join('')+'<script src="app.js"></script>'))
// Publish the desktop signal last, after both page and script are ready.
if(dev)write('revision.js','globalThis.streamDesktopBuild?.("'+revision+'");\n')
else{
 const dir=path.dirname(out)
 const web=path.join(dir,'public')
 fs.rmSync(web,{recursive:true,force:true})
 fs.cpSync(out,web,{recursive:true})
 require('./store/pages.cjs')(web)
 const archive=path.join(dir,'StreamReader-web.zip')
 fs.rmSync(archive,{force:true})
 require('node:child_process').execFileSync('zip',['-Xqr',archive,'index.html','app.js','media','privacy.html','support.html','LICENSE.txt',...(origin?['audio-origin.txt']:[])],{cwd:web})
}
console.log(pack.issues.length,'issues,',pack.recordings.length,'sermons,',books.length,'books,',Object.keys(data.images).length,'images')
