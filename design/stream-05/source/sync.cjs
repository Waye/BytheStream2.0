// Node 20+  独立同步教会公开资料。默认只读，下载需显式指定数量。
const fs=require('node:fs'),path=require('node:path'),{Readable}=require('node:stream'),{pipeline}=require('node:stream/promises'),crypto=require('node:crypto')
const root=path.resolve(__dirname,'..'),base='https://chinesegospelchurch.net/',index=base+'cgctm/主日信息/'
const sites=require('../catalog/services.json'),file=p=>path.join(root,p)
const clean=s=>s.replace(/<[^>]*>/g,' ').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(+n)).replace(/&amp;/g,'&').replace(/&nbsp;|[\s\u00a0]+/g,' ').replace(/\s+/g,' ').trim()
function media(link){
 const u=new URL(link.replace(/&amp;/g,'&'),base)
 if(u.hostname!=='chinesegospelchurch.net'||u.username||u.password||u.port||!/^https?:$/.test(u.protocol)||!/^\/cgctm\/wp-content\/uploads\/.+\.(mp3|m4a)$/i.test(u.pathname))throw Error('非堂会录音')
 u.protocol='https:';u.hash='';return u.href
}
function parseIndex(html){
 const out=new Map()
 for(const [,link,label] of html.matchAll(/<a\b[^>]*?\bhref\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)){
  try{const url=media(link),t=clean(label)||decodeURIComponent(new URL(url).pathname.split('/').at(-1)).replace(/\.\w+$/,'').replace(/-/g,' ')
   if(!out.has(url)||t.length>out.get(url).length)out.set(url,t)
  }catch{}
 }
 if(!out.size)throw Error('页面结构发生变化，未发现音频')
 return [...out].map(([u,t])=>[t,u])
}
function episode([label,src]){
 const url=media(src),id='pod-'+crypto.createHash('sha256').update(url).digest('hex').slice(0,18)
 const m=label.match(/(\d{4})[年./-]\s*(\d{1,2})[月./-]\s*(\d{1,2})日?/)
 const date=m?[m[1],m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('-'):''
 let rest=(m?label.slice(label.indexOf(m[0])+m[0].length):label).trim().replace(/^[-· ]+/,'')
 const author=rest.match(/^.{1,26}?(牧师|傳道|传道|牧師|弟兄|姊妹|长老|博士|姐妹|教师|老师|师母|宣教士)/)?.[0]
 if(author)rest=rest.slice(author.length).trim().replace(/^[-· ]+/,'')
 const ref=rest.match(/[\s（(]+([\u3400-\u9fff]{1,9}\s*\d+\s*[章篇:：].*)$/)?.[1]?.replace(/[）)]$/,'')||''
 const title=(ref?rest.slice(0,rest.lastIndexOf(ref)).replace(/[\s（(]+$/,''):rest)||label
 const local='audio/'+id+new URL(url).pathname.slice(-4).toLowerCase()
 return {id,label,author:author||'市中心国语堂',title,date,ref,url,local,sunday:!!date&&new Date(date+'T12:00Z').getUTCDay()===0}
}
function parseTimes(html){
 const raw=html.replace(/<(script|style|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<\/(?:tr|li|p|div|h[1-6])>|<br\s*\/?>/gi,'\n')
 const rows=raw.split(/\n+/).map(clean).filter(Boolean)
 const result=[];let title=''
 for(let line of rows){
  line=line.replace(/(?:zoom|会议号|會議號|密码|密碼|房间号|房間號).*?(?=每周|星期|周[日一二三四五六]|週[日一二三四五六]|$)/ig,'').replace(/(?<![\d:：])(?:\d{3,4}[- ]+){1,3}\d{3,4}(?![\d:：])|(?<![\d:：])\d{4,}(?![\d:：])/g,'').trim()
  if(!line||line.length>150)continue
  if(/^(?:Sunday|Friday|星期|每月|周[日二三五]|崇拜|主日|团契)/i.test(line)&&line.length<28)title=line
  if(/(?:\d{1,2}\s*[:：时時]\s*\d{0,2}|[一二三四五六七八九十兩]+時|[早晚上下][午上]?\d+时)/.test(line))result.push([title===line?'':title,line])
 }
 if(!result.length)throw Error('未找到聚会时间，保留原目录')
 return [...new Map(result.map(row=>[row[1],row])).values()]
}
function write(name,obj){const dest=file('catalog/'+name+'.json'),tmp=dest+'.tmp';fs.writeFileSync(tmp,JSON.stringify(obj,null,2)+'\n');fs.renameSync(tmp,dest)}
async function get(url,ms=25000){
 const r=await fetch(url,{signal:AbortSignal.timeout(ms),redirect:'error',headers:{'User-Agent':'ByTheStreamSchedule/1.0'}})
 if(!r.ok)throw Error(url+' HTTP '+r.status)
 return r
}
async function refresh(){
 let old=require('../catalog/recordings.json')
 try{
  const latest=parseIndex(await (await get(index)).text())
  const combined=new Map([...latest,...old].map(([t,u])=>[media(u),t]))
  for(const [t,u] of latest)combined.set(u,t)
  old=[...combined].map(([u,t])=>[t,u]);write('recordings',old)
  console.log('主日信息',latest.length,'站内链接，含存档',old.length)
 }catch(e){console.error(e.message);process.exitCode=1}
 const report=fs.existsSync(file('catalog/live.json'))?require('../catalog/live.json'):{}
 for(const {id} of sites){
  try{
   const rows=parseTimes(await (await get(base+id+'/')).text())
   report[id]={date:new Date().toISOString().slice(0,10),rows};console.log(id,rows.length)
  }catch(e){console.error(id,e.message);process.exitCode=1}
 }
 write('live',report)
 return old
}
function playable(f){
 if(!fs.existsSync(f)||fs.statSync(f).size<1024)return false
 const b=Buffer.alloc(12),fd=fs.openSync(f,'r');try{fs.readSync(fd,b)}finally{fs.closeSync(fd)}
 return b.toString('ascii',0,3)==='ID3'||b.toString('ascii',4,8)==='ftyp'||(b[0]===255&&(b[1]&224)===224)
}
async function download(ep,baseDir=root,request=get){
 const dest=path.join(baseDir,ep.local),temp=dest+'.partial'
 if(playable(dest))return '已存在'
 fs.mkdirSync(path.dirname(dest),{recursive:true})
 const r=await request(media(ep.url),300000)
 if(/text|html|json/i.test(r.headers.get('content-type')||''))throw Error('非音频响应')
 try{
  await pipeline(Readable.fromWeb(r.body),fs.createWriteStream(temp))
  if(!playable(temp))throw Error('文件不完整或不是音频')
  fs.renameSync(temp,dest);return '已下载'
 }finally{fs.rmSync(temp,{force:true})}
}
function applyCatalog(rows){
 const app=file('溪水旁-第五版.html'),doc=fs.readFileSync(app,'utf8')
 const token='id="payload">',a=doc.indexOf(token)+token.length,b=doc.indexOf('</script>',a)
 if(a<token.length||b<0)throw Error('请先构建第五版')
 const data=JSON.parse(doc.slice(a,b))
 if(!data.recordings)throw Error('预览版本不匹配')
 const live=fs.existsSync(file('catalog/live.json'))?JSON.parse(fs.readFileSync(file('catalog/live.json'),'utf8')):{}
 data.feed=sites.map(site=>({...site,href:base+site.id+'/',live:live[site.id]}))
 data.recordings=rows.map(e=>({...e,downloaded:playable(file(e.local))}))
 const html=doc.slice(0,a)+JSON.stringify(data).replaceAll('<','\\u003c')+doc.slice(b)
 fs.writeFileSync(app+'.tmp',html);fs.renameSync(app+'.tmp',app)
 console.log('已更新第五版目录与本地音频路径')
}
async function run(args){
 const list=(args.includes('--refresh')?await refresh():require('../catalog/recordings.json')).map(episode)
 const episodes=list.filter(e=>!args.includes('--sunday')||e.sunday)
 if(args.includes('--list'))for(const e of episodes)console.log(e.id,e.label)
 const pos=args.indexOf('--download')
 if(pos===-1){if(args.includes('--apply'))applyCatalog(list);return console.log('目录',episodes.length,'条。可用 --refresh，--list，--sunday，--download 3 / pod-编号 / all，--apply')}
 const val=args[pos+1],items=val==='all'?episodes:/^[1-9]\d*$/.test(val)?episodes.slice(0,+val):episodes.filter(e=>e.id===val)
 if(!items.length)throw Error('指定数量、all 或 --list 中的录音编号')
 for(const e of items){try{console.log(await download(e),e.label)}catch(err){console.error(e.id,err.message);process.exitCode=1}}
 if(args.includes('--apply'))applyCatalog(list)
}
module.exports={parseTimes,parseIndex,episode,download,playable,sites,index,base}
if(require.main===module)run(process.argv.slice(2)).catch(e=>{console.error(e);process.exitCode=1})
