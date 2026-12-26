import type { NormalizedCacheObject } from '@apollo/client'

// Only retain complete public query results. The snapshot never needs the user's
// account, search history or expiring media URLs, even if they are in memory.
const allow = /^(volumes|volume|article|articlesByVolume|audioEpisodes)(?:\(|$)/
const fields =
  /^(id|__typename|slug|volume|title|author|category|mins|firstImage|content|subtitle|count|coverImage|coverSlug|durationSeconds)$/
export function publicSnapshot(source: NormalizedCacheObject, limit = 440000): NormalizedCacheObject {
  const root = source.ROOT_QUERY || {}
  const query: NonNullable<NormalizedCacheObject[string]> = { __typename: 'Query' }
  const result: NormalizedCacheObject = { ROOT_QUERY: query }
  let used = 100
  const keys = Object.keys(root)
    .filter((k) => allow.test(k))
    .reverse()
  keys.sort((a, b) => Number(b.startsWith('volumes(')) - Number(a.startsWith('volumes(')))
  for (const key of keys) {
    if (limit - used < 32) break
    const refs = root[key]
    if (!refs) continue
    const batch: NormalizedCacheObject = {}
    let cost = JSON.stringify([key, refs]).length + 2
    let complete = true
    for (const ref of Array.isArray(refs) ? refs : [refs]) {
      const id = ref?.__ref
      if (typeof id !== 'string' || !/^(Volume|Article|AudioEpisode):/.test(id) || !source[id]) {
        complete = false
        break
      }
      if (result[id] || batch[id]) continue
      const entity = Object.fromEntries(Object.entries(source[id]!).filter(([k]) => fields.test(k)))
      // A long article can be larger than the whole budget. Skip it before
      // stringifying its paragraphs, but still try smaller catalog entries.
      if (Array.isArray(entity.content)) {
        let remaining = limit - used - cost
        for (const paragraph of entity.content) {
          remaining -= typeof paragraph === 'string' ? paragraph.length : 0
          if (remaining < 0) break
        }
        if (remaining < 0) {
          complete = false
          break
        }
      }
      cost += JSON.stringify([id, entity]).length + 2
      if (cost + used > limit) break
      batch[id] = entity
    }
    if (!complete || used + cost > limit) continue
    used += cost
    Object.assign(result, batch)
    query[key] = refs
  }
  return result
}

type Storage = {
  getItem(key: string): Promise<string | null>
  setItem(key: string, raw: string): Promise<void>
  removeItem(key: string): Promise<void>
}

// Defer extraction until a burst of public queries has settled. Serial writes
// prevent a slow in-flight save from resurrecting a cleared snapshot.
export function catalogDisk(
  key: string,
  storage: Storage,
  extract: () => NormalizedCacheObject,
  delay = 1200,
) {
  let last: string | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let pending = Promise.resolve()
  return {
    async restore() {
      try {
        last = await storage.getItem(key)
        if (last) return publicSnapshot(JSON.parse(last))
      } catch {
        console.warn('无法恢复期刊缓存，将重新读取。')
      }
    },
    schedule() {
      clearTimeout(timer)
      timer = setTimeout(() => {
        pending = pending
          .then(async () => {
            const raw = JSON.stringify(publicSnapshot(extract()))
            if (raw === last) return
            await storage.setItem(key, raw)
            last = raw
          })
          .catch(() => console.warn('无法写入期刊缓存，保留内存中的内容。'))
      }, delay)
    },
    clear() {
      clearTimeout(timer)
      pending = pending
        .then(async () => {
          last = null
          await storage.removeItem(key)
        })
        .catch(() => console.warn('无法清除期刊缓存。'))
      return pending
    },
  }
}
