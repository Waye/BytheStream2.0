// One set of drawing commands for the interactive reader, proof sheets and design file.
const navy='#103044',ivory='#f9ecdc',vermilion='#f56138',light='#fff3df',sea='#417f96';
const addIcons={
 envelope:'<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m3 6 9 7 9-7"/>',
 plus:'<path d="M4 12h16M12 4v16"/>',
 done:'<path d="m4 12 5 5 11-11"/>',down:'<path d="M12 3v17m-7-7 7 7 7-7"/>',
 user:'<circle cx="12" cy="7" r="4"/><path d="M3.5 21a8.5 7 0 0 1 17 0Z"/>',
 dots:'<path d="M4 12h.1m7.9 0h.1m7.9 0h.1" stroke-width="3"/>',
 expand:'<path d="M4 10V4h6m4 0h6v6m0 4v6h-6M4 14v6h6"/>',
 sort:'<path d="M7 3v18l-4-4M17 21V3l4 4"/>',
 eq:'<path d="M4 9v6M9 4v16M14 7v10m5-8v6" stroke-width="2.4"/>',
 pin:'<path d="M19.5 10C19.5 15 12 22 12 22S4.5 15 4.5 10a7.5 7.5 0 0 1 15 0Z"/><circle cx="12" cy="10" r="2.5"/>'
};
const z=n=>String(n).padStart(2,'0'),clock=t=>z(Math.floor(t/60))+':'+z(Math.floor(t%60));
const widthOf=(t,size=1,tracking=0)=>[...String(t)].reduce((w,c)=>w+size*(c.charCodeAt(0)>255?1:/[ijlrt.,:;'!\s]/.test(c)?.32:/[W@Mm]/.test(c)?.88:.595)+tracking,0);
// Bound CPU work on repeated layouts without retaining a full document or DOM tree.
const lineMemo=new Map()
function lines(text,w,s,limit=1e5){
 const str=String(text)
 if(str.length>1024)return wrapText(str,w,s,limit)
 const key=w+'|'+s+'|'+limit+'|'+str
 let output=lineMemo.get(key)
 if(output)lineMemo.delete(key)
 else output=wrapText(str,w,s,limit)
 lineMemo.set(key,output)
 if(lineMemo.size>384)lineMemo.delete(lineMemo.keys().next().value)
 return output.slice()
}
function wrapText(text,w,s,limit){
 let out=[],line='',used=0;
 for(let token of String(text).match(/[a-zA-Z0-9]+(?:['-][a-zA-Z]+)*|./gu)||[]){
  const tokenWidth=widthOf(token,s);if(tokenWidth>w){const m=Math.max(2,Math.floor(w/s/.64));for(let i=0;i<token.length;i+=m){if(line)out.push(line);line=token.slice(i,i+m)}used=widthOf(line,s);continue}
  if(line&&used+tokenWidth>w+1e-7){
   let carry='';
   if(/^[。，！、）”》：；？,.)]/.test(token)||/[（“《]$/.test(line)){
     const suffix=line.match(/(?:[a-zA-Z0-9]+|.)(?:[。，！、）”》：；？,.)（“《]*)$/u);
     if(suffix&&suffix[0].length<line.length&&widthOf(suffix[0]+token,s)<=w){carry=suffix[0];line=line.slice(0,-carry.length)}
   }
   if(line.trim())out.push(line.trim());line=carry;used=widthOf(line,s)
  }
  line+=token;used+=tokenWidth
 }
 if(line.trim())out.push(line.trim());
 if(out.length>limit){out.length=limit;out[limit-1]=out[limit-1].replace(/.$/u,'…')}
 return out
}
const short=(s,w,size)=>lines(s||'',w,size,1)[0]||'';
const imgKey=(vol,f)=>vol+'-'+f;
function draw(S,D){
 const {page:p}=S,vs=D.volumes,v=vs.find(a=>a.id===S.vol)||vs[0],latest=vs[0].id;
 const A=D.articles,list=ids=>ids.map(k=>A[k]).filter(Boolean),current=A[S.current]||A.welcome;
 const [,bg,ink,muted,hair,red]=themes[S.theme],themeDark=S.theme===1,dark=p==='player'||p==='spread',paper=dark?navy:bg,fore=dark?light:ink;
 const meta={main:[],top:[],bottom:[],fields:[],paper,fore,h:844,topH:0,bottomH:0,photoAt:0};let layer='main',y=0;
 const emit=(type,o)=>meta[layer].push({type,...o});
 const tr=t=>S.trad?[...String(t)].map(c=>D.hant[c]||c).join(''):String(t);
 function text(x,y,t,size=15,c=fore,font='a',weight=400,space=0,anchor='start',role=''){
  if(t!=null&&t!=='')emit('text',{x,y,t:tr(t),size,c,font,weight,space,anchor,role})
 }
 const center=(y,t,s=15,c=fore,f='a',b=400,sp=0,x=195)=>text(x,y,t,s,c,f,b,sp,'middle');
 const end=(y,t,s=14,c=fore,x=362,f='a',b=400,sp=0)=>text(x,y,t,s,c,f,b,sp,'end');
 const rect=(x,y,w,h,c,r=0)=>emit('rect',{x,y,w,h,c,r});
 const dot=(x,y,r,c=red,stroke='',sw=1)=>emit('dot',{x,y,r,c,stroke,sw});
 const line=(x,y,X,Y,c=hair,sw=1)=>emit('line',{x,y,X,Y,c,sw});
 const rule=(y,x=26,X=364,c=hair)=>line(x,y,X,y,c);
 const hit=(x,y,w,h,act,label)=>emit('hit',{x,y,w,h,act,label:tr(label||act)});
 const icon=(key,x,y,s=22,c=fore,fill=false)=>emit('icon',{key,x,y,s,c,fill});
 const tool=(key,x,y,act,label,s=22,c=fore,fill=false,w=42)=>{icon(key,x,y,s,c,fill);hit(x-w/2,y-22,w,44,act,label)};
 function pic(key,x,y,w,h,mode='fill',corner=0,align=.5){
   const im=D.images[key];if(!im||im.failed)return false;
   const [nw,nh]=[im.w,im.h];const right=mode==='front'&&nw/nh>1.27;
   const scale=(mode==='fit'||mode==='front'?Math.min:Math.max)(w/(right?nw/2:nw),h/nh);
   const iw=nw*scale,ih=nh*scale,ix=x+(w-iw)*(right?1:.5),iy=y+(h-ih)*align;
   emit('pic',{key,x,y,w,h,iw,ih,ix,iy,corner,right});return true
 }
 const multiline=(x,y,t,w,s,lh,c=fore,f='s',wt=400,max=1e5)=>{
  let arr=lines(t,w,s,max);for(const l of arr){text(x,y,l,s,c,f,wt);y+=lh}return y
 };
 const label=(x,y,t,c=muted)=>text(x,y,t,11,c,'b',500,1.7);
 function chapter(y,title,no='',onDark=false){
   const c=onDark?light:fore;dot(33,y-5,6.5,red);text(51,y,title,14,c,'a',500,1.3);
   if(no){const x=65+widthOf(title,14,1.3);line(x,y-11,x,y+1,onDark?'#70919a':muted,.75);label(x+14,y,no,onDark?'#cddbd9':muted)}
 }
 function brand(y,full=true,c=fore){
  if(full){icon('mark',34,y,24,c);text(56,y+5,'多伦多华人福音堂',14,c,'a',600,1.4)}else text(23,y+7,'溪水旁',22,c,'logo',700,2)
 }
 function header(t,items=[['menu','menu','目录']],back='back'){
   layer='top';meta.topH=70;rect(0,0,390,70,paper);
   if(back==='brand'){brand(36,false);hit(12,6,132,58,'home','返回首页')}else tool('left',34,36,back,'返回',25);
   if(t)center(42,t,15,fore,'a',600,1.7);
   items.forEach(([k,a,l],i)=>{const x=355-47*(items.length-i-1);if(k==='Aa'||k==='简'||k==='繁'){center(42,k,17,fore,k==='Aa'?'r':'s',600,0,x);hit(x-22,12,44,47,a,l)}else tool(k,x,36,a,l,k==='menu'?25:22,a.startsWith('fav:')&&S.fav.includes(S.id)?red:fore,a.startsWith('fav:')&&S.fav.includes(S.id))});
   layer='main';y=70
 }
 function action(y,t,act,primary=true,ic='right'){
  if(primary)rect(26,y,338,52,fore,4);else{rule(y);rule(y+52)}
  const c=primary?paper:fore;center(y+32,t,16,c,'a',500,1.3);if(ic)icon(ic,336,y+26,21,c);hit(26,y,338,52,act,t)
 }
 function section(y,t,right='',act='',sz=26){
  text(26,y,t,sz,fore,'s',700,1);if(right){end(y-2,right,13,muted,338);icon('right',355,y-7,17,muted);hit(255,y-32,122,45,act,right)}
 }
 function item(a,Y,i,mode='normal'){
   let key=a.firstImage&&imgKey(a.volume,a.firstImage),has=key&&D.images[key]&&!D.images[key].failed;
   let save=S.fav.includes(a.id),recorded=!!D.audio[a.id];
   const X=has?111:mode==='toc'?60:26,W=305;
   const L=lines(a.title,W-X+13,18,2),H=(L.length>1?116:96);
   rule(Y);if(has){pic(key,26,Y+14,70,H-28);hit(26,Y+8,72,H-16,'read:'+a.id,'阅读'+a.title)}
   else if(mode==='toc')text(26,Y+34,z(i+1),15,muted,'r');
   L.forEach((l,k)=>text(X,Y+33+24*k,l,18,fore,'s',600));
   const metaWidth=(recorded?278:326)-X;
   const byline=short(a.author||a.category,metaWidth-67,12);
   const compact=byline+'  ·  '+a.mins+' 分钟',long='第 '+a.volume+' 期  ·  '+compact;
   text(X,Y+H-26,mode!=='toc'&&widthOf(long,12)<=metaWidth?long:compact,12,muted);
   hit(X-4,Y+3,292-X,H-8,'read:'+a.id,a.title);
   if(recorded){tool(S.current===a.id&&S.playing?'pause':'play',300,Y+H-30,'play:'+a.id,'播放',22,fore,false,37)}
   tool('bookmark',350,Y+29,'fav:'+a.id,save?'移出收藏':'收藏',20,save?red:fore,save);
   if(recorded)tool('plus',350,Y+H-27,'collect:'+a.id,'加入歌单',21,S.liked.includes(a.id)?red:muted);
   return Y+H
 }
 function edition(e,x,y,w,h){
  const key=e.coverImage&&imgKey(e.id,e.coverImage);
  if(key&&D.images[key]&&!D.images[key].failed){rect(x,y,w,h,'#fff');pic(key,x,y,w,h,'front');return}
  const lightTile=e.id%3===0,C=lightTile?navy:ivory,B=lightTile?'#e3dbc6':e.id%2?navy:sea,k=w/160;
  rect(x,y,w,h,B);text(x+15*k,y+32*k,'溪水旁',17*k,C,'s',600,2*k);line(x+14*k,y+46*k,x+w-14*k,y+46*k,C,.7);
  dot(x+w-39*k,y+89*k,23*k,vermilion);
  text(x+12*k,y+138*k,String(e.id),88*k,C,'r',400,-3*k);
  const ttl=e.subtitle.split(' ')[0];text(x+14*k,y+h-21*k,short(ttl||'第 '+e.id+' 期',w-24*k,14*k),14*k,C,'s',600);
 }
 function absent(Y,title,sub,k='bookmark',act='home',more='回到本期'){
  icon(k,195,Y+68,36,muted);center(Y+134,title,25,fore,'s',600);center(Y+173,sub,14,muted);
  action(Y+220,more,act,false);return Y+310
 }
 function tabs(Y,opts,sel){
  let x=26;for(const [title,act] of opts){let w=widthOf(title,15)+20;
   if(act===sel)dot(x+4,Y-5,4);text(x+(act===sel?16:0),Y,title,15,act===sel?fore:muted,'a',act===sel?600:400);
   hit(x-5,Y-26,w+5,42,act,title);x+=w+12
  }
 }
 function footer(){
  if(['spread','player','login','register','menu'].includes(p))return;
  layer='bottom';
  const nav=!['reader','legal','privacy','settings'].includes(p),mini=S.showMini;
  const height=(nav?77:0)+(mini?61:0);meta.bottomH=height;
  let Y=844-height;
  if(mini){
   const col=themeDark?ivory:navy,fg=themeDark?navy:light;
   rect(0,Y,390,61,col);line(0,Y+1,390,Y+1,'#89a6b1',2);
   line(0,Y+1,390*S.elapsed/(S.duration||1),Y+1,red,3);hit(0,Y-5,390,15,'seek','调节播放进度');
   icon('eq',28,Y+31,21,fg);text(52,Y+28,short(current.title,148,15),15,fg,'s',600);
   text(52,Y+47,clock(S.elapsed)+'  /  '+clock(S.duration),11,fg,'b',400,.5,'start','time');
   hit(0,Y+11,50,48,'player','正在播放');hit(50,Y+11,147,48,'read:'+current.id,'读原文');
   tool('prev',219,Y+32,'prev','上一首',19,fg);
   tool(S.playing?'pause':'play',263,Y+32,'pause',S.playing?'暂停':'继续',25,fg);
   tool('next',307,Y+32,'next','下一首',19,fg);
   tool('list',353,Y+32,'queue','播放队列',21,fg);
   dot(366,Y+20,8,red);center(Y+23.5,S.queue.length,10,navy,'b',600,0,366);Y+=61
  }
  if(nav){
   rect(0,Y,390,77,paper);rule(Y,0,390);
   const links=[['home','本期','home'],['shelf','期刊','archive'],['player','聆听','listen'],['favorites','收藏','bookmark'],['profile','我的','user']];
   links.forEach(([a,l,k],i)=>{const x=41+77*i,on=p===a||(p==='issue'&&a==='shelf')||(p==='queue'&&a==='player')||(p==='places'&&a==='home');
    if(on)dot(x-6,Y+27,12,red);icon(k,x,Y+28,22,on?fore:muted);center(Y+58,l,12,on?fore:muted,'a',on?600:400,1,x);hit(x-37,Y+4,74,70,a,l)
   })
  }layer='main'
 }
 const nav=[['search','search','搜索'],['menu','menu','菜单']];
 const display=(v)=>v.subtitle?.split(' ')[0]||'第 '+v.id+' 期';
 if(p==='home'){
  header('',[['light','settings','阅读设置'],...nav],'brand');
  const mem=D.memories[S.news],itemNews=mem||['lyre','有声溪水旁'];
  pic(itemNews[0],0,78,390,192,'fill',72);hit(0,78,390,196,mem?'place:'+S.news:'player',itemNews[1]);
  text(27,301,itemNews[1],15,fore,'s',600,1);
  hit(20,278,214,35,mem?'place:'+S.news:'player',itemNews[1]);
  for(let i=0;i<4;i++){dot(267+i*29,295,S.news===i?5:3,S.news===i?red:muted);hit(253+i*29,275,28,43,'news:'+i,'第 '+(i+1)+' 张')}
  chapter(357,'本期主题','VOL. '+v.id);
  y=multiline(25,410,display(v),288,34,44,fore,'s',700,2);
  dot(339,395,23,red);tool('right',339,395,'issue:'+v.id,'本期目录',25,navy);
  let start=Math.min(Math.max(vs.indexOf(v)-2,0),Math.max(0,vs.length-5));
  vs.slice(start,start+5).forEach((e,i)=>{let x=42+i*53;if(v.id===e.id)line(x-13,y+7,x+13,y+7,red,2.5);center(y,e.id,18,v.id===e.id?fore:muted,'r',600,0,x);hit(x-23,y-25,46,43,'vol:'+e.id,'第 '+e.id+' 期')});
  end(y-1,'全部期刊',13,muted);hit(285,y-24,90,42,'shelf','全部期刊');y+=22;
  const rows=v.rows||[],picks=[...rows.filter(a=>a.firstImage&&!a.category.includes('封面')), ...rows.filter(a=>!a.firstImage)].slice(0,4);
  for(let a of picks)y=item(a,y);action(y+12,'阅读全期  ·  '+v.count+' 篇','issue:'+v.id,false);y+=134;
  const favs=list(S.fav),recs=recommend(vs.filter(e=>e.id!==v.id).slice(0,3).flatMap(e=>e.rows||[]),favs);
  if(recs.length){section(y,favs.length?'为你推荐':'热门往期','更多期刊','shelf');y+=24;for(let a of recs.slice(0,3))y=item(a,y);y+=58}
  section(y,'接着听','播放队列','queue');y+=28;
  if(S.queue.length){for(let a of list(S.queue).slice(0,2))y=item(a,y)}else{action(y,'收听欢迎辞','play:welcome',false,'play');y+=56}
  y+=52;section(y,'我的收藏','查看全部','favorites');y+=23;
  if(!favs.length){text(26,y+26,'点按书签，留下想再读的篇章。',15,muted);y+=60}
  for(let a of favs.slice(0,2))y=item(a,y);
  y+=65;section(y,'往期回顾','全部期刊','shelf');y+=24;
  vs.filter(e=>e.id!==v.id).slice(0,3).forEach((e,i)=>{let x=26+i*117;edition(e,x,y,104,138);hit(x,y,104,145,'issue:'+e.id,'第 '+e.id+' 期')});
  y+=198;center(y,'多伦多华人福音堂  ·  溪水旁编辑部',13,muted);y+=44;
  center(y,'法律声明',13,muted,'a',400,0,137);hit(85,y-27,100,44,'legal','法律声明');center(y,'隐私政策',13,muted,'a',400,0,253);hit(204,y-27,100,44,'privacy','隐私政策');y+=50
 }
 if(p==='shelf'){
  header('期刊',nav);
  const shelf=vs.filter(e=>!S.filter||e.coverImage);if(S.sort)shelf.reverse();
  section(129,S.filter?'原刊封面':'全部期刊','','',34);end(127,shelf.length+' 期',15,muted);
  tabs(180,[['全部','all'],['有原封面','originals']],S.filter?'originals':'all');
  end(180,S.sort?'最早':'最新',14,muted,330);tool('sort',352,174,'sort','切换排序',19,muted);hit(286,155,45,42,'sort','切换排序');rule(202);
  y=226;
  shelf.forEach((e,i)=>{let x=26+179*(i%2),Y=y+294*Math.floor(i/2);edition(e,x,Y,159,212);
   text(x,Y+242,short(display(e),159,17),17,fore,'s',600);text(x,Y+266,'第 '+e.id+' 期   ·   '+e.count+' 篇',12,muted);
   hit(x,Y,159,278,'issue:'+e.id,'第 '+e.id+' 期 '+display(e))
  });
  if(!shelf.length)y=absent(238,'还没有原刊封面','可以查看所有期刊。','archive','all','查看全部期刊');else y+=294*Math.ceil(shelf.length/2)
 }
 if(p==='issue'){
  header('第 '+v.id+' 期',[[S.trad?'简':'繁','trad','切换简繁'],['menu','menu','目录']]);
  edition(v,26,86,155,206);if(v.coverImage){hit(25,84,158,213,'spread','展开封面与封底');icon('expand',194,279,17,muted);hit(179,257,32,40,'spread','放大封面')}
  label(207,110,'VOL. '+v.id);
  const total=(v.rows||[]).reduce((n,a)=>n+a.mins,0);
  multiline(206,154,display(v),161,25,34,fore,'s',700,3);
  text(207,248,v.count+' 篇'+(total?'  ·  '+total+' 分钟':''),13,muted);
  if(v.coverImage){text(215,284,'查看原刊封面',13,muted);hit(210,259,154,40,'spread','查看原刊封面')}
  else {text(207,282,'本期主题',12,muted)}
  const tracks=(v.rows||[]).filter(a=>D.audio[a.id]);
  if(tracks.length)action(317,'播放全期  ·  '+tracks.length+' 篇有声','listenVol:'+v.id,true,'play');
  else if(v.rows?.length)action(317,'从第一篇读起','read:'+v.rows[0].id,true,'right');
  section(429,'本期目录',tracks.length?'有声文章':'','listenVol:'+v.id,24);y=452;
  for(let [i,a] of (v.rows||[]).entries())y=item(a,y,i,'toc');
  if(!v.rows?.length){
   if(S.loading){center(y+35,'正在取回目录…',15,muted);y+=70}
   else y=absent(y,'目录暂不可用','稍后可以重新加载本期。','home','retry','重新加载')
  }
  y+=30
 }
 if(p==='spread'){
  header('封面与封底',[['expand','zoom','放大或还原']]);
  chapter(133,'原刊','VOL. '+v.id,true);multiline(26,190,display(v),332,33,43,light,'s',700,2);
  const key=imgKey(v.id,v.coverImage);
  if(v.coverImage&&pic(key,8,248,374,290,'fit'))hit(0,235,390,323,'zoom','放大封面');
  else center(385,'本期暂无封面图',18,'#b6c9d2','s');
  center(599,'封底',14,'#c4d8da','a',400,0,122);center(599,'封面',14,'#c4d8da','a',400,0,268);line(166,594,223,594,'#72909b');
  if(v.coverSlug)action(680,'读封面故事','read:'+canonical(v.id+':'+v.coverSlug),true);
  center(789,'第 '+v.id+' 期  ·  '+v.count+' 篇',14,light);y=844
 }
 if(p==='reader'){
  const a=A[S.id];
  header('',[['Aa','settings','阅读设置'],[S.trad?'简':'繁','trad','切换简繁'],['bookmark','fav:'+S.id,'收藏'],['menu','menu','目录']]);
  if(!a?.content){
   if(S.loading){center(235,'文章载入中…',16,muted);y=350}
   else y=absent(155,'暂时无法阅读','请检查连接后重试。','home','retry','重新加载')
  }
  else{
   if(S.id==='welcome'){pic('church',0,73,390,214,'fill',76);y=300}
   else y=70;
   y+=39;chapter(y,short(a.category,174,14),'VOL. '+a.volume);
   y=multiline(26,y+54,a.title,338,30,41,fore,'s',700);y+=4;
   const audio=D.audio[a.id];text(27,y,short([a.author,a.mins+' 分钟'].filter(Boolean).join('  ·  '),194,14),14,muted);
   if(audio){dot(257,y-5,14,'none',fore,1);icon(S.playing&&S.current===a.id?'pause':'play',257,y-5,16);text(280,y,clock(audio.sec),13,fore,'b');hit(234,y-26,90,42,'play:'+a.id,'播放')}
   if(audio)tool('plus',350,y-5,'collect:'+a.id,'加入歌单',22,S.liked.includes(a.id)?red:fore);
   y+=28;rule(y);y+=29;
   const size=[15,17,19,21][S.size],lh=Math.round(size*1.92);let index=0;
   for(const body of a.content){
    const str=String(body).trim(),m=tag(str);
    if(!str){y+=10;continue}
    if(m){
     const key=imgKey(a.volume,m[1]),im=D.images[key];
     const H=im&&!im.failed?Math.round(338*im.h/im.w):76;
     if(!index)meta.photoAt=y;
     if(pic(key,26,y,338,H,'fit'))hit(26,y,338,H,'image:'+key,'查看原图');
     else{rect(26,y,338,H,hair);center(y+42,im?.failed?'图片暂不可用，点此重试':'载入图片…',13,muted);hit(26,y,338,H,'retryimg:'+key,'重试图片')}
     y+=H+20;if(m[2]){y=multiline(26,y,m[2],334,13,22,muted,'a');y+=8}index++;continue
    }
    const note=/^——/.test(str),heading=/^[一二三四五六七八九十]+[．、.]/.test(str)&&str.length<40;
    const s=note?14:heading?size+2:size;const step=note?25:lh;
    y=multiline(26,y+s,str,332,s,step,note?muted:fore,note?'a':'s',heading?700:400)-s+17;
    for(const ref of citations(str,D)){
     icon('bible',37,y+12,17,fore);text(56,y+17,ref.label,15,fore,'a',500);icon('right',344,y+12,17,fore);
     hit(26,y-7,338,41,ref.action,'阅读'+ref.label);y+=43
    }
   }
   y+=18;rule(y);y+=54;center(y,'溪水旁',20,fore,'s',600,3);y+=30;
   const rows=vs.find(e=>e.id===a.volume)?.rows||[],i=rows.findIndex(r=>r.id===a.id);
   const next=i>=0&&rows[i+1];action(y,next?'下一篇  ·  '+short(next.title,186,16):'返回本期目录',next?'read:'+next.id:'issue:'+a.volume,false);y+=110
  }
 }
 if(p==='search'){
  header('全文搜索',[['close','back','关闭']]);
  icon('search',39,115,22);meta.fields.push({id:'q',x:63,y:89,w:251,h:49,val:S.query,placeholder:'标题、作者或内文',type:'search'});
  if(S.query)tool('close',347,114,'clear','清除',22);rule(143,26,364,fore);y=205;
  const q=S.query.trim().toLowerCase();
  if(!q){chapter(199,'常用关键词');y=237;
   for(let token of ['祷告','见证','陈力','宣教','恩典']){text(27,y+29,token,20,fore,'s',600);icon('right',351,y+22,20,muted);hit(26,y,338,57,'query:'+token,token);y+=58;rule(y)}
   pic('church',0,610,390,180,'fill',54);y=800
  }else{
   const results=S.online?(S.results||[]):vs.flatMap(e=>e.rows||[]).filter(a=>[a.title,a.category,a.author,...(a.content||[])].some(s=>String(s).toLowerCase().includes(q)));
   const count=S.online?(S.total||0):results.length;
   chapter(194,S.loading?'正在查找':'找到 '+count+' 篇文章');y=222;
   if(!results.length&&!S.loading)y=absent(y,'没有找到文章','试试其他名字或更短的关键词。','search','clear','重新搜索');
   else for(let a of results.slice(0,S.limit))y=item(a,y);
   if(count>S.limit){action(y+15,'加载更多','more',false,'down');y+=94}y+=15
  }
 }
 if(p==='favorites'){
  header('',nav);section(131,'我的收藏','','',34);end(128,S.fav.length+' 篇',15,muted);
  const favs=list(S.fav);y=173;
  if(!favs.length){pic('church',0,179,390,194,'fill',70);y=absent(380,'把喜欢的文章留在这里','点按文章旁的书签，就能再找到它。')}
  else{
   const main=favs[0],key=main.firstImage&&imgKey(main.volume,main.firstImage);
   if(key&&pic(key,26,y,338,186,'fill',43,.38)){
    hit(26,y,338,195,'read:'+main.id,main.title);y+=223;chapter(y,main.category,'VOL. '+main.volume);
    text(26,y+47,short(main.title,275,25),25,fore,'s',700);tool('bookmark',349,y+38,'fav:'+main.id,'移出收藏',23,red,true);
    hit(22,y-19,295,87,'read:'+main.id,main.title);y+=79;favs.shift()
   }
   for(let a of favs)y=item(a,y);y+=28
  }
 }
 if(p==='player'){
  rect(0,0,390,844,'#0a2f43');pic('lyre',0,48,390,390);
  tool('left',35,33,'back','返回',24,light);center(38,'有声溪水旁',15,light,'a',500,2);tool('menu',354,33,'menu','菜单',23,light);
  chapter(474,current.category,'VOL. '+current.volume,true);
  multiline(26,519,current.title,337,29,36,light,'s',600,2);
  text(28,580,short(current.author||'溪水旁编辑部',265,15),15,'#cfddde','a',400,1);
  tool('bookmark',349,573,'fav:'+current.id,'收藏',22,S.fav.includes(current.id)?red:light,S.fav.includes(current.id));
  line(29,627,361,627,'#71909c',2);const dx=29+332*S.elapsed/(S.duration||1);line(29,627,dx,627,red,3);dot(dx,627,5,red);hit(22,604,346,42,'seek','播放进度');
  text(29,654,clock(S.elapsed),12,'#c9dade','b',400,1);end(654,clock(S.duration),12,'#c9dade',361,'b',400,1);
  center(719,S.rate+'×',18,light,'b',400,0,44);hit(17,684,55,56,'speed','调整倍速');
  tool('prev',112,713,'prev','上一首',25,light);dot(195,713,33);tool(S.playing?'pause':'play',195,713,'pause',S.playing?'暂停':'播放',30,navy,false,66);
  tool('next',278,713,'next','下一首',25,light);tool('list',346,713,'queue','播放队列',25,light);
  icon('home',160,797,20,light);text(182,802,'读原文',15,light,'a',500,1.5);hit(117,770,156,56,'read:'+current.id,'读原文');y=844
 }
 if(p==='queue'){
  header('播放队列',[['menu','menu','目录']]);section(135,'接着听','','',33);end(132,S.queue.length+' 篇',15,muted);
  y=177;
  if(!S.queue.length)y=absent(y,'队列还是空的','把想听的篇章加入队列。','listen','play:welcome','听欢迎辞');
  else{
   const tracks=list(S.queue);
   tracks.forEach((a,i)=>{
    const on=a.id===current.id;rule(y);if(on)icon('eq',37,y+31,21,red);else text(27,y+37,z(i+1),16,muted,'r');
    text(64,y+37,short(a.title,247,19),19,fore,'s',600);hit(55,y+5,257,53,'read:'+a.id,a.title);
    text(64,y+67,D.audio[a.id]?clock(D.audio[a.id].sec)+'   ·   '+short(a.author||a.category,154,14):'暂无音频  ·  阅读原文',13,muted);
    tool('close',349,y+29,'remove:'+a.id,'移出队列',21,muted);
    if(D.audio[a.id]){dot(344,y+78,17,on?red:'none',on?'':muted);tool(on&&S.playing?'pause':'play',344,y+78,'play:'+a.id,'播放',17,on?navy:fore)}
    if(i)tool('up',75,y+103,'up:'+a.id,'上移',17,muted);
    if(i<tracks.length-1)tool('down',122,y+103,'down:'+a.id,'下移',17,muted);y+=134
   });rule(y);
   y+=48;section(y,'有声文章','本期目录','issue:'+v.id,23);y+=23;
   let candidates=Object.keys(D.audio).filter(id=>!S.queue.includes(id)&&A[id]);
   for(let a of list(candidates))y=item(a,y);
   if(!candidates.length){text(27,y+24,'可听篇章已在队列中。',15,muted);y+=56}
   action(y+12,'打开播放器','player',false,'listen');y+=88
  }
 }
 if(p==='places'){
  header('教会掠影',[['menu','menu','目录']]);
  const [key,title,sub,body,anchor]=D.memories[S.place];pic(key,0,75,390,241,'fill',76);
  chapter(369,['教会沿革','多伦多堂','士嘉堡堂'][S.place],z(S.place+1)+' / 03');
  text(25,429,title,30,fore,'s',700,1);text(28,467,sub,15,muted,'b',400,.45);
  if(S.place)tool('pin',349,459,'map:'+S.place,'地图',22,muted);
  y=multiline(27,521,body,336,17,31,fore,'s')+21;
  rule(y);y+=41;text(28,y,anchor,15,fore,'a',500);icon('right',192,y-6,19);hit(26,y-34,202,52,'web:'+S.place,'打开教会网页');
  tool('left',287,y-6,'place:'+((S.place+2)%3),'上一张');tool('right',348,y-6,'place:'+((S.place+1)%3),'下一张');y+=52
 }


 if(p==='profile'){
  const u=S.user;header('我的',[['light','settings','阅读设置'],['menu','menu','目录']]);
  pic('bus',0,77,390,180,'fill',59);dot(64,263,39,paper);dot(64,263,32,red);
  if(u)center(274,[...u.name][0],28,navy,'s',700,0,64);else icon('user',64,261,28,navy);
  text(26,348,u?short(u.name,303,28):'访客读者',28,fore,'s',700);
  text(27,382,u?short(u.provider+'  ·  '+u.email,325,14):'登录后体验个人书架',14,muted);
  if(!u){icon('right',344,341,25);hit(22,308,350,92,'login','登录')}
  rule(416);for(let [i,n] of [S.fav.length,S.queue.length].entries()){
   const x=27+176*i;text(x,469,n,32,fore,'r',600);text(x+65,465,i?'播放队列':'我的收藏',15);hit(x,420,160,72,i?'queue':'favorites',i?'播放队列':'我的收藏')
  }
  rule(495);text(27,538,'简繁切换',16);end(538,S.trad?'繁体中文':'简体中文',14,muted);hit(24,500,342,55,'trad','简繁切换');rule(563);
  section(623,'最近收藏','全部收藏','favorites',23);y=646;
  if(!S.fav.length){text(27,y+27,'收藏的文章会出现在这里。',15,muted);y+=65}
  for(let a of list(S.fav).slice(0,6))y=item(a,y);y+=28;
  for(const [l,k] of [['读经笔记','notebook'],['我的歌单','lists'],['阅读设置','settings'],['法律声明','legal'],['隐私政策','privacy'],u?['退出登录','logout']:['登录或注册','login']]){
   action(y,l,k,false);y+=60
  }y+=48
 }
 if(p==='settings'){
  header('阅读设置',[['done','back','完成']]);
  chapter(119,'预览','PSALM 1');const fs=[15,17,19,21][S.size];
  multiline(27,174,'他要像一棵树栽在溪水旁，按时候结果子，叶子也不枯干。',332,fs,fs*1.86,fore,'s');
  rule(277);text(27,320,'正文字号',16);end(320,fs+' pt',15,muted);
  for(let i=0;i<4;i++){const x=62+88*i;if(S.size===i)dot(x,376,25,red);center(384,'字',15+2*i,i===S.size?navy:fore,'s',600,0,x);hit(x-37,345,74,62,'size:'+i,'字号 '+(i*2+15))}
  rule(431);text(27,473,'显示语言',16);end(473,S.trad?'繁体中文':'简体中文',15,muted,327);icon('right',351,467,20,muted);hit(25,439,340,59,'trad','切换简繁');rule(504);
  text(27,551,'阅读主题',16);end(551,themes[S.theme][0],14,muted);
  themes.forEach(([t,b,c],i)=>{let x=63+87*(i%4),yy=609+105*Math.floor(i/4);
   dot(x,yy,24,b,S.theme===i?red:muted,S.theme===i?3:.65);center(yy+7,'溪',19,c,'s',600,0,x);center(yy+51,t,13,fore,'a',400,0,x);hit(x-38,yy-34,76,94,'theme:'+i,t)
  });y=801
 }
 if(p==='legal'||p==='privacy'){
  let isL=p==='legal';header('溪水旁',[['menu','menu','目录']]);
  chapter(126,isL?'出版说明':'隐私政策',isL?'PUBLICATION':'PRIVACY');
  section(193,isL?(S.lang?'Legal Notice':'法律声明'):'Privacy Policy','','',34);
  if(isL){
   tabs(254,[['中文','cn'],['English','en']],S.lang?'en':'cn');rule(280);y=324;
   for(const t of D.legal[+S.lang])y=multiline(27,y,t,327,17,S.lang?28:32,fore,S.lang?'r':'s')+22
  }else{
   rule(231);y=287;
   D.privacy.forEach((t,i)=>{text(27,y,z(i+1),15,muted,'r');y=multiline(62,y,t.title,300,21,28,fore,'r',600)+14;
    for(let b of t.body.split('\n'))if(b)y=multiline(27,y,b,328,17,27,fore,'r')+14;
    y+=34
   })
  }action(y+7,'返回顶部','top',false,'up');y+=113
 }
 if(p==='menu'){
  brand(42);tool('close',349,42,'back','收起菜单',25);
  y=110;const links=[['阅读本期','home'],['期刊总览','shelf'],['全文搜索','search'],['有声溪水旁','player'],['播放队列','queue'],['我的收藏','favorites'],['教会掠影','places'],['阅读设置','settings'],[S.user?'个人中心':'登录与注册',S.user?'profile':'login']];
  for(const [i,[name,act]] of links.entries()){
   rule(y);text(28,y+36,z(i+1),14,muted,'r');text(69,y+38,name,21,fore,'s',600,1.5);icon('right',353,y+30,19);hit(24,y,342,57,act,name);y+=58
  }rule(y);y+=45;
  text(28,y,'法律声明',14,muted);end(y,'隐私政策',14,muted);hit(23,y-31,120,47,'legal','法律声明');hit(247,y-31,120,47,'privacy','隐私政策');
  y+=51;center(y,S.online?'已连接本机 GraphQL  ·  返回离线版':'离线预览  ·  连接本机 GraphQL',13,muted);hit(27,y-28,336,47,'connect','切换数据源');y+=48
 }
 footer();meta.h=Math.max(844-meta.bottomH,y);return meta
}
function escapeXML(t){return String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c])}
let serial=0;
function renderPart(el,D,interact=true){
 const {type,x,y,X,Y,w,h,c,r,s,t,size,font,weight,space,anchor,role,sw,key,corner}=el;
 const fill=' fill="'+c+'"',xy=' x="'+x+'" y="'+y+'"',wh=' width="'+w+'" height="'+h+'"';
 if(type==='rect')return '<rect'+xy+wh+fill+' rx="'+r+'"/>';
 if(type==='dot')return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'"'+fill+(el.stroke?' stroke="'+el.stroke+'" stroke-width="'+sw+'"':'')+'/>';
 if(type==='line')return '<line x1="'+x+'" y1="'+y+'" x2="'+X+'" y2="'+Y+'" stroke="'+c+'" stroke-width="'+sw+'"/>';
 if(type==='text')return '<text'+xy+fill+' font-size="'+size+'" font-family="'+({logo:'STKaiti, Kaiti SC, KaiTi, 楷体, serif',s:'Songti SC, STSong, SimSun, serif',r:'Baskerville, Georgia, serif',a:'PingFang SC, Microsoft YaHei, sans-serif',b:'Helvetica Neue, Arial, sans-serif'})[font]+'" text-anchor="'+anchor+'" font-weight="'+weight+'" letter-spacing="'+space+'">'+escapeXML(t)+'</text>';
 if(type==='icon')return '<g transform="translate('+(x-s/2)+' '+(y-s/2)+') scale('+s/24+')" color="'+c+'" fill="'+(el.fill?c:'none')+'" stroke="'+c+'" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(D.paths[key]||addIcons[key]||'')+'</g>';
 if(type==='pic'){
  const clip='clip'+(++serial),radius=corner||0;
  const shape=radius?'<path d="M'+x+' '+y+'h'+w+'v'+h+'h-'+(w-radius)+'q-'+radius+' 0 -'+radius+' -'+radius+'Z"/>':'<rect'+xy+wh+'/>';
  return '<clipPath id="'+clip+'">'+shape+'</clipPath><g clip-path="url(#'+clip+')"><image x="'+el.ix+'" y="'+el.iy+'" width="'+el.iw+'" height="'+el.ih+'" preserveAspectRatio="none" '+(interact&&D.deferImages?'data-pic="'+escapeXML(key)+'"':'xlink:href="'+escapeXML(D.images[key].url)+'"')+'/></g>'
 }
 if(type==='hit'&&interact)return '<rect'+xy+wh+' class="hit" fill="transparent" tabindex="0" role="button" data-action="'+escapeXML(el.act)+'" aria-label="'+escapeXML(el.label)+'"></rect>';
 return ''
}
function makeDB(pack){
 const {issues,welcomeDoc:w,...db}=pack;db.audio={...pack.audio};
 db.volumes=makeShelf(issues);db.articles=Object.fromEntries(db.volumes.flatMap(v=>v.rows.map(a=>[a.id,a])));
 db.articles.welcome={id:'welcome',title:w.title,author:w.author,category:w.topic,volume:w.vol,content:w.body,mins:1};
 return injectMedia(db)
}
