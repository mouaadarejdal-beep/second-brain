import { useCallback, useRef, useState } from 'react'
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

type Draft = { id: string; text: string; tag: string | null; date: string }

function loadDraft(key: string, date: string): Draft {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Draft | null
    if (saved && typeof saved.id === 'string' && typeof saved.text === 'string' && validDay(saved.date)) return saved
  } catch { /* Storage may be unavailable in private browsing. */ }
  return { id: uid(), text: '', tag: null, date }
}

function Composer({ initialType, date, close, draftKey }: {
  initialType: CaptureType; date: string; close: () => void; draftKey: string
}) {
  const [type, setType] = useState(initialType)
  const [draft, setDraft] = useState(() => loadDraft(draftKey, date))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const busy = useRef(false)
  const { execute } = useData()
  const toast = useToast()

  function change(patch: Partial<Draft>) {
    const next = { ...draft, ...patch }
    setDraft(next)
    try { sessionStorage.setItem(draftKey, JSON.stringify(next)) } catch { /* Keep input editable. */ }
  }

  function finish() {
    try { sessionStorage.removeItem(draftKey) } catch { /* Storage may be unavailable. */ }
    close()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy.current) return
    const text = draft.text.trim()
    if (!text || !validDay(draft.date)) {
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
      await execute(type === 'task'
        ? { kind: 'insertOnce', table: 'tasks', row: {
          ...shared, title: text, notes: null, scheduled_date: draft.date, done: false, done_at: null, routine_id: null,
        } }
        : { kind: 'insertOnce', table: 'ideas', row: {
          ...shared, content: text, captured_date: todayKey(), scheduled_date: draft.date === todayKey() ? null : draft.date,
          converted_task_id: null, archived_at: null,
        } })
      toast(type === 'task' ? 'Task added' : 'Idea saved')
      finish()
    } catch (failure) {
      setError(failure && typeof failure === 'object' && 'message' in failure
        ? String(failure.message) : 'Couldn’t save. Try again.')
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  return <Sheet open onClose={() => { if (!busy.current) finish() }} title="Quick capture">
    <form className="momentum-form" onSubmit={(event) => { void submit(event) }}>
      <div className="momentum-segment" aria-label="Capture type">
        <button type="button" aria-pressed={type === 'task'} disabled={pending} onClick={() => setType('task')}>Task</button>
        <button type="button" aria-pressed={type === 'idea'} disabled={pending} onClick={() => setType('idea')}>Idea</button>
      </div>
      <label>{type === 'task' ? 'Task title' : 'Idea'}
        <textarea value={draft.text} autoFocus required disabled={pending} placeholder={type === 'idea' ? 'What’s on your mind?' : 'What needs doing?'}
          onChange={(event) => change({ text: event.target.value })} />
      </label>
      <label>Scheduled for <input type="date" required value={draft.date} disabled={pending} onChange={(event) => change({ date: event.target.value })} /></label>
      <TagPicker value={draft.tag} onChange={(tag) => { if (!pending) change({ tag }) }} />
      {error && <p role="alert" className="form-error">{error}</p>}
      <button className="momentum-action" type="submit" disabled={pending}>{pending ? 'Saving…' : type === 'task' ? 'Save task' : 'Save idea'}</button>
    </form>
  </Sheet>
}

export function CaptureProvider({ children }: { children: ReactNode }) {
  const { owner } = useData()
  const location = useLocation()
  const navigate = useNavigate()
  const query = new URLSearchParams(location.search)
  const type = query.get('capture')
  const proposedDate = query.get('captureDate')
  const opener = useRef<HTMLElement | null>(null)
  const open = useCallback((kind: CaptureType = 'task', date = todayKey()) => {
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const next = new URLSearchParams(location.search)
    next.set('capture', kind)
    next.set('captureDate', date)
    void navigate({ pathname: location.pathname, search: next.toString() }, { state: { capture: true } })
  }, [location.pathname, location.search, navigate])

  function close() {
    if (location.state?.capture) void navigate(-1)
    else {
      query.delete('capture')
      query.delete('captureDate')
      void navigate({ pathname: location.pathname, search: query.toString() }, { replace: true })
    }
    queueMicrotask(() => opener.current?.focus())
  }

  return <CaptureContext.Provider value={open}>
    {children}
    {(type === 'task' || type === 'idea') && <Composer
      initialType={type} date={validDay(proposedDate) ? proposedDate : todayKey()}
      draftKey={`sb.capture.${owner}`} close={close}
    />}
  </CaptureContext.Provider>
}

export function CaptureFAB() {
  const capture = useCapture()
  const location = useLocation()
  const date = new URLSearchParams(location.search).get('date')
  return <button type="button" className="momentum-capture" aria-label="Quick capture"
    onClick={() => capture('task', validDay(date) ? date : todayKey())}>
    <IconPlus size={18} /><span>Capture</span>
  </button>
}
