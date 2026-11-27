import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  initialState,
  seedCase,
  ordered,
  eligibleIds,
  manualFinding,
  packetFor,
  validatePacket,
  applyAction,
  currentReview,
  currentCheck,
  stage,
  importedAlert,
  createObservation,
} from '../src/domain.ts'
import type { Action, SourceRecord } from '../src/domain.ts'
import { execute } from '../src/operations.ts'
import type { Op } from '../src/operations.ts'
import {
  previewCloud,
  contentFor,
  runLocal,
  runCloud,
  providerError,
} from '../src/relay.ts'
import { openCollector } from '../server/service.ts'
import { openProducer } from '../server/producer.ts'
const privateMarker = 'TEST_ONLY_PRIVATE_MARKER'
const rationale =
  'The note explains the proposed maintenance. No current approval was supplied.'
const review: Action = {
  type: 'review',
  decision: 'Record review',
  reviewer: 'Fixture operator',
  rationale,
}
function engine() {
  let s = {
    ...initialState(),
    cases: ['TR-001', 'TR-002', 'TR-043'].map(seedCase),
  }
  const records = new Map<string, SourceRecord>()
  function run(op: Op, caseId = 'TR-001', revision?: number) {
    const c = s.cases.find((v) => v.id === caseId)!
    s = execute(
      s,
      {
        generation: s.generation,
        caseId,
        revision: revision ?? c.revision,
        operation: op,
      },
      {
        read: (id) => records.get(id) ?? null,
        write: (r) => {
          records.set(r.caseId, r)
        },
        remove: (id) => {
          records.delete(id)
        },
        clear: () => records.clear(),
      },
    )
    return c
  }
  return {
    run,
    action: (a: Action) => run({ kind: 'action', action: a }),
    s,
    records,
  }
}
const alert = importedAlert.parse({
  version: 1,
  kind: 'authorized-observation',
  recordId: 'local-1',
  observedAt: '2026-11-20T01:00:00Z',
  source: 'Authorized fixture',
  title: 'Example',
  description: privateMarker,
})
test('known timestamps precede undated context; stable ties use IDs', () => {
  const c = seedCase('TR-001'),
    seq = ordered([...c.records].reverse())
  assert.equal(seq[0].kind, 'observation')
  assert.equal(seq[1].time, null)
  assert.deepEqual(ordered(seq), seq)
})
test('matched note pairs change private input while neither authorizes the change', () => {
  const [a, b] = ['TR-001', 'TR-002'].map((id) => seedCase(id))
  assert.equal(a.records[0].text, b.records[0].text)
  assert.notEqual(a.records[1].text, b.records[1].text)
  assert.equal(manualFinding(a).title, manualFinding(b).title)
  assert.equal(currentReview(a), undefined)
})
test('decision, update and fresh check are distinct; a new note reopens review', () => {
  const e = engine(),
    c = e.action(review),
    id = currentReview(c)!.id
  assert.equal(stage(c), 'Reviewed')
  assert.equal(currentCheck(c), undefined)
  e.run({ kind: 'read-sample', reviewId: id })
  assert.equal(currentCheck(c)?.outcome, 'Unknown')
  e.run({ kind: 'write-sample', reviewId: id })
  assert.equal(currentCheck(c)?.outcome, 'Unknown')
  e.run({ kind: 'read-sample', reviewId: id })
  assert.equal(currentCheck(c)?.outcome, 'Verified')
  const original = structuredClone(c.records[0])
  e.action({
    type: 'annotate',
    text: 'A different operator disputes the scope.',
  })
  assert.equal(stage(c), 'Needs review')
  assert.deepEqual(c.records[0], original)
  assert.equal(c.reviews.length, 1)
  assert.throws(() => e.run({ kind: 'read-sample', reviewId: id }))
})
test('wrong decision ID mismatches; stale and disconnected data cannot certify', () => {
  const e = engine(),
    c = e.action(review),
    id = currentReview(c)!.id
  e.run({ kind: 'write-sample', reviewId: id })
  const r = e.records.get(c.id)!
  r.reviewId = crypto.randomUUID()
  e.run({ kind: 'read-sample', reviewId: id })
  assert.equal(currentCheck(c)?.outcome, 'Mismatch')
  r.revision = 0
  e.run({ kind: 'read-sample', reviewId: id })
  assert.equal(currentCheck(c)?.outcome, 'Unknown')
  const x = e.run({ kind: 'action', action: review }, 'TR-043'),
    rid = currentReview(x)!.id
  e.run({ kind: 'read-sample', reviewId: rid }, x.id)
  assert.equal(currentCheck(x)?.outcome, 'Unavailable')
  assert.throws(() => e.run({ kind: 'write-sample', reviewId: rid }, x.id))
})
test('private import is idempotent and rejects conflicting duplicates and extra fields', () => {
  const e = engine()
  e.action({ type: 'import', alert })
  const n = e.s.cases.length
  e.action({ type: 'import', alert })
  assert.equal(e.s.cases.length, n)
  assert.throws(() =>
    e.action({
      type: 'import',
      alert: { ...alert, description: 'Changed original' },
    }),
  )
  assert.throws(() =>
    importedAlert.parse({ ...alert, classification: 'synthetic' }),
  )
  const c = e.s.cases[0]
  assert.equal(c.records[0].classification, 'Local only')
  assert.deepEqual(eligibleIds(c), [])
  assert.throws(() => packetFor(c, [c.records[0].id]))
  const x = e.run({ kind: 'action', action: review }, c.id)
  assert.throws(() =>
    e.run({ kind: 'write-sample', reviewId: currentReview(x)!.id }, c.id),
  )
})
test('cloud test transport receives exact consented content, only from immutable catalog', async () => {
  const e = engine(),
    c = e.action({ type: 'annotate', text: privateMarker })
  c.title = privateMarker
  c.records[0].text = privateMarker
  const ids = eligibleIds(c),
    consent = JSON.stringify(previewCloud(c, ids))
  let received = ''
  const result = await runCloud(c, ids, consent, async (req) => {
    received = JSON.stringify(req)
    return {
      source: 'unknown',
      text: JSON.stringify({
        category: 'insufficient',
        evidenceIds: ids,
        explanation: 'An observation alone leaves context uncertain.',
        questions: [],
      }),
    }
  })
  assert.equal(received, JSON.stringify(contentFor(packetFor(c, ids))))
  assert(!received.includes(privateMarker))
  assert(!received.includes('I scheduled'))
  assert(!received.includes('family'))
  assert.equal(result.source, 'unknown')
  assert.equal(currentReview(c), undefined)
})
test('stale consent, private routes and unapproved field selection never reach the transport', async () => {
  const c = seedCase('TR-001'),
    ids = eligibleIds(c),
    prior = JSON.stringify(previewCloud(c, ids))
  let sent = 0
  const send = async () => {
    sent++
    throw Error('unexpected')
  }
  c.revision++
  await assert.rejects(runCloud(c, ids, prior, send))
  await assert.rejects(
    runCloud(
      createObservation(alert, 'imported', new Date().toISOString()),
      ids,
      prior,
      send,
    ),
  )
  assert.throws(() => previewCloud(c, [c.records[1].id]))
  assert.equal(sent, 0)
})
test('untrusted inference rejects extraneous commands, fabricated citations and mismatched provenance', async () => {
  const c = seedCase('TR-001'),
    good = {
      category: 'planned',
      evidenceIds: [c.records[1].id],
      explanation: 'The note describes scheduling.',
      questions: ['Where is approval?'],
    }
  for (const bad of [
    { ...good, action: 'close' },
    { ...good, evidenceIds: ['unknown'] },
    { ...good, category: 'safe' },
  ])
    await assert.rejects(
      runLocal(c, async () => ({
        source: 'on_device',
        text: JSON.stringify(bad),
      })),
    )
  await assert.rejects(
    runLocal(c, async () => ({
      source: 'in_cloud',
      text: JSON.stringify(good),
    })),
  )
  const result = await runLocal(c, async (req) => {
    assert(JSON.stringify(req).includes(c.records[1].text))
    return { source: 'on_device', text: JSON.stringify(good) }
  })
  applyAction({ schema: 1, cases: [c], generation: 1 }, c.id, c.revision, {
    type: 'analysis',
    analysis: result,
  })
  assert.equal(c.analyses.length, 1)
  assert.equal(c.checks.length, 0)
  assert.equal(c.reviews.length, 0)
})
test('response acceptance is revision-bound, validated, explicit and idempotent', () => {
  const e = engine(),
    c = e.s.cases[0],
    selected = eligibleIds(c),
    packet = packetFor(c, selected)
  const r = {
    version: 1 as const,
    kind: 'review-response' as const,
    packet,
    reviewer: 'Unverified',
    note: 'Please confirm approval scope.',
  }
  assert.throws(() => e.action({ type: 'accept', response: r }))
  e.action({ type: 'export', selected })
  const bad = structuredClone(packet)
  bad.records[0].description = 'Untrusted replacement'
  assert.throws(() => validatePacket(bad))
  e.action({ type: 'accept', response: r })
  assert.equal(c.revision, 2)
  const n = c.records.length
  e.action({ type: 'accept', response: r })
  assert.equal(c.records.length, n)
  assert.throws(() =>
    e.action({
      type: 'accept',
      response: { ...r, note: 'New response to old packet' },
    }),
  )
  assert.equal(c.reviews.length, 0)
})
test('provider failure states preserve manual recovery', () => {
  for (const [err, word] of [
    ['429', 'quota'],
    ['network', 'Connection'],
    ['App Check', 'access'],
    ['timeout', 'timed out'],
    ['invalid JSON', 'valid'],
  ])
    assert(providerError(new Error(err)).includes(word))
})
test('installed collector recovers events after downtime, de-duplicates and independently reads persistent outcome', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tigerrelay-qa-'))
  let srv = openCollector(dir)
  try {
    srv.collect()
    srv.run({
      generation: srv.state().generation,
      caseId: '',
      revision: 0,
      operation: {
        kind: 'action',
        action: { type: 'load-sample', sampleId: 'TR-001' },
      },
    })
    const first = srv.state()
    srv.collect()
    assert.equal(srv.state().cases.length, first.cases.length)
    const c = first.cases.find((v) => v.id === 'TR-001')!
    const req = (operation: Op) => ({
      generation: srv.state().generation,
      caseId: c.id,
      revision: c.revision,
      operation,
    })
    const reviewed = srv.run(req({ kind: 'action', action: review }))
    const id = currentReview(reviewed.cases.find((x) => x.id === c.id)!)!.id
    srv.run(req({ kind: 'write-sample', reviewId: id }))
    srv.close()
    const producer = openProducer(join(dir, 'sample-source.sqlite'))
    const event = producer.emit()
    producer.close()
    srv = openCollector(dir)
    srv.collect()
    const resumed = srv.state()
    assert.equal(resumed.cases.filter((v) => v.id === 'SRC-' + event).length, 1)
    const result = srv.run(req({ kind: 'read-sample', reviewId: id }))
    assert.equal(
      currentCheck(result.cases.find((v) => v.id === c.id)!)?.outcome,
      'Verified',
    )
    assert.equal(srv.health().status, 'Reporting')
    const old = req({
      kind: 'action',
      action: { type: 'annotate', text: 'Concurrent draft' },
    })
    srv.run(old)
    assert.throws(() => srv.run(old), /changed/)
  } finally {
    srv.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
