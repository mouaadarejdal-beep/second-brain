import { reviewSelection } from '../../data/progress'
import { ReviewFilter } from '../progress/ReviewFilter'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { IconPlus } from '../../components/Icons'
import { useData } from '../../data/data-context'
import { addDays, dateKey, humanDate } from '../../lib/dates'
import { useNow } from '../../lib/useNow'
import { useCapture } from '../capture/capture-context'
import { RoutineManager } from '../home/Routines'
import { TaskRow } from './TaskRow'

const FILTERS = ['Today', 'Upcoming', 'Done'] as const

export function Todo() {
  const { snap } = useData()
  const capture = useCapture()
  const [query, setQuery] = useSearchParams()
  const filter = FILTERS.find((value) => value.toLowerCase() === query.get('filter')) ?? 'Today'
  const today = dateKey(useNow(30_000))
  const [search, setSearch] = useState('')
  const term = search.trim().toLowerCase()
  const tags = new Map(snap.tags.map((tag) => [tag.id, tag.name]))
  const review = filter === 'Done'
    ? reviewSelection(query, snap, query.get('review') === 'routines' ? 'routines' : 'tasks') : null
  const source = review ? review.records.tasks.filter((task) => Boolean(task.routine_id) === (review.category === 'routines')) : snap.tasks
  const tasks = source.filter((task) => filter === 'Done' ? task.done : !task.done &&
    (filter === 'Today' ? task.scheduled_date <= today : task.scheduled_date > today))
    .filter((task) => !term || [task.title, task.notes, task.tag_id && tags.get(task.tag_id)]
      .some((field) => field?.toLowerCase().includes(term)))
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date) || a.created_at.localeCompare(b.created_at))
  const late = filter === 'Today' ? tasks.filter((task) => task.scheduled_date < today) : []
  const current = tasks.slice(late.length)
  const groups = [
    ...(late.length ? [{ label: 'Overdue', tasks: late }] : []),
    { label: filter === 'Today' ? 'Today’s tasks' : filter, tasks: current },
  ]
  return <div className="momentum-page">
    <header className="momentum-page-header"><p className="momentum-kicker">{humanDate(today)}</p><h1 className="momentum-title">To-do</h1></header>
    <div className="momentum-segment momentum-filter" aria-label="Task scope">
      {FILTERS.map((value) => <button type="button" key={value} aria-pressed={filter === value}
        onClick={() => setQuery({ filter: value.toLowerCase() })}>{value}</button>)}
    </div>
    <div className="momentum-split">
      <section className="momentum-card stack">
        <ReviewFilter review={review} clear="/todo?filter=done" />
        <div className="momentum-form">
          <label>Search tasks<input type="search" value={search} placeholder="Title, notes or tag"
            onChange={(event) => setSearch(event.target.value)} /></label>
        </div>
        {term && !tasks.length ? <p role="status" className="muted">No matching tasks in this view.</p> :
          groups.map((group) => <div key={group.label}>
          <h2 className="momentum-heading">{group.label}</h2>
          {group.tasks.length ? <ul className="momentum-task-list">
            {group.tasks.map((task) => <TaskRow key={task.id} task={task} />)}
          </ul> : <p className="muted">{filter === 'Done' ? 'No completed tasks.' : filter === 'Upcoming' ? 'Nothing scheduled ahead.' : 'No tasks left today.'}</p>}
        </div>)}
        <div><button className="momentum-action" type="button" onClick={() => capture('task', filter === 'Upcoming' ? addDays(today, 1) : today)}><IconPlus size={18} /> Add task</button></div>
      </section>
      <section className="momentum-card">
        <h2 className="momentum-heading">Daily routines</h2>
        <RoutineManager />
      </section>
    </div>
  </div>
}
