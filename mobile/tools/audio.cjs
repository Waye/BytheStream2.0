// Export the same canonical articles that readers see, or attach an approved audio manifest.
const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto')
const root = path.resolve(__dirname, '../..')
const hash = (text) => crypto.createHash('sha256').update(text).digest('hex')
function model() {
  const app = path.join(root, 'xishuipang-flat')
  const { require: load } = require('node:module').createRequire(path.join(app, 'server/package.json'))(
    'tsx/cjs/api',
  )
  return load(path.join(app, 'src/articleModel.ts'), __filename)
}
function bundled() {
  const { normalize } = model()
  const { issues } = JSON.parse(
    require('node:zlib').gunzipSync(
      fs.readFileSync(path.join(root, 'design/stream-05/catalog/base.json.gz')),
    ),
  )
  return { volumes: issues.map(({ arts }) => ({ rows: arts.map(normalize) })) }
}
function articles(db) {
  const { imageTag: tag } = model()
  return db.volumes
    .flatMap((v) => v.rows)
    .map((a) => {
      if (!/^\d+:[\w-]+_s$/.test(a.id)) throw Error('Unsupported slug ' + a.id)
      const text = [a.title, ...a.content.filter((l) => !tag(l))]
        .map((l) => l.trim())
        .filter(Boolean)
        .join('\n')
      return { id: a.id, title: a.title, volume: a.volume, text, text_sha256: hash(text) }
    })
}
function attach(origin, statePath, audio, db) {
  if (!statePath || !/^https:\/\/(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,}\/[\w-]+(?:\/[\w-]+)*$/.test(origin))
    throw Error('Use HTTPS with a version prefix and AUDIO_STATE_PATH')
  const state = JSON.parse(fs.readFileSync(statePath, 'utf8'))
  if (!state.done || !Object.keys(state.done).length || state.prefix !== new URL(origin).pathname.slice(1))
    throw Error('Missing approved tracks or incorrect prefix')
  const known = new Map(articles(db).map((a) => [a.id, a]))
  for (const [id, row] of Object.entries(state.done)) {
    const art = known.get(id),
      [vol, slug] = id.split(':'),
      key = 'volume_' + vol + '/' + slug + '.mp3'
    if (
      !art ||
      row.path !== key ||
      row.approved !== true ||
      row.text_sha256 !== art.text_sha256 ||
      !/^[0-9a-f]{64}$/.test(row.sha256) ||
      !(Number.isFinite(row.duration_seconds) && row.duration_seconds > 0)
    )
      throw Error('Unapproved, stale or unknown ' + id)
    // Keep the bundled recording available without a network connection.
    if (!audio[id])
      audio[id] = { sec: Math.max(1, Math.round(row.duration_seconds)), url: origin + '/' + key }
  }
}
module.exports = { attach, articles, bundled }
if (require.main === module) {
  const [cmd, volume = '85', file = 'handoff/articles.json'] = process.argv.slice(2)
  if (cmd === 'check') {
    const audio = {}
    attach(process.env.AUDIO_BASE_URL, process.env.AUDIO_STATE_PATH, audio, bundled())
    console.log('Verified manifest for', Object.keys(audio).length, 'articles')
    return
  }
  if (cmd !== 'export') throw Error('node mobile/tools/audio.cjs export [85|all] [file.json] | check')
  const out = path.resolve(file)
  const items = articles(bundled()).filter((a) => volume === 'all' || String(a.volume) === volume)
  if (!items.length) throw Error('No matching volume')
  fs.mkdirSync(path.dirname(out), { recursive: true })
  fs.writeFileSync(out, JSON.stringify(items, null, 2) + '\n')
  console.log(items.length, 'articles exported →', out)
}
