// Domain types. Mirrors supabase/migrations — `user_id` is server-side only
// (defaulted to auth.uid()), so client rows omit it.

export type Mood = 'rough' | 'ok' | 'good' | 'great'

export const MOODS: { value: Mood; emoji: string; label: string }[] = [
  { value: 'rough', emoji: '😮‍💨', label: 'Rough' },
  { value: 'ok', emoji: '😐', label: 'OK' },
  { value: 'good', emoji: '🙂', label: 'Good' },
  { value: 'great', emoji: '🤩', label: 'Great' },
]

export interface Tag {
  id: string
  name: string
  color: string
  created_at: string
}

export interface Task {
  id: string
  title: string
  notes: string | null
  scheduled_date: string // YYYY-MM-DD
  done: boolean
  done_at: string | null
  tag_id: string | null
  routine_id: string | null // set when materialized from a morning routine
  routine_date?: string | null
  due_date?: string | null
  completion_date?: string | null
  study_subject_id?: string | null
  created_at: string
}

export interface Idea {
  id: string
  content: string
  captured_date: string // YYYY-MM-DD
  scheduled_date: string | null // "save it by a date": idea stays put, a copy shows on the calendar
  tag_id: string | null
  converted_task_id: string | null // a task copy exists; the idea itself remains
  archived_at: string | null
  created_at: string
}

/** Morning routine template — materializes into an editable task every day. */
export interface Routine {
  id: string
  title: string
  tag_id: string | null
  active: boolean
  created_at: string
}

export interface Project {
  id: string
  name: string
  description: string | null
  tag_id: string | null
  target_date: string | null // YYYY-MM-DD
  status: 'active' | 'done'
  idea_id: string | null // origin idea, when promoted from the inbox
  archived_at: string | null
  created_at: string
}

export interface ProjectStep {
  id: string
  project_id: string
  title: string
  done: boolean
  position: number
  created_at: string
}

export interface DailyLog {
  id: string
  date: string // YYYY-MM-DD, one row per date
  mood: Mood | null
  reflected_at: string | null
  note: string | null
  created_at: string
}

export interface Attachment {
  id: string
  parent_id: string
  parent_type: 'task' | 'idea' | 'study'
  subject_id?: string | null
  pinned_at?: string | null
  file_url: string // '' = upload queued (cloud), 'idb:<id>' = on-device, else storage path
  file_name: string
  file_type: string
  size: number
  created_at: string
}

export interface CalendarEvent {
  id: string
  title: string | null
  start_at: string
  end_at: string
  event_zone: string
  event_date: string
  task_id: string | null
  activity_kind?: 'study' | 'sports' | null
  created_at: string
}

export interface Note {
  id: string
  title: string
  body: string
  note_date: string
  tag_id: string | null
  study_file_id?: string | null
  created_at: string
  updated_at: string
}

export interface StudySubject {
  id: string
  name: string
  tag_id: string | null
  archived_at: string | null
  created_at: string
}

export interface FocusSession {
  id: string
  task_id: string | null
  subject_id: string | null
  mode: 'work' | 'break'
  start_at: string
  end_at: string
  focused_seconds: number
  activity_date: string
  activity_zone: string
  outcome: 'complete' | 'early'
}

export interface SportType {
  id: string
  name: string
  icon_key: 'football' | 'gym' | 'run' | 'bike' | 'other'
  preset: 'football' | 'gym' | null
  archived_at: string | null
  created_at: string
}

export interface SportSession {
  id: string
  sport_type_id: string
  sport_date: string
  duration_minutes: number | null
  notes: string | null
  created_at: string
}

export interface SleepEntry {
  id: string
  bedtime_at: string
  wake_at: string | null
  wake_date: string | null
  wake_zone: string
  source: 'manual' | 'alarm'
  alarm_session_id: string | null
  created_at: string
  updated_at: string
}

export type ProgressCategory = 'tasks' | 'routines' | 'study' | 'sports' | 'sleep'
export type Goal = { goal: number | null; weight: number; enabled: boolean }

export interface Preferences {
  id: string
  report_zone: string
  goals: Record<ProgressCategory, Goal>
  days_off: Record<string, ProgressCategory[]>
}

export interface Snapshot {
  tags: Tag[]
  tasks: Task[]
  events: CalendarEvent[]
  ideas: Idea[]
  notes: Note[]
  subjects: StudySubject[]
  focus: FocusSession[]
  sportTypes: SportType[]
  sports: SportSession[]
  sleep: SleepEntry[]
  preferences: Preferences[]
  routines: Routine[]
  projects: Project[]
  steps: ProjectStep[]
  logs: DailyLog[]
  attachments: Attachment[]
}

export const emptySnapshot = (): Snapshot => ({
  tags: [],
  tasks: [],
  events: [],
  ideas: [],
  notes: [],
  subjects: [],
  focus: [],
  sportTypes: [],
  sports: [],
  sleep: [],
  preferences: [],
  routines: [],
  projects: [],
  steps: [],
  logs: [],
  attachments: [],
})

/** Preset swatches for user-defined tags. */
export const TAG_COLORS = [
  '#F97316', // ember
  '#F5A524', // amber
  '#22C55E', // green
  '#14B8A6', // teal
  '#3B82F6', // blue
  '#7C8CF8', // indigo
  '#EC4899', // pink
  '#94A3B8', // slate
]
