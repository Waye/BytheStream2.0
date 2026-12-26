import lengths from '../generated/lengths.json'

export type Mark = { line: boolean; highlight: boolean }
export type Note = {
  id: string
  key: string
  b: number
  c: number
  v: number
  quote: string
  body: string
  device: string
  ts: number
  version: string
}
export type List = { id: string; name: string; tracks: string[] }
export type Weather = 'ip' | 'clock' | 'toronto' | 'local' | 'snow' | 'rain' | 'wind' | 'clear'
export function fresh(deviceLabel: string) {
  return {
    deviceLabel,
    fav: [] as string[],
    liked: [] as string[],
    playlists: [] as List[],
    recent: [] as string[],
    notes: [] as Note[],
    marks: {} as Record<string, Mark>,
    positions: {} as Record<string, number>,
    queue: [] as string[],
    current: '',
    duration: 0,
    book: 19,
    chapter: 23,
    verse: 1,
    parallel: true,
    voice: 'zh' as 'zh' | 'en',
    follow: true,
    version: 0,
    theme: 0,
    size: 1,
    trad: false,
    miniFolded: false,
    prefersStill: false,
    weatherSource: 'clock' as Weather,
    haptics: true,
    lightTouch: false,
    preferOffline: false,
    repeat: 0,
    shuffle: false,
    rate: 1,
  }
}
export type Personal = ReturnType<typeof fresh>
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
function check(ok: unknown): asserts ok {
  if (!ok) throw Error('本地资料格式有误，原件已保留')
}
const str = (x: unknown) => (typeof x === 'string' ? x : '')
const num = (v: unknown, low: number, high: number, d: number) =>
  typeof v === 'number' && Number.isInteger(v) && v >= low && v <= high ? v : d
const valid = (b: number, c: number, v: number) =>
  Number.isInteger(v) && v > 0 && v <= (lengths[b - 1]?.[c - 1] || 0)
export function mediaID(item: unknown) {
  if (record(item)) {
    const id = str(item.id)
    return item.volume && id && !id.includes(':') && id !== 'welcome' ? String(item.volume) + ':' + id : id
  }
  return str(item)
}
const safeID = (id: string) =>
  /^(?:welcome|pod-[\w-]+|(?:b|web)-\d+-\d+|\d+:[^/\\\x00-\x1f]{1,256})$/.test(id)
function ids(x: unknown) {
  if (x === undefined) return []
  check(Array.isArray(x))
  return [...new Set(x.map(mediaID).filter(safeID))]
}
function lists(value: unknown): List[] {
  if (value === undefined) return []
  check(Array.isArray(value))
  return value.map((p, i) => {
    check(record(p) && str(p.name).trim() && Array.isArray(p.tracks))
    return { id: str(p.id) || 'import-' + i + '-' + str(p.name), name: str(p.name), tracks: ids(p.tracks) }
  })
}
export function backup(data: Personal) {
  return JSON.stringify({ format: 'stream-reader', schema: 1, data })
}
export function decode(raw: string, device: string): Personal {
  check(raw.length > 0 && raw.length <= 16 * 1024 * 1024)
  const wrapper: unknown = JSON.parse(raw)
  check(record(wrapper) && wrapper.format === 'stream-reader' && wrapper.schema === 1 && record(wrapper.data))
  const d = wrapper.data,
    out = fresh(str(d.deviceLabel) || device)
  check('notes' in d || 'marks' in d || 'fav' in d || 'playlists' in d || 'liked' in d)
  for (const k of [
    'haptics',
    'lightTouch',
    'prefersStill',
    'preferOffline',
    'trad',
    'miniFolded',
    'parallel',
    'follow',
    'shuffle',
  ] as const) {
    if (typeof d[k] === 'boolean') out[k] = d[k]
  }
  for (const k of ['fav', 'liked', 'queue', 'recent'] as const) out[k] = ids(d[k])
  out.playlists = lists(d.playlists)
  out.current = out.queue.includes(str(d.current)) ? str(d.current) : out.queue[0] || ''
  if (
    out.current === d.current &&
    typeof d.duration === 'number' &&
    Number.isFinite(d.duration) &&
    d.duration > 0
  )
    out.duration = d.duration
  out.theme = num(d.theme, 0, 6, 0)
  out.size = num(d.size, 0, 3, 1)
  out.version = num(d.version, 0, 4, 0)
  out.repeat = num(d.repeat, 0, 2, 0)
  out.rate = typeof d.rate === 'number' && d.rate >= 0.5 && d.rate <= 2 ? d.rate : 1
  out.voice = d.voice === 'en' ? 'en' : 'zh'
  if (['ip', 'local', 'toronto', 'clock', 'rain', 'snow', 'wind', 'clear'].includes(str(d.weatherSource)))
    out.weatherSource = d.weatherSource as Weather
  out.book = num(d.book, 1, 66, 19)
  out.chapter = num(d.chapter, 1, lengths[out.book - 1].length, 1)
  out.verse = num(d.verse, 1, lengths[out.book - 1][out.chapter - 1], 1)
  if (record(d.positions))
    for (const [k, v] of Object.entries(d.positions))
      if (safeID(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) out.positions[k] = v
  check(d.marks === undefined || record(d.marks))
  for (const [key, m] of Object.entries(d.marks || {})) {
    const [b, c, v] = key.split('.').map(Number)
    check(record(m) && valid(b, c, v) && key === [b, c, v].join('.'))
    out.marks[key] = { line: m.line === true, highlight: m.highlight === true }
  }
  check(d.notes === undefined || Array.isArray(d.notes))
  out.notes = (d.notes || []).map((note: unknown, i: number) => {
    check(record(note))
    const b = Number(note.b),
      c = Number(note.c),
      v = Number(note.v),
      body = str(note.body)
    check(valid(b, c, v) && body.trim())
    const key = [b, c, v].join('.'),
      ts = Number(note.ts) || 0
    return {
      b,
      c,
      v,
      key,
      ts,
      body,
      id: str(note.id) || [key, ts, i, body].join('-'),
      quote: str(note.quote),
      device: str(note.device) || out.deviceLabel,
      version: str(note.version),
    }
  })
  return out
}
export function legacy(get: (key: string) => string | null, device: string) {
  const read = (k: string) => JSON.parse(get(k) || 'null')
  const prefs = read('stream05-preferences') || read('stream04-preferences')
  const journal = read('stream05-journal'),
    old = journal ? null : read('stream04-journal')
  const audio = read('xsp_audio_favs_v1'),
    saved = read('stream.personal.playlists.v1')
  if (!prefs && !journal && !old && !audio && !saved) return fresh(device)
  if (journal) check(record(journal) && Array.isArray(journal.notes) && record(journal.marks))
  const data = {
    ...prefs,
    ...journal,
    notes: journal?.notes || Object.values(old || {}),
    liked: [...ids(prefs?.liked), ...ids(audio?.items || audio?.ids)],
    playlists: [...(prefs?.playlists || []), ...(saved || [])],
  }
  return decode(JSON.stringify({ format: 'stream-reader', schema: 1, data }), device)
}
export function merge(a: Personal, b: Personal) {
  const union = (x: string[], y: string[]) => [...new Set([...x, ...y])]
  const notes = [...a.notes]
  const byId = new Map(notes.map((n) => [n.id, n]))
  for (const n of b.notes) {
    let id = n.id
    let conflict = 0
    while (byId.has(id)) {
      const existing = byId.get(id)!
      if (
        existing.body === n.body &&
        existing.key === n.key &&
        existing.device === n.device &&
        existing.ts === n.ts
      )
        break
      id = n.id + '-import-' + n.ts + '-' + ++conflict
    }
    if (!byId.has(id)) {
      const saved = { ...n, id }
      byId.set(id, saved)
      notes.push(saved)
    }
  }
  const marks = { ...a.marks }
  for (const [k, m] of Object.entries(b.marks))
    marks[k] = { line: m.line || !!marks[k]?.line, highlight: m.highlight || !!marks[k]?.highlight }
  const lists = a.playlists.slice()
  for (const p of b.playlists) {
    const i = lists.findIndex((t) => t.id === p.id || t.name === p.name)
    if (i < 0) lists.push(p)
    else lists[i] = { ...lists[i], tracks: union(lists[i].tracks, p.tracks) }
  }
  return {
    ...b,
    deviceLabel: a.deviceLabel,
    weatherSource: a.weatherSource,
    current: a.current || b.current,
    duration: a.current ? a.duration : b.duration,
    rate: a.current ? a.rate : b.rate,
    queue: union(a.queue, b.queue),
    notes,
    marks,
    playlists: lists,
    fav: union(a.fav, b.fav),
    liked: union(a.liked, b.liked),
    positions: { ...b.positions, ...a.positions },
    recent: union(a.recent, b.recent),
  }
}
