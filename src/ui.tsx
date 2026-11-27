import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import {
  X,
  LayoutGrid,
  GitBranch,
  FolderCheck,
  Eye,
  ScanLine,
  Layers3,
  Workflow,
  SlidersHorizontal,
} from 'lucide-react'
export const navigation = [
  { id: 'home', label: 'Security watch', Icon: LayoutGrid },
  { id: 'changes', label: 'Change rooms', Icon: GitBranch },
  { id: 'proofs', label: 'Handoff desk', Icon: FolderCheck },
  { id: 'watch', label: 'Case queue', Icon: Eye },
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
export function Brand({ navigate }: { navigate: () => void }) {
  return (
    <a
      className="brand"
      href="#/"
      aria-label="TigerRelay home"
      onClick={navigate}
    >
      <img alt="" src="/brand/spiral.svg" />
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
        installed profile to monitor the project’s PDF reader inventory and
        public deployment policy with Chrome closed.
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
