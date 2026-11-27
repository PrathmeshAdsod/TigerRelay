import { useState, useEffect, useRef } from 'react'
import {
  LockKeyhole,
  Cloud,
  Download,
  FileInput,
  Check,
  Monitor,
  FileText,
} from 'lucide-react'
import {
  eligibleIds,
  packetFor,
  validatePacket,
  parseResponse,
  importedAlert,
  manualFinding,
} from './domain.ts'
import type { Case, Decision, Packet } from './domain.ts'
import type { DoAction } from './Investigation.tsx'
import { configured, cloudModel } from './config.ts'
import {
  previewCloud,
  previewGuidance,
  runGuidance,
  runCloud,
  runLocal,
  providerError,
  privateInput,
} from './relay.ts'
import { readFile, download, readWorkspace } from './store.ts'
import { Pill } from './ui.tsx'
import { compareAccess } from './access-review.ts'
import { exposureContextInput } from './exposure.ts'
import {
  hasPublicReaderGuidance,
  publicReaderGuidance,
} from './reader-guidance.ts'
import { storyRequest, storySources } from './stories.ts'

function useDraft(key: string) {
  const [draft, set] = useState(() => {
    try {
      return sessionStorage.getItem(key) ?? ''
    } catch {
      return ''
    }
  })
  function update(v: string) {
    set(v)
    try {
      if (v) sessionStorage.setItem(key, v)
      else sessionStorage.removeItem(key)
    } catch {
      /* drafting still works in memory */
    }
  }
  return [draft, update] as const
}
export function ReviewForm({
  c,
  act,
  done,
  pair,
}: {
  c: Case
  act: DoAction
  done: () => void
  pair?: string[]
}) {
  const [reviewer, setReviewer] = useState('Local operator'),
    [decision, setDecision] = useState<Decision>('Request evidence')
  const [rationale, setText] = useDraft(
    'tigerrelay:decision:' + c.id + ':' + c.revision,
  )
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (await act({ type: 'review', reviewer, rationale, decision })) {
          setText('')
          done()
        }
      }}
    >
      <div className="context">
        <FileText size={17} />
        {c.id} · {c.title} · Evidence v{c.revision}
      </div>
      <div className="question">
        <div>
          <strong>Outstanding evidence</strong>
          <p>{manualFinding(c).question}</p>
        </div>
      </div>
      <label>
        Decision
        <select
          value={decision}
          onChange={(e) => setDecision(e.target.value as Decision)}
        >
          <option>Request evidence</option>
          <option>Record review</option>
        </select>
      </label>
      <label>
        Reviewer label
        <input
          value={reviewer}
          onChange={(e) => setReviewer(e.target.value)}
          required
          maxLength={120}
        />
      </label>
      <label>
        Rationale
        <textarea
          autoFocus
          placeholder="Which record supports your decision? What is still unknown?"
          value={rationale}
          onChange={(e) => setText(e.target.value)}
          required
          maxLength={1600}
        />
      </label>
      {c.question && decision === 'Request evidence' && (
        <button
          className="textlink"
          type="button"
          onClick={() => {
            const sources = storySources(c)
            const left = sources.find((r) => r.id === pair?.[0]) ?? sources[0]
            const right =
              sources.find((r) => r.id === pair?.[1]) ??
              sources.findLast((r) => r.id !== left.id)
            setText(storyRequest(c, left, right))
          }}
        >
          Draft a question from these sources
        </button>
      )}
      {c.access && decision === 'Request evidence' && (
        <button
          className="textlink"
          type="button"
          onClick={() => {
            const e = c.access!
            const local = c.analyses.findLast(
              (a) => a.route === 'local' && a.revision === c.revision,
            )
            const detail = compareAccess(e)
            const display = (value: string) =>
              value.length > 160
                ? value.slice(0, 75) + '…' + value.slice(-75)
                : value
            const fields = detail.checks
              .filter((x) => x.expected && x.expected !== x.observed)
              .map(
                (x) =>
                  x.field +
                  ' recorded ' +
                  display(x.observed) +
                  ', ticket ' +
                  display(x.expected!) +
                  '.',
              )
              .join(' ')
            setText(
              (
                'Please provide the approval covering ' +
                e.event.role +
                ' in account ' +
                e.event.account +
                ' for ' +
                display(e.event.policy) +
                ' at ' +
                e.event.at +
                '. ' +
                (e.ticket ? 'Compared with ' + e.ticket.id + '. ' : '') +
                ' Sources: ' +
                manualFinding(c).ids.join(', ') +
                '. ' +
                fields +
                (local?.result.questions[0]
                  ? ' Open question from the device: ' +
                    local.result.questions[0]
                  : '')
              ).slice(0, 1600),
            )
          }}
        >
          Draft request from evidence
        </button>
      )}
      <p className="hint">
        {c.exposure
          ? 'Saving records the human decision. A separate read of the vendor advisory and component inventory checks the reviewed condition.'
          : c.origin === 'deployment'
            ? 'After recording a review, check the live hosting policy against the committed setting.'
            : c.origin === 'imported'
              ? 'This records a local decision about a read-only file.'
              : 'Saving records your decision. You can then update and independently read the synthetic register.'}
      </p>
      <button
        className="button primary"
        disabled={!rationale.trim() || !reviewer.trim()}
      >
        <Check size={16} />
        Save decision
      </button>
    </form>
  )
}
export function Annotation({
  c,
  act,
  done,
}: {
  c: Case
  act: DoAction
  done: () => void
}) {
  const [note, setNote] = useDraft('tigerrelay:note:' + c.id)
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (await act({ type: 'annotate', text: note })) {
          setNote('')
          done()
        }
      }}
    >
      <p>
        Append a private source note or correction. It opens a new evidence
        revision and preserves the original record and earlier reviews.
      </p>
      <label>
        Private annotation
        <textarea
          autoFocus
          required
          value={note}
          maxLength={1600}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      <button className="button primary" disabled={!note.trim()}>
        Save annotation
      </button>
    </form>
  )
}
function Selection({
  c,
  ids,
  set,
}: {
  c: Case
  ids: string[]
  set: (v: string[]) => void
}) {
  return (
    <fieldset>
      <legend>
        {c.origin === 'deployment'
          ? 'Permitted release evidence'
          : 'Permitted sample evidence'}
      </legend>
      {eligibleIds(c).map((id) => (
        <label className="checkbox" key={id}>
          <input
            type="checkbox"
            checked={ids.includes(id)}
            onChange={(e) =>
              set(e.target.checked ? [...ids, id] : ids.filter((i) => i !== id))
            }
          />
          <span>
            {id} <small>{c.records.find((r) => r.id === id)?.source}</small>
          </span>
        </label>
      ))}
    </fieldset>
  )
}
export function Relay({ c, act }: { c: Case; act: DoAction }) {
  const [ids, setIds] = useState(eligibleIds(c)),
    [consent, setConsent] = useState(''),
    [status, setStatus] = useState(''),
    [working, setWorking] = useState(false),
    [ready, setReady] = useState(false)
  const active = useRef(true)
  const cloudPreview = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    active.current = true
    if (configured) void import('./firebase-adapter.ts').catch(() => {})
    return () => {
      active.current = false
    }
  }, [])
  const vendorReview = hasPublicReaderGuidance(c)
  const preview = vendorReview
      ? previewGuidance()
      : ids.length
        ? previewCloud(c, ids)
        : null,
    key = preview ? JSON.stringify(preview) : ''
  const needsNote = Boolean(
    c.exposure && !exposureContextInput(c).records.length,
  )
  const handle = async (task: () => Promise<void>) => {
    setWorking(true)
    try {
      await task()
    } catch (e) {
      if (active.current) setStatus(providerError(e))
    } finally {
      if (active.current) setWorking(false)
    }
  }
  const run = (route: 'cloud' | 'local') =>
    handle(async () => {
      const adapter = await import('./firebase-adapter.ts')
      const fresh = (await readWorkspace()).cases.find((v) => v.id === c.id)
      if (!fresh || fresh.revision !== c.revision) {
        setConsent('')
        setStatus(
          'Evidence changed. Close the relay and inspect the latest revision.',
        )
        return
      }
      const input = JSON.stringify(
        route === 'cloud'
          ? vendorReview
            ? publicReaderGuidance()
            : packetFor(fresh, ids)
          : privateInput(fresh),
      )
      if (
        fresh.analyses.some(
          (a) =>
            a.route === route &&
            (a.revision === fresh.revision ||
              (vendorReview && route === 'cloud' && a.source === 'in_cloud')) &&
            a.input === input,
        )
      ) {
        setStatus(
          'The case file already contains the result for this exact input.',
        )
        return
      }
      setStatus(
        route === 'local'
          ? 'Reading local evidence on this device…'
          : 'Waiting for the cloud response…',
      )
      const cloudSend = async (req: Parameters<typeof adapter.generate>[1]) => {
        if (!navigator.onLine) throw Error('Offline')
        await adapter.prepareCloudAccess()
        return adapter.generate('cloud', req)
      }
      const analysis =
        route === 'cloud'
          ? vendorReview
            ? await runGuidance(fresh, consent, cloudSend)
            : await runCloud(fresh, ids, consent, cloudSend)
          : await runLocal(fresh, (req) => adapter.generate('local', req))
      if (await act({ type: 'analysis', analysis }))
        setStatus('Validated interpretation saved to the case file.')
    })
  const localPanel = (
    <section className="formsection">
      <h3>
        <Monitor size={17} />
        On-device interpretation
      </h3>
      <p>
        {c.exposure
          ? needsNote
            ? 'Add a private note about where your team uses this PDF reader, then return here.'
            : 'Your device selects the original evidence that answers the reader question. Private workflow notes and the deployed build record stay on this device during inference.'
          : 'Selected case evidence, private notes and corrections are available only through the on-device route.'}
      </p>
      <div className="actions">
        <button
          className="button"
          disabled={!configured || working || ready || needsNote}
          onClick={() =>
            handle(async () => {
              setStatus('Preparing the Chrome device model…')
              const a = await import('./firebase-adapter.ts')
              await a.prepare((v) => {
                if (active.current) setStatus('Preparing model · ' + v + '%')
              })
              setReady(true)
              setStatus('Device model initialized.')
            })
          }
        >
          {ready ? 'Device model ready' : 'Prepare device model'}
        </button>
        <button
          className="button"
          disabled={!ready || working || needsNote}
          onClick={() => run('local')}
        >
          {c.exposure ? 'Select relevant context' : 'Interpret locally'}
        </button>
        {preview &&
          status.startsWith('On-device inference is unavailable.') && (
            <button
              className="button"
              onClick={() => {
                if (!cloudPreview.current) return
                cloudPreview.current.open = true
                cloudPreview.current.querySelector('summary')?.focus()
                cloudPreview.current.scrollIntoView({ block: 'nearest' })
              }}
            >
              Review cloud alternative
            </button>
          )}
      </div>
    </section>
  )
  const cloudPanel = (
    <section className="formsection">
      <h3>
        <Cloud size={17} />
        Cloud packet review
      </h3>
      {c.origin === 'sample' || vendorReview ? (
        <>
          <p>
            Destination: Firebase AI Logic · {cloudModel}. Only the selected
            source fields enter the request. Free-tier content may be used to
            improve Google products. Cloud review is for adults in regions
            eligible for unpaid Gemini access.
          </p>
          {vendorReview ? (
            <p>
              Compare Mozilla’s dependency advisory and the React-PDF
              maintainer’s wrapper fix. Only the two public source summaries
              below enter the cloud request.
            </p>
          ) : (
            <Selection
              c={c}
              ids={ids}
              set={(v) => {
                setIds(v)
                setConsent('')
              }}
            />
          )}
          <div className="excluded">
            <LockKeyhole size={14} />
            Excluded: private notes, reviewer labels, findings and imports.
          </div>
          {preview && (
            <div className="packetfields">
              {(vendorReview
                ? publicReaderGuidance().records
                : packetFor(c, ids).records
              ).map((row) => (
                <dl key={row.id}>
                  {Object.entries(row)
                    .filter(([k]) => !['id', 'kind'].includes(k))
                    .map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                </dl>
              ))}
            </div>
          )}
          {preview && (
            <details ref={cloudPreview}>
              <summary>Exact outgoing request body</summary>
              <pre tabIndex={0}>{JSON.stringify(preview, null, 2)}</pre>
            </details>
          )}
          <label className="checkbox">
            <input
              type="checkbox"
              disabled={!key || !configured || working}
              checked={!!key && consent === key}
              onChange={(e) => setConsent(e.target.checked ? key : '')}
            />
            <span>
              {vendorReview
                ? 'I approve sending this exact public guidance request.'
                : 'I approve this exact synthetic request.'}
            </span>
          </label>
          <button
            className="button primary"
            disabled={!configured || !key || consent !== key || working}
            onClick={() => run('cloud')}
          >
            {vendorReview
              ? 'Compare public guidance'
              : 'Continue with cloud review'}
          </button>
        </>
      ) : (
        <p>
          This case stays on this device. Its records are excluded from cloud
          review.
        </p>
      )}
    </section>
  )
  return (
    <>
      <div className="context">
        <LockKeyhole size={16} />
        {c.id} · Evidence v{c.revision} ·{' '}
        {configured ? 'Firebase configured' : 'Manual mode'}
      </div>
      {vendorReview ? cloudPanel : localPanel}
      {vendorReview ? localPanel : cloudPanel}
      {!configured && (
        <p className="hint">
          Live inference needs a configured Firebase Spark project and App
          Check. Manual review is available now.
        </p>
      )}
      <p role="status" className="feedback">
        {status}
      </p>
    </>
  )
}
type ResponseFile = ReturnType<typeof parseResponse>
export function Handoff({
  c,
  act,
  done,
}: {
  c: Case
  act: DoAction
  done: () => void
}) {
  const [ids, setIds] = useState(eligibleIds(c)),
    [packet, setPacket] = useState<Packet | null>(null),
    [response, setResponse] = useState<ResponseFile | null>(null),
    [error, setError] = useState(''),
    [name, setName] = useState(''),
    [note, setNote] = useState('')
  const outgoing = ids.length ? packetFor(c, ids) : null
  return (
    <>
      <p>
        Exchange eligible evidence by file. Reviewer labels are self-reported.
        You decide whether to append a response.
      </p>
      {outgoing || c.origin === 'sample' ? (
        <section className="formsection">
          <h3>Prepare a packet</h3>
          <Selection c={c} ids={ids} set={setIds} />
          {outgoing && (
            <details>
              <summary>Preview export</summary>
              <pre tabIndex={0}>{JSON.stringify(outgoing, null, 2)}</pre>
            </details>
          )}
          <button
            className="button"
            disabled={!outgoing}
            onClick={async () => {
              if (outgoing && (await act({ type: 'export', selected: ids })))
                download(c.id + '-packet.json', outgoing)
            }}
          >
            <Download size={16} />
            Export selected packet
          </button>
        </section>
      ) : (
        <p className="hint">
          This case contains private evidence and cannot be exported as a review
          packet.
        </p>
      )}
      <section className="formsection">
        <h3>Open a packet or response</h3>
        <label>
          Review file
          <input
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              setError('')
              setPacket(null)
              setResponse(null)
              if (!file) return
              try {
                const data = await readFile(file)
                if ((data as { kind?: string })?.kind === 'review-response')
                  setResponse(parseResponse(data))
                else setPacket(validatePacket(data))
              } catch {
                setError(
                  'Invalid review file. Use an original TigerRelay packet or a bounded response.',
                )
              }
            }}
          />
        </label>
        {packet && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              download(
                packet.caseId + '-response.json',
                parseResponse({
                  version: 1,
                  kind: 'review-response',
                  packet,
                  reviewer: name,
                  note,
                }),
              )
              setError('Response file prepared. Return it to the case owner.')
            }}
          >
            <pre tabIndex={0}>{JSON.stringify(packet, null, 2)}</pre>
            <label>
              Your reviewer label
              <input
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label>
              Response note
              <textarea
                required
                maxLength={1600}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <button className="button">
              <Download size={16} />
              Export response
            </button>
          </form>
        )}
        {response && (
          <>
            <blockquote>
              {response.note}
              <cite>
                {response.reviewer} · unverified reviewer label ·{' '}
                {response.packet.caseId} v{response.packet.revision}
              </cite>
            </blockquote>
            <p className="hint">
              Acceptance adds a private record and opens a new evidence
              revision.
            </p>
            <button
              className="button"
              onClick={async () => {
                if (await act({ type: 'accept', response })) done()
              }}
            >
              Accept response into case
            </button>
          </>
        )}
      </section>
      <p role="status">{error}</p>
    </>
  )
}
export function ImportForm({ act, done }: { act: DoAction; done: () => void }) {
  const [alert, setAlert] = useState<ReturnType<
      typeof importedAlert.parse
    > | null>(null),
    [error, setError] = useState('')
  return (
    <>
      <p>
        Choose an authorized observation export. All fields stay private in the
        current workspace. Maximum 64 KB per file.
      </p>
      <a className="textlink" href="/sample-import.json" download>
        Download example format <Download size={14} />
      </a>
      <label>
        Observation JSON
        <input
          type="file"
          accept=".json,application/json"
          onChange={async (e) => {
            setAlert(null)
            setError('')
            const file = e.target.files?.[0]
            if (!file) return
            try {
              setAlert(importedAlert.parse(await readFile(file)))
            } catch {
              setError(
                'File rejected. Match the version 1 example, UTC timestamp, size limit and fields.',
              )
            }
          }}
        />
      </label>
      {alert && (
        <>
          <h3>{alert.title}</h3>
          <blockquote>
            {alert.description}
            <cite>
              {alert.source} · {alert.observedAt}
            </cite>
          </blockquote>
          <Pill>Local only</Pill>
        </>
      )}
      <p role="status">{error}</p>
      <button
        className="button primary"
        disabled={!alert}
        onClick={async () => {
          if (alert && (await act({ type: 'import', alert }))) {
            done()
            location.hash = '/investigate/IMP-' + alert.recordId
          }
        }}
      >
        <FileInput size={15} />
        Import observation
      </button>
    </>
  )
}
