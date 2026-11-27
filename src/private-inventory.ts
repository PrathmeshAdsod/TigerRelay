import { pdfInventory } from './exposure.ts'
import { openWorkspaceDb } from './store.ts'
type InventoryFile = FileSystemFileHandle & {
  requestPermission: (options: { mode: 'read' }) => Promise<PermissionState>
}
const picker = (
  window as Window & {
    showOpenFilePicker?: (options: {
      multiple: false
      types: { description: string; accept: Record<string, string[]> }[]
    }) => Promise<InventoryFile[]>
  }
).showOpenFilePicker
export const supportsInventoryPicker = Boolean(picker)
export async function connectInventoryFile() {
  if (!picker)
    throw Error('Use desktop Chrome to connect a local npm lockfile.')
  const [handle] = await picker.call(window, {
    multiple: false,
    types: [
      {
        description: 'npm package-lock.json',
        accept: { 'application/json': ['.json'] },
      },
    ],
  })
  const id = 'SEC-FILE-' + crypto.randomUUID()
  const db = await openWorkspaceDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction('inventoryHandles', 'readwrite')
    tx.objectStore('inventoryHandles').put(handle, id)
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(Error('Cannot retain this file permission.'))
  })
  return id
}
export async function readInventoryFile(id: string) {
  const db = await openWorkspaceDb()
  const handle = await new Promise<InventoryFile | undefined>(
    (resolve, reject) => {
      const request = db
        .transaction('inventoryHandles')
        .objectStore('inventoryHandles')
        .get(id)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(Error('File permission unavailable.'))
    },
  )
  if (
    !handle ||
    (await handle.requestPermission({ mode: 'read' })) !== 'granted'
  )
    throw Error('File permission unavailable.')
  const file = await handle.getFile()
  if (file.size > 8_000_000) throw Error('Inventory exceeds 8 MB.')
  return pdfInventory(JSON.parse(await file.text()))
}
