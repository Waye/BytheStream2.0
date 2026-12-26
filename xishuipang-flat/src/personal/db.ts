import { combine } from './checkpoint'

// Use an independent, bounded number of keys so a progress tick never rewrites the journal.
const key = 'stream.reader.v1'
const cursor = key + '.progress'
let last: string | null = null,
  checkpoint: string | null = null
export async function read() {
  last = localStorage.getItem(key)
  checkpoint = localStorage.getItem(cursor)
  return combine(last, checkpoint)
}
function guard() {
  if (localStorage.getItem(cursor) !== checkpoint || localStorage.getItem(key) !== last)
    throw Error('其他窗口已修改，请重新载入')
}
export async function saveProgress(raw: string) {
  guard()
  localStorage.setItem(cursor, raw)
  checkpoint = raw
}
export async function write(raw: string, backup = false) {
  guard()
  if (backup && last) localStorage.setItem(key + '.previous', combine(last, checkpoint)!)
  // Remove the old cursor before replacing its parent. On quota failure put it back.
  if (checkpoint) localStorage.removeItem(cursor)
  try {
    localStorage.setItem(key, raw)
  } catch (error) {
    if (checkpoint) localStorage.setItem(cursor, checkpoint)
    throw error
  }
  last = raw
  checkpoint = null
}
export async function previous() {
  return localStorage.getItem(key + '.previous')
}
