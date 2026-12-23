const fs=require('node:fs'),cp=require('node:child_process'),vm=require('node:vm'),os=require('node:os');
const text=f=>fs.readFileSync(f,'utf8');
const baseFile='catalog/base.json.gz'
const cached=os.tmpdir()+'/stream05-'+require('node:crypto').createHash('sha256').update(process.cwd()).digest('hex').slice(0,16)+'.json';
const load=f=>text('source/'+f);
const src=text('../../xishuipang-flat/lib/scripture/offline.js')+'\n'+text('../../xishuipang-flat/lib/scripture/sync.js')+'\n'+['data','layout','study','extras','atlas','coasts','globe','atlas-ui','responsive'].map(f=>load(f+'.js')).join('\n');
function compile(){
 const raw=fs.existsSync(baseFile)?require('node:zlib').gunzipSync(fs.readFileSync(baseFile)).toString():text('../stream-04/溪水旁-三端交互.html').match(/id="payload">([\s\S]*?)<\/script>/)[1],d=JSON.parse(raw);
 for(let [k,f] of [['pulpit','主日信息'],['kids','儿童主日学']]){
  let img=cp.execFileSync('ffmpeg',['-loglevel','error','-i','art/'+f+'.png','-vf','scale=1740:-2','-frames:v','1','-q:v','2','-f','image2pipe','-c:v','mjpeg','-'],{maxBuffer:4e6}),p=2;
  while(p+8<img.length&&![192,193,194].includes(img[p+1]))p+=img.readUInt16BE(p+2)+2;
  d.images[k]={w:img.readUInt16BE(p+7),h:img.readUInt16BE(p+5),url:'data:image/jpeg;base64,'+img.toString('base64')}
 }
 const {sites,episode,base,index,playable}=require('./sync.cjs');
 const live=fs.existsSync('catalog/live.json')?JSON.parse(text('catalog/live.json')):{};
 d.feed=sites.map(site=>({...site,href:base+site.id+'/',live:live[site.id]}));
 d.sermonURL=index;
 d.englishWEB=JSON.parse(text('catalog/english-web.json'));
 if(d.englishWEB.length!==66||d.scripture[0].some((book,i)=>d.englishWEB[i].files.length!==book.length))throw Error('英文朗读目录与圣经章节不一致');
 d.recordings=JSON.parse(text('catalog/recordings.json')).map(episode).map(e=>({...e,downloaded:playable(e.local)}));
 d.remote={};
 const symbols=[...new Set(src.match(/[\u3400-\u9fff]/g))],temp=cached+'-'+process.pid+'-hans';
 fs.writeFileSync(temp,symbols.join('\n'));
 const h=cp.execFileSync('swift',['-module-cache-path',os.tmpdir()+'/stream-swift','-e','import Foundation;let s=try! String(contentsOfFile:"'+temp+'",encoding:.utf8);print(s.applyingTransform(StringTransform("Hans-Hant"),reverse:false) ?? s)'],{encoding:'utf8'}).split('\n');
 symbols.forEach((c,i)=>{if(h[i]&&c!==h[i])d.hant[c]=h[i]});
 fs.rmSync(temp,{force:true});const tmp=cached+'.'+process.pid;fs.writeFileSync(tmp,JSON.stringify(d),{mode:0o600});fs.renameSync(tmp,cached);return d
}
const inputs=['source/atlas.js','source/atlas-ui.js','catalog/english-web.json','catalog/live.json','catalog/recordings.json','catalog/services.json','audio','art/主日信息.png','art/儿童主日学.png','source/sync.cjs',fs.existsSync(baseFile)?baseFile:'../stream-04/溪水旁-三端交互.html','source/responsive.js','source/browser.js']
const needsBuild=!fs.existsSync(cached)||inputs.some(f=>fs.existsSync(f)&&fs.statSync(f).mtimeMs>fs.statSync(cached).mtimeMs)
const pack=process.argv.includes('--pack')||needsBuild?compile():JSON.parse(text(cached));
const core=vm.runInNewContext(src+'\n;({draw,widthOf,reading,tag,compose,ScriptureSync,node4,init4,makeDB,citations,playlistFor,chapterId,episodeList,resolveAudio,sky,decodeWeather,localDay,stagePages,names,layer4,atlasEvents,atlasPlaces,atlasSelection,StreamEarth})',{URL}),db=core.makeDB(pack);
module.exports={...core,pack,src,db,load}
