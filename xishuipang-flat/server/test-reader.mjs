// npm run test:reader • real app queries and Fastify routing with in-memory collections and a sample audio index.
// No credentials, network, server port or persistent database.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {MongoClient} from 'mongodb'
import {gunzipSync} from 'node:zlib'
import vm from 'node:vm'
import {mock} from 'node:test'
import sessions from '../../mobile/tests/session.cjs'
const root=fileURLToPath(new URL('../../',import.meta.url))
const server=path.join(root,'xishuipang-flat/server')
const mod=file=>import('./dist/'+file+'.js')
const snapshot=JSON.parse(gunzipSync(fs.readFileSync(path.join(root,'design/stream-05/catalog/base.json.gz'))))
const docs=snapshot.issues.flatMap(i=>i.arts)
const toc=snapshot.issues.map(({toc:t})=>({volume:t.volume,character:t.character,subtitle:t.subtitle||t.theme||''}))
const convert=t=>Array.from(t||'',c=>snapshot.hant[c]||c).join('')
const variants=docs.map(d=>({...d,id:d.id.replace(/_s$/,'_t'),character:'traditional',title:convert(d.title),author:convert(d.author),category:convert(d.category),content:d.content.map(l=>l.startsWith('<')?l:convert(l))}))
const tables={Articles:[...docs,...variants],TableOfContents:[...toc,{volume:'0',character:'simplified',subtitle:''}]}
let dbReads=0,distinctReads=0,bodyReads=0
function matches(d,filter){
 return Object.entries(filter).every(([key,v])=>{
  if(key==='$or')return v.some(f=>matches(d,f))
  // Deterministic literal matching only. This does not test MongoDB's full-text index.
  if(key==='$text')return [d.title,d.author,...d.content].some(t=>t?.includes(v.$search))
  if(v.$in)return v.$in.includes(d[key])
  if(v.$regex)return v.$regex.test(d[key])
  assert.equal(typeof v,'string');return d[key]===v
 })
}
function collection(name){
 const rows=tables[name];assert(rows,'unexpected collection: '+name)
 return {
  async distinct(key){dbReads++;distinctReads++;return [...new Set(rows.map(d=>d[key]))]},
  async countDocuments(filter){dbReads++;return rows.filter(d=>matches(d,filter)).length},
  find(filter,{projection}={}){
   dbReads++;const selected=rows.filter(d=>matches(d,filter));let start=0,max=selected.length
   const project=row=>projection?Object.fromEntries(Object.entries(row).filter(([key])=>projection[key])):row
   return {skip(n){start=n;return this},limit(n){max=n;return this},async toArray(){
    const result=selected.slice(start,start+max).map(project)
    bodyReads+=result.filter(row=>row.content).length
    return structuredClone(result)
   }}
  }
 }
}
const tmp=fs.mkdtempSync(path.join(server,'dist/sim-audio-'))
const audio='85:11_li_s'
const state=path.join(tmp,'state.json')
fs.writeFileSync(state,JSON.stringify({done:{[audio]:{duration_seconds:snapshot.audio[audio].sec,language:'zh'}},failed:{}}))
Object.assign(process.env,{MONGO_URI:'mongodb://127.0.0.1:27017',MONGO_DB:'InProcessOnly',REDIS_URL:'',AUDIO_BASE_URL:'https://example.invalid',AUDIO_STATE_PATH:state})
mock.method(MongoClient.prototype,'connect',async function(){return this})
mock.method(MongoClient.prototype,'db',name=>{assert.equal(name,'InProcessOnly');return {collection}})
mock.method(MongoClient.prototype,'close',async()=>{})
let app,db
try{
 console.log('SIMULATION ONLY • database connection and queries use local fixtures, no MongoDB or network access')
 db=await mod('db')
 await db.connectMongo(false)
 const {createServer}=await mod('server')
 const {initAudioState}=await mod('audio');initAudioState(false)
 app=await createServer(false,false)
 await app.ready()
 let calls=0
 const inject=async body=>{
  calls++
  const r=await app.inject({method:'POST',url:'/graphql',headers:{'content-type':'application/json'},payload:body})
  assert.equal(r.statusCode,200)
  const res=r.json()
  assert(!res.errors,JSON.stringify(res.errors))
  return res
 }
 const ctx=vm.createContext({URL,setTimeout,clearTimeout,AbortController,streamGraph:'http://127.0.0.1:4000/graphql',
  fetch:async(url,opts)=>{assert.equal(opts.method,'POST');const r=await inject(opts.body);return {ok:true,json:async()=>r}}})
 const {gql,normalize,readerVolumes}=vm.runInContext(fs.readFileSync(path.join(root,'design/stream-05/source/data.js'),'utf8')+'\n;({gql,normalize,readerVolumes})',ctx)
 const {volumes:records,latestVolume:v}=await gql('volumes')
 const volumes=readerVolumes(records)
 assert.equal(records.length,toc.length+1)
 assert.equal(records.at(-1).id,0);assert.equal(records.at(-1).count,0)
 assert.equal(v,85);assert.equal(volumes.length,toc.length)
 assert.equal(distinctReads,1)
 assert.equal(bodyReads,volumes.length,'Only one cover document per fixture issue should include content')
 console.log('PASS catalog', {records:records.length,issues:volumes.length,distinctReads,bodyReads})
 const c='simplified',slug='11_li_s'
 const {articlesByVolume:rows}=await gql('volume',{v,c})
 assert.equal(rows.length,14)
 const {article}=await gql('article',{v,slug})
 assert.deepEqual(Array.from(article.content),docs.find(d=>d.volume===String(v)&&d.id===slug).content)
 assert(article.firstImage&&article.content.length>0)
 const {search}=await gql('search',{q:'祷告',c,offset:0})
 assert(search.total>10&&search.articles.length===10)
 const {audioEpisodes}=await gql('audio',{v})
 assert.equal(audioEpisodes.length,1);assert.equal(audioEpisodes[0].id,audio)
 assert.equal(audioEpisodes[0].durationSeconds,snapshot.audio[audio].sec)
 assert.equal(audioEpisodes[0].title,article.title)
 assert.equal(calls,5)
 await gql('article',{slug,v});assert.equal(calls,5)
 console.log('PASS in-memory fixture, real /graphql: 5 client queries', {issues:volumes.length,latest:v,latestRows:rows.length,title:article.title,paragraphs:article.content.length,firstImage:!!article.firstImage,simulatedSearchHits:search.total,fixtureAudioSeconds:audioEpisodes[0].durationSeconds})
 const second=await gql('search',{q:'祷告',c,offset:10})
 assert(second.search.articles.length>0&&!second.search.articles.some(x=>search.articles.some(a=>x.id===a.id)))
 let checked=0,empty=0,photos=0,covers=0,labelsOnly=0
 for(const {id,count,coverImage,coverSlug} of volumes){
  if(coverImage)covers++
  const {volume,articlesByVolume:items}=await gql('volume',{v:id,c})
  assert.equal(coverImage,volume.coverImage);assert.equal(coverSlug,volume.coverSlug)
  assert.equal(volume.id,id);assert.equal(items.length,count)
  const expected=docs.filter(d=>+d.volume===id)
  assert.equal(items.length,expected.length)
  const q=items.map((a,i)=>'r'+i+':article(volume:'+id+',slug:'+JSON.stringify(a.slug)+'){id slug title author category volume content firstImage}').join(' ')
  const {data}=await inject({query:'{'+q+'}'})
  for(const [i,d] of expected.entries()){
   const a=data['r'+i];assert.equal(a.slug,d.id);assert.deepEqual(a.content,d.content)
   if(!a.content.length)empty++
   if(!normalize(a).content.length)labelsOnly++
   if(a.firstImage)photos++
   checked++
  }
 }
 assert.equal(checked,docs.length);assert.equal(labelsOnly,0)
 const trad=await gql('article',{v,slug:'11_li_t'});assert.equal(trad.article.slug,'11_li_t')
 assert.equal(normalize(trad.article).id,audio)
 assert.equal((await gql('article',{v,slug:'missing_s'})).article,null)
 const schema=await inject({query:'{__schema{mutationType{name}}}'})
 assert.equal(schema.data.__schema.mutationType,null)
 console.log('PASS every original compared, traditional fixture, missing article, pagination, cache, guest-only',{checked,empty,labelsOnly,photos,covers,calls,dbReads})
 // Exercise the packaged client via the existing device test harness, without networking.
 const {scenario}=sessions
 const saved={'stream05-preferences':JSON.stringify({weatherSource:'clock'})}
 const fetch=async(url,opts)=>{
   assert.equal(url,'http://127.0.0.1:4000/graphql')
   const response=await inject(opts.body)
   return {ok:true,json:async()=>response}
 }
 const settle=async ctx=>{
   for(let i=0;i<100;i++){
    await new Promise(r=>setImmediate(r))
    if(vm.runInContext('!connecting && !S.loading',ctx))return
   }
   throw Error('UI did not settle')
 }
 for(const [platform,w,h] of [['iPhone',375,712],['Android',834,1120],['Mac',1440,900]]){
  const {ctx,go,S,el}=await scenario(platform,w,h,{origin:'http://127.0.0.1:4000',fetch,saved:{...saved}})
  await settle(ctx)
  assert(S.online)
  assert.equal(S.vol,85)
  go('issue',{vol:85});await settle(ctx)
  assert(el('content').innerHTML.includes(article.title))
  go('reader',{id:audio,vol:85});await settle(ctx)
  assert(vm.runInContext('D.articles[S.id].readAt>0',ctx))
  assert(el('content').innerHTML.includes(article.title))
  go('search',{query:'祷告'});await settle(ctx)
  assert.equal(S.total,search.total)
  const status=[]
  for(const raw of docs.filter(a=>!a.content.length)){
   go('reader',{id:raw.volume+':'+raw.id,vol:+raw.volume});await settle(ctx)
   const live=vm.runInContext('!!D.articles[S.id]?.readAt',ctx)
   const visible=el('content').innerHTML.includes(raw.title.trim().slice(0,5))
   assert(live&&visible,'Invitation must be served by GraphQL in volume '+raw.volume)
   assert.deepEqual(Array.from(vm.runInContext('D.articles[S.id].content',ctx)),[raw.title])
   status.push(raw.volume)
  }
  console.log('UI',platform,'connected, issue, article, search PASS • invitations',status)
 }
}finally{
 await app?.close()
 await db?.closeMongo(false)
 mock.restoreAll();fs.unlinkSync(state);fs.rmdirSync(tmp)
}
