// Pure domain logic — everything derivable is derived here, never stored.

import { addDays } from '../lib/dates'
import type { Attachment, DailyLog, Idea, Mood, Project, ProjectStep, Routine, Tag, Task } from './types'

export interface Completion {
  total: number
  done: number
  /** null = nothing to count ("no data", never "100%"). */
  pct: number | null
}

export function completionFor(tasks: Task[], key: string): Completion {
  const day = tasks.filter((t) => t.scheduled_date === key)
  const done = day.filter((t) => t.done).length
  return { total: day.length, done, pct: day.length ? Math.round((done / day.length) * 100) : null }
}

/** A day's tasks: pending first, then done; stable by creation within groups. */
export function tasksOn(tasks: Task[], key: string): Task[] {
  return tasks
    .filter((t) => t.scheduled_date === key)
    .sort((a, b) => Number(a.done) - Number(b.done) || a.created_at.localeCompare(b.created_at))
}

/** Ideas that belong to a calendar day: planned for it, or captured on it. */
export function ideasForDay(ideas: Idea[], key: string): Idea[] {
  return ideas
    .filter((i) => !i.archived_at && (i.scheduled_date === key || i.captured_date === key))
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
}

/** The inbox: everything not archived — converted/scheduled ideas stay put. */
export function inboxIdeas(ideas: Idea[]): Idea[] {
  return ideas
    .filter((i) => !i.archived_at)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export function archivedIdeas(ideas: Idea[]): Idea[] {
  return ideas
    .filter((i) => i.archived_at)
    .sort((a, b) => (b.archived_at ?? '').localeCompare(a.archived_at ?? ''))
}

export function logFor(logs: DailyLog[], key: string): DailyLog | undefined {
  return logs.find((l) => l.date === key)
}

/** Dates that count for the chain: a mood was logged. */
export function reflectedSet(logs: DailyLog[]): Set<string> {
  return new Set(logs.filter((l) => l.mood !== null).map((l) => l.date))
}

/**
 * Consecutive reflected days ending today — or ending yesterday when today
 * isn't logged yet (today in progress is grace, not a break).
 */
export function currentStreak(reflected: ReadonlySet<string>, today: string): number {
  let k = reflected.has(today) ? today : addDays(today, -1)
  let n = 0
  while (reflected.has(k)) {
    n++
    k = addDays(k, -1)
  }
  return n
}

export function bestStreak(reflected: ReadonlySet<string>): number {
  const keys = [...reflected].sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const k of keys) {
    run = prev !== null && addDays(prev, 1) === k ? run + 1 : 1
    if (run > best) best = run
    prev = k
  }
  return best
}

export interface DayMarkers {
  colors: string[]
  extra: number
  count: number
}

function markersFrom(items: { tag_id: string | null }[], tags: Tag[]): DayMarkers {
  const byId = new Map(tags.map((t) => [t.id, t.color]))
  const colors: string[] = []
  for (const item of items) {
    const color = item.tag_id ? byId.get(item.tag_id) : undefined
    if (color && !colors.includes(color)) colors.push(color)
  }
  // untagged items still deserve a presence marker
  if (colors.length === 0 && items.length > 0) colors.push('var(--muted)')
  return { colors: colors.slice(0, 3), extra: Math.max(0, colors.length - 3), count: items.length }
}

/**
 * Calendar markers, tasks and ideas kept apart so each kind renders its own
 * way (filled dots = tasks, hollow rings = ideas).
 */
export function dayItemMarkers(
  tasks: Task[],
  ideas: Idea[],
  key: string,
  tags: Tag[],
): { tasks: DayMarkers; ideas: DayMarkers } {
  return {
    tasks: markersFrom(tasks.filter((t) => t.scheduled_date === key), tags),
    ideas: markersFrom(ideasForDay(ideas, key), tags),
  }
}

/** Build the task an idea converts into; the tag travels with it. */
export function ideaToTask(idea: Idea, scheduledDate: string, nowIso: string, id: string): Task {
  return {
    id,
    title: idea.content,
    notes: null,
    scheduled_date: scheduledDate,
    done: false,
    done_at: null,
    tag_id: idea.tag_id,
    routine_id: null,
    created_at: nowIso,
  }
}

/** Morning split: routine instances vs day-specific focus tasks. */
export function splitTodayTasks(tasks: Task[]): { routineTasks: Task[]; focusTasks: Task[] } {
  return {
    routineTasks: tasks.filter((t) => t.routine_id),
    focusTasks: tasks.filter((t) => !t.routine_id),
  }
}

/** Active routines that have no materialized task for the given day yet. */
export function routinesDue(routines: Routine[], tasks: Task[], today: string): Routine[] {
  return routines.filter(
    (r) => r.active && !tasks.some((t) => t.routine_id === r.id && t.scheduled_date === today),
  )
}

export function projectSteps(steps: ProjectStep[], projectId: string): ProjectStep[] {
  return steps
    .filter((s) => s.project_id === projectId)
    .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at))
}

export function projectProgress(steps: ProjectStep[], projectId: string): Completion {
  const own = steps.filter((s) => s.project_id === projectId)
  const done = own.filter((s) => s.done).length
  return { total: own.length, done, pct: own.length ? Math.round((done / own.length) * 100) : null }
}

export function activeProjects(projects: Project[]): Project[] {
  return projects
    .filter((p) => p.status === 'active' && !p.archived_at)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
}

/** Done or archived — the full planning history, most recent first. */
export function projectHistory(projects: Project[]): Project[] {
  return projects
    .filter((p) => p.status === 'done' || p.archived_at)
    .sort((a, b) => (b.archived_at ?? b.created_at).localeCompare(a.archived_at ?? a.created_at))
}

export function moodCounts(logs: DailyLog[]): Record<Mood, number> {
  const counts: Record<Mood, number> = { rough: 0, ok: 0, good: 0, great: 0 }
  for (const l of logs) if (l.mood) counts[l.mood]++
  return counts
}

/** Per-tag task counts for Stats, busiest first. */
export function tagStats(tasks: Task[], tags: Tag[]): { tag: Tag; done: number; total: number }[] {
  return tags
    .map((tag) => {
      const own = tasks.filter((t) => t.tag_id === tag.id)
      return { tag, done: own.filter((t) => t.done).length, total: own.length }
    })
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total)
}

export function attachmentsFor(atts: Attachment[], parentType: 'task' | 'idea', parentId: string): Attachment[] {
  return atts.filter((a) => a.parent_type === parentType && a.parent_id === parentId)
}

/** Everything attached to a day's items, labeled by its parent. */
export function attachmentsForDay(
  atts: Attachment[],
  tasks: Task[],
  ideas: Idea[],
  key: string,
): { att: Attachment; label: string }[] {
  const out: { att: Attachment; label: string }[] = []
  for (const t of tasks.filter((x) => x.scheduled_date === key))
    for (const att of attachmentsFor(atts, 'task', t.id)) out.push({ att, label: t.title })
  for (const i of ideasForDay(ideas, key))
    for (const att of attachmentsFor(atts, 'idea', i.id)) out.push({ att, label: i.content })
  return out
}
