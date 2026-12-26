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
  const { pair, cues, at } = require('../lib/scripture/sync')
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
