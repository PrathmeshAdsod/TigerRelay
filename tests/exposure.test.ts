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
  recordExposure,
} from '../src/exposure.ts'
import type { ExposureRead } from '../src/exposure.ts'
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
  source: 'Release inventory',
  inventory: { component: 'pdfjs-dist', versions: ['6.5.438'], complete: true },
  advisory: { range: '<= 4.1.392', active: true, updated: at },
}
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
