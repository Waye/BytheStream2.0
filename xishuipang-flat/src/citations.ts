import books from '../lib/scripture/books.json'
import lengths from './generated/lengths.json'
import { hant } from './generated/edition.json'
const short =
  '创 出 利 民 申 书 士 得 撒上 撒下 王上 王下 代上 代下 拉 尼 斯 伯 诗 箴 传 歌 赛 耶 哀 结 但 何 珥 摩 俄 拿 弥 鸿 哈 番 该 亚 玛 太 可 路 约 徒 罗 林前 林后 加 弗 腓 西 帖前 帖后 提前 提后 多 门 来 雅 彼前 彼后 约一 约二 约三 犹 启'.split(
    ' ',
  )
const refs: Record<string, number> = {}
books.forEach((name, i) => {
  for (const n of [name, short[i], name.replace(/记([上下])$/, '$1')]) {
    refs[n] = refs[Array.from(n, (x) => (hant as Record<string, string>)[x] || x).join('')] = i + 1
  }
})
const num = '([0-9〇零一二三四五六七八九十百两]+)'
const re = new RegExp(
  '(' +
    Object.keys(refs)
      .sort((a, b) => b.length - a.length)
      .join('|') +
    ')[》」]?\\s*第?\\s*' +
    num +
    '\\s*(?:[:：﹕]\\s*' +
    num +
    '|[篇章](?:\\s*第?' +
    num +
    '[节節]?)?)',
  'gu',
)
function parse(t: string) {
  if (/^\d+$/.test(t)) return +t
  let sum = 0,
    n = 0
  for (const ch of t) {
    if (ch === '百' || ch === '十') {
      sum += (n || 1) * (ch === '百' ? 100 : 10)
      n = 0
    } else n = n * 10 + '〇一二三四五六七八九'.indexOf(ch.replace('零', '〇').replace('两', '二'))
  }
  return sum + n
}
export function references(s: string) {
  const found = new Map<string, [number, number, number]>()
  for (const m of s.normalize('NFKC').matchAll(re)) {
    const b = refs[m[1]],
      c = parse(m[2]),
      v = parse(m[3] || m[4] || '1')
    if (v > 0 && v <= (lengths[b - 1][c - 1] || 0)) found.set(books[b - 1] + ' ' + c + ':' + v, [b, c, v])
  }
  return [...found.entries()]
}
