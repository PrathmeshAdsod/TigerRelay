import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyAction,
  currentCheck,
  currentReview,
  eligibleIds,
  initialState,
  packetFor,
  seedCase,
  upgradeWorkspace,
  validatePacket,
} from '../src/domain.ts'
import type { Workspace } from '../src/domain.ts'
import { changeRecord, hostingOutcome } from '../src/hosting-evidence.ts'

const reading = {
  at: '2026-11-27T05:35:50.104Z',
  status: 200,
  cacheControl: 'no-store, private',
  jsonResponse: true,
}

test('a new workspace contains the actual release and old workspaces retain their local work', () => {
  assert.deepEqual(
    initialState().cases.map((c) => c.origin),
    ['deployment'],
  )
  const previous: Workspace = {
    schema: 1,
    generation: 12,
    cases: [seedCase('TR-001')],
  }
  const old = structuredClone(previous.cases[0])
  assert.equal(upgradeWorkspace(previous), true)
  assert.deepEqual(previous.cases[1], old)
  previous.cases.shift()
  assert.equal(upgradeWorkspace(previous), false)
  assert.equal(previous.cases.length, 1)
})

test('legacy release files can be validated while the release has no newly eligible records', () => {
  const c = initialState().cases[0]
  c.records[0].text = 'PRIVATE'
  assert.deepEqual(eligibleIds(c), [])
  const packet = packetFor(c, [changeRecord.id])
  assert.deepEqual(packet.records, [changeRecord])
  assert.deepEqual(validatePacket(packet), packet)
  assert.throws(() => packetFor(c, ['DEP-001-E02']))
  assert.throws(() =>
    validatePacket({
      ...packet,
      records: [{ ...changeRecord, description: 'PRIVATE' }],
    }),
  )
  assert.throws(() =>
    validatePacket({ ...packet, kind: 'synthetic-review-packet' }),
  )
})

test('a live read is scoped to a current decision and fails closed for offline or mismatched conditions', () => {
  const s = initialState(),
    c = s.cases[0]
  applyAction(s, c.id, c.revision, {
    type: 'hosting-read',
    reading,
    reviewId: null,
  })
  assert.equal(c.revision, 2)
  assert.equal(currentCheck(c), undefined)
  applyAction(s, c.id, c.revision, {
    type: 'review',
    decision: 'Record review',
    reviewer: 'Tester',
    rationale: 'Compare the endpoint to the committed cache policy.',
  })
  const id = currentReview(c)!.id
  applyAction(s, c.id, c.revision, {
    type: 'hosting-read',
    reading,
    reviewId: id,
  })
  assert.equal(currentCheck(c)?.outcome, 'Verified')
  for (const cacheControl of [
    '',
    'public, max-age=60',
    'public, private, no-store',
    'private',
  ]) {
    assert.equal(hostingOutcome({ ...reading, cacheControl }), 'Mismatch')
  }
  assert.equal(hostingOutcome({ ...reading, status: null }), 'Unavailable')
  assert.equal(
    hostingOutcome({ ...reading, jsonResponse: false }),
    'Unavailable',
  )
  applyAction(s, c.id, c.revision, {
    type: 'annotate',
    text: 'One location was observed.',
  })
  assert.equal(currentCheck(c), undefined)
  assert.throws(() =>
    applyAction(s, c.id, c.revision, {
      type: 'hosting-read',
      reading,
      reviewId: id,
    }),
  )
})
