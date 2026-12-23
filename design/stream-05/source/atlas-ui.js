const atlasLicense="Copyright 2013-2019 Michael Bostock\n\nPermission to use, copy, modify, and/or distribute this software for any purpose\nwith or without fee is hereby granted, provided that the above copyright notice\nand this permission notice appear in all copies.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH\nREGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND\nFITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,\nINDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS\nOF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER\nTORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF\nTHIS SOFTWARE."
// The mini globe and the full atlas share the renderer. Keep one surface alive
// only while it is on screen, including during native audio-session refreshes.
const AtlasUI=(()=>{
 let cancel=()=>{},control=()=>{}
 const tr=t=>S.trad?[...t].map(c=>D.hant[c]||c).join(''):t
 function open(i,focus='',mode='route'){
  const e=atlasEvents[i]
  if(!e?.route.length||focus&&!e.route.includes(focus))return
  go('atlas',{epoch:i,mapFocus:focus,atlasView:mode,orbit:null,archiveEra:-1})
 }
 function place(name){
  const list=atlasEvents.filter(a=>a.route.includes(name))
  if(list.length===1)return open(list[0].i,name)
  dialog(tr(name),'<p>'+tr('选择一个事件，查看经文和地点。')+'</p>'+list.map(e=>btn('visit:'+e.i+':'+name,tr(e.title+'　·　'+atlasRef(e)))).join(''))
 }
 function handle(k,a){
  const i=Number(a)
  switch(k){
   case 'history':{
    if(S.page==='history'){view.scrollTop=0;return true}
    const prior=S.page==='atlas'?S.epoch:undefined
    const match=atlasEvents.find(e=>e.ref[0]===S.book&&e.ref[1]===S.chapter&&S.verse>=e.ref[2]&&S.verse<=(e.ref[3]||e.ref[2]))
    const n=prior??match?.i??0
    go(k,{epoch:n,archiveEra:-1,collapseEvent:false})
    if(n)view.scrollTop=Math.max(0,measured.eventOffsets[n]-144)
    return true
   }
   case 'atlas':{
    if(a!=='')open(i)
    else if(S.page==='atlas')view.scrollTop=0
    else if(S.page==='history'&&atlasEvents[S.epoch]?.route.length)open(S.epoch)
    else{
     const match=atlasMatch(S)
     open((match||atlasSelection({page:'atlas'})).i,'',match?'route':'world')
    }
    return true
   }
   case 'event':
    if(S.page==='history'&&atlasEvents[i]){
     const y=view.scrollTop
     const same=i===S.epoch
     S.epoch=i;S.collapseEvent=winW<768&&same&&!S.collapseEvent;render(y)
     if(winW<768)view.scrollTop=Math.max(0,measured.eventOffsets[i]-Math.min(128,view.clientHeight*.21))
     else if(measured.fixedDetail&&view.scrollTop<measured.fixedDetail.offset)view.scrollTop=0
    }
    return true
   case 'eraPicker':dialog(tr('选择时期'),['全部时期',...atlasEras].map((t,n)=>btn('era:'+(n-1),tr(t))).join(''));return true
   case 'era':{
    const item=atlasEvents.find(e=>i===-1||e.era===i)
    if(item&&S.page==='history'){S.archiveEra=i;S.epoch=item.i;S.collapseEvent=false;render(0)}
    return true
   }
   case 'routePicker':
    dialog(tr('选择事件'),atlasEras.map((era,i)=>'<h3>'+tr(era)+'</h3>'+atlasEvents.filter(e=>e.era===i&&e.route.length).map(e=>btn('atlas:'+e.i,tr(e.title+'　·　'+e.route.at(-1)))).join('')).join(''))
    return true
   case 'placePicker':{
    const links=Object.keys(atlasPlaces).sort((a,b)=>a.localeCompare(b,'zh-CN'))
    dialog(tr('找地点'),'<input id="placeQuery" type="search" aria-label="'+tr('输入地名')+'" placeholder="'+tr('输入地名')+'"><div id="placeResults"></div>')
    const input=$('placeQuery')
    const show=()=>{
     const q=input.value.trim()
     $('placeResults').innerHTML=links.filter(t=>t.includes(q)||[...t].map(c=>D.hant[c]||c).join('').includes(q)).map(t=>btn('placeAt:'+t,tr(t))).join('')||'<p>'+tr('未收录这个地名')+'</p>'
    }
    input.oninput=show;show();return true
   }
   case 'placeAt':if(Object.hasOwn(atlasPlaces,a))place(a);return true
   case 'visit':{const [item,t]=a.split(':');open(+item,t);return true}
   case 'mapFocus':if(atlasSelection(S).route.includes(a)){S.mapFocus=a;S.orbit=null;S.atlasView='route';render(0)}return true
   case 'camera':control(a);return true
   case 'atlasInfo':
    dialog(tr('年代与地理说明'),'<p>'+tr('按圣经叙事与历史分期选录。早期叙事不指定绝对年代，约年和地名比定可能有不同看法。点经文可回到所用译本。')+'</p><p>'+tr('离线球面图采用现代海岸线与近似地点。山脉和河道由程序绘制，仅作阅读示意。连线只表示地点顺序，不代表古道、航线或疆界。')+'</p>'+
     '<a target="_blank" rel="noopener noreferrer" href="https://enterthebible.org/timeline/">Enter the Bible · '+tr('历史分期')+'</a><a target="_blank" rel="noopener noreferrer" href="https://www.openbible.info/geo/">OpenBible · '+tr('地名参考')+'</a><a target="_blank" rel="noopener noreferrer" href="https://www.naturalearthdata.com/">Natural Earth · '+tr('海岸线')+'</a><a target="_blank" rel="noopener noreferrer" href="https://github.com/topojson/world-atlas">world-atlas · ISC</a><small>'+escapeXML(atlasLicense)+'</small>')
    return true
  }
  return false
 }
 function mountMap(m){
  cancel();cancel=control=()=>{}
  const spec=m.earth,detail=m.fixedDetail,side=view.querySelector('[data-story]')
  if(!document.createElement||(!spec&&!side))return
  let panel=null,frame=0,rest=0,flight=0,disposed=false
  const points=new Map()
  function pin(){
   if(!side)return
   const offset=Math.max(0,view.scrollTop-detail.offset)
   side.setAttribute('transform','translate(0 '+offset+')')
   if(panel)panel.style.transform='translateY('+offset+'px)'
  }
  cancel=()=>{
   disposed=true
   if(frame)cancelAnimationFrame(frame)
   clearTimeout(rest)
   if(side)view.removeEventListener('scroll',pin)
   document.removeEventListener('visibilitychange',visibility)
   if(panel){panel.width=panel.height=0;panel.remove()}
  }
  if(side){view.addEventListener('scroll',pin,{passive:true});pin()}
  if(!spec)return
  const {x,y,w,h,event:e,small}=spec
  panel=document.createElement('canvas')
  const g=panel.getContext?.('2d',{alpha:false})
  if(!g)return
  const rect=panel.style
  Object.assign(rect,{position:'absolute',left:x+'px',top:y+'px',width:w+'px',height:h+'px',touchAction:small?'pan-y':'none',cursor:small?'pointer':'grab',borderRadius:'0 0 0 24px'})
  const dpi=Math.min(2,window.devicePixelRatio||1,Math.sqrt(950000/(w*h)))
  panel.width=Math.round(w*dpi);panel.height=Math.round(h*dpi)
  g.scale(panel.width/w,panel.height/h)
  panel.id='earth';panel.tabIndex=0
  panel.setAttribute('role',small?'button':'img')
  panel.setAttribute('aria-label',tr((small?'在地图查看':'圣经地图')+' · '+e.title+' · '+e.route.join('，')))
  view.appendChild(panel);pin()
  const {paint,fit,clamp,wrap}=StreamEarth
  const world={lon:28,lat:32,zoom:1},focus=small?'':S.mapFocus
  let state=small?fit(e,w,h):S.orbit||((S.atlasView==='world')?world:fit(e,w,h,focus))
  let table,start=null,moving=false,flightTo=null,low=false
  function draw(){
   if(disposed||document.hidden)return
   if(low!==moving){
    low=moving
    const scale=moving?Math.min(dpi,.96,Math.sqrt(190000/(w*h))):dpi
    panel.width=Math.round(w*scale);panel.height=Math.round(h*scale)
    g.setTransform(panel.width/w,0,0,panel.height/h,0,0)
   }
   table=paint(g,w,h,state,e,focus,tr,moving)
  }
  function visibility(){
   if(document.hidden){points.clear();moving=false;start=null;flightTo=null;clearTimeout(rest);if(frame)cancelAnimationFrame(frame);frame=0}
   else draw()
  }
  document.addEventListener('visibilitychange',visibility)
  draw()
  if(small){
   panel.onclick=()=>open(e.i)
   panel.onkeydown=ev=>{if(['Enter',' '].includes(ev.key)){ev.preventDefault();open(e.i)}}
   return
  }
  function step(t){
   frame=0
   if(disposed||document.hidden)return
   if(flightTo){
    const f=clamp((t-flight)/480,0,1),s=f*f*(3-2*f),{from,to}=flightTo
    state={lon:wrap(from.lon+wrap(to.lon-from.lon)*s),lat:from.lat+(to.lat-from.lat)*s,zoom:from.zoom*(to.zoom/from.zoom)**s}
    if(f<1)frame=requestAnimationFrame(step)
    else{flightTo=null;moving=false}
   }
   S.orbit=state
   draw()
  }
  function refresh(quick=false){
   flightTo=null;moving=quick;clearTimeout(rest)
   if(!frame)frame=requestAnimationFrame(step)
   if(quick)rest=setTimeout(()=>refresh(false),120)
  }
  function move(dx,dy,scale=1){
   const t=180/(Math.PI*Math.min(w,h)*.433*state.zoom)
   state={lon:wrap(state.lon-dx*t/Math.max(.15,Math.cos(state.lat*Math.PI/180))),lat:clamp(state.lat+dy*t,-89,89),zoom:clamp(state.zoom*scale,1,60)}
   S.orbit=state
   refresh(true)
  }
  control=cmd=>{
   if(!['in','out','world','route'].includes(cmd))return
   const to=cmd==='world'?world:cmd==='route'?fit(e,w,h):{...state,zoom:clamp(state.zoom*(cmd==='in'?1.75:1/1.75),1,60)}
   if(motionOff()){state=to;refresh()}
   else{
    moving=true;clearTimeout(rest);flightTo={from:state,to};flight=performance.now()
    if(!frame)frame=requestAnimationFrame(step)
   }
   panel.focus({preventScroll:true})
  }
  function point(ev){
   const b=panel.getBoundingClientRect()
   return {x:(ev.clientX-b.left)*w/b.width,y:(ev.clientY-b.top)*h/b.height}
  }
  function pair(){
   const [a,b]=points.values()
   if(!b)return a
   return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(6,Math.hypot(a.x-b.x,a.y-b.y))}
  }
  panel.onpointerdown=ev=>{
   if(ev.button!==0||points.size>=2)return
   panel.setPointerCapture(ev.pointerId);rect.cursor='grabbing'
   flightTo=null;const p=point(ev);points.set(ev.pointerId,p);start=points.size===1?p:null
  }
  panel.onpointermove=ev=>{
   if(!points.has(ev.pointerId))return
   const last=pair();points.set(ev.pointerId,point(ev));const cur=pair()
   if(start&&Math.hypot(start.x-cur.x,start.y-cur.y)<6)return
   if(start){move(cur.x-start.x,cur.y-start.y);start=null;return}
   move(cur.x-last.x,cur.y-last.y,cur.d?cur.d/last.d:1)
  }
  panel.onlostpointercapture=panel.onpointercancel=panel.onpointerup=ev=>{
   if(!points.delete(ev.pointerId))return
   const p=start;start=null
   if(!points.size){rect.cursor='grab';refresh()}
   if(!p||ev.type!=='pointerup'||!table)return
   const hit=table.labels.find(({box:[x,y,w,h]})=>p.x>=x&&p.x<=x+w&&p.y>=y&&p.y<=y+h)||
    table.marks.map(m=>({...m,d:Math.hypot(m.x-p.x,m.y-p.y)})).sort((a,b)=>a.d-b.d).find(m=>m.d<20)
   if(hit){if(e.route.includes(hit.name))act('mapFocus:'+hit.name);else place(hit.name)}
  }
  panel.addEventListener('wheel',ev=>{ev.preventDefault();move(0,0,Math.exp(clamp(-ev.deltaY*.003,-.55,.55)))},{passive:false})
  panel.onkeydown=ev=>{
   const [dx,dy,k]=({ArrowUp:[0,42],ArrowDown:[0,-42],ArrowLeft:[42,0],ArrowRight:[-42,0],'+':[0,0,1.5],'-':[0,0,.67]})[ev.key]||[]
   if(dx!=null){ev.preventDefault();move(dx,dy,k)}
  }
 }
 return {mount:mountMap,handle}
})()
