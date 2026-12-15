import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { IconPlus } from '../../components/Icons'
import { TagPicker } from '../../components/TagBits'
import { Sheet } from '../../components/ui'
import { useToast } from '../../components/toast-context'
import { useData } from '../../data/data-context'
import { todayKey, validDay } from '../../lib/dates'
import { uid } from '../../lib/ids'
import { CaptureContext, useCapture } from './capture-context'
import type { CaptureType } from './capture-context'

type Draft = { id: string; text: string; body?: string; tag: string | null; date: string; type?: CaptureType; subject?: string }

function loadDraft(key: string | null, date: string, initialType: CaptureType, subject?: string): Draft {
  try {
    const saved = JSON.parse((key ? sessionStorage.getItem(key) : null) ?? 'null') as Draft | null
    if (saved && typeof saved.id === 'string' && typeof saved.text === 'string' && validDay(saved.date)
      && (saved.body === undefined || typeof saved.body === 'string')) {
      const type = saved.type === 'task' || saved.type === 'idea' || saved.type === 'note'
        ? saved.type : saved.body ? 'note' : initialType
      return { ...saved, type }
    }
  } catch { /* Storage may be unavailable in private browsing. */ }
  return { id: uid(), text: '', tag: null, date, type: initialType, subject }
}

function Composer({ initialType, date, close, draftKey, subject, opener }: {
  initialType: CaptureType; date: string; close: () => void; draftKey: string | null; subject?: string; opener: HTMLElement | null
}) {
  const [draft, setDraft] = useState(() => loadDraft(draftKey, date, initialType, subject))
  const type = draft.type ?? initialType
  const [pending, setPending] = useState(false)
  const [closing, setClosing] = useState(false)
  const [error, setError] = useState('')
  const busy = useRef(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false }
  }, [])
  const { execute } = useData()
  const toast = useToast()

  function change(patch: Partial<Draft>) {
    const next = { ...draft, ...patch }
    setDraft(next)
    try { if (draftKey) sessionStorage.setItem(draftKey, JSON.stringify(next)) } catch { /* Keep input editable. */ }
  }

  function finish() {
    if (draftKey) try {
      // A slow save may finish after Back and a new capture.
      const saved = sessionStorage.getItem(draftKey)
      if (saved === JSON.stringify(draft) || (!busy.current && mounted.current)) sessionStorage.removeItem(draftKey)
    } catch { /* Storage may be unavailable. */ }
    if (!mounted.current) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) close()
    else setClosing(true)
  }

  const closeAfterMotion = useEffectEvent(close)
  useEffect(() => {
    if (!closing) return
    const timeout = window.setTimeout(() => closeAfterMotion(), 300)
    return () => window.clearTimeout(timeout)
  }, [closing])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy.current || closing) return
    const text = draft.text.trim()
    const body = draft.body?.trim() ?? ''
    if ((!text && !(type === 'note' && body)) || !validDay(draft.date)) {
      setError('Enter a title or idea and choose a valid date.')
      return
    }
    busy.current = true
    setPending(true)
    setError('')
    change({})
    const now = new Date().toISOString()
    const shared = { id: draft.id, tag_id: draft.tag, created_at: now }
    try {
      if (type === 'note') {
        await execute({ kind: 'insertOnce', table: 'notes', row: {
          ...shared, title: text, body, note_date: draft.date, updated_at: now,
        } })
      } else await execute(type === 'task'
        ? { kind: 'insertOnce', table: 'tasks', row: {
          ...shared, title: text, notes: null, scheduled_date: draft.date, done: false, done_at: null, routine_id: null,
          ...(draft.subject ? { study_subject_id: draft.subject } : {}),
        } }
        : { kind: 'insertOnce', table: 'ideas', row: {
          ...shared, content: text, captured_date: todayKey(), scheduled_date: draft.date === todayKey() ? null : draft.date,
          converted_task_id: null, archived_at: null,
        } })
      if (mounted.current) toast(type === 'task' ? 'Task added' : type === 'note' ? 'Note saved' : 'Idea saved')
      finish()
    } catch (failure) {
      setError(failure && typeof failure === 'object' && 'message' in failure
        ? String(failure.message) : 'Couldn’t save. Try again.')
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  return <Sheet open presentation="capture" closing={closing} returnFocus={opener}
    onClose={() => { if (!busy.current && !closing) finish() }} title="Quick capture">
    <form className="momentum-form" onSubmit={(event) => { void submit(event) }}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.nativeEvent.isComposing) return
        event.preventDefault()
        if (!event.repeat && !busy.current) event.currentTarget.requestSubmit()
      }}>
      <div className="momentum-segment" aria-label="Capture type">
        {(['task', 'note', 'idea'] as const).map((kind) => <button type="button" key={kind}
          aria-pressed={type === kind} disabled={pending || closing} onClick={() => change({ type: kind })}>
          {kind[0].toUpperCase() + kind.slice(1)}
        </button>)}
      </div>
      <div key={type} className="capture-fields" data-capture-type={type}>
        <label>{type === 'task' ? 'Task title' : type === 'note' ? 'Note title' : 'Idea'}
          <textarea value={draft.text} required={type !== 'note'} disabled={pending || closing}
            placeholder={type === 'idea' ? 'What’s on your mind?' : type === 'task' ? 'What needs doing?' : 'Optional title'}
            onChange={(event) => change({ text: event.target.value })} />
        </label>
        {type === 'note' && <label>Note text<textarea value={draft.body ?? ''} disabled={pending || closing}
          onChange={(event) => change({ body: event.target.value })} /></label>}
      </div>
      <label>Scheduled for <input type="date" required value={draft.date} disabled={pending || closing} onChange={(event) => change({ date: event.target.value })} /></label>
      <TagPicker value={draft.tag} onChange={(tag) => { if (!pending && !closing) change({ tag }) }} />
      {error && <p role="alert" className="form-error">{error}</p>}
      <button className="momentum-action" type="submit" aria-keyshortcuts="Control+Enter Meta+Enter"
        title="Save with Ctrl+Enter or ⌘+Enter" disabled={pending || closing}>{pending ? 'Saving…' : type === 'task' ? 'Save task' : type === 'note' ? 'Save note' : 'Save idea'}</button>
    </form>
  </Sheet>
}

export function CaptureProvider({ children }: { children: ReactNode }) {
  const { owner, mode } = useData()
  const location = useLocation()
  const navigate = useNavigate()
  const query = new URLSearchParams(location.search)
  const type = query.get('capture')
  const proposedDate = query.get('captureDate')
  const proposedSubject = query.get('captureSubject')
  const opener = useRef<HTMLElement | null>(null)
  const open = useCallback((kind: CaptureType = 'task', date = todayKey(), subject?: string, trigger?: HTMLElement) => {
    if (type === 'task' || type === 'note' || type === 'idea') return
    opener.current = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
    const next = new URLSearchParams(location.search)
    next.set('capture', kind)
    next.set('captureDate', date)
    if (subject) next.set('captureSubject', subject)
    else next.delete('captureSubject')
    void navigate({ pathname: location.pathname, search: next.toString() }, { state: { capture: true } })
  }, [location.pathname, location.search, navigate, type])

  function close() {
    if (location.state?.capture) void navigate(-1)
    else {
      query.delete('capture')
      query.delete('captureDate')
      query.delete('captureSubject')
      void navigate({ pathname: location.pathname, search: query.toString() }, { replace: true })
    }
  }

  return <CaptureContext.Provider value={open}>
    {children}
    {(type === 'task' || type === 'idea' || type === 'note') && <Composer
      initialType={type} date={validDay(proposedDate) ? proposedDate : todayKey()}
      draftKey={mode === 'demo' ? null : `sb.capture.${owner}`} close={close} subject={proposedSubject ?? undefined} opener={opener.current}
    />}
  </CaptureContext.Provider>
}

export function CaptureFAB() {
  const capture = useCapture()
  const location = useLocation()
  const date = new URLSearchParams(location.search).get('date')
  return <button type="button" className="momentum-capture" aria-label="Quick capture"
    onClick={(event) => capture('task', validDay(date) ? date : todayKey(), undefined, event.currentTarget)}>
    <IconPlus size={18} /><span>Capture</span>
  </button>
}
