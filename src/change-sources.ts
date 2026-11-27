import { stored, keep, pickFolder, browserReader } from './proof-folder.ts'
import type { Source, Folder } from './proof-folder.ts'
import { installed, checkInstalledDesk, installedOutgoing } from './store.ts'
import { digest } from './proofs.ts'
import { readSource, acceptedFiles } from './read-source.ts'
import type { Copy, Material, ChangeRoom } from './change-room.ts'
export async function copyFromFile(file: File) {
  if (file.size > 8_000_000) throw Error('Use files up to 8 MB.')
  const { text, scope } = await readSource(file, () => {})
  return {
    name: file.name,
    text,
    scope,
    hash: await digest(new Uint8Array(await file.arrayBuffer())),
  }
}
export async function outgoingFolder() {
  const selected = await stored<
    Source | { kind: 'installed'; key: 'installed' } | null
  >('source')
  if (selected === null || (!selected && !installed))
    throw Error('Connect a folder in Handoff desk first.')
  if (!selected || selected.kind === 'installed') {
    const status = await checkInstalledDesk()
    if (status.error || !status.scan)
      throw Error('The installed folder is unavailable.')
    return {
      key: 'installed',
      names: status.scan.rows.filter((r) => r.outgoing).map((r) => r.name),
      read: installedOutgoing,
    }
  }
  const reader = browserReader(selected.folder)
  return {
    key: selected.key,
    names: await reader.names('outgoing'),
    read: (name: string) => reader.read('outgoing', name),
  }
}
export const supported = (n: string) =>
  acceptedFiles.split(',').some((ext) => n.toLowerCase().endsWith(ext))
async function workingSource(key: string, dir: Folder) {
  const names: string[] = []
  if (
    dir.queryPermission &&
    (await dir.queryPermission({ mode: 'read' })) !== 'granted'
  )
    throw Error('Reconnect the working folder to restore read access.')
  for await (const entry of dir.values()) {
    if (entry.kind === 'file' && supported(entry.name)) names.push(entry.name)
    if (names.length > 40)
      throw Error(
        'Choose a folder with at most 40 supported documents at its top level.',
      )
  }
  return {
    key,
    names: names.sort(),
    read: async (name: string) => {
      const file = await (await dir.getFileHandle(name)).getFile()
      if (file.size > 8_000_000) throw Error('Use files up to 8 MB.')
      return new Uint8Array(await file.arrayBuffer())
    },
  }
}
export async function selectWorkingFolder(room: ChangeRoom) {
  const picker = pickFolder()
  if (!picker)
    throw Error(
      'This browser cannot link a working folder. Use Read local files to import documents.',
    )
  const dir = await picker.call(window, {
    mode: 'read',
    id: 'change-materials',
  })
  const key = 'working:' + room.id
  const previous = await stored<Folder>(key)
  if (
    room.items.some((i) => i.linked === key) &&
    (!previous || !(await dir.isSameEntry(previous)))
  )
    throw Error('Choose the original working folder for these tracked files.')
  const source = await workingSource(key, dir)
  await keep(key, dir)
  return source
}
export async function refreshMaterials(items: Material[]) {
  const linked = items.filter((i) => i.linked)
  if (!linked.length) return []
  const sources = new Map<string, Awaited<ReturnType<typeof outgoingFolder>>>()
  const updates: { item: string; copy: Copy | null }[] = []
  for (const i of linked) {
    const key = i.linked!
    let folder = sources.get(key)
    if (!folder) {
      if (key.startsWith('working:')) {
        const dir = await stored<Folder>(key)
        if (!dir)
          throw Error(
            'The working folder is unavailable in this browser profile.',
          )
        folder = await workingSource(key, dir)
      } else folder = await outgoingFolder()
      sources.set(key, folder)
    }
    if (i.linked !== folder.key)
      throw Error(
        'Reconnect the original handoff folder to check its linked materials.',
      )
    if (!folder.names.includes(i.copy.name)) {
      if (!i.missing) updates.push({ item: i.id, copy: null })
      continue
    }
    const bytes = await folder.read(i.copy.name)
    const hash = await digest(bytes)
    if (!i.missing && hash === i.copy.hash) continue
    const { text, scope } = await readSource(
      new File([bytes], i.copy.name),
      () => {},
    )
    updates.push({ item: i.id, copy: { name: i.copy.name, text, scope, hash } })
  }
  return updates
}
