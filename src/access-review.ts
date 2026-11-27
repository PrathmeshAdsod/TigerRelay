import { z } from 'zod'
import type { Case, Evidence } from './domain.ts'

const role = z.string().regex(/^[A-Za-z0-9_+=,.@-]{1,64}$/)
const account = z.string().regex(/^\d{12}$/)
const policy = z
  .string()
  .max(2048)
  .regex(/^arn:[a-z0-9-]+:iam::(?:aws|\d{12}):policy\/[\x21-\x7e]+$/)
const instant = z.iso.datetime({ offset: true })
export const accessEvent = z.strictObject({
  eventId: z.uuid(),
  account,
  role,
  policy,
  at: instant,
})
export const ticket = z
  .strictObject({
    id: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
    account,
    role,
    policy,
    status: z.enum(['approved', 'pending', 'revoked']),
    approvedAt: instant,
    expiresAt: instant,
  })
  .refine(
    (t) => Date.parse(t.approvedAt) < Date.parse(t.expiresAt),
    'Ticket window must end after it starts.',
  )
export const accessEvidence = z.strictObject({
  event: accessEvent,
  ticket: ticket.nullable(),
})
export type AccessEvidence = z.infer<typeof accessEvidence>
export const accessDemoId = 'AR-1842'
export const demoAccess: AccessEvidence = {
  event: {
    eventId: 'fa0319de-71a5-4b7f-af5b-f97b7101c802',
    account: '111122223333',
    role: 'billing-export-prod',
    policy: 'arn:aws:iam::aws:policy/ReadOnlyAccess',
    at: '2026-11-27T08:41:00Z',
  },
  ticket: {
    id: 'CHG-1842',
    account: '111122223333',
    role: 'billing-export-stage',
    policy: 'arn:aws:iam::aws:policy/ReadOnlyAccess',
    status: 'approved',
    approvedAt: '2026-11-27T08:00:00Z',
    expiresAt: '2026-11-27T09:00:00Z',
  },
}
export const accessNote =
  'I scheduled the staging export. Production was outside this maintenance window.'
export const followupTicket = ticket.parse({
  ...demoAccess.ticket,
  id: 'CHG-1857',
  role: demoAccess.event.role,
  approvedAt: '2026-11-27T08:51:00Z',
})
export function cloudTrailEvents(input: unknown) {
  const rows = z
    .object({ Records: z.array(z.unknown()).max(2000) })
    .parse(input).Records
  const selected = new Map<string, z.infer<typeof accessEvent>>()
  let skipped = 0
  for (const row of rows) {
    const header = z
      .object({
        eventSource: z.string(),
        eventName: z.string(),
        errorCode: z.unknown().optional(),
        errorMessage: z.unknown().optional(),
      })
      .safeParse(row)
    if (
      !header.success ||
      header.data.eventSource !== 'iam.amazonaws.com' ||
      header.data.eventName !== 'AttachRolePolicy' ||
      header.data.errorCode != null ||
      header.data.errorMessage != null
    ) {
      skipped++
      continue
    }
    const v = z
      .object({
        eventID: z.uuid(),
        eventTime: instant,
        recipientAccountId: account,
        requestParameters: z.object({ roleName: role, policyArn: policy }),
      })
      .safeParse(row)
    if (!v.success)
      throw Error(
        'An attachment record is missing its event ID, time, account, role or policy ARN.',
      )
    const e = accessEvent.parse({
      eventId: v.data.eventID,
      account: v.data.recipientAccountId,
      role: v.data.requestParameters.roleName,
      policy: v.data.requestParameters.policyArn,
      at: v.data.eventTime,
    })
    const old = selected.get(e.eventId)
    if (old && JSON.stringify(old) !== JSON.stringify(e))
      throw Error('Two records use the same event ID with different evidence.')
    selected.set(e.eventId, e)
  }
  if (!selected.size)
    throw Error(
      'No successful IAM AttachRolePolicy events were found in this CloudTrail Records file.',
    )
  return { events: [...selected.values()], skipped }
}
export function compareAccess({ event, ticket: t }: AccessEvidence) {
  const checks = [
    { field: 'AWS account', observed: event.account, expected: t?.account },
    { field: 'IAM role', observed: event.role, expected: t?.role },
    { field: 'Policy ARN', observed: event.policy, expected: t?.policy },
  ]
  const differences = checks.filter(
    (x) => x.expected !== undefined && x.expected !== x.observed,
  )
  let title = 'No ticket supplied',
    detail = 'Request the ticket authorizing this exact access change.'
  if (t) {
    if (differences.length) {
      title = 'Scope mismatch'
      detail =
        'The supplied ticket covers a different ' +
        differences.map((x) => x.field).join(' and ') +
        '. Request approval covering the recorded change.'
    } else if (t.status !== 'approved') {
      title = 'Ticket lacks approval'
      detail =
        'The supplied ticket is marked ' +
        t.status +
        '. Request the applicable approval record.'
    } else if (
      Date.parse(event.at) < Date.parse(t.approvedAt) ||
      Date.parse(event.at) >= Date.parse(t.expiresAt)
    ) {
      title = 'Outside approval window'
      const before = Date.parse(event.at) < Date.parse(t.approvedAt)
      const boundary = Date.parse(before ? t.approvedAt : t.expiresAt)
      const seconds = Math.abs(Date.parse(event.at) - boundary) / 1000
      const interval =
        seconds % 60 === 0 && seconds >= 60
          ? seconds / 60 + (seconds === 60 ? ' minute' : ' minutes')
          : seconds + (seconds === 1 ? ' second' : ' seconds')
      detail =
        seconds === 0
          ? 'The grant occurred at the instant this approval expired.'
          : 'The grant occurred ' +
            interval +
            (before
              ? ' before this approval began.'
              : ' after this approval expired.')
    } else {
      title = 'Supplied fields match'
      detail =
        'The account, role, policy and event time match the supplied approved ticket. Confirm the ticket’s authenticity before closing the case.'
    }
  }
  return { checks, title, detail }
}
export function accessCaseId(e: AccessEvidence) {
  return 'AWS-' + e.event.eventId
}
export function makeAccessCase(
  e: AccessEvidence,
  sample: boolean,
  at: string,
): Case {
  const data = sample ? structuredClone(demoAccess) : accessEvidence.parse(e)
  const id = sample ? accessDemoId : accessCaseId(data)
  const event = data.event,
    t = data.ticket
  const records: Evidence[] = [
    {
      id: id + '-E01',
      kind: 'access_change',
      text:
        'AttachRolePolicy · ' +
        event.role +
        ' · ' +
        event.policy +
        ' · AWS account ' +
        event.account,
      source: sample
        ? 'Curated CloudTrail example'
        : 'CloudTrail · ' + event.eventId,
      time: event.at,
      ingested: at,
      classification: sample ? 'Sample eligible' : 'Local only',
    },
  ]
  if (t)
    records.push({
      id: id + '-E02',
      kind: 'approval_ticket',
      text:
        t.id +
        ' · ' +
        t.status +
        ' · ' +
        t.role +
        ' · ' +
        t.policy +
        ' · AWS account ' +
        t.account +
        ' · valid from ' +
        t.approvedAt +
        ' until ' +
        t.expiresAt,
      source: sample ? 'Curated approval ticket' : 'Supplied approval ticket',
      time: t.approvedAt,
      ingested: at,
      classification: 'Local only',
    })
  if (sample)
    records.push({
      id: id + '-N00',
      kind: 'operator_note',
      text: accessNote,
      source: 'Curated private maintenance note',
      time: null,
      ingested: at,
      classification: 'Local only',
    })
  return {
    id,
    title: sample
      ? 'Production access under a staging ticket'
      : event.role + ' access change',
    origin: sample ? 'sample' : 'imported',
    revision: 1,
    health: sample ? 'Synthetic exercise' : 'File snapshot',
    access: data,
    records,
    activity: [
      {
        at,
        text: sample
          ? 'Opened the synthetic access investigation'
          : 'Imported selected local access evidence',
      },
    ],
    reviews: [],
    checks: [],
    analyses: [],
    exports: [],
    accepted: [],
    lastChanged: at,
  }
}
