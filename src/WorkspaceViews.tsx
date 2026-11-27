import { useEffect, useState } from 'react'
import {
  ArrowUpRight,
  Database,
  FileInput,
  FileJson,
  FolderOpen,
  HardDrive,
  Inbox,
  LockKeyhole,
  Monitor,
  Radio,
  RefreshCw,
  ScanLine,
  Search,
  SlidersHorizontal,
  Workflow,
  Trash2,
  BookOpen,
  Plus,
  ChevronRight,
} from 'lucide-react'
import {
  stage,
  kindName,
  currentReview,
  samples,
  isPracticeCase,
} from './domain.ts'
import type { Workspace, Case } from './domain.ts'
import { configured } from './config.ts'
import { installed, sourceHealth, produce, readWorkspace } from './store.ts'
import type { Health } from './store.ts'
import { Pill, displayDate } from './ui.tsx'
import type { Sheet } from './Investigation.tsx'
const originName = (c: Case) =>
  ({
    sample: 'Sample library',
    advisory: 'Security advisory',
    deployment: 'Firebase Hosting',
    collector: 'Local collector',
    imported: 'Private import',
  })[c.origin]
function useFilter(key: string) {
  const [s, set] = useState(
    () => sessionStorage.getItem('tigerrelay:filter:' + key) ?? '',
  )
  return [
    s,
    (v: string) => {
      set(v)
      sessionStorage.setItem('tigerrelay:filter:' + key, v)
    },
  ] as const
}
export function Watch({ s }: { s: Workspace }) {
  const [search, setSearch] = useFilter('watch'),
    [filter, setFilter] = useFilter('stage'),
    [practice, setPractice] = useFilter('watch:practice')
  const visible = s.cases.filter((c) => practice || !isPracticeCase(c))
  const cases = visible
    .filter(
      (c) =>
        (!filter || stage(c) === filter) &&
        (c.title + ' ' + c.id + ' ' + originName(c))
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort(
      (a, b) =>
        Number(!!currentReview(a)) - Number(!!currentReview(b)) ||
        Number(b.health === 'unavailable') -
          Number(a.health === 'unavailable') ||
        b.lastChanged.localeCompare(a.lastChanged) ||
        a.id.localeCompare(b.id),
    )
  return (
    <>
      <div className="kicker">
        <Radio size={15} />
        Watch
      </div>
      <div className="pageheading">
        <div>
          <h1>What needs your attention?</h1>
          <p>Open a case to trace a change back to its source.</p>
        </div>
      </div>
      <div className="stats">
        {[
          [
            'Needs review',
            visible.filter((c) => stage(c) === 'Needs review').length,
          ],
          [
            'Reviewed decisions',
            visible.filter((c) => !!currentReview(c)).length,
          ],
          [
            'Source unavailable',
            visible.filter((c) => c.health === 'unavailable').length,
          ],
        ].map(([k, v]) => (
          <div key={k}>
            <strong>{String(v).padStart(2, '0')}</strong>
            <span>{k}</span>
          </div>
        ))}
      </div>
      <div className="sectionlabel">
        <span>
          <Inbox size={17} />
          Case queue
        </span>
        <a className="textlink" href="#/connections">
          Source coverage <ArrowUpRight size={14} />
        </a>
      </div>
      <div className="filters">
        <div className="search">
          <Search />
          <input
            aria-label="Search cases"
            placeholder="Search cases or IDs"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          aria-label="Filter case stage"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="">All stages</option>
          {['Needs review', 'Reviewed', 'Awaiting evidence', 'Checked'].map(
            (o) => (
              <option key={o}>{o}</option>
            ),
          )}
        </select>
      </div>
      {s.cases.some(isPracticeCase) && (
        <label className="practice-toggle">
          <input
            type="checkbox"
            checked={!!practice}
            onChange={(e) => setPractice(e.target.checked ? 'yes' : '')}
          />
          Include practice cases
        </label>
      )}
      <div className="caselist">
        {cases.map((c) => (
          <a key={c.id} className="caserow" href={'#/investigate/' + c.id}>
            <div className="rowicon">
              <ScanLine size={19} />
            </div>
            <div className="rowtext">
              <small>
                {c.id} · {originName(c)}
              </small>
              <strong>{c.title}</strong>
              <span>
                {c.health === 'unavailable'
                  ? 'Source unavailable'
                  : c.records.length + ' linked records'}{' '}
                · {currentReview(c) ? 'Inspect decision' : 'Review evidence'}
              </span>
            </div>
            <Pill
              tone={
                stage(c) === 'Checked'
                  ? 'green'
                  : stage(c) === 'Needs review'
                    ? 'sand'
                    : 'neutral'
              }
            >
              {stage(c)}
            </Pill>
            <ChevronRight size={16} />
          </a>
        ))}
      </div>
      {!cases.length && (
        <div className="empty">
          <Inbox />
          <h3>No matching cases</h3>
          <p>
            Clear the filters or import an authorized observation in Evidence.
          </p>
          <button
            className="button"
            onClick={() => {
              setFilter('')
              setSearch('')
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </>
  )
}
export function EvidenceView({
  s,
  open,
  pick,
}: {
  s: Workspace
  open: (v: Sheet) => void
  pick: (c: string, id: string) => void
}) {
  const [q, setQ] = useFilter('evidence'),
    [source, setSource] = useFilter('source'),
    [klass, setKlass] = useFilter('classification'),
    [day, setDay] = useFilter('date'),
    [practice, setPractice] = useFilter('evidence:practice')
  const all = s.cases
      .filter((c) => practice || !isPracticeCase(c))
      .flatMap((c) => c.records.map((e) => ({ c, e }))),
    rows = all.filter(
      ({ c, e }) =>
        (!klass || e.classification === klass) &&
        (!source || e.source === source) &&
        (!day || e.time?.startsWith(day)) &&
        (e.text + ' ' + e.id + ' ' + c.title + ' ' + c.id)
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
  return (
    <>
      <div className="kicker">
        <Database size={15} />
        Evidence
      </div>
      <div className="pageheading">
        <div>
          <h1>Evidence library</h1>
          <p>Inspect original records across your workspace.</p>
        </div>
        <button className="button primary" onClick={() => open('import')}>
          <FileInput size={16} />
          Import observation
        </button>
      </div>
      {s.cases.some(isPracticeCase) && (
        <label className="practice-toggle">
          <input
            type="checkbox"
            checked={!!practice}
            onChange={(e) => setPractice(e.target.checked ? 'yes' : '')}
          />
          Include practice cases
        </label>
      )}
      <div className="filters wrap">
        <div className="search">
          <Search />
          <input
            aria-label="Search evidence or case"
            value={q}
            placeholder="Search text, case or record ID"
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <select
          aria-label="Source filter"
          value={source}
          onChange={(e) => setSource(e.target.value)}
        >
          <option value="">All sources</option>
          {[...new Set(all.map((r) => r.e.source))].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          aria-label="Visibility filter"
          value={klass}
          onChange={(e) => setKlass(e.target.value)}
        >
          <option value="">All visibility</option>
          <option>Local only</option>
          <option>Sample eligible</option>
        </select>
        <input
          type="date"
          aria-label="Source date filter"
          value={day}
          onChange={(e) => setDay(e.target.value)}
        />
      </div>
      <div className="sectionlabel">
        <span>{rows.length} records</span>
        <small>Choose a record to inspect its case</small>
      </div>
      {rows.map(({ c, e }) => (
        <button
          className="recordrow"
          key={e.id}
          onClick={() => pick(c.id, e.id)}
        >
          <FileJson size={18} />
          <span>
            <small>
              {e.id} · {kindName(e.kind)}
            </small>
            <strong>{e.text}</strong>
            <small>
              {e.source} · {displayDate(e.time)}
            </small>
          </span>
          <Pill>{e.classification}</Pill>
        </button>
      ))}
      {!rows.length && (
        <div className="empty">
          <FolderOpen />
          <h3>No matching evidence</h3>
          <button
            className="button"
            onClick={() => {
              setQ('')
              setSource('')
              setKlass('')
              setDay('')
            }}
          >
            Clear filters
          </button>
        </div>
      )}
    </>
  )
}
export function Connections({
  s,
  open,
  refresh,
  loadSample,
}: {
  s: Workspace
  open: (v: Sheet) => void
  refresh: () => Promise<void>
  loadSample: (id: string) => Promise<void>
}) {
  const [health, setHealth] = useState<Health | null>(null),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false)
  async function read() {
    try {
      setHealth(await sourceHealth())
    } catch {
      setHealth({
        status: 'Unavailable',
        lastRead: null,
        lastEvent: null,
        count: 0,
      })
    }
  }
  useEffect(() => {
    if (installed) {
      void read()
      const id = setInterval(read, 5000)
      return () => clearInterval(id)
    }
  }, [])
  const [libraryId, setLibraryId] = useState('TR-001')
  const n = s.cases.filter((c) => c.origin === 'imported').length
  return (
    <>
      <div className="kicker">
        <Workflow size={15} />
        Connections
      </div>
      <div className="pageheading">
        <div>
          <h1>Source coverage</h1>
          <p>Where the evidence came from, and when it was last read.</p>
        </div>
      </div>
      <section className="settingsrow">
        <div className="featureicon">
          <ScanLine />
        </div>
        <div>
          <h2>Mozilla PDF.js advisory</h2>
          <p>
            {installed
              ? 'The service reads the published advisory and local npm lockfile on startup and every 15 minutes.'
              : 'A manual check reads the vendor advisory and this release’s published component inventory.'}{' '}
            Only the fixed public advisory ID is requested from GitHub.
          </p>
          <a className="button" href="#/">
            Open security watch
          </a>
        </div>
      </section>
      <section className="settingsrow">
        <div className="featureicon">
          <Radio />
        </div>
        <div>
          <h2>Production Hosting</h2>
          {s.cases.find((c) => c.id === 'DEP-001')?.monitoredHosting && (
            <p>
              Last background attempt ·{' '}
              {s.cases.find((c) => c.id === 'DEP-001')!.monitoredHosting!.at}
            </p>
          )}
          <p>
            The deployment case pairs a versioned configuration with a public
            HTTPS response. A fresh read checks the policy served by Firebase.
          </p>
          <a className="button" href="#/investigate/DEP-001">
            Inspect deployment case <ArrowUpRight size={15} />
          </a>
        </div>
      </section>
      <section className="settingsrow">
        <div className="featureicon">
          <Database />
        </div>
        <div>
          <h2>Optional practice library</h2>
          <Pill>Bundled snapshots</Pill>
          <p>
            {s.cases.filter((c) => c.origin === 'sample').length} sample cases
            in this workspace. Source conditions belong to the original
            synthetic case.
          </p>
          <small>Bundled adapter v1 · No live connection</small>
          <div className="libraryload">
            <label>
              Browse all synthetic cases
              <select
                value={libraryId}
                onChange={(e) => setLibraryId(e.target.value)}
              >
                {samples.map((x) => (
                  <option key={x.case_id} value={x.case_id}>
                    {x.case_id} · {x.observed_record.description}
                  </option>
                ))}
              </select>
            </label>
            <button className="button" onClick={() => loadSample(libraryId)}>
              Open sample
            </button>
          </div>
        </div>
      </section>
      <section className="settingsrow">
        <div className="featureicon">
          <Radio />
        </div>
        <div>
          <h2>Local sample journal</h2>
          <Pill tone={health?.status === 'Reporting' ? 'green' : 'neutral'}>
            {installed
              ? (health?.status ?? 'Reading…')
              : 'Installed profile required'}
          </Pill>
          <p>
            The local producer writes benign events to a SQLite journal. A
            separate read-only collector ingests new entries while the service
            is running.
          </p>
          {installed ? (
            <>
              <dl>
                <dt>Adapter</dt>
                <dd>SQLite journal v1</dd>
                <dt>Last read</dt>
                <dd>{health?.lastRead ?? 'Unknown'}</dd>
                <dt>Last event</dt>
                <dd>{health?.lastEvent ?? 'Unknown'}</dd>
              </dl>
              <div className="actions">
                <button
                  className="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true)
                    try {
                      const result = await produce()
                      setMessage(
                        'Event ' +
                          result.id +
                          ' written. Waiting for the independent collector…',
                      )
                      let found = false
                      for (let i = 0; i < 8; i++) {
                        await new Promise((r) => setTimeout(r, 450))
                        if (
                          (await readWorkspace()).cases.some(
                            (c) => c.id === 'SRC-' + result.id,
                          )
                        ) {
                          found = true
                          break
                        }
                      }
                      await read()
                      await refresh()
                      setMessage(
                        found
                          ? 'Collected event ' +
                              result.id +
                              '. Open Watch to inspect it.'
                          : 'Event persisted. Collector read is pending.',
                      )
                    } catch {
                      setMessage(
                        'Local producer unavailable. Retry after restarting the service.',
                      )
                    } finally {
                      setBusy(false)
                    }
                  }}
                >
                  <Plus size={15} />
                  Produce sample event
                </button>
                <button
                  className="button"
                  onClick={() => {
                    void read()
                    void refresh()
                  }}
                >
                  <RefreshCw size={14} />
                  Refresh health
                </button>
              </div>
            </>
          ) : (
            <button className="textlink" onClick={() => open('guide')}>
              Local installation guide <BookOpen size={14} />
            </button>
          )}
          <p role="status">{message}</p>
        </div>
      </section>
      <section className="settingsrow">
        <div className="featureicon">
          <FileInput />
        </div>
        <div>
          <h2>Authorized file imports</h2>
          <Pill>{n} private snapshots</Pill>
          <p>
            Import bounded observation JSON locally. Each record keeps its
            original source label and observation time.
          </p>
          <button className="button" onClick={() => open('import')}>
            Import observation
          </button>
        </div>
      </section>
    </>
  )
}
export function Settings({
  s,
  c,
  open,
  offlineReady,
}: {
  s: Workspace
  c: Case | undefined
  open: (v: Sheet) => void
  offlineReady: boolean
}) {
  return (
    <>
      <div className="kicker">
        <SlidersHorizontal size={15} />
        Settings
      </div>
      <div className="pageheading">
        <div>
          <h1>Workspace settings</h1>
          <p>Runtime, privacy and retention for this device.</p>
        </div>
      </div>
      <p>
        <a href="#/tools" className="textlink">
          Previous document workspaces and saved tools →
        </a>
      </p>
      <section className="settingsrow">
        <div className="featureicon">
          <HardDrive />
        </div>
        <div>
          <h2>{installed ? 'Installed workspace' : 'Portable workspace'}</h2>
          <p>
            {installed
              ? 'SQLite is authoritative. The local service must be running.'
              : 'IndexedDB is authoritative for this browser origin. Clearing site data removes the workspace.'}
          </p>
          <Pill>
            {installed
              ? 'Loopback service'
              : offlineReady
                ? 'Offline shell ready'
                : 'Offline shell not prepared'}
          </Pill>
          <p>
            {s.cases.length} cases retained until you delete them. Session
            drafts are local to this tab.
          </p>
        </div>
      </section>
      <section className="settingsrow">
        <div className="featureicon">
          <Monitor />
        </div>
        <div>
          <h2>Firebase AI Logic</h2>
          <Pill>
            {configured
              ? 'Configured · per-case consent'
              : 'Unconfigured · manual mode'}
          </Pill>
          <p>
            Device inference runs in an active supported Chrome tab. The relay
            requires a separate preview and confirmation for eligible cloud
            requests.
          </p>
          <button className="textlink" onClick={() => open('guide')}>
            Open installation guide
          </button>
        </div>
      </section>
      <section className="settingsrow">
        <div className="featureicon">
          <LockKeyhole />
        </div>
        <div>
          <h2>Data controls</h2>
          <p>
            Only selected curated fields can be exported in a review packet.
            Deleting a case removes its retained evidence, decisions and sample
            outcome in this profile.
          </p>
          <div className="actions">
            <button
              className="button"
              disabled={!c}
              onClick={() => open('handoff')}
            >
              Open review handoff
            </button>
            <button
              className="button"
              disabled={!c}
              onClick={() => open('delete')}
            >
              <Trash2 size={14} />
              Delete {c?.id ?? 'case'}
            </button>
            <button className="button" onClick={() => open('reset')}>
              Reset workspace
            </button>
          </div>
        </div>
      </section>
    </>
  )
}
