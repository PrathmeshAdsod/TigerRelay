import { strToU8, zipSync } from 'fflate'

export const sides = ['approved', 'outgoing'] as const
export type Side = (typeof sides)[number]
export const maxProofBytes = 8_000_000
const totalBytes = 48_000_000
export function checkName(name: string) {
  if (
    !name ||
    name.length > 120 ||
    /^[. ]|[. ]$|[<>:"/\\|?*\x00-\x1f\x7f]|[\u202a-\u202e\u2066-\u2069]/u.test(
      name,
    ) ||
    /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(name)
  )
    throw Error(
      'Use ordinary file names and flat folders. Move hidden files or subfolders outside this job.',
    )
  return name
}
export type Reader = {
  names(side: Side): Promise<string[]>
  read(side: Side, name: string): Promise<Uint8Array<ArrayBuffer>>
}
export type ProofRow = {
  name: string
  status: 'Matches' | 'Changed' | 'Missing approval' | 'Missing outgoing'
  approved: string | null
  outgoing: string | null
}
export type Scan = { checked: string; rows: ProofRow[] }
export async function digest(bytes: Uint8Array<ArrayBuffer>) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (x) => x.toString(16).padStart(2, '0'),
  ).join('')
}
export function ready(s: Scan) {
  return s.rows.length > 0 && s.rows.every((r) => r.status === 'Matches')
}
export async function scanProofs(reader: Reader, pack = false) {
  async function listing(side: Side) {
    const names = (await reader.names(side)).map(checkName).sort()
    if (names.length > 24)
      throw Error('Use up to 24 files per folder for a single handoff.')
    return names
  }
  const lists = await Promise.all(sides.map(listing))
  const names = [...new Set(lists.flat())].sort()
  if (
    new Set(names.map((n) => n.normalize('NFC').toLowerCase())).size !==
    names.length
  )
    throw Error(
      'Two names differ only in casing or Unicode spelling. Rename them before handoff.',
    )
  const rows: ProofRow[] = []
  const files: Record<string, Uint8Array> = Object.create(null)
  let size = 0
  for (const name of names) {
    const hashes: (string | null)[] = []
    for (const [index, side] of sides.entries()) {
      if (!lists[index].includes(name)) {
        hashes.push(null)
        continue
      }
      const bytes = await reader.read(side, name)
      size += bytes.length
      if (bytes.length > maxProofBytes || size > totalBytes)
        throw Error('Use up to 8 MB per file and 48 MB across both folders.')
      hashes.push(await digest(bytes))
      if (pack && side === 'outgoing') files['files/' + name] = bytes
    }
    const [approved, outgoing] = hashes
    rows.push({
      name,
      approved,
      outgoing,
      status: !approved
        ? 'Missing approval'
        : !outgoing
          ? 'Missing outgoing'
          : approved === outgoing
            ? 'Matches'
            : 'Changed',
    })
  }
  const after = await Promise.all(sides.map(listing))
  if (JSON.stringify(lists) !== JSON.stringify(after))
    throw Error('The file list changed during this check. Check again.')
  const scan: Scan = { checked: new Date().toISOString(), rows }
  if (!pack || !ready(scan)) return { scan, archive: null }
  files['receipt.json'] = strToU8(
    JSON.stringify(
      {
        format: 'tigerrelay-handoff-v1',
        checked: scan.checked,
        algorithm: 'SHA-256',
        scope:
          'Outgoing bytes matched the corresponding reference copies at read time.',
        files: rows.map((r) => ({ name: r.name, sha256: r.outgoing })),
      },
      null,
      2,
    ),
  )
  return { scan, archive: zipSync(files, { level: 0 }) }
}
export type DeskEvent = { at: string; text: string }
export function changes(before: Scan | null, after: Scan): DeskEvent[] {
  const previous = new Map(before?.rows.map((r) => [r.name, r]) ?? [])
  const events: DeskEvent[] = []
  for (const row of after.rows) {
    if (JSON.stringify(previous.get(row.name)) !== JSON.stringify(row))
      events.push({ at: after.checked, text: row.name + ' · ' + row.status })
    previous.delete(row.name)
  }
  for (const name of previous.keys())
    events.push({
      at: after.checked,
      text: name + ' · Removed from both folders',
    })
  return events
}
export const demoName = 'workshop-flyer.txt'
export const approvedCopy =
  'Friday workshop · Introductory offer ₹999 per person. Book your seat.'
export const outgoingCopy =
  'Friday workshop · Introductory offer ₹1,499 per person. Book your seat.'
