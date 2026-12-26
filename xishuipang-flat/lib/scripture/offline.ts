// IndexedDB holds only explicitly downloaded audio. Keep the original keys so
// existing browser downloads survive an upgrade at the same origin.
let connection: Promise<IDBDatabase> | undefined
function open() {
  if (!connection)
    connection = new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('stream-audio-v1', 1)
      r.onupgradeneeded = () => r.result.createObjectStore('tracks')
      r.onerror = () => reject(r.error)
      r.onsuccess = () => {
        const db = r.result
        db.onversionchange = () => {
          db.close()
          connection = undefined
        }
        resolve(db)
      }
    }).catch((error) => {
      connection = undefined
      throw error
    })
  return connection
}
async function transact<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction('tracks', mode)
    const r = action(tx.objectStore('tracks'))
    tx.oncomplete = () => resolve(r.result)
    tx.onabort = tx.onerror = () => reject(tx.error || Error('本机音频存储暂不可用'))
  })
}
export function valid(bytes: Uint8Array) {
  const tag = (a: number, b: number) => String.fromCharCode(...bytes.slice(a, b))
  return tag(0, 3) === 'ID3' || tag(4, 8) === 'ftyp' || (bytes[0] === 255 && (bytes[1] & 224) === 224)
}
export async function save(id: string, blob: Blob) {
  const header = new Uint8Array(await blob.slice(0, 12).arrayBuffer())
  if (blob.size < 1024 || !valid(header)) throw Error('未取得有效的 MP3 或 M4A')
  await transact('readwrite', (s) => s.put(blob, id))
}
export async function download(id: string, url: string, signal?: AbortSignal) {
  const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal })
  if (!r.ok || r.status === 206) throw Error('HTTP ' + r.status)
  const b = await r.blob()
  if (signal?.aborted) throw Error('已取消')
  await save(id, b)
}
export async function keys() {
  const ids = await transact('readonly', (s) => s.getAllKeys())
  return ids.filter((id): id is string => typeof id === 'string')
}
export const read = (id: string): Promise<Blob | undefined> => transact('readonly', (s) => s.get(id))
export async function remove(id: string) {
  await transact('readwrite', (s) => s.delete(id))
}
