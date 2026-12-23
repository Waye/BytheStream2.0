// Render film plates from the same page model as the app. No remote calls.
const fs=require('node:fs'),cp=require('node:child_process'),path=require('node:path')
const kit=path.resolve(__dirname,'../build/film')
fs.mkdirSync(kit,{recursive:true})
fs.copyFileSync(path.resolve(__dirname,'../store/play-icon.png'),path.join(kit,'icon.png'))
process.chdir(path.resolve(__dirname,'../../design/stream-05'))
const {compose,node4,init4,db}=require(path.resolve('source/shared.cjs'))
const navy='#0b192d',paper='#fbefdc',coral='#fa6234',muted='#526771'
function png(name,w,h,body,k=1){
 const xml='<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+body+'</svg>'
 const file=path.join(kit,name+'.png')
 cp.execFileSync('rsvg-convert',['-w',String(Math.round(w*k)),'-o',file],{input:xml,env:{...process.env,XDG_CACHE_HOME:'/tmp/bts-font'}})
}
const label=(x,y,t,size,color=navy,font='PingFang SC',weight=500,space=0)=>'<text x="'+x+'" y="'+y+'" font-family="'+font+'" font-size="'+size+'" fill="'+color+'" font-weight="'+weight+'" letter-spacing="'+space+'">'+t+'</text>'
const line=(x,y,w,h,color)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+color+'"/>'
let seq=0
function shot(id,page,W,H,opts={}){
 const S={...init4(new Date('2026-12-23T15:00Z'),'America/Toronto'),page,fav:[],showMini:false,news:1,playing:false,current:'welcome',audioTab:0,weather:'clear',mode:'demo',lightMode:'morning',placeName:'多伦多',...opts}
 const m=compose(S,db,W,H)
 function region(items,x,y,w,h,d=0){
  const a='f'+seq++
  return '<g transform="translate('+x+' '+y+')"><clipPath id="'+a+'"><rect width="'+w+'" height="'+h+'"/></clipPath><g clip-path="url(#'+a+')"><g transform="translate(0 '+(-d)+')">'+items.map(e=>node4(e,db,false)).join('')+'</g></g></g>'
 }
 const b=line(0,0,W,H,m.paper)+region(m.main,m.rail,m.topH,m.area,H-m.topH-m.footH,opts.scroll||0)+region(m.sidebar,0,0,m.rail,H)+region(m.head,m.rail,0,m.area,m.topH)+region(m.foot,0,H-m.footH,W,m.footH)
 png(id,W,H,b,W<500?2:1)
 console.log(id,m.paper,[...m.main,...m.foot].filter(o=>['play:welcome','pause','foldMini','history','atlas','audioTab:0','collect:welcome','track:welcome'].includes(o.act)).map(o=>[o.act,Math.round(o.x+o.w/2),Math.round(o.y+o.h/2+(m.foot.includes(o)?H-m.footH:m.topH))]))
}
shot('home','home',390,844,{news:0})
shot('shelf','shelf',390,844)
shot('listen','listen',390,844)
const playing={playing:true,recent:['welcome'],showMini:true,elapsed:1}
shot('live','listen',390,844,playing)
shot('reading','study',390,844,{...playing,parallel:true})
shot('fold','study',390,844,{...playing,miniFolded:true,parallel:true})
shot('tablet','study',834,1106,{parallel:true})
shot('web','home',1400,906,{news:1})
shot('sermon','listen',1400,906,{audioTab:1})
for(const [src,name] of [['history','history'],['paul','atlas']]){
 const map=path.join(__dirname,'film',src+'.svg')
 cp.execFileSync('rsvg-convert',[map,'-o',path.join(kit,name+'.png')],{env:{...process.env,XDG_CACHE_HOME:'/tmp/bts-font'}})
}
const ink='#133346',body='#355769'
for(const [i,kicker,t1,t2,sub] of [
 [1,'01   /   PHONE','翻开新一期','一路接着听','横滑切换栏目，轻点开始播放。'],
 [2,'02   /   TABLET','沿着足迹','读回经文','从保罗的旅程，读到使徒行传。'],
 [3,'03   /   WEB','与小组一起读','','在大屏上打开期刊与主日信息。']
]){
 const dark=i===2,c=dark?paper:ink,mut=dark?'#b1ced5':body
 png('title'+i,560,375,'<circle cx="10" cy="32" r="8" fill="'+coral+'"/>'+label(35,39,kicker,20,mut,'Helvetica Neue',600,3)+label(0,153,t1,i===3?55:72,c,'Songti SC',700,2)+label(0,245,t2,72,c,'Songti SC',700,2)+label(3,i===3?230:323,sub,23,mut))
}
png('brand',610,82,label(0,50,'溪水旁',46,ink,'STKaiti',700,2)+label(169,47,'BY THE STREAM',17,ink,'Helvetica Neue',600,5))
png('brand2',610,82,label(0,50,'溪水旁',46,paper,'STKaiti',700,2)+label(169,47,'BY THE STREAM',17,paper,'Helvetica Neue',600,5))
png('end',780,152,label(10,84,'溪水旁',96,paper,'STKaiti',700,9)+label(21,143,'多伦多华人福音堂',28,'#c2d7dd','PingFang SC',450,8))
png('bar',1400,55,line(0,0,1400,55,'#e3e3df')+[0,1,2].map((i)=>'<circle cx="'+(27+24*i)+'" cy="27" r="7" fill="'+['#e47b67','#e5b964','#79ae92'][i]+'"/>').join('')+'<rect x="392" y="10" width="616" height="35" rx="10" fill="#f9f8f3"/>'+label(558,34,'溪水旁　·　多伦多华人福音堂',19,body))
png('footer',600,58,label(0,35,'多伦多华人福音堂　 /　同工体验版',18,muted,'PingFang SC',450,2))
png('footer2',600,58,label(0,35,'多伦多华人福音堂　 /　同工体验版',18,'#bdd6dd','PingFang SC',450,2))
