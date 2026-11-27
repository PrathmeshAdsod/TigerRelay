import { useRef, useState } from 'react'
import {
  ArrowRight,
  Check,
  FileCheck2,
  FileSearch,
  GitCompareArrows,
  LockKeyhole,
  ShieldQuestion,
} from 'lucide-react'
import {
  accessCaseId,
  cloudTrailEvents,
  compareAccess,
  demoAccess,
  followupTicket,
  ticket,
} from './access-review.ts'
import type { AccessEvidence } from './access-review.ts'
import type { Case } from './domain.ts'
import type { DoAction, Sheet } from './Investigation.tsx'
import { download } from './store.ts'

export function AccessComparison({
  c,
  link,
  open,
  act,
  busy,
}: {
  c: Case
  link: (id: string) => void
  open: (sheet: Sheet) => void
  act: DoAction
  busy: boolean
}) {
  const [onlyDifferences, setOnly] = useState(false)
  const [view, setView] = useState<'local' | 'cloud'>('local')
  const data = c.access!
  const result = compareAccess(data)
  const time = new Date(data.event.at).toISOString()
  const t = data.ticket
  const rows = [
    ...result.checks.map((x) => ({ ...x, ok: x.observed === x.expected })),
    {
      field: 'Event time (UTC)',
      observed: time,
      expected: t ? t.approvedAt + ' → ' + t.expiresAt : undefined,
      ok:
        !!t &&
        Date.parse(time) >= Date.parse(t.approvedAt) &&
        Date.parse(time) < Date.parse(t.expiresAt),
    },
  ]
  const visible = onlyDifferences ? rows.filter((x) => !x.ok) : rows
  const approved = c.records.findLast((r) => r.kind === 'approval_ticket')
  return (
    <section className="access-compare" aria-label="Approval comparison">
      <div className="access-verdict">
        <div>
          <span className="access-eyebrow">
            <GitCompareArrows size={16} /> Approval comparison
          </span>
          <h2>
            {view === 'local'
              ? result.title
              : 'Approval unknown from this packet'}
          </h2>
          <p>
            {view === 'local'
              ? result.detail
              : 'The observed grant is the only record eligible for this cloud review.'}
          </p>
        </div>
        {view === 'local' && (
          <label>
            <input
              type="checkbox"
              checked={onlyDifferences}
              onChange={(e) => setOnly(e.target.checked)}
            />{' '}
            Differences only
          </label>
        )}
      </div>
      {c.origin === 'sample' && (
        <div className="access-views" aria-label="Evidence perspective">
          <button
            aria-pressed={view === 'local'}
            onClick={() => setView('local')}
          >
            Full local case
          </button>
          <button
            aria-pressed={view === 'cloud'}
            onClick={() => setView('cloud')}
          >
            Cloud-visible evidence
          </button>
        </div>
      )}
      {view === 'cloud' ? (
        <div className="access-blind">
          <span className="access-eyebrow">
            Curated synthetic packet · preview
          </span>
          <h3>Can this record establish approval?</h3>
          <p>
            The packet contains the role, policy and time of the attachment. The
            ticket and maintenance note are withheld. The cloud has no approval
            to compare.
          </p>
          <button className="cite" onClick={() => link(c.records[0].id)}>
            {c.records[0].id}
          </button>{' '}
          <button className="textlink" onClick={() => setView('local')}>
            Reveal the private ticket →
          </button>
        </div>
      ) : (
        <div className="access-grid">
          <div className="access-col-head">
            <span>Source fields</span>
            <button onClick={() => link(c.records[0].id)}>
              <FileSearch size={16} /> CloudTrail event
            </button>
            {approved ? (
              <button onClick={() => link(approved.id)}>
                <FileCheck2 size={16} />
                {t?.id}
              </button>
            ) : (
              <span>No ticket supplied</span>
            )}
          </div>
          {visible.map((row) => (
            <div
              className={'access-row ' + (!row.ok ? 'diff' : '')}
              key={row.field}
            >
              <strong>{row.field}</strong>
              <span>{row.observed}</span>
              <span>{row.expected ?? 'Missing'}</span>
            </div>
          ))}
          {onlyDifferences && !visible.length && (
            <p className="access-empty">The compared fields match.</p>
          )}
        </div>
      )}
      <div className="access-next">
        <span>
          {view === 'cloud'
            ? 'Approval evidence withheld'
            : t
              ? 'Supplied ticket · ' + t.status
              : 'Approval evidence missing'}
        </span>
        <div>
          <button className="button" onClick={() => open('relay')}>
            <LockKeyhole size={15} /> Inspect AI evidence
          </button>
          <button className="button primary" onClick={() => open('review')}>
            Prepare a decision <ArrowRight size={15} />
          </button>
        </div>
      </div>
      {c.origin === 'imported' ? (
        <button
          className="textlink access-follow"
          onClick={() => open('access-ticket')}
        >
          Compare a new ticket →
        </button>
      ) : c.reviews.some((r) => r.revision === c.revision) &&
        t?.id !== followupTicket.id ? (
        <button
          disabled={busy}
          className="textlink access-follow"
          onClick={async () => {
            if (await act({ type: 'receive-example-ticket' })) {
              setView('local')
              setOnly(false)
            }
          }}
        >
          Receive the follow-up ticket (synthetic) →
        </button>
      ) : null}
      <div
        className="access-lenses"
        aria-label="Evidence available to each model"
      >
        {(['local', 'cloud'] as const).map((route) => {
          const a = c.analyses.findLast(
            (v) => v.route === route && v.revision === c.revision,
          )
          const allowed =
            route === 'local'
              ? c.records
              : c.origin === 'sample'
                ? c.records.filter(
                    (r) => r.classification === 'Sample eligible',
                  )
                : []
          return (
            <section key={route}>
              <strong>
                {route === 'local' ? 'On this device' : 'Approved cloud view'}
              </strong>
              <p>
                {allowed.length
                  ? allowed.map((r) => r.source).join(' · ')
                  : 'Cloud review disabled for real records'}
              </p>
              {a ? (
                <>
                  <b>
                    {a.result.category.replaceAll('_', ' ')} · {a.source}
                  </b>
                  <p>{a.result.explanation}</p>
                  <div className="citations">
                    {a.result.evidenceIds.map((id) => (
                      <button
                        key={id}
                        className="cite"
                        onClick={() => link(id)}
                      >
                        {id}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                allowed.length > 0 && <small>Awaiting interpretation</small>
              )}
            </section>
          )
        })}
      </div>
    </section>
  )
}

export function AccessImport({
  save,
  done,
  event,
}: {
  save: DoAction
  done: (id: string) => void
  event?: AccessEvidence['event']
}) {
  const [events, setEvents] = useState<AccessEvidence['event'][]>(
      event ? [event] : [],
    ),
    [index, setIndex] = useState(0),
    [skipped, setSkipped] = useState(0)
  const [approval, setApproval] = useState<AccessEvidence['ticket']>(null),
    [errors, setErrors] = useState({ event: '', ticket: '' }),
    [reading, setReading] = useState({ event: false, ticket: false }),
    [saving, setSaving] = useState(false)
  const versions = useRef({ event: 0, ticket: 0 })
  const input = events[index]
    ? { event: events[index], ticket: approval }
    : null
  async function load(file: File | undefined, kind: 'event' | 'ticket') {
    const version = ++versions.current[kind]
    if (kind === 'event') {
      setEvents([])
      setIndex(0)
      setSkipped(0)
    } else setApproval(null)
    setErrors((e) => ({ ...e, [kind]: '' }))
    setReading((v) => ({ ...v, [kind]: !!file }))
    if (!file) return
    try {
      if (file.size > 2_000_000)
        throw Error('Choose a JSON export smaller than 2 MB.')
      const value: unknown = JSON.parse(await file.text())
      if (version !== versions.current[kind]) return
      if (kind === 'event') {
        const parsed = cloudTrailEvents(value)
        setEvents(parsed.events)
        setSkipped(parsed.skipped)
      } else {
        const parsed = ticket.safeParse(value)
        if (!parsed.success)
          throw Error(
            'Use the ticket template with valid account, role, policy, status and time window.',
          )
        setApproval(parsed.data)
      }
    } catch (e) {
      if (version === versions.current[kind])
        setErrors((v) => ({
          ...v,
          [kind]:
            e instanceof SyntaxError
              ? 'This file is not valid JSON.'
              : e instanceof Error && !('issues' in e)
                ? e.message
                : 'Use a CloudTrail JSON log with a Records array (up to 2,000 records).',
        }))
    } finally {
      if (version === versions.current[kind])
        setReading((v) => ({ ...v, [kind]: false }))
    }
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (!input || saving) return
        setSaving(true)
        try {
          if (await save({ type: 'import-access', evidence: input }))
            done(accessCaseId(input))
        } finally {
          setSaving(false)
        }
      }}
    >
      <p>
        Compare an IAM policy attachment with its change ticket. Only the
        selected event fields and ticket are saved locally.
      </p>
      {!event && (
        <label>
          CloudTrail log (.json)
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => void load(e.target.files?.[0], 'event')}
          />
        </label>
      )}
      {errors.event && <p role="alert">{errors.event}</p>}
      {events.length > 0 && (
        <>
          <label>
            Recorded attachment
            <select
              value={index}
              onChange={(e) => setIndex(Number(e.target.value))}
            >
              {events.map((v, i) => (
                <option key={v.eventId} value={i}>
                  {v.role} · {v.at} · {v.eventId.slice(0, 8)}
                </option>
              ))}
            </select>
          </label>
          <p className="hint">
            {events.length} unique supported{' '}
            {events.length === 1 ? 'event' : 'events'} · {skipped} unsupported
            or unsuccessful records skipped
          </p>
        </>
      )}
      <label>
        {event
          ? 'New approval ticket (.json)'
          : 'Approval ticket (.json, optional)'}
        <input
          type="file"
          accept=".json,application/json"
          onChange={(e) => void load(e.target.files?.[0], 'ticket')}
        />
      </label>
      <button
        className="textlink"
        type="button"
        onClick={() =>
          download('approval-ticket-template.json', demoAccess.ticket)
        }
      >
        Download ticket template
      </button>
      {errors.ticket && <p role="alert">{errors.ticket}</p>}
      {input && (
        <div className="question">
          <ShieldQuestion size={18} />
          <div>
            <strong>{compareAccess(input).title}</strong>
            <p>{compareAccess(input).detail}</p>
          </div>
        </div>
      )}
      <p className="hint">
        A ticket file is supplied evidence. Its author and approval are not
        authenticated. Importing a new ticket for an existing event appends a
        revision.
      </p>
      <button
        className="button primary"
        disabled={
          !input ||
          saving ||
          reading.event ||
          reading.ticket ||
          !!errors.ticket ||
          (!!event && !approval)
        }
      >
        <Check size={16} />
        Save private comparison
      </button>
    </form>
  )
}
