import assert from 'node:assert/strict'
import test from 'node:test'
import {
  applyAction,
  currentReview,
  initialState,
  eligibleIds,
} from '../src/domain.ts'
import { scenarios, compareSources, makeStory } from '../src/stories.ts'
import { previewCloud, runLocal } from '../src/relay.ts'

test('all three examples compare two accounts and can incorporate a correction without overwriting the earlier decision', () => {
  for (const v of scenarios) {
    const s = initialState()
    applyAction(s, '', 0, { type: 'open-story', id: v.id })
    const c = s.cases[0]
    assert(
      compareSources(c.records[0], c.records[1]).some(
        (d) => d.state === 'Different values',
      ),
    )
    applyAction(s, c.id, c.revision, {
      type: 'review',
      decision: 'Request evidence',
      reviewer: 'User',
      rationale: 'Confirm the difference',
    })
    applyAction(s, c.id, c.revision, { type: 'story-update' })
    assert.equal(c.records.length, 3)
    assert.equal(c.reviews.length, 1)
    assert.equal(currentReview(c), undefined)
    assert(
      !compareSources(c.records[0], c.records[2]).some(
        (d) => d.state === 'Different values',
      ),
    )
    const publicInput = JSON.stringify(previewCloud(c, eligibleIds(c)))
    assert(publicInput.includes(v.sources[1].text))
    assert(!publicInput.includes(v.sources[0].text))
    assert(!publicInput.includes(v.update.text))
    c.records[1].text = 'PRIVATELY EDITED'
    assert(
      !JSON.stringify(previewCloud(c, eligibleIds(c))).includes(
        'PRIVATELY EDITED',
      ),
    )
  }
})
test('private cases accept freeform questions and arbitrary source labels and keep user text outside cloud review', () => {
  const s = initialState(),
    id = crypto.randomUUID()
  const a = { name: 'Dispatch slip', text: 'Pickup 14:15. Fee $15.00.' },
    b = { name: 'Driver text', text: 'Pickup 2:15 PM. Fee $15.' }
  const action = {
    type: 'create-story' as const,
    id,
    question: 'What should the driver collect?',
    sources: [a, b],
  }
  applyAction(s, '', 0, action)
  const c = s.cases[0]
  applyAction(s, '', 0, action)
  assert.equal(c.id, 'CASE-' + id)
  assert.deepEqual(
    compareSources(c.records[0], c.records[1]).map((d) => d.state),
    ['Same values', 'Same values'],
  )
  assert.throws(() => previewCloud(c, [c.records[0].id]), /synthetic/)
  assert.throws(
    () => applyAction(s, '', 0, { ...action, question: 'Other question' }),
    /different evidence/,
  )
  applyAction(s, c.id, 1, { type: 'add-source', source: b })
  assert.equal(c.revision, 1)
  applyAction(s, c.id, 1, {
    type: 'add-source',
    source: {
      name: 'New message',
      text: 'General instruction with no numeric details.',
    },
  })
  assert.equal(c.revision, 2)
  assert.throws(
    () => applyAction(s, c.id, 1, { type: 'add-source', source: a }),
    /changed/,
  )
})
test('device comparison rejects a claim of disagreement that cites only one source', async () => {
  const c = makeStory(
    'CASE-test',
    'Where should we meet?',
    [
      { name: 'Note', text: 'Library.' },
      { name: 'Message', text: 'Station.' },
    ],
    new Date().toISOString(),
  )
  await assert.rejects(
    runLocal(c, async () => ({
      source: 'on_device',
      text: JSON.stringify({
        category: 'conflicting',
        evidenceIds: [c.records[0].id],
        explanation: 'Different meeting places.',
        questions: [],
      }),
    })),
    /two cited/,
  )
})
