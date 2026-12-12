import { dayInZone } from '../lib/dates'
import type { FocusSession } from './types'

export type ActiveFocus = {
  id: string
  title: string
  taskId: string | null
  subjectId: string | null
  mode: FocusSession['mode']
  start: number
  planned: number
  remaining: number
  deadline: number | null
  zone: string
  result?: FocusSession
}

export function remainingFocus(timer: ActiveFocus, now: number) {
  return timer.deadline === null ? timer.remaining : Math.min(timer.remaining, Math.max(0, timer.deadline - now))
}

export function pauseFocus(timer: ActiveFocus, now: number): ActiveFocus {
  return { ...timer, deadline: null, remaining: remainingFocus(timer, now) }
}

export function focusResult(timer: ActiveFocus, now: number, outcome: FocusSession['outcome']): FocusSession {
  const end = new Date(outcome === 'complete' ? timer.deadline ?? now : now).toISOString()
  return {
    id: timer.id,
    task_id: timer.taskId,
    subject_id: timer.subjectId,
    mode: timer.mode,
    start_at: new Date(timer.start).toISOString(),
    end_at: end,
    focused_seconds: Math.floor((timer.planned - remainingFocus(timer, now)) / 1000),
    activity_date: dayInZone(end, timer.zone),
    activity_zone: timer.zone,
    outcome,
  }
}
