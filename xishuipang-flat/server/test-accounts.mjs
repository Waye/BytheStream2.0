// Integration tests on the actual GraphQL schema, with in-process Mongo, email and OAuth fixtures.
import { strict as assert } from 'node:assert'
import { mock } from 'node:test'
import { randomBytes } from 'node:crypto'
import { MongoClient } from 'mongodb'
import { OAuth2Client } from 'google-auth-library'
import { buildSync } from 'esbuild'
import { createRequire } from 'node:module'
import { print } from 'graphql'
const require = createRequire(import.meta.url)
const q = { exports: {} }
const bundle = buildSync({ entryPoints: ['../lib/graphql/queries.ts'], write: false, platform: 'node', format: 'cjs', bundle: true, packages: 'external' })
Function('module', 'exports', 'require', bundle.outputFiles[0].text)(q, q.exports, require)

Object.assign(process.env, {
  MONGO_URI: 'mongodb://127.0.0.1:27017', MONGO_DB: 'FixturesOnly', JWT_SECRET: randomBytes(32).toString('hex'),
  GOOGLE_CLIENT_IDS: 'test-client', FACEBOOK_APP_ID: 'test-app', FACEBOOK_APP_SECRET: 'fixture',
  EMAIL_DELIVERY_URL: 'https://example.invalid/send', EMAIL_DELIVERY_KEY: 'fixture',
  NODE_ENV: 'test', ALLOW_TEST_EMAIL: '',
})
const users = [], codes = new Map(), limits = new Map(), sent = []
function matches(row, filter) {
  return !!row && Object.entries(filter).every(([key, value]) => {
    if (typeof value !== 'object') return row[key] === value
    if ('$gt' in value) return row[key] > value.$gt
    if ('$lt' in value) return row[key] < value.$lt
    if ('$lte' in value) return row[key] <= value.$lte
    throw Error('Unexpected filter')
  })
}
const fake = {
  Users: {
    findOne: async (filter) => users.find(u => matches(u, filter)),
    find: () => ({ sort: () => ({ limit: () => ({ toArray: async () => users.slice(-1) }) }) }),
    insertOne: async (user) => { users.push(user); return { insertedId: users.length } },
  },
  LoginSendLimits: {
    findOneAndUpdate: async ({ _id }) => {
      const count = (limits.get(_id) ?? 0) + 1
      limits.set(_id, count)
      return { count }
    },
  },
  LoginChallenges: {
    updateOne: async (filter, update) => {
      const prev = codes.get(filter._id)
      if (prev && !matches(prev, filter)) throw Object.assign(new Error('duplicate'), { code: 11000 })
      codes.set(filter._id, { _id: filter._id, ...update.$set })
    },
    findOneAndUpdate: async (filter, update) => {
      const row = codes.get(filter._id)
      if (!matches(row, filter)) return null
      row.attempts += update.$inc.attempts
      return { ...row }
    },
    deleteOne: async filter => ({ deletedCount: Number(matches(codes.get(filter._id), filter) && codes.delete(filter._id)) }),
  },
}
mock.method(MongoClient.prototype, 'connect', async function () { return this })
mock.method(MongoClient.prototype, 'db', name => {
  assert.equal(name, 'FixturesOnly')
  return { collection: name => fake[name] }
})
mock.method(MongoClient.prototype, 'close', async () => {})
const email = 'reader@example.invalid'
mock.method(OAuth2Client.prototype, 'verifyIdToken', async ({ idToken }) => {
  assert.equal(idToken, 'test-google')
  return { getPayload: () => ({ sub: '123', email_verified: true, email }) }
})
let delivery = true
mock.method(globalThis, 'fetch', async (url, options) => {
  if (String(url) === process.env.EMAIL_DELIVERY_URL) {
    assert.equal(options.headers.Authorization, 'Bearer fixture')
    sent.push(JSON.parse(options.body))
    return { ok: delivery }
  }
  if (url.startsWith('https://graph.facebook.com/debug_token?')) return { json: async () => ({ data: { is_valid: true, app_id: 'test-app' } }) }
  if (url.startsWith('https://graph.facebook.com/me?')) return { ok: true, json: async () => ({ id: '456', email }) }
  throw Error('Unexpected URL')
})
const { createServer } = await import('./dist/server.js')
const { connectMongo, closeMongo } = await import('./dist/db.js')
await connectMongo(false)
const guest = await createServer(false, false)
const app = await createServer(true, false)
const run = async (operation, variables = {}, token = '', server = app) => {
  const reply = await server.inject({
    method: 'POST', url: '/graphql', headers: { authorization: token && 'Bearer ' + token },
    payload: { query: print(q.exports[operation]), variables },
  })
  return reply.json()
}
try {
  assert.deepEqual((await run('LOGIN_METHODS', {}, '', guest)).data.loginMethods, [])
  assert.ok((await run('REQUEST_EMAIL_CODE', { email }, '', guest)).errors)
  assert.equal(sent.length, 0)
  assert.deepEqual((await run('LOGIN_METHODS')).data.loginMethods, ['GOOGLE', 'FACEBOOK', 'EMAIL'])
  assert.ok((await run('LOGIN_OR_REGISTER', { email })).errors)
  assert.ok((await run('REQUEST_EMAIL_CODE', { email: 'bad' })).errors)
  const request = (email) => run('REQUEST_EMAIL_CODE', { email })
  const login = (email, code) => run('LOGIN_WITH_EMAIL', { email, code })
  assert.equal((await request(email.toUpperCase())).data.requestEmailCode, true)
  assert.ok((await request(email)).errors)
  assert.equal(sent.length, 1)
  assert.equal(sent[0].to, email)
  assert.equal(sent[0].expiresInSeconds, 300)
  assert.match(sent[0].code, /^\d{6}$/)
  assert.ok((await login(email, '000000')).errors)
  const results = await Promise.all([login(email, sent[0].code), login(email, sent[0].code)])
  assert.equal(results.filter(r => r.errors).length, 1)
  const { token, user } = results.find(r => !r.errors).data.loginWithEmail
  assert.equal(user.provider, 'EMAIL')
  assert.deepEqual((await run('ME', {}, token)).data.me, user)
  assert.equal((await run('ME')).data.me, null)
  assert.equal((await run('ME', {}, token, guest)).data.me, null)
  assert.ok((await login(email, sent[0].code)).errors)
  const google = await run('LOGIN_WITH_GOOGLE', { idToken: 'test-google' })
  const fb = await run('LOGIN_WITH_FACEBOOK', { accessToken: 'test-fb' })
  assert.equal(google.data.loginWithGoogle.user.provider, 'GOOGLE')
  assert.equal(fb.data.loginWithFacebook.user.provider, 'FACEBOOK')
  assert.equal(users.length, 3)
  assert.equal((await run('ME', {}, token)).data.me.provider, 'EMAIL')
  await request(email)
  for (let i = 0; i < 5; i++) assert.ok((await login(email, '000000')).errors)
  assert.ok((await login(email, sent.at(-1).code)).errors)
  const row = [...codes.values()][0]
  row.resendAt = new Date(0)
  await request(email)
  for (const challenge of codes.values()) challenge.expiresAt = new Date(0)
  assert.ok((await login(email, sent.at(-1).code)).errors)
  delivery = false
  const other = 'other@example.invalid'
  assert.ok((await request(other)).errors)
  assert.ok((await login(other, sent.at(-1).code)).errors)
  delivery = true
  assert.equal((await request(other)).data.requestEmailCode, true)
  const key = limits.keys().next().value
  limits.set(key, 10)
  assert.ok((await request('limit@example.invalid')).errors)
  delete process.env.EMAIL_DELIVERY_KEY
  assert.deepEqual((await run('LOGIN_METHODS')).data.loginMethods, ['GOOGLE', 'FACEBOOK'])
  assert.ok((await request(other)).errors)
  console.log('PASS guest isolation, Google / Facebook / email GraphQL contracts, user identity, TTL, rate limits, single use, failed delivery. All external services mocked.')
} finally {
  await Promise.all([app.close(), guest.close()])
  await closeMongo(false)
  mock.restoreAll()
}
