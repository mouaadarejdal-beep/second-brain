import { addDays, deviceZone, localInstant, localInput, parseKey, validDay } from '../lib/dates'
import { uid } from '../lib/ids'
import type { CalendarEvent, Snapshot, Task } from './types'
import { ideasForDay } from './logic'

export function calendarEvent(input: { title: string | null; day: string; start: string; end: string; taskId: string | null; existing?: CalendarEvent }) {
  if (!validDay(input.day)) throw new Error('Choose a valid date.')
  const start = localInstant(`${input.day}T${input.start}`)
  const endDay = input.end < input.start ? addDays(input.day, 1) : input.day
  const end = localInstant(`${endDay}T${input.end}`)
  if (end <= start) throw new Error('End time must differ from start time.')
  return {
    id: input.existing?.id ?? uid(), title: input.title, event_date: input.day,
    event_zone: deviceZone(), task_id: input.taskId, start_at: start, end_at: end,
    created_at: input.existing?.created_at ?? new Date().toISOString(),
  } satisfies CalendarEvent
}

export function eventTime(event: CalendarEvent) {
  return localInput(event.start_at).slice(11)
}

export function eventsForDay(events: CalendarEvent[], day: string) {
  const start = parseKey(day).valueOf()
  const end = parseKey(addDays(day, 1)).valueOf()
  return events.filter((event) => Date.parse(event.start_at) < end && Date.parse(event.end_at) > start)
}

export function agendaFor(snapshot: Snapshot, day: string) {
  const events = eventsForDay(snapshot.events, day)
  const byTask = new Map(events.map((event) => [event.task_id, event]))
  const tasks = snapshot.tasks.filter((task) => task.scheduled_date === day || byTask.has(task.id))
  return {
    tasks: tasks.map((task) => ({ task, event: byTask.get(task.id) })).sort((a, b) =>
      (a.event?.start_at ?? 'z').localeCompare(b.event?.start_at ?? 'z') ||
      (a.task.due_date ?? 'z').localeCompare(b.task.due_date ?? 'z') ||
      a.task.created_at.localeCompare(b.task.created_at)),
    independent: events.filter((event) => !event.task_id),
    ideas: ideasForDay(snapshot.ideas, day),
  }
}

export function completedOn(task: Task, day: string, dateForInstant: (instant: string) => string): boolean {
  return task.done && (task.completion_date ?? (task.done_at ? dateForInstant(task.done_at) : task.scheduled_date)) === day
}
