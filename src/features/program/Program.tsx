import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { IconChevronLeft, IconChevronRight, IconPlus } from '../../components/Icons'
import { MonthGrid } from '../../components/MonthGrid'
import { Sheet } from '../../components/ui'
import { agendaFor, calendarEvent, completedOn, eventTime } from '../../data/calendar'
import { durationLabel, sleepMinutes } from '../../data/sleep'
import { noteTitle } from '../../data/notes'
import { useData } from '../../data/data-context'
import { addDays, dateKey, dayInZone, deviceZone, humanDate, monthLabel, monthOf, parseKey, todayKey, validDay, weekStart } from '../../lib/dates'
import { useCapture } from '../capture/capture-context'
import { TaskRow } from '../tasks/TaskRow'

const VIEWS = ['Week', 'Month', 'Year'] as const
type View = (typeof VIEWS)[number]

function AddEvent({ day, close }: { day: string; close: () => void }) {
  const [title, setTitle] = useState('')
  const [start, setStart] = useState('09:00')
  const [end, setEnd] = useState('10:00')
  const [kind, setKind] = useState<'' | 'sports' | 'study'>('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const { execute } = useData()
  return <Sheet open title="Add time block" onClose={() => { if (!pending) close() }}>
    <form className="momentum-form" onSubmit={async (event) => {
      event.preventDefault()
      if (pending || !title.trim()) return
      setPending(true)
      setError('')
      try {
        const row = calendarEvent({ title: title.trim(), day, start, end, taskId: null })
        await execute({ kind: 'insertOnce', table: 'events', row: kind ? { ...row, activity_kind: kind } : row })
        close()
      } catch (failure) {
        setError(failure && typeof failure === 'object' && 'message' in failure ? String(failure.message) : 'Couldn’t save the time block.')
      } finally { setPending(false) }
    }}>
      <label>Title<input required value={title} onChange={(event) => setTitle(event.target.value)} /></label>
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
  const { year, month } = monthOf(day)
  const start = weekStart(day)
  const week = Array.from({ length: 7 }, (_, index) => addDays(start, index))
  const capture = useCapture()
  const [adding, setAdding] = useState(false)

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
      <section className="momentum-card program-calendar" aria-label={`${mode} calendar`}>
        {mode === 'Week' && <div className="program-week">
          {week.map((key) => {
            const data = agendaFor(snap, key)
            const entries = [
              ...data.tasks.filter(({ event }) => event).map(({ task, event }) => ({ id: task.id, title: task.title, time: eventTime(event!) })),
              ...data.independent.map((event) => ({ id: event.id, title: event.title, time: eventTime(event) })),
            ].sort((a, b) => a.time.localeCompare(b.time))
            return <div key={key} className="program-week-column">
              <button type="button" aria-label={humanDate(key)} aria-pressed={day === key} onClick={() => select(key)}>
                <span>{parseKey(key).toLocaleDateString(undefined, { weekday: 'short' })}</span> {parseKey(key).getDate()}
              </button>
              <div className="program-week-slots">
                {entries.map((entry) => <button key={entry.id} type="button" className="program-block" onClick={() => select(key)}>
                  <time>{entry.time}</time>{entry.title}
                </button>)}
              </div>
            </div>
          })}
        </div>}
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
      <section className="momentum-card program-detail" aria-label="Selected day">
        <h2 className="momentum-heading">{humanDate(day)}</h2>
        {agenda.tasks.length || agenda.independent.length ? <ul className="momentum-task-list">
          {agenda.tasks.map(({ task, event }) => <TaskRow key={task.id} task={task} event={event} />)}
          {agenda.independent.map((event) => <li className="momentum-task" key={event.id}>
            <time className="momentum-time">{eventTime(event)}</time><strong>{event.title}</strong>
            <small className="muted">Planned</small>
          </li>)}
        </ul> : <p className="muted">Nothing planned for this day.</p>}
        <div className="momentum-actions">
          <button type="button" className="momentum-action" onClick={() => capture('task', day)}><IconPlus size={18} /> Add to day</button>
          <button type="button" className="momentum-action secondary" onClick={() => capture('note', day)}>Add note</button>
          <button type="button" className="btn" onClick={() => setAdding(true)}>Time block</button>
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
    {adding && <AddEvent day={day} close={() => setAdding(false)} />}
  </div>
}
