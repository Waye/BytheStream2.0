// Read-only acceptance using the same five requests as the app. No migrations or account access.
import fs from 'node:fs'
import vm from 'node:vm'
import {parse} from 'dotenv'
import assert from 'node:assert/strict'
import {connectMongo,closeMongo} from './dist/db.js'
import {createServer} from './dist/server.js'
import {initAudioState} from './dist/audio.js'

const root=new URL('../../',import.meta.url)
const contracts=process.argv.includes('--contract'),run=!contracts&&process.argv.includes('--preview')
const endpoint=contracts?undefined:process.env.STREAM_GRAPHQL_URL
let server,stage='configuration',serving=false
try {
 if(endpoint){
  const u=new URL(endpoint)
  assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&!u.search)
  assert(!run&&!contracts,'Use the existing HTTPS service directly')
 }else if(!contracts){
  const file=process.argv.find(a=>a.startsWith('--config='))?.slice(9)||'.env'
  // Never inherit HOST, CORS, auth or Redis settings from old development backups.
  const config=fs.existsSync(file)?parse(fs.readFileSync(file)):{}
  for(const key of ['MONGO_URI','MONGO_DB'])if(!process.env[key]&&config[key])process.env[key]=config[key]
  assert(process.env.MONGO_URI,'Missing database configuration')
  stage='MongoDB'
  await connectMongo()
  initAudioState(false)
 }
 if(!endpoint)server=await createServer(false,false)
 if(run&&server){
   const media={html:'text/html',js:'text/javascript',mp3:'audio/mpeg',jpg:'image/jpeg'}
   server.get('/*',async(req,res)=>{
    const name=req.params['*']||'index.html'
    if(!/^(index\.html|app\.js|revision\.js|media\/(image-\d+\.jpg|welcome\.mp3|travel\.mp3))$/.test(name))return res.code(404).send()
    const file=new URL('mobile/Site/'+name,root)
    return res.header('Cache-Control','no-store').type(media[name.split('.').pop()]).send(fs.createReadStream(file))
   })
 }
 let calls=0
 const ctx=vm.createContext({
  URL,AbortController,setTimeout,clearTimeout,streamGraph:endpoint||'http://127.0.0.1:4000/graphql',
  fetch:async(url,opts)=>{
   calls++
   if(endpoint)return fetch(url,{...opts,redirect:'error'})
   const res=await server.inject({method:'POST',url:'/graphql',headers:opts.headers,payload:opts.body})
   return {ok:res.statusCode===200,status:res.statusCode,json:()=>res.json()}
  }
 })
 const {gql,queries,readerVolumes}=vm.runInContext(fs.readFileSync(new URL('design/stream-05/source/data.js',root),'utf8')+'\n;({gql,queries,readerVolumes})',ctx)
 if(contracts){
  const {parse,validate}=await import('graphql')
  await server.ready()
  for(const [op,query] of Object.entries(queries)){
   stage=op
   assert.deepEqual(validate(server.graphql.schema,parse(query)),[])
  }
  const reply=await server.inject({method:'POST',url:'/graphql',headers:{'content-type':'application/json'},payload:{query:'{__schema{mutationType{name}}}'}})
  assert.equal(reply.json().data.__schema.mutationType,null)
  await gql('audio',{v:85})
  console.log('PASS schema • 5 client operations, guest only. Database not accessed.')
 }else{
  stage='volumes'
  const start=Date.now()
  const {latestVolume:v,volumes:records}=await gql(stage)
  const catalogMs=Date.now()-start,volumes=readerVolumes(records)
  assert(v>0&&volumes[0]?.id===v)
  stage='volume'
  const c='simplified'
  const {volume,articlesByVolume:rows}=await gql(stage,{v,c})
  assert(volume.id===v&&rows.length>0)
  stage='article'
  const slug=(rows.find(a=>a.firstImage)||rows[0]).slug
  const {article}=await gql(stage,{v,slug})
  assert(article?.volume===v&&article.slug===slug&&article.content.length)
  stage='search'
  const {search}=await gql(stage,{q:'祷告',c,offset:0})
  assert(Number.isInteger(search.total)&&Array.isArray(search.articles))
  stage='audio'
  const {audioEpisodes}=await gql(stage,{v})
  assert(Array.isArray(audioEpisodes))
  const requests=calls
  assert(requests===5||requests===6,'Unexpected request count')
  await gql('article',{slug,v})
  assert.equal(calls,requests,'Article cache missed')
  console.log('PASS',endpoint?'HTTPS GraphQL':'MongoDB → GraphQL',{catalogRecords:records.length,issues:volumes.length,catalogMs,latest:v,articles:rows.length,paragraphs:article.content.length,searchHits:search.total,recordings:audioEpisodes.length,requests})
  if(run){
   stage='local preview'
   await server.listen({host:'127.0.0.1',port:4000})
   serving=true
   console.log('http://127.0.0.1:4000/  ·  Ctrl+C 停止只读预览')
   if(process.platform==='darwin'&&process.argv.includes('--open')){
    const {execFile}=await import('node:child_process')
    execFile('open',['http://127.0.0.1:4000/'],()=>{})
   }
   const stop=async()=>{await server.close();await closeMongo()}
   process.once('SIGINT',stop);process.once('SIGTERM',stop)
  }
 }
}catch(error){
 console.error('FAIL',stage,String(error.cause?.code||error.code||error.name).replace(/[^A-Za-z0-9_]/g,'').slice(0,32))
 process.exitCode=1
}finally{
 if(!serving){await server?.close();await closeMongo()}
}
