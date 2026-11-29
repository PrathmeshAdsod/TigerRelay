import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import {
  BookOpen,
  ChevronRight,
  HardDrive,
  Menu,
  Plus,
  LockKeyhole,
  X,
} from 'lucide-react'
import '@fontsource-variable/dm-sans/wght.css'
import './styles.css'
import './workspace.css'
import './overview.css'
import './stories.css'
import './proofs.css'
import './changes.css'
import ChangeRooms from './ChangeRooms.tsx'
import { roomDemoId } from './change-room.ts'
import ProofDesk from './ProofDesk.tsx'
import type { Workspace, Case, Action } from './domain.ts'
import { currentReview, samples } from './domain.ts'
import { hostingId } from './hosting-evidence.ts'
import type { Op } from './operations.ts'
import { installed, readWorkspace, commit } from './store.ts'
import { Brand, Guide, Modal, navigation } from './ui.tsx'
import Overview from './Overview.tsx'
import SecurityWatch from './SecurityWatch.tsx'
import { exposureId, readExposure } from './exposure.ts'
import { readInstalledExposure } from './store.ts'
import { connectInventoryFile, readInventoryFile } from './private-inventory.ts'
import { AccessImport } from './AccessReview.tsx'
import { accessDemoId } from './access-review.ts'
import { StoryForm } from './StoryReview.tsx'
import { storyFor } from './stories.ts'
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
    [reviewSources, setReviewSources] = useState<string[]>(),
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
        ? 'Security watch'
        : route === 'investigate'
          ? routeId && c?.id !== routeId
            ? routeId === accessDemoId
              ? 'AWS access investigation'
              : 'Investigation'
            : (c?.title ?? 'Investigation')
          : (navigation.find((n) => n.id === route)?.label ?? 'Workspace')) +
      ' · TigerRelay'
  }, [route, routeId, c?.id, c?.title])
  function open(which: Sheet, pair?: string[]) {
    setReviewSources(pair)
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
  const readingExposure = useRef(false)
  async function inspectExposure(
    reviewId: string | null = null,
    targetId = exposureId,
    identifyBuild = false,
  ) {
    if (readingExposure.current || mutation.current || !current.current) return
    readingExposure.current = true
    mutation.current = true
    setBusy(true)
    setMessage('')
    try {
      if (targetId === 'pick') targetId = await connectInventoryFile()
      const existing = current.current.cases.find(
        (item) => item.id === targetId,
      )
      const revision = existing?.revision ?? 0
      const updated = installed
        ? await readInstalledExposure(reviewId, revision)
        : await commit({
            generation: current.current.generation,
            caseId: targetId,
            revision,
            operation: {
              kind: 'action',
              action: {
                type: 'exposure-read',
                reading:
                  targetId === exposureId
                    ? await readExposure(
                        undefined,
                        'Release inventory',
                        identifyBuild ||
                          Boolean(
                            existing?.exposure?.deployment &&
                            existing.exposure.deployment.status !== 'pending',
                          ),
                      )
                    : await readExposure(
                        () => readInventoryFile(targetId),
                        'Connected lockfile',
                      ),
                reviewId,
              },
            },
          })
      current.current = updated
      setWorkspace(updated)
      location.hash = '/investigate/' + targetId
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError'))
        setMessage(e instanceof Error ? e.message : 'Source read unavailable.')
      await refresh()
    } finally {
      readingExposure.current = false
      mutation.current = false
      setBusy(false)
    }
  }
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
  const activeNav = navigation.find((n) => n.id === route)
  const sheetTitle: Record<Exclude<Sheet, null>, string> = {
    'new-story': 'Start a private case',
    'story-source': 'Add evidence to this case',
    'access-import': 'Compare access records',
    'access-ticket': 'Compare another ticket',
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
            <Brand navigate={() => setMenu(false)} />
            <button
              className="mobile iconbtn"
              aria-label="Close navigation"
              onClick={() => setMenu(false)}
            >
              <X size={18} />
            </button>
          </div>
          <nav aria-label="Workspace navigation">
            {navigation
              .filter(
                (n) =>
                  !['changes', 'proofs'].includes(n.id) ||
                  ['changes', 'proofs', 'tools'].includes(route),
              )
              .map(({ id, label, Icon }) => (
                <a
                  key={id}
                  aria-label={label}
                  title={label}
                  aria-current={route === id ? 'page' : undefined}
                  href={
                    id === 'home'
                      ? '#/'
                      : '#/' +
                        id +
                        (id === 'investigate' && c ? '/' + c.id : '')
                  }
                  onClick={() => setMenu(false)}
                  className={route === id ? 'navitem active' : 'navitem'}
                >
                  <Icon size={20} />
                  <span className="navname">{label}</span>
                </a>
              ))}
          </nav>
          <div className="railfoot">
            <button
              className="navitem"
              aria-label="Installation guide"
              title="Installation guide"
              onClick={() => {
                setMenu(false)
                open('guide')
              }}
            >
              <BookOpen size={17} />
              <span className="navname">Installation guide</span>
            </button>
            <a
              className="devicebadge"
              href="#/settings"
              onClick={() => setMenu(false)}
              aria-label="Device storage settings"
              title={
                installed ? 'SQLite device storage' : 'Browser device storage'
              }
            >
              <LockKeyhole size={16} />
            </a>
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
              <a className="wordmark" href="#/">
                <img src="/brand/spiral.svg" alt="" width="27" height="27" />
                TigerRelay
              </a>
              <ChevronRight size={13} />
              <strong>
                {activeNav?.label ??
                  (route === 'tools' ? 'Previous workspaces' : 'Workspace')}
              </strong>
            </div>
            <div className="mast-actions">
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
              {route === 'home' && (
                <button
                  className="button primary import-top"
                  aria-label="Import security event"
                  onClick={() => open('import')}
                >
                  <Plus size={16} />
                  <span>Import security event</span>
                </button>
              )}
            </div>
          </header>
          <main id="main" className="canvas" tabIndex={-1}>
            {workspace && (
              <ProofDesk
                visible={route === 'proofs'}
                openCase={async (action, id, analysis) => {
                  if (!(await run({ kind: 'action', action }))) return false
                  const target = current.current?.cases.find(
                    (item) => item.id === id,
                  )
                  if (
                    analysis &&
                    target &&
                    target.revision === analysis.revision &&
                    !target.analyses.some(
                      (item) =>
                        item.route === 'local' && item.input === analysis.input,
                    )
                  ) {
                    if (
                      !(await run(
                        {
                          kind: 'action',
                          action: { type: 'analysis', analysis },
                        },
                        target,
                      ))
                    )
                      return false
                  }
                  location.hash = '/investigate/' + id
                  return true
                }}
              />
            )}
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
            ) : route === 'proofs' ? null : route === 'changes' ? (
              <ChangeRooms
                key={routeId ?? 'index'}
                rooms={workspace.changeRooms ?? []}
                id={routeId}
                message={message}
                commit={(command) => run({ kind: 'change', command })}
              />
            ) : route === 'home' ? (
              <SecurityWatch
                workspace={workspace}
                busy={busy}
                read={() => void inspectExposure()}
                connect={() => void inspectExposure(null, 'pick')}
                openPrivateCase={() => open('new-story')}
                openFiles={() => open('access-import')}
                openExample={async () => {
                  if (
                    await run({
                      kind: 'action',
                      action: { type: 'open-access-example' },
                    })
                  )
                    location.hash = '/investigate/' + accessDemoId
                }}
              />
            ) : route === 'tools' ? (
              <Overview
                workspace={workspace}
                openVenue={async () => {
                  if (await run({ kind: 'change', command: { type: 'demo' } }))
                    location.hash = '/changes/' + roomDemoId
                }}
                newCase={() => open('new-story')}
                openStory={async (id) => {
                  if (
                    await run({
                      kind: 'action',
                      action: { type: 'open-story', id },
                    })
                  )
                    location.hash = '/investigate/' + id
                }}
                openFiles={() => open('access-import')}
                openExample={async () => {
                  if (
                    await run({
                      kind: 'action',
                      action: { type: 'open-access-example' },
                    })
                  )
                    location.hash = '/investigate/' + accessDemoId
                }}
              />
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
                  inspectExposure={(reviewId, identifyBuild) =>
                    inspectExposure(reviewId, c.id, identifyBuild)
                  }
                  saveAction={(action) => run({ kind: 'action', action }, c)}
                  busy={busy}
                  reachable={reachable}
                />
              ) : (
                <div className="empty">
                  {routeId && storyFor(routeId) ? (
                    <>
                      <h1>{storyFor(routeId)!.question}</h1>
                      <p>
                        Open the synthetic example in this browser to compare
                        the sources.
                      </p>
                    </>
                  ) : routeId === exposureId ? (
                    <>
                      <h1>PDF reader exposure</h1>
                      <p>
                        Read the published advisory and component inventory to
                        open this investigation.
                      </p>
                    </>
                  ) : routeId === accessDemoId ? (
                    <>
                      <h1>Was this production access approved?</h1>
                      <p>
                        Compare an AWS grant with its change ticket, then decide
                        what to ask the owner. This example uses synthetic
                        records.
                      </p>
                    </>
                  ) : (
                    <h2>Case unavailable</h2>
                  )}
                  {routeId && storyFor(routeId) ? (
                    <button
                      className="button primary"
                      onClick={() =>
                        run({
                          kind: 'action',
                          action: { type: 'open-story', id: routeId },
                        })
                      }
                    >
                      Open example
                    </button>
                  ) : routeId === exposureId ? (
                    <button
                      className="button primary"
                      disabled={busy}
                      onClick={() => inspectExposure()}
                    >
                      Check PDF reader
                    </button>
                  ) : routeId === accessDemoId ? (
                    <button
                      className="button primary"
                      onClick={() =>
                        run({
                          kind: 'action',
                          action: { type: 'open-access-example' },
                        })
                      }
                    >
                      Open synthetic investigation
                    </button>
                  ) : routeId === hostingId ? (
                    <button
                      className="button primary"
                      onClick={() =>
                        run({
                          kind: 'action',
                          action: { type: 'load-release' },
                        })
                      }
                    >
                      Open deployment case
                    </button>
                  ) : (
                    samples.some((sample) => sample.case_id === routeId) && (
                      <button
                        className="button primary"
                        onClick={() =>
                          run({
                            kind: 'action',
                            action: { type: 'load-sample', sampleId: routeId },
                          })
                        }
                      >
                        Load practice case
                      </button>
                    )
                  )}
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
      {sheet && (
        <Modal title={sheetTitle[sheet]} close={close}>
          {message && (
            <div role="status" className="notice">
              {message}
            </div>
          )}
          {sheet === 'new-story' || sheet === 'story-source' ? (
            <StoryForm
              save={act}
              existing={sheet === 'story-source' ? overlayCase : undefined}
              done={(id) => {
                close()
                location.hash = '/investigate/' + id
              }}
            />
          ) : sheet === 'access-import' || sheet === 'access-ticket' ? (
            <AccessImport
              save={act}
              event={
                sheet === 'access-ticket'
                  ? overlayCase?.access?.event
                  : undefined
              }
              done={(id) => {
                close()
                location.hash = '/investigate/' + id
              }}
            />
          ) : sheet === 'guide' ? (
            <Guide />
          ) : sheet === 'import' ? (
            <ImportForm act={act} done={close} />
          ) : sheet === 'reset' || sheet === 'delete' ? (
            <>
              <p>
                {sheet === 'reset'
                  ? 'This permanently removes your current history, imports and notes, then opens the recorded deployment change.'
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
              <ReviewForm
                c={overlayCase}
                act={act}
                done={close}
                pair={reviewSources}
              />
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
createRoot(document.getElementById('root')!).render(<App />)
