import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { Sheet } from '../../components/ui'
import { useToast } from '../../components/toast-context'
import { useData } from '../../data/data-context'
import { focusResult, pauseFocus } from '../../data/focus'
import type { ActiveFocus } from '../../data/focus'
import type { Task } from '../../data/types'
import { deviceZone } from '../../lib/dates'
import { uid } from '../../lib/ids'
import { FocusClock } from './FocusClock'
import { FOCUS_MINUTES, FocusContext } from './focus-context'

function readTimer(key: string): ActiveFocus | null {
  try {
    const timer = JSON.parse(localStorage.getItem(key) ?? 'null') as ActiveFocus | null
    return timer && typeof timer.id === 'string' && Number.isFinite(timer.planned) && timer.planned > 0 ? timer : null
  } catch { return null }
}

export function FocusProvider({ children }: { children: ReactNode }) {
  const { owner, mode, execute, snap } = useData()
  const { pathname } = useLocation()
  const key = `sb.focus.${owner}`
  const demo = mode === 'demo'
  const demoTimer = useRef<ActiveFocus | null>(null)
  const latestTimer = useCallback(() => demo ? demoTimer.current : readTimer(key), [demo, key])
  const [timer, setTimer] = useState(() => demo ? null : readTimer(key))
  const [expandedRoute, setExpandedRoute] = useState<string | null>(null)
  const [restoring, setRestoring] = useState(false)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const [error, setError] = useState('')
  const saving = useRef<string | null>(null)
  const dock = useRef<HTMLButtonElement>(null)
  const inline = useRef<HTMLDivElement>(null)
  const focusDock = useRef(false)
  const expanded = expandedRoute === pathname
  const expandedToday = expanded && pathname === '/' && timer !== null
  const toast = useToast()
  const zone = snap.preferences[0]?.report_zone ?? deviceZone()

  const persist = useCallback((value: ActiveFocus | null) => {
    if (demo) demoTimer.current = value
    else {
      try {
        if (value) localStorage.setItem(key, JSON.stringify(value))
        else localStorage.removeItem(key)
      } catch {
        setError('This device could not persist the timer. Free up storage and try again.')
        return false
      }
    }
    setTimer(value)
    return true
  }, [demo, key])

  const finish = useCallback(async (current: ActiveFocus, outcome: 'complete' | 'early') => {
    if (saving.current === current.id) return
    const latest = latestTimer()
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
      if (latestTimer()?.id === current.id) persist(null)
      setExpandedRoute(null)
      setConfirmEnd(false)
      setError('')
      toast(result.mode === 'work' ? 'Focus session saved' : 'Break saved')
    } catch {
      setError('Couldn’t save the finished session. Retry to keep it in your history.')
    } finally { saving.current = null }
  }, [execute, latestTimer, persist, snap.subjects, snap.tasks, toast])

  useEffect(() => {
    if (demo) return
    const sync = (event: StorageEvent) => {
      if (event.key !== key && event.key !== null) return
      const stored = latestTimer()
      setTimer(stored)
      setConfirmEnd(false)
      setError('')
      if (!stored || stored.id !== timer?.id) setExpandedRoute(null)
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [demo, key, latestTimer, timer?.id])

  useEffect(() => {
    if (expandedRoute !== null && expandedRoute !== pathname) {
      setExpandedRoute(null)
      setConfirmEnd(false)
    }
  }, [expandedRoute, pathname])

  useLayoutEffect(() => {
    if (expandedToday) inline.current?.querySelector('button')?.focus({ preventScroll: true })
    else if (!expanded && focusDock.current) {
      focusDock.current = false
      dock.current?.focus({ preventScroll: true })
    }
  }, [expanded, expandedToday])

  useEffect(() => {
    if (!timer || timer.deadline === null || timer.result) return
    const deadline = timer.deadline
    const due = () => {
      const current = latestTimer()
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
  }, [finish, latestTimer, timer])

  const savedResult = timer?.result?.id
  useEffect(() => {
    if (!savedResult) return
    const retry = () => {
      const stored = latestTimer()
      if (stored?.result?.id === savedResult) void finish(stored, stored.result.outcome)
    }
    window.addEventListener('online', retry)
    return () => window.removeEventListener('online', retry)
  }, [finish, latestTimer, savedResult])

  useEffect(() => {
    const stored = latestTimer()
    if (stored?.result) void finish(stored, stored.result.outcome)
    // Reconcile an interrupted save on mount. A rejected save waits for Retry or reconnect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const start = useCallback((mode: 'work' | 'break', task?: Task, subject?: string) => {
    const existing = latestTimer()
    if (existing) {
      setTimer(existing)
      setRestoring(true)
      setExpandedRoute(pathname)
      return
    }
    const now = Date.now()
    const planned = FOCUS_MINUTES[mode] * 60_000
    const value = {
      id: uid(), title: task?.title ?? (mode === 'work' ? 'Focus session' : 'Five-minute break'),
      taskId: task?.id ?? null, subjectId: subject ?? task?.study_subject_id ?? null,
      mode, start: now, planned, remaining: planned, deadline: now + planned, zone,
    }
    setError('')
    setRestoring(false)
    if (persist(value)) {
      setConfirmEnd(false)
      setExpandedRoute(pathname)
      toast(mode === 'work' ? 'Focus started' : 'Break started')
    } else setExpandedRoute(pathname)
  }, [latestTimer, pathname, persist, toast, zone])

  function minimize() {
    focusDock.current = true
    setConfirmEnd(false)
    setExpandedRoute(null)
  }

  function toggle() {
    const current = latestTimer()
    if (!current || current.result) return
    const now = Date.now()
    if (current.deadline !== null && current.deadline <= now) { void finish(current, 'complete'); return }
    const next = current.deadline === null ? { ...current, deadline: now + current.remaining } : pauseFocus(current, now)
    if (persist(next)) toast(next.deadline === null ? 'Timer paused' : 'Timer resumed')
  }

  const controls = <>
        {timer && <>
          <FocusClock timer={timer} />
          {timer.result ? <button type="button" className="momentum-action lime" onClick={() => { void finish(timer, timer.result!.outcome) }}>Retry save</button>
            : <div className="momentum-actions">
              <button type="button" className="momentum-action lime focus-toggle" onClick={toggle}>
                <span key={String(timer.deadline === null)}>{timer.deadline === null ? 'Resume' : 'Pause'}</span>
              </button>
              <button type="button" className="momentum-action secondary" onClick={minimize}>Minimize</button>
              <button type="button" className="btn" onClick={() => setConfirmEnd(true)}>End session</button>
            </div>}
          {confirmEnd && !timer.result && <div className="momentum-actions">
            <button type="button" className="momentum-action" onClick={() => { void finish(timer, 'early') }}>Save elapsed time</button>
            <button type="button" className="btn" onClick={() => {
              const stored = latestTimer()
              if (stored?.id !== timer.id || stored.result) {
                setTimer(stored)
                minimize()
                return
              }
              if (persist(null)) { setExpandedRoute(null); setConfirmEnd(false); toast('Session discarded') }
            }}>Discard session</button>
          </div>}
        </>}
        {error && <p role="alert">{error}</p>}
  </>

  const todayControls = pathname === '/' && timer ? <div ref={inline} className="today-focus-controls"
    role="region" aria-label="Focus timer" inert={!expandedToday} aria-hidden={!expandedToday}
    onKeyDown={(event) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        minimize()
      }
    }}>{controls}</div> : undefined

  return <FocusContext.Provider value={{ start, timer, todayControls, todayExpanded: expandedToday, restoring }}>
    {children}
    {timer && !expanded && <button ref={dock} className="focus-dock" type="button" onClick={() => {
      setRestoring(true)
      setExpandedRoute(pathname)
    }}>
      <span>{timer.result ? 'Save pending' : timer.title}</span><FocusClock timer={timer} /><span>Restore</span>
    </button>}
    {expanded && !expandedToday && <Sheet open onClose={minimize} title={timer?.mode === 'break' ? 'Break timer' : 'Focus timer'}>
      <div className="focus-panel stack">
        {timer && <h2 className="momentum-heading">{timer.title}</h2>}
        {controls}
      </div>
    </Sheet>}
  </FocusContext.Provider>
}
