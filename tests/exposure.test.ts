import test from 'node:test'
import assert from 'node:assert/strict'
import {
  initialState,
  applyAction,
  currentCheck,
  currentReview,
  eligibleIds,
} from '../src/domain.ts'
import {
  pdfInventory,
  exposureId,
  exposureOutcome,
  releaseCheck,
  recordExposure,
} from '../src/exposure.ts'
import type { ExposureRead } from '../src/exposure.ts'
import { isExposureContext } from '../src/exposure.ts'
import {
  previewGuidance,
  runGuidance,
  runLocal,
  privateInput,
} from '../src/relay.ts'
import {
  publicReaderGuidance,
  savedPublicGuidance,
} from '../src/reader-guidance.ts'
const at = '2026-11-28T00:00:00.000Z'
const next = '2026-11-28T00:00:05.000Z'
const entry = (version: string) => ({
  version,
  resolved:
    'https://registry.npmjs.org/pdfjs-dist/-/pdfjs-dist-' + version + '.tgz',
})
const read: ExposureRead = {
  at,
  startedAt: at,
  source: 'Local lockfile',
  inventory: { component: 'pdfjs-dist', versions: ['6.5.438'], complete: true },
  advisory: { range: '<= 4.1.392', active: true, updated: at },
}
test('one advisory case joins two public citations to private device evidence without sending the case or changing verification', async () => {
  const s = initialState()
  const publicRead = {
    ...read,
    source: 'Release inventory' as const,
    deployment: { status: 'pending' as const },
  }
  recordExposure(s, publicRead, null, 0, at)
  const c = s.cases.find((item) => item.id === exposureId)!
  applyAction(
    s,
    c.id,
    c.revision,
    {
      type: 'annotate',
      text: 'Private staging workspace uses customer returns.',
    },
    next,
  )
  const question = 'Which reader handles the production upload?'
  let calls = 0
  const send = async (
    req: Parameters<Parameters<typeof runGuidance>[2]>[0],
  ) => {
    calls++
    assert.deepEqual(
      JSON.parse(req.contents[0].parts[1].text),
      publicReaderGuidance(),
    )
    assert.doesNotMatch(
      JSON.stringify(req),
      /SEC-PDFJS|Private staging|6\.5\.438|customer returns/,
    )
    return {
      source: 'in_cloud' as const,
      text: JSON.stringify({
        category: 'ambiguous',
        evidenceIds: ['MOZILLA', 'WRAPPER'],
        explanation: 'The wrapper and the library have different scopes.',
        questions: [question],
      }),
    }
  }
  await assert.rejects(runGuidance(c, 'earlier consent', send))
  assert.equal(calls, 0)
  const analysis = await runGuidance(c, JSON.stringify(previewGuidance()), send)
  applyAction(s, c.id, c.revision, { type: 'analysis', analysis }, next)
  assert.match(JSON.stringify(privateInput(c)), /Private staging/)
  assert.equal(
    JSON.parse(JSON.stringify(privateInput(c))).publicQuestion,
    question,
  )
  assert.equal(currentCheck(c), undefined)
  assert.equal(releaseCheck(publicRead), 'Unknown')
  applyAction(
    s,
    c.id,
    c.revision,
    { type: 'annotate', text: 'The receipt is still missing.' },
    next,
  )
  assert.equal(savedPublicGuidance(c)?.result.questions[0], question)
  await assert.rejects(
    runGuidance(c, JSON.stringify(previewGuidance()), async (req) => ({
      ...(await send(req)),
      source: 'unknown',
    })),
    /source/,
  )
  assert.throws(() =>
    applyAction(
      s,
      c.id,
      c.revision,
      {
        type: 'analysis',
        analysis: {
          ...analysis,
          revision: c.revision,
          input: '{"records":[]}',
        },
      },
      next,
    ),
  )
})
test('verification of the served release needs matching bytes, reader version, advisory and a complete inventory', () => {
  const r = { ...read, source: 'Release inventory' as const }
  const manifest = {
    entry: '/assets/main.js',
    reader: '/assets/reader.js',
    library: '/assets/pdf.js',
    librarySha256: 'b'.repeat(64),
    sha256: 'a'.repeat(64),
    integration: 'direct PDF.js import' as const,
    version: '6.5.438',
  }
  assert.equal(releaseCheck(r), 'Unknown')
  assert.equal(
    releaseCheck({ ...r, deployment: { status: 'different' } }),
    'Mismatch',
  )
  assert.equal(
    releaseCheck({ ...r, deployment: { status: 'unavailable' } }),
    'Unavailable',
  )
  assert.equal(
    releaseCheck({ ...r, deployment: { status: 'matched', manifest } }),
    'Verified',
  )
  assert.equal(
    releaseCheck({
      ...r,
      deployment: {
        status: 'matched',
        manifest: { ...manifest, version: '7.0.0' },
      },
    }),
    'Mismatch',
  )
  assert.equal(
    releaseCheck({
      ...r,
      deployment: { status: 'matched', manifest },
      advisory: null,
    }),
    'Unavailable',
  )
})
test('inventory includes nested versions and never certifies unresolved sources, missing copies, withdrawn advice or unsupported ranges', () => {
  const inventory = pdfInventory({
    lockfileVersion: 3,
    packages: {
      'node_modules/pdfjs-dist': entry('6.5.438'),
      'node_modules/reader/node_modules/pdfjs-dist': entry('4.1.392'),
      'node_modules/private-pdf': {
        name: 'pdfjs-dist',
        version: 'file:../my-pdf',
      },
    },
  })
  assert.deepEqual(inventory.versions, ['4.1.392', '6.5.438'])
  assert.equal(inventory.complete, false)
  assert.equal(exposureOutcome({ ...read, inventory }), 'Mismatch')
  assert.equal(exposureOutcome(read), 'Verified')
  assert.equal(
    exposureOutcome({ ...read, inventory: { ...inventory, versions: [] } }),
    'Unknown',
  )
  assert.equal(exposureOutcome({ ...read, inventory: null }), 'Unavailable')
  assert.equal(
    exposureOutcome({
      ...read,
      advisory: { ...read.advisory!, active: false },
    }),
    'Unknown',
  )
  assert.equal(
    exposureOutcome({ ...read, advisory: { ...read.advisory!, range: '< 8' } }),
    'Unknown',
  )
})
test('an unchanged read preserves the review; changed or unavailable evidence reopens it and old verification cannot be replayed', () => {
  const s = initialState()
  recordExposure(s, read, null, 0, at)
  const c = s.cases.find((item) => item.id === exposureId)!
  assert.deepEqual(eligibleIds(c), [])
  assert.equal(currentCheck(c), undefined)
  applyAction(
    s,
    c.id,
    c.revision,
    {
      type: 'review',
      reviewer: 'Owner',
      decision: 'Record review',
      rationale: 'Confirm the observed range.',
    },
    next,
  )
  const id = currentReview(c)!.id
  assert.throws(() => recordExposure(s, read, id, c.revision, next))
  const fresh = { ...read, at: next, startedAt: next }
  recordExposure(s, fresh, id, c.revision, next)
  assert.equal(currentCheck(c)?.outcome, 'Verified')
  recordExposure(s, fresh, null, c.revision, next)
  assert.equal(c.records.length, 2)
  recordExposure(s, { ...fresh, advisory: null }, id, c.revision, next)
  assert.equal(currentReview(c), undefined)
  assert.equal(currentCheck(c), undefined)
  assert.equal(c.checks.length, 1)
  assert.equal(c.records.length, 4)
  assert.throws(() => recordExposure(s, fresh, id, c.revision, next))
})
test('the advisory model selects private workflow notes; its prose cannot change the evidence or exposure result', async () => {
  const s = initialState()
  recordExposure(s, read, null, 0, at)
  const c = s.cases.find((item) => item.id === exposureId)!
  let calls = 0
  const operatorText =
    'Our customer returns desk uses the reader to open receipts.'
  const send = async (req: Parameters<Parameters<typeof runLocal>[1]>[0]) => {
    calls++
    const input = JSON.parse(req.contents[0].parts[1].text)
    assert.deepEqual(
      input.records.map((r: { text: string }) => r.text),
      [operatorText],
    )
    assert.doesNotMatch(JSON.stringify(req), /6\.5\.438|4\.1\.392|GHSA-/)
    return {
      source: 'on_device' as const,
      text: JSON.stringify({
        category: 'consistent',
        evidenceIds: [input.records[0].id],
        explanation: 'The release is definitely affected.',
        questions: ['Why was this allowed?'],
      }),
    }
  }
  await assert.rejects(() => runLocal(c, send), /Add a private workflow note/)
  assert.equal(calls, 0)
  applyAction(
    s,
    c.id,
    c.revision,
    { type: 'annotate', text: operatorText },
    next,
  )
  const a = await runLocal(c, send)
  assert.equal(calls, 1)
  assert.deepEqual(a.result.questions, [])
  assert.doesNotMatch(a.result.explanation, /definitely affected/)
  applyAction(
    s,
    c.id,
    c.revision,
    {
      type: 'analysis',
      analysis: {
        ...a,
        result: { ...a.result, explanation: 'Untrusted verdict' },
      },
    },
    next,
  )
  assert.equal(isExposureContext(c.analyses[0]), true)
  assert.equal(c.analyses[0].result.explanation, a.result.explanation)
  assert.equal(
    c.records.find((r) => r.id === a.result.evidenceIds[0])?.text,
    operatorText,
  )
  assert.equal(exposureOutcome(c.exposure!), 'Verified')
  assert.equal(currentCheck(c), undefined)
  assert.equal(
    isExposureContext({
      ...c.analyses[0],
      input: JSON.stringify({ caseId: c.id }),
    }),
    false,
  )
  await assert.rejects(
    () =>
      runLocal(c, async (req) => ({ ...(await send(req)), source: 'unknown' })),
    /provenance/,
  )
  await assert.rejects(
    () =>
      runLocal(c, async () => ({
        source: 'on_device',
        text: JSON.stringify({ ...a.result, evidenceIds: [c.records[0].id] }),
      })),
    /outside this input/,
  )
})
