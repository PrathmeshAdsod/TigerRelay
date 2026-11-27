import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  CheckCheck,
  Download,
  FolderOpen,
  FolderSearch,
  History as HistoryIcon,
  LockKeyhole,
  Pause,
  ScanLine,
} from 'lucide-react'
import {
  browserReader,
  demoWrite,
  keep,
  openDemo,
  pickFolder,
  stored,
} from './proof-folder.ts'
import type { History, Source } from './proof-folder.ts'
import {
  approvedCopy,
  changes,
  demoName,
  digest,
  outgoingCopy,
  ready,
  scanProofs,
  sides,
} from './proofs.ts'
import type { ProofRow } from './proofs.ts'
import {
  installed,
  installedDesk,
  checkInstalledDesk,
  installedPackage,
  installedPair,
} from './store.ts'
import { makeStory, proofExample } from './stories.ts'
import { readSource } from './read-source.ts'
import { providerError, runLocal } from './relay.ts'
import { configured } from './config.ts'
import type { Action } from './domain.ts'
import { displayTime } from './ui.tsx'
import { zipSync, strToU8 } from 'fflate'

type Connection = Source | { kind: 'installed'; key: 'installed' }
type ChangeBrief = {
  text: string
  analysis?: Awaited<ReturnType<typeof runLocal>>
}
const localDesk = { kind: 'installed', key: 'installed' } as const
const empty: History = { scan: null, events: [] }
const sig = (r: ProofRow) => JSON.stringify([r.name, r.approved, r.outgoing])
function failure(e: unknown) {
  if (e instanceof DOMException && e.name === 'NotFoundError')
    return 'Create approved and outgoing subfolders inside the selected folder, then check again.'
  if (e instanceof DOMException && e.name === 'NotAllowedError')
    return 'Folder access has paused. Choose the folder again to resume.'
  return e instanceof Error ? e.message : 'The folder could not be read.'
}
async function evidence(source: Connection, row: ProofRow) {
  const bytes =
    source.kind === 'installed'
      ? await installedPair(row.name)
      : await Promise.all(
          sides.map((side) =>
            browserReader(source.folder).read(side, row.name),
          ),
        )
  const hashes = await Promise.all(bytes.map(digest))
  if (hashes[0] !== row.approved || hashes[1] !== row.outgoing)
    throw Error('These files changed again. Wait for the next check.')
  const sources = await Promise.all(
    bytes.map(async (b, i) => ({
      name: (i ? 'Outgoing' : 'Approved') + ' copy',
      text: (await readSource(new File([b], row.name), () => {})).text,
    })),
  )
  if (
    source.kind === 'demo' &&
    row.name === demoName &&
    sources[0].text === approvedCopy &&
    sources[1].text === outgoingCopy
  ) {
    const ex = proofExample
    return {
      id: ex.id,
      action: { type: 'open-story', id: ex.id } as Action,
      case: makeStory(
        ex.id,
        ex.question,
        ex.sources,
        new Date().toISOString(),
        true,
      ),
    }
  }
  const seed = await digest(new TextEncoder().encode(sig(row)))
  const id = [
    seed.slice(0, 8),
    seed.slice(8, 12),
    '4' + seed.slice(13, 16),
    'a' + seed.slice(17, 20),
    seed.slice(20, 32),
  ].join('-')
  const question =
    'Explain the change in ' + row.name.slice(0, 94) + ' before handoff.'
  return {
    id: 'CASE-' + id,
    action: { type: 'create-story', id, question, sources } as Action,
    case: makeStory('CASE-' + id, question, sources, new Date().toISOString()),
  }
}
function saveZip(blob: Blob, name = 'TigerRelay-checked-handoff.zip') {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 3000)
}
export default function ProofDesk({
  visible,
  openCase,
}: {
  visible: boolean
  openCase: (
    action: Action,
    id: string,
    analysis?: ChangeBrief['analysis'],
  ) => Promise<boolean>
}) {
  const [source, setSource] = useState<Connection | null>(null),
    [loaded, setLoaded] = useState(false)
  const [log, setLog] = useState<History>(empty),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [folderPath, setFolderPath] = useState('')
  const [tick, setTick] = useState(0),
    [auto, setAuto] = useState(false),
    [briefs, setBriefs] = useState<Record<string, ChangeBrief>>({}),
    [working, setWorking] = useState('')
  const history = useRef<History>(empty),
    active = useRef(source),
    enabled = useRef(false),
    briefBusy = useRef(false),
    seen = useRef(new Set<string>())
  active.current = source
  useEffect(() => {
    let mounted = true
    void (async () => {
      try {
        const prev = await stored<Connection | null>('source')
        if (mounted)
          setSource(
            prev === undefined && installed ? localDesk : (prev ?? null),
          )
      } catch (e) {
        if (mounted) setError(failure(e))
      } finally {
        if (mounted) setLoaded(true)
      }
    })()
    return () => {
      mounted = false
    }
  }, [])
  useEffect(() => {
    if (!source) return
    let canceled = false,
      timer: ReturnType<typeof setTimeout>
    async function poll() {
      try {
        if (source!.kind === 'installed') {
          const item = await installedDesk()
          if (canceled) return
          history.current = item
          setLog(item)
          setFolderPath(item.folder)
          setError(item.error)
        } else {
          const selected = source as Source,
            { scan } = await scanProofs(browserReader(selected.folder))
          if (canceled) return
          const previous = history.current,
            diff = changes(previous.scan, scan)
          const next = {
            scan,
            events: [...previous.events, ...diff].slice(-80),
          }
          history.current = next
          setLog(next)
          setError('')
          if (diff.length || !previous.scan)
            await keep('history:' + selected.key, next)
        }
      } catch (e) {
        if (!canceled) setError(failure(e))
      } finally {
        if (!canceled) timer = setTimeout(poll, 4000)
      }
    }
    void (async () => {
      try {
        if (source.kind !== 'installed') {
          const previous = await stored<History>('history:' + source.key)
          if (canceled) return
          history.current = previous ?? empty
        }
        await poll()
      } catch (e) {
        if (!canceled) setError(failure(e))
      }
    })()
    return () => {
      canceled = true
      clearTimeout(timer)
    }
  }, [source, tick])
  async function connect(next: Connection | null) {
    await keep('source', next)
    enabled.current = false
    setAuto(false)
    setBriefs({})
    seen.current.clear()
    active.current = next
    history.current = empty
    setLog(empty)
    setSource(next)
    setError('')
    setNotice('')
    setWorking('')
    setTick((t) => t + 1)
  }
  async function action(fn: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setNotice('')
    try {
      await fn()
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        setNotice(failure(e))
    } finally {
      setBusy(false)
    }
  }
  async function choose() {
    const picker = pickFolder()
    if (!picker)
      throw Error(
        'Use desktop Chrome to watch a local folder. The practice folder also works in supported browsers.',
      )
    const folder = await picker.call(window, {
      mode: 'read',
      id: 'tigerrelay-proof-watch',
    })
    const prior = await stored<Source>('last-folder')
    const key =
      prior?.kind === 'folder' && (await folder.isSameEntry(prior.folder))
        ? prior.key
        : crypto.randomUUID()
    const next: Source = { kind: 'folder', key, folder }
    await keep('last-folder', next)
    await connect(next)
  }
  const changed = log.scan?.rows.filter((r) => r.status === 'Changed') ?? []
  useEffect(() => {
    if (!auto || !source || error || briefBusy.current) return
    const row = changed.find(
      (r) =>
        !seen.current.has(sig(r)) &&
        /\.(txt|csv|md|pdf|jpe?g|png|webp)$/i.test(r.name),
    )
    if (!row) return
    const key = sig(row)
    seen.current.add(key)
    briefBusy.current = true
    setWorking(row.name)
    void (async () => {
      let brief: ChangeBrief | undefined
      try {
        const { case: c } = await evidence(source, row)
        if (!enabled.current || active.current !== source) return
        const adapter = await import('./firebase-adapter.ts')
        const analysis = await runLocal(c, (req) =>
          adapter.generate('local', req),
        )
        if (analysis.source !== 'on_device')
          throw Error('Device provenance could not be verified.')
        brief = {
          analysis,
          text:
            analysis.result.explanation +
            ' · ' +
            analysis.result.evidenceIds
              .map((id) => c.records.find((r) => r.id === id)?.source)
              .join(' / '),
        }
      } catch (e) {
        brief = { text: 'Brief unavailable. ' + providerError(e) }
      } finally {
        briefBusy.current = false
        if (active.current === source && enabled.current) {
          setWorking('')
          const complete = brief
          if (complete) setBriefs((prev) => ({ ...prev, [key]: complete }))
        }
      }
    })()
  }, [auto, source, error, log, briefs])
  const matched =
    log.scan?.rows.filter((r) => r.status === 'Matches').length ?? 0
  const count = log.scan?.rows.length ?? 0,
    held = count - matched
  const canPack = Boolean(!error && log.scan && ready(log.scan))
  const demo = source?.kind === 'demo'
  async function pack() {
    if (!source) return
    let blob: Blob
    if (source.kind === 'installed') blob = await installedPackage()
    else {
      const { archive } = await scanProofs(browserReader(source.folder), true)
      if (!archive)
        throw Error(
          'Handoff held. A fresh read found missing or changed files.',
        )
      blob = new Blob([new Uint8Array(archive)], { type: 'application/zip' })
    }
    saveZip(blob)
    setNotice(
      'Checked ZIP prepared with the outgoing files and their SHA-256 receipt.',
    )
  }
  if (!visible) return null
  return (
    <section className="proof-desk" aria-label="Handoff desk">
      <header className="proof-header">
        <div>
          <span className="access-eyebrow">
            <LockKeyhole size={15} /> Local file watch
          </span>
          <h1>Handoff desk</h1>
          <p>
            Catch the wrong version before it goes to the client, printer or
            publisher.
          </p>
        </div>
        {source && (
          <span className="pill neutral">
            {source.kind === 'installed'
              ? 'Local service'
              : demo
                ? 'Practice folder'
                : 'Connected folder'}
          </span>
        )}
      </header>
      {!source ? (
        <div className="desk-start">
          <FolderSearch size={32} />
          <h2>Watch a handoff folder</h2>
          <p>
            Place the signed-off files in <code>approved</code> and the files
            you plan to deliver in <code>outgoing</code>. Use the same
            filenames. TigerRelay checks every pair and holds the ZIP when a
            file changes or goes missing.
          </p>
          <div className="actions">
            <button
              className="button primary"
              disabled={busy || !loaded}
              onClick={() => action(choose)}
            >
              <FolderOpen size={16} /> Choose my folder
            </button>
            <button
              className="button"
              disabled={busy || !loaded}
              onClick={() => action(async () => connect(await openDemo()))}
            >
              Try a practice handoff <ArrowRight size={15} />
            </button>
            <button
              className="textlink"
              onClick={() => {
                const bytes = zipSync({
                  ['approved/' + demoName]: strToU8(approvedCopy),
                  ['outgoing/' + demoName]: strToU8(outgoingCopy),
                })
                saveZip(
                  new Blob([new Uint8Array(bytes)], {
                    type: 'application/zip',
                  }),
                  'TigerRelay-starter-folder.zip',
                )
                setNotice(
                  'Extract the starter ZIP, then choose the folder containing approved and outgoing.',
                )
              }}
            >
              Download starter folder
            </button>
            {installed && (
              <button
                className="button"
                onClick={() => action(async () => connect(localDesk))}
              >
                Open service folder
              </button>
            )}
          </div>
          <p className="muted">
            A connected folder is read-only. Keep TigerRelay open for browser
            checks. The installed service checks its own folder while the
            browser is closed.
          </p>
        </div>
      ) : (
        <>
          <div className="desk-summary">
            <div>
              <span className="access-eyebrow">
                <ScanLine size={16} />{' '}
                {source.kind === 'installed'
                  ? 'Installed folder'
                  : demo
                    ? 'Workshop launch · synthetic files'
                    : source.folder.name}
              </span>
              <h2>
                {error
                  ? 'Check unavailable'
                  : !log.scan
                    ? 'Checking files…'
                    : !count
                      ? 'Waiting for files'
                      : held
                        ? 'Handoff held'
                        : 'Ready to package'}
              </h2>
              <p>
                {error ||
                  (!count
                    ? 'Waiting for files in approved and outgoing.'
                    : held
                      ? held +
                        (held === 1
                          ? ' file needs attention.'
                          : ' files need attention.') +
                        ' Replace the outgoing copy or obtain a new signed-off reference.'
                      : matched +
                        ' of ' +
                        count +
                        ' files match the approved copies byte for byte.')}
              </p>
              <strong>
                {source.kind === 'installed'
                  ? 'The local service checks both folders while it runs.'
                  : 'Checks repeat while TigerRelay is open. Closing the tab pauses this watch.'}
              </strong>
              {folderPath && source.kind === 'installed' && (
                <code className="desk-path">{folderPath}</code>
              )}
            </div>
            <div>
              <button
                className="button primary"
                disabled={busy || !canPack}
                onClick={() =>
                  action(async () => {
                    try {
                      await pack()
                    } finally {
                      setTick((t) => t + 1)
                    }
                  })
                }
              >
                <Download size={16} /> Download checked ZIP
              </button>
              <small>
                {log.scan
                  ? 'Last read ' + displayTime(log.scan.checked)
                  : 'Waiting for a fresh read'}
              </small>
            </div>
          </div>
          <div className="desk-head">
            <h2>Delivery files</h2>
            <button
              className="button"
              disabled={busy}
              onClick={() =>
                action(async () => {
                  if (source.kind === 'installed') await checkInstalledDesk()
                  setTick((t) => t + 1)
                })
              }
            >
              Check now
            </button>
          </div>
          <div className="desk-rows">
            {log.scan?.rows.map((row) => (
              <article key={row.name}>
                <div className="desk-row">
                  <div>
                    <strong>{row.name}</strong>
                    <small>
                      {row.status === 'Matches'
                        ? 'Exact copy'
                        : row.status === 'Changed'
                          ? 'The two copies have different contents'
                          : row.status === 'Missing approval'
                            ? 'Supply the signed-off reference'
                            : 'Add the file to the outgoing folder'}
                    </small>
                  </div>
                  <b
                    className={
                      row.status === 'Matches' ? 'check-ok' : 'check-held'
                    }
                  >
                    {row.status}
                  </b>
                </div>
                {row.status === 'Changed' && (
                  <>
                    {' '}
                    {briefs[sig(row)] && (
                      <p className="desk-brief">{briefs[sig(row)].text}</p>
                    )}
                    {working === row.name && (
                      <p role="status">Reading this change on the device…</p>
                    )}
                    {/\.(txt|csv|md|pdf|jpe?g|png|webp)$/i.test(row.name) && (
                      <button
                        className="textlink"
                        disabled={busy || !!error}
                        onClick={() =>
                          action(async () => {
                            const { id, action: a } = await evidence(
                              source,
                              row,
                            )
                            await openCase(a, id, briefs[sig(row)]?.analysis)
                          })
                        }
                      >
                        Inspect changed copies <ArrowRight size={14} />
                      </button>
                    )}
                  </>
                )}
              </article>
            ))}
          </div>
          {demo && (
            <div className="desk-practice">
              <div>
                <strong>Practice file editor</strong>
                <p>
                  This changes the outgoing flyer in the browser’s private
                  practice folder. The next scheduled check will pick it up.
                </p>
              </div>
              <button
                className="button"
                disabled={busy}
                onClick={() =>
                  action(async () => {
                    const fix = changed.some((r) => r.name === demoName)
                    await demoWrite(
                      (source as Source).folder,
                      'outgoing',
                      demoName,
                      fix ? approvedCopy : outgoingCopy,
                    )
                    setNotice('Practice file saved. Waiting for the watcher.')
                  })
                }
              >
                {changed.some((r) => r.name === demoName)
                  ? 'Save corrected flyer'
                  : 'Save alternate flyer'}
              </button>
            </div>
          )}
          <div className="desk-practice">
            <div>
              <strong>Private change briefs</strong>
              <p>
                Let Firebase AI Logic explain each changed document once on this
                device while the workspace is open. File matching and packaging
                work offline independently.
              </p>
            </div>
            <button
              className="button"
              disabled={busy || !configured}
              onClick={() =>
                action(async () => {
                  if (auto) {
                    enabled.current = false
                    setAuto(false)
                    setWorking('')
                    return
                  }
                  try {
                    setNotice('Preparing the device model…')
                    const a = await import('./firebase-adapter.ts')
                    await a.prepare(() => {})
                    seen.current.clear()
                    enabled.current = true
                    setAuto(true)
                    setNotice(
                      'On-device change briefs enabled for this session.',
                    )
                  } catch (e) {
                    throw Error(providerError(e))
                  }
                })
              }
            >
              {auto ? 'Pause change briefs' : 'Enable on-device briefs'}
            </button>
          </div>
          {!!log.events.length && (
            <details className="desk-history">
              <summary>
                <HistoryIcon size={16} /> Check history ({log.events.length})
              </summary>
              <ol>
                {log.events
                  .slice()
                  .reverse()
                  .map((e, i) => (
                    <li key={i}>
                      <span>{e.text}</span>
                      <small>{displayTime(e.at)}</small>
                    </li>
                  ))}
              </ol>
            </details>
          )}
          <div className="actions">
            <button
              className="button"
              disabled={busy}
              onClick={() => action(choose)}
            >
              <FolderOpen size={14} /> Choose my folder
            </button>
            <button
              className="button"
              disabled={busy}
              onClick={() => action(async () => connect(null))}
            >
              <Pause size={14} />
              {source.kind === 'installed'
                ? 'Leave service view'
                : 'Disconnect folder'}
            </button>
            {source.kind !== 'demo' && (
              <button
                className="textlink"
                onClick={() => action(async () => connect(await openDemo()))}
              >
                Try a practice handoff
              </button>
            )}
          </div>
        </>
      )}
      {(notice || (!source && error)) && (
        <p role="status" className="notice">
          {notice || error}
        </p>
      )}
      <div className="desk-foot">
        <CheckCheck size={15} /> A match confirms identical file contents. The
        person supplying the reference owns the approval.
      </div>
    </section>
  )
}
