const shortBooks='创 出 利 民 申 书 士 得 撒上 撒下 王上 王下 代上 代下 拉 尼 斯 伯 诗 箴 传 歌 赛 耶 哀 结 但 何 珥 摩 俄 拿 弥 鸿 哈 番 该 亚 玛 太 可 路 约 徒 罗 林前 林后 加 弗 腓 西 帖前 帖后 提前 提后 多 门 来 雅 彼前 彼后 约一 约二 约三 犹 启'.split(' ')
// Preserve existing Mandarin IDs, including saved positions and playlist entries.
const chapterId=(b,c,voice='zh')=>(voice==='en'?'web-':'b-')+b+'-'+c
const audioSourceLabel=track=>track.voice==='en'?'在 eBible.org 查看本卷':'在信望爱站听本章'
function injectMedia(db){
 db.magIds=Object.keys(db.audio).filter(id=>db.articles[id]&&!db.articles[id].kind)
 for(const e of db.recordings){
  db.articles[e.id]={...e,kind:'sermon',category:'主日信息',art:'pulpit'}
  db.audio[e.id]={sec:0,url:e.downloaded?e.local:e.url,remote:e.url}
 }
 db.englishWEB.forEach((book,i)=>book.files.forEach((_,j)=>{
  const b=i+1,c=j+1,id=chapterId(b,c)
  db.articles[id]={id,b,c,voice:'zh',title:bookRef(b,c)+(b===19?' 篇':' 章'),author:'和合本 · 国语',category:'有声圣经',art:'sheep',kind:'bible'}
  db.audio[id]={sec:0,lookup:'https://bible.fhl.net/json/au.php?version=0&bid='+b+'&chap='+c+'&gb=1'}
  // The recording archive has inconsistent prefixes, duplicates and out-of-order chapters.
  // Use the checked manifest instead of deriving filenames from numeric chapter IDs.
  const en=chapterId(b,c,'en'),entry=db.englishWEB[i]
  const source='https://ebible.org/eng-web/audio/'+encodeURIComponent(entry.dir)+'/'
  db.articles[en]={id:en,b,c,voice:'en',title:(b===19?'Psalm':entry.title)+' '+c,author:'WEB · English',category:'有声圣经',art:'sheep',kind:'bible',source}
  db.audio[en]={sec:0,url:source+encodeURIComponent(entry.files[j])}
 }))
 return db
}
function resolveAudio(json){
 const src=json?.record?.[0]?.mp3||json?.mp3
 if(!src||typeof src!=='string')throw Error('没有音源')
 const u=new URL(src,'https://bible.fhl.net/')
 if(!/^https?:$/.test(u.protocol)||!/(^|\.)fhl\.net$/i.test(u.hostname)||u.username||u.password)throw Error('音源不可用')
 u.protocol='https:'
 return u.href
}
function episodeList(S,D){
 const words=S.podFilter.trim().toLowerCase().split(/\s+/)
 return D.recordings.filter(e=>(!S.onlySunday||e.sunday)&&words.every(w=>(e.label+' '+e.date).toLowerCase().includes(w))).map(e=>D.articles[e.id])
}
function playlistFor(S,id=S.listId){
 return id==='liked'?{id,name:'喜欢',tracks:S.liked}:S.playlists.find(l=>l.id===id)
}
function verseLabel(b,c,v,end=v){return bookRef(b,c)+':'+v+(end>v?'–'+end:'')}
function verseNow(S,D){return reading(S,D).find(r=>r.v===S.verse)?.t||''}
function noteList(S){return [...S.notes].sort((a,b)=>b.ts-a.ts)}
const citeCache=new WeakMap()
function parseNumber(t){
 if(/^\d+$/.test(t))return +t
 let sum=0,u=0
 for(const ch of t)if(ch==='百'||ch==='十'){sum+=(u||1)*(ch==='百'?100:10);u=0}else u=u*10+'〇一二三四五六七八九'.indexOf(ch.replace('零','〇').replace('两','二'))
 return sum+u
}
function citations(text,D){
 let matcher=citeCache.get(D)
 if(!matcher){
  const books={}
  for(const [i,full] of names.entries())for(const n of [full,shortBooks[i],full.replace(/记上$/,'上').replace(/记下$/,'下')]){
   books[n]=i+1;books[[...n].map(x=>D.hant[x]||x).join('')]=i+1
  }
  const num='([0-9〇零一二三四五六七八九十百两]+)'
  const pattern='('+Object.keys(books).sort((a,b)=>b.length-a.length).join('|')+')[》」]?\\s*第?\\s*'+num+'\\s*(?:[:：﹕]|[篇章]\\s*第?)\\s*'+num+'(?:\\s*[节節]?\\s*[-—~至到–－]\\s*第?'+num+')?'
  const chapters='('+Object.keys(books).filter(n=>n.length>=2).sort((a,b)=>b.length-a.length).join('|')+')[》」]?\\s*第?\\s*'+num+'(?:\\s*[-–—至]\\s*'+num+')?\\s*[章篇](?!\\s*(?:第|[0-9〇零一二三四五六七八九十百两]))'
  matcher={books,re:new RegExp(pattern,'gu'),chapters:new RegExp(chapters,'gu')};citeCache.set(D,matcher)
 }
 const out=new Map()
 for(const m of text.normalize('NFKC').matchAll(matcher.re)){
  const b=matcher.books[m[1]],c=parseNumber(m[2]),v=parseNumber(m[3]),end=m[4]?parseNumber(m[4]):v
  const total=D.scripture[0]?.[b-1]?.[c-1]?.length
  if(!total||v<1||v>total||end<v||end>total)continue
  const label=verseLabel(b,c,v,end)
  out.set(label,{label,action:'ref:'+[b,c,v,end].join('.')})
 }
 for(const m of text.normalize('NFKC').matchAll(matcher.chapters)){
  const b=matcher.books[m[1]],c=parseNumber(m[2]),last=m[3]?parseNumber(m[3]):c;
  if(!D.scripture[0]?.[b-1]?.[c-1]||last<c||last>D.scripture[0][b-1].length)continue
  const label=bookRef(b,c)+(last>c?'–'+last:'')+(b===19?' 篇':' 章')
  out.set(label,{label,action:'ref:'+[b,c,1,1].join('.')})
 }
 return [...out.values()]
}
