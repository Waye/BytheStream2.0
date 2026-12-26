export type Voice = 'zh' | 'en'
export type Pair = { v: number; zh: string; en: string }
export type Cue = { verse: number; start: number }
export function pair(zh: string[], en: string[], book: number, chapter: number): Pair[] {
  const rows = []
  for (let i = 0; i < Math.max(zh.length, en.length); i++) {
    let english = (en[i] || '').trim()
    // ASV combines the closing greeting in 3 John and moves the shore line to Rev 13.
    if (book === 64 && chapter === 1 && i === 13) english = english.split(' Peace be unto thee.')[0]
    if (book === 64 && chapter === 1 && i === 14)
      english = (en[13] || '').match(/Peace be unto thee\..*$/)?.[0] || ''
    if (book === 66 && chapter === 12 && i === 17) english = '〔ASV 见启示录 13:1〕'
    rows.push({ v: i + 1, zh: (zh[i] || '').trim(), en: english })
  }
  return rows
}
function weight(s: string, lang: Voice) {
  if (!s || s.startsWith('〔')) return 0
  const units =
    lang === 'en'
      ? (s.match(/[a-z]+(?:['’-][a-z]+)*/gi) || []).length
      : s.replace(/[^\u3400-\u9fff\da-z]/gi, '').length
  const pauses = (s.match(/[，、。；：？！,.;:?!]/g) || []).length
  return Math.max(0.4, units / (lang === 'en' ? 2.65 : 4.1) + pauses * 0.21 + 0.44)
}
// Normalized positions make a seek or a speed change independent of wall time.
export function cues(rows: Pair[], lang: Voice): Cue[] {
  let total = 0
  const starts = []
  for (const r of rows) {
    const time = weight(r[lang], lang)
    if (!time) continue
    starts.push({ verse: r.v, start: total })
    total += time + (starts.length === 1 ? 2.6 : 0)
  }
  return starts.map((p) => ({ verse: p.verse, start: p.start / total }))
}
export function at(starts: Cue[], seconds: number, duration: number): number {
  if (!starts.length || !(duration > 0) || !Number.isFinite(duration) || !Number.isFinite(seconds)) return 0
  let low = 0,
    high = starts.length
  const p = Math.max(0, seconds / duration)
  while (low + 1 < high) {
    const mid = (low + high) >> 1
    if (starts[mid].start <= p) low = mid
    else high = mid
  }
  return starts[low].verse
}
