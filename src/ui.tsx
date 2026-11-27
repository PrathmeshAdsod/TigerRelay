import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import {
  X,
  BookOpen,
  ArrowUpRight,
  Eye,
  ScanLine,
  Layers3,
  Workflow,
  SlidersHorizontal,
} from 'lucide-react'
export const navigation = [
  { id: 'watch', label: 'Watch', Icon: Eye },
  { id: 'investigate', label: 'Investigate', Icon: ScanLine },
  { id: 'evidence', label: 'Evidence', Icon: Layers3 },
  { id: 'connections', label: 'Connections', Icon: Workflow },
  { id: 'settings', label: 'Settings', Icon: SlidersHorizontal },
]
export const displayDate = (at: string | null) =>
  at
    ? new Intl.DateTimeFormat('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(at))
    : 'Undated'
export const displayTime = (at: string | null) =>
  at
    ? new Intl.DateTimeFormat('en-GB', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
      }).format(new Date(at)) + ' UTC'
    : 'Time unspecified'
export function Brand() {
  return (
    <a className="brand" href="#/" aria-label="TigerRelay home">
      <img alt="" src="/brand/mark.svg" />
      <span>TigerRelay</span>
    </a>
  )
}
export function Pill({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: string
}) {
  return <span className={'pill ' + tone}>{children}</span>
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const previous = document.activeElement as HTMLElement | null
    el.showModal()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = old
      previous?.focus()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      aria-labelledby="dialog-title"
    >
      <div className="modalhead">
        <h2 id="dialog-title">{title}</h2>
        <button
          type="button"
          aria-label="Close dialog"
          className="iconbtn"
          onClick={close}
        >
          <X size={18} />
        </button>
      </div>
      <div className="modalbody">{children}</div>
    </dialog>
  )
}
export function Guide() {
  return (
    <div className="guide">
      <p>
        Use the portable workspace for private browser storage, or run the
        installed profile for a continuously running sample collector.
      </p>
      <h3>Install once</h3>
      <p>Use Node 24.13.0 and npm 11.6.2 in the project directory.</p>
      <pre tabIndex={0}>npm ci{'\n'}npm run build</pre>
      <h3>Open a workspace</h3>
      <pre tabIndex={0}>npm start{'\n'}# http://127.0.0.1:4173</pre>
      <pre tabIndex={0}>
        npm run start:installed{'\n'}# http://127.0.0.1:4317
      </pre>
      <p>
        The two origins keep separate histories. See the project README for the
        review file format and optional Firebase setup.
      </p>
    </div>
  )
}
export function Landing({
  guide,
  first,
}: {
  guide: () => void
  first: string
}) {
  return (
    <div className="landing">
      <header className="landnav">
        <Brand />
        <nav aria-label="Home navigation">
          <button className="quiet" onClick={guide}>
            <BookOpen size={16} />
            Installation guide
          </button>
          <a href="#/watch" className="button small">
            Open workspace
          </a>
        </nav>
      </header>
      <main id="main">
        <section className="hero">
          <div className="herocopy">
            <div className="eyebrow">
              <span className="line" />
              Local-first investigation workspace
            </div>
            <h1>
              Follow the evidence.
              <br />
              <em>Protect what matters.</em>
            </h1>
            <p>
              Trace an administrative change, bring in private context, and
              check what actually happened. One case, from observation to
              outcome.
            </p>
            <div className="actions">
              <a className="button primary" href={'#/investigate/' + first}>
                <ScanLine size={17} />
                Explore demo
              </a>
              <button className="quiet" onClick={guide}>
                Read installation guide <BookOpen size={15} />
              </button>
            </div>
          </div>
          <figure className="tigerstudy">
            <img
              src="/brand/relay-study.svg"
              alt="Violet contour lines form the profile of a tiger."
            />
            <figcaption>
              <span className="line" />
              TigerRelay · Signal study
            </figcaption>
          </figure>
        </section>
        <section className="landingcase">
          <div className="landingintro">
            <div className="eyebrow">Inside the sample workspace</div>
            <h2>
              A change on record.
              <br />
              <em>A question of context.</em>
            </h2>
            <p>
              A maintenance note explains why a change might be expected. Follow
              its evidence trail to see what still needs approval.
            </p>
            <a className="textlink" href="#/watch">
              Browse the case queue <ArrowUpRight size={16} />
            </a>
          </div>
          <a className="dossier" href={'#/investigate/' + first}>
            <div className="dossiertop">
              <span className="eyebrow">
                <span className="signal" />
                Sample case study
              </span>
              <ScanLine size={22} />
            </div>
            <h3>Administrative change</h3>
            <div className="miniflow">
              <span>
                <i />
                Observation
              </span>
              <span>
                <i />
                Private context
              </span>
              <span>
                <i />
                Review
              </span>
            </div>
            <div className="dossierfoot">
              <span>Explore the investigation</span>
              <ArrowUpRight size={17} />
            </div>
          </a>
        </section>
      </main>
      <footer className="landfooter">
        <Brand />
        <span>Local evidence · Human review</span>
      </footer>
    </div>
  )
}
