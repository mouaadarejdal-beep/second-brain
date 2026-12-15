import { addDays, dayInZone, deviceZone, parseKey, validDay, weekStart } from '../lib/dates'
import { completedOn } from './calendar'
import { sleepMinutes } from './sleep'
import type { Goal, Preferences, ProgressCategory, Snapshot } from './types'

export const CATEGORIES: ProgressCategory[] = ['tasks', 'routines', 'study', 'sports', 'sleep']
export const LABELS: Record<ProgressCategory, string> = { tasks: 'Tasks', routines: 'Routines', study: 'Study', sports: 'Sports', sleep: 'Sleep' }
export const UNITS: Record<ProgressCategory, string> = { tasks: 'tasks', routines: 'routines', study: 'min', sports: 'sessions', sleep: 'hours' }
export const PERIODS = ['Day', 'This week', 'Last week', 'Month', 'Year'] as const
export type Period = (typeof PERIODS)[number]

export function defaultPreferences(owner: string): Preferences {
  return {
    id: owner === 'local' ? 'fe5e1772-ebe9-4790-a303-a42034491642' : owner,
    report_zone: deviceZone(), days_off: {},
    goals: {
      tasks: { goal: null, weight: 1, enabled: true },
      routines: { goal: null, weight: 1, enabled: true },
      study: { goal: 25, weight: 1, enabled: true },
      sports: { goal: 1, weight: 1, enabled: true },
      sleep: { goal: 8, weight: 1, enabled: true },
    },
  }
}

export function dailyProgress(snapshot: Snapshot, date: string, preferences: Preferences) {
  const { report_zone: zone, goals, days_off: daysOff } = preferences
  const done = snapshot.tasks.filter((task) => completedOn(task, date, (instant) => dayInZone(instant, zone)))
  const planned = snapshot.tasks.filter((task) => task.scheduled_date === date)
  const ordinary = planned.filter((task) => !task.routine_id)
  const routines = planned.filter((task) => task.routine_id)
  const studied = snapshot.focus.filter((session) => session.mode === 'work' && session.activity_date === date)
    .reduce((sum, session) => sum + session.focused_seconds, 0) / 60
  const sports = snapshot.sports.filter((session) => session.sport_date === date).length
  const sleep = snapshot.sleep.find((night) => night.wake_date === date)
  const dayEvents = snapshot.events.filter((event) => event.event_date === date)
  const actual = {
    tasks: done.filter((task) => !task.routine_id).length, routines: done.filter((task) => task.routine_id).length,
    study: studied, sports, sleep: sleep ? (sleepMinutes(sleep) ?? 0) / 60 : 0,
  }
  const plannedCount: Record<ProgressCategory, number> = {
    tasks: ordinary.length, routines: routines.length,
    study: Number(planned.some((task) => task.study_subject_id) || dayEvents.some((event) => event.activity_kind === 'study')),
    sports: Number(dayEvents.some((event) => event.activity_kind === 'sports')),
    sleep: 0,
  }

  const rows = CATEGORIES.map((category) => {
    const config: Goal = goals[category]
    const goal = config.goal ?? Math.max(actual[category], plannedCount[category])
    const off = daysOff[date]?.includes(category) ?? false
    const hasReading = category === 'sleep' ? sleep?.wake_at != null : plannedCount[category] > 0 || actual[category] > 0
    const eligible = config.enabled && config.weight > 0 && !off && hasReading && goal > 0
    const score = eligible ? Math.min(100, 100 * actual[category] / goal) : null
    const reason = !config.enabled || config.weight === 0 ? 'Excluded' : off ? 'Day off'
      : !hasReading ? category === 'sleep' ? 'No sleep recorded' : 'No activity planned or recorded'
      : 'No applicable goal'
    return { category, actual: actual[category], goal, score, reason, weight: config.weight, off }
  })
  const total = rows.reduce((sum, row) => sum + (row.score === null ? 0 : row.weight), 0)
  const score = total ? Math.round(rows.reduce((sum, row) => sum + (row.score ?? 0) * row.weight, 0) / total) : null
  return { score, rows }
}

export function periodRange(period: Period, date: string) {
  const week = weekStart(date)
  if (period === 'Day') return { start: date, end: addDays(date, 1) }
  if (period === 'This week') return { start: week, end: addDays(date, 1) }
  if (period === 'Last week') return { start: addDays(week, -7), end: week }
  if (period === 'Year') return { start: `${date.slice(0, 4)}-01-01`, end: addDays(date, 1) }
  return { start: `${date.slice(0, 7)}-01`, end: addDays(date, 1) }
}

export function activityBreakdown(snapshot: Snapshot, start: string, end: string, zone: string) {
  // Build the chart alongside the totals, without rescanning the workspace for every bar.
  const byDay = new Map<string, Record<Exclude<ProgressCategory, 'sleep'>, number> & { sleep: number | null }>()
  for (let day = start; day < end; day = addDays(day, 1)) {
    byDay.set(day, { tasks: 0, routines: 0, study: 0, sports: 0, sleep: null })
  }
  const tasks = snapshot.tasks.filter((task) => {
    if (!task.done) return false
    const day = task.completion_date ?? (task.done_at ? dayInZone(task.done_at, zone) : task.scheduled_date)
    const row = byDay.get(day)
    if (!row) return false
    const category = task.routine_id ? 'routines' : 'tasks'
    row[category]++
    return true
  })
  const focus = snapshot.focus.filter((session) => session.mode === 'work' && byDay.has(session.activity_date))
  const sports = snapshot.sports.filter((session) => byDay.has(session.sport_date))
  const sleep = snapshot.sleep.filter((night) => night.wake_date && night.wake_at && byDay.has(night.wake_date))
  const dates = [...byDay.keys()]
  for (const session of focus) {
    const row = byDay.get(session.activity_date)!
    row.study += session.focused_seconds / 60
  }
  for (const session of sports) {
    const row = byDay.get(session.sport_date)!
    row.sports++
  }
  const nights = sleep.map((night) => {
    const minutes = sleepMinutes(night)!
    byDay.get(night.wake_date!)!.sleep = minutes / 60
    return minutes
  })
  return {
    tasks, focus, sports, sleep, dates, byDay,
    routines: tasks.filter((task) => task.routine_id).length,
    minutes: focus.reduce((sum, session) => sum + session.focused_seconds, 0) / 60,
    sportMinutes: sports.filter((session) => session.duration_minutes !== null).reduce((sum, session) => sum + session.duration_minutes!, 0),
    sportDurations: sports.filter((session) => session.duration_minutes !== null).length,
    averageSleep: nights.length ? nights.reduce((sum, minutes) => sum + minutes, 0) / nights.length : null,
  }
}

export function dateRangeLabel(start: string, end: string) {
  const format = (date: string) => parseKey(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
  const last = addDays(end, -1)
  return start === last ? format(start) : `${format(start)} – ${format(last)}`
}

/** Compact date kicker. The range end is exclusive throughout the report. */
export function progressPeriodLabel(start: string, end: string, currentYear: string, locale?: string) {
  const first = parseKey(start)
  const last = parseKey(addDays(end, -1))
  const month = (date: Date) => date.toLocaleDateString(locale, { month: 'long' })
  const sameYear = first.getFullYear() === last.getFullYear()
  const showYear = !sameYear || String(last.getFullYear()) !== currentYear
  const label = (date: Date) => `${date.getDate()} ${month(date)}${showYear ? ` ${date.getFullYear()}` : ''}`
  if (first.getTime() === last.getTime()) return label(first)
  if (sameYear && first.getMonth() === last.getMonth()) return `${first.getDate()}–${label(last)}`
  return `${label(first)} – ${label(last)}`
}

// Carry the original report selection so Back and copied links resolve to the same records.
export function reviewSelection(query: URLSearchParams, snap: Snapshot, category: ProgressCategory) {
  const day = query.get('reviewDate')
  const period = PERIODS.find((value) => value.toLowerCase() === query.get('period'))
  if (!period || !validDay(day) || query.get('review') !== category) return null
  const { start, end } = periodRange(period, day)
  return {
    category, label: dateRangeLabel(start, end),
    back: `/progress?${new URLSearchParams({ date: day, period: period.toLowerCase() })}`,
    records: activityBreakdown(snap, start, end, snap.preferences[0]?.report_zone ?? deviceZone()),
  }
}
