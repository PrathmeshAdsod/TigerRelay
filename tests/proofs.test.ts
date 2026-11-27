import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { unzipSync, strFromU8 } from 'fflate'
import { changes, checkName, digest, ready, scanProofs } from '../src/proofs.ts'
import type { Reader, Side } from '../src/proofs.ts'
import { openProofDesk } from '../server/proofs.ts'
function inputs(
  approved: Record<string, string>,
  outgoing: Record<string, string>,
): Reader {
  const files = { approved, outgoing }
  return {
    names: async (side) => Object.keys(files[side]),
    read: async (side, name) => new TextEncoder().encode(files[side][name]),
  }
}
test('a new handoff freshly reads both folders, holds the entire package and includes only checked bytes', async () => {
  const approved = { 'invite.txt': 'East door', 'details.txt': 'Bring a pass' },
    outgoing = { ...approved }
  const reader = inputs(approved, outgoing)
  const initial = await scanProofs(reader)
  assert.ok(ready(initial.scan))
  assert.equal(changes(initial.scan, (await scanProofs(reader)).scan).length, 0)
  outgoing['invite.txt'] = 'West door'
  const held = await scanProofs(reader, true)
  assert.equal(held.archive, null)
  assert.match(changes(initial.scan, held.scan)[0].text, /Changed/)
  outgoing['invite.txt'] = approved['invite.txt']
  const { archive } = await scanProofs(reader, true)
  const zipped = unzipSync(archive!),
    receipt = JSON.parse(strFromU8(zipped['receipt.json']))
  assert.deepEqual(Object.keys(zipped).sort(), [
    'files/details.txt',
    'files/invite.txt',
    'receipt.json',
  ])
  for (const f of receipt.files)
    assert.equal(
      f.sha256,
      await digest(new Uint8Array(zipped['files/' + f.name])),
    )
  assert.equal(strFromU8(zipped['files/invite.txt']), 'East door')
})
test('missing files, ambiguous names, changed listings and unreadable files cannot yield a handoff', async () => {
  const { scan, archive } = await scanProofs(
    inputs({ 'plan.txt': 'draft' }, { 'other.txt': 'hi' }),
    true,
  )
  assert.deepEqual(
    scan.rows.map((r) => r.status),
    ['Missing approval', 'Missing outgoing'],
  )
  assert.equal(archive, null)
  assert.equal((await scanProofs(inputs({}, {}), true)).archive, null)
  for (const name of ['../elsewhere', 'a\\b', 'hidden/entry', 'NUL.txt'])
    assert.throws(() => checkName(name))
  await assert.rejects(
    scanProofs(inputs({ 'a.txt': 'a' }, { 'A.txt': 'a' })),
    /casing/,
  )
  const reader = inputs({ 'plan.txt': 'v' }, { 'plan.txt': 'v' })
  let n = 0
  await assert.rejects(
    scanProofs(
      {
        ...reader,
        names: async (side: Side) => (++n === 4 ? [] : reader.names(side)),
      },
      true,
    ),
    /file list changed/,
  )
  await assert.rejects(
    scanProofs(
      {
        ...reader,
        read: async () => {
          throw Error('Unavailable')
        },
      },
      true,
    ),
    /Unavailable/,
  )
})
test('installed desk collects without any browser and restores observed changes after restart', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'tigerrelay-proof-test-'))
  let desk = await openProofDesk(dir)
  try {
    const name = 'Menus.txt',
      path = (side: string) => join(desk.folder, side, name)
    await writeFile(path('approved'), 'Matte')
    await writeFile(path('outgoing'), 'Glossy')
    await desk.collect()
    assert.equal(desk.status().scan?.rows[0].status, 'Changed')
    await desk.close()
    desk = await openProofDesk(dir)
    assert.equal(desk.status().events.length, 1)
    await writeFile(path('outgoing'), 'Matte')
    await desk.collect()
    assert.equal(desk.status().scan?.rows[0].status, 'Matches')
    await unlink(path('approved'))
    await desk.collect()
    assert.equal(desk.status().scan?.rows[0].status, 'Missing approval')
    assert.deepEqual(
      desk.status().events.map((e) => e.text),
      [
        'Menus.txt · Changed',
        'Menus.txt · Matches',
        'Menus.txt · Missing approval',
      ],
    )
  } finally {
    await desk.close()
    await rm(dir, { recursive: true, force: true })
  }
})
