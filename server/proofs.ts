import { join } from 'node:path'
import { lstat, mkdir, open, opendir, realpath } from 'node:fs/promises'
import { constants } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import {
  changes,
  checkName,
  maxProofBytes,
  scanProofs,
  sides,
} from '../src/proofs.ts'
import type { DeskEvent, Reader, Scan, Side } from '../src/proofs.ts'

export async function openProofDesk(dataDir: string) {
  const base = await realpath(dataDir)
  const folder = join(base, 'proof-desk')
  async function directory(path: string) {
    const info = await lstat(path)
    if (
      !info.isDirectory() ||
      info.isSymbolicLink() ||
      (await realpath(path)) !== path
    )
      throw Error('Use ordinary local folders inside the proof desk.')
  }
  await mkdir(folder, { recursive: true })
  await directory(folder)
  for (const side of sides) await mkdir(join(folder, side), { recursive: true })
  async function sidePath(side: Side) {
    if (!sides.includes(side)) throw Error('Unknown folder.')
    const path = join(folder, side)
    await directory(folder)
    await directory(path)
    return path
  }
  const reader: Reader = {
    async names(side) {
      const dir = await opendir(await sidePath(side))
      const names: string[] = []
      for await (const e of dir) {
        if (!e.isFile() || e.isSymbolicLink())
          throw Error(
            'Only ordinary files are supported. Move subfolders or links outside this job.',
          )
        names.push(checkName(e.name))
        if (names.length > 24) throw Error('Use up to 24 files in each folder.')
      }
      return names
    },
    async read(side, name) {
      const path = join(await sidePath(side), checkName(name))
      const meta = await lstat(path)
      if (
        !meta.isFile() ||
        meta.isSymbolicLink() ||
        meta.nlink !== 1 ||
        (await realpath(path)) !== path
      )
        throw Error('Only ordinary files in this job can be read.')
      const handle = await open(
        path,
        constants.O_RDONLY |
          (constants.O_NOFOLLOW ?? 0) |
          (constants.O_NONBLOCK ?? 0),
      )
      try {
        const st = await handle.stat()
        if (
          !st.isFile() ||
          st.ino !== meta.ino ||
          st.dev !== meta.dev ||
          st.size > maxProofBytes ||
          st.nlink !== 1
        )
          throw Error('File changed or exceeds 8 MB.')
        const bytes = new Uint8Array(st.size)
        let offset = 0
        while (offset < bytes.length) {
          const { bytesRead } = await handle.read(
            bytes,
            offset,
            bytes.length - offset,
            offset,
          )
          if (!bytesRead) throw Error('File changed during read.')
          offset += bytesRead
        }
        const end = await handle.stat()
        if (
          end.size !== st.size ||
          end.mtimeMs !== st.mtimeMs ||
          end.ctimeMs !== st.ctimeMs
        )
          throw Error('File changed during read.')
        return bytes
      } finally {
        await handle.close()
      }
    },
  }
  const db = new DatabaseSync(join(base, 'proof-desk.sqlite'))
  db.exec(
    'CREATE TABLE IF NOT EXISTS desk(id INTEGER PRIMARY KEY, data TEXT NOT NULL)',
  )
  type Log = { scan: Scan | null; events: DeskEvent[]; error: string }
  let state: Log = JSON.parse(
    String(
      db.prepare('SELECT data FROM desk WHERE id=1').get()?.data ?? 'null',
    ),
  ) ?? { scan: null, events: [], error: '' }
  let pending: Promise<void> | undefined
  async function collect() {
    if (pending) return pending
    pending = (async () => {
      const last = state
      try {
        const { scan } = await scanProofs(reader)
        const events = changes(last.scan, scan)
        if (last.error)
          events.unshift({ at: scan.checked, text: 'Folder access restored' })
        state = {
          scan,
          events: [...last.events, ...events].slice(-80),
          error: '',
        }
        if (events.length || last.error || !last.scan) persist()
      } catch {
        const error =
          'Cannot check the source. Check the folders, file limits and access permissions.'
        state = { ...last, error }
        if (last.error !== error) {
          state.events = [
            ...last.events,
            { at: new Date().toISOString(), text: error },
          ].slice(-80)
          persist()
        }
      }
    })().finally(() => {
      pending = undefined
    })
    return pending
  }
  function persist() {
    db.prepare('INSERT OR REPLACE INTO desk VALUES(1,?)').run(
      JSON.stringify(state),
    )
  }
  return {
    folder,
    reader,
    collect,
    status: () => ({ ...state, folder }),
    close: async () => {
      await pending
      db.close()
    },
  }
}
