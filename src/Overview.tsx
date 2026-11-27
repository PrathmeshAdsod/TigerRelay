import { useState } from 'react'
import {
  Activity,
  ArrowDownUp,
  ArrowRight,
  ArrowUpRight,
  ChartColumn,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  FileStack,
  Folders,
  LockKeyhole,
  ScanLine,
} from 'lucide-react'
import type { Case, Workspace } from './domain.ts'
import { stage, isPracticeCase } from './domain.ts'
import { hostingId } from './hosting-evidence.ts'
import { scenarios } from './stories.ts'

function Meter({ part, total }: { part: number; total: number }) {
  const active = total ? Math.round((part / total) * 12) : 0
  return (
    <div className="meter" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <i key={i} className={i < active ? 'filled' : ''} />
      ))}
    </div>
  )
}

function CaseChart({ cases }: { cases: Case[] }) {
  const [page, setPage] = useState(0)
  const sorted = [...cases].sort((a, b) => a.id.localeCompare(b.id))
  const pages = Math.max(1, Math.ceil(sorted.length / 6))
  const currentPage = Math.min(page, pages - 1)
  const visible = sorted.slice(currentPage * 6, currentPage * 6 + 6)
  const highest = Math.max(2, ...sorted.map((c) => c.records.length))
  const step = Math.ceil(highest / 4)
  const top = Math.ceil(highest / step) * step
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => top - i * step)
  return (
    <section className="chart-card">
      <div className="panel-title">
        <span className="tile-icon">
          <ChartColumn size={19} />
        </span>
        <h2>Evidence by case</h2>
      </div>
      <div className="chart-legend">
        <span>
          <i />
          Relay eligible
        </span>
        <span>
          <i />
          Local only
        </span>
      </div>
      {sorted.length === 1 ? (
        <div className="single-case-evidence">
          <a
            className="single-case-link"
            href={'#/investigate/' + sorted[0].id}
          >
            <span>{sorted[0].id}</span>
            <strong>{sorted[0].title}</strong>
            <ArrowUpRight size={16} />
          </a>
          <div className="composition" aria-hidden="true">
            {sorted[0].records.map((r) => (
              <i
                key={r.id}
                className={r.classification === 'Local only' ? 'local' : ''}
              />
            ))}
          </div>
          {sorted[0].records.slice(0, 3).map((r) => (
            <div className="source-line" key={r.id}>
              <span>{r.source}</span>
              <strong>
                {r.classification === 'Local only'
                  ? 'Local only'
                  : 'Relay eligible'}
              </strong>
            </div>
          ))}
          <a className="textlink" href="#/evidence">
            View all {sorted[0].records.length} records{' '}
            <ArrowUpRight size={14} />
          </a>
        </div>
      ) : visible.length ? (
        <>
          <div className="plot">
            <div className="plot-grid" aria-hidden="true">
              {ticks.map((tick) => (
                <div key={tick}>
                  <span>{tick}</span>
                  <i />
                </div>
              ))}
            </div>
            <div className="plot-columns">
              {visible.map((c) => {
                const local = c.records.filter(
                  (r) => r.classification === 'Local only',
                ).length
                const eligible = c.records.length - local
                const label =
                  c.id +
                  ' · ' +
                  c.title +
                  ' · ' +
                  eligible +
                  ' relay eligible, ' +
                  local +
                  ' local only'
                return (
                  <a
                    key={c.id}
                    className="plot-column"
                    href={'#/investigate/' + c.id}
                    aria-label={label}
                  >
                    <span className="bar-track">
                      <span
                        className="chart-bar"
                        style={{ height: (100 * c.records.length) / top + '%' }}
                      >
                        {eligible > 0 && (
                          <i
                            className="eligible-bar"
                            style={{ flex: eligible }}
                          />
                        )}
                        {local > 0 && (
                          <i className="local-bar" style={{ flex: local }} />
                        )}
                      </span>
                    </span>
                    <span className="bar-label">{c.id}</span>
                    <span className="bar-detail" aria-hidden="true">
                      {eligible} relay eligible
                      <br />
                      {local} local only
                    </span>
                  </a>
                )
              })}
            </div>
          </div>
          <div className="chart-footer">
            <span>
              {sorted.length} {sorted.length === 1 ? 'case' : 'cases'} in
              workspace
            </span>
            {pages > 1 ? (
              <div className="chart-pager">
                <button
                  aria-label="Previous six cases"
                  disabled={currentPage === 0}
                  onClick={() => setPage(currentPage - 1)}
                >
                  <ChevronLeft size={16} />
                </button>
                <span>
                  {currentPage + 1} / {pages}
                </span>
                <button
                  aria-label="Next six cases"
                  disabled={currentPage + 1 === pages}
                  onClick={() => setPage(currentPage + 1)}
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            ) : (
              <a href="#/evidence">
                Evidence index <ArrowUpRight size={13} />
              </a>
            )}
          </div>
        </>
      ) : (
        <p className="chart-empty">
          Import an observation to chart its evidence.
        </p>
      )}
    </section>
  )
}

export default function Overview({
  workspace,
  openVenue,
  openFiles,
  openExample,
  newCase,
  openStory,
}: {
  workspace: Workspace
  openVenue: () => void
  openFiles: () => void
  openExample: () => void
  newCase: () => void
  openStory: (id: string) => void
}) {
  const [exampleIndex, setExampleIndex] = useState(0)
  const example = scenarios[exampleIndex]
  const cases = workspace.cases.filter(
    (c) => !isPracticeCase(c) && c.origin !== 'deployment',
  )
  const records = cases.flatMap((c) => c.records)
  const awaiting = cases.filter((c) => stage(c) === 'Needs review')
  const local = records.filter((r) => r.classification === 'Local only').length
  const featured = [...cases].sort((a, b) =>
    b.lastChanged.localeCompare(a.lastChanged),
  )[0]
  const queue = [...cases]
    .sort(
      (a, b) =>
        Number(stage(b) === 'Needs review') -
          Number(stage(a) === 'Needs review') ||
        b.lastChanged.localeCompare(a.lastChanged) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, 3)
  return (
    <div className="overview">
      <header className="overview-heading">
        <h1>
          Delivery{' '}
          <span className="title-signal" aria-hidden="true">
            <Activity />
          </span>
          <br />
          workspace
        </h1>
        <p>
          Follow a change from the original decision to the last document your
          team delivers.
        </p>
      </header>
      <section className="handoff-hero">
        <div>
          <span className="access-eyebrow">
            <ArrowDownUp size={16} /> Change coordination
          </span>
          <h2>
            A decision changed.
            <br />
            Who needs to act?
          </h2>
          <p>
            Trace a new instruction across invitations, crew notes and supplier
            briefs. Assign corrections and check the words each audience will
            actually receive.
          </p>
          <div className="actions">
            <a className="button primary" href="#/changes">
              Open change rooms <ArrowRight size={16} />
            </a>
            <a className="button" href="#/proofs">
              Open handoff desk
            </a>
          </div>
        </div>
        <div className="handoff-preview">
          <small>Practice room · Event operations</small>
          <strong>Check-in moved to River Room</strong>
          <div>
            <span>Attendee invitation</span>
            <b>Needs correction</b>
          </div>
          <div>
            <span>Volunteer run sheet</span>
            <b>Uses new room</b>
          </div>
          <div>
            <span>Supplier unloading</span>
            <b>Stays at North Hall</b>
          </div>
          <button className="venue-link" onClick={openVenue}>
            Try the venue change <ArrowRight size={15} />
          </button>
        </div>
      </section>
      <section className="access-front secondary-review">
        <div>
          <span className="access-eyebrow">
            <LockKeyhole size={16} /> Private source review
          </span>
          <h2>Review other evidence</h2>
          <p>
            Bring a message, a receipt or a screenshot. Put the original words
            side by side and decide what to check next.
          </p>
          <div className="access-front-actions">
            <button className="button primary" onClick={newCase}>
              Start with my evidence <ArrowRight size={16} />
            </button>
          </div>
        </div>
        <div className="access-specimen">
          <small>Try a synthetic example</small>
          <div className="story-switch" aria-label="Choose an example">
            {scenarios.map((s, i) => (
              <button
                key={s.id}
                aria-pressed={exampleIndex === i}
                onClick={() => setExampleIndex(i)}
              >
                {s.audience}
              </button>
            ))}
          </div>
          <h3>{example.question}</h3>
          <div className="story-preview">
            {example.sources.map((s, i) => (
              <div key={s.name}>
                <span>{s.name}</span>
                <strong>
                  {
                    [
                      ['₹999', '₹1,499'],
                      ['4:00 PM', '5:30 PM'],
                      ['$48.00', '$40.00'],
                    ][exampleIndex][i]
                  }
                </strong>
              </div>
            ))}
          </div>
          <button
            className="story-launch"
            onClick={() => openStory(example.id)}
          >
            Open example <ArrowRight size={15} />
          </button>
        </div>
      </section>
      {cases.length ? (
        <>
          <div className="overview-metrics">
            <a className="metric-card cases-metric" href="#/watch">
              <div className="metric-title">
                <span className="tile-icon">
                  <Folders size={18} />
                </span>
                <h2>Case files</h2>
                <ArrowUpRight className="corner-arrow" size={16} />
              </div>
              <strong className="metric-number">
                {cases.length.toLocaleString()}
              </strong>
              <p>
                <i className="count-dot" />
                {awaiting.length} awaiting review
              </p>
              <Meter part={awaiting.length} total={cases.length} />
            </a>
            <a className="metric-card records-metric" href="#/evidence">
              <div className="metric-title">
                <span className="tile-icon">
                  <FileStack size={18} />
                </span>
                <h2>Evidence records</h2>
                <ArrowUpRight className="corner-arrow" size={16} />
              </div>
              <strong className="metric-number">
                {records.length.toLocaleString()}
              </strong>
              <p>
                <LockKeyhole size={13} />
                {local} local only
              </p>
              <Meter part={local} total={records.length} />
            </a>
            <section className="focus-card">
              <img src="/brand/orbit.svg" alt="" className="orbit-art" />
              <div className="focus-content">
                <div className="focus-label">
                  <CircleDot size={14} />
                  Most recent case
                </div>
                <h2>{featured.title}</h2>
                <p>
                  {featured.records.length} linked records · {stage(featured)}
                </p>
                <a
                  className="spotlight-action"
                  href={'#/investigate/' + featured.id}
                >
                  Open case <ArrowUpRight size={16} />
                </a>
              </div>
            </section>
          </div>
          <div className="overview-lower">
            <CaseChart cases={cases} />
            <section className="queue-card">
              <div className="panel-title">
                <span className="tile-icon">
                  <ArrowDownUp size={18} />
                </span>
                <h2>Review queue</h2>
              </div>
              <div className="queue-list">
                {queue.map((c) => (
                  <a key={c.id} href={'#/investigate/' + c.id}>
                    <span className="queue-id">
                      {c.id} <span>·</span> {stage(c)}
                    </span>
                    <strong>{c.title}</strong>
                    <ArrowUpRight size={16} />
                  </a>
                ))}
                {!queue.length && <p>No cases in the queue.</p>}
              </div>
              <a className="queue-all" href="#/watch">
                <ScanLine size={15} />
                Open Watch
                <ArrowRight size={15} />
              </a>
            </section>
          </div>
        </>
      ) : (
        <section className="new-workspace">
          <span className="tile-icon">
            <Folders size={20} />
          </span>
          <div>
            <h2>Your cases</h2>
            <p>Your saved questions and sources will appear here.</p>
          </div>
          <button className="button" onClick={newCase}>
            Create a case <ArrowRight size={14} />
          </button>
        </section>
      )}
      <details className="specialist">
        <summary>Technical investigations</summary>
        <div className="expert-tools">
          <button className="button" onClick={openFiles}>
            Compare AWS files
          </button>
          <button className="button" onClick={openExample}>
            Open AWS example
          </button>
          <a className="button" href={'#/investigate/' + hostingId}>
            Inspect live case
          </a>
        </div>
      </details>
    </div>
  )
}
