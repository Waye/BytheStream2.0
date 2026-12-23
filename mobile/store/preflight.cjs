// Local checks only. Store review, live URLs and device testing are separate.
const fs=require('node:fs'),cp=require('node:child_process'),assert=require('node:assert/strict')
process.chdir(__dirname+'/..')
const read=p=>fs.readFileSync(p,'utf8')
const exec=(cmd,...args)=>cp.execFileSync(cmd,args,{maxBuffer:32*1024*1024})
const dir='build/release/',site=dir+'Site/',web=dir+'public/'
const submit=process.argv.includes('--submission')
const app=read(site+'app.js'),html=read(site+'index.html')
const data=JSON.parse(html.match(/id="payload">([\s\S]*?)<\/script>/)[1])
assert(!data.preview)
assert.match(app,/globalThis.streamDev=false/)
assert.doesNotMatch(app,/localhost:4000|stream-preview-host|reload-spki|4317|reader@example|开发预览|devAddress/)
assert.match(app,/foldMini/);assert.match(app,/restoreMini/);assert.match(app,/StreamEarth/)
assert.equal(data.scripture.flat().length,198)
assert.deepEqual(data.privacy,require('./privacy.cjs'))
assert(data.recordings.every(t=>!t.downloaded&&new URL(t.url).protocol==='https:'))
const files=['index.html','app.js','LICENSE.txt',...(fs.existsSync(site+'audio-origin.txt')?['audio-origin.txt']:[]),
 ...Object.values({...data.images,...data.audio}).map(i=>i.url).filter(url=>!url.startsWith('https://'))]
assert.equal(new Set(files).size,files.length)
function checkBundle(file,prefix,extras=[]){
 const names=exec('unzip','-Z1',file).toString().trim().split('\n').filter(p=>!p.endsWith('/'))
 for(const p of names)assert(!/\.der$|\.keystore$|\.pem$|revision\.js|\.DS_Store|\.env$/.test(p),p)
 const entries=names.filter(p=>p.startsWith(prefix)).map(p=>p.slice(prefix.length)).sort()
 assert.deepEqual(entries,[...files,...extras].sort())
 for(const p of entries){
  const data=exec('unzip','-p',file,prefix+p)
  assert(data.length&&data.equals(fs.readFileSync(web+p)),p)
  if(!extras.includes(p))assert(data.equals(fs.readFileSync(site+p)),p)
 }
 console.log('PASS',file,entries.length,'files match')
}
checkBundle(dir+'StreamReader-web.zip','',['support.html','privacy.html'])
const signed=dir+'StreamReader-signed.aab',unsigned=dir+'StreamReader-unsigned.aab'
const bundle=submit||process.argv.includes('--signed')?signed:unsigned
if(!fs.existsSync(bundle))throw Error('缺少 '+bundle+'。内测使用未签名 AAB 检查，正式签名另行安排。')
checkBundle(bundle,'base/assets/')
if(fs.existsSync(dir+'StreamReader-test.apk'))checkBundle(dir+'StreamReader-test.apk','assets/')
const manifest=read(dir+'AndroidManifest.xml')
for(const flag of ['targetSdkVersion="36"','package="org.stream.audio"','usesCleartextTraffic="false"','versionCode="4"','versionName="1.1.0"'])assert(manifest.includes(flag),flag)
assert.match(manifest,/foregroundServiceType="(?:mediaPlayback|0x0*2)"/)
assert.doesNotMatch(manifest,/debuggable="true"|ACCESS_FINE_LOCATION/)
const proj=read('ios/StreamReader.xcodeproj/project.pbxproj')
assert(proj.includes('STREAM_SITE = ../build/release/Site;')&&proj.includes('PRODUCT_BUNDLE_IDENTIFIER = com.xishuipang.reader;'))
for(const p of ['ios/Release.plist','ios/PrivacyInfo.xcprivacy'])exec('plutil','-lint',p)
const info=read('ios/Release.plist')
assert.doesNotMatch(info,/NSAppTransportSecurity|NSLocalNetworkUsageDescription/)
for(const tag of ['1.1.0','4','audio'])assert(info.includes('<string>'+tag+'</string>'))
assert(fs.statSync('ios/Assets.xcassets/AppIcon.appiconset/Stream.png').size>0)
console.log('PASS release content, privacy page, Android manifest and iOS configuration')
if(submit){
 const {STREAM_SUPPORT_EMAIL:mail,STREAM_OPERATOR:owner,STREAM_SUPPORT_URL:support,STREAM_PRIVACY_URL:privacy}=process.env
 assert(mail&&owner&&read(web+'support.html').includes(mail),'Support and operator information missing')
 assert(support&&privacy&&support!==privacy&&[support,privacy].every(s=>new URL(s).protocol==='https:'),'Public URLs missing')
 const output=exec('jarsigner','-J-Duser.language=en','-verify',signed).toString()
 assert(/jar verified/i.test(output)&&!/unsigned entries/i.test(output))
 const path=dir+'StreamReader.xcarchive/Products/Applications/StreamReader.app'
 exec('codesign','--verify','--strict',path)
 assert(fs.statSync(path+'/Assets.car').size&&fs.statSync(path+'/PrivacyInfo.xcprivacy').size)
 exec('diff','-qr',site,path+'/Site')
 console.log('Signed builds found. Verify the distribution identities, public pages and device behavior before submission.')
}
