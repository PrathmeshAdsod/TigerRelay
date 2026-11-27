import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  ClipboardList,
  Download,
  FileText,
  GitBranch,
  Layers3,
  LockKeyhole,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react'
import { Modal } from './ui.tsx'
import { configured } from './config.ts'
import { providerError } from './relay.ts'
import { cloudBody, readMaterial } from './change-ai.ts'
import {
  canClose,
  itemState,
  report,
  roomDemoId,
  sampleVendor,
  signal,
  matchingPassage,
  passageWording,
} from './change-room.ts'
import type { ChangeRoom, ChangeReading } from './change-room.ts'
import { refreshMaterials, selectWorkingFolder } from './change-sources.ts'
import {
  CopyForm,
  NoticeForm,
  OwnerPortal,
  ReceiveReturn,
  ReviewMaterial,
  exportAssignment,
} from './change-forms.tsx'
import type { Submit } from './change-forms.tsx'
import {
  publishedId,
  publications,
  publishedCopies,
} from './published-change.ts'
function downloadReport(room: ChangeRoom) {
  const url = URL.createObjectURL(
    new Blob([report(room)], { type: 'text/plain;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = room.closed
    ? 'closed-change-record.txt'
    : 'open-change-brief.txt'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
type View =
  | 'notice'
  | 'add'
  | 'replace'
  | 'decide'
  | 'assign'
  | 'return'
  | 'cloud'
  | null
export default function ChangeRooms({
  rooms,
  id,
  commit,
  message,
}: {
  rooms: ChangeRoom[]
  id?: string
  commit: Submit
  message: string
}) {
  const [create, setCreate] = useState(id === 'new')
  if (id === 'respond') return <OwnerPortal />
  const room = rooms.find((r) => r.id === id)
  if (room)
    return <Room key={room.id} room={room} commit={commit} message={message} />
  return (
    <section className="rooms-home">
      <div className="change-cap">
        <GitBranch size={16} /> Change coordination
      </div>
      <h1>Change rooms</h1>
      <p className="change-intro">
        Track what a decision changes across a team’s materials, who owns each
        correction and which versions have been checked.
      </p>
      <div className="room-start">
        <div>
          <h2>Bring a change notice</h2>
          <p>
            Use your own instructions and documents. Each room keeps the
            original decision, the work it creates and the reviewed outcome
            together.
          </p>
          <button className="button primary" onClick={() => setCreate(true)}>
            <Plus size={16} /> Start a change
          </button>
        </div>
        <div className="venue-card">
          <span>Practice room · Event operations</span>
          <h2>The check-in desk moved.</h2>
          <p>
            Attendees need the new hall. Suppliers still use the old one. Three
            different instructions need review.
          </p>
          <button
            className="button"
            onClick={async () => {
              if (await commit({ type: 'demo' }))
                location.hash = '/changes/' + roomDemoId
            }}
          >
            Try the venue change <ArrowRight size={15} />
          </button>
        </div>
      </div>
      <section className="archive-row">
        <div>
          <h2>A real venue change</h2>
          <p>
            Grinnell moved its 2025 commencement indoors. Compare the earlier
            schedule with the college’s revised ceremony, picnic and graduate
            instructions.
          </p>
        </div>
        <button
          className="button"
          onClick={async () => {
            if (await commit({ type: 'published' }))
              location.hash = '/changes/' + publishedId
          }}
        >
          Open historical replay <ArrowUpRight size={15} />
        </button>
      </section>
      {rooms.length > 0 && (
        <div className="room-list">
          <h2>Your rooms</h2>
          {rooms.map((r) => (
            <a href={'#/changes/' + r.id} key={r.id}>
              <div>
                <strong>{r.notice.title}</strong>
                <small>
                  {r.items.length} materials · Notice v{r.noticeVersion}
                </small>
              </div>
              <span>
                {r.closed
                  ? 'Closed'
                  : r.items.filter((i) => !i.decision).length + ' open'}
              </span>
              <ArrowUpRight size={16} />
            </a>
          ))}
        </div>
      )}
      <a className="textlink" href="#/changes/respond">
        Respond to an owner request <ArrowUpRight size={14} />
      </a>
      {create && (
        <Modal
          title="Start a change"
          close={() => {
            setCreate(false)
            if (id === 'new') location.hash = '/changes'
          }}
        >
          {message && <p role="status">{message}</p>}
          <NoticeForm
            save={async (notice) => {
              const id = crypto.randomUUID()
              if (await commit({ type: 'create', id, notice })) {
                setCreate(false)
                location.hash = '/changes/' + id
              }
            }}
          />
        </Modal>
      )}
    </section>
  )
}
function Room({
  room,
  commit,
  message,
}: {
  room: ChangeRoom
  commit: Submit
  message: string
}) {
  const [selected, pick] = useState(room.items[0]?.id ?? ''),
    [view, setView] = useState<View>(null),
    [activity, showActivity] = useState(false),
    [info, setInfo] = useState(''),
    [pending, work] = useState(false),
    [sourceError, sourceFailure] = useState(''),
    [consent, approve] = useState(false),
    [deviceReady, setDeviceReady] = useState(false),
    [watchDevice, setWatchDevice] = useState(false)
  const attempted = useRef(new Set<string>()),
    mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const latest = useRef({ room, commit, pending, view })
  latest.current = { room, commit, pending, view }
  const syncing = useRef(false)
  const item = room.items.find((i) => i.id === selected) ?? room.items[0]
  const passage =
    item && matchingPassage(room.notice, item.copy.text, item.copy.name)
  const wording = item && passageWording(passage, item.copy.text)
  const literal = item && signal(room.notice, item.copy.text)
  const cue =
    wording?.found ??
    (literal === 'Old wording found'
      ? 'previous'
      : literal === 'New wording found'
        ? 'new'
        : undefined)
  const open = room.items.filter((i) => !i.decision || i.missing).length
  const assigned = room.items.filter((i) => i.request).length
  const linked = room.items.some((i) => i.linked)
  async function sync() {
    if (syncing.current) return false
    const current = latest.current
    syncing.current = true
    try {
      const updates = await refreshMaterials(current.room.items)
      sourceFailure('')
      if (updates.length) {
        const ok = await current.commit({
          type: 'sync',
          room: current.room.id,
          version: current.room.version,
          updates,
        })
        if (ok) setInfo('Watched materials changed. Review the new versions.')
        return false
      }
      return true
    } catch (e) {
      sourceFailure(
        e instanceof Error ? e.message : 'The source could not be read.',
      )
      return false
    } finally {
      syncing.current = false
    }
  }
  useEffect(() => {
    if (!linked) return
    let done = false,
      timer: ReturnType<typeof setTimeout>
    async function poll() {
      if (!latest.current.pending && !latest.current.view) await sync()
      if (!done) timer = setTimeout(poll, 8000)
    }
    void poll()
    return () => {
      done = true
      clearTimeout(timer)
    }
  }, [room.id, linked])
  async function task(fn: () => Promise<void>) {
    if (pending) return
    work(true)
    setInfo('')
    try {
      await fn()
    } catch (e) {
      setInfo(
        e instanceof Error ? e.message : 'The action could not be completed.',
      )
    } finally {
      work(false)
    }
  }
  const save: Submit = async (command) => {
    const ok = await commit(command)
    if (ok) {
      setView(null)
      setInfo('')
    }
    return ok
  }
  const readingKey = (id: string, version: number) =>
    [room.noticeVersion, id, version].join('/')
  const unread = room.items.filter(
    (i) =>
      !i.missing &&
      !i.decision &&
      !i.readings?.some((r) => r.source === 'on_device'),
  )
  async function triage(automatic = false, selectedOnly = false) {
    const todo =
      selectedOnly && item && !item.missing
        ? [item]
        : unread.filter(
            (i) =>
              !automatic || !attempted.current.has(readingKey(i.id, i.version)),
          )
    if (!todo.length) {
      setInfo('The current open versions already have device readings.')
      return
    }
    const results: ChangeReading[] = [],
      errors: string[] = []
    try {
      const adapter = await import('./firebase-adapter.ts')
      if (!deviceReady) {
        setInfo('Preparing the on-device model…')
        await adapter.prepare(() => {})
        if (!mounted.current) return
        setDeviceReady(true)
      }
      for (const [index, i] of todo.entries()) {
        if (!mounted.current) return
        attempted.current.add(readingKey(i.id, i.version))
        setInfo(
          'Reading ' + (index + 1) + ' of ' + todo.length + ' · ' + i.copy.name,
        )
        try {
          results.push(await readMaterial(room, i))
        } catch (e) {
          errors.push(i.copy.name + ' — ' + providerError(e))
        }
      }
    } catch (e) {
      setInfo(providerError(e))
      return
    }
    if (!mounted.current) return
    if (
      results.length &&
      !(await commit({
        type: 'readings',
        room: room.id,
        version: room.version,
        results,
      }))
    ) {
      setInfo('These readings could not be saved against this room version.')
      return
    }
    setInfo(results.length + ' device readings saved. ' + errors.join(' '))
  }
  useEffect(() => {
    if (
      watchDevice &&
      !pending &&
      !view &&
      unread.some((i) => !attempted.current.has(readingKey(i.id, i.version)))
    )
      void task(() => triage(true))
  }, [watchDevice, pending, view, room.version])
  const titles: Record<Exclude<View, null>, string> = {
    notice: 'Revise the change notice',
    add: 'Track materials',
    replace: 'Read a replacement',
    assign: 'Request a correction',
    decide: 'Review this material',
    return: 'Receive an owner correction',
    cloud: 'Review the cloud input',
  }
  return (
    <section className="change-room">
      <div className="change-cap">
        <a href="#/changes">Change rooms</a> /{' '}
        {room.sample
          ? 'Practice room'
          : room.id === publishedId
            ? 'Historical replay'
            : 'Private room'}
      </div>
      <header className="room-head">
        <div>
          <h1>{room.notice.title}</h1>
          <p>
            {room.notice.source} · Notice v{room.noticeVersion}
          </p>
        </div>
        <span className={'room-state ' + (room.closed ? 'done' : '')}>
          {room.closed ? 'Closed' : 'In progress'}
        </span>
      </header>
      {room.id === publishedId && (
        <section className="archive-sources">
          <strong>Grinnell College · May 2025</strong>
          <p>
            These summaries reconstruct a public schedule change. The decisions
            you enter are your own.
          </p>
          <div>
            {publications.map((p) => (
              <a
                className="textlink"
                key={p.url}
                href={p.url}
                target="_blank"
                rel="noreferrer"
              >
                {p.label} <ArrowUpRight size={13} />
              </a>
            ))}
          </div>
        </section>
      )}
      <section className="notice-surface">
        <div className="change-cap">
          <GitBranch size={15} /> Current instruction
        </div>
        <div className="term-pair">
          <del>{room.notice.was}</del>
          <ArrowRight size={22} />
          <strong>{room.notice.now}</strong>
        </div>
        <blockquote>{room.notice.text}</blockquote>
        <button className="textlink" onClick={() => setView('notice')}>
          Revise notice
        </button>
      </section>
      <div className="room-counts">
        <span>
          <b>{room.items.length}</b> materials
        </span>
        <span>
          <b>{open}</b> open
        </span>
        <span>
          <b>{assigned}</b> with owner
        </span>
        <span>
          <b>{room.items.length - open}</b> reviewed
        </span>
      </div>
      <div className="room-tools">
        <h2>Impact review</h2>
        <div className="actions">
          <button
            className="button"
            onClick={() => setView('add')}
            disabled={pending}
          >
            <Plus size={15} /> Track materials
          </button>
          <button
            className="button"
            onClick={() => task(triage)}
            disabled={pending || !open || !configured}
          >
            <Sparkles size={15} /> Triage on device
          </button>
        </div>
      </div>
      {!configured && (
        <small>
          Device triage needs configured Firebase and supported Chrome. You can
          review the source words below.
        </small>
      )}
      {deviceReady && (
        <label className="checkbox">
          <input
            type="checkbox"
            checked={watchDevice}
            onChange={(e) => setWatchDevice(e.target.checked)}
          />{' '}
          Read new material versions on device while this room is open
        </label>
      )}
      {sourceError && (
        <p role="status" className="notice">
          {sourceError}
          {room.items.some((i) => i.linked?.startsWith('working:')) && (
            <button
              className="textlink"
              onClick={() =>
                task(async () => {
                  await selectWorkingFolder(room)
                  await sync()
                })
              }
            >
              Reconnect working folder
            </button>
          )}
        </p>
      )}
      {info && !view && (
        <p role="status" className="notice">
          {info}
        </p>
      )}
      {item ? (
        <div className="impact-grid">
          <div className="material-list" aria-label="Tracked materials">
            {room.items.map((i) => (
              <button
                key={i.id}
                aria-pressed={i.id === item.id}
                onClick={() => {
                  pick(i.id)
                  setInfo('')
                }}
              >
                <span>{i.owner}</span>
                <strong>{i.copy.name}</strong>
                <small>
                  {itemState(i)} · v{i.version}
                </small>
                {i.readings?.find((r) => r.source === 'on_device') && (
                  <small>
                    Device ·{' '}
                    {i.readings.find((r) => r.source === 'on_device')!.category}
                  </small>
                )}
              </button>
            ))}
          </div>
          <article className="material-detail" aria-label="Selected material">
            <div className="change-cap">
              <FileText size={15} />
              {item.linked ? 'Watched file' : 'Source material'} · v
              {item.version}
            </div>
            <h3>{item.copy.name}</h3>
            <p className="material-signal">
              {item.missing
                ? 'Source missing'
                : signal(room.notice, item.copy.text)}
            </p>
            <blockquote>{item.copy.text}</blockquote>
            <small>{item.copy.scope}</small>
            {wording && (
              <div className="source-wording">
                <strong>
                  {wording.found === 'previous'
                    ? 'Previous wording in this material'
                    : 'New wording in this material'}
                </strong>
                <span>
                  {wording.was} → {wording.now}
                </span>
              </div>
            )}
            {passage && (
              <div className="reading-note">
                <strong>Related notice passage</strong>
                <q>{passage}</q>
              </div>
            )}
            {configured &&
              item.readings?.some((r) => r.source === 'on_device') &&
              !item.missing && (
                <button
                  className="textlink"
                  disabled={pending}
                  onClick={() => task(() => triage(false, true))}
                >
                  Re-read this material on device
                </button>
              )}
            {room.id === publishedId &&
              item.version === 1 &&
              publishedCopies
                .filter((c) => c.id === item.id)
                .map((c) => (
                  <a
                    key={c.id}
                    className="textlink"
                    href={publications[c.publication].url}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Read original publication <ArrowUpRight size={14} />
                  </a>
                ))}
            {item.readings?.map((r) => (
              <div className="reading-note" key={r.source}>
                <strong>
                  {r.source === 'on_device'
                    ? 'Device reading'
                    : 'Cloud reading'}{' '}
                  · {r.category}
                </strong>
                {r.source === 'on_device' &&
                  ((cue === 'previous' && r.category === 'consistent') ||
                    (cue === 'new' && r.category === 'conflicting')) && (
                    <strong className="check-reading">
                      Check the audience and its exceptions. The material
                      mentions only the {cue} value in this comparison.
                    </strong>
                  )}
                <p>{r.explanation}</p>
                <small>Sources: {r.citations.join(' and ')}</small>
              </div>
            ))}
            {sampleVendor(room, item) && (
              <button
                className="textlink"
                disabled={pending || !configured}
                onClick={() => {
                  approve(false)
                  setView('cloud')
                }}
              >
                <LockKeyhole size={14} /> Compare cloud view
              </button>
            )}
            {item.decision && (
              <div className="reading-note">
                <strong>
                  {item.decision.kind} · {item.owner}
                </strong>
                <p>{item.decision.why}</p>
                <q>{item.decision.quote}</q>
                {item.decision.passage && (
                  <p>
                    Material · <q>{item.decision.passage}</q>
                  </p>
                )}
              </div>
            )}
            {item.request && (
              <div className="reading-note">
                <strong>Assigned to {item.owner}</strong>
                <p>{item.request.instruction}</p>
                <button
                  className="textlink"
                  onClick={() => exportAssignment(item.request!)}
                >
                  <Download size={14} /> Download owner request
                </button>{' '}
                {item.linked ? (
                  <small>
                    Save the correction in the connected folder. The room will
                    read the actual file.
                  </small>
                ) : (
                  <a className="textlink" href="#/changes/respond">
                    Owner return page <ArrowUpRight size={14} />
                  </a>
                )}
              </div>
            )}
            <div className="actions">
              <button
                className="button primary"
                disabled={pending || item.missing}
                onClick={() => setView('decide')}
              >
                Review wording
              </button>
              <button
                className="button"
                disabled={pending || item.missing}
                onClick={() => setView('assign')}
              >
                Request correction
              </button>
              {!item.linked && (
                <button
                  className="textlink"
                  disabled={pending}
                  onClick={() => setView('replace')}
                >
                  Read replacement
                </button>
              )}
            </div>
          </article>
        </div>
      ) : (
        <div className="change-empty">
          <Layers3 size={26} />
          <h3>Add the materials this decision might affect.</h3>
          <p>
            Paste instructions, read local files or link documents from your
            watched handoff folder.
          </p>
        </div>
      )}
      <section className="room-footer">
        <div>
          <h2>{room.closed ? 'Change closed' : 'Handoff and closure'}</h2>
          <p>
            {room.closed
              ? 'The record identifies the material versions and decisions reviewed.'
              : open
                ? open +
                  ' material' +
                  (open === 1 ? ' needs' : 's need') +
                  ' a decision on the current version.'
                : 'Close after reviewing every material in scope.'}
          </p>
        </div>
        <div className="actions">
          <button className="button" onClick={() => setView('return')}>
            Receive correction
          </button>
          <button
            className="button"
            disabled={pending}
            onClick={() =>
              task(async () => {
                if (
                  room.closed &&
                  (!(await sync()) ||
                    !(await commit({
                      type: 'close',
                      room: room.id,
                      version: room.version,
                    })))
                )
                  return
                downloadReport(room)
              })
            }
          >
            <Download size={14} />
            {room.closed ? 'Download change record' : 'Download work brief'}
          </button>
          {!room.closed && (
            <button
              className="button primary"
              disabled={pending || !canClose(room)}
              onClick={() =>
                task(async () => {
                  if (await sync())
                    await save({
                      type: 'close',
                      room: room.id,
                      version: room.version,
                    })
                })
              }
            >
              Close this change
            </button>
          )}
        </div>
      </section>
      <button
        className="textlink"
        aria-expanded={activity}
        onClick={() => showActivity(!activity)}
      >
        <ClipboardList size={15} /> Review history ({room.history.length})
      </button>
      {activity && (
        <ol className="change-history">
          {[...room.history].reverse().map((e, n) => (
            <li key={n}>
              {e.text}
              <small>{new Date(e.at).toLocaleString()}</small>
            </li>
          ))}
        </ol>
      )}
      {linked && (
        <button
          className="textlink"
          disabled={pending}
          onClick={() =>
            task(async () => {
              if (await sync())
                setInfo('Linked files checked. No changes found.')
            })
          }
        >
          <RefreshCw size={14} /> Refresh watched files
        </button>
      )}
      {view && (
        <Modal
          title={titles[view]}
          close={() => {
            if (!pending) setView(null)
          }}
        >
          {message && (
            <p className="notice" role="status">
              {message}
            </p>
          )}
          {info && <p role="status">{info}</p>}
          {view === 'notice' ? (
            <NoticeForm
              original={room.notice}
              save={async (notice) => {
                await save({
                  type: 'revise',
                  room: room.id,
                  version: room.version,
                  notice,
                })
              }}
            />
          ) : view === 'add' || view === 'replace' ? (
            <CopyForm
              room={room}
              replace={view === 'replace' ? item : undefined}
              save={async (copies) => {
                if (view === 'replace')
                  await save({
                    type: 'replace',
                    room: room.id,
                    version: room.version,
                    item: item.id,
                    copy: copies[0].copy,
                  })
                else
                  await save({
                    type: 'add',
                    room: room.id,
                    version: room.version,
                    copies,
                  })
              }}
            />
          ) : view === 'assign' || view === 'decide' ? (
            <ReviewMaterial room={room} item={item} mode={view} save={save} />
          ) : view === 'return' ? (
            <ReceiveReturn room={room} save={save} />
          ) : !item || !sampleVendor(room, item) ? (
            <p>The material changed. Select the current source to continue.</p>
          ) : (
            <>
              <p>
                Firebase AI Logic receives the curated supplier instructions
                below. The operations notice, owner notes and decisions stay
                local. Free-tier content may be used to improve Google products.
              </p>
              <blockquote>{item.copy.text}</blockquote>
              <details>
                <summary>Exact outgoing request</summary>
                <pre>
                  {JSON.stringify(JSON.parse(cloudBody(room, item)), null, 2)}
                </pre>
              </details>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => approve(e.target.checked)}
                />{' '}
                I approve this exact synthetic request.
              </label>
              <button
                className="button primary"
                disabled={!consent || pending}
                onClick={() =>
                  task(async () => {
                    try {
                      const result = await readMaterial(
                        room,
                        item,
                        cloudBody(room, item),
                      )
                      await save({
                        type: 'readings',
                        room: room.id,
                        version: room.version,
                        results: [result],
                      })
                    } catch (e) {
                      setInfo(providerError(e))
                    }
                  })
                }
              >
                Run cloud reading
              </button>
            </>
          )}
        </Modal>
      )}
    </section>
  )
}
