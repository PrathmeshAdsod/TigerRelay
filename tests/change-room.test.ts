import test from 'node:test'
import assert from 'node:assert/strict'
import { initialState } from '../src/domain.ts'
import {
  changeWorkspace,
  signal,
  canClose,
  report,
  venueNotice,
  sampleVendor,
  matchingPassage,
  passageWording,
} from '../src/change-room.ts'
import type { ChangeCommand, OwnerReturn } from '../src/change-room.ts'
import { cloudBody } from '../src/change-ai.ts'
import { publishedCopies, publishedNotice } from '../src/published-change.ts'

test('A change can affect a different destination even when neither primary venue phrase appears in the material', () => {
  const picnic = publishedCopies[1].text
  assert.deepEqual(
    passageWording(matchingPassage(publishedNotice, picnic), picnic),
    { was: 'Cleveland Beach', now: 'Auxiliary Gym', found: 'previous' },
  )
  assert.equal(
    passageWording(
      'Do not move from Cleveland Beach to the Auxiliary Gym.',
      picnic,
    ),
    undefined,
  )
  assert.equal(signal(publishedNotice, picnic), 'No exact wording')
  assert.equal(
    matchingPassage(publishedNotice, picnic),
    'Picnic food service moves from Cleveland Beach to the Auxiliary Gym.',
  )
  assert.equal(
    matchingPassage(publishedNotice, 'Turn the lobby lights on.'),
    undefined,
  )
  const s = initialState()
  changeWorkspace(s, { type: 'published' }, '2026-11-27')
  const room = s.changeRooms![0]
  assert.throws(
    () =>
      changeWorkspace(
        s,
        {
          type: 'decide',
          room: room.id,
          version: room.version,
          item: room.items[2].id,
          kind: 'Confirmed by passage',
          why: 'Assembly.',
          quote: room.notice.text,
          passage: 'Unwritten instruction.',
        },
        '2026-11-27',
      ),
    /exact supporting words/,
  )
})

function setup() {
  const state = initialState()
  const apply = (cmd: ChangeCommand) =>
    changeWorkspace(state, cmd, '2026-11-27T10:00:00Z')
  apply({ type: 'demo' })
  const room = () => state.changeRooms![0]
  const target = () => ({ room: room().id, version: room().version })
  return { apply, room, target }
}

test('An unchanged old file still requires correction. A scoped exception survives closure and a new notice reopens every review.', () => {
  const practice = setup().room()
  assert.equal(
    matchingPassage(
      practice.notice,
      practice.items[0].copy.text,
      practice.items[0].copy.name,
    ),
    'Move attendee check-in from North Hall to River Room.',
  )
  assert.equal(
    matchingPassage(
      practice.notice,
      practice.items[2].copy.text,
      practice.items[2].copy.name,
    ),
    'Keep vendor unloading at North Hall.',
  )
  const { apply, room, target } = setup()
  assert.equal(
    signal(venueNotice, room().items[0].copy.text),
    'Old wording found',
  )
  assert.equal(
    signal(venueNotice, room().items[2].copy.text),
    'Old wording found',
  )
  assert.throws(() => apply({ type: 'close', ...target() }), /Review every/)
  const review = (
    index: number,
    kind: 'Confirmed' | 'Exception',
    quote: string,
    why: string,
  ) =>
    apply({
      type: 'decide',
      ...target(),
      item: room().items[index].id,
      kind,
      quote,
      why,
    })
  const move = 'Move attendee check-in from North Hall to River Room.'
  assert.throws(
    () => review(0, 'Confirmed', move, 'Already approved'),
    /Confirm the new wording/,
  )
  assert.throws(
    () =>
      review(
        2,
        'Exception',
        'vendors can unload anywhere',
        'Dispatcher decision',
      ),
    /exact words/,
  )
  review(
    2,
    'Exception',
    'Keep vendor unloading at North Hall.',
    'Only attendees moved.',
  )
  review(1, 'Confirmed', move, 'Volunteers direct attendees to River Room.')
  apply({
    type: 'replace',
    ...target(),
    item: 'DOC-1',
    copy: {
      name: 'Invitation',
      text: 'Pick up badges in River Room.',
      scope: 'Supplied text',
    },
  })
  review(0, 'Confirmed', move, 'The new invitation uses River Room.')
  assert(canClose(room()))
  apply({ type: 'close', ...target() })
  assert.match(
    report(room()),
    /Supplier instructions v1 · Vendor liaison · Exception/,
  )
  apply({
    type: 'revise',
    ...target(),
    notice: {
      ...venueNotice,
      text: venueNotice.text + ' Ask the floor lead to check the entry sign.',
    },
  })
  assert.equal(room().closed, false)
  assert.equal(room().items.filter((i) => i.decision).length, 0)
  assert.match(report(room()), /Superseded notice v1/)
})

test('Owner handoffs disclose only the chosen instruction and cannot be replayed against another revision or assignment', () => {
  const { apply, room, target } = setup()
  const assign = () =>
    apply({
      type: 'assign',
      ...target(),
      item: 'DOC-1',
      owner: 'Comms',
      instruction: 'Update the attendee check-in to River Room.',
      token: crypto.randomUUID(),
    })
  assign()
  const request = room().items[0].request!
  assert(!JSON.stringify(request).includes('vendor unloading'))
  const packet: OwnerReturn = {
    format: 'tigerrelay-change-return-v1',
    room: request.room,
    item: request.item,
    copyVersion: request.copyVersion,
    noticeVersion: request.noticeVersion,
    token: request.token,
    copy: {
      name: 'new.txt',
      scope: 'Returned text',
      text: 'Meet in River Room.',
    },
  }
  assign()
  assert.throws(
    () => apply({ type: 'return', ...target(), packet }),
    /current notice and copy/,
  )
  packet.token = room().items[0].request!.token
  apply({ type: 'return', ...target(), packet })
  assert.equal(room().items[0].version, 2)
  assert.equal(room().items[0].copy.name, 'Attendee invitation')
  assert(!room().items[0].decision)
  assert.throws(
    () => apply({ type: 'return', ...target(), packet }),
    /current notice and copy/,
  )
})

test('A partial batch cannot change the stored room. Linked file disappearance removes its decision and restoration increments the version.', () => {
  const { apply, room, target } = setup()
  const copy = {
    name: 'crew.txt',
    text: 'River Room.',
    scope: 'Plain text',
    hash: 'a'.repeat(64),
  }
  apply({
    type: 'add',
    ...target(),
    copies: [{ copy, owner: 'Crew', linked: 'working:' + room().id }],
  })
  const item = room().items.at(-1)!.id
  apply({
    type: 'decide',
    ...target(),
    item,
    kind: 'Confirmed',
    why: 'Matches the crew notice.',
    quote: venueNotice.text,
  })
  const before = structuredClone(room())
  assert.throws(
    () =>
      apply({
        type: 'sync',
        ...target(),
        updates: [
          { item, copy: null },
          { item: 'unknown', copy: null },
        ],
      }),
    /missing/,
  )
  assert.deepEqual(room(), before)
  apply({ type: 'sync', ...target(), updates: [{ item, copy: null }] })
  assert(room().items.at(-1)!.missing)
  assert(!room().items.at(-1)!.decision)
  apply({ type: 'sync', ...target(), updates: [{ item, copy }] })
  assert.equal(room().items.at(-1)!.version, 3)
  assert(!room().items.at(-1)!.missing)
})

test('Private sources cannot enter the supplier cloud request. Readings never approve work.', () => {
  const { apply, room, target } = setup()
  const i = room().items[2]
  assert(sampleVendor(room(), i))
  const outgoing = cloudBody(room(), i)
  assert(outgoing.includes('Keep the loading entrance clear'))
  assert(!outgoing.includes('Keep vendor unloading at North Hall'))
  assert.throws(() => cloudBody(room(), room().items[0]), /Private/)
  apply({
    type: 'readings',
    ...target(),
    results: [
      {
        item: i.id,
        copyVersion: 1,
        source: 'in_cloud',
        category: 'insufficient',
        citations: ['Material'],
        explanation:
          'The supplier sheet does not establish the operations decision.',
      },
    ],
  })
  assert.equal(room().items[2].decision, undefined)
  apply({
    type: 'replace',
    ...target(),
    item: i.id,
    copy: { ...i.copy, text: 'Personal supplier instructions.' },
  })
  assert.throws(() => cloudBody(room(), room().items[2]), /Private/)
  assert(!room().items[2].readings)
})
