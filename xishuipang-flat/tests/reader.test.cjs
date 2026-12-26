const { test } = require('node:test')
const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
function load(file) {
  const mod = { exports: {} }
  const js = buildSync({
    entryPoints: [file],
    format: 'cjs',
    platform: 'node',
    bundle: true,
    write: false,
    packages: 'external',
  }).outputFiles[0].text
  Function('module', 'exports', 'require', js)(mod, mod.exports, require)
  return mod.exports
}
const { fresh, legacy, decode, backup, merge } = load('src/personal/model.ts')
const { references } = load('src/citations.ts')
const note = { id: 'one', b: 19, c: 23, v: 1, ts: 1234, device: 'iPhone', quote: '节选', body: '第一次默想' }
test('WebView and older Expo migration, round-trip, idempotency, collisions', () => {
  const keys = {
    'stream05-preferences': {
      deviceLabel: 'iPhone',
      fav: ['85:11_li_s'],
      liked: ['welcome'],
      book: 43,
      chapter: 3,
      verse: 16,
      queue: ['web-19-23', 'welcome'],
      positions: { 'web-19-23': 44 },
      current: 'web-19-23',
      rate: 1.5,
      theme: 6,
      playlists: [{ id: '1', name: '通勤', tracks: ['welcome'] }],
    },
    'stream05-journal': {
      notes: [note, { ...note, id: 'two', body: '第二次默想' }],
      marks: { '19.23.1': { line: true } },
    },
    'stream.personal.playlists.v1': [{ name: '周日', tracks: [{ id: '11_li_s', volume: 85 }] }],
    xsp_audio_favs_v1: { items: [{ id: 'b-19-23', volume: 0 }] },
  }
  const data = legacy((k) => JSON.stringify(keys[k]), 'OPPO')
  assert.deepEqual(decode(backup(data), 'WEB'), data)
  assert.equal(data.playlists[1].tracks[0], '85:11_li_s')
  assert.deepEqual(data.liked, ['welcome', 'b-19-23'])
  assert.equal(data.positions['web-19-23'], 44)
  const dst = fresh('OPPO')
  dst.notes = [{ ...data.notes[0], body: '另一条' }]
  dst.marks = { '19.23.1': { line: false, highlight: true } }
  const result = merge(dst, data)
  assert.equal(result.notes.length, 3)
  assert.deepEqual(merge(result, data), result)
  assert.equal(result.deviceLabel, 'OPPO')
  assert.deepEqual(result.marks['19.23.1'], { line: true, highlight: true })
  assert.equal(result.theme, 6)
  const older = legacy((k) => (k === 'stream04-journal' ? JSON.stringify({ a: note }) : null), 'old')
  assert.equal(older.notes[0].body, note.body)
})
test('same note ID on different devices or verses survives a repeated import', () => {
  const a = fresh('iOS'),
    b = fresh('Android')
  a.notes = [{ ...note, key: '19.23.1', version: '和合本' }]
  b.notes = [
    { ...a.notes[0], device: 'OPPO' },
    { ...a.notes[0], key: '19.23.2', v: 2 },
  ]
  const combined = merge(a, b)
  assert.equal(combined.notes.length, 3)
  assert.deepEqual(merge(combined, b), combined)
})
test('invalid, partial or out-of-range data is rejected', () => {
  for (const raw of [
    '{}',
    '{',
    'null',
    backup({ notes: [{ ...note, v: 12000 }] }),
    backup({ playlists: [{}] }),
    backup({ marks: { __x__: true } }),
  ]) {
    assert.throws(() => decode(raw, 'phone'))
  }
  assert.throws(() => legacy((k) => (k === 'stream05-journal' ? '{}' : null), 'phone'))
})
test('SQLite revision guard and atomic restore', () => {
  const src = fs.readFileSync('src/personal/db.native.ts', 'utf8')
  const sql = [...src.matchAll(/(?:execAsync|runAsync)\(\s*(['"])(.*?)\1/g)].map((m) => m[2])
  const [create, copy, put] = sql
  const apply = (s, n) => put.replace('?', "'" + s + "'").replace('?', String(n)) + ';'
  const out = execFileSync('sqlite3', [':memory:'], {
    input:
      create +
      'BEGIN;' +
      apply('one', 0) +
      copy +
      ';' +
      apply('two', 1) +
      'COMMIT;' +
      apply('stale', 1) +
      'BEGIN;' +
      copy +
      ';' +
      apply('temp', 2) +
      'ROLLBACK; SELECT slot,body,revision FROM profile ORDER BY slot;',
    encoding: 'utf8',
  })
  assert.match(out, /active\|two\|2\nbackup\|one\|1/)
})
test('66 books, 1189 chapters, bilingual text, valid routes and links', () => {
  const { pair, cues, at } = load('lib/scripture/sync.ts')
  const { atlasEvents, atlasPlaces } = require('../src/generated/atlas.json')
  const lengths = require('../src/generated/lengths.json')
  assert.equal(lengths.length, 66)
  let chapters = 0
  for (const [i, list] of lengths.entries()) {
    const [zh, en] = JSON.parse(
      fs.readFileSync('lib/scripture/text/book' + String(i + 1).padStart(2, '0') + '.bts'),
    )
    const trad = JSON.parse(fs.readFileSync('src/generated/traditional' + (i + 1) + '.bts'))
    assert.equal(zh.length, list.length)
    assert.equal(trad.length, list.length)
    for (const [j, len] of list.entries()) {
      const rows = pair(zh[j], en[j], i + 1, j + 1)
      assert.equal(zh[j].length, len)
      for (const voice of ['zh', 'en']) {
        const starts = cues(rows, voice)
        assert.ok(starts.length)
        assert.ok(at(starts, 30, 60) > 0)
      }
      chapters++
    }
  }
  assert.equal(chapters, 1189)
  assert.equal(atlasEvents.length, 38)
  for (const e of atlasEvents) {
    e.route.forEach((k) => assert.ok(atlasPlaces[k]))
    const [b, c, v] = e.ref
    assert.ok(lengths[b - 1][c - 1] >= v)
  }
  assert.deepEqual(
    references('约翰福音三章十六节，詩篇 23：1，约3:16，创 1:900').map((a) => a[1]),
    [
      [43, 3, 16],
      [19, 23, 1],
    ],
  )
})
test('all Expo read operations match Fastify guest schema', async () => {
  const { createServer } = await import('../server/dist/server.js')
  const app = await createServer(false, false)
  try {
    await app.ready()
    const { validate } = require('../server/node_modules/graphql')
    const queries = load('lib/graphql/queries.ts')
    for (const key of [
      'GET_VOLUMES',
      'GET_ARTICLE',
      'GET_ARTICLES_BY_VOLUME',
      'SEARCH_ARTICLES',
      'GET_AUDIO_EPISODES',
      'GET_AUDIO_EPISODE',
    ]) {
      assert.deepEqual(validate(app.graphql.schema, queries[key]), [])
    }
    assert.equal(app.graphql.schema.getMutationType(), undefined)
  } finally {
    await app.close()
  }
})

test('map frames all 38 events, preserves point under a pinch and one remaining finger', () => {
  const { fit, drag, focal, midpoint, rad, interpolate, planet } = load('scripts/globe-camera.ts')
  const { atlasEvents, atlasPlaces } = require('../src/generated/atlas.json')
  for (const size of [
    { w: 320, h: 235 },
    { w: 640, h: 402 },
    { w: 375, h: 678 },
    { w: 950, h: 526 },
    { w: 1220, h: 410 },
  ]) {
    const { w, h } = size
    const project = ([lon, lat], view) => {
      const a = lon * rad - view.lon,
        b = lat * rad
      const x = Math.cos(b) * Math.sin(a),
        front = Math.cos(b) * Math.cos(a)
      const y = Math.sin(b) * Math.cos(view.lat) - front * Math.sin(view.lat)
      const z = Math.sin(b) * Math.sin(view.lat) + front * Math.cos(view.lat)
      assert.ok((1 + view.distance) * z > 1)
      const s = focal(size) / (1 + view.distance - z)
      return { x: w / 2 + s * x, y: h / 2 - s * y }
    }
    for (const story of atlasEvents) {
      const path = story.route.map((n) => atlasPlaces[n])
      const view = fit(path, size)
      for (const p of path) {
        const { x, y } = project(p, view)
        assert.ok(x >= 35 && x <= w - 35 && y >= 35 && y <= h - 35, story.title)
      }
    }
    const target = atlasPlaces['耶路撒冷']
    const start = fit([target], size, true)
    const fingers = new Map([
      [1, { x: w / 2 - 27, y: h / 2 }],
      [2, { x: w / 2 + 27, y: h / 2 }],
    ])
    const a = midpoint(fingers)
    fingers.set(1, { x: w / 2 - 21, y: h / 2 + 13 })
    fingers.set(2, { x: w / 2 + 63, y: h / 2 + 13 })
    const b = midpoint(fingers)
    const moved = drag(start, size, a, b, a.span / b.span)
    const marker = project(target, moved)
    assert.ok(Math.hypot(marker.x - b.x, marker.y - b.y) < 1e-6)
    fingers.delete(1)
    const remaining = midpoint(fingers)
    assert.equal(remaining.span, 0)
    const next = drag(moved, size, remaining, remaining)
    assert.ok(Math.abs(next.lon - moved.lon) < 1e-8 && Math.abs(next.lat - moved.lat) < 1e-8)
    assert.equal(next.distance, moved.distance)
    assert.equal(drag(start, size, a, b, 10000).distance, planet(size))
    assert.ok(drag(start, size, a, b, 0.0001).distance >= 0.035)
    const mid = interpolate({ ...start, lon: 179 * rad }, { ...start, lon: -179 * rad }, 0.5)
    assert.ok(Math.abs(Math.abs(mid.lon) - Math.PI) < 1e-6)
  }
})
test('swipe thresholds, correct release direction, damping and scrub haptics', () => {
  const { settlePage, elasticOffset, scrubLevel } = load('src/motion.ts')
  for (const w of [320, 375, 640, 1000]) {
    assert.equal(settlePage(2, w, -0.41 * w, 100, 4), 2)
    assert.equal(settlePage(2, w, -0.55 * w, -300, 4), 3)
    assert.equal(settlePage(2, w, 54, 1200, 4), 1)
    assert.equal(settlePage(2, w, 54, -1200, 4), 2)
    assert.equal(settlePage(0, w, 90, 850, 4), 0)
    assert.equal(settlePage(4, w, -90, -850, 4), 4)
    assert.equal(elasticOffset(-w / 2, w, 4), -w / 2)
    assert.ok(elasticOffset(200, w, 4) > 0 && elasticOffset(200, w, 4) < 50)
  }
  assert.deepEqual(
    [20, 43, 100, 250].map((t) => scrubLevel(10, 16, 100, t)),
    [-1, 2, 1, 0],
  )
})
test('book reads share pending promises, evict cold entries and recover after a failed read', async () => {
  const { cacheBooks } = load('lib/scripture/bookCache.ts')
  const calls = []
  const get = cacheBooks(async (id) => {
    calls.push(id)
    if (id === 4 && calls.filter((n) => n === 4).length === 1) throw Error('retry')
    return id
  }, 2)
  await Promise.all(Array.from({ length: 100 }, () => get(1)))
  await get(2)
  await get(1)
  await get(3)
  await get(2)
  await assert.rejects(get(4))
  assert.equal(await get(4), 4)
  assert.deepEqual(calls, [1, 2, 3, 2, 4, 4])
})
test('progress-only updates preserve 1,000 notes, backup, storage conflicts and quota failure', async () => {
  const { combine, changedFields, progress } = load('src/personal/checkpoint.ts')
  const base = {
    ...fresh('test'),
    notes: Array.from({ length: 1000 }, (_, i) => ({
      ...note,
      key: '19.23.1',
      id: String(i),
      version: 'ASV',
      body: '感悟'.repeat(55),
    })),
  }
  const full = backup(base)
  const updated = {
    ...base,
    current: 'b-19-23',
    duration: 54,
    queue: ['b-19-23'],
    positions: { 'b-19-23': 30 },
    rate: 1.5,
    verse: 3,
  }
  const raw = progress(updated)
  const fullBytes = Buffer.byteLength(full),
    tickBytes = Buffer.byteLength(raw)
  console.log('Synthetic profile bytes:', fullBytes, 'progress bytes:', tickBytes)
  assert.ok(tickBytes * 100 < fullBytes)
  assert.equal(changedFields(base, updated), 'progress')
  assert.equal(changedFields(base, { ...base }), 'none')
  assert.equal(changedFields(base, { ...updated, notes: [] }), 'profile')
  assert.equal(combine(full, '{'), full)
  assert.equal(combine(full, JSON.stringify({ notes: [] })), full)
  const store = new Map()
  let fail = false
  global.localStorage = {
    getItem: (key) => store.get(key) ?? null,
    removeItem: (key) => store.delete(key),
    setItem: (k, v) => {
      if (fail && k === 'stream.reader.v1') throw Error('quota')
      store.set(k, v)
    },
  }
  try {
    const db = load('src/personal/db.ts')
    await db.read()
    await db.write(full)
    await db.saveProgress(raw)
    const second = load('src/personal/db.ts')
    const resumed = decode(await second.read(), 'test')
    assert.equal(resumed.rate, 1.5)
    assert.equal(resumed.duration, 54)
    assert.equal(resumed.verse, 3)
    assert.equal(resumed.notes.length, 1000)
    assert.equal(resumed.positions['b-19-23'], 30)
    assert.equal(store.get('stream.reader.v1'), full)
    fail = true
    await assert.rejects(db.write(backup(fresh('other'))))
    fail = false
    assert.equal(store.get('stream.reader.v1.progress'), raw)
    await db.write(backup(fresh('other')), true)
    assert.equal(decode(await db.previous(), 'test').notes.length, 1000)
    assert.equal(decode(await db.previous(), 'test').rate, 1.5)
    assert.equal(decode(await db.read(), 'other').notes.length, 0)
    await assert.rejects(second.saveProgress(raw))
  } finally {
    delete global.localStorage
  }
})
test('SQLite progress advances revision without updating the journal row', () => {
  const src = fs.readFileSync('src/personal/db.native.ts', 'utf8')
  const sql = [...src.matchAll(/(?:execAsync|runAsync)\(\s*(['"])(.*?)\1/g)].map((m) => m[2])
  const put = (value, rev) => sql[2].replace('?', "'" + value + "'").replace('?', String(rev)) + ';'
  const partial = sql.find((x) => x.includes("VALUES ('progress',?,?)"))
  const rows = execFileSync('sqlite3', [':memory:'], {
    encoding: 'utf8',
    input:
      sql[0] +
      put('one', 0) +
      Array.from(
        { length: 100 },
        (_, i) => partial.replace('?', "'tick'").replace('?', String(i + 2)) + ';',
      ).join('') +
      put('stale', 1) +
      'SELECT slot,body,revision FROM profile ORDER BY slot;' +
      'BEGIN;' +
      put('two', 101) +
      sql[3] +
      ';COMMIT;SELECT slot,body,revision FROM profile ORDER BY slot;',
  })
  assert.match(rows, /active\|one\|1\nprogress\|tick\|101\nactive\|two\|102/)
})
test('Apollo disk cache round-trips public GraphQL data without signed URLs, accounts or searches', () => {
  const { publicSnapshot } = load('lib/graphql/snapshot.ts')
  const { InMemoryCache } = require('@apollo/client')
  const { GET_VOLUMES, GET_ARTICLE, GET_AUDIO_EPISODES } = load('lib/graphql/queries.ts')
  const cache = new InMemoryCache()
  const volumes = { query: GET_VOLUMES, variables: { offset: 0, limit: 200 } }
  const audio = { query: GET_AUDIO_EPISODES, variables: { volume: 86 } }
  const article = { query: GET_ARTICLE, variables: { volume: 86, slug: 'one_s' } }
  const issue = {
    id: 86,
    __typename: 'Volume',
    subtitle: '示例',
    coverSlug: null,
    count: 1,
    coverImage: null,
  }
  const track = {
    id: '86:one_s',
    __typename: 'AudioEpisode',
    title: '示例',
    author: '编者',
    durationSeconds: 120,
    volume: 86,
    coverImage: null,
  }
  const text = {
    id: '86:one_s',
    __typename: 'Article',
    title: '示例',
    author: '编者',
    volume: 86,
    mins: 1,
    category: '祷告',
    slug: 'one_s',
    firstImage: null,
    content: ['一段文字'],
  }
  cache.writeQuery({ ...volumes, data: { volumes: [issue] } })
  cache.writeQuery({ ...audio, data: { audioEpisodes: [track] } })
  cache.writeQuery({ ...article, data: { article: text } })
  const source = JSON.parse(JSON.stringify(cache.extract()))
  source.ROOT_QUERY.me = { __ref: 'User:1' }
  source.ROOT_QUERY['search({"query":"secret"})'] = { articles: [{ __ref: 'Article:86:one_s' }] }
  source['User:1'] = { email: 'secret' }
  source['AudioEpisode:86:one_s'].streamUrl = 'secret'
  const raw = JSON.stringify(publicSnapshot(source))
  assert.ok(!raw.includes('secret'))
  const restored = new InMemoryCache().restore(JSON.parse(raw))
  assert.deepEqual(restored.readQuery(volumes).volumes, [issue])
  assert.deepEqual(restored.readQuery(audio).audioEpisodes, [track])
  assert.deepEqual(restored.readQuery(article).article, text)
  source['Article:86:one_s'].content = ['x'.repeat(1200000)]
  const small = JSON.stringify(publicSnapshot(source))
  assert.ok(small.length < 440000)
  assert.deepEqual(restored.restore(JSON.parse(small)).readQuery(volumes).volumes, [issue])
})
test('public catalog writes coalesce, ignore private data, skip identical snapshots and respect clearing', async () => {
  const { catalogDisk } = load('lib/graphql/snapshot.ts')
  let extracts = 0,
    writes = 0,
    saved = null
  const v = { id: 86, __typename: 'Volume', count: 10 }
  const output = {
    ROOT_QUERY: { volumes: [{ __ref: 'Volume:86' }] },
    'Volume:86': v,
    'User:1': {
      toJSON() {
        throw Error('Private records must never be serialized')
      },
    },
  }
  const storage = {
    async getItem() {
      return saved
    },
    async setItem(key, raw) {
      writes++
      saved = raw
    },
    async removeItem() {
      saved = null
    },
  }
  const disk = catalogDisk(
    'test',
    storage,
    () => {
      extracts++
      return output
    },
    0,
  )
  const tick = () => new Promise((resolve) => setTimeout(resolve, 5))
  for (let i = 0; i < 100; i++) disk.schedule()
  await tick()
  assert.equal(extracts, 1)
  assert.equal(writes, 1)
  assert.equal((await disk.restore())['Volume:86'].count, 10)
  disk.schedule()
  await tick()
  assert.equal(writes, 1)
  v.count++
  disk.schedule()
  await disk.clear()
  await tick()
  assert.equal(writes, 1)
  assert.equal(saved, null)
})

test('timeline references exist in all three bundled Bibles and routes cover every place', () => {
  const { atlasEvents, atlasPlaces } = require('../src/generated/atlas.json')
  const visited = new Set()
  assert.ok(atlasEvents.length && Object.keys(atlasPlaces).length)
  for (const event of atlasEvents) {
    const [book, chapter, first, last = first] = event.ref
    const texts = JSON.parse(
      fs.readFileSync('lib/scripture/text/book' + String(book).padStart(2, '0') + '.bts'),
    )
    texts.push(JSON.parse(fs.readFileSync('src/generated/traditional' + book + '.bts')))
    assert.equal(texts.length, 3)
    assert.ok(first > 0 && first <= last)
    for (const text of texts) {
      for (let verse = first; verse <= last; verse++)
        assert.ok(text[chapter - 1]?.[verse - 1]?.trim(), event.title + ' verse ' + verse)
    }
    for (const place of event.route) {
      const [lon, lat] = atlasPlaces[place]
      assert.ok(Math.abs(lon) <= 180 && Math.abs(lat) <= 90, place)
      visited.add(place)
    }
  }
  assert.deepEqual([...visited].sort(), Object.keys(atlasPlaces).sort())
})

test('narration export uses the reader text and rejects stale, unapproved or misplaced tracks', (t) => {
  const { bundled, articles, attach } = require('../../mobile/tools/audio.cjs')
  const rows = articles(bundled())
  assert.ok(rows.length)
  assert.equal(new Set(rows.map((a) => a.id)).size, rows.length)
  const article = rows.find((a) => a.id === '85:1_prayer_s')
  assert.ok(article.text.startsWith(article.title + '\n'))
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'reader-audio-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const file = path.join(dir, 'published.json')
  const base = 'https://media.example.org/reader-v1'
  const track = {
    path: 'volume_85/1_prayer_s.mp3',
    text_sha256: article.text_sha256,
    approved: true,
    sha256: 'a'.repeat(64),
    duration_seconds: 61,
  }
  const check = (patch) => {
    fs.writeFileSync(
      file,
      JSON.stringify({ prefix: 'reader-v1', done: { [article.id]: { ...track, ...patch } } }),
    )
    const audio = {}
    attach(base, file, audio, bundled())
    return audio[article.id]
  }
  assert.deepEqual(check({}), { sec: 61, url: base + '/' + track.path })
  for (const change of [{ approved: false }, { text_sha256: 'b'.repeat(64) }, { path: '../track.mp3' }])
    assert.throws(() => check(change), /Unapproved/)
})
