const {compose,db,init4,node4}=require('./shared.cjs'),fs=require('node:fs'),cp=require('node:child_process'),os=require('node:os');
let id=0;
const label=(x,y,t,size=22,color='#173448',w=500,font='PingFang SC')=>'<text x="'+x+'" y="'+y+'" font-family="'+font+'" font-size="'+size+'" fill="'+color+'" font-weight="'+w+'">'+t+'</text>';
function group(content,x,y,w,h){let k='r'+(++id);return '<g transform="translate('+x+' '+y+')"><clipPath id="'+k+'"><rect width="'+w+'" height="'+h+'"/></clipPath><g clip-path="url(#'+k+')">'+content+'</g></g>'}
function screen(page,W,H,x,y,scale,opt={}){
 let S={...init4(new Date('2026-12-23T15:00Z'),'America/Toronto'),page,news:0,showMini:false,weather:'snow',mode:'demo',lightMode:'morning',elapsed:18,positions:{welcome:18},playing:true,placeName:'多伦多',...opt};
 const m=compose(S,db,W,H),h=H-m.topH-m.footH,r=W<768?28:W>=1024?13:24;
 const parts=a=>a.map(e=>node4(e,db,false)).join('');let marks='';
 if(m.hero&&S.weather==='snow')for(let i=0;i<59;i++){
  const b=m.hero;marks+='<circle cx="'+(b.x+((i*71.76)%b.iw))+'" cy="'+(b.y+(i*57.95%b.h))+'" r="'+(.9+i%3*.45)+'" fill="#fff" opacity=".77"/>'
 }
 const fields=m.fields.map(f=>label(f.x+8,f.y+32,f.val||f.placeholder,15,m.sub)).join('');
 return '<g transform="translate('+x+' '+y+') scale('+scale+')"><rect x="4" y="13" rx="'+r+'" height="'+H+'" width="'+W+'" opacity=".16" fill="#2a342c" filter="url(#shadow)"/><clipPath id="frame'+(++id)+'"><rect width="'+W+'" height="'+H+'" rx="'+r+'"/></clipPath><g clip-path="url(#frame'+id+')"><rect width="'+W+'" height="'+H+'" fill="'+m.paper+'"/>'+group(parts(m.sidebar),0,0,m.rail,H)+group(parts(m.head),m.rail,0,m.area,m.topH)+group('<g transform="translate(0 -'+(opt.scrollVerse?Math.max(0,m.verseAt-15):opt.scroll||0)+')">'+parts(m.main)+fields+marks+'</g>',m.rail,m.topH,m.area,h)+group(parts(m.foot),0,H-m.footH,W,m.footH)+'</g></g>'
}
function proof(name,w,h,contents,k=1.25){
 const s='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><defs><filter id="shadow" x="-18%" y="-18%" width="136%" height="142%"><feGaussianBlur stdDeviation="15"/></filter></defs><rect width="100%" height="100%" fill="#eae5db"/>'+contents+'</svg>';
 let path=os.tmpdir()+'/bts05-'+name+'.svg';fs.writeFileSync(path,s);cp.execFileSync('rsvg-convert',['-w',String(Math.round(w*k)),path,'-o',name+'.png'],{env:{...process.env,XDG_CACHE_HOME:'/tmp/bts-font'}});console.log(name)
}
let top=label(60,81,'溪水旁',41,'#1a2438',700,'STKaiti')+label(225,78,'B Y   T H E   S T R E A M',16);
const pod=db.recordings[0].id,opts={current:pod,queue:[pod,'b-19-23','welcome'],liked:[pod,'b-19-23','welcome'],playlists:[{name:'清晨路上',id:'demo',tracks:[pod,'b-19-23']},{name:'周日重听',id:'demo2',tracks:[pod]}],duration:0,playing:false,elapsed:0}
const enDemo={voice:'en',weather:'clear',current:'web-19-23',playing:false,duration:0,elapsed:0,showMini:false,liked:['web-19-23','b-19-23','web-43-3'],queue:['web-19-23','b-19-23','web-43-3']}
proof('中英文听经',1350,1076,top+label(985,78,'双语听经　 /　 歌单示例',17)+screen('study',390,844,60,137,1,enDemo)+screen('player',390,844,480,137,1,enDemo)+screen('listen',390,844,900,137,1,{...enDemo,audioTab:2,listId:'liked'})+label(64,1032,'01　看中文，听英文',19)+label(484,1032,'02　切换本章朗读语言',19)+label(904,1032,'03　中英文分开收藏',19))
const studyOpt={...opts,verse:1,marks:{'19.23.1':{highlight:true},'19.23.2':{line:true}},notes:['读到「我的」时，我想起今天早上有人为我祷告。','今天慢下来，把放不下的事写在这里。'].map((body,i)=>({key:'19.23.1',ts:Date.parse('2026-12-'+(22-i)+'T01:33Z'),body,device:'iPad · 示例',b:19,c:23,v:1,id:i+''}))}
function mobile(name,items,note){
 proof(name,1745,1075,top+label(1290,78,note,17)+items.map(([p,o,l],i)=>screen(p,390,844,50+i*418,137,1,o)+label(54+i*418,1035,'0'+(i+1)+'　'+l,19)).join(''))
}
mobile('手机-聆听',[['listen',{...opts,audioTab:1},'主日信息'],['listen',{...opts,audioTab:0},'期刊朗读'],['player',opts,'单集播放'],['listen',{...opts,audioTab:2},'我的歌单']],'聆听溪水旁　 /　 歌单为本地示例')
mobile('手机-聚会与圣经',[['home',{news:2,weather:'clear'},'首页'],['meet',{service:1},'堂会与团契'],['study',studyOpt,'逐节标记'],['menu',{},'更多']],'聚会与圣经　 /　 标记为本地示例')
proof('平板-圣经与歌单',1786,1320,top+label(61,1281,'圣经与本机感悟　 /　 示例笔记',20)+label(899,1281,'自建歌单　 /　 示例歌单',20)+screen('study',834,1106,42,129,1,studyOpt)+screen('listen',834,1106,910,129,1,{...opts,audioTab:2,listId:'demo'}))
proof('网页-主日信息',1530,1200,top+label(1210,78,'多伦多华人福音堂    /    05',19)+screen('listen',1400,1010,65,130,1,{...opts,audioTab:1}))
const homeState={news:0,weather:'clear',fav:[],playing:false}
const phoneHome=compose({...init4(),...homeState,page:'home',showMini:false},db,390,844)
const scriptureTop=phoneHome.main.find(e=>e.type==='text'&&e.t==='继续读经').y-36
const archiveView=phoneHome.main.filter(e=>e.act?.startsWith('track:')).at(-2).y
proof('手机-首页',1330,1080,top+label(1075,78,'首页　 /　 滚动预览',18)+
 [0,scriptureTop,archiveView].map((scroll,i)=>
  screen('home',390,844,50+i*418,137,1,{...homeState,scroll})+
  label(54+i*418,1035,['01　聚会与本期阅读','02　继续读经与聆听','03　往期选读'][i],19)).join(''))
proof('网页-首页',1530,1510,top+label(1210,78,'多伦多华人福音堂    /    05',19)+screen('home',1400,1340,65,130,1,homeState))
proof('平板-首页',1786,1320,top+label(1430,78,'首页　 /　 竖屏滚动预览',18)+
 screen('home',834,1106,42,129,1,homeState)+screen('home',834,1106,910,129,1,{...homeState,scroll:570}))

const sample={...studyOpt,returnFromBible:true,showMini:false,weather:'clear',playing:false,deviceLabel:'iPhone · 示例',book:19,chapter:89,verse:14,rangeEnd:14,scrollVerse:true,marks:{'19.89.14':{highlight:true,line:true}},notes:studyOpt.notes.map((note,i)=>({...note,key:'19.89.14',c:89,v:14,device:'iPhone · 示例',body:['今天给同事的回复，能同时做到诚实和温柔吗？','再读这句话，我先停在“公平”两个字上。'][i]}))}
proof('经文与本机笔记',1350,1076,top+label(975,78,'经文跳转　 /　 感悟为示例',17)+screen('reader',390,844,60,137,1,{id:'85:1_prayer_s',showMini:false,playing:false})+screen('study',390,844,480,137,1,sample)+screen('notebook',390,844,900,137,1,{...sample,scrollVerse:false})+label(64,1032,'01　文章中的经文入口',19)+label(484,1032,'02　定位到引用的经节',19)+label(904,1032,'03　同一节的两则感悟',19))


const saved={[pod]:true,'b-19-23':true,'web-19-23':true}
mobile('双语跟读与离线',[
 ['listen',{...opts,offline:saved,audioTab:1},'主日分享'],
 ['study',{...enDemo,parallel:true,playing:true,duration:64,elapsed:17,previewVerse:2,showMini:true,offline:saved},'双语对照与跟读'],
 ['listen',{...opts,offline:saved,audioTab:5},'本机下载'],
 ['profile',{...opts,user:{name:'溪畔读者',email:'reader@example.org',provider:'邮箱'}},'我的']
],'播放器与本机下载　 /　 示例状态')
proof('平板-期刊与我的',1786,1320,top+label(61,1281,'第 85 期　 /　 本期目录',20)+label(899,1281,'我的　 /　 示例账户',20)+screen('issue',834,1106,42,129,1,{...opts,vol:85})+screen('profile',834,1106,910,129,1,{...opts,user:{name:'溪畔读者',email:'reader@example.org',provider:'邮箱'}}))


const folding={showMini:true,current:'b-19-23',playing:true,elapsed:17,duration:59,book:19,chapter:23,verse:1,theme:0,weather:'clear'}
proof('播放器收起',930,1060,top+label(662,78,'收起播放条，继续听',19)+
 screen('study',390,844,60,125,1,folding)+screen('study',390,844,480,125,1,{...folding,miniFolded:true})+
 label(62,1016,'01　点右侧箭头，或从曲名向下滑',18)+label(482,1016,'02　点「聆听」上方的橙色图标可展开',18))

const guest={playing:false,weather:'clear',showMini:false,fav:[],deviceLabel:'iPhone'}
proof('访客与登录',930,1060,top+label(666,78,'读者账号　 /　 内测',18)+
 screen('profile',390,844,60,125,1,guest)+screen('login',390,844,480,125,1,guest)+
 label(62,1016,'01　我的　 /　 访客模式',18)+label(482,1016,'02　保留登录方式，暂未开放',18))
proof('期刊与阅读',1350,1076,top+label(1040,78,'从目录到夜读　 /　 第 85 期',17)+
 screen('shelf',390,844,60,137,1,guest)+screen('issue',390,844,480,137,1,{...guest,vol:85})+screen('reader',390,844,900,137,1,{...guest,id:'85:1_prayer_s',theme:1})+
 label(64,1032,'01　浏览往期',19)+label(484,1032,'02　打开本期目录',19)+label(904,1032,'03　深色阅读',19))
