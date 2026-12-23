// Local, deterministic CPU and layout stress. Never contacts third-party services.
const assert=require('node:assert/strict'),fs=require('node:fs'),{performance}=require('node:perf_hooks')
const {db,init4,compose,ScriptureSync}=require('./shared.cjs')
const {pair,cues,at}=ScriptureSync
const state=init4(new Date('2026-12-23T12:00:00Z'),'America/Toronto')
const counts={chapters:0,versePairs:0,seeks:0,layouts:0,longChapters:0}
let chinese,english
for(let b=1;b<=66;b++){
 const [zh,en]=JSON.parse(fs.readFileSync('../../xishuipang-flat/lib/scripture/text/book'+String(b).padStart(2,'0')+'.bts','utf8'))
 assert.deepEqual(zh,db.scripture[0][b-1]);assert.deepEqual(en,db.scripture[2][b-1])
 for(let c=1;c<=zh.length;c++){
  const rows=pair(zh[c-1],en[c-1],b,c);counts.chapters++;counts.versePairs+=rows.length
  for(const lang of ['zh','en']){
   const timings=cues(rows,lang)
   assert.equal(timings[0].start,0)
   for(let i=0;i<timings.length;i++){
    const t=timings[i],end=timings[i+1]?.start??1
    assert(end>t.start);assert.equal(at(timings,(t.start+end)/2,1),t.verse)
   }
   if(b===19&&c===119){if(lang==='zh')chinese=timings;else english=timings}
  }
 }
}
assert.equal(counts.chapters,1189)
assert.equal(chinese.length,176);assert.equal(english.length,176)
let start=performance.now()
for(let i=0;i<1000000;i++){
 const n=at(i%2?chinese:english,(i*7817)%90001/100,900)
 assert(n>=1&&n<=176);counts.seeks++
}
const seekMs=performance.now()-start
const trials=[],long=[]
const pages=['home','issue','profile','listen','listen','listen','study','listen','listen','study','listen','player']
const ids=[db.recordings[0].id,'b-19-23','web-19-23'],offline=Object.fromEntries(ids.map(id=>[id,true]))
for(let i=0;i<1200;i++){
 const page=pages[i%pages.length],W=[374,390,768,834,1024,1440][Math.floor(i/12)%6]
 const large=page==='study' && Math.floor(i/12)%4===0
 const audioTab=[1,0,4,2,3,5][[3,4,5,7,8,10].indexOf(i%12)]??1
 const s={...state,page,vol:85,showMini:false,audioTab,parallel:true,book:19,chapter:large?119:23,
   current:ids[0],offline,liked:ids,recent:ids}
 const t=performance.now()
 const m=compose(s,db,W,960)
 const dt=performance.now()-t
 counts.layouts++;(large?long:trials).push(dt)
 if(large){counts.longChapters++;assert.equal(Object.keys(m.verseRows).length,176)}
 const actions=m.main.filter(e=>e.type==='hit').map(e=>e.act)
 const txt=m.main.filter(e=>e.type==='text').map(e=>e.t)
 if(page==='issue'&&W>=768)assert.equal(txt.filter(t=>t==='本期目录').length,1)
 if(page==='profile')assert(!txt.some(t=>['继续读经','有声溪水旁','打开圣经'].includes(t)))
 if(page==='listen'&&audioTab===1)assert.equal(actions.filter(a=>a==='play:'+ids[0]).length,1)
 if(page==='listen'&&audioTab===0)assert(!actions.some(a=>/^play:(pod-|b-|web-)/.test(a)))
 if(page==='listen'&&audioTab===5)for(let id of ids)assert(actions.includes('play:'+id))
}
function stats(a){
 a.sort((x,y)=>x-y)
 const ms=q=>+a[Math.floor((a.length-1)*q)].toFixed(2)
 return {p50:ms(.5),p95:ms(.95),max:ms(1)}
}
const result={scope:'Node CPU layout and cue lookup, no device or network',...counts,seekMs:+seekMs.toFixed(1),layoutMs:stats(trials),psalm119Ms:stats(long)}
console.log(JSON.stringify(result,null,2))
fs.writeFileSync('stress-results.json',JSON.stringify(result,null,2)+'\n')
