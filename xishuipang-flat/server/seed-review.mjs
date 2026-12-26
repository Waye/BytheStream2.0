// A local, new, isolated demo database. Never reads .env or a production URI.
import fs from 'node:fs'
import { MongoClient } from 'mongodb'
import { gunzipSync } from 'node:zlib'
const source = new URL('../../design/stream-05/catalog/base.json.gz', import.meta.url)
const { issues, hant } = JSON.parse(gunzipSync(fs.readFileSync(source)))
const docs = issues.flatMap((x) => x.arts)
const toc = issues.map(({ toc }) => ({
  volume: toc.volume,
  character: toc.character,
  subtitle: toc.subtitle || toc.theme || '',
}))
if (!docs.length || !toc.length || docs.some((d) => !d.id.endsWith('_s'))) throw Error('Check demo data')
const convert = (s) => [...s].map((c) => hant[c] || c).join('')
const variants = docs.map((d) => ({
  ...d,
  id: d.id.replace(/_s$/, '_t'),
  character: 'traditional',
  title: convert(d.title || ''),
  category: convert(d.category || ''),
  author: convert(d.author || ''),
  content: d.content.map((l) => (l.startsWith('<') ? l : convert(l))),
}))
console.log(toc.length, 'issues,', docs.length, 'articles + generated traditional variants for layout tests')
if (!process.argv.includes('--seed-local')) {
  console.log('Dry run. No database accessed.')
  process.exit(0)
}
const client = new MongoClient('mongodb://127.0.0.1:27017', { serverSelectionTimeoutMS: 3000 })
try {
  await client.connect()
  const db = client.db('StreamReaderReview')
  if ((await db.listCollections().toArray()).length)
    throw Error('Review database must be empty. Existing data kept.')
  const articles = db.collection('Articles')
  const issues = db.collection('TableOfContents')
  await articles.createIndex({ volume: 1, id: 1 }, { unique: true })
  await articles.createIndex({ title: 'text', author: 'text', content: 'text' }, { default_language: 'none' })
  await issues.createIndex({ volume: 1, character: 1 }, { unique: true })
  await articles.insertMany([...docs, ...variants])
  await issues.insertMany(toc)
  console.log('Local StreamReaderReview ready')
} finally {
  await client.close()
}
