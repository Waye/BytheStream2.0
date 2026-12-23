// IndexedDB is used only for explicit downloads. Listing keys never reads the audio blobs.
const OfflineAudio=(()=>{
 let db
 function open(){
  if(!db)db=new Promise((resolve,reject)=>{
   const r=indexedDB.open('stream-audio-v1',1)
   r.onupgradeneeded=()=>r.result.createObjectStore('tracks')
   r.onerror=()=>reject(r.error)
   r.onsuccess=()=>resolve(r.result)
  }).catch(e=>{db=null;throw e})
  return db
 }
 async function transact(mode,action){
  const base=await open()
  return new Promise((resolve,reject)=>{
   const tx=base.transaction('tracks',mode),r=action(tx.objectStore('tracks'))
   tx.oncomplete=()=>resolve(r.result)
   tx.onabort=tx.onerror=()=>reject(tx.error||Error('Storage unavailable'))
  })
 }
 function valid(bytes){
  const tag=(a,b)=>String.fromCharCode(...bytes.slice(a,b))
  return tag(0,3)==='ID3'||tag(4,8)==='ftyp'||(bytes[0]===255&&(bytes[1]&224)===224)
 }
 async function save(id,blob){
  const header=new Uint8Array(await blob.slice(0,12).arrayBuffer())
  if(blob.size<1024||!valid(header))throw Error('未取得有效的 MP3 或 M4A')
  await transact('readwrite',s=>s.put(blob,id))
 }
 async function download(id,url,signal){
  const r=await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal})
  if(!r.ok||r.status===206)throw Error('HTTP '+r.status)
  const b=await r.blob()
  if(signal?.aborted)throw Error('已取消')
  await save(id,b)
 }
 return {valid,save,download,keys:()=>transact('readonly',s=>s.getAllKeys()),read:id=>transact('readonly',s=>s.get(id)),remove:id=>transact('readwrite',s=>s.delete(id))}
})()
if(typeof module!=='undefined')module.exports=OfflineAudio
