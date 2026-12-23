import assert from 'node:assert/strict'
import {cached,initCache} from './dist/cache.js'
import Fastify from 'fastify'
import mercurius from 'mercurius'
import {typeDefs} from './dist/schema.js'
import {resolvers} from './dist/resolvers.js'
delete process.env.REDIS_URL
let reads=0
const cache=await initCache()
const read=()=>cached('example',async()=>{reads++;return {value:'published'}})
await Promise.all(Array.from({length:100},read));await read()
assert.equal(reads,1)
process.env.CATALOG_REVISION='test-'+process.pid
await read();assert.equal(reads,2)
await assert.rejects(cached('retry',async()=>{throw Error('retry')}))
assert.equal(await cached('retry',async()=>3),3)
for(let i=0;i<513;i++)await cache.set('x'+i,String(i),5)
assert.equal(await cache.get('x0'),null);assert.equal(await cache.get('x512'),'512')
await cache.set('short','old',0.005);await new Promise(r=>setTimeout(r,20))
assert.equal(await cache.get('short'),null)
cache.get=cache.set=async()=>{throw Error('cache unavailable')}
assert.equal((await read()).value,'published')
const app=Fastify(),{Mutation,...readOnly}=resolvers
await app.register(mercurius,{schema:typeDefs.replace(/type Mutation\s*\{[\s\S]*?\}/,''),resolvers:readOnly})
const result=await app.graphql('{ __schema { mutationType { name } } }')
assert.equal(result.data.__schema.mutationType,null)
await app.close()
console.log('PASS server: 100 concurrent reads → 1 loader, revision, expiry, eviction, failure fallback and guest-only schema')
