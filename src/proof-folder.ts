import {
  approvedCopy,
  outgoingCopy,
  checkName,
  demoName,
  maxProofBytes,
  sides,
} from './proofs.ts'
import type { Reader, Side, DeskEvent, Scan } from './proofs.ts'
export type Folder = FileSystemDirectoryHandle & {
  values(): AsyncIterable<FileSystemHandle>
  queryPermission?(options: { mode: 'read' }): Promise<PermissionState>
  requestPermission?(options: { mode: 'read' }): Promise<PermissionState>
}
export type Source = { kind: 'demo' | 'folder'; folder: Folder; key: string }
export type History = { scan: Scan | null; events: DeskEvent[] }
let database: Promise<IDBDatabase> | undefined
async function db() {
  return (database ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('tigerrelay-proof-folders', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('desk')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => {
      database = undefined
      reject(Error('Cannot open folder storage.'))
    }
  }))
}
export async function stored<T>(key: string): Promise<T | undefined> {
  const database = await db()
  return new Promise((resolve, reject) => {
    const req = database.transaction('desk').objectStore('desk').get(key)
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
export async function keep(key: string, value: unknown) {
  const database = await db()
  return new Promise<void>((resolve, reject) => {
    const tx = database.transaction('desk', 'readwrite')
    tx.objectStore('desk').put(value, key)
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? Error('Folder storage interrupted.'))
  })
}
export function browserReader(folder: Folder): Reader {
  const dir = async (side: Side) =>
    (await folder.getDirectoryHandle(side)) as Folder
  return {
    async names(side) {
      const handle = await dir(side),
        names: string[] = []
      for await (const item of handle.values()) {
        if (item.kind !== 'file')
          throw Error('Use flat folders. Move subfolders outside this job.')
        names.push(checkName(item.name))
        if (names.length > 24) throw Error('Use up to 24 files in each folder.')
      }
      return names
    },
    async read(side, name) {
      const handle = await (await dir(side)).getFileHandle(checkName(name))
      const file = await handle.getFile()
      if (file.size > maxProofBytes) throw Error('Use files up to 8 MB.')
      return new Uint8Array(await file.arrayBuffer())
    },
  }
}
export async function demoWrite(
  folder: Folder,
  side: Side,
  name: string,
  text: string,
) {
  const dir = await folder.getDirectoryHandle(side, { create: true })
  const file = await dir.getFileHandle(name, { create: true })
  const stream = await file.createWritable()
  await stream.write(text)
  await stream.close()
}
export async function openDemo(): Promise<Source> {
  const root = await navigator.storage.getDirectory()
  const folder = (await root.getDirectoryHandle('tigerrelay-proof-demo-v1', {
    create: true,
  })) as Folder
  await navigator.locks.request('tigerrelay-proof-demo-setup', async () => {
    if (await stored('demo-initialized')) return
    for (const side of sides) {
      await demoWrite(
        folder,
        side,
        demoName,
        side === 'approved' ? approvedCopy : outgoingCopy,
      )
      await demoWrite(
        folder,
        side,
        'venue-note.txt',
        'Workshop entrance: east lobby. Doors open at 10 AM.',
      )
    }
    await keep('demo-initialized', true)
  })
  return { kind: 'demo', folder, key: 'demo' }
}
export const pickFolder = () =>
  (
    window as Window & {
      showDirectoryPicker?: (o: { mode: 'read'; id: string }) => Promise<Folder>
    }
  ).showDirectoryPicker
