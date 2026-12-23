const names='创世记 出埃及记 利未记 民数记 申命记 约书亚记 士师记 路得记 撒母耳记上 撒母耳记下 列王纪上 列王纪下 历代志上 历代志下 以斯拉记 尼希米记 以斯帖记 约伯记 诗篇 箴言 传道书 雅歌 以赛亚书 耶利米书 耶利米哀歌 以西结书 但以理书 何西阿书 约珥书 阿摩司书 俄巴底亚书 约拿书 弥迦书 那鸿书 哈巴谷书 西番雅书 哈该书 撒迦利亚书 玛拉基书 马太福音 马可福音 路加福音 约翰福音 使徒行传 罗马书 哥林多前书 哥林多后书 加拉太书 以弗所书 腓立比书 歌罗西书 帖撒罗尼迦前书 帖撒罗尼迦后书 提摩太前书 提摩太后书 提多书 腓利门书 希伯来书 雅各书 彼得前书 彼得后书 约翰一书 约翰二书 约翰三书 犹大书 启示录'.split(' ');
const versions=['和合本 · 简','和合本 · 繁','ASV 1901','文理和合 · 在线','WEB · 在线'];
const bookRef=(b,c)=>names[b-1]+' '+c;
const refKey=(b,c)=>b+'.'+c;
const localDay=(time,zone)=>{const d=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',timeZone:zone}).formatToParts(time).map(e=>[e.type,e.value]));return {iso:d.year+'-'+d.month+'-'+d.day,minutes:Number(d.hour)*60+Number(d.minute),time:d.hour+':'+d.minute}};
const dayNo=s=>Math.floor(Date.parse(s+'T00:00:00Z')/86400000);
function reading(S,D){
 if(S.parallel)return ScriptureSync.pair(D.scripture[S.trad?1:0][S.book-1][S.chapter-1],D.scripture[2][S.book-1][S.chapter-1],S.book,S.chapter).map(r=>({...r,t:[r.zh,r.en].filter(Boolean).join('\n')}))
 const on=S.version>=3,key=[S.version,S.book,S.chapter].join('.');
 if(on&&D.remote[key])return D.remote[key];
 const version=on?0:S.version;
 return D.scripture[version][S.book-1][S.chapter-1].map((t,i)=>({v:i+1,t:t.trim()||'〔此译本此节无独立经文〕'}))
}
const readingsKey=(S)=>refKey(S.book,S.chapter)+'.'+S.verse;
function init4(now=new Date(),zone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'){
 const local=localDay(now,zone);
 return {...seed(),page:'home',news:0,showMini:true,miniFolded:false,zone,today:local.iso,wall:local.time,minute:local.minutes,placeName:'设备时区',mode:'clock',weather:'clear',degrees:null,lightMode:'auto',prefersStill:false,lat:null,lon:null,shuffle:false,repeat:0,audioTab:1,offline:{},saving:{},liked:[],positions:{},playlists:[],listId:"",recent:[],podFilter:"",onlySunday:false,podLimit:15,service:0,deviceLabel:"此设备",marks:{},book:19,chapter:23,verse:1,version:0,voice:'zh',parallel:false,follow:true,manual:false,spoken:0,rangeEnd:1,notes:[],sleep:0,showNotes:false,remoteMsg:'',remoteLoading:false}
}
function sky(S){
 const defaults={morning:8,noon:12,evening:17.5,night:22};
 const t=defaults[S.lightMode]??S.minute/60,day=dayNo(S.today)-dayNo(S.today.slice(0,4)+'-01-01')+1;
 const phi=(S.lat??43.65)*Math.PI/180,dec=.409*Math.sin(2*Math.PI*(day-81)/365);
 const hour=(t-(S.noon??12))*Math.PI/12;
 const alt=Math.asin(Math.sin(phi)*Math.sin(dec)+Math.cos(phi)*Math.cos(dec)*Math.cos(hour));
 const dx=Math.sin(hour)*Math.cos(dec),dy=Math.sin(phi)*Math.cos(dec)*Math.cos(hour)-Math.cos(phi)*Math.sin(dec);
 let phase=S.lightMode==='auto'?alt<-.09?'夜晚':t<(S.noon??12)-1.9?'清晨':t>(S.noon??12)+2?'傍晚':'白昼':({morning:'清晨',noon:'白昼',evening:'傍晚',night:'夜晚'})[S.lightMode];
 const length=Math.min(20,4/Math.max(.17,Math.tan(alt)));
 return {phase,t,alt,x:phase==='夜晚'?0:Math.round(dx*length),y:phase==='夜晚'?3:Math.round(dy*length)+3,progress:Math.min(1,Math.max(0,(t-5)/14))};
}
const weatherLabel={clear:'晴',cloud:'多云',rain:'雨',snow:'雪',wind:'大风',storm:'雷雨'};
function decodeWeather(c,w){
 if(c>=95)return 'storm';if(c>=71&&c<=77||c===85||c===86)return 'snow';if(c>=51&&c<=67||c>=80&&c<=82)return 'rain';if(w>=32)return 'wind';return c>=2?'cloud':'clear'
}
const stationTabs=[['home','首页','home'],['shelf','期刊','archive'],['listen','聆听','listen'],['study','圣经','bible'],['profile','我的','user']];
const stagePages=[['home','首页'],['listen','聆听'],['podcasts','主日信息'],['lists','我的歌单'],['player','播放器'],['queue','队列'],['study','圣经'],['meet','聚会安排'],['menu','更多'],['notebook','笔记'],['shelf','期刊'],['reader','文章'],['weather','天光与天气']];
Object.assign(addIcons,{
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
 up:'<path d="M12 21V4m-7 7 7-7 7 7"/>',
 bible:'<path d="M5 4q0-1 2-1h12v18H7q-2 0-2-2zM5 19q0-2 2-2h12M12 6v8m-3-5h6"/>',
 heart:'<path d="M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5Z"/>',
 pen:'<path d="m5 14 11-11 5 5-11 11-7 2zM13 6l5 5"/>',
 shuffle:'<path d="M3 6h3q3 0 6 6t6 6h3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3m0 6 3 3-3 3"/>',
 repeat:'<path d="M4 12V9q0-4 4-4h12m-3-3 3 3-3 3M20 12v3q0 4-4 4H4m3-3-3 3 3 3"/>',
 timer:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
 external:'<path d="M5 19 19 5M6 5h13v13"/>',
 chevron:'<path d="m5 9 7 7 7-7"/>',
 snow:'<path d="M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l3-1-1-3m12 12-1-3 3-1M4 14l3 1-1 3M18 6l-1 3 3 1"/>',
 cloud:'<path d="M8 19a5 5 0 0 1-2-10 7 7 0 0 1 13 2 4 4 0 0 1-1 8Z"/>',
 wind:'<path d="M2 8h10a3 3 0 1 0-3-3M2 12h17a3 3 0 1 1-3 3M3 17h6a2.5 2.5 0 1 1-2 2"/>'
});
