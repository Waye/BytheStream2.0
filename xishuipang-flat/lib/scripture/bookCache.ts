// Share concurrent reads. Keep only the most recently used books on small devices.
export function cacheBooks<T>(read: (id: number) => Promise<T>, limit = 3) {
  const cache = new Map<number, Promise<T>>()
  return (id: number) => {
    const existing = cache.get(id)
    if (existing) {
      cache.delete(id)
      cache.set(id, existing)
      return existing
    }
    const result = read(id).catch((error) => {
      if (cache.get(id) === result) cache.delete(id)
      throw error
    })
    cache.set(id, result)
    if (cache.size > limit) cache.delete(cache.keys().next().value!)
    return result
  }
}
