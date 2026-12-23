const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const path=require('node:path')
let requests=0,now=1,offline=false
const context=vm.createContext({URL,AbortController,setTimeout,clearTimeout,Date:{now:()=>now},fetch:async(_,options)=>{
 requests++
 const {variables}=JSON.parse(options.body)
 if(offline)throw Error('offline')
 await new Promise(resolve=>setImmediate(resolve))
 return {ok:true,json:async()=>({data:{article:{...variables,title:'T'},volumes:[1]}})}
}})
const source=name=>fs.readFileSync(path.join(__dirname,'../../design/stream-05/source',name+'.js'),'utf8')
vm.runInContext(source('data')+source('layout')+'\n;globalThis.test={gql,graphCache,graphPending,lines,lineMemo,size:()=>graphBytes}',context)
async function check(){
 const {gql,graphCache,graphPending,lines,lineMemo,size}=context.test
 const get=()=>gql('article',{v:85,slug:'1_prayer_s'})
 const all=await Promise.all(Array.from({length:100},get))
 assert.equal(requests,1);all[0].article.title='changed';assert.equal(all[1].article.title,'T')
 assert.equal((await gql('article',{slug:'1_prayer_s',v:85})).article.title,'T')
 assert.equal(requests,1)
 await gql('article',{v:85,slug:'1_prayer_t'});assert.equal(requests,2)
 offline=true;assert.equal((await get()).article.title,'T')
 now+=300001;await assert.rejects(get,/offline/);assert.equal(graphPending.size,0)
 offline=false;await get();assert.equal(requests,4)
 await gql('search',{q:'private test'});assert(![...graphCache.keys()].join('').includes('private test'))
 for(let i=0;i<100;i++)await gql('volume',{v:i,c:'simplified'})
 assert.equal(graphCache.size,48)
 for(let i=0;i<30;i++)await gql('article',{v:i,slug:'x'.repeat(50000)})
 assert(size()<=2097152&&graphCache.size<30)
 // Simulate a deadline without waiting in real time. Only the catalog retries,
 // and concurrent readers must share that retry as well as the first request.
 const deadlines=[]
 const slow=vm.createContext({URL,AbortController,clearTimeout,setTimeout:(fn,delay)=>{deadlines.push(delay);fn()},
  fetch:async(_,options)=>{throw options.signal.reason}})
 vm.runInContext(source('data')+'\n;globalThis.read=gql',slow)
 const failed=await Promise.allSettled(Array.from({length:100},()=>slow.read('volumes')))
 assert(failed.every(x=>x.status==='rejected'&&x.reason.name==='AbortError'))
 assert.deepEqual(deadlines,[20000,20000])
 await assert.rejects(slow.read('article'),{name:'AbortError'})
 assert.deepEqual(deadlines,[20000,20000,6000])
 slow.fetch=async()=>({ok:true,json:async()=>({data:{latestVolume:86}})})
 assert.equal((await slow.read('volumes')).latestVolume,86)
 const wrap=()=>lines('我们在天上的父啊！',90,18)
 const text=wrap().join('');wrap().pop();assert.equal(wrap().join(''),text)
 for(let i=0;i<1000;i++)lines(String(i),55,22)
 assert.equal(lineMemo.size,384)
 console.log('PASS client: 100 concurrent reads → 1 request, isolated copies, TTL, script variants, no saved searches, limits, offline and retry')
}
check().catch(e=>{console.error(e);process.exitCode=1})
