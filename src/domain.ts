import { z } from 'zod'
import {
  exposureRead,
  contextSelection,
  exposureContextInput,
  exposureOutcome,
  exposureLabel,
  recordExposure,
} from './exposure.ts'
import type { ExposureRead } from './exposure.ts'
import {
  hasPublicReaderGuidance,
  publicReaderGuidance,
} from './reader-guidance.ts'
import { assessCase } from './assessment.ts'
import {
  caseQuestion,
  makeStory,
  sourceInput,
  sourceRecord,
  storyFor,
  storySources,
} from './stories.ts'
import {
  accessDemoId,
  accessEvidence,
  compareAccess,
  demoAccess,
  followupTicket,
  makeAccessCase,
} from './access-review.ts'
import type { AccessEvidence } from './access-review.ts'
import {
  hostingId,
  hostingUrl,
  changeRecord,
  hostingCase,
  hostingRead,
  hostingOutcome,
  readDescription,
} from './hosting-evidence.ts'
import catalog from './data/cases.json' with { type: 'json' }

export const VERSION = 1
export const POLICY = 'curated-fields-v1'
export const MAX_FILE = 64000
const short = z.string().trim().min(1).max(120)
const prose = z.string().trim().min(1).max(1600)
const date = z.iso.datetime({ offset: true })
const originalText = (limit: number) =>
  z
    .string()
    .max(limit)
    .refine((v) => v.trim().length > 0, 'Source text is empty.')
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,96}$/)
export const importedAlert = z.strictObject({
  version: z.literal(1),
  kind: z.literal('authorized-observation'),
  recordId: id.max(72),
  title: originalText(120),
  observedAt: date,
  description: originalText(1600),
  source: originalText(120),
})
export const findingSchema = z.strictObject({
  category: z.enum([
    'consistent',
    'planned',
    'not_expected',
    'ambiguous',
    'conflicting',
    'insufficient',
  ]),
  evidenceIds: z.array(id).min(1).max(10),
  explanation: prose,
  questions: z.array(short).max(4),
})
export type Finding = z.infer<typeof findingSchema>
export type Evidence = {
  passages?: { id: string; quote: string }[]
  id: string
  kind: string
  text: string
  source: string
  time: string | null
  ingested: string
  classification: 'Sample eligible' | 'Release eligible' | 'Local only'
}
export type Decision = 'Request evidence' | 'Record review'
export type Review = {
  id: string
  revision: number
  reviewer: string
  rationale: string
  decision: Decision
  at: string
}
export type Outcome =
  | 'Not checked'
  | 'Unknown'
  | 'Verified'
  | 'Mismatch'
  | 'Unavailable'
export type Check = {
  outcome: Outcome
  at: string
  reviewId: string
  reference: string
}
export type Packet = ReturnType<typeof packetFor>
export type Inference = {
  route: 'local' | 'cloud'
  source: 'on_device' | 'in_cloud' | 'unknown'
  revision: number
  at: string
  input: string
  result: Finding
}
export type Case = {
  exposure?: ExposureRead
  monitoredHosting?: import('./hosting-evidence.ts').HostingRead
  question?: string
  access?: AccessEvidence
  id: string
  title: string
  origin: 'sample' | 'imported' | 'collector' | 'deployment' | 'advisory'
  revision: number
  health: string
  records: Evidence[]
  activity: { at: string; text: string }[]
  reviews: Review[]
  checks: Check[]
  analyses: Inference[]
  exports: string[]
  accepted: string[]
  lastChanged: string
}
export type Workspace = {
  changeRooms?: import('./change-room.ts').ChangeRoom[]
  schema: 1
  generation: number
  cases: Case[]
  releaseWorkspace?: true
}
export function isPracticeCase(c: Case) {
  return c.origin === 'sample' || c.origin === 'collector'
}
export const samples = catalog.cases
const names: Record<string, string> = {
  'TR-001': 'Administrative change',
  'TR-002': 'Unexpected access review',
  'TR-017': 'Scheduled record update',
  'TR-021': 'Approval scope mismatch',
  'TR-031': 'Conflicting operator notes',
  'TR-043': 'Unavailable review source',
}
const titles: Record<string, string> = {
  deployed_reader: 'Deployed reader evidence',
  vendor_advisory: 'Vendor advisory',
  dependency_inventory: 'Component inventory',
  source_excerpt: 'Source excerpt',
  comparison_note: 'Pinned passages',
  access_change: 'Policy attachment',
  approval_ticket: 'Change ticket',
  observation: 'Observed change',
  operator_note: 'Private note',
  synthetic_approval_record: 'Approval record',
  synthetic_verification_record: 'Recorded check',
  review_note: 'Reviewer response',
  correction: 'Operator annotation',
  configuration: 'Versioned configuration',
  hosting_read: 'Live Hosting response',
  recorded_hosting_read: 'Recorded Hosting response',
}
export const kindName = (kind: string) => titles[kind] ?? 'Observation'
export function seedCase(caseId: string): Case {
  const raw = samples.find((s) => s.case_id === caseId)
  if (!raw) throw Error('Unknown sample case.')
  const o = raw.observed_record,
    at = o.observed_at,
    ingested = new Date().toISOString()
  const records: Evidence[] = [
    {
      id: o.id,
      kind: o.kind,
      text: o.description,
      source: 'Sample audit log',
      time: at,
      ingested,
      classification: 'Sample eligible',
    },
  ]
  for (const n of raw.private_context)
    records.push({
      id: n.id,
      kind: n.kind,
      text: n.text,
      source: 'Operator notebook',
      time: null,
      ingested,
      classification: 'Local only',
    })
  const a = raw.approval_record,
    v = raw.verification_record
  if (a)
    records.push({
      id: a.id,
      kind: a.kind,
      text: [a.entity_alias, a.scope, a.record_state, a.freshness].join(' · '),
      source: 'Approval register',
      time: null,
      ingested,
      classification: 'Sample eligible',
    })
  if (v)
    records.push({
      id: v.id,
      kind: v.kind,
      text: [
        v.expected_condition,
        v.observed_condition ?? 'unknown',
        v.read_status,
        v.freshness,
      ].join(' · '),
      source: 'Historical sample read',
      time: null,
      ingested,
      classification: 'Local only',
    })
  return {
    id: caseId,
    title: names[caseId] ?? o.description,
    origin: 'sample',
    revision: 1,
    health: raw.source_status,
    records,
    reviews: [],
    checks: [],
    activity: [
      { at: ingested, text: 'Sample evidence loaded into this workspace' },
    ],
    analyses: [],
    exports: [],
    accepted: [],
    lastChanged: at,
  }
}
export const initialState = (): Workspace => ({
  schema: 1,
  generation: 1,
  releaseWorkspace: true,
  cases: [hostingCase()],
})
export function upgradeWorkspace(s: Workspace) {
  const oldScope = s.cases
    .flatMap((c) => (c.origin === 'deployment' ? c.records : []))
    .filter((r) => r.classification === 'Release eligible')
  if (s.releaseWorkspace && !oldScope.length) return false
  for (const record of oldScope) record.classification = 'Local only'
  if (!s.releaseWorkspace && !s.cases.some((c) => c.id === hostingId))
    s.cases.unshift(hostingCase())
  s.releaseWorkspace = true
  s.generation++
  return true
}
export function ordered(records: Evidence[]) {
  return [...records].sort(
    (a, b) =>
      Number(a.time === null) - Number(b.time === null) ||
      (a.time ? Date.parse(a.time) : 0) - (b.time ? Date.parse(b.time) : 0) ||
      a.id.localeCompare(b.id),
  )
}
export function currentReview(c: Case) {
  return c.reviews.findLast((r) => r.revision === c.revision)
}
export function currentCheck(c: Case) {
  // Older release checks verified the inventory only, before deployed-reader evidence existed.
  if (c.exposure?.source === 'Release inventory' && !c.exposure.deployment)
    return undefined
  return c.checks.findLast((v) => v.reviewId === currentReview(c)?.id)
}
export function stage(c: Case) {
  const r = currentReview(c)
  return !r
    ? 'Needs review'
    : r.decision === 'Request evidence'
      ? 'Awaiting evidence'
      : currentCheck(c)?.outcome === 'Verified'
        ? 'Checked'
        : 'Reviewed'
}
export function manualFinding(c: Case) {
  if (c.exposure) {
    const ids = ['vendor_advisory', 'dependency_inventory'].flatMap((kind) =>
      c.records
        .filter((r) => r.kind === kind)
        .slice(-1)
        .map((r) => r.id),
    )
    return {
      title: exposureLabel[exposureOutcome(c.exposure)],
      text: 'Compare every identified PDF.js version with Mozilla’s published affected range. This reading covers the named inventory and advisory.',
      question:
        'Which customer workflow uses this build, and does the inventory cover the copy customers receive?',
      ids,
    }
  }
  if (c.question) {
    const sources = storySources(c)
    return {
      title: 'Source review',
      text:
        sources.length === 1
          ? 'One source is available. Add another account to compare.'
          : 'Compare the original wording and record what you can establish.',
      question: c.question,
      ids: sources.slice(-2).map((r) => r.id),
    }
  }
  if (c.access) {
    const result = compareAccess(c.access)
    const latestTicket = c.records.findLast((r) => r.kind === 'approval_ticket')
    return {
      title: result.title,
      text: result.detail,
      ids: [c.records[0].id, ...(latestTicket ? [latestTicket.id] : [])],
      question:
        'What independent record ties this exact access change to an approval?',
    }
  }
  if (c.origin === 'deployment') {
    const latest = c.records.findLast((e) => e.kind === 'hosting_read')
    return {
      title: latest
        ? 'Compare the response with the change'
        : 'Configuration needs a live check',
      text: latest
        ? latest.text
        : 'Git records the intended cache policy. Capture a response from Firebase Hosting to see what a visitor actually receives.',
      ids: latest ? [changeRecord.id, latest.id] : [changeRecord.id],
      question:
        'Does the regional response carry both private and no-store when you check it?',
    }
  }
  const raw =
    c.origin === 'sample' ? samples.find((s) => s.case_id === c.id) : undefined
  const a = raw?.approval_record,
    o = raw?.observed_record
  const ref = c.records[0].id
  if (c.health === 'unavailable')
    return {
      title: 'Source unavailable',
      text: 'The sample source cannot supply a fresh read. Its current condition is unknown.',
      ids: [ref],
      question: 'Restore source coverage before checking the outcome.',
    }
  if (a && o) {
    if (a.entity_alias !== o.entity_alias || a.scope !== o.scope)
      return {
        title: 'Approval covers another change',
        text: 'The approval and observation refer to different records. The reviewed change still needs matching evidence.',
        ids: [ref, a.id],
        question: 'Find approval for the observed record.',
      }
    if (raw && assessCase(raw).approval === 'matching_approval_record')
      return {
        title: 'Matching approval on file',
        text: 'The sample register names the same record and scope as the observation. A new decision still needs its own outcome check.',
        ids: [ref, a.id],
        question: 'Review private context before recording a decision.',
      }
  }
  const notes = c.records.filter((e) => e.kind === 'operator_note')
  return {
    title: notes.length
      ? 'Context needs corroboration'
      : 'Approval evidence missing',
    text: notes.length
      ? 'The change has operator context. A current approval covering this exact change is still missing.'
      : 'The observation records a change. No matching current approval is attached.',
    ids: [ref, ...notes.map((n) => n.id)],
    question: 'Can the owner confirm approval for this change?',
  }
}
// The immutable catalog, never editable case content, supplies every outgoing field.
export function packetFor(
  c: Pick<Case, 'id' | 'origin' | 'revision'>,
  selected: string[],
) {
  const raw = c.origin === 'sample' && samples.find((s) => s.case_id === c.id)
  const story = c.origin === 'sample' && storyFor(c.id)
  if (story) {
    const recordId = c.id + '-S2'
    if (selected.length !== 1 || selected[0] !== recordId)
      throw Error('Only the curated example excerpt is eligible.')
    return {
      version: 1 as const,
      kind: 'synthetic-review-packet' as const,
      policy: POLICY,
      caseId: c.id,
      revision: c.revision,
      records: [
        {
          id: recordId,
          kind: 'source_excerpt',
          source: story.sources[1].name,
          question: story.question,
          text: story.sources[1].text,
        } as Record<string, string>,
      ],
    }
  }
  if (c.origin === 'sample' && c.id === accessDemoId) {
    const event = demoAccess.event,
      id = accessDemoId + '-E01'
    if (selected.length !== 1 || selected[0] !== id)
      throw Error('Only the curated synthetic observation can leave this case.')
    return {
      version: 1 as const,
      kind: 'synthetic-review-packet' as const,
      policy: POLICY,
      caseId: c.id,
      revision: c.revision,
      records: [
        {
          id,
          kind: 'observation',
          eventName: 'AttachRolePolicy',
          role: event.role,
          policy: event.policy,
          observedAt: event.at,
        } as Record<string, string>,
      ],
    }
  }
  if (c.origin === 'deployment' && c.id === hostingId) {
    if (selected.length !== 1 || selected[0] !== changeRecord.id)
      throw Error('Select the versioned release record.')
    return {
      version: 1 as const,
      kind: 'release-review-packet' as const,
      policy: POLICY,
      caseId: c.id,
      revision: c.revision,
      records: [{ ...changeRecord } as Record<string, string>],
    }
  }
  if (!raw) throw Error('Private and collected records stay on this device.')
  const o = raw.observed_record,
    a = raw.approval_record
  const eligible: Record<string, string>[] = [
    {
      id: o.id,
      kind: 'observation',
      entity: o.entity_alias,
      scope: o.scope,
      description: o.description,
      observedAt: o.observed_at,
    },
  ]
  if (a)
    eligible.push({
      id: a.id,
      kind: 'approval',
      entity: a.entity_alias,
      scope: a.scope,
      state: a.record_state,
      freshness: a.freshness,
    })
  if (
    !selected.length ||
    selected.length > eligible.length ||
    selected.some((v) => !eligible.some((r) => r.id === v)) ||
    new Set(selected).size !== selected.length
  )
    throw Error('Select only eligible sample records.')
  return {
    version: 1 as const,
    kind: 'synthetic-review-packet' as const,
    policy: POLICY,
    caseId: c.id,
    revision: c.revision,
    records: eligible.filter((e) => selected.includes(e.id)),
  }
}
export function validatePacket(value: unknown): Packet {
  const p = z
    .strictObject({
      version: z.literal(1),
      kind: z.enum(['synthetic-review-packet', 'release-review-packet']),
      policy: z.literal(POLICY),
      caseId: id,
      revision: z.number().int().positive(),
      records: z.array(z.record(z.string(), z.string())).min(1).max(2),
    })
    .parse(value)
  const canonical = packetFor(
    {
      id: p.caseId,
      origin: p.kind === 'release-review-packet' ? 'deployment' : 'sample',
      revision: p.revision,
    },
    p.records.map((e) => e.id),
  )
  if (JSON.stringify(canonical.records) !== JSON.stringify(p.records))
    throw Error('The packet does not match the curated evidence.')
  return canonical
}
export const responseSchema = z.strictObject({
  version: z.literal(1),
  kind: z.literal('review-response'),
  packet: z.unknown(),
  reviewer: short,
  note: prose,
})
export function parseResponse(value: unknown) {
  const r = responseSchema.parse(value)
  return { ...r, packet: validatePacket(r.packet) }
}
export function validateFinding(value: unknown, allowed: string[]): Finding {
  const f = findingSchema.parse(value)
  if (
    f.evidenceIds.some((v) => !allowed.includes(v)) ||
    new Set(f.evidenceIds).size !== f.evidenceIds.length
  )
    throw Error('Analysis references evidence outside this input.')
  return f
}
const decision = z.enum(['Request evidence', 'Record review'])
export const actionSchema = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('exposure-read'),
    reading: exposureRead,
    reviewId: z.uuid().nullable(),
  }),
  z.strictObject({ type: z.literal('open-story'), id }),
  z.strictObject({
    type: z.literal('create-story'),
    id: z.uuid(),
    question: caseQuestion,
    sources: z.array(sourceInput).min(1).max(3),
  }),
  z.strictObject({ type: z.literal('add-source'), source: sourceInput }),
  z.strictObject({
    type: z.literal('pin-passages'),
    label: short,
    passages: z.tuple([
      z.strictObject({ id, quote: z.string().trim().min(1).max(240) }),
      z.strictObject({ id, quote: z.string().trim().min(1).max(240) }),
    ]),
  }),
  z.strictObject({ type: z.literal('story-update') }),
  z.strictObject({ type: z.literal('open-access-example') }),
  z.strictObject({ type: z.literal('receive-example-ticket') }),
  z.strictObject({
    type: z.literal('import-access'),
    evidence: accessEvidence,
  }),
  z.strictObject({ type: z.literal('import'), alert: importedAlert }),
  z.strictObject({ type: z.literal('load-sample'), sampleId: id }),
  z.strictObject({ type: z.literal('load-release') }),
  z.strictObject({
    type: z.literal('hosting-read'),
    reading: hostingRead,
    reviewId: z.uuid().nullable(),
  }),
  z.strictObject({ type: z.literal('annotate'), text: prose }),
  z.strictObject({
    type: z.literal('review'),
    reviewer: short,
    rationale: prose,
    decision,
  }),
  z.strictObject({
    type: z.literal('export'),
    selected: z.array(id).min(1).max(2),
  }),
  z.strictObject({ type: z.literal('accept'), response: responseSchema }),
  z.strictObject({
    type: z.literal('analysis'),
    analysis: z.strictObject({
      route: z.enum(['local', 'cloud']),
      source: z.enum(['on_device', 'in_cloud', 'unknown']),
      input: z.string().max(32000),
      revision: z.number().int().positive(),
      result: findingSchema,
    }),
  }),
  z.strictObject({ type: z.literal('delete') }),
])
export type Action = z.infer<typeof actionSchema>
export function createObservation(
  alert: z.infer<typeof importedAlert>,
  origin: 'imported' | 'collector',
  at: string,
): Case {
  const caseId = (origin === 'imported' ? 'IMP-' : 'SRC-') + alert.recordId
  return {
    id: caseId,
    title: alert.title,
    origin,
    revision: 1,
    health: origin === 'collector' ? 'collected' : 'file snapshot',
    records: [
      {
        id: caseId + '-E01',
        kind: 'observation',
        text: alert.description,
        source: alert.source,
        time: alert.observedAt,
        ingested: at,
        classification: 'Local only',
      },
    ],
    activity: [
      {
        at,
        text:
          origin === 'imported'
            ? 'Authorized file imported'
            : 'Benign source event collected',
      },
    ],
    reviews: [],
    checks: [],
    analyses: [],
    accepted: [],
    exports: [],
    lastChanged: at,
  }
}
export function applyAction(
  s: Workspace,
  caseId: string,
  revision: number,
  raw: Action,
  at = new Date().toISOString(),
) {
  const action = actionSchema.parse(raw)
  if (action.type === 'exposure-read') {
    recordExposure(s, action.reading, action.reviewId, revision, at, caseId)
    return
  }
  if (action.type === 'create-story' || action.type === 'open-story') {
    const example =
      action.type === 'open-story' ? storyFor(action.id) : undefined
    if (action.type === 'open-story' && !example)
      throw Error('Unknown example.')
    const next =
      action.type === 'create-story'
        ? makeStory('CASE-' + action.id, action.question, action.sources, at)
        : makeStory(example!.id, example!.question, example!.sources, at, true)
    const existing = s.cases.find((v) => v.id === next.id)
    if (existing) {
      if (
        action.type === 'open-story' ||
        (existing.question === next.question &&
          next.records.every(
            (r, i) =>
              r.text === existing.records[i]?.text &&
              r.source === existing.records[i]?.source,
          ))
      )
        return
      throw Error('This case ID already contains different evidence.')
    }
    s.cases.unshift(next)
    s.generation++
    return
  }
  if (
    action.type === 'open-access-example' ||
    action.type === 'import-access'
  ) {
    const sample = action.type === 'open-access-example'
    const next = makeAccessCase(
      sample ? demoAccess : action.evidence,
      sample,
      at,
    )
    const prev = s.cases.find((c) => c.id === next.id)
    if (prev) {
      if (sample || JSON.stringify(prev.access) === JSON.stringify(next.access))
        return
      if (
        !prev.access ||
        JSON.stringify(prev.access.event) !== JSON.stringify(next.access!.event)
      )
        throw Error('This event ID already has different source evidence.')
      if (!next.access?.ticket)
        throw Error(
          'This case already contains a ticket. Open its saved comparison.',
        )
      const newTicket = next.records[1]
      prev.revision++
      prev.records.push({ ...newTicket, id: prev.id + '-T' + prev.revision })
      prev.access = next.access
      prev.lastChanged = at
      prev.activity.push({
        at,
        text: 'Compared a new supplied ticket; prior evidence and decisions retained.',
      })
    } else s.cases.unshift(next)
    s.generation++
    return
  }
  if (action.type === 'load-release') {
    if (!s.cases.some((c) => c.id === hostingId)) {
      s.cases.unshift(hostingCase(at))
      s.generation++
    }
    return
  }
  if (action.type === 'load-sample') {
    if (!s.cases.some((c) => c.id === action.sampleId)) {
      s.cases.push(seedCase(action.sampleId))
      s.generation++
    }
    return
  }
  if (action.type === 'import') {
    const item = createObservation(action.alert, 'imported', at)
    const existing = s.cases.find((c) => c.id === item.id)
    if (existing) {
      const a = existing.records[0],
        b = item.records[0]
      if (
        existing.title !== item.title ||
        a.text !== b.text ||
        a.time !== b.time ||
        a.source !== b.source
      )
        throw Error('This record ID already has different source evidence.')
      return
    }
    s.cases.unshift(item)
    s.generation++
    return
  }
  const c = s.cases.find((v) => v.id === caseId)
  if (!c || c.revision !== revision)
    throw Error('Case changed. Reopen its current evidence before continuing.')
  let event = ''
  switch (action.type) {
    case 'pin-passages': {
      if (
        !c.question ||
        action.passages[0].id === action.passages[1].id ||
        !action.passages.every((p) =>
          c.records.some(
            (r) =>
              r.id === p.id &&
              r.kind === 'source_excerpt' &&
              r.text.includes(p.quote),
          ),
        )
      )
        throw Error(
          'Choose an exact excerpt from each of two different sources.',
        )
      const pins = c.records.filter((r) => r.kind === 'comparison_note')
      if (
        pins.some(
          (r) =>
            r.source === action.label &&
            JSON.stringify(r.passages) === JSON.stringify(action.passages),
        )
      )
        return
      if (pins.length >= 16)
        throw Error('This case already has 16 pinned comparisons.')
      c.revision++
      c.records.push({
        id: c.id + '-P' + c.revision,
        kind: 'comparison_note',
        source: action.label,
        passages: action.passages,
        text: action.passages.map((p) => p.id + ' · ' + p.quote).join('\n'),
        time: null,
        ingested: at,
        classification: 'Local only',
      })
      event = 'Pinned two source passages for ' + action.label
      break
    }
    case 'add-source':
    case 'story-update': {
      if (!c.question) throw Error('Open a source review first.')
      const example =
        action.type === 'story-update' && c.origin === 'sample'
          ? storyFor(c.id)
          : undefined
      if (action.type === 'story-update' && !example)
        throw Error('This example update is unavailable.')
      const source =
        action.type === 'add-source' ? action.source : example!.update
      const sources = storySources(c)
      if (
        sources.some((r) => r.source === source.name && r.text === source.text)
      )
        return
      if (sources.length >= 16)
        throw Error(
          'This case already contains 16 sources. Start a new case for more evidence.',
        )
      c.records.push(sourceRecord(c.id, sources.length + 1, source, at))
      c.revision++
      event = 'Added ' + source.name + ' and reopened the evidence review'
      break
    }
    case 'receive-example-ticket': {
      if (c.id !== accessDemoId || c.origin !== 'sample' || !c.access)
        throw Error(
          'This follow-up belongs to the synthetic access investigation.',
        )
      if (c.access.ticket?.id === followupTicket.id) return
      c.access = { event: c.access.event, ticket: { ...followupTicket } }
      const item = makeAccessCase(c.access, false, at).records[1]
      c.revision++
      c.records.push({
        ...item,
        id: c.id + '-T' + c.revision,
        source: 'Curated follow-up ticket',
      })
      event =
        'Received a second synthetic ticket. Review the new evidence revision.'
      break
    }
    case 'hosting-read': {
      if (c.origin !== 'deployment' || c.id !== hostingId)
        throw Error('This source belongs to the hosting case.')
      const reading = action.reading
      const description = readDescription(reading)
      if (action.reviewId !== null) {
        const review = currentReview(c)
        if (
          !review ||
          review.id !== action.reviewId ||
          review.decision !== 'Record review'
        )
          throw Error('The review changed. Check the current review again.')
        const outcome = hostingOutcome(reading)
        c.checks.push({
          reviewId: review.id,
          outcome,
          at: reading.at,
          reference: hostingUrl + ' · ' + description,
        })
        event = 'Live Hosting check · ' + outcome + ' · ' + description
      } else {
        c.records.push({
          id: c.id + '-H' + c.revision,
          kind: 'hosting_read',
          text: description,
          time: reading.at,
          ingested: at,
          source: hostingUrl,
          classification: 'Local only',
        })
        c.revision++
        event = 'Captured Hosting response · ' + description
      }
      break
    }
    case 'delete':
      s.cases = s.cases.filter((v) => v.id !== caseId)
      s.generation++
      return
    case 'annotate':
      c.records.push({
        id: c.id + '-N' + String(c.revision).padStart(2, '0'),
        kind: 'correction',
        text: action.text,
        time: at,
        ingested: at,
        source: 'Local operator',
        classification: 'Local only',
      })
      c.revision++
      event = 'Private annotation added · evidence revision ' + c.revision
      break
    case 'review':
      c.reviews.push({
        id: crypto.randomUUID(),
        at,
        revision,
        reviewer: action.reviewer,
        rationale: action.rationale,
        decision: action.decision,
      })
      event = 'Human decision · ' + action.decision
      break
    case 'export': {
      if (c.origin !== 'sample')
        throw Error(
          'Only curated synthetic evidence is eligible for a new review packet.',
        )
      const key = JSON.stringify(packetFor(c, action.selected))
      if (c.exports.includes(key)) return
      c.exports.push(key)
      event = 'Minimized review packet prepared'
      break
    }
    case 'accept': {
      const r = parseResponse(action.response),
        key = JSON.stringify(r)
      if (c.accepted.includes(key)) return
      if (
        r.packet.revision !== revision ||
        r.packet.caseId !== caseId ||
        !c.exports.includes(JSON.stringify(r.packet))
      )
        throw Error(
          'Response does not match a packet exported for this evidence revision.',
        )
      c.accepted.push(key)
      c.records.push({
        id: c.id + '-R' + String(c.revision).padStart(2, '0'),
        kind: 'review_note',
        text: r.note,
        source: r.reviewer + ' (unverified label)',
        time: at,
        ingested: at,
        classification: 'Local only',
      })
      c.revision++
      event = 'Operator accepted a file response'
      break
    }
    case 'analysis': {
      const a = action.analysis
      if (a.revision !== revision)
        throw Error('Analysis belongs to an older revision.')
      const input = JSON.parse(a.input)
      if (c.exposure) {
        if (a.route === 'cloud') {
          const guidance = publicReaderGuidance()
          if (
            !hasPublicReaderGuidance(c) ||
            a.source !== 'in_cloud' ||
            a.input !== JSON.stringify(guidance)
          )
            throw Error('Only the approved public vendor records are eligible.')
          const result = validateFinding(
            a.result,
            guidance.records.map((r) => r.id),
          )
          if (
            result.evidenceIds.length !== guidance.records.length ||
            !result.questions.length
          )
            throw Error(
              'The public comparison needs both sources and a local question.',
            )
          c.analyses.push({ ...a, result, at })
          event = 'Public vendor comparison saved · cloud'
          break
        }
        const expected = exposureContextInput(c)
        if (
          a.route !== 'local' ||
          a.source !== 'on_device' ||
          a.input !== JSON.stringify(expected)
        )
          throw Error(
            'The device selection must match the current private notes.',
          )
        const result = validateFinding(
          a.result,
          expected.records.map((r) => r.id),
        )
        c.analyses.push({ ...a, result: contextSelection(result), at })
        event = 'Private context selection saved · on device'
        break
      }
      const allowed =
        a.route === 'cloud'
          ? validatePacket(input).records.map((e) => e.id)
          : c.records.map((e) => e.id)
      if (
        a.route === 'cloud' &&
        (c.origin !== 'sample' ||
          input.caseId !== c.id ||
          input.revision !== revision)
      )
        throw Error('Packet does not match this case.')
      validateFinding(a.result, allowed)
      c.analyses.push({ ...a, at })
      event = 'Interpretation saved · ' + a.route
      break
    }
  }
  c.activity.push({ at, text: event })
  c.lastChanged = at
  s.generation++
}
export function eligibleIds(c: Case) {
  return c.origin === 'sample'
    ? c.records
        .filter((e) => e.classification === 'Sample eligible')
        .map((e) => e.id)
    : []
}
export type SourceRecord = {
  caseId: string
  reviewId: string
  revision: number
  condition: 'reviewed'
  updatedAt: string
}
export function reviewTarget(c: Case, reviewId: string) {
  const r = currentReview(c)
  if (
    (c.origin !== 'sample' && c.origin !== 'collector') ||
    !r ||
    r.id !== reviewId ||
    r.decision !== 'Record review'
  )
    throw Error('Record a current scoped sample review first.')
  return r
}
export function applyCheck(
  s: Workspace,
  c: Case,
  reviewId: string,
  record: SourceRecord | null,
  available: boolean,
  at = new Date().toISOString(),
) {
  const r = reviewTarget(c, reviewId)
  const valid =
    record?.condition === 'reviewed' &&
    record.caseId === c.id &&
    record.revision === c.revision &&
    record.reviewId === r.id
  const outcome: Outcome = !available
    ? 'Unavailable'
    : !record || record.revision !== c.revision
      ? 'Unknown'
      : valid
        ? 'Verified'
        : 'Mismatch'
  c.checks.push({
    outcome,
    at,
    reviewId,
    reference: available ? 'sample-register/' + c.id : 'Source unavailable',
  })
  c.activity.push({ at, text: 'Independent register read · ' + outcome })
  s.generation++
}
