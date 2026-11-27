// Opt-in read-only smoke using the real vendor advisory, project lockfile and public Hosting endpoint.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { setTimeout as delay } from 'node:timers/promises'
const directory = await mkdtemp(join(tmpdir(), 'tigerrelay-security-live-'))
const socket = createServer()
socket.listen(0, '127.0.0.1')
await once(socket, 'listening')
const port = socket.address().port
await new Promise((resolve) => socket.close(resolve))
const child = spawn(process.execPath, ['server/main.ts'], {
  windowsHide: true,
  stdio: 'ignore',
  env: {
    ...process.env,
    TIGERRELAY_PORT: String(port),
    TIGERRELAY_DATA_DIR: directory,
    TIGERRELAY_LOCKFILE: 'package-lock.json',
  },
})
try {
  let workspace
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null) throw Error('The installed reader stopped.')
    let db
    try {
      db = new DatabaseSync(join(directory, 'workspace.sqlite'), {
        readOnly: true,
      })
      workspace = JSON.parse(
        db.prepare('SELECT data FROM workspace WHERE id=1').get().data,
      )
    } catch {
      /* Wait for the service to initialise its database. */
    } finally {
      db?.close()
    }
    if (
      workspace?.cases.some((c) => c.exposure) &&
      workspace.cases.some((c) => c.monitoredHosting)
    )
      break
    await delay(200)
  }
  const item = workspace?.cases.find((c) => c.exposure)
  assert(item?.exposure.advisory, 'No fresh GitHub advisory was available.')
  assert(
    item.exposure.inventory?.versions.length,
    'No identified PDF.js installation.',
  )
  const hosting = workspace.cases.find(
    (c) => c.monitoredHosting,
  )?.monitoredHosting
  assert.equal(hosting?.status, 200, 'Live regional endpoint unavailable.')
  assert.equal(
    item.checks.length,
    0,
    'A background observation must not verify a human decision.',
  )
  console.log(
    'PASS SQLite background observations before opening any browser:',
    JSON.stringify({
      advisoryRange: item.exposure.advisory.range,
      localVersions: item.exposure.inventory.versions,
      at: item.exposure.at,
      hostingStatus: hosting.status,
      cacheControl: hosting.cacheControl,
    }),
  )
} finally {
  if (child.exitCode === null && child.signalCode === null) {
    const stopped = once(child, 'exit')
    child.kill()
    await stopped
  }
  await rm(directory, { recursive: true, force: true })
}
