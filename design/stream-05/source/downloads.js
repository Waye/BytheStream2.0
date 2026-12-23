const pendingDownloads=new Map()
let localURL='',offlineRevision=0
async function restoreDownloads(){
 if(!host&&typeof indexedDB==='undefined')return
 const revision=offlineRevision
 try{
  const ids=host?await host.keys():await OfflineAudio.keys()
  if(revision!==offlineRevision)return
  for(const id of ids)if(D.articles[id]?.kind)S.offline[id]=true
  if(ids.length)render()
 }catch{ /* Playback is still available without storage. */ }
}
function localLink(id){
 return D.audio[id].url||D.audio[id].remote
}
async function fetchDownload(id){
 const t=D.articles[id]
 if(!t?.kind||pendingDownloads.has(id))return
 const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),180000)
 pendingDownloads.set(id,ctl);S.saving[id]=true;render()
 try{
  if(host)await host.download(id,ctl.signal)
  else{
   if(typeof indexedDB==='undefined')throw Error('当前浏览器无法保存离线音频')
   const item=D.audio[id],url=item.url||resolveAudio(await fetchJSON(item.lookup))
   await OfflineAudio.download(id,url,ctl.signal)
  }
  ++offlineRevision;S.offline[id]=true;msg('已下载 · '+t.title)
 }catch(e){
  if(ctl.signal.aborted)msg('下载已取消或超时')
  else if(host)dialog('未完成下载','<p>请检查网络和本机可用空间。</p>'+btn('download:'+id,'重新下载')+btn(t.kind==='sermon'?'read:'+id:'bibleSource:'+id,'打开音源'))
  else dialog('未完成下载','<p>网络、跨域限制或本机空间不足可能导致下载失败。可以在来源站保存录音，再导入本章。</p>'+btn('download:'+id,'重新下载')+btn(t.kind==='sermon'?'read:'+id:'bibleSource:'+id,'打开音源')+btn('importAudio:'+id,'导入此条录音'))
 }finally{clearTimeout(timeout);pendingDownloads.delete(id);delete S.saving[id];render()}
}
async function cachedPlayback(id){
 const blob=await OfflineAudio.read(id)
 if(!blob)throw Error('文件已清除')
 return URL.createObjectURL(blob)
}
function downloadAction(k,id){
 if(!['download','removeFile','importAudio'].includes(k)||!D.articles[id]?.kind)return false
 const t=D.articles[id]
 if(k==='removeFile'){
  ;(host?host.remove(id):OfflineAudio.remove(id)).then(()=>{++offlineRevision;delete S.offline[id];render();msg('已移除下载，保留歌单')}).catch(()=>msg('无法移除文件'))
 }else if(k==='importAudio'){
  const input=document.createElement('input');input.type='file';input.accept='.mp3,.m4a,audio/mpeg,audio/mp4'
  input.onchange=async()=>{const file=input.files?.[0];if(file)try{await OfflineAudio.save(id,file);++offlineRevision;S.offline[id]=true;render();msg('已导入 '+t.title)}catch{msg('无法保存音频，请检查文件格式和可用空间')}}
  input.click()
 }else if(S.offline[id])dialog('已下载','<p>'+escapeXML(t.title+' · '+t.author)+'</p>'+btn('removeFile:'+id,'移除本机下载'))
 else if(t.downloaded)msg('已通过目录脚本保存在 audio 文件夹')
 else if(S.saving[id])pendingDownloads.get(id)?.abort()
 else fetchDownload(id)
 return true
}
