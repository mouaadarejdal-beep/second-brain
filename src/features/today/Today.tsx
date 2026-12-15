import { useContentTransition } from '../../lib/use-content-transition'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { IconArrowRight, IconCheck, IconPlus } from '../../components/Icons'
import { agendaFor, completedOn, eventTime } from '../../data/calendar'
import { durationLabel, sleepMinutes } from '../../data/sleep'
import { useData } from '../../data/data-context'
import { dateKey, dayInZone, deviceZone } from '../../lib/dates'
import { useNow } from '../../lib/useNow'
import { useOnboarding } from '../auth/use-onboarding'
import { useCapture } from '../capture/capture-context'
import { useFocus } from '../focus/focus-context'
import { ReflectionCard } from '../home/Home'
import { TaskEditor, TaskRow } from '../tasks/TaskRow'
import { useTaskCompletion } from '../tasks/useTaskCompletion'

import { useTodayTaskMotion } from './useTodayTaskMotion'

const PHASES = ['Morning', 'Day', 'Evening'] as const

export function Today() {
  const { snap } = useData()
  const now = useNow(30_000)
  const day = dateKey(now)
  const capture = useCapture()
  const onboarding = useOnboarding()
  const taskPositions = useTodayTaskMotion()
  const mark = useTaskCompletion((id) => {
    window.requestAnimationFrame(() => {
      const task = Array.from(taskPositions.current?.querySelectorAll<HTMLElement>('[data-today-task]') ?? [])
        .find((element) => element.dataset.todayTask === id)
      task?.focus({ preventScroll: true })
    })
  })
  const focus = useFocus()
  const [selected, setSelected] = useState<(typeof PHASES)[number] | null>(null)
  const phase = selected ?? (now.getHours() < 12 ? 'Morning' : now.getHours() >= 20 ? 'Evening' : 'Day')
  const phaseContent = useContentTransition<HTMLDivElement>(phase, 240)
  const agenda = agendaFor(snap, day)
  const night = snap.sleep.find((entry) => entry.wake_date === day)
  const pending = agenda.tasks.filter(({ task }) => !task.done)
  const priority = pending[0]
  const showTimer = focus.todayExpanded
  const showOnboarding = !showTimer && !priority && onboarding.visible
  const heroTask = showTimer ? pending.find(({ task }) => task.id === focus.timer?.taskId) : priority
  const [editing, setEditing] = useState<(typeof pending)[number] | null>(null)
  const completed = snap.tasks.filter((task) => completedOn(task, day, (instant) => dayInZone(instant, deviceZone())))
  const title = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
  return <div className="momentum-page">
    <header className="momentum-page-header"><p className="momentum-kicker">{title}</p><h1 className="momentum-title">Today</h1></header>
    <div className="momentum-segment today-phase" aria-label="Time of day">
      {PHASES.map((value) => <button type="button" key={value} aria-pressed={value === phase} onClick={() => setSelected(value)}>{value}</button>)}
    </div>
    {phase === 'Morning' && night && <section className="momentum-card momentum-actions">
      <strong>{durationLabel(sleepMinutes(night)!)} sleep{night.source === 'alarm' ? ' estimate' : ''}</strong>
      <Link to={`/sleep?date=${day}`}>Edit sleep times</Link>
    </section>}
    {editing && <TaskEditor task={editing.task} event={snap.events.find((event) => event.task_id === editing.task.id)}
      close={() => setEditing(null)} />}
    <div ref={(node) => { phaseContent.current = node; taskPositions.current = node }} className="momentum-today">
      <div className="momentum-today-main">
        <section className="momentum-priority" data-focus-open={showTimer}
          data-focus-restoring={showTimer && focus.restoring} data-onboarding={showOnboarding} data-task-section="priority">
          <p className="momentum-kicker">{showTimer ? focus.timer?.mode === 'break' ? 'Break' : 'Focus session' : 'Current priority'}</p>
          <h2>{heroTask ? <button type="button" className="priority-title" data-today-task={heroTask.task.id} aria-label={`Edit ${heroTask.task.title}`}
            onClick={() => setEditing(heroTask)}>{heroTask.task.title}</button> : showTimer ? focus.timer?.title : showOnboarding ? 'Get started' : 'Plan your day'}</h2>
          {showOnboarding && <p className="priority-context">Capture your first task and choose a day to work on it.</p>}
          {heroTask?.event && <p className="priority-context">Scheduled for {eventTime(heroTask.event)}</p>}
          <span className="momentum-mark" aria-hidden="true" />
          <div className="today-focus-expansion"><div>{focus.todayControls}</div></div>
          {!showTimer && <div className="momentum-actions">
            {priority ? <>
              <button type="button" className="momentum-action lime" onClick={() => focus.start('work', priority.task)}><IconArrowRight size={18} /> Start focus</button>
              <button className="momentum-action priority-done" type="button" onClick={() => { void mark(priority.task, true) }}><IconCheck size={18} /> Mark done</button>
            </> : <>
              <button type="button" className="momentum-action lime" onClick={(event) => capture('task', day, undefined, event.currentTarget)}><IconPlus size={18} /> Add task</button>
              {showOnboarding && <>
                <Link to="/welcome" className="momentum-action priority-done">Getting started guide</Link>
                <button type="button" className="momentum-action priority-done" onClick={onboarding.dismiss}>Dismiss guide</button>
              </>}
            </>}
          </div>}
        </section>
        <section className="momentum-card today-summary" aria-label="Daily review">
          <div><span>Sleep</span><Link to={`/sleep?date=${day}`}>{night ? durationLabel(sleepMinutes(night)!) : 'No entry'}</Link></div>
          <div className="today-task-metric"><span>Tasks</span><strong>{agenda.tasks.filter(({ task }) => task.done).length} of {agenda.tasks.length}</strong></div>
          <div><span>Study</span><Link to="/study">{Math.floor(snap.focus.filter((session) => session.mode === 'work' && session.activity_date === day).reduce((sum, session) => sum + session.focused_seconds, 0) / 60)} min</Link></div>
          <div className="today-review-metric"><span>Review</span><Link to={`/progress?date=${day}`}>This week</Link></div>
        </section>
        <section className="today-complete" data-task-section="completed">
          <h2 className="momentum-heading">Completed</h2>
          {completed.length ? <ul className="momentum-task-list">{completed.map((task) => <TaskRow key={task.id} task={task} />)}</ul>
            : <p className="muted">No tasks completed today.</p>}
        </section>
      </div>
      <div className="momentum-today-side">
        <section className="momentum-card today-agenda" data-task-section="agenda">
          <h2 className="momentum-heading">{phase === 'Day' ? 'Up next' : `Your ${phase.toLowerCase()}`}</h2>
          {pending.length || agenda.independent.length ? <ul className="momentum-task-list">
            {pending.filter(({ task }) => task.id !== heroTask?.task.id).map(({ task, event }) => <TaskRow key={task.id} task={task} event={event} />)}
            {agenda.independent.map((event) => <li className="momentum-task" key={event.id}><time className="momentum-time">{eventTime(event)}</time><strong>{event.title}</strong></li>)}
            {pending.length === 1 && !agenda.independent.length && <li className="momentum-task">Your priority is the only task left today.</li>}
          </ul> : <p className="muted">Your agenda is clear.</p>}
        </section>
        {phase === 'Evening' && <div className="stack">
          <ReflectionCard today={day} />
          <Link className="momentum-action secondary" to="/sleep">Record bedtime</Link>
        </div>}
      </div>
    </div>
  </div>
}
