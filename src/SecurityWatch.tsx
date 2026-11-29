import {
  ArrowRight,
  ArrowUpRight,
  FileInput,
  Fingerprint,
  LockKeyhole,
  Radio,
  ScanLine,
} from 'lucide-react'
import { currentCheck, isPracticeCase, manualFinding, stage } from './domain.ts'
import type { Case, Workspace } from './domain.ts'
import {
  advisoryId,
  exposureId,
  exposureLabel,
  exposureOutcome,
} from './exposure.ts'
import { hostingId, hostingOutcome } from './hosting-evidence.ts'
import { installed } from './store.ts'
import { supportsInventoryPicker } from './private-inventory.ts'
import { displayDate, displayTime } from './ui.tsx'
function priority(c: Case) {
  if (currentCheck(c)?.outcome === 'Verified') return 0
  if (c.exposure) {
    const outcome = exposureOutcome(c.exposure)
    if (outcome === 'Mismatch') return 4
    if (outcome !== 'Verified') return 2
    return stage(c) === 'Reviewed' ? 1 : 0
  }
  if (c.monitoredHosting && hostingOutcome(c.monitoredHosting) !== 'Verified')
    return 2
  if (c.origin === 'imported') return stage(c) === 'Reviewed' ? 0 : 3
  return 0
}
export default function SecurityWatch({
  workspace,
  read,
  connect,
  busy,
  openPrivateCase,
  openFiles,
  openExample,
}: {
  workspace: Workspace
  read: () => void
  connect: () => void
  busy: boolean
  openPrivateCase: () => void
  openFiles: () => void
  openExample: () => void
}) {
  const live = workspace.cases.find((c) => c.id === exposureId)
  const last = live?.exposure
  const cases = workspace.cases
    .filter((c) => !isPracticeCase(c))
    .sort(
      (a, b) =>
        priority(b) - priority(a) || b.lastChanged.localeCompare(a.lastChanged),
    )
  const focus = cases[0] && priority(cases[0]) > 0 ? cases[0] : undefined
  const finding = focus && manualFinding(focus)
  return (
    <div className="overview security-watch">
      <header className="overview-heading">
        <div className="watch-title">
          <span className="access-eyebrow">
            <Radio size={16} /> Security operations
          </span>
          <h1>Security watch</h1>
        </div>
        <div className="watch-intake">
          <p>
            Bring a security notice, access ticket or screenshot to investigate.
          </p>
          <button className="button primary" onClick={openPrivateCase}>
            <FileInput size={16} /> Start with my evidence
          </button>
        </div>
      </header>
      {focus && finding && (
        <section className="section active-investigation">
          <div className="sectionlabel">
            <span>
              <Fingerprint size={17} /> Needs attention
            </span>
            <small>
              {focus.question ? 'Private sources' : focus.id} · {stage(focus)}
            </small>
          </div>
          <h2>{focus.title}</h2>
          <p>
            {focus.question ? (
              finding.text
            ) : (
              <>
                <strong>{finding.title}.</strong> {finding.question}
              </>
            )}
          </p>
          <a className="button primary" href={'#/investigate/' + focus.id}>
            Continue investigation <ArrowRight size={15} />
          </a>
        </section>
      )}
      <section className="access-front">
        <div>
          <span className="access-eyebrow">
            <ScanLine size={16} /> Software advisory
          </span>
          <h2>Does this warning affect our PDF reader?</h2>
          <p>
            Two releases of React-PDF used the same dependency. Only one
            included the wrapper fix. Trace the public guidance to the reader
            that opens customer uploads.
          </p>
          <div className="access-front-actions">
            <button className="button primary" disabled={busy} onClick={read}>
              {busy ? 'Reading sources…' : 'Check PDF reader'}{' '}
              <ArrowRight size={16} />
            </button>
            {!installed && supportsInventoryPicker && (
              <button className="button" disabled={busy} onClick={connect}>
                Check my project’s lockfile
              </button>
            )}
            {last && (
              <a className="button" href={'#/investigate/' + exposureId}>
                Open investigation
              </a>
            )}
          </div>
        </div>
        <div className="access-specimen">
          <small>{advisoryId}</small>
          <div>
            <span>Source</span>
            <strong>Mozilla PDF.js</strong>
          </div>
          <div>
            <span>
              {installed ? 'Local lockfile' : 'This build’s inventory'}
            </span>
            <strong>
              {last?.inventory?.versions.join(', ') || 'Awaiting evidence'}
            </strong>
          </div>
          <div>
            <span>
              {last
                ? displayDate(last.at) + ' · ' + displayTime(last.at)
                : 'Last observation'}
            </span>
            <strong>
              {last ? exposureLabel[exposureOutcome(last)] : 'No reading yet'}
            </strong>
          </div>
        </div>
      </section>
      <div className="watch-columns">
        <section className="section">
          <div className="sectionlabel">
            <span>
              <Fingerprint size={17} /> Investigations
            </span>
            <a href="#/watch">Case queue ↗</a>
          </div>
          {cases.slice(0, 4).map((c) => (
            <a className="watch-case" key={c.id} href={'#/investigate/' + c.id}>
              <small>
                {c.question ? 'Private sources' : c.id} · {stage(c)}
              </small>
              <strong>
                {c.title}
                <ArrowUpRight size={15} />
              </strong>
              <span>
                {currentCheck(c)?.outcome ?? 'No current verification'} ·{' '}
                {c.records.length} evidence records
              </span>
            </a>
          ))}
          {!cases.length && (
            <p>
              Run a source check or import an authorized security observation to
              open a case.
            </p>
          )}
        </section>
        <section className="section">
          <div className="sectionlabel">
            <span>
              <LockKeyhole size={17} /> Access investigations
            </span>
          </div>
          <h2>Was this access approved?</h2>
          <p>
            Compare a recorded policy grant with the role, account and time its
            owner approved. Private notes can explain a change. The approval
            record establishes its scope.
          </p>
          <div className="actions">
            <button className="button" onClick={openFiles}>
              <FileInput size={15} /> Compare AWS files
            </button>
            <button className="textlink" onClick={openExample}>
              Open synthetic AWS case →
            </button>
          </div>
        </section>
      </div>
      <section className="sectionrow watch-foot">
        <div>
          <span>
            <Radio size={16} /> First-party deployment policy
          </span>
          <small>
            {installed
              ? 'Background collection every 15 minutes while the service runs.'
              : 'On-demand source checks in this browser.'}
          </small>
        </div>
        <a className="textlink" href={'#/investigate/' + hostingId}>
          Inspect live case <ArrowUpRight size={14} />
        </a>
      </section>
    </div>
  )
}
