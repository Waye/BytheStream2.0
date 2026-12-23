import Redis from 'ioredis';

interface CacheAdapter {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSec: number): Promise<void>;
  del(key: string): Promise<void>;
}
class MemoryCache implements CacheAdapter {
  private store = new Map<string, { value: string; expires: number; bytes: number }>();
  private bytes = 0;
  async get(key: string) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() >= entry.expires) { await this.del(key); return null; }
    this.store.delete(key);
    this.store.set(key,entry);
    return entry.value;
  }
  async set(key: string, value: string, ttlSec: number) {
    const bytes = Buffer.byteLength(value) + Buffer.byteLength(key);
    this.del(key);
    if (bytes > 2 * 1024 * 1024 || ttlSec <= 0) return;
    this.store.set(key,{ value, expires: Date.now()+1000*ttlSec, bytes });
    this.bytes += bytes;
    while (this.store.size > 512 || this.bytes > 32*1024*1024) {
      this.del(this.store.keys().next().value!);
    }
  }
  async del(key: string) {
    this.bytes -= this.store.get(key)?.bytes || 0;
    this.store.delete(key);
  }
}
class RedisCache implements CacheAdapter {
  private redis: Redis;
  private fallback = new MemoryCache();
  constructor(url: string) {
    this.redis = new Redis(url, {
      lazyConnect:true, connectTimeout:1500, commandTimeout:350,
      maxRetriesPerRequest:0, enableOfflineQueue:false,
      retryStrategy: attempt => Math.min(30000,attempt*1000)
    });
    this.redis.on('error',()=>{}); // A Redis outage must not interrupt public reading.
  }
  async connect() { await this.redis.connect(); }
  async get(key: string) {
    try { return await this.redis.get(key); } catch { return this.fallback.get(key); }
  }
  async set(key: string,value: string,ttl: number) {
    try { await this.redis.set(key,value,'EX',ttl); }
    catch { await this.fallback.set(key,value,Math.min(ttl,60)); }
  }
  async del(key: string) {
    await this.fallback.del(key);
    try { await this.redis.del(key); } catch {}
  }
  close() { this.redis.disconnect(); }
}
let cache: CacheAdapter = new MemoryCache();
export async function initCache(): Promise<CacheAdapter> {
  if(cache instanceof RedisCache) cache.close();
  const url = process.env.REDIS_URL;
  if(!url) return (cache=new MemoryCache());
  const rc = new RedisCache(url);
  try { await rc.connect(); }
  catch { console.warn('Redis unavailable, using bounded local fallback while reconnecting'); }
  return (cache=rc);
}
export function getCache(): CacheAdapter { return cache; }
const pending = new Map<string,Promise<unknown>>();
// Public content only. Rotate the revision after a new issue or correction is published.
export async function cached<T>(key:string,fetcher:()=>Promise<T>,ttl=300): Promise<T> {
  const id = ['stream',process.env.MONGO_DB||'Xishuipang',process.env.CATALOG_REVISION||'1',key].join(':');
  const current = pending.get(id);
  if (current) return current as Promise<T>;
  const task = (async()=>{
    const hit = await cache.get(id).catch(()=>null);
    if (hit) {
      try { return JSON.parse(hit) as T; } catch { await cache.del(id).catch(()=>{}); }
    }
    const data = await fetcher();
    if(data!=null && !(Array.isArray(data)&&!data.length)) {
      const raw=JSON.stringify(data);
      if (raw && Buffer.byteLength(raw)<=2*1024*1024) await cache.set(id,raw,ttl).catch(()=>{});
    }
    return data;
  })();
  pending.set(id,task);
  try { return await task; } finally { pending.delete(id); }
}
