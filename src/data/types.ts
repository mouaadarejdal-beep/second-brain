// Domain types. Mirrors supabase/migrations/0001_init.sql — `user_id` is
// server-side only (defaulted to auth.uid()), so client rows omit it.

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
  created_at: string
}

export interface Idea {
  id: string
  content: string
  captured_date: string // YYYY-MM-DD
  tag_id: string | null
  converted_task_id: string | null // set once promoted to a task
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
  parent_type: 'task' | 'idea'
  file_url: string // '' = upload queued (cloud), 'idb:<id>' = on-device, else storage path
  file_name: string
  file_type: string
  size: number
  created_at: string
}

export interface Snapshot {
  tags: Tag[]
  tasks: Task[]
  ideas: Idea[]
  logs: DailyLog[]
  attachments: Attachment[]
}

export const emptySnapshot = (): Snapshot => ({
  tags: [],
  tasks: [],
  ideas: [],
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
