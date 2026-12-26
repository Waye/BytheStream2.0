import type { Personal } from './model'

// Only this small subset changes during continuous playback and verse following.
// The normal profile and all exported backups remain independently readable.
const keys = [
  'positions',
  'duration',
  'current',
  'queue',
  'recent',
  'rate',
  'book',
  'chapter',
  'verse',
] as const
const frequent = new Set<string>(keys)
export function changedFields(prev: Personal, next: Personal) {
  let changed = false
  for (const k of Object.keys(next) as (keyof Personal)[]) {
    if (prev[k] === next[k]) continue
    if (!frequent.has(k)) return 'profile'
    changed = true
  }
  return changed ? 'progress' : 'none'
}
export function progress(data: Personal) {
  return JSON.stringify(Object.fromEntries(keys.map((k) => [k, data[k]])))
}
// Decode the combined document with the usual schema validator on startup.
// Never let a corrupt checkpoint hide notes, highlights or personal preferences.
export function combine(raw: string | null, partial: string | null) {
  if (!raw || !partial) return raw
  const profile = JSON.parse(raw)
  if (profile?.format !== 'stream-reader' || profile.schema !== 1 || !profile.data) return raw
  try {
    const update = JSON.parse(partial)
    if (!keys.every((k) => k === 'duration' || Object.prototype.hasOwnProperty.call(update, k))) return raw
    if (!Array.isArray(update.queue) || !Array.isArray(update.recent)) return raw
    for (const k of keys) profile.data[k] = update[k] ?? (k === 'duration' ? 0 : profile.data[k])
    return JSON.stringify(profile)
  } catch {
    return raw
  }
}
