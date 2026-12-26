// Native platforms resolve db.native.ts. The web build needs no WASM or isolation headers.
const key = 'stream.reader.v1'
let last: string | null = null
export async function read() {
  last = localStorage.getItem(key)
  return last
}
export async function write(raw: string, backup = false) {
  if (localStorage.getItem(key) !== last) throw Error('其他窗口已修改，请重新载入')
  if (backup && last) localStorage.setItem(key + '.previous', last)
  localStorage.setItem(key, raw)
  last = raw
}
export async function previous() {
  return localStorage.getItem(key + '.previous')
}
