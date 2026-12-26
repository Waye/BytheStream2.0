import { combine } from './checkpoint'
import { openDatabaseAsync } from 'expo-sqlite'
const ready = (async () => {
  const db = await openDatabaseAsync('stream-reader.db')
  await db.execAsync(
    'PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS profile (slot TEXT PRIMARY KEY, body TEXT NOT NULL, revision INTEGER NOT NULL);',
  )
  return db
})()
const mergeBackup = "UPDATE profile SET body=? WHERE slot='backup'"
// Progress owns the newest revision until the next full save. Updating the revision
// of the large profile row every few seconds would rewrite its SQLite overflow pages.
const latest =
  "SELECT revision FROM profile WHERE slot IN ('active','progress') ORDER BY revision DESC LIMIT 1"
let revision = 0
export async function read() {
  const rows = await (
    await ready
  ).getAllAsync<{ slot: string; body: string; revision: number }>(
    "SELECT slot,body,revision FROM profile WHERE slot IN ('active','progress')",
  )
  const row = rows.find((r) => r.slot === 'active')
  const checkpoint = rows.find((r) => r.slot === 'progress' && r.revision > (row?.revision || 0))
  revision = checkpoint?.revision ?? row?.revision ?? 0
  return combine(row?.body ?? null, checkpoint?.body ?? null)
}
export async function write(raw: string, backup = false) {
  const db = await ready
  await db.withExclusiveTransactionAsync(async (tx) => {
    const current = await tx.getFirstAsync<{ revision: number }>(latest)
    if ((current?.revision || 0) !== revision) throw Error('资料已更新，请重新打开')
    if (backup) {
      await tx.runAsync(
        "INSERT OR REPLACE INTO profile SELECT 'backup',body,revision FROM profile WHERE slot='active'",
      )
      const update = await tx.getFirstAsync<{ body: string }>(
        "SELECT body FROM profile WHERE slot='progress' AND revision=?",
        revision,
      )
      if (update) {
        const prior = await tx.getFirstAsync<{ body: string }>("SELECT body FROM profile WHERE slot='backup'")
        if (prior) await tx.runAsync(mergeBackup, combine(prior.body, update.body))
      }
    }
    const result = await tx.runAsync(
      "INSERT INTO profile VALUES ('active',?,1) ON CONFLICT(slot) DO UPDATE SET body=excluded.body, revision=MAX(profile.revision,COALESCE((SELECT revision FROM profile WHERE slot='progress'),0))+1 WHERE MAX(profile.revision,COALESCE((SELECT revision FROM profile WHERE slot='progress'),0))=?",
      raw,
      revision,
    )
    if (result.changes !== 1) throw Error('资料已更新，请重新打开')
    await tx.runAsync("DELETE FROM profile WHERE slot='progress'")
  })
  revision++
}
export async function previous() {
  return (
    (await (await ready).getFirstAsync<{ body: string }>("SELECT body FROM profile WHERE slot='backup'"))
      ?.body ?? null
  )
}

// Atomically guard the progress slot against a profile replacement or a second writer.
export async function saveProgress(raw: string) {
  const db = await ready
  await db.withExclusiveTransactionAsync(async (tx) => {
    const current = await tx.getFirstAsync<{ revision: number }>(latest)
    if (current?.revision !== revision) throw Error('资料已更新，请重新打开')
    await tx.runAsync("INSERT OR REPLACE INTO profile VALUES ('progress',?,?)", raw, revision + 1)
  })
  revision++
}
