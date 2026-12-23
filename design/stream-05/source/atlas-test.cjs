const assert=require('node:assert/strict')
const {pack,atlasPlaces,atlasEvents,StreamEarth}=require('./shared.cjs')
const places=new Set()
const mapped=atlasEvents.filter(e=>e.route.length)
let depth=0,views=0
const gradient={addColorStop(){}}
const context=new Proxy({
 save(){depth++},restore(){assert.ok(depth>0);depth--},
 createRadialGradient:()=>gradient,createLinearGradient:()=>gradient,
 measureText:t=>({width:t.length*15})
},{get:(target,key)=>target[key]||((...args)=>{for(const a of args)if(typeof a==='number')assert(Number.isFinite(a),key)})})
for(const e of atlasEvents){
 const [b,c,v,end=v]=e.ref
 assert(v>0&&end>=v)
 for(const books of pack.scripture)for(let i=v;i<=end;i++)assert(books[b-1][c-1][i-1]?.trim(),e.title+' '+i)
 for(const name of e.route){
  const [lon,lat]=atlasPlaces[name]
  assert(Math.abs(lat)<=90&&Math.abs(lon)<=180)
  places.add(name)
 }
 if(!e.route.length)continue
 for(const [w,h] of [[276,266],[346,343],[420,211],[709,717]]){
  const state=StreamEarth.fit(e,w,h),cam=StreamEarth.camera(w,h,state)
  for(const name of e.route){
   const [x,y,z]=cam.at(...atlasPlaces[name])
   assert(z>0&&x>6&&x<w-6&&y>6&&y<h-6,e.title+' '+name)
  }
  for(const moving of [false,true]){
   const {marks,labels}=StreamEarth.paint(context,w,h,state,e,'',t=>t,moving)
   assert.equal(depth,0)
   assert(marks.some(m=>m.name===e.route.at(-1)))
   for(const {box:[x,y,b,d]} of labels)assert(x>=0&&y>=0&&x+b<=w&&y+d<=h)
   views++
  }
 }
}
assert.deepEqual([...places].sort(),Object.keys(atlasPlaces).sort())
for(const lat of [-89,89])for(const lon of [-180,179])StreamEarth.paint(context,330,330,{lon,lat,zoom:1},mapped[0])
assert.equal(depth,0)
console.log('PASS',atlasEvents.length,'events in',pack.scripture.length,'editions,',places.size,'places,',views,'route views and polar rendering')
