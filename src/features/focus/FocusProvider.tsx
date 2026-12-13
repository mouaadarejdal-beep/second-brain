import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Sheet } from '../../components/ui'
import { useToast } from '../../components/toast-context'
import { useData } from '../../data/data-context'
import { focusResult, pauseFocus, remainingFocus } from '../../data/focus'
import type { ActiveFocus } from '../../data/focus'
import type { Task } from '../../data/types'
import { deviceZone } from '../../lib/dates'
import { uid } from '../../lib/ids'
import { useNow } from '../../lib/useNow'
import { FocusContext } from './focus-context'

function readTimer(key: string): ActiveFocus | null {
  try {
    const timer = JSON.parse(localStorage.getItem(key) ?? 'null') as ActiveFocus | null
    return timer && typeof timer.id === 'string' && Number.isFinite(timer.planned) && timer.planned > 0 ? timer : null
  } catch { return null }
}

function Clock({ timer }: { timer: ActiveFocus }) {
  const now = useNow(250)
  const seconds = Math.ceil(remainingFocus(timer, now.valueOf()) / 1000)
  return <span className="focus-digits" aria-label="Time remaining">
    {String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}
  </span>
}

export function FocusProvider({ children }: { children: ReactNode }) {
  const { owner, execute, snap } = useData()
  const key = `sb.focus.${owner}`
  const [timer, setTimer] = useState(() => readTimer(key))
  const [expanded, setExpanded] = useState(false)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [error, setError] = useState('')
  const saving = useRef<string | null>(null)
  const toast = useToast()
  const zone = snap.preferences[0]?.report_zone ?? deviceZone()

  const persist = useCallback((value: ActiveFocus | null) => {
    try {
      if (value) localStorage.setItem(key, JSON.stringify(value))
      else localStorage.removeItem(key)
    } catch {
      setError('This device could not persist the timer. Free up storage and try again.')
      return false
    }
    setTimer(value)
    return true
  }, [key])

  const finish = useCallback(async (current: ActiveFocus, outcome: 'complete' | 'early') => {
    if (saving.current === current.id) return
    const latest = readTimer(key)
    if (latest?.id !== current.id) return
    current = latest
    const recorded = current.result ?? focusResult(current, Date.now(), outcome)
    const result = {
      ...recorded,
      task_id: snap.tasks.some((task) => task.id === recorded.task_id) ? recorded.task_id : null,
      subject_id: snap.subjects.some((subject) => subject.id === recorded.subject_id) ? recorded.subject_id : null,
    }
    const finalized = { ...current, result, deadline: null, remaining: 0 }
    if (!persist(finalized)) return
    saving.current = current.id
    try {
      await execute({ kind: 'insertOnce', table: 'focus', row: result })
      if (readTimer(key)?.id === current.id) persist(null)
      setExpanded(false)
      setConfirmEnd(false)
      setError('')
      toast(result.mode === 'work' ? 'Focus session saved' : 'Break saved')
    } catch {
      setError('Couldn’t save the finished session. Retry to keep it in your history.')
    } finally { saving.current = null }
  }, [execute, key, persist, snap.subjects, snap.tasks, toast])

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== key && event.key !== null) return
      const stored = readTimer(key)
      setTimer(stored)
      setConfirmEnd(false)
      setError('')
      if (!stored || stored.id !== timer?.id) setExpanded(false)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [key, timer?.id])

  useEffect(() => {
    if (!timer || timer.deadline === null || timer.result) return
    const deadline = timer.deadline
    const due = () => {
      const current = readTimer(key)
      if (current?.id === timer.id && current.deadline === deadline && Date.now() >= deadline) {
        void finish(current, 'complete')
      }
    }
    const timeout = window.setTimeout(due, Math.max(0, deadline - Date.now()))
    document.addEventListener('visibilitychange', due)
    return () => {
      window.clearTimeout(timeout)
      document.removeEventListener('visibilitychange', due)
    }
  }, [finish, key, timer])

  const savedResult = timer?.result?.id
  useEffect(() => {
    if (!savedResult) return
    const retry = () => {
      const stored = readTimer(key)
      if (stored?.result?.id === savedResult) void finish(stored, stored.result.outcome)
    }
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [finish, key, savedResult])

  useEffect(() => {
    const stored = readTimer(key)
    if (stored?.result) void finish(stored, stored.result.outcome)
    // Reconcile an interrupted save on mount. A rejected save waits for Retry or reconnect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const start = useCallback((mode: 'work' | 'break', task?: Task, subject?: string) => {
    const existing = readTimer(key)
    if (existing) {
      setTimer(existing)
      setExpanded(true)
      return
    }
    const now = Date.now()
    const planned = (mode === 'work' ? 25 : 5) * 60_000
    const value = {
      id: uid(), title: task?.title ?? (mode === 'work' ? 'Focus session' : 'Five-minute break'),
      taskId: task?.id ?? null, subjectId: subject ?? task?.study_subject_id ?? null,
      mode, start: now, planned, remaining: planned, deadline: now + planned, zone,
    }
    setError('')
    if (persist(value)) {
      setConfirmEnd(false)
      setExpanded(true)
      toast(mode === 'work' ? 'Focus started' : 'Break started')
    } else setExpanded(true)
  }, [key, persist, toast, zone])

  function minimize() {
    setConfirmEnd(false)
    setExpanded(false)
  }

  function toggle() {
    const current = readTimer(key)
    if (!current || current.result) return
    const now = Date.now()
    if (current.deadline !== null && current.deadline <= now) { void finish(current, 'complete'); return }
    const next = current.deadline === null ? { ...current, deadline: now + current.remaining } : pauseFocus(current, now)
    if (persist(next)) toast(next.deadline === null ? 'Timer paused' : 'Timer resumed')
  }

  return <FocusContext.Provider value={{ start }}>
    {children}
    {timer && !expanded && <button className="focus-dock" type="button" onClick={() => setExpanded(true)}>
      <span>{timer.result ? 'Save pending' : timer.title}</span><Clock timer={timer} /><span>Restore</span>
    </button>}
    {expanded && <Sheet open onClose={minimize} title={timer?.mode === 'break' ? 'Break timer' : 'Focus timer'}>
      <div className="focus-panel stack">
        {timer && <>
          <h2 className="momentum-heading">{timer.title}</h2><Clock timer={timer} />
          {timer.result ? <button type="button" className="momentum-action lime" onClick={() => { void finish(timer, timer.result!.outcome) }}>Retry save</button>
            : <div className="momentum-actions">
              <button type="button" className="momentum-action lime" onClick={toggle}>{timer.deadline === null ? 'Resume' : 'Pause'}</button>
              <button type="button" className="momentum-action secondary" onClick={minimize}>Minimize</button>
              <button type="button" className="btn" onClick={() => setConfirmEnd(true)}>End session</button>
            </div>}
          {confirmEnd && !timer.result && <div className="momentum-actions">
            <button type="button" className="momentum-action" onClick={() => { void finish(timer, 'early') }}>Save elapsed time</button>
            <button type="button" className="btn" onClick={() => {
              const stored = readTimer(key)
              if (stored?.id !== timer.id || stored.result) {
                setTimer(stored)
                minimize()
                return
              }
              if (persist(null)) { setExpanded(false); setConfirmEnd(false); toast('Session discarded') }
            }}>Discard session</button>
          </div>}
        </>}
        {error && <p role="alert">{error}</p>}
      </div>
    </Sheet>}
  </FocusContext.Provider>
}
