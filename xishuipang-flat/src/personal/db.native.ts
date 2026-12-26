import { openDatabaseAsync } from 'expo-sqlite'
const ready = (async () => {
  const db = await openDatabaseAsync('stream-reader.db')
  await db.execAsync(
    'PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS profile (slot TEXT PRIMARY KEY, body TEXT NOT NULL, revision INTEGER NOT NULL);',
  )
  return db
})()
let revision = 0
export async function read() {
  const row = await (
    await ready
  ).getFirstAsync<{ body: string; revision: number }>("SELECT body,revision FROM profile WHERE slot='active'")
  revision = row?.revision || 0
  return row?.body ?? null
}
export async function write(raw: string, backup = false) {
  const db = await ready
  await db.withExclusiveTransactionAsync(async (tx) => {
    if (backup)
      await tx.runAsync(
        "INSERT OR REPLACE INTO profile SELECT 'backup',body,revision FROM profile WHERE slot='active'",
      )
    const result = await tx.runAsync(
      "INSERT INTO profile VALUES ('active',?,1) ON CONFLICT(slot) DO UPDATE SET body=excluded.body, revision=revision+1 WHERE revision=?",
      raw,
      revision,
    )
    if (result.changes !== 1) throw Error('资料已更新，请重新打开')
  })
  revision++
}
export async function previous() {
  return (
    (await (await ready).getFirstAsync<{ body: string }>("SELECT body FROM profile WHERE slot='backup'"))
      ?.body ?? null
  )
}
