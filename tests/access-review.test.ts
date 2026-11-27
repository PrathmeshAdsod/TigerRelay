import assert from 'node:assert/strict'
import test from 'node:test'
import {
  accessCaseId,
  accessDemoId,
  accessNote,
  cloudTrailEvents,
  compareAccess,
  demoAccess,
  followupTicket,
} from '../src/access-review.ts'
import {
  applyAction,
  currentReview,
  eligibleIds,
  initialState,
  manualFinding,
  packetFor,
  upgradeWorkspace,
} from '../src/domain.ts'
import { previewCloud, runCloud, runLocal } from '../src/relay.ts'

const e = demoAccess.event
test('a device claim about intent must cite contextual evidence and gets one local retry', async () => {
  const s = initialState()
  applyAction(s, '', 0, { type: 'open-access-example' })
  const c = s.cases.find((c) => c.id === accessDemoId)!
  const answer = (id: string) => ({
    text: JSON.stringify({
      category: 'not_expected',
      evidenceIds: [id],
      explanation: 'The note excludes production.',
      questions: [],
    }),
    source: 'on_device' as const,
  })
  let attempts = 0
  const result = await runLocal(c, async () =>
    answer(++attempts === 1 ? c.records[0].id : c.records[2].id),
  )
  assert.equal(attempts, 2)
  assert.deepEqual(result.result.evidenceIds, [c.records[2].id])
  attempts = 0
  await assert.rejects(
    runLocal(c, async () => {
      attempts++
      return answer(c.records[0].id)
    }),
    /Missing support/,
  )
  assert.equal(attempts, 2)
})
const row = {
  eventName: 'AttachRolePolicy',
  eventSource: 'iam.amazonaws.com',
  eventID: e.eventId,
  eventTime: e.at,
  recipientAccountId: e.account,
  requestParameters: { roleName: e.role, policyArn: e.policy },
  userIdentity: { privateField: 'DO NOT RETAIN' },
}
test('CloudTrail import minimizes successful attachments and rejects conflicting duplicate events', () => {
  const out = cloudTrailEvents({
    Records: [
      row,
      row,
      { ...row, errorCode: 'AccessDenied' },
      { ...row, eventName: 'Other' },
    ],
  })
  assert.deepEqual(out, { events: [e], skipped: 2 })
  assert.throws(
    () =>
      cloudTrailEvents({
        Records: [
          row,
          {
            ...row,
            requestParameters: { ...row.requestParameters, roleName: 'other' },
          },
        ],
      }),
    /different evidence/,
  )
  assert.throws(
    () => cloudTrailEvents({ Records: [{ ...row, requestParameters: {} }] }),
    /missing/,
  )
})
test('approval comparison checks exact fields, ticket state and the time of the grant', () => {
  const t = { ...demoAccess.ticket!, role: e.role }
  for (const [ticket, title] of [
    [null, 'No ticket supplied'],
    [t, 'Supplied fields match'],
    [{ ...t, account: '444455556666' }, 'Scope mismatch'],
    [{ ...t, policy: t.policy + 'X' }, 'Scope mismatch'],
    [{ ...t, status: 'revoked' }, 'Ticket lacks approval'],
    [{ ...t, expiresAt: e.at }, 'Outside approval window'],
    [followupTicket, 'Outside approval window'],
  ] as const) {
    assert.equal(compareAccess({ event: e, ticket }).title, title)
  }
})
test('bringing a corrected ticket appends a revision, preserves the original and reopens review', () => {
  const s = initialState(),
    id = accessCaseId(demoAccess)
  const upload = (x: typeof demoAccess) =>
    applyAction(s, '', 0, { type: 'import-access', evidence: x })
  upload(demoAccess)
  const c = s.cases.find((x) => x.id === id)!
  applyAction(s, id, 1, {
    type: 'review',
    reviewer: 'Reviewer',
    decision: 'Request evidence',
    rationale: 'Wrong role',
  })
  upload(demoAccess)
  assert.equal(c.revision, 1)
  upload({ ...demoAccess, ticket: followupTicket })
  assert.equal(c.revision, 2)
  assert.equal(c.reviews.length, 1)
  assert.equal(currentReview(c), undefined)
  assert.match(c.records[1].text, /CHG-1842/)
  assert.equal(manualFinding(c).title, 'Outside approval window')
  assert.deepEqual(manualFinding(c).ids, [id + '-E01', id + '-T2'])
})
test('local-only cases cannot call the cloud even with a legacy release ID or forged selection', async () => {
  const s = initialState()
  applyAction(s, '', 0, { type: 'import-access', evidence: demoAccess })
  let sent = 0
  for (const c of s.cases) {
    assert.deepEqual(eligibleIds(c), [])
    assert.throws(() => previewCloud(c, [c.records[0].id]), /synthetic/)
    await assert.rejects(
      runCloud(c, [c.records[0].id], '', async () => {
        sent++
        throw Error('unexpected')
      }),
      /synthetic/,
    )
  }
  assert.equal(sent, 0)
  const dep = s.cases.find((c) => c.id === 'DEP-001')!
  dep.records[0].classification = 'Release eligible'
  assert.equal(upgradeWorkspace(s), true)
  assert.equal(dep.records[0].classification, 'Local only')
})
test('synthetic rehearsal retains immutable cloud input across the late-ticket reveal', () => {
  const s = initialState()
  applyAction(s, '', 0, { type: 'open-access-example' })
  const c = s.cases.find((c) => c.id === accessDemoId)!
  c.records[0].text = 'PRIVATE MUTATION'
  let serialized = JSON.stringify(previewCloud(c, eligibleIds(c)))
  for (const forbidden of [
    accessNote,
    'CHG-1842',
    'billing-export-stage',
    'PRIVATE MUTATION',
  ])
    assert(!serialized.includes(forbidden))
  assert.throws(() => packetFor(c, [c.records[1].id]))
  applyAction(s, c.id, 1, { type: 'receive-example-ticket' })
  assert.equal(manualFinding(c).title, 'Outside approval window')
  serialized = JSON.stringify(previewCloud(c, eligibleIds(c)))
  assert(!serialized.includes('CHG-1857'))
})
