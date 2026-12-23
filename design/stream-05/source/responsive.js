// All breakpoints share one scene model and one interaction layer.
const navLinks=stationTabs;
function compose(S,D,W,H){
 const p=S.page,web=W>=1024,pad=W>=768&&!web,phone=W<768,narrow=W<370;
 const account=p==='login'||p==='register'
 const special=account||['atlas','history','home','listen','player','study','meet','notebook','weather','shelf','menu','queue','profile'].includes(p)||(!phone&&p==='issue');
 const dim=p==='player'||p==='listen'||p==='queue',theme=themes[dim?1:S.theme],sun=sky(S);
 let [,paper,ink,sub,hair,red]=theme;
 if(!dim&&S.theme===0)paper=({'清晨':'#faebd8','白昼':'#faf0e1','傍晚':'#fae4cc','夜晚':'#f4e9dc'})[sun.phase];
 if(dim){paper='#0c2f42';hair='#345367';sub='#b1c9cf';red=vermilion}
 const night=dim||S.theme===1,rail=web&&!S.immersive?Math.min(230,Math.floor(W*.17)):0,margin=phone?22:web?38:32,area=W-rail;
 const topH=S.immersive?0:phone?64:pad?84:89,mini=!S.immersive&&S.showMini&&!S.miniFolded&&!(p==='listen'&&S.audioTab!==2&&(S.playing||S.recent.includes(S.current))&&!S.podFilter&&((S.audioTab===1&&D.articles[S.current]?.kind==='sermon')||(S.audioTab===0&&!D.articles[S.current]?.kind)||(S.audioTab===4&&S.current===chapterId(S.book,S.chapter,S.voice))||S.audioTab===3))&&!['player','menu','login','register'].includes(p),footH=S.immersive?0:(mini?(phone?59:84):0)+(phone&&!['player','menu'].includes(p)?68:0);
 const mainW=area-2*margin,rightW=web?Math.min(372,Math.max(282,mainW*.315)):pad?Math.round(mainW*.415):mainW;
 const gap=phone?0:web?40:33,mainLeft=phone?mainW:mainW-gap-rightW,sideX=margin+mainLeft+gap;
 const M={W,H,rail,topH,footH,area,paper,ink,sub,red,night,main:[],head:[],foot:[],sidebar:[],fields:[],sun,photoAt:0};
 let part='main',end=0;
 const put=(type,m)=>M[part].push({type,...m});
 const rect=(x,y,w,h,c,r=0)=>put('rect',{x,y,w,h,c,r});
 const circle=(x,y,r,c=red,stroke='',sw=1)=>put('dot',{x,y,r,c,stroke,sw});
 const line=(x,y,X,Y,c=hair,sw=1)=>put('line',{x,y,X,Y,c,sw});
 const rule=(x,y,w,c=hair)=>line(x,y,x+w,y,c);
 const tr=t=>S.trad?[...String(t)].map(c=>D.hant[c]||c).join(''):String(t);
 function txt(x,y,t,size=15,c=ink,font='a',weight=400,space=0,anchor='start',raw=false){
  if(t!==''&&t!=null)put('text',{x,y,t:raw?String(t):tr(t),size,c,font,weight,space,anchor})
 }
 const mid=(x,y,t,s=15,c=ink,f='a',wt=400,sp=0)=>txt(x,y,t,s,c,f,wt,sp,'middle');
 const tail=(x,y,t,s=14,c=sub,f='a',wt=400)=>txt(x,y,t,s,c,f,wt,0,'end');
 const h1=(x,y,t,s=30,c=ink)=>txt(x,y,t,s,c,'s',700,1.1);
 const cap=(x,y,t,c=sub)=>txt(x,y,t,11,c,'b',500,1.8);
 function paragraph(x,y,t,w,s=16,lh=30,c=ink,f='s',limit=1e4,raw=false,wt=400){
  for(let l of lines(t,w-6,s,limit)){txt(x,y,l,s,c,f,wt,0,'start',raw);y+=lh}return y
 }
 const hit=(x,y,w,h,act,label='')=>put('hit',{x,y,w,h,act,label:tr(label||act)});
 const ic=(key,x,y,s=22,c=ink,fill=false)=>put('icon',{key,x,y,s,c,fill});
 const tool=(k,x,y,a,l,s=22,c=ink,f=false,target=42)=>{ic(k,x,y,s,c,f);hit(x-target/2,y-target/2,target,target,a,l)};
 function shadow(x,y,w,h,r=0){if(S.prefersStill)return;put('shade',{x:x+sun.x*.55,y:y+sun.y*.63,w,h,r,night})}
 function art(key,x,y,w,h,r=0,mode='fill',align=.5){
  const im=D.images[key];if(!im||im.failed)return false;
  const back=mode==='front'&&im.w/im.h>1.27,scale=mode==='fill'?Math.max(w/im.w,h/im.h):Math.min(w/(im.w/(back?2:1)),h/im.h);
  let iw=im.w*scale,ih=im.h*scale;
  put('pic',{key,x,y,w,h,ix:x+(w-iw)*(back?1:.5),iy:y+(h-ih)*align,iw,ih,corner:r,right:back});return true
 }
 function action(x,y,w,t,a,kind=true,k='right'){
  if(kind)rect(x,y,w,49,night?red:ink,4);else{rule(x,y,w);rule(x,y+49,w)}
  let c=kind?night?navy:light:ink;mid(x+w/2-(k?5:0),y+30,t,15,c,'a',500,.5);if(k)ic(k,x+w-23,y+24,17,c);hit(x,y,w,49,a,t)
 }
 function marker(x,y,t,c=ink){circle(x+5,y-5,5,red);txt(x+20,y,t,13,c,'a',500,1.2)}
 function jump(x,y,t,act,col=sub){tail(x-24,y,t,13,col);ic('right',x-8,y-5,17,col);let w=widthOf(t,13)+38;hit(x-w,y-26,w+6,43,act,t)}
 function switcher(x,y,items,active,sz=15,g=24){
  items.forEach(([t,a],i)=>{let w=widthOf(t,sz)+4;txt(x,y,t,sz,i===active?ink:sub,'a',i===active?600:400);
   if(i===active)line(x,y+12,x+w-4,y+12,red,2.8);hit(x-g/2+2,y-24,w+g-4,43,a,t);x+=w+g})
 }
 function field(id,x,y,w,h,val,placeholder,type='text',options=null){M.fields.push({id,x,y,w,h,val,placeholder,type,options})}
 const row=S.current,track=D.articles[row]||D.articles.welcome,v=D.volumes.find(e=>e.id===S.vol)||D.volumes[0];
 const audioArt=a=>a?.art?a.art:a?.id==='welcome'?'lyre':a?.firstImage&&D.images[imgKey(a.volume,a.firstImage)]?imgKey(a.volume,a.firstImage):'bible';
 const currentArt=audioArt(track);
 const selected=({atlas:'study',history:'study',player:'listen',queue:'listen',issue:'shelf',spread:'shelf',meet:'home',notebook:'profile',favorites:'profile',login:'profile',register:'profile',settings:'profile',reader:'home'})[p]||p;
 const data=D.magIds.map(id=>D.articles[id]).filter(Boolean);
 const atmosphere=(x,y,w,h,diagram=false)=>put('sky',{x,y,w,h,diagram,phase:sun.phase,progress:sun.progress,weather:S.weather,still:S.prefersStill||S.systemStill})
 const weatherIcon=({snow:'snow',cloud:'cloud',storm:'cloud',rain:'cloud',wind:'wind'})[S.weather]||(sun.phase==='夜晚'?'dark':'light');
 const weatherText=S.degrees!=null?Math.round(S.degrees)+'°  '+weatherLabel[S.weather]:S.mode==='demo'?(S.placeName==='天光预览'?sun.phase:weatherLabel[S.weather])+' · 预览':sun.phase;
 const folded=S.showMini&&S.miniFolded&&!['menu','login','register','player'].includes(p)
 function restoreMini(x,y,width=44,height=44){
  circle(x,y,15,red)
  ic(S.playing?'eq':'play',x,y,18,navy)
  hit(x-width/2,y-height/2,width,height,'restoreMini','展开迷你播放器 · '+track.title)
 }
 function brand(x,y,sz=25){txt(x,y,'溪水旁',sz,night?'#f5f3ec':'#1a2438','logo',700,2);hit(x-4,y-34,100,44,'brand','溪水旁，单击首页，双击全屏')}
 if(rail){
  part='sidebar';rect(0,0,rail,H,paper);line(rail-1,23,rail-1,H-footH-18);
  brand(25,55,27);txt(28,82,'BY THE STREAM',10,sub,'b',500,2);
  const spacing=Math.min(58,Math.max(40,(H-footH-290)/7));let y=147;
  navLinks.forEach(([a,t,k],i)=>{
   if(i===4){rule(27,y-16,rail-56);y+=23}
   const on=a===selected;
   if(on)rect(15,y-16,3,22,red,1.5);ic(k,38,y-5,21,on?ink:sub);txt(70,y,t,16,on?ink:sub,'a',on?600:400,1.5);hit(15,y-29,folded&&a==='listen'?rail-77:rail-36,46,a,t);if(folded&&a==='listen')restoreMini(rail-34,y-5);y+=spacing
  });
  if(p==='home'&&y+127<H-footH){art('church',20,H-footH-159,rail-41,87,27);txt(26,H-footH-43,'多伦多华人福音堂',13,sub,'s',600,.7);hit(18,H-footH-162,rail-36,144,'places','教会掠影')}
 }
 part='head';rect(0,0,area,topH,paper);
 const center=topH/2,fromLink=p==='study'&&S.returnFromBible;
 if(phone){
  if(fromLink||account||['atlas','history','meet','queue','notebook','weather','menu','player'].includes(p))tool('left',30,center,'back','返回',24);
  else brand(margin-2,center+9,24);
  if(p==='player'){mid(area/2,center+6,'正在播放',15,ink,'a',500,2);tool('list',area-30,center,'queue','队列')}
  else{
   if(fromLink){const t=bookRef(S.book,S.chapter);mid(area/2-9,center+6,t,Math.min(17,Math.floor((W-217)/widthOf(t))),ink,'s',600);hit(60,7,W-167,50,'pick','选择经文')}
   else if(account)mid(area/2,center+6,'读者账号',16,ink,'a',500,1);
   else if(['atlas','history','weather','meet','queue','notebook','menu'].includes(p))mid(area/2,center+6,({atlas:'圣经地图',history:'圣经时间线',menu:'更多',weather:'环境设置',queue:'播放队列',meet:'聚会安排',notebook:'我的笔记'})[p],16,ink,'a',500,1);
   else if(p==='home'){ic(weatherIcon,area-179,center,20);if(S.degrees!=null)txt(area-161,center-4,short(S.placeName,61,11),11,sub);txt(area-161,center+(S.degrees==null?5:12),short(weatherText,63,12),12,sub);hit(area-195,6,96,53,'weather','天光与天气')}
   if(['home','shelf'].includes(p))tool('search',area-76,center,'search','搜索');tool(p==='menu'?'close':'menu',area-30,center,p==='menu'?'back':'menu','菜单',24)
  }
 }else{
  if(web){
   if(p!=='home')tool('left',margin+10,center,'back','返回',21);
   const x=p==='home'?margin:margin+43;
   txt(x,center+6,({login:'读者账号',register:'读者账号',atlas:'圣经地图',history:'圣经时间线',home:'多伦多华人福音堂',issue:'第 '+v.id+' 期',profile:'我的',listen:'聆听',study:'圣经',queue:'播放队列',meet:'聚会安排',shelf:'期刊总览',player:'正在播放',notebook:'我的笔记',weather:'天光与天气'})[p]||'溪水旁',17,ink,'s',600,1.5);
   if(p==='home')cap(x+184,center+5,S.today.replaceAll('-','  /  '));
  }else{
   if(fromLink||account||['atlas','history','menu','meet','notebook','queue','weather','player'].includes(p)){tool('left',margin+10,center,'back','返回',22);txt(margin+38,center+6,'返回',16);hit(margin+29,center-20,52,40,'back','返回')}
   else brand(margin-4,center+9,25);
   stationTabs.forEach(([a,l],i)=>{const x=195+i*Math.min(80,(area-456-(folded?44:0))/4)+(folded&&i>2?44:0);if(selected===a)rect(x-11,center+17,22,3,red,1.5);
    mid(x,center+6,l,16,selected===a?ink:sub,'a',selected===a?600:400);hit(x-28,center-25,56,50,a,l);if(folded&&a==='listen')restoreMini(x+50,center)})
  }
  const X=area-margin;
  if(p==='home'){
  ic(weatherIcon,X-171,center,22);txt(X-151,center+5,weatherText,14,sub);
  if(web)tail(X-195,center+5,short(S.placeName,126,13),13,sub);
  hit(X-194,center-22,108,45,'weather','天气与光影')}
  if(['home','shelf'].includes(p))tool('search',X-62,center,'search','搜索',23);tool('menu',X-9,center,'menu','菜单',24)
 }
 function musicButton(x,y,r,id=row){circle(x,y,r,red);ic(S.playing&&id===row?'pause':'play',x,y,Math.max(18,r*.98),navy);let n=Math.max(42,r*2);hit(x-n/2,y-n/2,n,n,'play:'+id,S.playing&&id===row?'暂停':'播放')}
 function voiceSwitch(right,y,voice,scope){
  ic('listen',right-133,y-5,17,sub)
  for(const [lang,label,x,width] of [['zh','国语',right-113,48],['en','English',right-63,63]]){
   const selected=voice===lang
   mid(x+width/2,y,label,14,selected?ink:sub,'a',selected?600:400)
   if(selected)line(x+9,y+9,x+width-9,y+9,red,2.5)
   hit(x,y-26,width,43,'voice:'+scope+':'+lang,lang==='en'?'英文朗读 · World English Bible':'国语朗读 · 和合本')
  }
 }
 function progress(x,y,w,full=false){
  const t=Math.min(1,S.elapsed/Math.max(1,S.duration));
  line(x,y,x+w,y,'#5e8191',2);line(x,y,x+w*t,y,red,3);circle(x+w*t,y,full?5:3,red);hit(x,y-(full?19:10),w,full?38:20,'seek','定位播放进度');
  if(full){txt(x,y+23,clock(S.elapsed),12,sub,'b');tail(x+w,y+23,(S.duration?clock(S.duration):'--:--'),12,sub,'b')}
 }

 part='foot';
 if(mini){
  const bg=night?'#072436':navy,fg=light,mut='#bccfd3';
  rect(0,0,W,phone?59:84,bg);
  if(phone){
   progress(0,1,W);
   art(currentArt,13,11,39,39,7);txt(62,27,short(track.title,W-248,15),15,fg,'s',600);
   txt(62,45,clock(S.elapsed)+'  /  '+(S.duration?clock(S.duration):'--:--'),11,mut,'b',400,.45);
   hit(0,10,W-179,48,'player','展开播放');tool(S.playing?'pause':'play',W-157,33,'pause','播放或暂停',22,fg);addButton(row,W-113,33,fg);tool('list',W-69,33,'queue','播放队列',21,fg);tool('chevron',W-25,33,'foldMini','收起迷你播放器',21,fg)
  }else{
   art(currentArt,23,12,60,60,10);txt(100,37,short(track.title,W*.274-116,pad?15:17),pad?15:17,fg,'s',600);
   txt(100,61,short(track.author||'溪水旁编辑部',W*.26-106,13),13,mut);
   hit(0,6,W*.26,75,'player','展开播放');addButton(track.id,W*.274,41,fg);
   const cx=W*.51;tool('shuffle',cx-109,30,'shuffle','随机',18,S.shuffle?red:mut);tool('prev',cx-56,30,'prev','上一首',20,fg);musicButton(cx,30,19);tool('next',cx+56,30,'next','下一首',20,fg);tool('repeat',cx+109,30,'repeat','循环模式',18,S.repeat?red:mut);
   const pw=W*.294;progress(cx-pw/2,65,pw);tail(cx-pw/2-11,69,clock(S.elapsed),11,mut,'b');txt(cx+pw/2+11,69,(S.duration?clock(S.duration):'--:--'),11,mut,'b');
   mid(W-162,47,S.rate+'×',15,fg,'b');hit(W-185,17,46,48,'speed','播放速度');tool('list',W-115,42,'queue','队列',22,fg);tool('expand',W-71,42,'player','展开播放器',20,fg);tool('chevron',W-27,42,'foldMini','收起迷你播放器',23,fg)
  }
 }
 if(footH&&phone){
  let Y=footH-68;rect(0,Y,W,68,paper);if(!mini)rule(0,Y,W);
  stationTabs.forEach(([a,t,k],i)=>{let x=W/5*(i+.5),on=a===selected;if(on)rect(x-13,Y,26,3,red,1.5);const compact=folded&&a==='listen'
   if(compact)restoreMini(x,Y+21,W/5,40);else ic(k,x,Y+25,22,on?ink:sub)
   mid(x,Y+(compact?55:51),t,12,on?ink:sub,'a',on?600:400,.8)
   hit(x-W/10,Y+(compact?41:0),W/5,compact?27:66,a,t)})
 }
 part='main';
 const posterRatio=key=>{
  const image=D.images[key]
  return image?.w>0&&image.h>0?image.w/image.h:2
 }
 function bulletin(x,y,w){
  // The tallest original sets the row height. Wider pictures leave more room for the caption.
  const slide=D.feed[S.news],ratios=D.feed.map(item=>posterRatio(item.art)),caption=phone?78:88
  const tallest=w/Math.min(...ratios),available=H-topH-footH-y
  const beside=w>=500&&available<tallest+caption
  const height=beside?Math.max(104,Math.min(available,(w-230)/Math.max(...ratios))):tallest+caption
  const ratio=ratios[S.news],h=beside?height:w/ratio,iw=beside?h*ratio:w
  const base=y+h,compact=phone||beside,step=compact?23:30,edge=x+w-(compact?24:29)
  const px=x+(beside?iw:0)+(compact?22:26)
  const cy=beside?base-22:base+(height-h-caption)/2+(phone?24:28)
  const titleY=beside?y+height/2-20:cy+(phone?7:8),infoY=titleY+(compact?26:28)
  M.hero={x,y,w,h,iw,height,start:M.main.length}
  rect(x,y,w,height,night?'#09273a':navy)
  art(slide.art,x,y,iw,h,0,'fit')
  atmosphere(x,y,iw,h)
  txt(px,titleY,slide.title,compact?21:25,light,'s',600,.8)
  txt(px,infoY,slide.info,compact?13:15,'#d0dfe0','a',400,.25)
  hit(x,y,w,height,'bulletin:'+S.news,'聚会安排 · '+slide.title)
  D.feed.forEach((item,i)=>{
   const cx=beside?px+8+step*i:edge-step*(D.feed.length-1-i)
   if(i===S.news)rect(cx-8,cy-2.5,16,5,vermilion,2.5)
   else circle(cx,cy,2.7,'#a9c1c9')
   hit(cx-step/2,cy-20,step,40,'news:'+i,item.title)
  })
  ic('right',edge-1,beside?cy:infoY-4,20,light)
  M.hero.end=M.main.length
  return y+height
 }
 // The four home sections share a heading and grid. Surface and controls convey the task.
 function sectionHead(x,y,w,icon,title,more,act,dark=false){
  const fg=dark?light:ink,dimmed=dark?'#c1d5da':sub
  const size=w<290?19:21
  ic(icon,x+11,y+26,22,fg)
  txt(x+33,y+33,title,size,fg,'s',700,1)
  jump(x+w,y+31,more,act,dimmed)
  return y+54
 }
 function headingRule(x,y,w){
  line(x,y,x+w,y,ink,1)
  rect(x,y-1,23,3,red)
 }
 function daily(x,y,w){
  const id=chapterId(S.book,S.chapter,S.voice),title=verseLabel(S.book,S.chapter,S.verse)
  const padX=phone?margin:17,tx=x+padX,tw=w-padX*2
  const panel=night?'#193e50':'#4c8a9619'
  const top=y,bg=M.main.length
  y=sectionHead(tx,y+3,tw,'bible','继续读经','笔记','notebook')
  const h=w/posterRatio('sheep')
  art('sheep',x,y,w,h,0,'fit')
  hit(x,y,w,h,'study','继续读经 · '+title)
  y+=h
  const sz=Math.min(22,Math.floor((tw-86)/widthOf(title)))
  txt(tx,y+43,title,sz,ink,'s',600)
  hit(tx,y+8,tw-86,52,'study','打开圣经 · '+title)
  addButton(id,tx+tw-64,y+35)
  musicButton(tx+tw-20,y+35,18,id)
  const bottom=paragraph(tx,y+77,verseNow(S,D),tw,16,26,ink,'s',phone?2:3,true)
  hit(tx,y+60,tw,bottom-y-60,'study','继续阅读经文')
  jump(tx+tw,bottom+14,'打开圣经','study',ink)
  const end=bottom+35
  M.main.splice(bg,0,{type:'rect',x,y:top,w,h:end-top,c:panel,r:0})
  return end
 }
 function featureIssue(x,y,w,v){
  const rows=v.rows||[],title=v.subtitle?.trim().split(/\s+/)[0]||'溪水旁'
  const slim=w<400,bw=slim?78:w<550?92:102,bh=Math.round(bw*1.34)
  const bx=x+w-bw,tw=w-bw-(slim?17:26)
  const size=slim?27:w<550?31:35
  const titleLines=lines(title,tw-12,size,2),lh=size+8
  const block=Math.max(bh,lh*titleLines.length+(slim?63:70))
  const by=y+Math.round((block-bh)/2),ty=y+Math.round((block-(lh*titleLines.length+60))/2)
  const mins=rows.reduce((n,a)=>n+(+a.mins||0),0)
  const count=v.count||rows.length
  txt(x,ty+13,'第 '+v.id+' 期',14,ink,'a',600,1)
  titleLines.forEach((line,i)=>h1(x,ty+29+size+i*lh,line,size))
  const caption=count?count+' 篇'+(mins?'  ·  约 '+mins+' 分钟':''):''
  txt(x,ty+53+lh*titleLines.length,short(caption,tw,13),13,sub)
  shadow(bx,by,bw,bh)
  if(!v.coverImage||!art(imgKey(v.id,v.coverImage),bx,by,bw,bh,0,'front')){
   rect(bx,by,bw,bh,navy)
   art('bible',bx,by,bw,bw)
   txt(bx+bw*.1,by+bh-bw*.11,'溪水旁',bw*.135,light,'s',600,.5)
   tail(bx+bw*.9,by+bh-bw*.11,v.id,bw*.16,light,'r',600)
  }
  rect(bx,by,3,bh,'#071f3229');line(bx+4,by,bx+4,by+bh,'#ffffff52')
  hit(x,y-6,w,block+12,'issue:'+v.id,'阅读第 '+v.id+' 期 · '+title)
  return y+block
 }
 function articleList(x,y,w,items,archive=false){
  for(const a of items){
   const key=a.firstImage?imgKey(a.volume,a.firstImage):null;
   let img=key&&D.images[key]&&!D.images[key].failed,ah=img?75:0,cx=x+(img?ah+15:0),tx=w-(cx-x)-(D.audio[a.id]?89:45);
   let title=lines(a.title,tx,18,2),height=title.length===2?114:95;
   rule(x,y,w);if(img)art(key,x,y+14,ah,height-28,12);
   title.forEach((l,i)=>txt(cx,y+34+i*24,l,18,ink,'s',600));
   const meta=[archive?'第 '+a.volume+' 期':'',a.category,a.author,a.mins+' 分钟'].filter(Boolean)
   // Keep the source issue and complete fields when a thumbnail limits the line width.
   if(archive&&widthOf(meta.join('  ·  '),12)>tx&&a.author)meta.splice(-2,1)
   txt(cx,y+height-23,short(meta.join('  ·  '),tx,12),12,sub)
   hit(x,y,w-(D.audio[a.id]?88:44),height,'read:'+a.id,a.title);tool('bookmark',x+w-13,y+27,'fav:'+a.id,'书签',20,S.fav.includes(a.id)?red:sub,S.fav.includes(a.id));
   if(D.audio[a.id]){addButton(a.id,x+w-59,y+height-25);tool(row===a.id&&S.playing?'pause':'play',x+w-13,y+height-25,'play:'+a.id,'播放',21)}y+=height
  }return y
 }
 function picksFor(volume){
  const rows=(volume.rows||[]).filter(a=>!/封面|封底|简介|簡介|约稿|約稿/.test(a.category))
  const lead=rows.find(e=>/牧者/.test(e.category))
  return [...new Set([lead,...rows.filter(e=>e.firstImage),...rows].filter(Boolean))]
 }
 function currentReading(x,y,w){
  const latest=D.volumes[0]
  y=sectionHead(x,y,w,'home','本期阅读','完整目录','issue:'+latest.id)
  headingRule(x,y,w)
  y=featureIssue(x,y+19,w,latest)+18
  // Avoid presenting the same episode in the magazine and audio columns.
  const articles=picksFor(latest)
  const textOnly=articles.filter(a=>!homeAudio.some(track=>track.id===a.id))
  const picks=(textOnly.length?textOnly:articles).slice(0,pad?5:2)
  if(!picks.length){
   txt(x,y+24,S.loading?'正在载入目录…':'未能读取目录',15,sub)
   if(!S.loading)jump(x+w,y+24,'重试','retry')
   return y+44
  }
  return articleList(x,y,w,picks)
 }
 function archive(x,y,w){
  const [latest,...older]=D.volumes
  if(!older.length)return y
  y=sectionHead(x,y,w,'archive','往期选读','全部期刊','shelf')
  headingRule(x,y,w)
  M.issueStrip=y
  // The latest ID represents the default overview. Other IDs filter this section only.
  const tabW=w>=700?96:50,n=Math.min(older.length,Math.max(1,Math.floor((w-tabW)/40)),7)
  const first=Math.max(0,Math.min(older.indexOf(v)-Math.floor(n/2),older.length-n))
  const tabs=[latest,...older.slice(first,first+n)],cell=(w-tabW)/n
  tabs.forEach((issue,i)=>{
   const cx=i?x+tabW+cell*(i-.5):x+tabW/2,active=issue===v
   const label=i?'第 '+issue.id+' 期':'精选'
   const numeric=i&&cell<92
   mid(cx,y+30,numeric?issue.id:label,numeric?17:14,active?ink:sub,numeric?'r':'a',active?700:400)
   if(active)rect(cx-14,y+43,28,3,red,1)
   hit(cx-(i?cell:tabW)/2,y+1,i?cell:tabW,45,'vol:'+issue.id,label)
  })
  y+=46
  let picks
  if(v===latest){
   const likes=S.fav.map(k=>D.articles[k]).filter(Boolean)
   const byIssue=older.slice(0,3).map(issue=>{
    const rows=picksFor(issue).filter(a=>!homeAudio.some(track=>track.id===a.id))
    const ranked=likes.length?recommend(rows,likes):rows
    return ranked.length?ranked:rows
   })
   picks=[...byIssue.map(rows=>rows[0]),...byIssue.flatMap(rows=>rows.slice(1))].filter(Boolean).slice(0,4)
  }else{
   txt(x,y+33,'第 '+v.id+' 期',18,ink,'s',600)
   jump(x+w,y+32,'全期目录','issue:'+v.id)
   picks=picksFor(v).slice(0,4)
   y+=53
  }
  if(!picks.length){
   txt(x,y+34,S.loading?'正在载入往期文章…':'暂无选读文章',15,sub)
   if(!S.loading)jump(x+w,y+33,'全部期刊','shelf')
   return y+57
  }
  if(phone)return articleList(x,y,w,picks,v===latest)
  const colW=(w-gap)/2
  // Let the archive span both columns, with article rows aligned across the gutter.
  for(let i=0;i<picks.length;i+=2){
   const left=articleList(x,y,colW,[picks[i]],v===latest)
   const right=picks[i+1]?articleList(x+colW+gap,y,colW,[picks[i+1]],v===latest):y
   y=Math.max(left,right)
  }
  return y
 }
 const homeAudio=p==='home'?[...data.slice(0,2),D.articles[D.recordings[0]?.id]].filter(Boolean):[]
 function audioSection(x,y,w){
  const padX=phone?margin:17,tx=x+padX,tw=w-2*padX
  const top=y,bg=M.main.length
  y=sectionHead(tx,y+4,tw,'listen','有声溪水旁','去聆听','listen',true)
  for(const a of homeAudio){
   const active=a.id===row&&S.playing,pod=a.kind==='sermon'
   const sz=tw<300?40:48,l=sz+13,space=tw-l-83
   const title=lines(a.title,space,16,2)
   const tall=title.length>1,h=pod?100:tall?94:79,cy=y+h/2
   rule(tx,y,tw,'#36586a')
   art(audioArt(a),tx,cy-sz/2,sz,sz,7)
   const baseline=cy+6-(title.length-1)*11-12
   title.forEach((t,i)=>txt(tx+l,baseline+i*22,t,16,active?'#ff956f':light,'s',600))
   const duration=D.audio[a.id]?.sec?clock(D.audio[a.id].sec):''
   const author=a.author||''
   const details=pod?(widthOf('主日信息 · '+author,12)>space?author:'主日信息 · '+author):
    duration&&widthOf(author+' · '+duration,12)>space?duration:[author,duration].filter(Boolean).join(' · ')
   txt(tx+l,baseline+title.length*22+2,short(details,space,12),12,'#b9d1d9')
   hit(tx,y,tw-83,h,'track:'+a.id,a.title)
   addButton(a.id,tx+tw-62,pod?cy-21:cy,light)
   if(pod)downloadButton(a.id,tx+tw-62,cy+21,'#b9d1d9','#ff956f')
   circle(tx+tw-19,cy,16,active?red:light)
   tool(active?'pause':'play',tx+tw-19,cy,'play:'+a.id,active?'暂停':'播放',17,navy)
   y+=h
  }
  y+=9
  M.main.splice(bg,0,{type:'rect',x,y:top,w,h:y-top,c:night?'#071f31':navy,r:0})
  return y
 }
 if(p==='home'){
  if(phone){
   let y=bulletin(0,0,W)
   y=currentReading(margin,y+11,mainW)
   y=daily(0,y+18,W)
   y=audioSection(0,y,W)
   end=archive(margin,y+19,mainW)
  }else{
   const start=bulletin(margin,4,pad?mainW:mainLeft)+(pad?25:22)
   const left=currentReading(margin,start,mainLeft)
   const right=daily(sideX,pad?start:4,rightW)
   const audioEnd=audioSection(sideX,right+22,rightW)
   end=archive(margin,Math.max(left,audioEnd)+22,mainW)
  }
 }
 function addButton(id,x,y,col=ink){
  let on=S.liked.includes(id);circle(x,y,12,'none',on?red:col,1.35);tool('plus',x,y,'collect:'+id,'加入喜欢或歌单',16,on?red:col)
 }
 function downloadButton(id,x,y,normal=ink,highlight=red){
  const saved=S.offline[id]||D.articles[id].downloaded,busy=S.saving[id]
  tool(busy?'close':saved?'done':'download',x,y,'download:'+id,busy?'取消下载':saved?'管理下载':'离线下载',21,saved||busy?highlight:normal)
 }
 function tracks(x,y,w,items,mode=''){
  for(const a of items.filter(Boolean)){
   const on=row===a.id,locked=S.playing&&on,small=w<335,cover=small?42:52,l=cover+14,reserve=a.kind?128:86,tw=w-l-reserve;
   const title=lines(a.title,tw,16,2),height=(title.length===2?99:81)+(mode?42:0);
   const dated=p==='listen'&&S.audioTab===1&&a.kind==='sermon'
   rule(x,y,w)
   if(dated){
    mid(x+cover/2,y+34,a.date.slice(8),23,ink,'s',600)
    mid(x+cover/2,y+55,a.date.slice(0,7).replace('-',' / '),10,sub,'b')
   }else art(audioArt(a),x,y+15,cover,cover,10);
   if(locked){rect(x,y+15,cover,cover,'#0b2b4099',5);ic('eq',x+cover/2,y+15+cover/2,22,red)}
   const by=dated?[a.author,a.ref].filter(Boolean).join(' · '):a.kind==='sermon'?a.date+' · '+a.author:a.author+(D.audio[a.id].sec?' · '+clock(D.audio[a.id].sec):'')
   title.forEach((t,i)=>txt(x+l,y+30+i*22,t,16,on?red:ink,'s',600))
   txt(x+l,y+33+title.length*22,short(by,tw,12),12,sub);
   if(a.kind)downloadButton(a.id,x+w-106,y+39)
   hit(x,y,w-reserve,height-(mode?42:0),'track:'+a.id,a.title);
   addButton(a.id,x+w-64,y+39);
   tool(locked?'pause':'play',x+w-17,y+39,'play:'+a.id,locked?'暂停':'播放',21,on?red:ink);
   if(mode){
    const z=y+height-24;
    txt(x,z+4,mode==='queue'?'播放顺序':'歌单顺序',12,sub);
    tool('up',x+w-114,z,mode+'Up:'+a.id,'上移',18,sub);
    tool('down',x+w-67,z,mode+'Down:'+a.id,'下移',18,sub);
    tool('close',x+w-19,z,mode+'Delete:'+a.id,'移除',17,sub)
   }
   y+=height
  }return y
 }
 function library(x,y,w){
  marker(x,y,'我的歌单');jump(x+w,y,'新建','newList');y+=26;
  const lists=[playlistFor(S,'liked'),...S.playlists]
  for(const list of lists){
   rule(x,y,w);
   if(list.id==='liked'){rect(x,y+14,56,56,red,6);ic('heart',x+28,y+42,26,navy,true)}
   else art(audioArt(D.articles[list.tracks[0]])||'lyre',x,y+14,56,56,10);
   txt(x+73,y+35,short(list.name,w-117,18),18,ink,'s',600);txt(x+73,y+59,list.tracks.length+' 首',13,sub);
   ic('right',x+w-12,y+41,18);hit(x,y,w,84,'openList:'+list.id,list.name);y+=84
  }
  return y
 }
 if(p==='queue'){
  h1(margin,44,'播放队列');jump(margin+mainLeft,43,'歌单','lists');
  const items=S.queue.filter(k=>D.audio[k]).map(k=>D.articles[k]);
  if(!items.length)txt(margin,104,'队列是空的，播放一段音频即可加入。',14,sub)
  let y=tracks(margin,77,mainLeft,items,'queue')
  end=phone?y:Math.max(y,library(sideX,41,rightW))
 }
 if(p==='listen'){
  const mode=S.audioTab,bookTracks=['zh','en'].map(voice=>D.articles[chapterId(S.book,S.chapter,voice)])
  const pod=mode===1,mag=mode===0,bs=mode===4,lists=mode===2,collection=lists?playlistFor(S):null
  const offline=mode===5
  const items=offline?[...new Set([...Object.keys(S.offline),...D.recordings.filter(e=>e.downloaded).map(e=>e.id)])].map(id=>D.articles[id]).filter(Boolean):pod?episodeList(S,D):mag?data:bs?bookTracks:lists?[]:S.recent.map(k=>D.articles[k]).filter(Boolean)
  const focus=lists||offline?null:items.find(a=>a.id===row&&(S.playing||S.recent.includes(row)))||(bs?bookTracks[S.voice==='en'?1:0]:items[0])
  const other=items.filter(a=>a!==focus)
  const left=margin,sw=Math.min(382,Math.floor(mainW*.395))
  const split=!phone&&!!focus
  const x=phone?margin:split?left+sw+gap:margin+Math.max(0,(mainW-740)/2),w=phone?mainW:split?mainW-sw-gap:Math.min(740,mainW)
  h1(left,44,'聆听溪水旁',phone?Math.min(28,Math.floor((mainW-137)/5)):32);jump(left+mainW,42,'队列','queue');jump(left+mainW-71,42,'下载','audioTab:5',offline?red:sub)
  const tabs=[['主日信息','audioTab:1'],['期刊','audioTab:0'],['圣经','audioTab:4'],['歌单','audioTab:2'],['最近','audioTab:3']]
  switcher(left,93,tabs,[1,0,4,2,3].indexOf(mode),phone?15:16,phone?19:34)
  let y=137,q=0
  if(focus){
   const live=focus.id===row&&S.playing,cover=audioArt(focus),size=phone?Math.floor(w*.34):sw
   const tx=phone?left+size+16:left,tw=phone?w-size-16:sw,top=phone?y+16:y+size+38
   art(cover,left,y,size,size,Math.round(size*.18))
   marker(tx,top,live?'正在播放':focus.id===row&&S.recent.includes(row)?'继续聆听':pod?'最新信息':bs?'当前章节':mag?'期刊朗读':'最近播放')
   let z=paragraph(tx,top+(phone?34:44),focus.title,tw,phone?19:25,phone?26:34,ink,'s',3,false,600)
   txt(tx,z+2,short([focus.author,focus.date].filter(Boolean).join(' · '),tw,13),13,sub)
   z=Math.max(z+21,y+size+14)
   hit(left,y,phone?w:sw,z-y,'track:'+focus.id,'打开播放器')
   const bar=phone?w:sw,by=z+27
   circle(left+23,by,22,red);ic(live?'pause':'play',left+23,by,21,navy)
   txt(left+59,by+6,live?'暂停':S.positions[focus.id]?'继续播放':'播放',16,ink,'a',500)
   hit(left,z,135,52,'play:'+focus.id,'播放或暂停')
   if(focus.kind)downloadButton(focus.id,left+bar-112,by)
   addButton(focus.id,left+bar-68,by);tool('expand',left+bar-17,by,'track:'+focus.id,'打开播放器',20)
   q=by+49
   if(!phone&&focus.ref){
    const ref=citations(focus.ref,D)[0];if(ref){rule(left,q,sw);jump(left+sw,q+33,ref.label,ref.action);q+=56}
   }
   if(phone)y=q+12
  }
  if(pod){
   ic('search',x+11,y+18,19,sub);field('podFilter',x+34,y-5,w-44,48,S.podFilter,'标题、讲员、日期或经文','search');rule(x,y+45,w);y+=79;
   switcher(x,y,[['全部 '+D.recordings.length,'sunday:0'],['仅周日','sunday:1']],+S.onlySunday,14,19)
   jump(x+w,y,'官网','podSite');y+=28
   if(!items.length){txt(x,y+32,'没有找到录音，请换个关键词。',15,sub);y+=86}
   y=tracks(x,y,w,other.slice(0,S.podLimit))
   if(other.length>S.podLimit){action(x,y+16,w,'加载更多  ·  '+(S.podLimit+1)+' / '+items.length,'morePods',false);y+=90}
  }else if(bs){
   marker(x,y+17,'有声圣经');jump(x+w,y+17,'选择章节','pick');y=tracks(x,y+42,w,other)
   action(x,y+17,w,'打开本章经文','study',false,'bible');y+=111
   const lines=reading(S,D).slice(0,3);for(const line of lines)y=paragraph(x,y+9,line.v+'   '+line.t.split('\n')[0],w,16,28,sub,'s',4,true)
  }else if(offline){
   marker(x,y+15,'已下载 · '+items.length);y=tracks(x,y+41,w,items)
   if(!items.length)y=paragraph(x,y+32,'点主日信息或圣经章节旁的下载图标，离线时就能在这里收听。',w,16,28,sub,'a')
  }else if(!lists){
   marker(x,y+15,mag?'期刊朗读':'收听记录');if(mag)jump(x+w,y+15,'查看期刊','shelf')
   y=tracks(x,y+41,w,other)
   if(!focus){txt(x,y+35,mag?'暂无可播放的期刊录音。':'听过的内容会出现在这里。',15,sub);y+=78}
  }else{
   const list=playlistFor(S)
   if(!list)y=library(x,y+15,w)
   else{
    jump(x+w,y+11,'所有歌单','lists');marker(x,y+11,list.tracks.length+' 首');
    y=paragraph(x,y+60,list.name,w,27,36,ink,'s',3,true,600)+4;
    const ids=list.tracks.filter(id=>D.audio[id]);
    if(list.id!=='liked'){
     switcher(x,y+13,[['改名','renameList'],['删除歌单','delList']],-1,14,24);y+=45
    }
    if(ids.length){action(x,y,w,'播放全部','playList',true,'play');y=tracks(x,y+66,w,ids.map(id=>D.articles[id]),'list')}
    else{y=paragraph(x,y+30,'点音频旁的 ＋，把喜欢的内容放进这里。',w,16,29,sub,'a');action(x,y+20,w,'去发现','audioTab:0',false);y+=100}
    if(ids.length<list.tracks.length)y=paragraph(x,y+23,'部分期刊音频需要连接原数据源后播放。',w,14,26,sub,'a')
   }
  }
  end=Math.max(y,q)
 }
 if(p==='issue'&&!phone){
  const x=margin,w=Math.min(350,Math.floor(mainW*.37)),r=x+w+gap,t=mainW-w-gap
  const rows=v.rows||[],recordings=rows.filter(a=>D.audio[a.id]),bw=Math.min(w,286),bh=Math.round(bw*1.33)
  marker(x,33,'第 '+v.id+' 期');jump(x+w,33,'全部期刊','shelf')
  const X=x+(w-bw)/2
  shadow(X,65,bw,bh)
  if(v.coverImage&&art(imgKey(v.id,v.coverImage),X,65,bw,bh,0,'front'))hit(X,65,bw,bh,'spread','查看原刊封面')
  else{
   rect(X,65,bw,bh,navy);txt(X+21,112,'溪水旁',26,light,'s',700,2);rule(X+21,132,bw-42,light)
   circle(X+bw*.734,65+bh*.47,bw*.134,vermilion);txt(X+17,65+bh*.705,v.id,bw*.54,light,'r')
   txt(X+20,bh+35,short(v.subtitle?.split(' ')[0]||'溪水旁',bw-40,18),18,light,'s',600)
  }
  let y=paragraph(x,bh+116,v.subtitle||'溪水旁',w,25,35,ink,'s',4,false,600)
  txt(x,y+6,rows.length?rows.length+' 篇文章   ·   约 '+rows.reduce((n,a)=>n+a.mins,0)+' 分钟':v.count+' 篇文章',14,sub)
  if(recordings.length){action(x,y+39,w,'播放本期录音  ·  '+recordings.length+' 篇','listenVol:'+v.id,true,'play');y+=99}
  action(x,y+24,w,S.trad?'切换简体':'切换繁体','trad',false,'')
  h1(r,42,'本期目录',27)
  if(!rows.length){txt(r,109,S.loading?'正在载入目录…':'未能读取目录',16,sub);if(!S.loading)action(r,146,t,'重试','retry',false)}
  end=Math.max(y+85,articleList(r,77,t,rows))
 }
 if(account){
  const full=Math.min(920,mainW),left=margin+(mainW-full)/2
  const w=phone?full:Math.min(420,Math.floor((full-gap)*.48)),textX=phone?left:left+full-w
  const artW=phone?full:full-w-gap,artH=phone?Math.min(186,Math.round(artW*.46)):Math.round(artW*.6)
  art('church',left,phone?6:34,artW,artH,Math.round(artW*.14))
  let y=phone?artH+54:artH+94
  h1(left,y,'欢迎回到溪水旁',phone?26:30)
  const last=paragraph(left,y+38,'无需登录也可以阅读、聆听和收藏。读经笔记始终只保存在本机。',artW,15,26,sub,'a')
  y=phone?last+30:56
  marker(textX,y,'登录或注册')
  y+=22
  for(const [provider,title] of [['Google','使用 Google 登录'],['Facebook','使用 Facebook 登录'],['email','使用邮箱登录']]){
   rule(textX,y,w)
   if(provider==='email')ic('envelope',textX+15,y+31,21)
   else mid(textX+15,y+38,provider==='Google'?'G':'f',22,ink,'a',600)
   txt(textX+43,y+37,title,16,ink,'a',500)
   ic('info',textX+w-14,y+31,18,sub)
   hit(textX,y,w,62,provider==='email'?'signin':'social:'+provider,title+' · 暂未开放，查看说明')
   y+=62
  }
  rule(textX,y,w)
  y=paragraph(textX,y+31,'账号服务暂未开放，当前可使用访客模式。',w,14,23,sub,'a')
  action(textX,y+10,w,'继续以访客身份阅读','home',true,'home')
  mid(textX+w/2,y+95,'隐私政策',14,sub);hit(textX,y+66,w,48,'privacy','隐私政策')
  end=Math.max(last,y+114)
 }
 if(p==='profile'){
  const u=S.user,x=margin,w=phone?mainW:Math.min(mainLeft,Math.round(mainW*.48)),h=Math.round(w*.52)
  art('bus',x,10,w,h,Math.round(w*.16));circle(x+52,h+11,40,paper);circle(x+52,h+11,34,red)
  if(u)mid(x+52,h+21,[...u.name][0],27,navy,'s',600);else ic('user',x+52,h+10,28,navy)
  let y=paragraph(x,h+101,u?.name||'访客读者',w,29,39,ink,'s',2,true,600)
  txt(x,y,short(u?u.provider+'  ·  '+u.email:'笔记仅保存在本机',w,14),14,sub)
  if(!u){action(x,y+23,w,'登录或注册','login',true,'user');y+=75}
  const r=phone?x:x+w+gap,t=phone?w:mainW-w-gap
  let z=phone?y+57:42
  for(const [section,links] of [
   ['我的内容',[['文章收藏','favorites','bookmark',S.fav.length],['读经笔记','notebook','pen',S.notes.length],['我的歌单','lists','listen',S.playlists.length+1]]],
   ['个人设置',[['设备名称','deviceName','user',short(S.deviceLabel,t-150,14)],['阅读设置','settings','light'],...(S.hasHaptics?[['触感反馈','haptics','eq',S.haptics===false?'已关闭':'已开启']]:[]),...(S.heavyTouch&&S.haptics!==false?[['触感力度','touchLevel','eq',S.lightTouch?'轻柔':'加强']]:[]),...(S.touchStatus?[['交互自检','feedbackTest','eq',S.hasHaptics?'试一试':S.touchStatus]]:[]),['简繁切换','trad','bible',S.trad?'繁体中文':'简体中文'],['隐私与数据','privacy','user'],...(u?[['退出登录','logout','left']]:[])]]
  ]){
   marker(r,z,section);z+=23
   for(const [name,a,key,value] of links){rule(r,z,t);ic(key,r+12,z+31,20);txt(r+44,z+37,name,17,ink,'s',600);tail(r+t-32,z+36,value??'',14,sub);ic('right',r+t-9,z+30,16);hit(r,z,t,61,a,name);z+=62}
   z+=42
  }
  end=Math.max(y+30,z)
 }
 if(p==='player'){
  const square=phone?Math.min(W-48,Math.max(245,H*.41)):Math.min(mainLeft,480,H*.55),x=phone?(area-square)/2:margin+(mainLeft-square)/2;
  const Y=phone?8:22;shadow(x,Y,square,square,9);art(currentArt,x,Y,square,square,Math.round(square*.22));
  const px=phone?margin:sideX,pw=phone?mainW:rightW;let y=phone?Y+square+41:Y+41;
  marker(px,y,track.kind?track.category+(track.date?'   /   '+track.date:''):short(track.category,109,13)+'   /   VOL. '+track.volume);if(track.kind)downloadButton(row,px+pw-60,y-5);addButton(row,px+pw-14,y-5);
  y=paragraph(px,y+52,track.title,pw,phone?28:31,38,ink,'s',2,false,700);
  if(track.kind==='bible'){
   txt(px,y+2,track.voice==='en'?'WEB':'和合本',15,sub)
   voiceSwitch(px+pw,y+2,track.voice,'player')
  }else txt(px,y+2,track.author||'溪水旁编辑部',15,sub)
  y+=41;progress(px,y,pw,true);y+=85;
  tool('shuffle',px+12,y,'shuffle','随机',21,S.shuffle?red:sub);
  tool('prev',px+pw*.257,y,'prev','上一首',25);musicButton(px+pw*.5,y,30);
  tool('next',px+pw*.743,y,'next','下一首',25);
  tool('repeat',px+pw-12,y,'repeat','循环',21,S.repeat?red:sub);
  if(S.repeat===2)tail(px+pw-9,y+4,'1',11,red);
  y+=64;
  for(const [i,[t,a,k]] of [[S.rate+'×','speed',''],['定时','sleep','timer'],[track.kind==='sermon'?'详情':'原文','read:'+row,'home'],['队列','queue','list']].entries()){
   const xx=px+(i+.5)*pw/4;if(k)ic(k,xx-18,y-5,16,a==='sleep'&&S.sleep?red:sub);
   mid(xx+(k?9:0),y,t,14,sub);hit(xx-pw/8,y-26,pw/4,46,a,t)
  }
  y+=31;rule(px,y,pw);y+=39;marker(px,y,'接下来播放');y=tracks(px,y+24,pw,S.queue.filter(a=>a!==row&&D.audio[a]).map(a=>D.articles[a]).filter(Boolean).slice(0,3));end=y+20;
  if(track.kind==='sermon'){
   for(const ref of citations(track.ref,D)){
    action(px,end+3,pw,short('经文 · '+ref.label,pw-62,15),ref.action,false,'bible');end+=65
   }
  }
  if(track.kind==='bible'){action(px,end+3,pw,audioSourceLabel(track),'bibleSource:'+row,false,'external');end+=65}
  if(!phone){end=Math.max(end,Y+square+95);action(x,Y+square+32,square,'返回有声馆','listen',false,'listen')}
 }
 if(p==='shelf'){
  const x=margin,w=mainW,cols=web?5:pad?4:2,g=phone?19:25,bw=(w-g*(cols-1))/cols,bh=bw*1.33;
  let shelf=D.volumes.filter(e=>!S.filter||e.coverImage);if(S.sort)shelf.reverse();
  h1(x,49,'全部期刊',32);tail(x+w,46,shelf.length+' 期');switcher(x,99,[['全部','all'],['原刊封面','originals']],S.filter?1:0);
  tail(x+w-26,97,S.sort?'最早':'最新');ic('sort',x+w-8,91,18);hit(x+w-81,68,86,46,'sort','期刊排序');rule(x,124,w);
  shelf.forEach((e,i)=>{
   const X=x+i%cols*(bw+g),Y=151+Math.floor(i/cols)*(bh+79);
   shadow(X,Y,bw,bh);
   const dark=e.id%3!==0,fg=dark?light:navy;
   rect(X,Y,bw,bh,e.coverImage?'#fff':dark?(e.id%2?navy:sea):'#e3dbc6');
   if(!e.coverImage||!art(imgKey(e.id,e.coverImage),X,Y,bw,bh,0,'front')){
    rect(X,Y,bw,bh,dark?(e.id%2?navy:sea):'#e3dbc6');
    txt(X+14,Y+bw*.22,'溪水旁',bw*.117,fg,'s',700,1.5);rule(X+14,Y+bw*.31,bw-28,fg);
    circle(X+bw*.747,Y+bh*.46,bw*.143,vermilion);txt(X+bw*.085,Y+bh*.695,e.id,bw*.54,fg,'r');
    txt(X+13,Y+bh-19,short(e.subtitle?.split(' ')[0]||'第 '+e.id+' 期',bw-25,14),14,fg,'s',600)
   }
   txt(X,Y+bh+28,short(e.subtitle?.split(' ')[0]||'溪水旁',bw,16),16,ink,'s',600);
   txt(X,Y+bh+51,'第 '+e.id+' 期  ·  '+e.count+' 篇',12,sub);
   hit(X,Y,bw,bh+64,'issue:'+e.id,'第 '+e.id+' 期')
  });end=151+Math.ceil(shelf.length/cols)*(bh+79)
 }
 function notesPanel(x,y,w,notes,all=false){
  if(!notes.length){
   y=paragraph(x,y+23,all?'点击经文，再选「感悟」，就可以写下第一则笔记。':'这一节还没有笔记。',w,15,28,sub,'a');
   action(x,y+12,w,all?'打开圣经':'写感悟',all?'study':'write',false,'pen');return y+69
  }
  for(const n of notes){
   rule(x,y,w);txt(x,y+31,verseLabel(n.b,n.c,n.v),16,ink,'s',600);tool('pen',x+w-17,y+26,'edit:'+n.id,'编辑',18);
   const stamp=new Date(n.ts).toLocaleString('zh-CN',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})
   txt(x,y+57,short(stamp+'   ·   '+n.device,w,12),12,sub);
   const top=y;y=paragraph(x,y+91,n.body,w,17,29,ink,'s',4,true)
   hit(x,top+4,w-42,y-top-10,'note:'+n.id,'回到经文');jump(x+w,y+12,'查看与分享','inspect:'+n.id);y+=36
  }return y
 }
 if(['study','history','atlas'].includes(p)){
  const extras=p==='study'
  const wide=Math.min(extras?mainLeft:mainW,420)
  const portion=Math.min(87,(wide-90)/3)
  ;[['经文','study','bible'],['时间线','history','history'],['地图','atlas','globe']].forEach(([t,id,k],i)=>{
   const sx=margin+portion*i,on=p===id
   ic(k,sx+10,23,17,on?ink:sub)
   txt(sx+24,29,t,14,on?ink:sub,'a',on?600:400)
   if(on)rect(sx,41,24+widthOf(t,14),2.6,red,1)
   hit(sx-3,1,portion-1,43,id,t)
  })
  if(extras)jump(margin+mainLeft,29,'我的笔记','notebook')
  else{
   tail(margin+mainW-26,29,'说明',13,sub)
   ic('info',margin+mainW-10,24,17,sub);hit(margin+mainW-76,1,76,44,'atlasInfo','年代与地图资料说明')
  }
 }
 if(p==='history'||p==='atlas'){
  const e=atlasSelection(S),map=p==='atlas',filter=S.archiveEra??-1
  const rows=atlasEvents.filter(a=>filter<0||filter===a.era)
  const color=night?'#ff926d':'#ac411e'
  const choose=(x,y,w,label,a)=>{
   const clip=short(label,w-36,15)
   txt(x,y,clip,15,ink,'a',500);ic('chevron',x+widthOf(clip,15)+15,y-5,16,sub)
   hit(x-4,y-26,w,44,a,label)
  }
  function eventStory(x,y,w,item,withRoute=false){
   const {title,body,ref,i,date,era,route}=item
   txt(x,y+16,atlasEras[era]+'   /   '+date,13,color,'a',500)
   h1(x,y+57,title,Math.min(26,Math.floor((w-24)/title.length)))
   y=paragraph(x,y+92,body,w,16,27,ink,'s')+1
   if(withRoute){
    let u=x
    for(const place of route){
     const l=widthOf(place,14)+34
     if(u+l>x+w){u=x;y+=42}
     const on=S.mapFocus===place
     if(on)rect(u,y,l-5,38,night?'#2e5260':'#eadcc4',3)
     ic('pin',u+11,y+19,15,on?color:sub)
     txt(u+24,y+24,place,14,on?color:ink,'a',on?600:400)
     hit(u,y-2,l-3,42,'mapFocus:'+place,'定位到'+place);u+=l
    }
    y+=55
   }
   action(x,y,w,atlasRef(item),'ref:'+ref.join('.'),true,'bible');y+=60
   if(!map&&route.length){action(x,y,w,route.length>1?'在地图上看行程':'在地图上看地点','atlas:'+i,false,'globe');y+=64}
   if(!map&&!route.length)y=paragraph(x,y+16,'此事件未标注地理位置。',w,13,22,sub,'a')
   return y
  }
  if(!map){
   const w=mainLeft,x=margin
   h1(x,94,phone?'从起初到教会':'圣经时间线',phone?24:29)
   const label=filter<0?'全部时期':atlasEras[filter]
   const aw=widthOf(label,15)+28
   choose(x+w-aw,91,aw+9,label,'eraPicker')
   txt(x,128,rows.length+' 个事件   ·   按叙事与历史次序排列',13,sub)
   let y=158,first=true
   M.eventOffsets={}
   for(const a of rows){
    const active=a.i===e.i&&(!phone||!S.collapseEvent)
    if(first||atlasEvents[a.i-1]?.era!==a.era){
     if(!first)y+=19
     first=false
     txt(x,y+23,z(a.era+1),14,color,'b',600,1)
     txt(x+35,y+24,atlasEras[a.era],17,ink,'s',600,1)
     rule(x+53+widthOf(atlasEras[a.era],18),y+18,w-53-widthOf(atlasEras[a.era],18))
     y+=44
    }
    M.eventOffsets[a.i]=y
    const tx=x+34,tw=w-34,start=y
    circle(x+9,y+14,active?7:4,active?red:paper,active?red:sub,1.5)
    txt(tx,y+18,a.date,13,active?color:sub,'a',500)
    txt(tx,y+50,a.title,19,active?color:ink,'s',600)
    ic(phone&&active?'up':phone?'chevron':'right',x+w-12,y+37,17,active?color:sub)
    hit(tx-29,y-4,tw+29,68,'event:'+a.i,a.title+' · '+a.date)
    y+=70
    if(active&&phone){
     y=paragraph(tx,y+11,a.body,tw,15,25,ink,'s')+3
     rule(tx,y,tw)
     txt(tx,y+29,atlasRef(a),14,ink,'a',500)
     hit(tx,y,a.route.length?tw-87:tw,46,'ref:'+a.ref.join('.'),'阅读'+atlasRef(a))
     if(a.route.length)jump(x+w,y+29,'看地图','atlas:'+a.i,color)
     else ic('right',x+w-11,y+24,18,ink)
     y+=58
    }
    if(a!==rows.at(-1)&&atlasEvents[a.i+1].era===a.era)line(x+9,start+26,x+9,y+4,hair,1.5)
   }
   end=y+10
   if(!phone){
    const split=M.main.length
    let sy=66
    if(e.route.length){
     const h=Math.round(Math.min(rightW*.74,Math.max(126,H-topH-footH-435)))
     M.earth={x:sideX,y:sy,w:rightW,h,event:e,small:true}
     rect(sideX,sy,rightW,h,navy)
     sy+=h+26
    }
    const height=eventStory(sideX,sy,rightW,e)
    M.fixedDetail={split,offset:Math.max(0,height+8-(H-topH-footH))}
    end=Math.max(end,height)
   }
  }else{
   const x=margin,w=mainLeft
   choose(x,83,w-99,e.title,'routePicker')
   jump(x+w,83,'找地点','placePicker')
   const h=phone?Math.max(211,Math.min(432,Math.round(w*.99),H-topH-footH-229)):
    Math.max(268,Math.min(717,H-topH-footH-189,w*1.14))
   const start=107
   M.earth={x,y:start,w,h,event:e,small:false}
   rect(x,start,w,h,navy)
   const b=start+h
   const toolbar=[['全球','world',53],[e.route.length>1?'看行程':'看地点','route',72],['－','out',44],['＋','in',44]]
   rect(x,b,w,48,'#103044')
   toolbar.forEach(([name,id,width],i)=>{
    const left=i<2?x+4+i*57:x+w-4-(4-i)*44
    if(i===1||i===2)line(left-1,b+14,left-1,b+34,'#456779')
    mid(left+width/2,b+30,name,i<2?14:21,'#fff1dc','a',500)
    hit(left,b,width,48,'camera:'+id,(['显示全球',e.route.length>1?'完整行程':'回到地点','缩小','放大'])[i])
   })
   txt(x,b+73,web?'拖动旋转  ·  滚轮缩放  ·  点地名查看':'拖动旋转  ·  双指缩放  ·  点地名查看',12,sub)
   const tx=phone?x:sideX,tw=phone?w:rightW
   const sy=phone?b+102:67
   let y=eventStory(tx,sy,tw,e,true)
   const all=atlasEvents.filter(i=>i.route.length)
   const j=all.indexOf(e)
   if(j>0){ic('left',tx+9,y+22,17,sub);txt(tx+28,y+27,'上一事件',14,sub);hit(tx,y,tw/2,44,'atlas:'+all[j-1].i,'上一个有地点的事件')}
   if(j<all.length-1)jump(tx+tw,y+27,'下一事件','atlas:'+all[j+1].i)
   y=paragraph(tx,y+71,'连线仅示经文中的先后顺序，地形与位置为近似示意。',tw,12,20,sub,'a')
   end=Math.max(b+92,y)
  }
 }

 if(p==='study'){
  const x=margin,w=mainLeft,r=sideX,t=rightW,id=chapterId(S.book,S.chapter,S.voice),ref=bookRef(S.book,S.chapter)

  const titleSize=Math.min(27,Math.floor((w-162)/widthOf(ref,1)));
  txt(x,80,ref,titleSize,ink,'s',700);
  hit(x,44,w-138,54,'pick','选择书卷和章节');
  ic('chevron',x+Math.min(w-143,widthOf(ref,titleSize)+17),70,17,sub)
  downloadButton(id,x+w-114,69);addButton(id,x+w-70,69);musicButton(x+w-22,69,21,id);
  const verLabel=S.parallel?'和合本 / ASV':versions[S.version]
  txt(x,120,verLabel,14,sub);ic('chevron',x+widthOf(verLabel,14)+15,115,14,sub)
  hit(x,96,140,38,'version','切换文字译本');voiceSwitch(x+w,120,S.voice,'study')
  const activeTrack=track?.kind==='bible'&&track.id===id&&(S.playing||S.elapsed>0)
  const nowReading=S.spoken||activeTrack
  const controls=[['中英对照','parallel',S.parallel],[S.spoken?'停止朗读':'逐节朗读','speak',S.spoken],[S.follow?'自动跟随':'跟随已关','follow',S.follow]]
  rule(x,143,w)
  controls.forEach(([label,act,on],i)=>{
   const left=x+i*w/3;mid(left+w/6,174,label,14,on?night?red:'#9f3d1c':sub,'a',on?600:400)
   if(on)line(left+w/6-28,185,left+w/6+28,185,red,2)
   hit(left,144,w/3,46,act,label)
  })
  rule(x,191,w);let y=217,q=0
  if(nowReading){txt(x,y,S.spoken?'逐节朗读 · 系统语音':'整章录音 · 估算跟读',13,sub);tail(x+w,y,S.voice==='en'?(S.spoken?'ASV':'WEB'):'和合本',13,sub);y+=28}
  if(S.remoteMsg||S.remoteLoading)y=paragraph(x,y+12,S.remoteMsg||'正在载入在线译本，暂示和合本。',w,14,22,sub,'a')+6;
  const size=[16,18,20,22][S.size],key=readingsKey(S)
  const currentNotes=noteList(S).filter(n=>n.key===key),counts=new Map()
  for(const n of S.notes)counts.set(n.key,(counts.get(n.key)||0)+1)
  M.verseRows={}
  const focus=S.spoken||S.previewVerse||0
  for(const verse of reading(S,D)){
   const {v,t}=verse,k=refKey(S.book,S.chapter)+'.'+v,mark=S.marks[k]||{},on=v===S.verse,upper=y,count=counts.get(k)||0
   const block={type:'cue',x:x-6,y:upper-8,w:w+12,h:0,v,live:v===focus,c:night?'#315568':'#f6cf9e',bar:red}
   M.main.push(block)
   if(on){M.verseAt=upper;if(!nowReading||S.manual)circle(x+10,y+size-6,12,red)}
   else if(v>S.verse&&v<=S.rangeEnd)circle(x+10,y+size-6,11,night?'#a95334':'#f3b092')
   mid(x+10,y+size-1,v,12,on&&(!nowReading||S.manual)?navy:sub,'b',500)
   const texts=S.parallel?[[verse.zh||'〔本节无独立中文经文〕',size,ink,'s'],[verse.en||'〔ASV 本节无独立经文〕',size-1,sub,'r']]:[[t,size,ink,'s']]
   for(const [body,sz,col,font] of texts){
    const lh=Math.ceil(sz*(font==='r'?1.52:1.83))
    for(const row of lines(body,w-41,sz)){
     const len=Math.min(widthOf(row,sz)+3,w-28)
     if(mark.highlight)rect(x+29,y-1,len,sz+7,night?'#624732':'#f8d698',2)
     txt(x+31,y+sz,row,sz,col,font,400,0,'start',true)
     if(mark.line)line(x+30,y+sz+5,x+30+len,y+sz+5,red,1.5)
     y+=lh
    }
    if(S.parallel)y+=4
   }
   block.h=y-upper+9;M.verseRows[v]={top:upper,height:block.h}
   if(count&&!on)circle(x+11,upper+size+10,3,red)
   hit(x,upper-8,w,y-upper+6,'verse:'+v,'选择第 '+v+' 节')
   if(on&&(!nowReading||S.manual)){
    const actions=[['划线','mark:line',mark.line],['高亮','mark:highlight',mark.highlight],['感悟'+(count?' '+count:''),'annotations',count],['分享','shareVerse']]
    rule(x,y+4,w);rule(x,y+54,w)
    actions.forEach(([l,a,on],i)=>{let cx=x+w*(i+.5)/4;mid(cx,y+34,l,14,on?night?red:'#a53d20':ink,'a',500);hit(cx-w/8,y+5,w/4,48,a,l)})
    y+=67
   }
   y+=13
  }
  action(x,y+8,w/2-8,'上一章','chapter:-1',false,'left');action(x+w/2+8,y+8,w/2-8,'下一章','chapter:1',false)
  if(!phone){
   const ah=Math.round(t*.58);art('sheep',r,12,t,ah,52);q=ah+56;
   marker(r,q,'本节感悟');jump(r+t,q,'新增','write');
   q=paragraph(r,q+43,verseLabel(S.book,S.chapter,S.verse),t,23,32,ink,'s',2,false,600);
   q=notesPanel(r,q+10,t,currentNotes);
   if(S.parallel)q=paragraph(r,q+45,'对照文本 · 和合本与 ASV 1901',t,13,24,sub,'a')
  }
  end=Math.max(y+85,q)
 }
 if(p==='notebook'){
  marker(margin,36,'仅保存在本机');jump(margin+mainLeft,36,'设备名称','deviceName');
  h1(margin,90,'读经笔记',29);jump(margin+mainLeft,88,'导出','export');
  txt(margin,125,short(S.deviceLabel+'   ·   '+S.notes.length+' 则感悟',mainLeft,14),14,sub)
  end=notesPanel(margin,154,mainLeft,noteList(S),true)
  if(!phone){const h=rightW*.68;art('bible',sideX,16,rightW,h,36);action(sideX,h+42,rightW,'继续读经','study',true,'bible');end=Math.max(end,h+118)}
 }
 if(p==='meet'){
  const site=D.feed[S.service],x=margin,w=mainLeft,r=sideX,t=rightW
  const h=w/posterRatio(site.art)
  art(site.art,x,6,w,h,0,'fit');let y=h+50;
  marker(x,y,'多伦多时间');jump(x+w,y,'切换堂会','chooseService');
  h1(x,y+52,site.title,27);y=paragraph(x,y+87,site.address,w,15,24,sub,'a')+13;
  action(x,y,w,'官网聚会详情与联络方式','official:'+S.service,true,'external');y+=88;
  if(site.id==='cgctm'){action(x,y-13,w,'收听主日信息','podcasts',false,'listen');y+=66}
  if(site.id==='cgcsm'){let ref=citations('约翰福音3:16',D)[0];y=paragraph(x,y,'欢迎您参加我们教会的聚会，一起来认识和敬拜神！',w,16,28,ink,'s');y=paragraph(x,y+12,'“神爱世人，甚至将他的独生子赐给他们，叫一切信他的，不至灭亡，反得永生。”',w,16,29,sub,'s');jump(x+w,y+12,ref.label,ref.action);y+=51}
  if(site.live){
   marker(x,y,'官网时间表 · '+site.live.date);y+=28;
   for(const row of site.live.rows)y=paragraph(x,y+15,row.filter(Boolean).join(' · '),w,15,25,sub,'a')+5
   y+=28
  }
  marker(x,y,site.live?'聚会与团契 · 原有时间表':'聚会与团契');y+=25
  for(const [name,when,more] of site.rows){
   rule(x,y,w);y=paragraph(x,y+34,name,w,19,28,ink,'s',3,false,600)
   y=paragraph(x,y+2,when,w,15,26,ink,'a')
   if(more)y=paragraph(x,y+1,more,w,14,24,sub,'a')
   y+=14
  }

  action(x,y+12,w,'前往官网查看最新安排','official:'+S.service,false,'external');y+=90;
  let q=phone?y+20:39,R=phone?x:r,T=phone?w:t;marker(R,q,'其他堂会');q+=23;
  for(const [i,f] of D.feed.entries()){
   if(i===S.service)continue
   rule(R,q,T);art(f.art,R,q+13,64,51,10);txt(R+80,q+34,f.title,16,S.service===i?night?red:'#a13c23':ink,'s',600);txt(R+80,q+57,short(f.info,T-85,12),12,sub)
   hit(R,q,T,78,'meet:'+i,f.title);q+=78
  }
  end=Math.max(y,q)
 }
 if(p==='weather'){
  const x=margin,w=mainLeft;
  h1(x,47,'天光与天气',29);const shown=S.lightMode==='auto'?S.wall:z(Math.floor(sun.t))+':'+z(Math.round(sun.t%1*60));tail(x+w,45,shown,21,sub,'b');
  txt(x,83,short(S.placeName+'  ·  '+S.zone,w,14),14,sub);
  const g=126;atmosphere(x,98,w,116,true)
  for(let i=0;i<=30;i++){const f=i/30;circle(x+16+(w-32)*f,g+80-Math.sin(f*Math.PI)*80,1.6,hair)}
  const f=sun.progress,ax=x+16+(w-32)*f,ay=g+80-Math.sin(f*Math.PI)*80;
  circle(ax,ay,16,sun.phase==='夜晚'?sea:red);rule(x,g+89,w);
  txt(x,245,sun.phase+'   ·   '+(S.mode==='demo'?weatherLabel[S.weather]+' · 预览':S.degrees!=null?'实况 '+weatherText:'设备时间'),15,ink,'a',500);
  jump(x+w,245,'恢复自动','light:auto');
  switcher(x,301,[['清晨','light:morning'],['正午','light:noon'],['傍晚','light:evening'],['夜晚','light:night']],['morning','noon','evening','night'].indexOf(S.lightMode),15,25);
  rule(x,342,w);marker(x,392,'天气预览');
  Object.entries(weatherLabel).forEach(([k,t],i)=>{const X=x+(i%3)*w/3,Y=435+57*Math.floor(i/3),sel=S.mode==='demo'&&S.weather===k;
   if(sel)circle(X+16,Y,14,red);
   ic(({clear:'light',snow:'snow',wind:'wind'})[k]||'cloud',X+16,Y,20,sel?navy:ink);txt(X+37,Y+5,t,14);hit(X,Y-23,w/3,46,'weatherDemo:'+k,t)
  });rule(x,537,w);
  txt(x,578,'减少动态效果',15);tail(x+w,578,S.prefersStill?'已开启':'已关闭',14);hit(x,548,w,49,'still','减少动态效果');rule(x,605,w);
  const u=phone?x:sideX,q=phone?w:rightW;let y=phone?660:45;
  marker(u,y,'位置与天气');
  y=paragraph(u,y+44,'默认显示教会所在的多伦多天气。选「仅使用设备时区」可停止天气请求。网络估位通过 GeoJS 查询出口 IP 对应的城市。设备定位需要授权。两种方式都只向 Open-Meteo 发送取整至 0.1° 的坐标。',q,15,26,sub,'a')+22;
  for(const [title,act,k] of [['使用设备定位','geo:gps','pin'],['通过网络估位','geo:network','cloud'],['使用多伦多天气','geo:toronto','light'],['仅使用设备时区','geo:reset','timer']]){
   action(u,y,q,title,act,false,k);y+=60
  }
  y=paragraph(u,y+23,'坐标仅在本次打开期间使用。网络估位可能受 VPN 影响。开启后每 30 分钟更新一次。',q,13,23,sub,'a');jump(u+q,y+23,'天气数据 · Open-Meteo','meteo');
  end=Math.max(y+55,641)
 }
 if(p==='menu'){
  const groups=[['我的内容',[['favorites','文章收藏','bookmark'],['notebook','读经笔记','pen'],['lists','我的歌单','listen']]],['教会',[['meet','聚会安排','mark'],['podcasts','主日信息','eq'],['places','教会掠影','pin']]],['偏好与帮助',[['settings','阅读设置','dark'],['weather','天光与天气','light'],['about','关于与数据','dots']]]]
  let y=25
  groups.forEach(([name,items],i)=>{
   const x=phone?margin:margin+i*(mainW+gap)/3,w=phone?mainW:(mainW-2*gap)/3
   if(!phone)y=32;marker(x,y,name);y+=22
   for(const [a,t,k] of items){rule(x,y,w);ic(k,x+13,y+26,20);txt(x+47,y+32,t,17,ink,'s',600);ic('right',x+w-11,y+26,17);hit(x,y,w,52,a,t);y+=52}y+=37
  })
  end=y
 }
 if(!special){
  // Keep previous magazine views, including ordered photos, search and reading preferences.
  const v3=draw({...S,showMini:false},D),side=p==='reader'||p==='spread',space=side?mainLeft:mainW,sc=phone?area/390:Math.min(side?1.28:1.38,space/390)
  let ox=phone?0:margin+(space-390*sc)/2,oy=0;
  if(phone){M.topH=0;M.head=[];M.paper=v3.paper;M.ink=v3.fore}
  const body=S.immersive?v3.main.filter(e=>e.act!=='none'):[...v3.main,...v3.top].filter(e=>e.act!=='none');
  put('group',{x:ox,y:oy,sc,body});M.photoAt=v3.photoAt*sc;M.legacy=body;
  for(const f of v3.fields)M.fields.push({...f,x:f.x*sc+ox,y:f.y*sc+oy,w:f.w*sc,h:f.h*sc,sc});
  end=Math.max(v3.h,775)*sc;
  if(!phone&&side){
   const B=sideX,t=rightW;
   let r=42;
   marker(B,r,'本期目录');jump(B+t,r,'所有期刊','shelf');r=articleList(B,r+25,t,(v.rows||[]).filter(a=>p!=='reader'||a.id!==S.id))
   end=Math.max(r,end)
  }
 }
 if(S.immersive){M.head=[];M.sidebar=[];M.foot=[]}
 M.h=Math.max(H-M.topH-M.footH,end+32);return M
}
// A transparent vector sky, clipped to the original artwork. No extra image or touch target.
function renderAtmosphere(e){
 const {x,y,w,h,phase,progress,weather,still,diagram}=e
 const night=phase==='夜晚',wet=weather==='rain'||weather==='storm',snow=weather==='snow',wind=weather==='wind'
 const clouds=weather==='cloud'||snow||wet
 const H=Math.round(640*h/w),cx=night?487:86+468*progress,cy=H*(.26-.13*Math.sin(Math.PI*progress))
 const warm=phase==='清晨'||phase==='傍晚',light=night?'#e1efff':warm?'#ffac5b':'#ffe29b'
 const tone=night?'#092641':wet?'#244b62':snow?'#b5d6e1':clouds?'#527c94':warm?'#ff994a':'#ffda85'
 const move=(dx,dy,d)=>still?'':`<animateTransform attributeName="transform" type="translate" values="0 0;${dx} ${dy};0 0" dur="${d}s" repeatCount="indefinite"/>`
 let scene=`<rect width="640" height="${H}" fill="${tone}" opacity="${night?.34:wet?.23:clouds?.14:.075}"/>`
 if(!diagram){
  scene+=`<g fill="${light}" opacity="${clouds?.42:.92}">${move(0,3,10)}`
  for(let i=1;i<=7;i++)scene+=`<circle cx="${cx}" cy="${cy}" r="${14+i*15}" opacity=".075"/>`
  scene+=night?`<path transform="translate(${cx} ${cy})" d="M7-17a18 18 0 1 0 11 21A16 16 0 0 1 7-17" fill="#fff4d6"/>`:`<circle cx="${cx}" cy="${cy}" r="17" fill="${warm?'#ff8050':'#ffd578'}"/><circle cx="${cx}" cy="${cy}" r="12" fill="#fff7db"/>`
  scene+='</g>'
 }
 if(clouds||wind){
  for(let i=0;i<3;i++){
   const Y=H*(.10+i*.092)
   scene+=`<g opacity="${wet?.66:.74}" fill="${wet?'#789aae':'#fff9e8'}">${move(34+12*i,1,wind?5:13+i*4)}<path transform="translate(${[37,358,159][i]} ${Y}) scale(${[1,.86,.6][i]})" d="M0 9Q4 1 28 3Q40-11 62-6Q87-26 112-6Q130-6 138 4Q162 1 176 9Z"/></g>`
  }
 }
 if(night||snow||wet){
  scene+='<g fill="#fffcf0" opacity=".82">'
  for(let i=1;i<=(wet||snow?42:16);i++){
   const X=i*173%631,Y=i*i*73%Math.max(1,Math.round(H*(wet||snow?1:.36)))
   scene+=wet?`<path stroke="#e6f2f7" stroke-width="1.5" d="M${X} ${Y}l-5 14"/>`:`<circle cx="${X}" cy="${Y}" r="${1+i%3*.65}"/>`
  }
  scene+='</g>'
 }
 if(snow)scene+=`<path fill="#fffdf7" opacity=".92" d="M0 ${H}v-17q24-6 62 8t122 3q76-3 160 1t180-4q65 3 116-10v19Z"/>`
 if(wind)scene+=`<g fill="none" stroke="#fffdf4" stroke-width="3" stroke-linecap="round">${move(56,-4,4)}<path d="M20 73q94 19 195-13c30-10 29-37 7-27M51 87q55 6 101-2M313 48q71-7 106-26"/></g>`
 return `<svg data-weather="${weather}" aria-hidden="true" pointer-events="none" x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 640 ${H}" overflow="hidden" preserveAspectRatio="none">${scene}</svg>`
}
function node4(e,D,interact=true){
 if(e.type==='sky')return renderAtmosphere(e)
 if(e.type==='cue')return '<g data-verse="'+e.v+'" opacity="'+(e.live?1:0)+'" pointer-events="none"><rect x="'+e.x+'" y="'+e.y+'" width="'+e.w+'" height="'+e.h+'" fill="'+e.c+'" opacity=".65" rx="5"/><rect x="'+e.x+'" y="'+e.y+'" width="3" height="'+e.h+'" fill="'+e.bar+'"/></g>'
 if(e.type==='group')return '<g transform="translate('+e.x+' '+e.y+') scale('+e.sc+')">'+e.body.map(o=>node4(o,D,interact)).join('')+'</g>';
 if(e.type==='shade')return '<rect x="'+e.x+'" y="'+e.y+'" width="'+e.w+'" height="'+e.h+'" rx="'+e.r+'" fill="#051e2a" opacity="'+(e.night?.37:.12)+'" style="filter:blur(5px)" />';
 let out=renderPart(e,D,interact);
 if(interact&&e.type==='text'&&/^[.\d]+×$/.test(e.t))out=out.replace('<text ','<text style="transform-box:fill-box;transform-origin:center" ')
 if(interact&&e.type==='icon'&&['play','pause','next','prev','repeat','shuffle','eq','plus','list','chevron','download','expand','timer','bookmark','done'].includes(e.key))return '<g data-control="'+e.key+'" style="transform-box:fill-box;transform-origin:center">'+(e.key==='eq'?'<g class="sound">'+out+'</g>':out)+'</g>'
 return e.type==='icon'&&e.key==='eq'?'<g class="sound">'+out+'</g>':out
}
function layer4(a,D,w,h,hero,detail){
 const shapes=a.map(e=>node4(e,D))
 if(detail)shapes.splice(detail.split,shapes.length,'<g data-story="">'+shapes.slice(detail.split).join('')+'</g>')
 if(hero){
  shapes[hero.start]='<g data-bulletin="">'+shapes[hero.start]
  shapes[hero.end-1]+='</g>'
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+shapes.join('')+'</svg>'
}
