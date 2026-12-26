import { createHmac, randomInt, randomUUID } from 'node:crypto'
import { col } from './db.js'

type Challenge = {
  _id: string
  nonce: string
  digest: string
  attempts: number
  resendAt: Date
  expiresAt: Date
}
type SendLimit = { _id: string; count: number; expiresAt: Date }

const secret = process.env.JWT_SECRET || ''
const hash = (value: string) => createHmac('sha256', secret).update('email-v1:' + value).digest('hex')
const challenges = () => col<Challenge>('LoginChallenges')
const limits = () => col<SendLimit>('LoginSendLimits')
export async function ensureEmailIndexes() {
  for (const c of [challenges(), limits()]) await c.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
}

function transport() {
  if (secret.length < 32 || !process.env.EMAIL_DELIVERY_KEY) return
  try {
    const url = new URL(process.env.EMAIL_DELIVERY_URL || '')
    if (url.protocol === 'https:' && !url.username && !url.password && !url.hash) return url
  } catch {}
}
export function emailEnabled() {
  return Boolean(transport())
}
function address(input: string) {
  const email = input.trim().toLowerCase()
  if (email.length > 254 || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)) throw Error('Invalid email')
  return email
}

export async function requestEmailCode(input: string, ip: string) {
  const url = transport()
  if (!url) throw Error('Email disabled')
  const email = address(input)
  const now = Date.now()
  // Shared counters also bound requests batched with multiple GraphQL aliases.
  const window = Math.floor(now / 600000)
  const limit = await limits().findOneAndUpdate(
    { _id: hash('ip:' + ip + ':' + window) },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(now + 1200000) } },
    { upsert: true, returnDocument: 'after' },
  )
  if (!limit || limit.count > 10) throw Error('Try later')
  const _id = hash('mail:' + email)
  const code = String(randomInt(100000, 1000000))
  const nonce = randomUUID()
  const digest = hash(nonce + ':' + code)
  try {
    // A second concurrent upsert loses to the unique _id until resendAt.
    await challenges().updateOne(
      { _id, resendAt: { $lte: new Date(now) } },
      { $set: { nonce, digest, attempts: 0, resendAt: new Date(now + 60000), expiresAt: new Date(now + 300000) } },
      { upsert: true },
    )
  } catch (e) {
    if ((e as { code?: number }).code === 11000) throw Error('Try later')
    throw e
  }
  try {
    const reply = await fetch(url, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.EMAIL_DELIVERY_KEY },
      body: JSON.stringify({ to: email, code, expiresInSeconds: 300 }),
    })
    if (!reply.ok) throw Error()
  } catch {
    await challenges().deleteOne({ _id, nonce })
    throw Error('Email delivery unavailable')
  }
  return true
}

export async function consumeEmailCode(input: string, code: string) {
  if (!emailEnabled()) throw Error('Email disabled')
  const email = address(input)
  const _id = hash('mail:' + email)
  const invalid = () => Error('Invalid or expired code')
  if (!/^\d{6}$/.test(code)) throw invalid()
  const record = await challenges().findOneAndUpdate(
    { _id, expiresAt: { $gt: new Date() }, attempts: { $lt: 5 } },
    { $inc: { attempts: 1 } },
    { returnDocument: 'after' },
  )
  if (!record) throw invalid()
  const { deletedCount } = await challenges().deleteOne({
    _id, nonce: record.nonce, digest: hash(record.nonce + ':' + code), expiresAt: { $gt: new Date() },
  })
  if (deletedCount !== 1) throw invalid()
  return email
}
