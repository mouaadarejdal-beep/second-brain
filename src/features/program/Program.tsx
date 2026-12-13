import { useContentTransition } from '../../lib/use-content-transition'
import { useState } from 'react'
import type { CalendarEvent } from '../../data/types'
import { Link, useSearchParams } from 'react-router-dom'
import { IconChevronLeft, IconChevronRight, IconPlus } from '../../components/Icons'
import { MonthGrid } from '../../components/MonthGrid'
import { Sheet } from '../../components/ui'
import { agendaFor, calendarEvent, completedOn, eventTime } from '../../data/calendar'
import { durationLabel, sleepMinutes } from '../../data/sleep'
import { noteTitle } from '../../data/notes'
import { useData } from '../../data/data-context'
import { addDays, dateKey, dayInZone, deviceZone, humanDate, localInput, monthLabel, monthOf, parseKey, todayKey, validDay, weekStart } from '../../lib/dates'
import { useCapture } from '../capture/capture-context'
import { TaskRow } from '../tasks/TaskRow'

const VIEWS = ['Week', 'Month', 'Year'] as const
type View = (typeof VIEWS)[number]

function minuteOnDay(instant: string, day: string): number {
  const date = new Date(instant)
  const key = dateKey(date)
  if (key < day) return 0
  if (key > day) return 1440
  return date.getHours() * 60 + date.getMinutes()
}

function WeekCalendar({ week, day, select }: {
  week: string[]; day: string; select: (date: string) => void
}) {
  const { snap } = useData()
  const columns = week.map((date) => {
    const data = agendaFor(snap, date)
    const makeEntry = (event: CalendarEvent, title: string) => ({
      id: event.id, title, time: dateKey(new Date(event.start_at)) < date ? '00:00' : eventTime(event),
      start: minuteOnDay(event.start_at, date),
      end: minuteOnDay(event.end_at, date),
    })
    return { date, entries: [
      ...data.tasks.flatMap(({ task, event }) => event ? [makeEntry(event, task.title)] : []),
      ...data.independent.map((event) => makeEntry(event, event.title ?? 'Time block')),
    ].sort((a, b) => a.start - b.start) }
  })
  const entries = columns.flatMap((column) => column.entries)
  const first = Math.floor(Math.min(8 * 60, ...entries.map((entry) => entry.start)) / 60) * 60
  const last = Math.ceil(Math.max(20 * 60, ...entries.map((entry) => entry.end)) / 60) * 60
  const pixels = (minutes: number) => Math.round(minutes * .5)
  const height = pixels(last - first)
  return <div className="program-week">
    <div className="program-hour-rail" aria-hidden="true">
      <div style={{ height }}>
        {Array.from({ length: (last - first) / 60 }, (_, index) => (
          <span key={index} style={{ top: pixels(index * 60) }}>{String(first / 60 + index).padStart(2, '0')}:00</span>
        ))}
      </div>
    </div>
    {columns.map(({ date, entries: planned }) => <div key={date} className="program-week-column">
      <button type="button" aria-label={humanDate(date)} aria-pressed={day === date} onClick={() => select(date)}>
        <span>{parseKey(date).toLocaleDateString(undefined, { weekday: 'short' })}</span> {parseKey(date).getDate()}
      </button>
      <div className="program-week-slots" style={{ height }}>
        {planned.map((entry, index) => {
          const collision = planned.slice(0, index).filter((item) => item.end > entry.start).length
          return <button key={entry.id} type="button" className="program-block"
            title={entry.title} style={{ top: pixels(entry.start - first),
              minHeight: Math.max(27, pixels(entry.end - entry.start)), insetInlineStart: 2 + Math.min(20, collision * 9) }}
            onClick={() => select(date)}>
            <time>{entry.time}</time><span>{entry.title}</span>
          </button>
        })}
      </div>
    </div>)}
  </div>
}

function EventEditor({ day, event, close }: { day: string; event?: CalendarEvent; close: () => void }) {
  const [title, setTitle] = useState(event?.title ?? '')
  const [date, setDate] = useState(event?.event_date ?? day)
  const [start, setStart] = useState(event ? localInput(event.start_at).slice(11) : '09:00')
  const [end, setEnd] = useState(event ? localInput(event.end_at).slice(11) : '10:00')
  const [kind, setKind] = useState<'' | 'sports' | 'study'>(event?.activity_kind ?? '')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const { execute } = useData()
  return <Sheet open title={event ? 'Edit time block' : 'Add time block'} onClose={() => { if (!pending) close() }}>
    <form className="momentum-form" onSubmit={async (submit) => {
      submit.preventDefault()
      if (pending || !title.trim()) return
      setPending(true)
      setError('')
      try {
        const block = calendarEvent({ title: title.trim(), day: date, start, end, taskId: null, existing: event })
        const row = kind || event?.activity_kind ? { ...block, activity_kind: kind || null } : block
        await execute(event ? { kind: 'update', table: 'events', id: event.id, patch: row }
          : { kind: 'insertOnce', table: 'events', row })
        close()
      } catch (failure) {
        setError(failure && typeof failure === 'object' && 'message' in failure ? String(failure.message) : 'Couldn’t save the time block.')
      } finally { setPending(false) }
    }}>
      <label>Title<input required value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      <label>Scheduled date<input required type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
      <label>Starts at<input required type="time" value={start} onChange={(event) => setStart(event.target.value)} /></label>
      <label>Ends at<input required type="time" value={end} onChange={(event) => setEnd(event.target.value)} /></label>
      <label>Activity<select value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
        <option value="">General</option><option value="study">Study</option><option value="sports">Sports</option>
      </select></label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="momentum-action" disabled={pending}>{pending ? 'Saving…' : 'Save block'}</button>
    </form>
  </Sheet>
}

export function Program() {
  const { snap } = useData()
  const [query, setQuery] = useSearchParams()
  const proposed = query.get('date')
  const day = validDay(proposed) ? proposed : todayKey()
  const mode = VIEWS.find((value) => value.toLowerCase() === query.get('view')) ?? 'Week'
  const calendar = useContentTransition<HTMLElement>(mode, 240)
  const details = useContentTransition<HTMLElement>(day, 240)
  const { year, month } = monthOf(day)
  const start = weekStart(day)
  const week = Array.from({ length: 7 }, (_, index) => addDays(start, index))
  const capture = useCapture()
  const [editing, setEditing] = useState<CalendarEvent | 'new' | null>(null)

  function select(date: string, view: View = mode) {
    setQuery({ date, view: view.toLowerCase() })
  }

  function shift(delta: number) {
    if (mode === 'Week') select(addDays(day, delta * 7))
    else if (mode === 'Month') select(dateKey(new Date(year, month + delta, 1)))
    else select(dateKey(new Date(year + delta, month, 1)))
  }

  const agenda = agendaFor(snap, day)
  const night = snap.sleep.find((item) => item.wake_date === day)
  const zone = snap.preferences[0]?.report_zone ?? deviceZone()
  const outcomes = snap.tasks.filter((task) => completedOn(task, day, (instant) => dayInZone(instant, zone)) &&
    !agenda.tasks.some((item) => item.task.id === task.id))
  const count = (key: string) => {
    const items = agendaFor(snap, key)
    return items.tasks.length + items.ideas.length + items.independent.length + snap.notes.filter((note) => note.note_date === key).length
  }

  return <div className="momentum-page">
    <header className="momentum-page-header">
      <p className="momentum-kicker">{mode === 'Week' ? `Week of ${humanDate(start)}` : mode === 'Month' ? monthLabel(year, month) : year}</p>
      <h1 className="momentum-title">Program</h1>
    </header>
    <div className="momentum-program-controls">
      <div className="momentum-segment momentum-filter" aria-label="Calendar view">
        {VIEWS.map((view) => <button key={view} aria-pressed={view === mode} type="button" onClick={() => select(day, view)}>{view}</button>)}
      </div>
      <div className="momentum-actions">
        <button type="button" className="icon-btn" aria-label={`Previous ${mode.toLowerCase()}`} onClick={() => shift(-1)}><IconChevronLeft /></button>
        <button type="button" className="btn" onClick={() => select(todayKey())}>Today</button>
        <button type="button" className="icon-btn" aria-label={`Next ${mode.toLowerCase()}`} onClick={() => shift(1)}><IconChevronRight /></button>
      </div>
    </div>
    <div className="momentum-split program-layout">
      <section ref={calendar} className="momentum-card program-calendar" aria-label={`${mode} calendar`}>
        {mode === 'Week' && <WeekCalendar week={week} day={day} select={select} />}
        {mode === 'Month' && <MonthGrid year={year} month={month} renderDay={(key) => {
          const total = count(key)
          return <button type="button" className="program-day" aria-label={`${humanDate(key)}, ${total} items`}
            aria-pressed={day === key} onClick={() => select(key)}>
            <span>{parseKey(key).getDate()}</span>{total > 0 && <small>{total}</small>}
          </button>
        }} />}
        {mode === 'Year' && <div className="program-year">{Array.from({ length: 12 }, (_, index) => (
          <button className="btn" type="button" key={index} onClick={() => select(index === month ? day : dateKey(new Date(year, index, 1)), 'Month')}>
            {monthLabel(year, index)}
          </button>
        ))}</div>}
      </section>
      <section ref={details} className="momentum-card program-detail" aria-label="Selected day">
        <h2 className="momentum-heading">{humanDate(day)}</h2>
        {agenda.tasks.length || agenda.independent.length ? <ul className="momentum-task-list">
          {agenda.tasks.map(({ task, event }) => <TaskRow key={task.id} task={task} event={event} />)}
          {agenda.independent.map((event) => <li className="momentum-task" key={event.id}>
            <time className="momentum-time">{eventTime(event)}</time>
            <button type="button" className="momentum-task-title" onClick={() => setEditing(event)}>
              <strong>{event.title}</strong><small>Planned</small>
            </button>
          </li>)}
        </ul> : <p className="muted">Nothing planned for this day.</p>}
        <div className="momentum-actions">
          <button type="button" className="momentum-action" onClick={(event) => capture('task', day, undefined, event.currentTarget)}><IconPlus size={18} /> Add to day</button>
          <button type="button" className="momentum-action secondary" onClick={(event) => capture('note', day, undefined, event.currentTarget)}>Add note</button>
          <button type="button" className="btn" onClick={() => setEditing('new')}>Time block</button>
        </div>
        {outcomes.length > 0 && <section className="stack"><h3 className="momentum-heading">Completed that day</h3>
          <ul className="momentum-task-list">{outcomes.map((task) => <TaskRow key={task.id} task={task} />)}</ul>
        </section>}
        {agenda.ideas.length > 0 && <section className="stack"><h3 className="momentum-heading">Ideas</h3>
          <ul className="momentum-task-list">{agenda.ideas.map((idea) => <li className="momentum-task" key={idea.id}>
            <Link to="/ideas">{idea.content}</Link>
          </li>)}</ul>
        </section>}
        {snap.notes.some((note) => note.note_date === day) && <section className="stack">
          <h3 className="momentum-heading">Day notes</h3>
          {snap.notes.filter((note) => note.note_date === day).map((note) => <Link key={note.id}
            to={`/notes?date=${day}&note=${note.id}`}>{noteTitle(note)}</Link>)}
        </section>}
        {snap.sports.some((session) => session.sport_date === day) && <Link to={`/sports?date=${day}`}>
          {snap.sports.filter((session) => session.sport_date === day).length} sports sessions logged
        </Link>}
        {night && <Link to={`/sleep?date=${day}`}>Sleep · {durationLabel(sleepMinutes(night)!)}</Link>}
        {snap.focus.some((session) => session.activity_date === day && session.mode === 'work') && <Link to="/study">Focus activity recorded</Link>}
        {snap.logs.find((log) => log.date === day)?.mood && <p>Reflection recorded</p>}
      </section>
    </div>
    {editing && <EventEditor day={day} event={editing === 'new' ? undefined : editing} close={() => setEditing(null)} />}
  </div>
}
