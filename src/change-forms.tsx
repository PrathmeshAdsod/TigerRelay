import { useState } from 'react'
import { ArrowRight, Download, FileUp } from 'lucide-react'
import { download } from './store.ts'
import {
  copyFromFile,
  outgoingFolder,
  selectWorkingFolder,
  supported,
} from './change-sources.ts'
import { acceptedFiles } from './read-source.ts'
import {
  assignmentSchema,
  returnSchema,
  noticeSchema,
  pastedScope,
  instructionFor,
  matchesRequest,
  signal,
  matchingPassage,
  noticePassages,
} from './change-room.ts'
import type {
  Notice,
  ChangeRoom,
  Material,
  Copy,
  ChangeCommand,
  Assignment,
  OwnerReturn,
} from './change-room.ts'
export type Submit = (a: ChangeCommand) => Promise<boolean>
const message = (e: unknown) =>
  e instanceof Error ? e.message : 'Could not read this input.'
function safeLabel(name: string) {
  return name.replace(/[^\p{L}\p{N}._ -]+/gu, '-').slice(0, 65) || 'material'
}
async function readPacket(file: File) {
  if (file.size > 64000)
    throw Error('Choose a TigerRelay JSON file under 64 KB.')
  return JSON.parse(await file.text())
}
export function NoticeForm({
  original,
  save,
}: {
  original?: Notice
  save: (n: Notice) => Promise<void>
}) {
  const [n, set] = useState<Notice>(
      original ?? { title: '', source: '', text: '', was: '', now: '' },
    ),
    [error, err] = useState(''),
    [working, busy] = useState(false)
  const field = (k: keyof Notice, v: string) => set((n) => ({ ...n, [k]: v }))
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        busy(true)
        try {
          await save(noticeSchema.parse(n))
        } catch (x) {
          err(message(x))
        } finally {
          busy(false)
        }
      }}
    >
      <label>
        Change name
        <input
          required
          maxLength={100}
          value={n.title}
          onChange={(e) => field('title', e.target.value)}
          placeholder="Move attendee check-in"
        />
      </label>
      <label>
        Source of the decision
        <input
          required
          maxLength={100}
          value={n.source}
          onChange={(e) => field('source', e.target.value)}
          placeholder="Facilities update, Friday morning"
        />
      </label>
      <label>
        Change notice
        <textarea
          aria-label="Change notice"
          required
          maxLength={5500}
          value={n.text}
          onChange={(e) => field('text', e.target.value)}
          placeholder="Paste the instruction, including any exceptions."
        />
      </label>
      <div className="change-fields">
        <label>
          Previous wording
          <input
            required
            maxLength={100}
            value={n.was}
            onChange={(e) => field('was', e.target.value)}
          />
        </label>
        <label>
          New wording
          <input
            required
            maxLength={100}
            value={n.now}
            onChange={(e) => field('now', e.target.value)}
          />
        </label>
      </div>
      <p className="muted">
        Quote both phrases from the notice. They help locate materials that need
        a closer read.
      </p>
      {error && <p role="status">{error}</p>}
      <button className="button primary" disabled={working}>
        {original ? 'Save revised notice' : 'Create change room'}{' '}
        <ArrowRight size={15} />
      </button>
    </form>
  )
}
export function CopyForm({
  room,
  replace,
  save,
}: {
  room: ChangeRoom
  replace?: Material
  save: (
    copies: { copy: Copy; owner: string; linked?: string }[],
  ) => Promise<void>
}) {
  const [name, setName] = useState(replace?.copy.name ?? ''),
    [body, setBody] = useState(''),
    [owner, setOwner] = useState(replace?.owner ?? ''),
    [files, setFiles] = useState<Copy[]>([]),
    [err, error] = useState(''),
    [working, busy] = useState(false),
    [folder, setFolder] =
      useState<Awaited<ReturnType<typeof outgoingFolder>>>(),
    [chosen, select] = useState<string[]>([]),
    [discovery, setDiscovery] = useState<Record<string, string>>({})
  const existing = (name: string) =>
    room.items.some((i) => i.copy.name.toLowerCase() === name.toLowerCase())
  async function discover() {
    busy(true)
    error('')
    try {
      const source = await selectWorkingFolder(room)
      setFolder(source)
      setChosenSource()
      const signals: Record<string, string> = Object.create(null)
      const candidates: string[] = []
      for (const name of source.names) {
        try {
          const bytes = await source.read(name)
          const { text } = await copyFromFile(new File([bytes], name))
          signals[name] = signal(room.notice, text)
          if (
            signals[name] === 'No exact wording' &&
            matchingPassage(room.notice, text, name)
          )
            signals[name] = 'Related notice passage'
          if (signals[name] !== 'No exact wording' && !existing(name))
            candidates.push(name)
        } catch (e) {
          signals[name] = 'Unreadable · ' + message(e)
        }
      }
      setDiscovery(signals)
      select(candidates.slice(0, Math.max(0, 12 - room.items.length)))
    } catch (e) {
      error(message(e))
    } finally {
      busy(false)
    }
  }
  function setChosenSource() {
    setFiles([])
    select([])
    setDiscovery({})
  }
  async function load(input: FileList | null) {
    if (!input?.length) return
    busy(true)
    error('')
    try {
      if (input.length > (replace ? 1 : 12))
        throw Error('Choose up to 12 documents for one change.')
      const result = []
      for (const file of Array.from(input))
        result.push(await copyFromFile(file))
      setFiles(result)
      setFolder(undefined)
      setBody('')
      setName(result[0].name)
    } catch (e) {
      error(message(e))
    } finally {
      busy(false)
    }
  }
  async function submit() {
    const role = owner.trim() || 'Unassigned'
    let data: { copy: Copy; owner: string; linked?: string }[]
    if (folder) {
      data = []
      for (const name of chosen) {
        const bytes = await folder.read(name)
        data.push({
          copy: await copyFromFile(new File([bytes], name)),
          owner: role,
          linked: folder.key,
        })
      }
    } else
      data = (
        files.length ? files : [{ name, text: body, scope: pastedScope }]
      ).map((copy) => ({ copy, owner: role }))
    if (!data.length) throw Error('Choose at least one material.')
    if (new TextEncoder().encode(JSON.stringify(data)).length > 120000)
      throw Error('Import fewer files in this batch.')
    await save(data)
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        busy(true)
        error('')
        try {
          await submit()
        } catch (ex) {
          error(message(ex))
        } finally {
          busy(false)
        }
      }}
    >
      <label>
        {replace ? 'Replacement file' : 'Read local files'}
        <input
          type="file"
          multiple={!replace}
          accept={acceptedFiles}
          disabled={working}
          onChange={(e) => void load(e.target.files)}
        />
      </label>
      {!replace && (
        <button
          type="button"
          className="button"
          disabled={working}
          onClick={discover}
        >
          Find affected files in a working folder
        </button>
      )}
      {!replace && (
        <button
          type="button"
          className="textlink"
          disabled={working}
          onClick={async () => {
            try {
              setFolder(await outgoingFolder())
              setChosenSource()
              error('')
            } catch (e) {
              error(message(e))
            }
          }}
        >
          Choose from watched outgoing folder
        </button>
      )}
      {folder ? (
        <fieldset>
          <legend>Link files to this change</legend>
          {folder.key.startsWith('working:') && (
            <p className="muted">
              Checked {Object.keys(discovery).length} supported documents at the
              top level. Review the suggestions and include other relevant
              files. Linked files are checked while this room is open.
            </p>
          )}
          {folder.names.filter(supported).map((n) => (
            <label key={n} className="checkbox">
              <input
                type="checkbox"
                checked={chosen.includes(n)}
                disabled={
                  working ||
                  existing(n) ||
                  discovery[n]?.startsWith('Unreadable')
                }
                onChange={(e) =>
                  select(
                    e.target.checked
                      ? [...chosen, n]
                      : chosen.filter((x) => x !== n),
                  )
                }
              />
              {n}
              {existing(n)
                ? ' · Already tracked'
                : discovery[n]
                  ? ' · ' + discovery[n]
                  : ''}
            </label>
          ))}
          {!folder.names.some(supported) && (
            <p>No supported documents in this folder.</p>
          )}
          <button
            className="textlink"
            type="button"
            onClick={() => setFolder(undefined)}
          >
            Use pasted words instead
          </button>
        </fieldset>
      ) : files.length ? (
        <div>
          {files.map((f) => (
            <details key={f.name}>
              <summary>{f.name}</summary>
              <p className="muted">{f.scope}</p>
              <blockquote>{f.text}</blockquote>
            </details>
          ))}
          <button
            type="button"
            className="textlink"
            onClick={() => setFiles([])}
          >
            Use pasted words instead
          </button>
        </div>
      ) : (
        <>
          <label>
            Material name
            <input
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Supplier instructions"
            />
          </label>
          <label>
            {replace ? 'Revised wording' : 'Material wording'}
            <textarea
              required
              maxLength={5500}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
        </>
      )}
      {!replace && (
        <label>
          Responsible person or team
          <input
            maxLength={100}
            placeholder="e.g. Communications"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
          />
        </label>
      )}
      {err && (
        <p role="status" className="notice">
          {err}
        </p>
      )}
      <button className="button primary" disabled={working}>
        {working
          ? 'Reading local material…'
          : replace
            ? 'Save replacement'
            : 'Track materials'}
      </button>
    </form>
  )
}
export function ReviewMaterial({
  room,
  item,
  mode,
  save,
}: {
  room: ChangeRoom
  item: Material
  mode: 'assign' | 'decide'
  save: Submit
}) {
  const [owner, setOwner] = useState(
      item.owner === 'Unassigned' ? '' : item.owner,
    ),
    [reason, setReason] = useState(
      mode === 'assign' ? instructionFor(room, item) : '',
    ),
    [kind, setKind] =
      useState<NonNullable<Material['decision']>['kind']>('Confirmed'),
    [passage, setPassage] = useState('')
  const sentences = noticePassages(room.notice.text)
  const [quote, setQuote] = useState(
      matchingPassage(room.notice, item.copy.text, item.copy.name) ??
        sentences[0] ??
        room.notice.text,
    ),
    [working, busy] = useState(false)
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        busy(true)
        try {
          const base = { room: room.id, version: room.version, item: item.id }
          if (mode === 'assign') {
            await save({
              type: 'assign',
              ...base,
              owner,
              instruction: reason,
              token: crypto.randomUUID(),
            })
          } else
            await save({
              type: 'decide',
              ...base,
              kind,
              why: reason,
              quote,
              ...(kind === 'Confirmed by passage' ? { passage } : {}),
            })
        } finally {
          busy(false)
        }
      }}
    >
      <p>
        <strong>{item.copy.name}</strong> · version {item.version}
      </p>
      <blockquote>{item.copy.text}</blockquote>
      {mode === 'assign' ? (
        <>
          <label>
            Assign to
            <input
              value={owner}
              required
              maxLength={100}
              onChange={(e) => setOwner(e.target.value)}
            />
          </label>
          <label>
            Instructions the owner will receive
            <textarea
              required
              maxLength={650}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <p className="muted">
            The request contains the owner label, material name and these
            instructions. The full notice and source document stay in the room.
          </p>
        </>
      ) : (
        <>
          <label>
            Review decision
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as typeof kind)}
            >
              <option>Confirmed</option>
              <option>Confirmed by passage</option>
              <option>Exception</option>
            </select>
          </label>
          <label>
            Supporting words from the notice
            <select value={quote} onChange={(e) => setQuote(e.target.value)}>
              {[...new Set([...sentences, room.notice.text])].map((q) => (
                <option key={q}>{q}</option>
              ))}
            </select>
          </label>
          {kind === 'Confirmed by passage' && (
            <label>
              Supporting words from this material
              <textarea
                required
                maxLength={5500}
                value={passage}
                onChange={(e) => setPassage(e.target.value)}
                placeholder="Copy the words that carry out this part of the notice."
              />
            </label>
          )}
          <label>
            Reason
            <textarea
              required
              maxLength={650}
              placeholder="Why does this version fit its audience?"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
        </>
      )}
      <button className="button primary" disabled={working}>
        {mode === 'assign'
          ? 'Create owner request'
          : 'Save evidence-linked decision'}
      </button>
    </form>
  )
}
export function exportAssignment(p: Assignment) {
  download(safeLabel(p.name) + '-request.json', p)
}
export function OwnerPortal() {
  const [p, set] = useState<Assignment>(),
    [copy, setCopy] = useState<Copy>(),
    [err, error] = useState(''),
    [busy, wait] = useState(false)
  return (
    <section className="change-portal">
      <a className="textlink" href="#/changes">
        ← Change rooms
      </a>
      <h1>Return a correction</h1>
      <p>
        Open the request you received, review the instructions and return a
        revised copy to its coordinator.
      </p>
      <label>
        Owner request file
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            set(undefined)
            setCopy(undefined)
            try {
              set(assignmentSchema.parse(await readPacket(f)))
              error('')
            } catch {
              error('Choose a valid TigerRelay owner request.')
            }
          }}
        />
      </label>
      {p && (
        <>
          <h2>{p.name}</h2>
          <p>
            {p.owner} · Requested for material v{p.copyVersion}
          </p>
          <blockquote>{p.instruction}</blockquote>
          <label>
            Revised document file
            <input
              type="file"
              accept={acceptedFiles}
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (!f) return
                wait(true)
                setCopy(undefined)
                try {
                  setCopy(await copyFromFile(f))
                  error('')
                } catch (e) {
                  error(message(e))
                } finally {
                  wait(false)
                }
              }}
            />
          </label>
          <label>
            Revised text to return
            <textarea
              maxLength={5500}
              value={copy?.text ?? ''}
              onChange={(e) =>
                setCopy({
                  name: p.name,
                  text: e.target.value,
                  scope: pastedScope,
                })
              }
            />
          </label>
          {copy && <small>{copy.scope}</small>}
          <button
            className="button primary"
            disabled={busy || !copy?.text.trim()}
            onClick={() => {
              if (!copy) return
              const result: OwnerReturn = {
                format: 'tigerrelay-change-return-v1',
                token: p.token,
                room: p.room,
                item: p.item,
                noticeVersion: p.noticeVersion,
                copyVersion: p.copyVersion,
                copy,
              }
              download(safeLabel(p.name) + '-return.json', result)
              error(
                'Return file prepared. Give it to the coordinator for review.',
              )
            }}
          >
            <Download size={15} /> Download correction return
          </button>
        </>
      )}
      {err && (
        <p role="status" className="notice">
          {err}
        </p>
      )}
    </section>
  )
}
export function ReceiveReturn({
  room,
  save,
}: {
  room: ChangeRoom
  save: Submit
}) {
  const [p, set] = useState<OwnerReturn>(),
    [err, error] = useState(''),
    [working, busy] = useState(false)
  return (
    <div>
      <label>
        Returned correction file
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            set(undefined)
            try {
              const candidate = returnSchema.parse(await readPacket(f))
              if (!matchesRequest(room, candidate)) throw Error()
              set(candidate)
              error('')
            } catch {
              error(
                'This return does not match an open request for the current notice and material.',
              )
            }
          }}
        />
      </label>
      {p && (
        <>
          <blockquote>{p.copy.text}</blockquote>
          <p className="muted">
            A return file identifies the request. Check its wording and sender
            before making a decision.
          </p>
          <button
            className="button primary"
            disabled={working}
            onClick={async () => {
              busy(true)
              try {
                await save({
                  type: 'return',
                  room: room.id,
                  version: room.version,
                  packet: p,
                })
              } finally {
                busy(false)
              }
            }}
          >
            <FileUp size={15} /> Accept as new version
          </button>
        </>
      )}
      {err && (
        <p role="status" className="notice">
          {err}
        </p>
      )}
    </div>
  )
}
