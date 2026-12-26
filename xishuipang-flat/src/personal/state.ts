import { Platform } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { fresh, legacy, decode, merge, backup, Personal } from './model'
import * as db from './db'

export const uid = () => Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9)
const device = Platform.OS + ' · ' + uid().slice(-5).toUpperCase()
export const usePrefs = create<Personal>(() => fresh(device))
export const prefs = usePrefs.getState
export const change = usePrefs.setState
export const useSession = create(() => ({ tab: 0, full: false, ready: false, error: '', sleep: 0, focus: 0 }))
export const session = useSession.setState
export const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((x) => x !== id) : [id, ...list]
let start: Promise<void> | undefined
let writes = Promise.resolve()
let silent = false
function enqueue(data: Personal, copy = false) {
  const next = writes.then(() => db.write(backup(data), copy))
  writes = next.catch(() => session({ error: '本机保存失败，先导出资料并检查剩余空间或其他窗口。' }))
  return next
}
export function initialize() {
  if (!start)
    start = (async () => {
      const raw = await db.read()
      if (raw !== null) change(decode(raw, device))
      else {
        const keys = [
          'stream04-preferences',
          'stream05-preferences',
          'stream04-journal',
          'stream05-journal',
          'xsp_audio_favs_v1',
          'stream.personal.playlists.v1',
        ]
        const values =
          Platform.OS === 'web'
            ? new Map(keys.map((k) => [k, localStorage.getItem(k)]))
            : new Map(await AsyncStorage.multiGet(keys))
        change(legacy((k) => values.get(k) ?? null, device))
        await db.write(backup(prefs()))
      }
      usePrefs.subscribe((s) => {
        if (!silent) void enqueue(s)
      })
      session({ ready: true })
    })().catch(() => session({ ready: true, error: '无法读取本机资料，本次更改仅在内存中，已保留原件。' }))
  return start
}
export async function transfer(input?: string) {
  const raw = input ?? (await db.previous())
  if (!raw) throw Error('没有备份')
  const incoming = decode(raw, device)
  const data = input ? merge(prefs(), incoming) : incoming
  await enqueue(data, true)
  silent = true
  try {
    change(data)
  } finally {
    silent = false
  }
  return data
}
