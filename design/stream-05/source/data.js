// Read-only adapter for xishuipang-flat. Offline and GraphQL use the same view model.
const CDN='https://cdn.jsdelivr.net/gh/CGCToronto/ByTheStreamWebsite@master/public/content';
const graph=globalThis.streamGraph||'http://localhost:4000/graphql';
const cardFields='id slug volume title author category mins firstImage';
const volFields='id subtitle count coverSlug coverImage';
const queries={
 volumes:'query Issues { latestVolume volumes(offset:0,limit:200){'+volFields+'} }',
 volume:'query Issue($v:Int!,$c:String!){volume(id:$v){'+volFields+'} articlesByVolume(volume:$v,character:$c){'+cardFields+'}}',
 audio:'query Recordings($v:Int!){ audioEpisodes(volume:$v){id title author volume durationSeconds streamUrl}}',
 article:'query Read($v:Int!,$slug:String!){article(volume:$v,slug:$slug){'+cardFields+' content}}',
 search:'query Find($q:String!,$c:String!,$offset:Int!){search(query:$q,character:$c,limit:10,offset:$offset){total articles{'+cardFields+'}}}'
};
// Public, read-only operations. No disk writes. Search is coalesced only during a request.
const graphTTL={volumes:60000,volume:300000,article:300000,audio:60000}
// A cold catalog reads metadata across the whole archive. Keep the local issue
// usable while it loads, without slowing down search and article failures.
const graphTimeout={volumes:20000,volume:12000}
function readerVolumes(rows){
 return rows.filter(v=>Number.isInteger(v.id)&&v.id>0).sort((a,b)=>b.id-a.id)
}
const graphCache=new Map(),graphPending=new Map()
let graphBytes=0
function evictGraph(key){
 const old=graphCache.get(key)
 if(old){graphBytes-=old.size;graphCache.delete(key)}
}
async function gql(op,variables={}){
 if(!graph||!Object.hasOwn(queries,op))throw Error('期刊接口未配置')
 const key=JSON.stringify([graph,op,Object.entries(variables).sort(([a],[b])=>a.localeCompare(b))])
 const entry=graphCache.get(key)
 if(entry&&entry.until>Date.now()){
  graphCache.delete(key);graphCache.set(key,entry)
  return JSON.parse(entry.json)
 }
 let pending=graphPending.get(key)
 if(!pending){
  pending=requestGraph(op,variables).catch(error=>{
   // An expired catalog cache can still be filling on the server. Retry only
   // the idempotent catalog timeout, within the same shared pending request.
   if(op==='volumes'&&error.name==='AbortError')return requestGraph(op,variables)
   throw error
  }).then(data=>{
   const json=JSON.stringify(data),ttl=graphTTL[op],size=2*(json.length+key.length)
   evictGraph(key)
   if(ttl&&size<=524288&&data.article!==null){
    graphCache.set(key,{json,size,until:Date.now()+ttl});graphBytes+=size
    while(graphCache.size>48||graphBytes>2097152)evictGraph(graphCache.keys().next().value)
   }
   return json
  }).finally(()=>graphPending.delete(key))
  graphPending.set(key,pending)
 }
 return JSON.parse(await pending)
}
async function requestGraph(op,variables){

 const abort=new AbortController(), timer=setTimeout(()=>abort.abort(),graphTimeout[op]??6000);
 try{
  const r=await fetch(graph,{method:'POST',headers:{'content-type':'application/json'},credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:abort.signal,body:JSON.stringify({query:queries[op],variables})});
  if(!r.ok)throw Error('HTTP '+r.status);
  const j=await r.json();if(j.errors?.length||!j.data)throw Error('GraphQL');return j.data
 }finally{clearTimeout(timer)}
}
function tag(line){return String(line).trim().match(/^<([^,>]+\.(?:jpg|jpeg|png|gif|webp))\s*(?:,\s*([^>]*))?>/i)}
function imageURL(vol,file){
 if(!file||!Number.isInteger(+vol)||+vol<1||file.split('/').some(x=>x==='..'||x==='.'))return '';
 return CDN+'/volume_'+Number(vol)+'/images/'+file.split('/').map(encodeURIComponent).join('/')
}
const canonical=id=>id.replace(/_t$/,'_s');
const slugFor=(id,trad)=>id.split(':').pop().replace(/_[st]$/,trad?'_t':'_s');
function normalize(raw){
 const volume=+raw.volume,slug=raw.slug||raw.id,content=raw.content?.slice();
 const doc={...raw,id:canonical(volume+':'+slug),volume,slug,content,title:raw.title||slug,author:raw.author||'',category:(raw.category||'未分类').trim(),mins:raw.mins||Math.max(1,Math.ceil((content?.length||0)/4)),firstImage:raw.firstImage||content?.map(tag).find(Boolean)?.[1]||null};
 // Some source documents put the first line(s) of the text in title or author.
 if((/_prayer_|_questions?_/.test(slug)&&/^(我们|亲爱|慈爱|主啊|全能|[2２][.、．])|[！!，。？]$/.test(doc.author))||slug.includes('_invitation_')){
  if(content&&doc.author&&doc.author!=='佚名')content.unshift(doc.author);
  if(!slug.includes('_prayer_')){if(content&&doc.title!==doc.category)content.unshift(doc.title);doc.title=doc.category}
  doc.author='';
 }else if(doc.category.includes('封面')&&doc.author.length>24){
  if(content)content.unshift(doc.author);doc.author=doc.title;doc.title=doc.category
 }
 return doc
}
function makeShelf(snapshots){
 return snapshots.map(({toc,arts})=>{
  const rows=arts.map(normalize),cover=rows.find(a=>/封面|簡介/.test(a.category)||/cover|fengmian/.test(a.slug));
  return {id:+toc.volume,subtitle:toc.subtitle||toc.theme||'',count:rows.length,coverSlug:cover?.slug||null,coverImage:cover?.firstImage||null,rows}
 })
}
function recommend(list,liked){
 const a={},c={},vv=liked.map(x=>x.volume).sort((x,y)=>x-y);
 for(let x of liked){if(x.author)a[x.author]=(a[x.author]||0)+1;c[x.category]=(c[x.category]||0)+1}
 const score=x=>3*(a[x.author]||0)/Math.max(1,...Object.values(a))+2*(c[x.category]||0)/Math.max(1,...Object.values(c))+Math.max(0,1-Math.abs(x.volume-(vv[vv.length>>1]||0))/10);
 return list.filter(x=>!liked.some(y=>y.id===x.id)&&!/封面|简介|簡介|约稿/.test(x.category)).sort((x,y)=>score(y)-score(x))
}
const featured='85:11_li_s',welcome='welcome';
const themes=[
 ['暖白','#f9ecdc','#102f42','#506470','#d8cbb9','#f56138'],
 ['夜读','#102f42','#fff0dd','#c0d1d3','#355568','#ff7546'],
 ['旧纸','#efdfc2','#483428','#705b48','#ceb99a','#bb5433'],
 ['春日','#edf0df','#193e36','#526955','#c7d3bb','#de613e'],
 ['夏湖','#e3eff0','#14364a','#486675','#bfd6db','#ee633e'],
 ['秋枫','#f6e2d4','#48291e','#7f5144','#dbbbaa','#c14a26'],
 ['冬雪','#f2f5f6','#243448','#56687d','#c8d3db','#e45f3c']
];
const tour=[
 ['home','本期'],['shelf','全部期刊'],['originals','原刊封面'],['issue','期刊目录'],['spread','封面与封底'],
 ['reader','图文阅读'],['photo','文中原图'],['essay','纯文字阅读'],['search','全文搜索'],['favorites','我的收藏'],['player','有声溪水旁'],
 ['queue','播放队列'],['places','教会掠影'],['login','登录'],['register','注册'],['profile','个人中心'],['settings','阅读设置'],
 ['legal','法律声明'],['privacy','隐私政策']
];
const seed=()=>({page:'home',vol:85,id:featured,theme:0,size:1,trad:false,place:1,news:1,sort:false,filter:false,
 fav:[featured,'84:10_fangjinqi_s','83:2_pastor_s','81:6_li_s'],queue:[welcome,featured],playing:false,current:welcome,
 elapsed:0,duration:54,rate:1,showMini:false,query:'',limit:10,user:null,lang:false,online:false,loading:false,error:'',zoom:1});
// @preview-only-start
function preset(index){
 const state=seed(),v=tour[index][0];state.page=v;
 if(v==='originals'){state.page='shelf';state.filter=true}
 if(v==='issue'||v==='spread')state.vol=81;
 if(v==='reader')state.id='84:10_fangjinqi_s';
 if(v==='essay'){state.page='reader';state.id='85:4_cindyhk_s'}
 if(v==='photo'){state.page='reader';state.id=featured;state.focusPhoto=true}
 if(v==='search')state.query='祷告';
 if(v==='player'||v==='queue'){state.elapsed=18;state.playing=true;state.showMini=true}
 if(v==='profile')state.user={name:'溪畔读者',email:'reader@example.org',provider:'邮箱'};
 if(v==='settings')state.theme=1;
 return state
}
// @preview-only-end
