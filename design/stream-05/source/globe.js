// Orthographic camera. The cartography is vector geometry, not a remote tile layer.
// Clip the land into small patches once. That avoids projecting the far side of
// the planet through the foreground, and culls whole regions at reading scale.
const StreamEarth=(()=>{
 const rad=Math.PI/180,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),wrap=x=>((x+180)%360+360)%360-180
 let patches
 function bound(p,axis,b,dir){
  const out=[]
  for(let i=0,j=p.length-1;i<p.length;j=i++){
   const a=p[j],c=p[i],u=dir*(a[axis]-b)>=0,v=dir*(c[axis]-b)>=0
   if(u!==v){
    const t=(b-a[axis])/(c[axis]-a[axis])
    out.push([a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t])
   }
   if(v)out.push(c)
  }
  return out
 }
 function unit(lon,lat){
  const c=Math.cos(lat*rad)
  return [Math.sin(lon*rad)*c,Math.sin(lat*rad),Math.cos(lon*rad)*c]
 }
 function tiles(){
  if(patches)return patches
  const shapes=atlasLand()
  // Small islands and inland waters omitted by the global simplification.
  shapes.push([[14.33,35.98],[14.41,35.99],[14.57,35.84],[14.48,35.8],[14.34,35.9]],
   [[26.52,37.37],[26.57,37.33],[26.57,37.28],[26.53,37.31]],
   [[25.46,40.5],[25.6,40.52],[25.65,40.45],[25.51,40.45]],
   [[35.49,31.75],[35.56,31.76],[35.59,31.56],[35.53,31.33],[35.43,31.38],[35.4,31.53]],
   [[35.53,32.87],[35.6,32.90],[35.65,32.84],[35.60,32.71],[35.56,32.71],[35.53,32.79]])
  const out=[]
  for(let y=-90;y<90;y+=10)for(const ring of shapes){
   let strip=bound(bound(ring,1,y,1),1,y+10,-1)
   if(strip.length<3)continue
   const lon=strip.map(v=>v[0]),last=Math.max(...lon)
   for(let x=Math.floor(Math.min(...lon)/10)*10;x<last;x+=10){
    const p=bound(bound(strip,0,x,1),0,x+10,-1)
    if(p.length<3)continue
    const xyz=[]
    for(let i=0;i<p.length;i++){
     const a=p[i],c=p[(i+1)%p.length],dx=c[0]-a[0],dy=c[1]-a[1]
     const n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))/.85)
     for(let j=0;j<n;j++)xyz.push(...unit(a[0]+dx*j/n,a[1]+dy*j/n))
    }
    if(xyz.length>=9)out.push({center:unit(x+5,y+5),xyz:new Float64Array(xyz)})
   }
  }
  return patches=out
 }
 function fit(e,w,h,focus=''){
  const q=(focus?[focus]:e.route).map(t=>atlasPlaces[t])
  if(!q.length)return {lon:28,lat:32,zoom:1}
  const axis=i=>[Math.min(...q.map(v=>v[i])),Math.max(...q.map(v=>v[i]))]
  const [a,b]=axis(0),[c,d]=axis(1)
  const lat=(c+d)/2,r=Math.min(w,h)*.433
  const zoom=Math.min(.68*w/(Math.max(2,(b-a)*Math.cos(lat*rad))*rad*r),.65*h/(Math.max(2,d-c)*rad*r))
  return {lon:(a+b)/2,lat,zoom:clamp(zoom,1,focus?32:q.length===1?18:42)}
 }
 function camera(w,h,state){
  const {lon,lat,zoom}=state,x=w/2,y=h/2,r=Math.min(w,h)*.433*zoom
  const a=Math.sin(lon*rad),b=Math.cos(lon*rad),c=Math.sin(lat*rad),d=Math.cos(lat*rad)
  function project(u,v,t){
   const k=a*u+b*t
   return [x+(b*u-a*t)*r,y+(c*k-d*v)*r,c*v+d*k]
  }
  return {x,y,r,w,h,zoom,project,at:(lo,la)=>project(...unit(lo,la))}
 }
 function landPath(g,cam){
  const {w,h,r,project}=cam
  g.beginPath()
  for(const {center,xyz} of tiles()){
   const [x,y,z]=project(...center)
   if(z<-.13||x<-.13*r||y<-.13*r||x>w+.13*r||y>h+.13*r)continue
   let first=true
   for(let i=0;i<xyz.length;i+=3){
    const [x,y,z]=project(xyz[i],xyz[i+1],xyz[i+2])
    if(z<0)continue
    if(first)g.moveTo(x,y);else g.lineTo(x,y)
    first=false
   }
   if(!first)g.closePath()
  }
 }
 // Relief is illustrative. Each ridge is synthesized around a geographic axis.
 const ridges=[
  [[-6,36],[5,36],[11,35]],[[10,47],[14,46],[21,46],[25,47]],
  [[12,44],[13,42],[16,39]],[[20,40],[22,38],[23,37]],
  [[27,39],[30,40],[36,40],[42,41]],[[28,37],[32,37],[36,37.6],[40,38],[44,38]],
  [[37,36.3],[35.94,34.6],[35.72,33.4],[35.31,32.94],[35.18,32.22],[35.08,31.38],[34.81,30.46]],
  [[36.84,35.54],[36.12,34.1],[35.85,33.48]],[[36.17,32.51],[35.72,31.25],[35.47,30.4],[35.33,29.49]],
  [[35.18,28],[37,26],[39,23],[41.7,18],[44,15]],[[32.8,28.6],[34.42,25.5],[35.4,22]],
  [[44.5,37],[47,34.8],[50,31.7],[53,29]],[[40,43],[44,43],[48,41]],
  [[62,34],[75,35],[80,30],[89,28],[96,29]],[[7,9],[15,8],[30,8],[39,14]],[[30,2],[37,-4],[35,-18]],
  [[-115,52],[-110,42],[-105,37],[-104,22]], [[-78,6],[-75,-10],[-69,-21],[-71,-45]],
  [[95,48],[105,50],[116,47]],[[132,33],[140,39],[142,44]],[[146,-20],[151,-30],[146,-38]]
 ]
 const rivers=[
  [[31.2,30.13],[30.4,30.9],[30.3,31.37]],[[31.85,31.35],[31.3,30.66],[31.2,30.13],[30.8,28.5],[31.25,27.17],[32.67,25.71],[32.88,24.12],[31,21],[33,18],[32.5,15.6]],
  [[38,39.3],[38.1,37.6],[38.05,36.3],[38.6,35.94],[39.9,35.96],[40.4,35.25],[41.9,34.42],[43.6,33.4],[44.4,32.54],[45.6,31.3],[47,30.97],[48.2,30.1]],
  [[40,38.4],[42.2,37.1],[43.14,36.4],[43.64,34.6],[44.4,33.3],[45.8,32.5],[47.4,31.4],[47.6,30.9]],
  [[35.62,33.22],[35.62,32.94],[35.58,32.74],[35.57,32.48],[35.55,32.35],[35.57,32.15],[35.53,31.93],[35.55,31.76]]
 ]
 function strokes(g,cam,path){
  let drawing=false
  g.beginPath()
  for(const p of path){
   const [x,y,z]=cam.at(...p)
   if(z<0){drawing=false;continue}
   if(drawing)g.lineTo(x,y);else g.moveTo(x,y)
   drawing=true
  }
  g.stroke()
 }
 function relief(g,cam,moving){
  const {r,w,h,at}=cam
  function glow(lon,lat,degrees,col){
   const [x,y,z]=at(lon,lat),size=r*rad*degrees
   if(z<-.1||x< -size||y< -size||x>w+size||y>h+size)return
   const paint=g.createRadialGradient(x,y,0,x,y,size)
   paint.addColorStop(0,col);paint.addColorStop(1,col+'00')
   g.fillStyle=paint;g.fillRect(x-size,y-size,size*2,size*2)
  }
  for(const [x,y,s] of [[-10,23,27],[12,22,22],[28,23,19],[42,25,16],[39,32,6],[58,31,11],[100,42,15],[132,-25,19],[-110,31,11]])glow(x,y,s,'#e7bc7e')
  for(const [x,y,s] of [[15,0,21],[12,49,18],[33,40,8],[35.35,33,2.6],[31,30.8,1.4],[-63,-6,22],[-81,40,14],[116,23,13],[82,9,14]])glow(x,y,s,'#438477')
  for(const [x,y,s] of [[-44,78,17],[95,77,19],[-105,78,17],[6,-83,40],[130,-83,40],[-90,-83,40]])glow(x,y,s,'#fbf1d8')
  if(moving)return
  let seed=16
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(const chain of ridges){
   for(let n=1;n<chain.length;n++){
    const p=at(...chain[n-1]),q=at(...chain[n]),dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy)
    if(p[2]<0||q[2]<0||len<1||Math.min(p[0],q[0])>w+150||Math.max(p[0],q[0])<-150||Math.min(p[1],q[1])>h+150||Math.max(p[1],q[1])<-150)continue
    seed=n*971+Math.round(90*chain[n][0])
    const amp=Math.min(r*.009,78,len*.29),steps=Math.max(5,Math.min(144,Math.ceil(len/2)))
    let lx=p[0],ly=p[1]
    for(let i=1;i<=steps;i++){
     const a=i/steps,l=amp*Math.sin(a*Math.PI),k=(random()-.5)*l*.54
     const x=p[0]+a*dx+k*dy/len,y=p[1]+a*dy-k*dx/len
     for(const sign of [-1,1]){
      const d=sign*(.53+random())*l
      g.fillStyle=sign===1?'rgba(46,67,65,.16)':'rgba(255,244,194,.31)'
      g.beginPath();g.moveTo(lx,ly);g.lineTo(x,y);g.lineTo(x+d*dy/len-1,y-d*dx/len+1);g.closePath();g.fill()
     }
     lx=x;ly=y
    }
   }
  }
  if(!moving&&r>320){
   // Sparse paper grain is regenerated only for still views.
   g.fillStyle='rgba(255,248,215,.17)'
   for(let i=0;i<Math.min(w*h/85,6400);i++)g.fillRect(random()*w,random()*h,1.2,1.2)
  }
  g.lineWidth=clamp(r/1700,.65,2.2);g.strokeStyle='#3d8896'
  for(const seq of rivers)strokes(g,cam,seq)
 }
 function paint(g,w,h,state,e,focus='',convert=t=>t,moving=false){
  const cam=camera(w,h,state),{x,y,r,at}=cam
  const gradient=(a,b,colors)=>{
   const f=g.createRadialGradient(x,y,a,x,y,b)
   colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));return f
  }
  g.save()
  g.fillStyle='#071f30';g.fillRect(0,0,w,h)
  if(r<Math.hypot(w,h)*.5){
   g.fillStyle=gradient(r,r+Math.min(w,h)*.12,['#83d2d9b8','#3c92ad36','#0a2b4100']);g.fillRect(0,0,w,h)
   for(let i=1;i<Math.min(220,w*h/1010);i++){
    g.fillStyle=i%3?'#edf8ec6b':'#fff4d5cc'
    g.fillRect(i*237.149%w,i*i*13.239%h,i%5?1:1.7,i%5?1:1.7)
   }
  }
  g.save()
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.clip()
  g.fillStyle=gradient(0,r,['#17637a','#10536a','#0e455e','#0b344d','#31738a']);g.fillRect(0,0,w,h)
  landPath(g,cam)
  g.save();g.clip('evenodd')
  const shade=g.createLinearGradient(0,0,w,h)
  shade.addColorStop(0,'#849c82');shade.addColorStop(1,'#bfac76')
  g.fillStyle=shade;g.fillRect(0,0,w,h)
  relief(g,cam,moving)
  g.restore()
  g.strokeStyle='#fff5db27';g.lineWidth=.6
  const step=moving?0:state.zoom>26?1:state.zoom>9?3:state.zoom>3?5:15
  if(step){
  const radius= Math.min(180,Math.ceil(90/state.zoom*Math.max(w/h,h/w))+step)
  const south= Math.max(-90,Math.floor((state.lat-radius)/step)*step),north=Math.min(90,state.lat+radius)
  const span=Math.min(180,radius/Math.max(.05,Math.cos(Math.max(-south,north)*rad)))
  const west=Math.floor((state.lon-span)/step)*step,east=state.lon+span
  for(let lon=west;lon<east;lon+=step){
   const p=[];for(let lat=south;lat<=north;lat+=Math.min(2,step))p.push([lon,lat]);strokes(g,cam,p)
  }
  for(let lat=south;lat<=north;lat+=step){
   const p=[];for(let lon=west;lon<=east;lon+=Math.min(2,step))p.push([lon,lat]);strokes(g,cam,p)
  }
  }
  if(state.zoom<3){
   g.fillStyle=gradient(r*.65,r,['#17394700','#07304717','#031e3752','#a3ecf6a6'])
   g.fillRect(0,0,w,h)
  }
  g.restore()
  // Routes indicate narrative order only. Hidden segments are never projected across the back.
  if(e.route.length>1){
   const route=[]
   for(let i=1;i<e.route.length;i++){
    const a=atlasPlaces[e.route[i-1]],b=atlasPlaces[e.route[i]]
    for(let j=0;j<=20;j++)route.push([a[0]+(b[0]-a[0])*j/20,a[1]+(b[1]-a[1])*j/20])
   }
   g.lineWidth=4;g.strokeStyle='#082c4190';strokes(g,cam,route)
   g.lineWidth=2.4;g.strokeStyle='#ffce78';strokes(g,cam,route)
  }
  const labels=[],marks=[],occupied=[[5,5,30,43],[6,h-38,100,38]],active=focus||e.route.at(-1)
  const room=(x,y,b,h)=>x>6&&x+b<w-6&&y>8&&y+h<cam.h-7&&!occupied.some(([u,v,c,d])=>x<u+c&&x+b>u&&y<v+d&&y+h>v)
  const names=[...new Set([active,e.route[0],...e.route,...(moving?[]:Object.keys(atlasPlaces))])]
  for(const name of names){
   if(!name)continue
   const [u,v,z]=at(...atlasPlaces[name]),on=e.route.includes(name),selected=name===active
   if(z<0||u<3||v<3||u>w-3||v>h-3)continue
   if(!selected&&marks.some(m=>Math.hypot(m.x-u,m.y-v)<(on?12:38)))continue
   if(!selected&&!room(u-6,v-6,12,12))continue
   marks.push({name,x:u,y:v});occupied.push([u-7,v-7,14,14])
   const t=convert(name),s=selected?15:on?13:12
   g.font=(on?'600 ':'500 ')+s+'px "PingFang SC",sans-serif'
   const b=g.measureText(t).width+16
   for(const [x,y] of [[u-b/2,v-39],[u-b/2,v+14],[u+12,v-12],[u-12-b,v-12]]){
    if(!room(x-2,y-2,b+4,28))continue
    const box=[x,y,b,24]
    labels.push({name,box});occupied.push([x-4,y-4,b+8,32])
    g.fillStyle=selected?'#fff2dc':on?'#0b2f43ed':'#0c3440ac'
    g.beginPath();g.roundRect?g.roundRect(x,y,b,24,4):g.rect(x,y,b,24);g.fill()
    g.fillStyle=selected?'#103044':'#fff5de';g.textBaseline='middle'
    g.fillText(t,x+8,y+12.5);break
   }
  }
  for(const {name,x,y} of marks){
   const main=name===active,route=e.route.includes(name)
   g.beginPath();g.arc(x,y,main?7:route?4.6:3,0,Math.PI*2)
   g.fillStyle=main?'#ff612f':route?'#ffd77f':'#fff8db';g.fill()
   g.strokeStyle=main?'#fff5db':'#10374c';g.lineWidth=main?2.4:1.5;g.stroke()
  }
  // North is up at the center. Distances shown only where a local scale is meaningful.
  g.fillStyle='#fff1d7';g.font='600 11px Arial';g.textBaseline='middle';g.textAlign='center'
  g.shadowColor='#051f30';g.shadowBlur=moving?0:3;g.fillText('N',21,17)
  g.beginPath();g.moveTo(21,26);g.lineTo(15,42);g.lineTo(21,38);g.lineTo(27,42);g.closePath();g.fill()
  g.textAlign='left'
  if(state.zoom>1.8){
   const km=[10,20,50,100,200,500,1000,2000].filter(n=>n*r/6371<90).at(-1)||10
   g.fillText(km+' km',16,h-25);g.fillRect(16,h-16,km*r/6371,2)
  }
  g.shadowBlur=0
  g.restore()
  return {marks,labels}
 }
 return {paint,fit,camera,tiles,clamp,wrap}
})()
