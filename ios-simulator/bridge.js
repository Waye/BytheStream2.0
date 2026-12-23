// Only local test catalog and native module routing are adapted.
document.documentElement.lang='zh-Hans'
// Force WebKit's Chinese fallback when the simulator lacks the default system-ui glyphs.
const type=document.createElement('style')
type.textContent='#root div:not([style*="font-family"]),#root span:not([style*="font-family"]),#root input,#root textarea {font-family:"PingFang SC",-apple-system,"Apple Symbols","Apple Color Emoji",sans-serif !important}'
document.head.appendChild(type)
// Each simulator launch uses the archive bundled with this build.
try { window.localStorage.removeItem('xsp_apollo_cache') } catch {}
window.streamPreview={
  send:(op,data)=>window.webkit.messageHandlers.playback.postMessage({op,data}),
  state:()=>window.webkit.messageHandlers.playback.postMessage({op:'state'}),
  session:()=>window.webkit.messageHandlers.playback.postMessage({op:'session'})
}
const {volumes,episodes}=window.streamArchive
const all=volumes.flatMap(v=>v.rows)
// Apollo matches fragments through GraphQL's __typename, including offline reads.
for (const v of volumes) v.__typename='Volume'
for (const a of all) a.__typename='Article'
for (const e of episodes) e.__typename='AudioEpisode'
window.magazinePreview=async function(_,options){
  const {operationName:op,variables:v={}}=JSON.parse(options.body)
  const rows=volumes.find(t=>t.id===v.volume)?.rows||[]
  const found=op==='SearchArticles'?all.filter(a=>(a.title+a.author+a.content.join('')).includes(v.query)):[]
  const data={
    GetLatestVolume:{latestVolume:volumes[0].id},
    GetVolumes:{volumes:volumes.slice(v.offset||0,(v.offset||0)+(v.limit||8))},
    GetVolume:{volume:volumes.find(t=>t.id===v.id)||null},
    GetArticlesByVolume:{articlesByVolume:rows},
    GetArticle:{article:rows.find(a=>a.slug===v.slug||a.id===v.volume+':'+v.slug)||null},
    GetAudioEpisodes:{audioEpisodes:episodes},
    GetAudioEpisode:{audioEpisode:episodes.find(t=>t.id===v.id||t.volume+':'+t.id===v.id)||null},
    SearchArticles:{search:{__typename:'SearchResult',total:found.length,articles:found.slice(v.offset||0,(v.offset||0)+(v.limit||10))}},
    Me:{me:null},TrackUsage:{trackUsage:true}
  }[op]
  return new Response(JSON.stringify(data?{data}:{errors:[{message:'模拟器本地目录未连接账户服务'}]}),{headers:{'Content-Type':'application/json'}})
}
window.addEventListener('error',e=>{if(e.message)window.webkit.messageHandlers.playback.postMessage({op:'diagnostic',data:e.message.slice(0,180)})})
