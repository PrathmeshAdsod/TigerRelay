import { z } from 'zod'
import type { Workspace } from './domain.ts'
import {
  publishedId,
  publishedNotice,
  publishedCopies,
  publications,
} from './published-change.ts'

const label = z.string().trim().min(1).max(100)
const excerpt = z.string().trim().min(1).max(5500)
const why = z.string().trim().min(1).max(650)
const key = z.string().min(1).max(110)
const revision = z.number().int().positive()
export const noticeSchema = z.strictObject({
  title: label,
  source: label,
  text: excerpt,
  was: label,
  now: label,
})
export type Notice = z.infer<typeof noticeSchema>
export const copySchema = z.strictObject({
  name: label,
  text: excerpt,
  scope: z.string().max(320),
  hash: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
})
export type Copy = z.infer<typeof copySchema>
export const assignmentSchema = z.strictObject({
  format: z.literal('tigerrelay-change-request-v1'),
  token: z.uuid(),
  room: key,
  item: key,
  noticeVersion: revision,
  copyVersion: revision,
  owner: label,
  name: label,
  instruction: why,
})
export type Assignment = z.infer<typeof assignmentSchema>
export const returnSchema = z.strictObject({
  format: z.literal('tigerrelay-change-return-v1'),
  token: z.uuid(),
  room: key,
  item: key,
  noticeVersion: revision,
  copyVersion: revision,
  copy: copySchema,
})
export type OwnerReturn = z.infer<typeof returnSchema>
const versionKeys = { room: key, version: revision }
const decision = z.enum(['Confirmed', 'Confirmed by passage', 'Exception'])
const readingSchema = z.strictObject({
  item: key,
  copyVersion: revision,
  source: z.enum(['on_device', 'in_cloud']),
  category: z.enum(['consistent', 'conflicting', 'insufficient', 'ambiguous']),
  explanation: z.string().trim().min(1).max(1600),
  citations: z
    .array(z.enum(['Notice', 'Material']))
    .min(1)
    .max(2),
})
export type ChangeReading = z.infer<typeof readingSchema>
export type Material = {
  id: string
  copy: Copy
  owner: string
  version: number
  decision?: {
    kind: z.infer<typeof decision>
    why: string
    quote: string
    passage?: string
    at: string
  }
  request?: Assignment
  linked?: string
  missing?: boolean
  readings?: ChangeReading[]
}
export type ChangeRoom = {
  id: string
  sample: boolean
  notice: Notice
  version: number
  noticeVersion: number
  items: Material[]
  closed: boolean
  history: { at: string; text: string }[]
}
export const changeCommand = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('create'),
    id: z.uuid(),
    notice: noticeSchema,
  }),
  z.strictObject({ type: z.literal('demo') }),
  z.strictObject({ type: z.literal('published') }),
  z.strictObject({
    type: z.literal('revise'),
    ...versionKeys,
    notice: noticeSchema,
  }),
  z.strictObject({
    type: z.literal('add'),
    ...versionKeys,
    copies: z
      .array(
        z.strictObject({
          copy: copySchema,
          owner: label,
          linked: key.optional(),
        }),
      )
      .min(1)
      .max(12),
  }),
  z.strictObject({
    type: z.literal('replace'),
    ...versionKeys,
    item: key,
    copy: copySchema,
  }),
  z.strictObject({
    type: z.literal('sync'),
    ...versionKeys,
    updates: z
      .array(z.strictObject({ item: key, copy: copySchema.nullable() }))
      .min(1)
      .max(12),
  }),
  z.strictObject({
    type: z.literal('assign'),
    ...versionKeys,
    item: key,
    owner: label,
    instruction: why,
    token: z.uuid(),
  }),
  z.strictObject({
    type: z.literal('return'),
    ...versionKeys,
    packet: returnSchema,
  }),
  z.strictObject({
    type: z.literal('decide'),
    ...versionKeys,
    item: key,
    kind: decision,
    why,
    quote: z.string().trim().min(1).max(5500),
    passage: excerpt.optional(),
  }),
  z.strictObject({ type: z.literal('close'), ...versionKeys }),
  z.strictObject({
    type: z.literal('readings'),
    ...versionKeys,
    results: z.array(readingSchema).min(1).max(12),
  }),
])
export type ChangeCommand = z.infer<typeof changeCommand>
export const roomDemoId = 'CHANGE-VENUE'
export const venueNotice: Notice = {
  title: 'Move attendee check-in',
  source: 'Operations lead · revised venue instructions',
  was: 'North Hall',
  now: 'River Room',
  text: 'Move attendee check-in from North Hall to River Room. Keep vendor unloading at North Hall. The loading entrance and delivery window stay the same.',
}
export const vendorCopy =
  'Vendors: unload at North Hall. Keep the loading entrance clear after your delivery.'
const briefDemo = [
  [
    'Attendee invitation',
    'Communications',
    'Welcome to the workshop. Pick up your badge at North Hall before the opening talk.',
  ],
  [
    'Volunteer run sheet',
    'Floor lead',
    'Direct attendees to River Room for badge pickup.',
  ],
  ['Supplier instructions', 'Vendor liaison', vendorCopy],
]
export const pastedScope = 'Supplied text'
export function noticePassages(text: string) {
  return typeof Intl.Segmenter === 'function'
    ? Array.from(
        new Intl.Segmenter('en', { granularity: 'sentence' }).segment(text),
        (part) => part.segment.trim(),
      ).filter(Boolean)
    : [text]
}
const commonWords = new Set(
  'the and for from that this with your their they the will have keep after before should must only into same use'.split(
    ' ',
  ),
)
function searchTerms(text: string) {
  return new Set(
    (
      text
        .normalize('NFKC')
        .toLowerCase()
        .match(/[\p{L}\p{N}]{3,}/gu) ?? []
    )
      .filter((w) => !commonWords.has(w))
      .map((w) =>
        w.length > 4 ? w.replace(/s$/, '').replace(/^(.{4,})ing$/, '$1') : w,
      ),
  )
}
// Prefer words shared exclusively with one instruction. An ambiguous tie has no suggestion.
export function matchingPassage(notice: Notice, material: string, name = '') {
  const terms = searchTerms(name + ' ' + material)
  const rows = noticePassages(notice.text).map((passage) => ({
    passage,
    words: searchTerms(passage),
  }))
  const frequency = new Map<string, number>()
  for (const { words } of rows)
    for (const w of words) frequency.set(w, (frequency.get(w) ?? 0) + 1)
  const ranked = rows
    .map(({ passage, words }) => {
      const shared = [...words].filter((w) => terms.has(w))
      return {
        passage,
        count: shared.length,
        score:
          shared.length < 2
            ? 0
            : shared.reduce((sum, w) => sum + 1 / frequency.get(w)!, 0),
      }
    })
    .sort((a, b) => b.score - a.score || b.count - a.count)
  return ranked[0]?.score > 0 &&
    (ranked[0].score !== ranked[1]?.score ||
      ranked[0].count !== ranked[1]?.count)
    ? ranked[0].passage
    : undefined
}
function occurrence(text: string, phrase: string) {
  const escaped = phrase.replace(/[.*+?^$()|[\]\\]/g, '\\$&')
  return new RegExp(
    '(?<![\\p{L}\\p{N}])' + escaped + '(?![\\p{L}\\p{N}])',
    'iu',
  ).test(text)
}
export function signal(n: Notice, text: string) {
  const old = occurrence(text, n.was),
    current = occurrence(text, n.now)
  return old && current
    ? 'Both terms found'
    : old
      ? 'Old wording found'
      : current
        ? 'New wording found'
        : 'No exact wording'
}
export function passageWording(passage: string | undefined, material: string) {
  if (!passage || /\b(?:if|unless|never|not|might|could)\b/i.test(passage))
    return
  const pair =
    /\b(?:mov(?:e|es|ed|ing)|switch(?:es|ed)?|chang(?:e|es|ed)|relocat(?:e|es|ed)|shift(?:s|ed)?)\b[^.!?;]*?\bfrom\s+([^,.!?;]{1,100}?)\s+to\s+([^,.!?;]{1,100}?)[.!?]?$/iu.exec(
      passage,
    )
  if (!pair) return
  const was = pair[1].trim().replace(/^the\s+/i, ''),
    now = pair[2].trim().replace(/^the\s+/i, '')
  if (!was || !now || was.toLowerCase() === now.toLowerCase()) return
  const old = occurrence(material, was),
    current = occurrence(material, now)
  if (old === current) return
  return { was, now, found: old ? ('previous' as const) : ('new' as const) }
}
function validateNotice(n: Notice) {
  if (
    n.was.toLocaleLowerCase() === n.now.toLocaleLowerCase() ||
    !occurrence(n.text, n.was) ||
    !occurrence(n.text, n.now)
  )
    throw Error('Use two different phrases quoted from the change notice.')
}
export function itemState(item: Material) {
  return item.missing
    ? 'Source missing'
    : (item.decision?.kind ?? (item.request ? 'With owner' : 'Needs review'))
}
export function canClose(room: ChangeRoom) {
  return (
    room.items.length > 0 && room.items.every((i) => !i.missing && !!i.decision)
  )
}
export function instructionFor(room: ChangeRoom, item: Material) {
  return (
    'Review ' +
    item.copy.name +
    ' for the change from “' +
    room.notice.was +
    '” to “' +
    room.notice.now +
    '”. Update only the instructions that apply to your audience. ' +
    (item.linked
      ? 'Save the revised document in its connected folder.'
      : 'Return the revised copy to the coordinator.')
  ).slice(0, 650)
}
function replaceCopy(item: Material, copy: Copy) {
  if (!item.missing && JSON.stringify(copy) === JSON.stringify(item.copy))
    return false
  item.copy = copy
  item.version++
  delete item.missing
  delete item.decision
  delete item.request
  delete item.readings
  return true
}
export function matchesRequest(room: ChangeRoom, p: OwnerReturn) {
  const item = room.items.find((i) => i.id === p.item)
  return (
    p.room === room.id &&
    !!item &&
    !item.missing &&
    item.request?.token === p.token &&
    item.version === p.copyVersion &&
    room.noticeVersion === p.noticeVersion
  )
}
export function changeWorkspace(s: Workspace, raw: ChangeCommand, at: string) {
  const cmd = changeCommand.parse(raw)
  const rooms = (s.changeRooms ??= [])
  if (
    cmd.type === 'demo' ||
    cmd.type === 'published' ||
    cmd.type === 'create'
  ) {
    const sample = cmd.type === 'demo',
      archived = cmd.type === 'published',
      id = sample ? roomDemoId : archived ? publishedId : cmd.id
    if (rooms.some((r) => r.id === id)) return
    if (rooms.length >= 24)
      throw Error('This workspace already has 24 change rooms.')
    const notice = sample
      ? { ...venueNotice }
      : archived
        ? { ...publishedNotice }
        : cmd.notice
    validateNotice(notice)
    const items = archived
      ? publishedCopies.map(({ id, name, text, publication }) => ({
          id,
          version: 1,
          owner: 'Unassigned',
          copy: {
            name,
            text,
            scope: 'Historical summary · ' + publications[publication].label,
          },
        }))
      : sample
        ? briefDemo.map(([name, owner, text], i) => ({
            id: 'DOC-' + (i + 1),
            version: 1,
            owner,
            copy: { name, text, scope: pastedScope },
          }))
        : []
    rooms.unshift({
      id,
      sample,
      version: 1,
      noticeVersion: 1,
      notice,
      items,
      closed: false,
      history: [{ at, text: 'Opened change from ' + notice.source }],
    })
    s.generation++
    return
  }
  const index = rooms.findIndex((r) => r.id === cmd.room)
  if (index < 0 || rooms[index].version !== cmd.version)
    throw Error('This change has a newer version. Review it and retry.')
  const room = structuredClone(rooms[index])
  const log = (text: string) => {
    room.history.push({ at, text })
    if (room.history.length > 240) room.history.shift()
  }
  const get = (id: string) => {
    const i = room.items.find((x) => x.id === id)
    if (!i) throw Error('Material is missing.')
    return i
  }
  if (cmd.type === 'readings') {
    for (const a of cmd.results) {
      const item = get(a.item)
      if (item.missing || item.version !== a.copyVersion)
        throw Error('This reading belongs to a previous copy.')
      if (
        a.source === 'in_cloud' &&
        (!sampleVendor(room, item) || a.citations.some((c) => c !== 'Material'))
      )
        throw Error('Only the curated supplier material has a cloud reading.')
      if (
        (a.category === 'conflicting' || a.category === 'consistent') &&
        new Set(a.citations).size < 2
      )
        throw Error('A comparison must cite both sources.')
      item.readings = [
        ...(item.readings ?? []).filter((r) => r.source !== a.source),
        a,
      ]
    }
    room.version++
    rooms[index] = room
    s.generation++
    return
  }
  if (cmd.type === 'close') {
    if (room.closed) return
    if (!canClose(room))
      throw Error('Review every current material before closing this change.')
    room.closed = true
    log(
      'Closed change after checking ' +
        room.items.length +
        ' current material versions.',
    )
  } else {
    if (cmd.type === 'revise') {
      validateNotice(cmd.notice)
      if (JSON.stringify(cmd.notice) === JSON.stringify(room.notice)) return
      log(
        'Superseded notice v' +
          room.noticeVersion +
          ' from ' +
          room.notice.source +
          ': ' +
          room.notice.text,
      )
      room.notice = cmd.notice
      room.noticeVersion++
      for (const i of room.items) {
        delete i.decision
        delete i.request
        delete i.readings
      }
      log(
        'Notice v' +
          room.noticeVersion +
          ' recorded. Every material requires review.',
      )
    } else if (cmd.type === 'add') {
      if (room.items.length + cmd.copies.length > 12)
        throw Error('Use up to 12 tracked materials per change.')
      const names = [
        ...room.items.map((i) => i.copy.name),
        ...cmd.copies.map((x) => x.copy.name),
      ].map((n) => n.normalize('NFC').toLowerCase())
      if (new Set(names).size !== names.length)
        throw Error(
          'A material with that name already exists. Use its replacement action.',
        )
      for (const m of cmd.copies) {
        room.items.push({ ...m, id: crypto.randomUUID(), version: 1 })
        log('Added ' + m.copy.name + ' for ' + m.owner)
      }
    } else if (cmd.type === 'sync') {
      let changed = false
      for (const u of cmd.updates) {
        const i = get(u.item)
        if (!i.linked) throw Error('Only connected materials can synchronize.')
        if (u.copy) {
          if (!replaceCopy(i, u.copy)) continue
        } else {
          if (i.missing) continue
          i.missing = true
          i.version++
          delete i.decision
          delete i.request
          delete i.readings
        }
        changed = true
        log(
          i.copy.name +
            ' · ' +
            (u.copy ? 'observed new file version' : 'source missing') +
            ' · review reopened',
        )
      }
      if (!changed) return
    } else if (cmd.type === 'return') {
      const p = cmd.packet
      if (!matchesRequest(room, p))
        throw Error(
          'This return does not match an open assignment for the current notice and copy.',
        )
      const i = get(p.item)
      if (i.linked)
        throw Error(
          'Replace the file in the watched folder so the watcher can verify the actual copy.',
        )
      if (p.copy.text === i.copy.text)
        throw Error(
          'The returned excerpt has the same wording. Request a correction or review the existing version.',
        )
      replaceCopy(i, { ...p.copy, name: i.copy.name })
      log(
        'Received revised ' +
          i.copy.name +
          ' for ' +
          i.owner +
          ' · v' +
          i.version +
          ' awaiting review',
      )
    } else {
      const i = get(cmd.item)
      if (i.missing)
        throw Error('Restore the missing source before reviewing it.')
      if (cmd.type === 'replace') {
        if (i.linked) throw Error('Replace the file in its connected folder.')
        if (!replaceCopy(i, { ...cmd.copy, name: i.copy.name })) return
        log('Replaced ' + i.copy.name + ' · v' + i.version + ' awaiting review')
      } else if (cmd.type === 'assign') {
        i.owner = cmd.owner
        i.request = {
          format: 'tigerrelay-change-request-v1',
          token: cmd.token,
          room: room.id,
          item: i.id,
          noticeVersion: room.noticeVersion,
          copyVersion: i.version,
          owner: i.owner,
          name: i.copy.name,
          instruction: cmd.instruction,
        }
        delete i.decision
        log(
          'Requested correction of ' +
            i.copy.name +
            ' v' +
            i.version +
            ' from ' +
            i.owner,
        )
      } else {
        if (!room.notice.text.includes(cmd.quote))
          throw Error('Cite exact words from the current change notice.')
        if (
          cmd.kind === 'Confirmed' &&
          signal(room.notice, i.copy.text) !== 'New wording found'
        )
          throw Error(
            'Confirm the new wording, compare exact passages for equivalent instructions, or record a scoped exception.',
          )
        if (
          cmd.kind === 'Confirmed by passage' &&
          (!cmd.passage || !i.copy.text.includes(cmd.passage))
        )
          throw Error('Quote the exact supporting words in this material.')
        const passage =
          cmd.kind === 'Confirmed by passage' ? cmd.passage : undefined
        i.decision = {
          kind: cmd.kind,
          why: cmd.why,
          quote: cmd.quote,
          ...(passage ? { passage } : {}),
          at,
        }
        delete i.request
        log(
          i.copy.name +
            ' v' +
            i.version +
            ' · ' +
            cmd.kind +
            ' against notice v' +
            room.noticeVersion +
            ' · ' +
            cmd.why +
            ' · “' +
            cmd.quote +
            '”' +
            (passage ? ' · Material: “' + passage + '”' : ''),
        )
      }
    }
    if (room.closed) {
      room.closed = false
      log('Reopened the closed change.')
    }
  }
  room.version++
  rooms[index] = room
  s.generation++
}
export function report(room: ChangeRoom) {
  return [
    room.notice.title,
    room.closed ? 'Closed change record' : 'Open change brief',
    'Notice v' + room.noticeVersion + ' · ' + room.notice.source,
    room.notice.text,
    ...(room.id === publishedId
      ? publications.map((p) => p.label + ' · ' + p.url)
      : []),
    '',
    ...room.items.flatMap((i) => [
      i.copy.name + ' v' + i.version + ' · ' + i.owner + ' · ' + itemState(i),
      'Material (' + i.copy.scope + '): ' + i.copy.text,
      ...(i.copy.hash ? ['File SHA-256: ' + i.copy.hash] : []),
      i.decision
        ? i.decision.why + ' | Source: ' + i.decision.quote
        : (i.request?.instruction ??
          (i.missing ? 'Restore the source.' : 'Review the current material.')),
      '',
    ]),
    'Review history',
    ...room.history.map((e) => e.at + '  ' + e.text),
  ].join('\n')
}
export function sampleVendor(room: ChangeRoom, i: Material) {
  return (
    room.sample &&
    room.id === roomDemoId &&
    room.noticeVersion === 1 &&
    i.id === 'DOC-3' &&
    i.version === 1 &&
    i.copy.text === vendorCopy &&
    !i.missing
  )
}
