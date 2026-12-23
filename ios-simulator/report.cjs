// Only inspect this test bundle. The project never reads other apps' documents.
const {execFileSync}=require('node:child_process')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const device=process.argv[2]
if(!/^[a-f0-9-]{36}$/i.test(device||''))throw Error('Expected test simulator UDID')
const base=path.join(os.homedir(),'Library/Developer/CoreSimulator/Devices',device,'data/Containers/Data/Application')
const directory=fs.readdirSync(base).find(id=>{
 try {
   const plist=path.join(base,id,'.com.apple.mobile_container_manager.metadata.plist')
   return execFileSync('plutil',['-extract','MCMMetadataIdentifier','raw','-o','-',plist],{encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()==='com.xishuipang.simulatorcheck'
 } catch {return false}
})
if(!directory)throw Error('StreamCheck not installed on the selected simulator')
const dir=path.join(base,directory,'Documents')
const file=path.join(dir,'playback.jsonl')
console.log('Test app folder:',dir)
if(fs.existsSync(file)){
 const samples=fs.readFileSync(file,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l))
 const groups=[]
 for(const s of samples){
  const key=[s.phase,s.id,s.playing,s.loading,s.systemRate].join(' ')
  const prev=groups.at(-1)
  if(!prev||prev.key!==key)groups.push({key,begin:s,end:s})
  else prev.end=s
 }
 for(const {key,begin,end} of groups.slice(-32)){
   const elapsed=end.time-begin.time,delta=end.position-begin.position
   console.log(key,begin.systemTitle,begin.source,'wall',elapsed.toFixed(1),'s, player',begin.position.toFixed(2),'→',end.position.toFixed(2),'advance',delta.toFixed(2),end.error)
 }
}
for(const name of ['home','listen','bible']){
 const f='stream-'+name+'.png'
 if(fs.existsSync(path.join(dir,f)))console.log('Captured',f)
}
