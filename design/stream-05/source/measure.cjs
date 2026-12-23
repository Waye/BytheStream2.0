const {db,init4,compose,widthOf,atlasEvents}=require('./shared.cjs')
const settings=init4(new Date('2026-12-23T12:20:00Z'),'America/Toronto')
const problems=new Map()
function check(list,width,where){
 const boxes=[]
 for(const e of list){
  if(e.type==='group'){check(e.body,390,where+' inner');continue}
  if(e.type!=='text')continue
  const w=widthOf(e.t,e.size,e.space),a=e.x-(e.anchor==='end'?w:e.anchor==='middle'?w/2:0),b=a+w
  const key=(x)=>where.split(' ').slice(1).join(' ')+' '+x
  if(a< -1||b>width+2)problems.set(key(e.t),[where,e.t,a,b,width])
  boxes.push({a,b,top:e.y-e.size*.84,base:e.y,t:e.t})
 }
 boxes.sort((a,b)=>a.top-b.top)
 for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length&&boxes[j].top<boxes[i].base+1;j++){
  const x=boxes[i],y=boxes[j],over=Math.min(y.b,x.b)-Math.max(x.a,y.a)
  if(over>0)problems.set(where.slice(where.indexOf(' '))+x.t+' '+y.t,[where,x.t.slice(0,17),y.t.slice(0,17),Math.round(over)])
 }
}
let n=0
for(const W of [374,390,430,600,767,768,800,834,900,1023,1024,1100,1290,1400,1640]){
 const pages=['history','atlas','home','shelf','reader','queue','login','register','favorites','issue','search','spread','profile','listen','menu','study','settings','legal','privacy','notebook','weather','player','places'].map(page=>({page}))
 for(const page of ['home','study','reader','listen','queue','profile','atlas','history'])pages.push({page,showMini:true,miniFolded:true,playing:true})
 for(let epoch=0;epoch<atlasEvents.length;epoch++)for(const page of ['history','atlas'])pages.push({page,epoch,theme:epoch%2,trad:epoch%2===1})
 for(const issue of db.volumes)for(const theme of [0,1])
  pages.push({page:'home',vol:issue.id,theme,trad:!!theme,fav:[],book:52,chapter:3,version:2,voice:'en'})
 pages.push(...db.feed.flatMap((_,i)=>[{page:'meet',service:i},{page:'home',news:i}]),{page:'listen',audioTab:5,offline:{'web-19-23':true,'b-19-23':true,[db.recordings[0].id]:true}},...[0,1,2,3,4].map(audioTab=>({page:'listen',audioTab})),{page:'study',parallel:true,version:2,size:3,book:62,chapter:1},{page:'player',current:db.recordings[0].id})
 pages.push({page:'study',book:52,chapter:3,voice:'en',version:3},{page:'player',voice:'en',current:'web-52-3'},{page:'listen',audioTab:2,listId:'liked',liked:['web-52-3','b-52-3']})
 if(W===390)for(const a of Object.values(db.articles).filter(a=>a.content))for(let size=0;size<4;size++)pages.push({page:'reader',id:a.id,size})
 for(const page of pages){
  const S={...settings,...page,weather:'storm',degrees:-18,placeName:'温哥华市中心华人福音堂',size:page.size??3}
  const m=compose(S,db,W,844)
  for(const part of ['head','sidebar','main','foot'])check(m[part],part==='sidebar'?m.rail:part==='foot'?m.W:m.area,W+' '+S.page+' '+part)
  n++
 }
}
console.log(n,'scenes,',problems.size,'groups with possible collision')
if(problems.size){console.log([...problems.values()].slice(0,24));process.exitCode=1}
