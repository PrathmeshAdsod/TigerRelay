import { openProducer } from './producer.ts'
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { mkdirSync } from 'node:fs'
import {
  createObservation,
  initialState,
  upgradeWorkspace,
} from '../src/domain.ts'
import type { Workspace, SourceRecord } from '../src/domain.ts'
import { execute, operationSchema } from '../src/operations.ts'
import { applyAction } from '../src/domain.ts'
import { recordExposure } from '../src/exposure.ts'
import type { ExposureRead } from '../src/exposure.ts'
import {
  hostingId,
  hostingCase,
  hostingOutcome,
  readDescription,
} from '../src/hosting-evidence.ts'
import type { HostingRead } from '../src/hosting-evidence.ts'

export function openCollector(directory: string) {
  mkdirSync(directory, { recursive: true })
  const sourcePath = join(directory, 'sample-source.sqlite')
  const source = openProducer(sourcePath)
  const reader = new DatabaseSync(sourcePath, { readOnly: true })
  const cases = new DatabaseSync(join(directory, 'workspace.sqlite'))
  cases.prepare('ATTACH DATABASE ? AS sandbox').run(sourcePath)
  cases.exec(`PRAGMA busy_timeout=3000; PRAGMA main.journal_mode=DELETE; PRAGMA sandbox.journal_mode=DELETE;
    CREATE TABLE IF NOT EXISTS workspace(id INTEGER PRIMARY KEY, data TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS cursor(id INTEGER PRIMARY KEY, last_id INTEGER NOT NULL, last_read TEXT, last_event TEXT);
    INSERT OR IGNORE INTO cursor VALUES(1,0,NULL,NULL);`)
  cases
    .prepare('INSERT OR IGNORE INTO workspace VALUES(1,?)')
    .run(JSON.stringify(initialState()))
  const state = () =>
    JSON.parse(
      String(
        cases.prepare('SELECT data FROM workspace WHERE id=1').get()!.data,
      ),
    ) as Workspace
  const save = (s: Workspace) =>
    cases
      .prepare('UPDATE workspace SET data=? WHERE id=1')
      .run(JSON.stringify(s))
  function transaction<T>(fn: () => T) {
    cases.exec('BEGIN IMMEDIATE')
    try {
      const value = fn()
      cases.exec('COMMIT')
      return value
    } catch (e) {
      cases.exec('ROLLBACK')
      throw e
    }
  }
  const emit = source.emit
  transaction(() => {
    const existing = state()
    if (upgradeWorkspace(existing)) save(existing)
  })
  let lastError = false
  function collect() {
    try {
      transaction(() => {
        const cursor = cases
          .prepare('SELECT last_id FROM cursor WHERE id=1')
          .get()!
        const rows = reader
          .prepare('SELECT id,at FROM events WHERE id>? ORDER BY id LIMIT 50')
          .all(cursor.last_id)
        const now = new Date().toISOString()
        if (rows.length) {
          const s = state()
          for (const row of rows) {
            const recordId = String(row.id)
            if (!s.cases.some((c) => c.id === 'SRC-' + recordId))
              s.cases.unshift(
                createObservation(
                  {
                    version: 1,
                    kind: 'authorized-observation',
                    recordId,
                    title: 'Sandbox review register',
                    observedAt: String(row.at),
                    description:
                      'A benign administrative review entry was added to the local sample journal.',
                    source: 'Local sample journal',
                  },
                  'collector',
                  now,
                ),
              )
          }
          s.generation++
          save(s)
          const last = rows.at(-1)!
          cases
            .prepare('UPDATE cursor SET last_id=?, last_event=? WHERE id=1')
            .run(last.id, last.at)
        }
        cases.prepare('UPDATE cursor SET last_read=? WHERE id=1').run(now)
      })
      lastError = false
    } catch {
      lastError = true
    }
  }
  function run(value: unknown) {
    const req = operationSchema.parse(value)
    return transaction(() => {
      const s = execute(state(), req, {
        read(key) {
          const row = reader
            .prepare('SELECT data FROM register WHERE key=?')
            .get(key)
          return row ? (JSON.parse(String(row.data)) as SourceRecord) : null
        },
        write(r) {
          cases
            .prepare('INSERT OR REPLACE INTO sandbox.register VALUES(?,?)')
            .run(r.caseId, JSON.stringify(r))
        },
        remove(key) {
          cases.prepare('DELETE FROM sandbox.register WHERE key=?').run(key)
        },
        clear() {
          cases.exec(
            'DELETE FROM sandbox.register; DELETE FROM sandbox.events; UPDATE cursor SET last_event=NULL WHERE id=1;',
          )
        },
      })
      save(s)
      return s
    })
  }
  function health() {
    const row = cases.prepare('SELECT * FROM cursor WHERE id=1').get()!
    const stale =
      !row.last_read || Date.now() - Date.parse(String(row.last_read)) > 15000
    return {
      status: lastError ? 'Unavailable' : stale ? 'Stale' : 'Reporting',
      lastRead: row.last_read,
      lastEvent: row.last_event,
      count: Number(
        reader.prepare('SELECT COUNT(*) AS n FROM events').get()!.n,
      ),
    }
  }
  return {
    saveExposure(
      read: ExposureRead,
      reviewId: string | null,
      revision: number,
    ) {
      return transaction(() => {
        const s = state()
        recordExposure(s, read, reviewId, revision, new Date().toISOString())
        save(s)
        return s
      })
    },
    observeHosting(read: HostingRead) {
      transaction(() => {
        const s = state()
        let c = s.cases.find((v) => v.id === hostingId)
        if (!c) {
          c = hostingCase()
          s.cases.unshift(c)
        }
        if (c.monitoredHosting && read.at <= c.monitoredHosting.at) return
        const latest = c.records.findLast((r) => r.kind === 'hosting_read')
        if (!latest || latest.text !== readDescription(read)) {
          applyAction(s, c.id, c.revision, {
            type: 'hosting-read',
            reading: read,
            reviewId: null,
          })
        } else s.generation++
        c.monitoredHosting = read
        c.health =
          hostingOutcome(read) === 'Unavailable' ? 'unavailable' : 'Observed'
        save(s)
      })
    },
    state,
    run,
    collect,
    emit,
    health,
    close() {
      reader.close()
      source.close()
      cases.close()
    },
  }
}
