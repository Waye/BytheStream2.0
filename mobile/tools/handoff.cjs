// Internal distribution only. Package the enumerated inputs, never a checkout.
const fs = require('node:fs'),
  path = require('node:path'),
  crypto = require('node:crypto'),
  child = require('node:child_process')
const root = path.resolve(__dirname, '../..')
process.chdir(root)
const folder = path.join(root, 'handoff'),
  design = 'design/stream-05/'
const art = fs.readdirSync(design).filter((n) => n.endsWith('.png'))
const script = 'xishuipang-flat/tts/scripts/'
fs.mkdirSync(folder, { recursive: true })
const stage = fs.mkdtempSync(folder + '/.handoff-'),
  sums = []
const hash = (p) => crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex')
const bad =
  /(^|\/)(\.env[^/]*|\.git|build\/reload[^/]*|node_modules|project\.xcworkspace|xcuserdata|__pycache__|\.DS_Store)(\/|$)|\.(pem|key|p8|p12|mobileprovision|jks|keystore|idsig|bak|pyc|der|log)$|debug\.apk$/i
let dir
function write(dest, body, mode = 0o644) {
  if (bad.test(dest) || dest.split('/').includes('..') || path.isAbsolute(dest))
    throw Error('Unsafe path ' + dest)
  const file = path.join(dir, dest)
  if (!Buffer.isBuffer(body)) body = Buffer.from(body)
  if (!/\.(gif|png|jpg|mp3|ogg|mp4|gz|apk)$/i.test(dest)) {
    const content = body.toString()
    if (
      /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|mongodb(?:\+srv)?:\/\/[^/\s@]+@|\/Users\/weiyihu\/|AKIA[A-Z0-9]{16}|^\s*DEVELOPMENT_TEAM\s*=\s*[A-Z0-9]{10};/m.test(
        content,
      )
    )
      throw Error('Review before transfer ' + dest)
  }
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, body, { flag: 'wx', mode })
}
function include(src, dest = src) {
  const stat = fs.lstatSync(src)
  if (stat.isSymbolicLink()) throw Error('No symbolic links ' + src)
  if (stat.isDirectory()) {
    for (const n of fs.readdirSync(src).sort())
      if (!bad.test(dest + '/' + n)) include(src + '/' + n, dest + '/' + n)
    return
  }
  if (!stat.isFile() || bad.test(src)) throw Error('Invalid input ' + src)
  if (
    !/\.(txt|bts|html|js|mjs|cjs|ts|md|json|gz|png|jpg|gif|mp4|mp3|ogg|apk|java|sh|swift|py|xml|plist|xcprivacy|xcscheme|pbxproj|rb|cpp|svg|command|gitignore)$/i.test(
      src,
    )
  )
    throw Error('Unexpected file ' + src)
  let body = fs.readFileSync(src)
  if (src.endsWith('/project.pbxproj')) body = body.toString().replace(/^\s*DEVELOPMENT_TEAM = .*;\n/gm, '')
  write(dest, body, stat.mode & 0o111 ? 0o755 : 0o644)
}
function make(name, build) {
  const base = 'StreamReader-' + name + '.zip'
  dir = path.join(stage, name)
  fs.mkdirSync(dir)
  build()
  // Store normalized UTF-8 filenames and Unix execute bits for .command files.
  const file = path.join(stage, base)
  child.execFileSync(
    'python3',
    [
      '-c',
      `import sys,pathlib,unicodedata,zipfile
with zipfile.ZipFile(sys.argv[1],"x",zipfile.ZIP_DEFLATED,compresslevel=5) as z:
 for p in sorted(pathlib.Path(".").rglob("*")):
  if p.is_file():
   name=unicodedata.normalize("NFC",p.as_posix())
   z.write(p,name)
with zipfile.ZipFile(sys.argv[1]) as z:
 assert z.testzip() is None`,
      file,
    ],
    { cwd: dir },
  )
  sums.push(hash(file) + '  ' + base)
  console.log(base, Math.round(fs.statSync(file).size / 104857.6) / 10, 'MiB')
}
try {
  const { articles, bundled } = require('./audio.cjs')
  const docs = articles(bundled())
  if (!docs.length || docs.length !== new Set(docs.map((x) => x.id)).size)
    throw Error('Check article IDs before packaging')
  make('Expo-Demo', () => {
    include('mobile/store/play-icon.png')
    include('docs/media/ByTheStream.mp4')
    for (const f of art) include(design + f)
    for (const name of [
      'demo.html',
      'PRODUCT.md',
      'TESTING.md',
      'EXPO.md',
      'OPERATIONS.md',
      'TTS.md',
      'PERFORMANCE.md',
    ])
      include('docs/' + name)
    write(
      'START.html',
      '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=docs/demo.html"><a href="docs/demo.html">溪水旁 · 同工演示</a>',
    )
  })
  make('Expo-Voice', () => {
    for (const n of ['stream_index.py', 'r2.py']) include(script + n, n)
    write('articles.json', JSON.stringify(docs, null, 2) + '\n')
    include('docs/TTS.md', 'TTS.md')
  })
  for (const line of sums) {
    const file = line.slice(66)
    fs.renameSync(path.join(stage, file), path.join(folder, file))
  }
  fs.writeFileSync(path.join(folder, 'Expo-SHA256SUMS.txt'), sums.join('\n') + '\n')
} finally {
  fs.rmSync(stage, { recursive: true, force: true })
}
