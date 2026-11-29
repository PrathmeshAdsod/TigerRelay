import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  FilePlus2,
  FileText,
  Layers2,
  LockKeyhole,
  Plus,
  ScanText,
} from 'lucide-react'
import type { Case, Evidence } from './domain.ts'
import type { DoAction, Sheet } from './Investigation.tsx'
import {
  compareSources,
  proofExample,
  storyFor,
  storySources,
} from './stories.ts'
import type { SourceInput } from './stories.ts'
import { acceptedFiles, readSource } from './read-source.ts'

function SourceEditor({
  n,
  source,
  change,
  onReading,
}: {
  n: number
  source: SourceInput
  change: (v: Partial<SourceInput>) => void
  onReading: (v: boolean) => void
}) {
  const [message, setMessage] = useState(''),
    [reading, setReading] = useState(false)
  const version = useRef(0)
  useEffect(
    () => () => {
      version.current++
    },
    [],
  )
  async function read(file: File) {
    const now = ++version.current
    const show = (v: string) => {
      if (now === version.current) setMessage(v)
    }
    setReading(true)
    onReading(true)
    show('Reading file on this device…')
    try {
      const result = await readSource(file, show)
      if (now === version.current) {
        change({
          text: result.text,
          ...(!source.name.trim() ? { name: file.name.slice(0, 100) } : {}),
        })
        show(result.scope)
      }
    } catch (e) {
      show(
        e instanceof Error
          ? e.message
          : 'Could not read this file. Paste the relevant text.',
      )
    } finally {
      if (now === version.current) {
        setReading(false)
        onReading(false)
      }
    }
  }
  return (
    <fieldset className="source-editor">
      <legend>
        <FileText size={15} /> Source {n}
      </legend>
      <label>
        Source name
        <input
          aria-label={'Source ' + n + ' name'}
          value={source.name}
          maxLength={100}
          required
          placeholder="e.g. Client email"
          disabled={reading}
          onChange={(e) => change({ name: e.target.value })}
        />
      </label>
      <label>
        Excerpt
        <textarea
          aria-label={'Source ' + n + ' excerpt'}
          value={source.text}
          maxLength={5500}
          required
          disabled={reading}
          placeholder="Paste the relevant words or paste a screenshot."
          onChange={(e) => change({ text: e.target.value })}
          onPaste={(e) => {
            const image = Array.from(e.clipboardData.files).find((f) =>
              f.type.startsWith('image/'),
            )
            if (image) {
              e.preventDefault()
              void read(image)
            }
          }}
        />
      </label>
      <label className="file-pick">
        <ScanText size={16} /> Read a file on this device
        <input
          aria-label={'Read source ' + n + ' file'}
          type="file"
          accept={acceptedFiles}
          disabled={reading}
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void read(f)
          }}
        />
      </label>
      {message && (
        <p className="hint" role="status">
          {message}
        </p>
      )}
    </fieldset>
  )
}
const blank = (): SourceInput => ({ name: '', text: '' })
function PinPassages({
  left,
  right,
  save,
}: {
  left: Evidence
  right: Evidence
  save: DoAction
}) {
  const [label, setLabel] = useState(''),
    [a, setA] = useState(left.text.slice(0, 240)),
    [b, setB] = useState(right.text.slice(0, 240)),
    [busy, setBusy] = useState(false)
  const details = useRef<HTMLDetailsElement>(null)
  const valid =
    label.trim() &&
    a.trim() &&
    b.trim() &&
    left.text.includes(a.trim()) &&
    right.text.includes(b.trim())
  return (
    <details ref={details} className="pin-form">
      <summary>Compare specific wording</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          if (!valid || busy) return
          setBusy(true)
          try {
            if (
              await save({
                type: 'pin-passages',
                label,
                passages: [
                  { id: left.id, quote: a },
                  { id: right.id, quote: b },
                ],
              })
            ) {
              setLabel('')
              if (details.current) details.current.open = false
            }
          } finally {
            setBusy(false)
          }
        }}
      >
        <label>
          Detail to track
          <input
            required
            maxLength={120}
            value={label}
            placeholder="e.g. Pickup entrance, approval wording, promised remedy"
            onChange={(e) => setLabel(e.target.value)}
          />
        </label>
        <p>
          Keep the exact words from each source that matter to this question.
        </p>
        <label>
          Passage from {left.source}
          <textarea
            required
            maxLength={240}
            value={a}
            onChange={(e) => setA(e.target.value)}
          />
        </label>
        <label>
          Passage from {right.source}
          <textarea
            required
            maxLength={240}
            value={b}
            onChange={(e) => setB(e.target.value)}
          />
        </label>
        {(!left.text.includes(a.trim()) || !right.text.includes(b.trim())) && (
          <p role="status">Each passage must appear verbatim in its source.</p>
        )}
        <button className="button" disabled={!valid || busy}>
          Pin both passages
        </button>
      </form>
    </details>
  )
}
export function StoryForm({
  save,
  done,
  existing,
}: {
  save: DoAction
  done: (id: string) => void
  existing?: Case
}) {
  const [question, setQuestion] = useState(''),
    [sources, setSources] = useState<SourceInput[]>([blank()]),
    [reading, setReading] = useState<Record<number, boolean>>({}),
    [busy, setBusy] = useState(false)
  const [id] = useState(() => crypto.randomUUID())
  const pending = Object.values(reading).some(Boolean)
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (pending || busy) return
        setBusy(true)
        try {
          const ok = await save(
            existing
              ? { type: 'add-source', source: sources[0] }
              : { type: 'create-story', id, question, sources },
          )
          if (ok) done(existing?.id ?? 'CASE-' + id)
        } finally {
          setBusy(false)
        }
      }}
    >
      {!existing && (
        <label>
          What do you need to find out?
          <input
            autoFocus
            value={question}
            maxLength={120}
            required
            placeholder="Which access level did the owner approve?"
            onChange={(e) => setQuestion(e.target.value)}
          />
        </label>
      )}
      <p className="hint">
        Paste a message or read a text file, PDF or screenshot. Review the words
        before saving. Only the excerpt and its source name are saved on this
        device.
      </p>
      {sources.map((s, i) => (
        <SourceEditor
          key={i}
          n={i + 1}
          source={s}
          change={(v) =>
            setSources((all) =>
              all.map((s, j) => (i === j ? { ...s, ...v } : s)),
            )
          }
          onReading={(v) => setReading((all) => ({ ...all, [i]: v }))}
        />
      ))}
      <div className="actions">
        {!existing && sources.length < 3 && (
          <button
            type="button"
            className="button"
            onClick={() => setSources((all) => [...all, blank()])}
          >
            <Plus size={15} /> Add another source
          </button>
        )}
        {!existing && sources.length > 1 && (
          <button
            type="button"
            className="textlink"
            disabled={pending}
            onClick={() => setSources((all) => all.slice(0, -1))}
          >
            Remove last source
          </button>
        )}
        <button className="button primary" disabled={pending || busy}>
          {existing ? 'Save source' : 'Open my case'} <ArrowRight size={15} />
        </button>
      </div>
    </form>
  )
}
export function StoryBoard({
  c,
  open,
  link,
  act,
  busy,
}: {
  c: Case
  open: (sheet: Sheet, pair?: string[]) => void
  link: (id: string) => void
  act: DoAction
  busy: boolean
}) {
  const sources = storySources(c),
    [leftId, setLeft] = useState(sources[0].id),
    [other, setOther] = useState('')
  const left = sources.find((r) => r.id === leftId) ?? sources[0]
  const right =
    sources.find((r) => r.id === other && r.id !== left.id) ??
    sources.findLast((r) => r.id !== left.id)
  const details = right ? compareSources(left, right) : []
  const example = storyFor(c.id)
  const latest = c.analyses.findLast(
    (a) => a.revision === c.revision && a.route === 'local',
  )
  const cloud = c.analyses.findLast(
    (a) => a.revision === c.revision && a.route === 'cloud',
  )
  return (
    <section className="story-board" aria-label="Source comparison">
      <div className="story-board-head">
        <div>
          <span className="access-eyebrow">
            <Layers2 size={16} /> Source comparison
          </span>
          <h2>
            {right
              ? 'What do the sources say?'
              : 'Start with the original words'}
          </h2>
        </div>
        <button className="button" onClick={() => open('story-source')}>
          <FilePlus2 size={16} /> Add evidence
        </button>
      </div>
      <div className="story-pair">
        {[left, right].map((record, i) =>
          record ? (
            <article key={i}>
              <div className="source-cap">
                <span>{i ? 'Compared with' : 'Reference'}</span>
                <span>
                  {record.classification === 'Sample eligible'
                    ? 'Shareable example'
                    : 'On this device'}
                </span>
              </div>
              {sources.length > 2 ? (
                <select
                  aria-label={i ? 'Comparison source' : 'Reference source'}
                  value={record.id}
                  onChange={(e) =>
                    i ? setOther(e.target.value) : setLeft(e.target.value)
                  }
                >
                  {sources
                    .filter((r) => !i || r.id !== left.id)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.source}
                      </option>
                    ))}
                </select>
              ) : (
                <h3>{record.source}</h3>
              )}
              <blockquote>{record.text}</blockquote>
              <button className="textlink" onClick={() => link(record.id)}>
                View source <ArrowRight size={13} />
              </button>
            </article>
          ) : (
            <article key={i} className="source-blank">
              <FilePlus2 />
              <h3>Have another account?</h3>
              <p>
                Add a reply, a receipt or a screenshot to compare with the first
                source.
              </p>
              <button className="button" onClick={() => open('story-source')}>
                Add a second source
              </button>
            </article>
          ),
        )}
      </div>
      {details.length > 0 && (
        <div className="story-details">
          <h3>Details to check</h3>
          <p>
            Values mentioned in each excerpt. Check whether they refer to the
            same thing.
          </p>
          {details.map((d) => (
            <div className="detail-line" key={d.label}>
              <strong>{d.label}</strong>
              <span>{d.left.join(' · ') || 'No mention'}</span>
              <span>{d.right.join(' · ') || 'No mention'}</span>
              <b className={d.state === 'Different values' ? 'delta' : ''}>
                {d.state}
              </b>
            </div>
          ))}
        </div>
      )}
      <div className="story-ai">
        <div>
          <strong>
            <LockKeyhole size={15} /> AI reading
          </strong>
          <p>
            {c.origin === 'sample'
              ? 'Your device can read both sources. The optional cloud review receives only the marked synthetic excerpt.'
              : 'A supported Chrome device can read the excerpts privately and suggest a question to ask.'}
          </p>
        </div>
        <button className="button" onClick={() => open('relay')}>
          Inspect AI evidence
        </button>
      </div>
      {(latest || cloud) && (
        <div className="story-results">
          {[latest, cloud].map(
            (a) =>
              a && (
                <article key={a.route}>
                  <small>
                    {a.route === 'local' ? 'On this device' : 'Cloud'} ·{' '}
                    {a.source}
                  </small>
                  <h3>{a.result.category}</h3>
                  <p>{a.result.explanation}</p>
                  {a.result.evidenceIds.map((id) => (
                    <button key={id} className="cite" onClick={() => link(id)}>
                      {id}
                    </button>
                  ))}
                </article>
              ),
          )}
        </div>
      )}
      {right && (
        <PinPassages
          key={left.id + right.id}
          left={left}
          right={right}
          save={act}
        />
      )}
      {c.records
        .filter((r) => r.kind === 'comparison_note')
        .map((pin) => (
          <article className="pinned" key={pin.id}>
            <h3>{pin.source}</h3>
            {pin.passages?.map((p) => (
              <div key={p.id}>
                <q>{p.quote}</q>{' '}
                <button className="textlink" onClick={() => link(p.id)}>
                  {c.records.find((r) => r.id === p.id)?.source}
                </button>
              </div>
            ))}
          </article>
        ))}
      <div className="actions">
        <button
          className="button primary"
          onClick={() =>
            open('review', [left.id, ...(right ? [right.id] : [])])
          }
        >
          Record next step <ArrowRight size={15} />
        </button>
        {example?.id === proofExample.id && (
          <a className="button" href="#/proofs">
            Return to watched files <ArrowRight size={15} />
          </a>
        )}
        {example &&
          example.id !== proofExample.id &&
          !sources.some(
            (r) =>
              r.source === example.update.name &&
              r.text === example.update.text,
          ) && (
            <button
              className="button"
              disabled={busy}
              onClick={async () => {
                if (await act({ type: 'story-update' })) {
                  setLeft(sources[0].id)
                  setOther('')
                }
              }}
            >
              Reveal follow-up source
            </button>
          )}
      </div>
    </section>
  )
}
