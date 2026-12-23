import type { ContentItem } from '../store'
import type { Voice } from './sync'
import books from './books.json'
import web from './english-web.json'
import episodes from './sermons.json'

export const sermons = episodes.map(e => ({
  ...e, volume: 0, mins: 0, category: '主日信息',
}))
const archive = new Map(sermons.map(e => [e.id, e]))
export { books }
export const extension = (id: string) => /\.m4a$/i.test(archive.get(id)?.url || '') ? '.m4a' : '.mp3'
export const chapters = (b: number) => web[b-1]?.files.length || 0
export function chapter(b: number, c: number, voice: Voice): ContentItem {
  if (!Number.isInteger(c) || c < 1 || c > chapters(b)) throw Error('章节不存在')
  return {
    id: (voice === 'en' ? 'web-' : 'b-') + b + '-' + c,
    title: books[b-1] + ' ' + c + (b === 19 ? ' 篇' : ' 章'),
    author: voice === 'en' ? 'WEB · English' : '和合本 · 国语',
    volume: 0, mins: 0, category: '有声圣经'
  }
}
export function parseChapter(id: string) {
  const m = /^(web|b)-([1-9]\d?)-([1-9]\d{0,2})$/.exec(id)
  if (!m || +m[3] > chapters(+m[2])) return
  const voice: Voice = m[1] === 'web' ? 'en' : 'zh'
  return { b: +m[2], c: +m[3], voice }
}
export function itemFor(id: string): ContentItem | undefined {
  const a = parseChapter(id)
  return a ? chapter(a.b, a.c, a.voice) : archive.get(id)
}
export async function remote(id: string) {
  const e = archive.get(id)
  if (e) return e.url
  const a = parseChapter(id)
  if (!a) throw Error('未收录此音频')
  const { b, c, voice } = a
  const entry = web[b-1]
  if (voice === 'en') return 'https://ebible.org/eng-web/audio/' + encodeURIComponent(entry.dir) + '/' + encodeURIComponent(entry.files[c-1])
  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 15000)
  try {
    const res = await fetch('https://bible.fhl.net/json/au.php?version=0&bid='+b+'&chap='+c+'&gb=1', { signal: ctl.signal })
    if (!res.ok) throw Error('无法连接信望爱')
    const data = await res.json(), file = data.record?.[0]?.mp3 || data.mp3
    if (typeof file !== 'string' || !file) throw Error('暂无国语录音')
    // React Native's URL polyfill does not implement all URL accessors.
    if (/[\\\r\n]/.test(file)) throw Error('无效的音频链接')
    if (/^(?:https?:)?\/\/(?:[\w-]+\.)*fhl\.net\//i.test(file))
      return file.replace(/^(?:https?:)?\/\//i,'https://')
    if (file.includes(':') || file.startsWith('//')) throw Error('不支持此录音来源')
    return 'https://bible.fhl.net/' + file.replace(/^\//,'')
  } finally { clearTimeout(timer) }
}
