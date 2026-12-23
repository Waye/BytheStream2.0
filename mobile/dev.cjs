// Local development only. The private key never leaves build/. Devices only accept signed UI code.
const fs=require('node:fs'),os=require('node:os'),crypto=require('node:crypto'),cp=require('node:child_process')
if(require.main===module)process.chdir(__dirname)
function keys(){
 const cwd=process.cwd();process.chdir(__dirname)
 fs.mkdirSync('build',{recursive:true})
 if(!fs.existsSync('build/reload.pem')){
  const pair=crypto.generateKeyPairSync('rsa',{modulusLength:2048})
  fs.writeFileSync('build/reload.pem',pair.privateKey.export({format:'pem',type:'pkcs8'}),{mode:0o600,flag:'wx'})
 }
 const key=crypto.createPrivateKey(fs.readFileSync('build/reload.pem'))
 const pub=crypto.createPublicKey(key)
 for(const type of ['pkcs1','spki'])fs.writeFileSync('Site/reload-'+type+'.der',pub.export({format:'der',type}))
 process.chdir(cwd)
 return key
}
function packet(key){
 const body=fs.readFileSync('Site/app.js')
 return {id:crypto.createHash('sha256').update(body).digest('hex'),script:body.toString(),signature:crypto.sign('sha256',body,key).toString('base64')}
}
module.exports={keys,packet}
if(require.main===module){
 const bind=process.env.STREAM_LAN||os.networkInterfaces().en0?.find(x=>x.family==='IPv4')?.address
 if(!bind||!(/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(bind)&&require('node:net').isIPv4(bind)))throw Error('请连接可信的本地 Wi-Fi，并检查 STREAM_LAN 地址')
 let current,timer
 function build(){
  try{
   cp.execFileSync(process.execPath,['build.cjs'],{stdio:'inherit'})
   current=packet(keys())
   console.log('界面已更新',current.id.slice(0,10))
  }catch{console.error('构建失败，保留上一个成功版本')}
 }
 build()
 if(!current)process.exit(1)
 const http=require('node:http')
 const serve=http.createServer((q,r)=>{
  r.setHeader('Cache-Control','no-store')
  if(q.method!=='GET'||!/^\/live\/[a-z0-9]{0,64}$/.test(q.url)){r.writeHead(404);return r.end()}
  if(q.url==='/live/'+current.id){r.writeHead(304);return r.end()}
  r.setHeader('Content-Type','application/json')
  const data=JSON.stringify(current);r.setHeader('Content-Length',Buffer.byteLength(data));r.end(data)
 })
 if(!process.argv.includes('--check')){
  serve.listen(4317,bind,()=>console.log('在设备菜单 → 关于与数据 → 开发预览 中输入',bind,'。关闭此窗口结束服务。'))
  for(const path of ['web','../design/stream-05/source','../xishuipang-flat/lib/scripture']){
   fs.watch(path,(_,name)=>{if(/\.js$/.test(name)){clearTimeout(timer);timer=setTimeout(build,250)}})
  }
 }else{
  const pub=crypto.createPublicKey({key:fs.readFileSync('Site/reload-spki.der'),type:'spki',format:'der'})
  const sig=Buffer.from(current.signature,'base64')
  if(!crypto.verify('sha256',Buffer.from(current.script),pub,sig)||crypto.verify('sha256',Buffer.from(current.script+' '),pub,sig))throw Error('invalid signature test')
  console.log('reload payload signature verified')
 }
}
