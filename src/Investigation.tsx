import { useRef, useState } from 'react'
import { AccessComparison } from './AccessReview.tsx'
import { hostingUrl, measureHosting } from './hosting-evidence.ts'
import {
  Fingerprint,
  FileText,
  NotebookPen,
  GitBranch,
  LockKeyhole,
  ClipboardCheck,
  Plus,
  Share2,
  ShieldCheck,
  MessageCircleQuestion,
  CircleDot,
  Activity,
  Layers3,
  Clock3,
  PanelRightOpen,
  Radio,
  CornerDownRight,
} from 'lucide-react'
import {
  currentCheck,
  currentReview,
  kindName,
  manualFinding,
  ordered,
  stage,
  samples,
} from './domain.ts'
import type { Case, Action, Inference } from './domain.ts'
import { StoryBoard } from './StoryReview.tsx'
import { displayDate, displayTime, Pill } from './ui.tsx'
import { configured } from './config.ts'
import {
  advisoryUrl,
  advisoryId,
  exposureLabel,
  exposureOutcome,
  exposureContextInput,
  isExposureContext,
} from './exposure.ts'
import {
  publicReaderGuidance,
  savedPublicGuidance,
  wrapperAdvisoryUrl,
  wrapperReleases,
  wrapperManifestUrl,
  readWrapperManifests,
} from './reader-guidance.ts'
function PrivateWorkflowContext({
  c,
  analysis,
  link,
}: {
  c: Case
  analysis: Inference
  link: (id: string) => void
}) {
  const scoped = isExposureContext(analysis)
  const notes =
    scoped && analysis.result.category === 'consistent'
      ? c.records.filter(
          (r) =>
            analysis.result.evidenceIds.includes(r.id) &&
            [
              'operator_note',
              'correction',
              'review_note',
              'deployed_reader',
              'dependency_inventory',
            ].includes(r.kind),
        )
      : []
  return (
    <section className="section">
      <div className="eyebrow">
        SDK source {analysis.source} · v{analysis.revision}
        {analysis.revision !== c.revision ? ' · Stale' : ''}
      </div>
      <h3>
        {scoped
          ? 'Private workflow context'
          : 'Earlier interpretation · superseded'}
      </h3>
      {!scoped ? (
        <p>
          The current workflow uses a direct version comparison and a separate
          selection of private notes.
        </p>
      ) : notes.length ? (
        <>
          <p>Original records selected on this device</p>
          {notes.map((note) => (
            <div key={note.id}>
              <blockquote>{note.text}</blockquote>
              <button className="cite" onClick={() => link(note.id)}>
                {note.id}
              </button>
            </div>
          ))}
        </>
      ) : (
        <p>
          The device could not identify records that establish the reader path
          or workflow.
        </p>
      )}
    </section>
  )
}
export type Sheet =
  | 'new-story'
  | 'story-source'
  | 'access-import'
  | 'access-ticket'
  | 'guide'
  | 'review'
  | 'annotate'
  | 'relay'
  | 'handoff'
  | 'import'
  | 'delete'
  | 'reset'
  | null
export type DoAction = (a: Action) => Promise<boolean>
export default function Investigation({
  c,
  open,
  selected,
  setSelected,
  sourceOp,
  inspectExposure,
  saveAction,
  busy,
  reachable,
}: {
  c: Case
  open: (s: Sheet, pair?: string[]) => void
  selected: string
  setSelected: (v: string) => void
  sourceOp: (which: 'write-sample' | 'read-sample') => Promise<void>
  inspectExposure: (
    reviewId?: string | null,
    identifyBuild?: boolean,
  ) => Promise<void>
  saveAction: DoAction
  busy: boolean
  reachable: boolean
}) {
  const [tab, setTab] = useState('Case file')
  const [reading, setReading] = useState(false)
  const [releaseComparison, setReleaseComparison] = useState<
    (string | null)[] | null
  >(null)
  const [loadingComparison, setLoadingComparison] = useState(false)
  const readPending = useRef(false)
  async function capture(reviewId: string | null) {
    if (readPending.current) return
    readPending.current = true
    setReading(true)
    try {
      const result = await measureHosting()
      const saved = await saveAction({
        type: 'hosting-read',
        reading: result,
        reviewId,
      })
      if (saved && reviewId === null) setSelected(c.id + '-H' + c.revision)
    } finally {
      readPending.current = false
      setReading(false)
    }
  }
  const sorted = ordered(c.records),
    record = sorted.find((e) => e.id === selected) ?? sorted[0],
    finding = manualFinding(c),
    review = currentReview(c),
    check = currentCheck(c)
  const raw =
    c.origin === 'sample' ? samples.find((x) => x.case_id === c.id) : undefined
  const twin = raw?.pair_id
    ? samples.find(
        (x) => x.pair_id === raw.pair_id && x.case_id !== raw.case_id,
      )
    : undefined
  const index = sorted.findIndex((e) => e.id === record.id)
  const deployed = c.exposure?.deployment
  const releaseCase = c.exposure?.source === 'Release inventory'
  const publicSources = publicReaderGuidance().records
  const cloudReading = savedPublicGuidance(c)
  const deviceReading = c.analyses.findLast(
    (a) =>
      isExposureContext(a) &&
      a.revision === c.revision &&
      a.input === JSON.stringify(exposureContextInput(c)),
  )
  const link = (id: string) => {
    setSelected(id)
    document
      .getElementById('evidence-detail')
      ?.scrollIntoView({ block: 'nearest' })
  }
  return (
    <>
      <div className="kicker">
        <span className="dotgrid" />
        Investigation <b>/</b> <span className="mono">{c.id}</span>
      </div>
      <div className="pageheading">
        <div>
          <h1>{c.title}</h1>
          <div className="metadata">
            <Pill tone={stage(c) === 'Checked' ? 'green' : 'sand'}>
              {stage(c)}
            </Pill>
            <span>
              {c.origin === 'advisory'
                ? 'Public advisory · private investigation'
                : c.origin === 'deployment'
                  ? 'Production configuration'
                  : c.origin === 'sample'
                    ? 'Synthetic case'
                    : c.origin === 'collector'
                      ? 'Connected sample'
                      : 'Private import'}
            </span>
            <span>{displayDate(c.records[0].time)}</span>
            <span>Evidence v{c.revision}</span>
          </div>
        </div>
        <button className="button primary" onClick={() => open('review')}>
          <ClipboardCheck size={16} />
          {review ? 'Revise decision' : 'Review case'}
        </button>
      </div>
      <div className="tabs" aria-label="Case views">
        {['Case file', 'Activity'].map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            className={tab === t ? 'active' : ''}
            onClick={() => setTab(t)}
          >
            {t === 'Case file' ? <Layers3 size={15} /> : <Activity size={15} />}{' '}
            {t}
            <small>
              {t === 'Case file' ? c.records.length : c.activity.length}
            </small>
          </button>
        ))}
      </div>
      {tab === 'Activity' ? (
        <section className="section">
          <h2>Case history</h2>
          <p className="muted">
            Observations, interpretations, decisions and reads in the order they
            were recorded.
          </p>
          <ol className="history">
            {[...c.activity].reverse().map((e, i) => (
              <li key={i}>
                <i />
                <div>
                  <strong>{e.text}</strong>
                  <small>
                    {displayDate(e.at)} · {displayTime(e.at)}
                  </small>
                </div>
              </li>
            ))}
          </ol>
          {c.reviews.length > 0 && (
            <>
              <h3>Decision history</h3>
              {[...c.reviews].reverse().map((r) => (
                <blockquote key={r.id}>
                  {r.rationale}
                  <cite>
                    {r.reviewer} · {r.decision} · v{r.revision}
                  </cite>
                </blockquote>
              ))}
            </>
          )}
        </section>
      ) : (
        <>
          {c.exposure && (
            <section className="access-compare">
              <div className="access-eyebrow">
                <ShieldCheck size={16} /> PDF.js security advisory
              </div>
              <h2>{exposureLabel[exposureOutcome(c.exposure)]}</h2>
              <p>
                {exposureOutcome(c.exposure) === 'Verified'
                  ? 'Every identified PDF.js version in the inventory falls outside the published affected range.'
                  : exposureOutcome(c.exposure) === 'Mismatch'
                    ? 'At least one inventoried PDF.js version falls inside the affected range. Ask the release owner which applications use this copy.'
                    : 'The available sources cannot establish whether the inventoried copy is affected.'}
              </p>
              <div className="access-grid">
                <div className="access-row">
                  <strong>Affected versions</strong>
                  <span>{c.exposure.advisory?.range ?? 'Unavailable'}</span>
                  <a
                    className="textlink"
                    href={advisoryUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Mozilla advisory ↗
                  </a>
                </div>
                <div className="access-row">
                  <strong>Observed versions</strong>
                  <span>
                    {c.exposure.inventory?.versions.join(', ') || 'Unknown'}
                  </span>
                  <span>{c.exposure.source}</span>
                </div>
              </div>
              {c.exposure.inventory?.wrappers?.length ? (
                <p>
                  React-PDF {c.exposure.inventory.wrappers.join(', ')} also
                  appears in this inventory. Confirm which integration serves
                  the affected workflow.{' '}
                  <a href={wrapperAdvisoryUrl} target="_blank" rel="noreferrer">
                    Read the wrapper advisory ↗
                  </a>
                </p>
              ) : null}
              <p>
                <small>
                  {advisoryId} · Last read {displayDate(c.exposure.at)} ·{' '}
                  {displayTime(c.exposure.at)}. Other components and installed
                  copies are outside this check.
                </small>
              </p>
              <div className="actions">
                <button
                  className="button"
                  disabled={busy}
                  onClick={() => inspectExposure()}
                >
                  Read sources again
                </button>
                <button className="textlink" onClick={() => open('annotate')}>
                  Add private business context →
                </button>
              </div>
            </section>
          )}
          {c.exposure && (
            <section className="section reader-investigation">
              <div className="sectionlabel">
                <span>
                  <GitBranch size={17} /> Reader investigation
                </span>
                <small>Evidence v{c.revision}</small>
              </div>
              <h2>Which fix applies to the reader handling uploads?</h2>
              <p>
                React-PDF kept the same PDF.js dependency in two releases, yet
                its maintainer patched the wrapper. Whether that fix applies
                depends on which reader the deployed app uses.
              </p>
              <details className="reader-history">
                <summary>Compare the two published releases</summary>
                <p>
                  Read the tagged manifests from the maintainer’s repository.
                  These are historical releases.
                </p>
                <button
                  className="button"
                  disabled={loadingComparison}
                  onClick={async () => {
                    setLoadingComparison(true)
                    try {
                      setReleaseComparison(await readWrapperManifests())
                    } finally {
                      setLoadingComparison(false)
                    }
                  }}
                >
                  {loadingComparison
                    ? 'Reading manifests…'
                    : 'Read release manifests'}
                </button>
                {releaseComparison && (
                  <div role="status">
                    {wrapperReleases.map((v, i) => (
                      <p key={v}>
                        <a
                          href={wrapperManifestUrl(v)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          React-PDF {v} ↗
                        </a>
                        {' · '}
                        {releaseComparison[i]
                          ? 'pdfjs-dist ' + releaseComparison[i]
                          : 'Source unavailable'}
                      </p>
                    ))}
                  </div>
                )}
              </details>
              <div className="reader-columns">
                <div>
                  <h3>What the maintainers say</h3>
                  {cloudReading ? (
                    <>
                      <small>Firebase reported {cloudReading.source}</small>
                      <p>{cloudReading.result.explanation}</p>
                      <strong>Question for the device</strong>
                      <p>{cloudReading.result.questions[0]}</p>
                    </>
                  ) : (
                    <p>
                      Compare the public notices to identify which deployment
                      evidence to look for.
                    </p>
                  )}
                  {publicSources.map((s) => (
                    <a
                      className="textlink"
                      key={s.id}
                      href={s.source}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {s.id === 'MOZILLA'
                        ? 'Mozilla advisory'
                        : 'React-PDF 7.7.3 release'}{' '}
                      ↗{' '}
                    </a>
                  ))}
                </div>
                <div>
                  <h3>
                    {releaseCase
                      ? 'What this deployment shows'
                      : 'What this project shows'}
                  </h3>
                  {!releaseCase ? (
                    <p>
                      {c.exposure.inventory?.wrappers?.length
                        ? 'The inventory identifies the wrapper versions above. Ask the release owner which path opens customer uploads.'
                        : 'A lockfile establishes package versions. Private workflow records can help identify who uses this reader.'}{' '}
                      The running deployment remains unverified.
                    </p>
                  ) : (
                    <>
                      {deployed?.status === 'matched' ? (
                        <>
                          <strong>
                            Direct PDF.js import · {deployed.manifest.version}
                          </strong>
                          <p>
                            The page names the recorded build entry and the
                            fetched reader matches its SHA-256 digest. The
                            React-PDF wrapper fix applies to a different
                            integration.
                          </p>
                          <details>
                            <summary>Inspect build evidence</summary>
                            <pre>
                              {JSON.stringify(deployed.manifest, null, 2)}
                            </pre>
                          </details>
                        </>
                      ) : (
                        <p>
                          {deployed?.status === 'different'
                            ? 'The published build record and the served app disagree.'
                            : deployed?.status === 'unavailable'
                              ? 'The deployed reader evidence is unavailable.'
                              : 'The inventory lists a dependency. The reader used by the running app is still unknown.'}
                        </p>
                      )}
                      <button
                        className="button"
                        disabled={busy}
                        onClick={() => inspectExposure(null, true)}
                      >
                        Identify deployed reader
                      </button>
                    </>
                  )}
                </div>
              </div>
              {deviceReading && (
                <PrivateWorkflowContext
                  c={c}
                  analysis={deviceReading}
                  link={link}
                />
              )}
              <div className="actions">
                <button
                  className="button primary"
                  onClick={() => open('relay')}
                >
                  Review with hybrid AI
                </button>
                <button className="textlink" onClick={() => open('annotate')}>
                  Add private workflow note
                </button>
              </div>
            </section>
          )}
          {c.question && (
            <StoryBoard
              key={c.id}
              c={c}
              open={open}
              link={link}
              act={saveAction}
              busy={busy}
            />
          )}
          {c.access && (
            <AccessComparison
              c={c}
              link={link}
              open={open}
              act={saveAction}
              busy={busy}
            />
          )}
          {c.origin === 'deployment' && (
            <section className="section hosting-source">
              <div className="sectionrow">
                <div>
                  <h2>Production source</h2>
                  <p>
                    Regional AI access depends on the visitor’s location. Check
                    whether Firebase prevents an intermediary from reusing one
                    visitor’s response for another.
                  </p>
                  <a
                    className="textlink"
                    href={hostingUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    View public endpoint
                  </a>
                </div>
                <button
                  className="button primary"
                  disabled={reading || busy}
                  onClick={() => capture(null)}
                >
                  <Radio size={15} />
                  {reading ? 'Reading Hosting…' : 'Capture live response'}
                </button>
              </div>
            </section>
          )}
          <section className="timelinebox">
            <div className="sectionlabel">
              <span>
                <GitBranch size={17} />
                Evidence sequence
              </span>
              <small>{sorted.length} linked records</small>
            </div>
            <div className="timeline" aria-label="Ordered evidence sequence">
              {sorted.map((e, i) => (
                <button
                  key={e.id}
                  className={'stop ' + (e.id === record.id ? 'selected' : '')}
                  aria-pressed={e.id === record.id}
                  onClick={() => setSelected(e.id)}
                  onKeyDown={(ev) => {
                    if (
                      [
                        'ArrowLeft',
                        'ArrowRight',
                        'ArrowDown',
                        'ArrowUp',
                      ].includes(ev.key)
                    ) {
                      ev.preventDefault()
                      const n =
                        (i +
                          (['ArrowRight', 'ArrowDown'].includes(ev.key)
                            ? 1
                            : -1) +
                          sorted.length) %
                        sorted.length
                      setSelected(sorted[n].id)
                      ;(
                        ev.currentTarget.parentElement?.children[
                          n
                        ] as HTMLElement
                      )?.focus()
                    }
                  }}
                >
                  <span className="stoprail">
                    <i />
                  </span>
                  <small>
                    {e.time ? displayTime(e.time) : 'Undated context'}
                  </small>
                  <strong>{kindName(e.kind)}</strong>
                  <span className="mono stopid">{e.id}</span>
                </button>
              ))}
            </div>
          </section>
          <div className="casegrid">
            <section className="evidencepane" id="evidence-detail">
              <div className="sectionlabel">
                <span>
                  <Fingerprint size={17} />
                  Source evidence
                </span>
                <small>
                  {index + 1} of {sorted.length}
                </small>
              </div>
              <div className="eyebrow recordtype">{record.id}</div>
              <h2>
                {record.kind === 'observation'
                  ? 'Recorded change'
                  : kindName(record.kind)}
              </h2>
              <blockquote>{record.text}</blockquote>
              <dl>
                <dt>Source</dt>
                <dd>{record.source}</dd>
                <dt>Evidence ID</dt>
                <dd className="mono">{record.id}</dd>
                <dt>Source time</dt>
                <dd>
                  {record.time
                    ? displayDate(record.time) +
                      ' · ' +
                      displayTime(record.time)
                    : 'Not provided'}
                </dd>
                <dt>Ingested</dt>
                <dd>
                  {displayDate(record.ingested)} ·{' '}
                  {displayTime(record.ingested)}
                </dd>
                <dt>Visibility</dt>
                <dd>
                  <span className="inline">
                    <LockKeyhole size={13} />
                    {record.classification}
                  </span>
                </dd>
              </dl>
              <button className="textlink" onClick={() => open('annotate')}>
                <Plus size={14} />
                Add private annotation
              </button>
            </section>
            <section className="findingpane">
              <div className="sectionlabel">
                <span>
                  <CircleDot size={17} />
                  Finding
                </span>
                <Pill>{c.question ? 'Source notes' : 'Rule check'}</Pill>
              </div>
              <h2>{finding.title}</h2>
              <p>{finding.text}</p>
              <div className="citations">
                {finding.ids.map((id) => (
                  <button className="cite" key={id} onClick={() => link(id)}>
                    <FileText size={12} />
                    {id}
                  </button>
                ))}
              </div>
              <div className="question">
                <MessageCircleQuestion size={18} />
                <div>
                  <strong>Open question</strong>
                  <p>{finding.question}</p>
                </div>
              </div>
            </section>
          </div>
          {twin && raw && (
            <details className="comparison">
              <summary>
                Compare the same observation with different private context
              </summary>
              <p>
                These paired synthetic cases share a recorded change. The local
                notes differ.
              </p>
              <div className="pairgrid">
                {[raw, twin].map((x) => (
                  <div key={x.case_id}>
                    <small className="mono">
                      {x.case_id} · Operator notebook
                    </small>
                    {x.private_context.map((n) => (
                      <blockquote key={n.id}>{n.text}</blockquote>
                    ))}
                    <small>Observed: {x.observed_record.description}</small>
                  </div>
                ))}
              </div>
            </details>
          )}
          <section className="relaystrip">
            <div className="featureicon">
              <GitBranch size={22} />
            </div>
            <div>
              <h2>Intelligence relay</h2>
              <p>
                {configured
                  ? 'Read private context on this device. Preview exactly which records can be sent for a second opinion.'
                  : 'Manual mode · Firebase is unconfigured. Inspect the evidence boundary.'}
              </p>
            </div>
            <button className="button" onClick={() => open('relay')}>
              <PanelRightOpen size={15} />
              Inspect relay
            </button>
          </section>
          {c.analyses.map((a, i) =>
            c.exposure ? (
              a === deviceReading || a === cloudReading ? null : a.route ===
                'cloud' ? (
                <section key={i} className="section">
                  <small>
                    Historical public comparison · {a.source} · v{a.revision}
                  </small>
                  <p>{a.result.explanation}</p>
                </section>
              ) : (
                <PrivateWorkflowContext
                  key={i}
                  c={c}
                  analysis={a}
                  link={link}
                />
              )
            ) : (
              <section className="section" key={i}>
                <div className="eyebrow">
                  {a.route} interpretation · SDK source {a.source} · v
                  {a.revision}
                  {a.revision !== c.revision ? ' · Stale' : ''}
                </div>
                <h3>{a.result.category.replaceAll('_', ' ')}</h3>
                <p>{a.result.explanation}</p>
                <div className="citations">
                  {a.result.evidenceIds.map((id) => (
                    <button key={id} className="cite" onClick={() => link(id)}>
                      {id}
                    </button>
                  ))}
                </div>
                {a.result.questions.map((q) => (
                  <p key={q}>{q}</p>
                ))}
                <details>
                  <summary>Inspect analysis input</summary>
                  <pre tabIndex={0}>
                    {JSON.stringify(JSON.parse(a.input), null, 2)}
                  </pre>
                </details>
              </section>
            ),
          )}
          <section className="section decision">
            <div className="sectionlabel">
              <span>
                <ShieldCheck size={18} />
                Decision &amp; verification
              </span>
              <Pill
                tone={
                  reachable && check?.outcome === 'Verified'
                    ? 'green'
                    : 'neutral'
                }
              >
                {reachable ? (check?.outcome ?? 'Not checked') : 'Unavailable'}
              </Pill>
            </div>
            {review ? (
              <>
                <h3>
                  {review.decision === 'Request evidence'
                    ? 'More evidence requested'
                    : 'Human review recorded'}
                </h3>
                <p>{review.rationale}</p>
                <small>
                  {review.reviewer} · v{review.revision} ·{' '}
                  {displayTime(review.at)}
                </small>
                {review.decision === 'Record review' && c.exposure && (
                  <div className="verifybox">
                    <p>
                      {releaseCase
                        ? 'Verification needs a matching deployed reader, a complete inventory and a fresh advisory. Identify the deployed reader first to supply its evidence. A source change reopens the decision.'
                        : 'Read both sources again to verify that every identified copy in this inventory is outside the advisory range. A changed source reopens review.'}
                    </p>
                    <button
                      className="button primary"
                      disabled={busy}
                      onClick={() => inspectExposure(review.id)}
                    >
                      Verify against fresh sources
                    </button>
                    {check && (
                      <p role="status">
                        {check.outcome} · {check.reference} ·{' '}
                        {displayDate(check.at)} · {displayTime(check.at)}
                      </p>
                    )}
                  </div>
                )}
                {review.decision === 'Record review' &&
                  c.origin === 'deployment' && (
                    <div className="verifybox">
                      <p>
                        Read the production endpoint again. Verified means the
                        JSON response carries both private and no-store at the
                        time of this read.
                      </p>
                      <button
                        className="button"
                        disabled={busy || reading}
                        onClick={() => capture(review.id)}
                      >
                        <Radio size={15} />
                        Check live policy
                      </button>
                      {check && (
                        <p role="status">
                          <strong>{check.outcome}</strong> ·{' '}
                          {displayTime(check.at)}
                          <br />
                          {check.reference}
                        </p>
                      )}
                    </div>
                  )}
                {review.decision === 'Record review' &&
                  (c.origin === 'sample' || c.origin === 'collector') && (
                    <div className="verifybox">
                      <p>
                        Check whether the synthetic register contains this exact
                        case revision and decision.
                      </p>
                      <div className="actions">
                        <button
                          className="button"
                          disabled={
                            busy || !reachable || c.health === 'unavailable'
                          }
                          onClick={() => sourceOp('write-sample')}
                        >
                          <NotebookPen size={15} />
                          Update sample register
                        </button>
                        <button
                          className="button"
                          disabled={busy || !reachable}
                          onClick={() => sourceOp('read-sample')}
                        >
                          <Radio size={15} />
                          Read register now
                        </button>
                      </div>
                      {check && (
                        <p role="status">
                          Last stored read: <strong>{check.outcome}</strong> ·{' '}
                          {check.reference} · {displayTime(check.at)}
                        </p>
                      )}
                    </div>
                  )}
              </>
            ) : (
              <div className="sectionrow">
                <p>
                  Record your rationale and decide whether this case needs more
                  evidence.
                </p>
                <button className="textlink" onClick={() => open('review')}>
                  Review case <CornerDownRight size={14} />
                </button>
              </div>
            )}
          </section>
          <div className="casefoot">
            <span>
              <Clock3 size={14} />
              Last activity{' '}
              {displayTime(c.activity.at(-1)?.at ?? c.lastChanged)}
            </span>
            <button className="textlink" onClick={() => open('handoff')}>
              <Share2 size={14} />
              Review handoff
            </button>
          </div>
        </>
      )}
    </>
  )
}
