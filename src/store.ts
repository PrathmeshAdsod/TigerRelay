import { initialState, upgradeWorkspace } from './domain.ts'
import type { Workspace, SourceRecord } from './domain.ts'
import { execute } from './operations.ts'
import type { RequestData } from './operations.ts'
const token = document.querySelector<HTMLMetaElement>(
  'meta[name="tigerrelay-session"]',
)?.content
export const installed = Boolean(token)
export type Health = {
  status: string
  lastRead: string | null
  lastEvent: string | null
  count: number
  error?: string
}
let dbPromise: Promise<IDBDatabase> | undefined
export function openWorkspaceDb() {
  return (dbPromise ??= new Promise<IDBDatabase>((resolve, reject) => {
    const open = indexedDB.open('tigerrelay-workspace-v1', 2)
    open.onupgradeneeded = () => {
      for (const name of ['workspace', 'register', 'inventoryHandles'])
        if (!open.result.objectStoreNames.contains(name))
          open.result.createObjectStore(name)
    }
    open.onsuccess = () => {
      open.result.onversionchange = () => {
        open.result.close()
        dbPromise = undefined
      }
      resolve(open.result)
    }
    open.onblocked = () => {
      dbPromise = undefined
      reject(
        Error(
          'Close older TigerRelay tabs and reload to upgrade local storage.',
        ),
      )
    }
    open.onerror = () => {
      dbPromise = undefined
      reject(
        Error(
          'Browser storage could not be opened. Check site storage permissions.',
        ),
      )
    }
  }))
}
async function local(req?: RequestData): Promise<Workspace> {
  const database = await openWorkspaceDb()
  return new Promise((resolve, reject) => {
    const tx = database.transaction(
        ['workspace', 'register', 'inventoryHandles'],
        'readwrite',
      ),
      ws = tx.objectStore('workspace'),
      register = tx.objectStore('register')
    let error: unknown, result: Workspace
    const load = ws.get('state')
    load.onsuccess = () => {
      const state: Workspace = load.result ?? initialState()
      const upgraded = upgradeWorkspace(state)
      const finish = (record: SourceRecord | null, readFailed = false) => {
        try {
          result = req
            ? execute(state, req, {
                read: () => {
                  if (readFailed) throw Error('Source read failed')
                  return record
                },
                write: (r) => {
                  register.put(r, r.caseId)
                },
                remove: (k) => {
                  register.delete(k)
                  tx.objectStore('inventoryHandles').delete(k)
                },
                clear: () => {
                  register.clear()
                  tx.objectStore('inventoryHandles').clear()
                },
              })
            : state
          if (req || !load.result || upgraded) ws.put(result, 'state')
        } catch (e) {
          error = e
          tx.abort()
        }
      }
      if (req?.operation.kind === 'read-sample') {
        const read = register.get(req.caseId)
        read.onsuccess = () => finish(read.result ?? null)
        read.onerror = (e) => {
          e.preventDefault()
          e.stopPropagation()
          finish(null, true)
        }
      } else finish(null)
    }
    tx.oncomplete = () => resolve(result)
    tx.onabort = () =>
      reject(
        error ?? Error('Storage transaction interrupted. Reload to retry.'),
      )
  })
}
async function response(path: string, body?: unknown): Promise<Response> {
  let r: Response
  try {
    r = await fetch('/api/' + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        'X-TigerRelay-Session': token ?? '',
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    })
  } catch {
    throw Error('Local service unavailable. Restart the collector and refresh.')
  }
  if (!r.ok) throw Error((await r.json()).error ?? 'Service request failed.')
  return r
}
async function api<T>(path: string, body?: unknown): Promise<T> {
  return (await response(path, body)).json()
}
export const installedDesk = () =>
  api<import('./proof-folder.ts').History & { folder: string; error: string }>(
    'proofs',
  )
export const checkInstalledDesk = () =>
  api<Awaited<ReturnType<typeof installedDesk>>>('proofs/check', {})
export const installedOutgoing = async (name: string) =>
  new Uint8Array(
    await (await response('proofs/outgoing', { name })).arrayBuffer(),
  )
export const installedPackage = async () =>
  (await response('proofs/package', {})).blob()
export async function installedPair(name: string) {
  const { files } = await api<{ files: string[] }>('proofs/pair', { name })
  return files.map((f) => Uint8Array.from(atob(f), (c) => c.charCodeAt(0)))
}
export const readWorkspace = () =>
  installed ? api<Workspace>('workspace') : local()
export const commit = (req: RequestData) =>
  installed ? api<Workspace>('workspace', req) : local(req)
export const sourceHealth = () => api<Health>('health')
export const readInstalledExposure = (
  reviewId: string | null,
  revision: number,
) => api<Workspace>('exposure/read', { reviewId, revision })
export const produce = () => api<{ id: number }>('sample-event', {})
export async function readFile(file: File) {
  if (file.size > 64000) throw Error('Files must be 64 KB or smaller.')
  try {
    return JSON.parse(await file.text()) as unknown
  } catch {
    throw Error('Choose a valid JSON file.')
  }
}
export function download(name: string, obj: unknown) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
