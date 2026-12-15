import { addDays, dayInZone, dateKey, weekStart } from '../lib/dates'
import type { Adapter } from './adapter'
import { applyOp } from './ops'
import { emptySnapshot } from './types'
import type { FocusSession, Snapshot, Task } from './types'

export function demoAdapter(now = new Date()): Adapter {
  const today = dateKey(now)
  const monday = weekStart(today)
  const priorDay = addDays(today, -7)
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone
  const created = now.toISOString()
  const task = (id: string, title: string, date: string, done = false): Task => ({
    id, title, scheduled_date: date, notes: null, done, done_at: null, completion_date: done ? date : null,
    tag_id: 'demo-learning', routine_id: null, created_at: created,
  })
  const focus = (date: string, index: number): FocusSession => {
    const start = new Date(Date.parse(`${date}T09:00:00Z`) + index * 30 * 60_000)
    return {
      id: `demo-focus-${date}-${index}`, task_id: 'demo-revise', subject_id: null, mode: 'work', outcome: 'complete',
      activity_date: date, activity_zone: zone, start_at: start.toISOString(),
      end_at: new Date(start.getTime() + 25 * 60_000).toISOString(), focused_seconds: 1500,
    }
  }
  const days = [...new Set([monday, addDays(today, -1), today])].filter((date) => date >= monday)
  let snapshot: Snapshot = {
    ...emptySnapshot(),
    tags: [{ id: 'demo-learning', name: 'Learning', color: '#2635BC', created_at: created }],
    tasks: [task('demo-revise', 'Review lecture notes', today), task('demo-practice', 'Finish practice questions', today, true),
      task('demo-outline', 'Outline the next assignment', addDays(today, 1)), task('demo-reading', 'Read the assigned chapter', priorDay, true)],
    ideas: [{ id: 'demo-idea', content: 'Make a one-page revision guide', captured_date: today, scheduled_date: null,
      tag_id: 'demo-learning', converted_task_id: null, archived_at: null, created_at: created }],
    notes: [{ id: 'demo-note', title: 'Revision plan', body: 'Review the notes, answer three practice questions, then check the mistakes.',
      note_date: today, tag_id: 'demo-learning', created_at: created, updated_at: created }],
    focus: [...days.flatMap((date) => [focus(date, 0), focus(date, 1)]), focus(priorDay, 0)],
    sportTypes: [{ id: 'demo-run-type', name: 'Running', icon_key: 'run', preset: null, archived_at: null, created_at: created }],
    sports: [{ id: 'demo-run', sport_type_id: 'demo-run-type', sport_date: today, duration_minutes: 25, notes: null, created_at: created }],
    sleep: [{ id: 'demo-sleep', bedtime_at: new Date(now.getTime() - 14 * 60 * 60_000).toISOString(),
      wake_at: new Date(now.getTime() - 6.5 * 60 * 60_000).toISOString(),
      wake_date: dayInZone(new Date(now.getTime() - 6.5 * 60 * 60_000), zone), wake_zone: zone,
      source: 'manual', alarm_session_id: null, created_at: created, updated_at: created }],
  }
  const unavailable = async () => { throw new Error('Files are unavailable in the demo workspace.') }
  return {
    mode: 'demo',
    load: async () => snapshot,
    commit: async (op) => { snapshot = applyOp(snapshot, op); return snapshot },
    putFile: unavailable,
    fileUrl: unavailable,
    deleteFile: unavailable,
  }
}
