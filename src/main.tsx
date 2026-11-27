import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  ChevronRight,
  HardDrive,
  Menu,
  Shield,
  LockKeyhole,
  X,
} from 'lucide-react'
import '@fontsource-variable/dm-sans/wght.css'
import '@fontsource/instrument-serif/latin-400.css'
import '@fontsource/instrument-serif/latin-400-italic.css'
import './styles.css'
import type { Workspace, Case, Action } from './domain.ts'
import { currentReview } from './domain.ts'
import type { Op } from './operations.ts'
import { installed, readWorkspace, commit } from './store.ts'
import { Brand, Guide, Landing, Modal, navigation } from './ui.tsx'
import Investigation from './Investigation.tsx'
import type { Sheet } from './Investigation.tsx'
import {
  Annotation,
  Relay,
  Handoff,
  ImportForm,
  ReviewForm,
} from './CaseSheets.tsx'
import {
  Watch,
  EvidenceView,
  Connections,
  Settings,
} from './WorkspaceViews.tsx'
function parts() {
  return location.hash.slice(1).split('/').filter(Boolean)
}
function App() {
  const [[route = 'home', routeId], setRoute] = useState(parts),
    [workspace, setWorkspace] = useState<Workspace | null>(null),
    [selected, setSelected] = useState(''),
    [sheet, setSheet] = useState<Sheet>(null),
    [overlayCase, setOverlayCase] = useState<Case | undefined>(),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [menu, setMenu] = useState(false),
    [online, setOnline] = useState(navigator.onLine),
    [offlineReady, setOfflineReady] = useState(false),
    [reachable, setReachable] = useState(true)
  const mutation = useRef(false),
    current = useRef(workspace)
  current.current = workspace
  const menuTrigger = useRef<HTMLButtonElement>(null),
    railRef = useRef<HTMLElement>(null)
  useEffect(() => {
    if (!menu) return
    const rail = railRef.current
    const links = Array.from(
      rail?.querySelectorAll<HTMLElement>('a,button') ?? [],
    ).filter((el) => el.offsetParent !== null)
    links[0]?.focus()
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenu(false)
      if (e.key === 'Tab') {
        if (e.shiftKey && document.activeElement === links[0]) {
          e.preventDefault()
          links.at(-1)?.focus()
        } else if (!e.shiftKey && document.activeElement === links.at(-1)) {
          e.preventDefault()
          links[0]?.focus()
        }
      }
    }
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
      menuTrigger.current?.focus()
    }
  }, [menu])
  const remember = (key: string, v: string) => {
    try {
      localStorage.setItem('tigerrelay:' + key, v)
    } catch {}
  }
  const recall = (key: string) => {
    try {
      return localStorage.getItem('tigerrelay:' + key) ?? ''
    } catch {
      return ''
    }
  }
  const c =
    workspace?.cases.find((v) => v.id === (routeId ?? recall('case'))) ??
    workspace?.cases[0]
  const refresh = async () => {
    try {
      const w = await readWorkspace()
      setReachable(true)
      setWorkspace((prev) =>
        !prev || prev.generation <= w.generation ? w : prev,
      )
    } catch (e) {
      setReachable(false)
      setMessage(e instanceof Error ? e.message : 'Cannot read workspace.')
    }
  }
  useEffect(() => {
    void refresh()
    const navigate = () => {
      const next = parts()
      setRoute(next)
      setMenu(false)
      setSheet(null)
      setMessage('')
      window.scrollTo(0, 0)
      if (next[0] === 'investigate' && next[1]) remember('case', next[1])
    }
    const connection = () => setOnline(navigator.onLine)
    window.addEventListener('hashchange', navigate)
    window.addEventListener('focus', refresh)
    window.addEventListener('online', connection)
    window.addEventListener('offline', connection)
    let interval: ReturnType<typeof setInterval> | undefined
    if (installed) interval = setInterval(refresh, 5000)
    if (import.meta.env.PROD && !installed && 'serviceWorker' in navigator) {
      void navigator.serviceWorker
        .register('/sw.js')
        .then(() => navigator.serviceWorker.ready)
        .then(() => setOfflineReady(true))
        .catch(() => setOfflineReady(false))
    }
    return () => {
      window.removeEventListener('hashchange', navigate)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', connection)
      window.removeEventListener('offline', connection)
      clearInterval(interval)
    }
  }, [])
  useEffect(() => {
    if (route === 'investigate' && routeId && c?.id === routeId)
      remember('case', routeId)
  }, [route, routeId, c?.id])
  useEffect(() => {
    document.title =
      (route === 'home'
        ? 'Follow the evidence'
        : route === 'investigate'
          ? (c?.title ?? 'Investigation')
          : (navigation.find((n) => n.id === route)?.label ?? 'Workspace')) +
      ' · TigerRelay'
  }, [route, c?.title])
  function open(which: Sheet) {
    setMessage('')
    setOverlayCase(c)
    setSheet(which)
  }
  function close() {
    if (!mutation.current) {
      setSheet(null)
      setMessage('')
    }
  }
  async function run(operation: Op, target = c) {
    if (mutation.current || !current.current) return false
    mutation.current = true
    setBusy(true)
    setMessage('')
    try {
      const s = await commit({
        generation: current.current.generation,
        caseId: target?.id ?? '',
        revision: target?.revision ?? 0,
        operation,
      })
      setWorkspace(s)
      current.current = s
      return true
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Operation failed.'
      setMessage(
        msg.length < 240
          ? msg
          : 'Input could not be validated. Check the file or field values.',
      )
      await refresh()
      return false
    } finally {
      setBusy(false)
      mutation.current = false
    }
  }
  const act = (a: Action) => run({ kind: 'action', action: a }, overlayCase)
  async function sourceOp(kind: 'write-sample' | 'read-sample') {
    if (!c) return
    const r = currentReview(c)
    if (r && (await run({ kind, reviewId: r.id })))
      setMessage(
        kind === 'write-sample'
          ? 'Sample register updated. Read it separately to check the outcome.'
          : 'Independent read recorded. See Decision & verification.',
      )
  }
  const first =
    workspace?.cases.find((v) => v.id === 'TR-001')?.id ??
    workspace?.cases[0]?.id ??
    'TR-001'
  const activeNav = navigation.find((n) => n.id === route)
  const sheetTitle: Record<Exclude<Sheet, null>, string> = {
    guide: 'Installation guide',
    review: 'Review this case',
    annotate: 'Add private annotation',
    relay: 'Intelligence relay',
    handoff: 'Review handoff',
    import: 'Import observation',
    reset: 'Reset this workspace?',
    delete: 'Delete this case?',
  }
  return (
    <>
      <a
        href="#main"
        className="skip"
        onClick={(e) => {
          e.preventDefault()
          const el = document.getElementById('main')
          el?.setAttribute('tabindex', '-1')
          el?.focus()
        }}
      >
        Skip to content
      </a>
      {route === 'home' ? (
        <Landing guide={() => open('guide')} first={first} />
      ) : (
        <div className="shell">
          {menu && (
            <button
              aria-label="Dismiss navigation"
              className="scrim"
              onClick={() => setMenu(false)}
            />
          )}
          <aside
            id="workspace-rail"
            ref={railRef}
            role={menu ? 'dialog' : undefined}
            aria-label={menu ? 'Workspace menu' : undefined}
            aria-modal={menu || undefined}
            className={menu ? 'rail shown' : 'rail'}
          >
            <div className="railbrand">
              <Brand />
              <button
                className="mobile iconbtn"
                aria-label="Close navigation"
                onClick={() => setMenu(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="spaceid">
              <span className="workspaceglyph">
                <LayersIcon />
              </span>
              <div>
                <strong>
                  {installed ? 'Installed workspace' : 'Local workspace'}
                </strong>
                <small>
                  {installed ? 'SQLite profile' : 'Browser profile'}
                </small>
              </div>
            </div>
            <div className="navlabel">Workspace</div>
            <nav aria-label="Workspace navigation">
              {navigation.map(({ id, label, Icon }) => (
                <a
                  key={id}
                  aria-current={route === id ? 'page' : undefined}
                  href={
                    '#/' + id + (id === 'investigate' && c ? '/' + c.id : '')
                  }
                  onClick={() => setMenu(false)}
                  className={route === id ? 'navitem active' : 'navitem'}
                >
                  <Icon size={18} />
                  {label}
                  {id === 'investigate' && route === id && (
                    <span className="navmarker" />
                  )}
                </a>
              ))}
            </nav>
            <div className="railfoot">
              <button
                className="navitem"
                onClick={() => {
                  setMenu(false)
                  open('guide')
                }}
              >
                <BookOpen size={17} />
                Installation guide
              </button>
              <div className="localfoot">
                <span className="featureicon tiny">
                  <LockKeyhole size={15} />
                </span>
                <div>
                  <strong>Device storage</strong>
                  <small>{installed ? 'SQLite' : 'IndexedDB'}</small>
                </div>
              </div>
            </div>
          </aside>
          <div className="work" inert={menu}>
            <header className="topbar">
              <button
                className="mobile iconbtn"
                onClick={() => setMenu(true)}
                ref={menuTrigger}
                aria-controls="workspace-rail"
                aria-expanded={menu}
                aria-label="Open navigation"
              >
                <Menu size={20} />
              </button>
              <div className="crumb">
                <span>Workspace</span>
                <ChevronRight size={13} />
                <strong>{activeNav?.label ?? 'Unknown view'}</strong>
              </div>
              <span className="mode">
                <i />
                {installed && !reachable
                  ? 'Service offline'
                  : !online
                    ? 'Offline'
                    : installed
                      ? 'Installed profile'
                      : 'Portable profile'}
              </span>
            </header>
            <main id="main" className="canvas" tabIndex={-1}>
              {!sheet && message && (
                <div className="notice" role="status">
                  {message}
                  <button
                    aria-label="Dismiss message"
                    onClick={() => setMessage('')}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
              {!workspace ? (
                <div className="empty">
                  <HardDrive />
                  <h2>Opening local storage</h2>
                  <button className="button" onClick={refresh}>
                    Retry
                  </button>
                </div>
              ) : route === 'watch' ? (
                <Watch s={workspace} />
              ) : route === 'investigate' ? (
                c && (!routeId || routeId === c.id) ? (
                  <Investigation
                    key={c.id}
                    c={c}
                    open={open}
                    selected={
                      c.records.some((v) => v.id === selected)
                        ? selected
                        : recall('evidence:' + c.id)
                    }
                    setSelected={(id) => {
                      setSelected(id)
                      remember('evidence:' + c.id, id)
                    }}
                    sourceOp={sourceOp}
                    busy={busy}
                    reachable={reachable}
                  />
                ) : (
                  <div className="empty">
                    <h2>Case unavailable</h2>
                    <a className="button" href="#/watch">
                      Open Watch
                    </a>
                  </div>
                )
              ) : route === 'evidence' ? (
                <EvidenceView
                  s={workspace}
                  open={open}
                  pick={(caseId, id) => {
                    setSelected(id)
                    remember('evidence:' + caseId, id)
                    location.hash = '/investigate/' + caseId
                  }}
                />
              ) : route === 'connections' ? (
                <Connections
                  s={workspace}
                  open={open}
                  refresh={refresh}
                  loadSample={async (id) => {
                    if (
                      await run({
                        kind: 'action',
                        action: { type: 'load-sample', sampleId: id },
                      })
                    )
                      location.hash = '/investigate/' + id
                  }}
                />
              ) : route === 'settings' ? (
                <Settings
                  s={workspace}
                  c={c}
                  open={open}
                  offlineReady={offlineReady}
                />
              ) : (
                <div className="empty">
                  <h2>View unavailable</h2>
                  <a className="button" href="#/watch">
                    Open Watch
                  </a>
                </div>
              )}
            </main>
          </div>
        </div>
      )}
      {sheet && (
        <Modal title={sheetTitle[sheet]} close={close}>
          {message && (
            <div role="status" className="notice">
              {message}
            </div>
          )}
          {sheet === 'guide' ? (
            <Guide />
          ) : sheet === 'import' ? (
            <ImportForm act={act} done={close} />
          ) : sheet === 'reset' || sheet === 'delete' ? (
            <>
              <p>
                {sheet === 'reset'
                  ? 'This permanently removes your current case history, private imports, notes and synthetic outcomes, then restores the bundled cases.'
                  : 'This permanently removes ' +
                    overlayCase?.id +
                    ' and its stored decisions from this profile.'}
              </p>
              <div className="actions">
                <button className="button" onClick={close}>
                  Keep data
                </button>
                <button
                  className="button danger"
                  onClick={async () => {
                    if (
                      await run(
                        sheet === 'reset'
                          ? { kind: 'reset' }
                          : { kind: 'action', action: { type: 'delete' } },
                        overlayCase,
                      )
                    ) {
                      for (const key of Object.keys(sessionStorage)) {
                        if (
                          key.startsWith('tigerrelay:') &&
                          (sheet === 'reset' ||
                            key.includes(':' + overlayCase?.id))
                        )
                          sessionStorage.removeItem(key)
                      }
                      close()
                      location.hash = '/watch'
                    }
                  }}
                >
                  {sheet === 'reset' ? 'Reset workspace' : 'Delete case'}
                </button>
              </div>
            </>
          ) : overlayCase ? (
            sheet === 'review' ? (
              <ReviewForm c={overlayCase} act={act} done={close} />
            ) : sheet === 'annotate' ? (
              <Annotation c={overlayCase} act={act} done={close} />
            ) : sheet === 'relay' ? (
              <Relay c={overlayCase} act={act} />
            ) : (
              <Handoff c={overlayCase} act={act} done={close} />
            )
          ) : null}
        </Modal>
      )}
    </>
  )
}
function LayersIcon() {
  return <Shield size={19} strokeWidth={1.6} />
}
createRoot(document.getElementById('root')!).render(<App />)
