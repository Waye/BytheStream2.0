// Build the native asset graph from the same editorial master as the archival reader.
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const zlib = require('node:zlib')
const esbuild = require('esbuild')
const master = path.resolve(__dirname, '../../design/stream-05')
const dest = path.resolve(__dirname, '../src/generated')
const read = (name) => fs.readFileSync(path.join(master, name))
const source = (name) => read('source/' + name + '.js').toString('utf8')
fs.mkdirSync(dest, { recursive: true })
function save(file, value) {
  const out = path.join(dest, file)
  const bytes = Buffer.from(value)
  if (!fs.existsSync(out) || !fs.readFileSync(out).equals(bytes)) fs.writeFileSync(out, bytes)
}
const json = (name, value) => save(name + '.json', JSON.stringify(value))
const { images, audio, issues, hant, scripture, welcomeDoc, legal, privacy, memories } = JSON.parse(
  zlib.gunzipSync(read('catalog/base.json.gz')),
)
const services = JSON.parse(read('catalog/services.json'))
const timings = Object.fromEntries(Object.entries(audio).map(([id, a]) => [id, Math.floor(a.sec)]))
json('edition', { services, welcomeDoc, legal, privacy, memories, hant, timings })
const requests = []
function asset(key, bytes, ext) {
  const name = 'art' + requests.length + '.' + ext
  save(name, bytes)
  requests.push(JSON.stringify(key) + ':require("./' + name + '")')
}
for (const [key, { url }] of Object.entries({ ...images, ...audio })) {
  const [type, data] = url.split(',')
  if (!data) throw Error(key)
  asset(
    key,
    Buffer.from(data, 'base64'),
    type.includes('audio') ? 'mp3' : type.includes('png') ? 'png' : 'jpg',
  )
}
asset('kids', read('art/儿童主日学.png'), 'png')
asset('pulpit', read('art/主日信息.png'), 'png')
save('art.ts', 'export const art:Record<string,number>={\n' + requests.join(',\n') + '\n}\n')
const volumes = []
for (const { toc, arts } of issues) {
  const id = Number(toc.volume)
  json('issue' + id, arts)
  const cover = arts.find((a) => /封面|簡介/.test(a.category) || /cover|fengmian/.test(a.id))
  const image = cover?.content
    .map((line) => line.match(/^<([^,>]+\.(?:jpg|jpeg|png|gif|webp))/i)?.[1])
    .find(Boolean)
  volumes.push({
    id,
    subtitle: toc.subtitle || toc.theme || '',
    count: arts.length,
    coverImage: image || null,
  })
}
json('volumes', volumes)
save(
  'issues.ts',
  'export const issues:Record<number,()=>unknown>={\n' +
    volumes.map((v) => v.id + ':()=>require("./issue' + v.id + '.json")').join(',\n') +
    '\n}\n',
)
const books = []
scripture[1].forEach((body, i) => {
  const file = 'traditional' + (i + 1) + '.bts'
  save(file, JSON.stringify(body))
  books.push('require("./' + file + '")')
})
save('traditional.ts', 'export const traditional:number[]=[' + books.join(',') + ']\n')
json(
  'lengths',
  scripture[0].map((b) => b.map((c) => c.length)),
)
const atlas = vm.runInNewContext(
  source('atlas').split('const atlasRef=')[0] + '\n;({atlasEvents,atlasEras,atlasPlaces})',
)
json('atlas', atlas)
const rings = vm.runInNewContext(source('coasts') + '\n;atlasLand()')
const js = esbuild.buildSync({
  entryPoints: [path.join(__dirname, 'globe.ts')],
  bundle: true,
  write: false,
  minify: true,
  platform: 'browser',
  target: 'es2020',
  legalComments: 'inline',
  define: { LAND: JSON.stringify(rings) },
}).outputFiles[0].text
json('globe', { js })
console.log('Reader assets', {
  issues: issues.length,
  assets: requests.length,
  events: atlas.atlasEvents.length,
  books: books.length,
  globeKB: Math.round(js.length / 1024),
})
