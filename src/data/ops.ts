import { dayInZone } from '../lib/dates'

// Mutations are expressed as ops: one pure reducer applies them to the local
// snapshot (optimistic UI) and each adapter translates them to its own
// persistence. Both sides consume the same op, so they cannot drift.

import type { Attachment, CalendarEvent, DailyLog, FocusSession, Idea, Note, Preferences, Project, ProjectStep, Routine, SleepEntry, Snapshot, SportSession, SportType, StudySubject, Tag, Task } from './types'

export type TableName = 'tags' | 'tasks' | 'ideas' | 'routines' | 'projects' | 'steps' | 'logs' | 'attachments' | 'events' | 'notes' | 'subjects' | 'focus' | 'sportTypes' | 'sports' | 'sleep' | 'preferences'
export type AnyRow = Preferences | SleepEntry | SportSession | SportType | FocusSession | StudySubject | CalendarEvent | Note | Tag | Task | Idea | Routine | Project | ProjectStep | DailyLog | Attachment

export type Op =
  | { kind: 'insert'; table: TableName; row: AnyRow }
  | { kind: 'insertOnce'; table: TableName; row: AnyRow }
  | { kind: 'logSport'; row: SportSession; type?: SportType }
  | { kind: 'alarmWake'; sessionId: string; wakeAt: string; zone: string }
  | { kind: 'preferences'; row: Preferences }
  | { kind: 'routineOccurrence'; row: Task }
  | { kind: 'completion'; id: string; done: boolean; at: string; date: string; expectedAt?: string | null }
  | { kind: 'schedule'; id: string; patch: Partial<Task>; event: CalendarEvent | null }
  | { kind: 'update'; table: TableName; id: string; patch: Record<string, unknown> }
  | { kind: 'remove'; table: TableName; id: string }
  /** Create the task copy and stamp the idea's converted_task_id (idea stays). */
  | { kind: 'convert'; idea: Idea; task: Task }
  /** Delete a tag; items keep living with tag_id nulled (mirrors DB set-null). */
  | { kind: 'deleteTag'; id: string }
  /** Delete a task/idea together with its attachment rows. */
  | { kind: 'removeItem'; table: 'tasks' | 'ideas'; id: string; attachmentIds: string[] }
  /** Delete a project and all of its steps. */
  | { kind: 'removeProject'; id: string }

function listOf(s: Snapshot, table: TableName): AnyRow[] {
  return s[table] as AnyRow[]
}

function withList(s: Snapshot, table: TableName, rows: AnyRow[]): Snapshot {
  if (table === 'sleep') {
    const dates = new Set<string>()
    for (const { wake_date } of rows as SleepEntry[]) {
      if (!wake_date) continue
      if (dates.has(wake_date)) throw new Error('This wake date already has a sleep record. Edit that night or choose another date.')
      dates.add(wake_date)
    }
  }
  return { ...s, [table]: rows }
}

export function applyOp(s: Snapshot, op: Op): Snapshot {
  switch (op.kind) {
    case 'insert':
      return withList(s, op.table, [...listOf(s, op.table), op.row])
    case 'insertOnce':
      return listOf(s, op.table).some((row) => row.id === op.row.id)
        ? s : withList(s, op.table, [...listOf(s, op.table), op.row])
    case 'logSport': {
      if (s.sports.some((session) => session.id === op.row.id)) return s
      const original = s.sportTypes.find((sport) => sport.id === op.row.sport_type_id || (!!op.type?.preset && sport.preset === op.type.preset))
      const type = original ?? op.type
      if (!type || type.archived_at) throw new Error('This sport is unavailable.')
      return {
        ...s, sportTypes: original ? s.sportTypes : [...s.sportTypes, type],
        sports: [...s.sports, { ...op.row, sport_type_id: type.id }],
      }
    }
    case 'alarmWake': {
      const night = s.sleep.find((entry) => entry.id === op.sessionId)
      if (!night) throw new Error('The original bedtime is unavailable.')
      if (night.wake_at) return s
      if (Date.parse(op.wakeAt) <= Date.parse(night.bedtime_at)) throw new Error('Wake time must be after bedtime. Enter a manual wake time.')
      const wakeDate = dayInZone(op.wakeAt, op.zone)
      return withList(s, 'sleep', s.sleep.map((entry) => entry.id === op.sessionId
        ? { ...entry, wake_at: op.wakeAt, wake_date: wakeDate, wake_zone: op.zone,
          source: 'alarm' as const, alarm_session_id: entry.id, updated_at: op.wakeAt }
        : entry))
    }
    case 'preferences':
      return { ...s, preferences: [op.row] }
    case 'routineOccurrence':
      return s.tasks.some((task) => task.routine_id === op.row.routine_id &&
        (task.routine_date ?? task.scheduled_date) === op.row.routine_date)
        ? s : { ...s, tasks: [...s.tasks, op.row] }
    case 'completion':
      return {
        ...s,
        tasks: s.tasks.map((task) => {
          if (task.id !== op.id) return task
          if (op.expectedAt !== undefined && task.done_at !== op.expectedAt) throw new Error('This completion changed. Refresh before undoing it.')
          if (task.done === op.done) return task
          return { ...task, done: op.done, done_at: op.done ? op.at : null, completion_date: op.done ? op.date : null }
        }),
      }
    case 'schedule': {
      const events = s.events.filter((event) => event.task_id !== op.id)
      return {
        ...s, tasks: s.tasks.map((task) => task.id === op.id ? {
          ...task, routine_date: task.routine_date ?? (task.routine_id ? task.scheduled_date : null), ...op.patch,
        } : task),
        events: op.event ? [...events, op.event] : events,
      }
    }
    case 'update':
      return withList(
        s,
        op.table,
        listOf(s, op.table).map((r) => (r.id === op.id ? ({ ...r, ...op.patch } as AnyRow) : r)),
      )
    case 'remove':
      if (op.table === 'attachments') {
        return { ...s, attachments: s.attachments.filter((file) => file.id !== op.id),
          notes: s.notes.map((note) => note.study_file_id === op.id ? { ...note, study_file_id: null } : note) }
      }
      return withList(
        s,
        op.table,
        listOf(s, op.table).filter((r) => r.id !== op.id),
      )
    case 'convert':
      return {
        ...s,
        tasks: [...s.tasks, op.task],
        ideas: s.ideas.map((i) => (i.id === op.idea.id ? { ...i, converted_task_id: op.task.id } : i)),
      }
    case 'deleteTag':
      return {
        ...s,
        tags: s.tags.filter((t) => t.id !== op.id),
        tasks: s.tasks.map((t) => (t.tag_id === op.id ? { ...t, tag_id: null } : t)),
        ideas: s.ideas.map((i) => (i.tag_id === op.id ? { ...i, tag_id: null } : i)),
        subjects: s.subjects.map((subject) => subject.tag_id === op.id ? { ...subject, tag_id: null } : subject),
        notes: s.notes.map((note) => note.tag_id === op.id ? { ...note, tag_id: null } : note),
        routines: s.routines.map((r) => (r.tag_id === op.id ? { ...r, tag_id: null } : r)),
        projects: s.projects.map((p) => (p.tag_id === op.id ? { ...p, tag_id: null } : p)),
      }
    case 'removeItem':
      return {
        ...s,
        [op.table]: (s[op.table] as AnyRow[]).filter((r) => r.id !== op.id),
        attachments: s.attachments.filter((a) => !op.attachmentIds.includes(a.id)),
        focus: op.table === 'tasks' ? s.focus.map((session) => session.task_id === op.id ? { ...session, task_id: null } : session) : s.focus,
        events: op.table === 'tasks' ? s.events.filter((event) => event.task_id !== op.id) : s.events,
        ideas: op.table === 'tasks'
          ? s.ideas.map((idea) => idea.converted_task_id === op.id ? { ...idea, converted_task_id: null } : idea)
          : s.ideas.filter((idea) => idea.id !== op.id),
        projects: op.table === 'ideas'
          ? s.projects.map((project) => project.idea_id === op.id ? { ...project, idea_id: null } : project)
          : s.projects,
      } as Snapshot
    case 'removeProject':
      return {
        ...s,
        projects: s.projects.filter((p) => p.id !== op.id),
        steps: s.steps.filter((st) => st.project_id !== op.id),
      }
  }
}
