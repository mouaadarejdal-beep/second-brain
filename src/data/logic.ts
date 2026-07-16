// Pure domain logic — everything derivable is derived here, never stored.

import { addDays } from '../lib/dates'
import type { Attachment, DailyLog, Idea, Mood, Tag, Task } from './types'

export interface Completion {
  total: number
  done: number
  /** null = no tasks scheduled that day ("no data", never "100%"). */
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

export function ideasOn(ideas: Idea[], key: string): Idea[] {
  return ideas
    .filter((i) => i.captured_date === key)
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
}

/** Un-converted ideas, newest first. */
export function inboxIdeas(ideas: Idea[]): Idea[] {
  return ideas
    .filter((i) => !i.converted_task_id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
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

/** Calendar day markers: distinct tag colors of the day's items, capped at 3. */
export function dayMarkers(
  tasks: Task[],
  ideas: Idea[],
  key: string,
  tags: Tag[],
): { colors: string[]; extra: number; count: number; untagged: boolean } {
  const items = [
    ...tasks.filter((t) => t.scheduled_date === key),
    ...ideas.filter((i) => i.captured_date === key),
  ]
  const byId = new Map(tags.map((t) => [t.id, t.color]))
  const colors: string[] = []
  let untagged = false
  for (const item of items) {
    const color = item.tag_id ? byId.get(item.tag_id) : undefined
    if (!color) {
      untagged = true
      continue
    }
    if (!colors.includes(color)) colors.push(color)
  }
  return { colors: colors.slice(0, 3), extra: Math.max(0, colors.length - 3), count: items.length, untagged }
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
    created_at: nowIso,
  }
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
  for (const i of ideas.filter((x) => x.captured_date === key))
    for (const att of attachmentsFor(atts, 'idea', i.id)) out.push({ att, label: i.content })
  return out
}
