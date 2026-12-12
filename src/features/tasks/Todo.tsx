import { useSearchParams } from 'react-router-dom'
import { IconPlus } from '../../components/Icons'
import { useData } from '../../data/data-context'
import { humanDate, todayKey } from '../../lib/dates'
import { useCapture } from '../capture/capture-context'
import { RoutineManager } from '../home/Routines'
import { TaskRow } from './TaskRow'

const FILTERS = ['Today', 'Upcoming', 'Done'] as const

export function Todo() {
  const { snap } = useData()
  const capture = useCapture()
  const [query, setQuery] = useSearchParams()
  const filter = FILTERS.find((value) => value.toLowerCase() === query.get('filter')) ?? 'Today'
  const today = todayKey()
  const tasks = snap.tasks.filter((task) => filter === 'Done' ? task.done : !task.done &&
    (filter === 'Today' ? task.scheduled_date <= today : task.scheduled_date > today))
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date) || a.created_at.localeCompare(b.created_at))
  const late = filter === 'Today' ? tasks.filter((task) => task.scheduled_date < today) : []
  const current = tasks.filter((task) => !late.includes(task))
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
        {groups.map((group) => <div key={group.label}>
          <h2 className="momentum-heading">{group.label}</h2>
          {group.tasks.length ? <ul className="momentum-task-list">
            {group.tasks.map((task) => <TaskRow key={task.id} task={task} />)}
          </ul> : <p className="muted">{filter === 'Done' ? 'No completed tasks.' : filter === 'Upcoming' ? 'Nothing scheduled ahead.' : 'No tasks left today.'}</p>}
        </div>)}
        <div><button className="momentum-action" type="button" onClick={() => capture('task')}><IconPlus size={18} /> Add task</button></div>
      </section>
      <section className="momentum-card">
        <h2 className="momentum-heading">Daily routines</h2>
        <RoutineManager />
      </section>
    </div>
  </div>
}
